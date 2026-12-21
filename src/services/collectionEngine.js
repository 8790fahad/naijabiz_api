const crypto = require("crypto");
const { Op } = require("sequelize");
const { uuid } = require("../utils/ids");
const db = require("../models");
const logger = require("../config/logger");
const { OSM_TAG_GROUPS } = require("../data/classifications");
const { createAdapter } = require("./adapters");
const { ingestBatch } = require("./ingestService");
const { waitForSlot } = require("./rateLimiter");

function fingerprint(parts) {
  return crypto.createHash("sha1").update(parts.join("|")).digest("hex");
}

function tilesForState(state, size = 0.35) {
  const minLng = Number(state.minLng);
  const minLat = Number(state.minLat);
  const maxLng = Number(state.maxLng);
  const maxLat = Number(state.maxLat);
  const tiles = [];
  for (let lat = minLat; lat < maxLat; lat += size) {
    for (let lng = minLng; lng < maxLng; lng += size) {
      tiles.push([lng, lat, Math.min(lng + size, maxLng), Math.min(lat + size, maxLat)]);
    }
  }
  return tiles;
}

async function logJob(jobId, level, message, meta) {
  await db.CollectionJobLog.create({ jobId, level, message, meta: meta || null });
}

async function bumpJob(jobId, inc = {}) {
  const job = await db.CollectionJob.findByPk(jobId);
  if (!job) return;
  const next = {};
  for (const key of ["savedCount", "discoveredCount", "duplicateCount", "failedCount", "enrichedCount", "progressDone"]) {
    if (inc[key]) next[key] = (job[key] || 0) + inc[key];
  }
  if (Object.keys(next).length) await job.update(next);
}

async function shouldSkipCompleted(fp) {
  const done = await db.CollectionTask.findOne({ where: { fingerprint: fp, status: "completed" } });
  return Boolean(done);
}

async function enqueueTask(jobId, type, payload, fp) {
  if (await shouldSkipCompleted(fp)) return false;
  await db.CollectionTask.findOrCreate({
    where: { fingerprint: fp },
    defaults: {
      id: uuid(),
      jobId,
      type,
      fingerprint: fp,
      payload,
      status: "pending",
      runAfter: new Date(),
    },
  });
  return true;
}

async function startNationwide({ userId, sourceSlug = "osm-overpass", mode = "full" }) {
  const source = await db.BusinessSource.findOne({ where: { slug: sourceSlug, enabled: true } });
  if (!source) throw Object.assign(new Error("Enabled source not found"), { status: 400 });
  const running = await db.CollectionJob.findOne({
    where: { type: "nationwide_discovery", status: { [Op.in]: ["queued", "running", "paused"] } },
  });
  if (running) {
    throw Object.assign(new Error("A nationwide extraction job is already active"), { status: 409, jobId: running.id });
  }
  const states = await db.NigerianState.findAll({ order: [["name", "ASC"]] });
  const job = await db.CollectionJob.create({
    id: uuid(),
    type: "nationwide_discovery",
    status: "queued",
    sourceId: source.id,
    createdBy: userId,
    config: { mode, sourceSlug },
    coverageNote:
      "Coverage is limited to configured, permitted sources (primarily OpenStreetMap POIs). This is not a complete census of Nigerian businesses.",
  });
  let tasks = 0;
  for (const state of states) {
    for (const tagGroup of OSM_TAG_GROUPS) {
      const fp = fingerprint(["overpass", state.code, tagGroup.key, "state", mode]);
      const ok = await enqueueTask(
        job.id,
        "state_discovery",
        { stateCode: state.code, iso: state.iso3166_2, tagGroup, mode },
        fp
      );
      if (ok) tasks += 1;
    }
  }
  await job.update({ progressTotal: tasks, status: "queued" });
  await logJob(
    job.id,
    "info",
    `Nationwide extraction queued: ${tasks} geographic/category tasks across ${states.length} states + FCT.`
  );
  return job;
}

async function startStateDiscovery({ userId, stateCode, sourceSlug = "osm-overpass" }) {
  const source = await db.BusinessSource.findOne({ where: { slug: sourceSlug, enabled: true } });
  const state = await db.NigerianState.findOne({ where: { code: stateCode } });
  if (!state) throw Object.assign(new Error("Unknown state"), { status: 400 });
  const job = await db.CollectionJob.create({
    id: uuid(),
    type: "state_discovery",
    status: "queued",
    sourceId: source.id,
    createdBy: userId,
    config: { stateCode, sourceSlug },
  });
  let tasks = 0;
  for (const tagGroup of OSM_TAG_GROUPS) {
    const fp = fingerprint(["overpass", state.code, tagGroup.key, "adhoc"]);
    const ok = await enqueueTask(job.id, "state_discovery", { stateCode: state.code, iso: state.iso3166_2, tagGroup }, fp);
    if (ok) tasks += 1;
  }
  await job.update({ progressTotal: tasks });
  return job;
}

async function lookupMaps() {
  const categories = await db.BusinessCategory.findAll();
  const categoryBySlug = Object.fromEntries(categories.map((c) => [c.slug, c]));
  const states = await db.NigerianState.findAll();
  const stateByCode = Object.fromEntries(states.map((s) => [s.code, s]));
  const lgas = await db.LocalGovernmentArea.findAll();
  const lgaByState = {};
  for (const l of lgas) {
    lgaByState[l.stateId] = lgaByState[l.stateId] || {};
    lgaByState[l.stateId][l.name.toLowerCase()] = l;
  }
  return { categoryBySlug, stateByCode, lgaByState };
}

function readPayload(task) {
  let p = task.payload;
  if (typeof p === "string") {
    try {
      p = JSON.parse(p);
    } catch {
      p = {};
    }
  }
  return p || {};
}

async function processStateDiscovery(task) {
  const source = await db.BusinessSource.findOne({ where: { adapterKey: "overpass", enabled: true } });
  if (!source) throw new Error("Overpass source disabled");
  const payload = readPayload(task);
  const { stateCode, iso, tagGroup, bbox } = payload;
  if (!stateCode) throw new Error(`Task ${task.id} missing stateCode in payload`);
  await waitForSlot("overpass", source.minIntervalMs || 8000);
  const adapter = createAdapter(source);
  const state = await db.NigerianState.findOne({ where: { code: stateCode } });
  const records = await adapter.discoverBusinesses({
    iso,
    bbox: bbox || (state ? [Number(state.minLng), Number(state.minLat), Number(state.maxLng), Number(state.maxLat)] : null),
    tagGroup,
    stateCode,
    stateName: state?.name,
  });
  const maps = await lookupMaps();
  const stats = await ingestBatch(records, {
    source,
    jobId: task.jobId,
    categoryBySlug: maps.categoryBySlug,
    state,
    lgaByName: maps.lgaByState[state?.id] || {},
  });
  await db.BusinessSource.update({ health: "healthy", lastSuccessAt: new Date(), lastError: null }, { where: { id: source.id } });
  await bumpJob(task.jobId, {
    discoveredCount: records.length,
    savedCount: stats.saved,
    duplicateCount: stats.duplicates,
    failedCount: stats.failed,
    progressDone: 1,
  });
  await logJob(
    task.jobId,
    "info",
    `${stateCode} ${tagGroup.key}: discovered ${records.length}, saved ${stats.saved}, duplicates ${stats.duplicates}`
  );

  if (process.env.ENRICHMENT_ENABLED !== "false") {
    const withWeb = records.filter((r) => r.website).slice(0, 25);
    for (const r of withWeb) {
      const biz = await db.Business.findOne({ where: { sourceId: source.id, sourceRef: r.sourceRef } });
      if (!biz) continue;
      const fp = fingerprint(["enrich", biz.id]);
      await enqueueTask(task.jobId, "website_enrichment", { businessId: biz.id }, fp);
    }
  }
}

async function processEnrichment(task) {
  const source = await db.BusinessSource.findOne({ where: { adapterKey: "website_enrichment" } });
  if (!source?.enabled) return;
  await waitForSlot("enrichment", source.minIntervalMs || 5000);
  const biz = await db.Business.findByPk(readPayload(task).businessId);
  if (!biz?.website) return;
  const adapter = createAdapter(source);
  const result = await adapter.extractBusinessDetails({ website: biz.website, email: biz.email, phone: biz.phone });
  if (result.skipped) {
    await logJob(task.jobId, "info", `Enrichment skipped ${biz.name}: ${result.reason}`);
    return;
  }
  const patch = { lastEnrichedAt: new Date() };
  if (!biz.email && result.email) patch.email = result.email;
  if (!biz.phone && result.phone) {
    patch.phone = result.phone;
    patch.normalizedPhone = result.phone;
  }
  if (!biz.description && result.description) patch.description = result.description;
  await biz.update(patch);
  if (result.emails?.length || result.phones?.length) {
    const contacts = [];
    for (const email of result.emails || []) {
      contacts.push({
        id: uuid(),
        businessId: biz.id,
        type: "email",
        value: email,
        sourceUrl: result.sourceUrl,
        extractedAt: result.extractedAt,
      });
    }
    for (const phone of result.phones || []) {
      contacts.push({
        id: uuid(),
        businessId: biz.id,
        type: "phone",
        value: phone,
        sourceUrl: result.sourceUrl,
        extractedAt: result.extractedAt,
      });
    }
    if (contacts.length) await db.BusinessContact.bulkCreate(contacts);
  }
  if (result.social?.length) {
    await db.BusinessSocialLink.bulkCreate(
      result.social.map((s) => ({
        id: uuid(),
        businessId: biz.id,
        network: s.network,
        url: s.url,
        sourceUrl: s.sourceUrl,
        extractedAt: s.extractedAt,
      }))
    );
  }
  await bumpJob(task.jobId, { enrichedCount: 1, progressDone: 0 });
}

async function processExport(task) {
  const exportService = require("./exportService");
  await exportService.runExport(readPayload(task).exportJobId);
}

async function processTask(task) {
  if (task.type === "state_discovery" || task.type === "lga_discovery" || task.type === "category_discovery") {
    await processStateDiscovery(task);
    return;
  }
  if (task.type === "website_enrichment") {
    await processEnrichment(task);
    return;
  }
  if (task.type === "export_generation") {
    await processExport(task);
    return;
  }
  if (task.type === "duplicate_detection") {
    return;
  }
  if (task.type === "data_validation") {
    return;
  }
}

async function claimNextTask() {
  const pausedJobIds = (
    await db.CollectionJob.findAll({
      where: { status: { [Op.in]: ["paused", "cancelled"] } },
      attributes: ["id"],
    })
  ).map((j) => j.id);
  const where = {
    status: "pending",
    runAfter: { [Op.or]: [{ [Op.lte]: new Date() }, { [Op.is]: null }] },
  };
  if (pausedJobIds.length) where.jobId = { [Op.notIn]: pausedJobIds };
  const task = await db.CollectionTask.findOne({ where, order: [["created_at", "ASC"]] });
  if (!task) return null;
  await task.update({ status: "running", attempts: task.attempts + 1 });
  const job = await db.CollectionJob.findByPk(task.jobId);
  if (job && job.status === "queued") await job.update({ status: "running", startedAt: new Date() });
  return task;
}

function backoffMs(attempts) {
  return Math.min(15 * 60 * 1000, 2000 * 2 ** Math.min(attempts, 8));
}

async function finishJobIfDone(jobId) {
  const pending = await db.CollectionTask.count({
    where: { jobId, status: { [Op.in]: ["pending", "running"] } },
  });
  if (pending > 0) return;
  const job = await db.CollectionJob.findByPk(jobId);
  if (!job || ["completed", "cancelled", "failed"].includes(job.status)) return;
  const failed = await db.CollectionTask.count({ where: { jobId, status: "failed" } });
  await job.update({
    status: failed && job.savedCount === 0 ? "failed" : "completed",
    finishedAt: new Date(),
  });
  await logJob(jobId, "info", "Job finished. Coverage remains limited to permitted sources; not a complete national census.");
}

async function runOnce() {
  const task = await claimNextTask();
  if (!task) return false;
  try {
    await processTask(task);
    await task.update({ status: "completed", lastError: null });
    await finishJobIfDone(task.jobId);
  } catch (err) {
    logger.error(err);
    const retry = task.attempts < task.maxAttempts;
    await task.update({
      status: retry ? "pending" : "failed",
      lastError: err.message,
      runAfter: retry ? new Date(Date.now() + backoffMs(task.attempts)) : new Date(),
    });
    await logJob(task.jobId, "error", err.message, { taskId: task.id, type: task.type });
    await bumpJob(task.jobId, { failedCount: retry ? 0 : 1 });
    if (!retry) await finishJobIfDone(task.jobId);
    const source = await db.BusinessSource.findOne({ where: { adapterKey: "overpass" } });
    if (source) await source.update({ health: "degraded", lastErrorAt: new Date(), lastError: err.message });
  }
  return true;
}

async function pauseJob(id) {
  const job = await db.CollectionJob.findByPk(id);
  if (!job) throw Object.assign(new Error("Job not found"), { status: 404 });
  await job.update({ status: "paused", pausedAt: new Date() });
  await logJob(id, "info", "Job paused");
  return job;
}

async function resumeJob(id) {
  const job = await db.CollectionJob.findByPk(id);
  if (!job) throw Object.assign(new Error("Job not found"), { status: 404 });
  await job.update({ status: "running", pausedAt: null });
  await logJob(id, "info", "Job resumed");
  return job;
}

async function cancelJob(id) {
  const job = await db.CollectionJob.findByPk(id);
  if (!job) throw Object.assign(new Error("Job not found"), { status: 404 });
  await job.update({ status: "cancelled", finishedAt: new Date() });
  await db.CollectionTask.update({ status: "cancelled" }, { where: { jobId: id, status: { [Op.in]: ["pending", "running"] } } });
  await logJob(id, "info", "Job cancelled");
  return job;
}

module.exports = {
  startNationwide,
  startStateDiscovery,
  enqueueTask,
  fingerprint,
  runOnce,
  pauseJob,
  resumeJob,
  cancelJob,
  processTask,
};
