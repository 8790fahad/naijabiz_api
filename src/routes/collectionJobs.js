const express = require("express");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");
const { audit } = require("../services/audit");
const engine = require("../services/collectionEngine");
const { uuid } = require("../utils/ids");
const { createAdapter } = require("../services/adapters");
const { ingestBatch } = require("../services/ingestService");

const router = express.Router();
router.use(authenticate);

router.get("/", requirePermission("collection.run", "dashboard.read"), async (req, res, next) => {
  try {
    const jobs = await db.CollectionJob.findAll({
      include: [db.BusinessSource],
      order: [["createdAt", "DESC"]],
      limit: 100,
    });
    res.json(jobs);
  } catch (err) {
    next(err);
  }
});

router.get("/:id", requirePermission("collection.run", "dashboard.read"), async (req, res, next) => {
  try {
    const job = await db.CollectionJob.findByPk(req.params.id, { include: [db.BusinessSource] });
    if (!job) return res.status(404).json({ error: "Not found" });
    const [tasks, logs] = await Promise.all([
      db.CollectionTask.findAll({ where: { jobId: job.id }, order: [["createdAt", "ASC"]], limit: 200 }),
      db.CollectionJobLog.findAll({ where: { jobId: job.id }, order: [["createdAt", "DESC"]], limit: 100 }),
    ]);
    res.json({ job, tasks, logs });
  } catch (err) {
    next(err);
  }
});

router.post("/nationwide", requirePermission("collection.run"), async (req, res, next) => {
  try {
    const job = await engine.startNationwide({
      userId: req.user.id,
      sourceSlug: req.body.sourceSlug || "osm-overpass",
      mode: req.body.mode || "full",
    });
    await audit(req, "collection.nationwide", "collection_job", job.id);
    res.status(201).json(job);
  } catch (err) {
    next(err);
  }
});

router.post("/state", requirePermission("collection.run"), async (req, res, next) => {
  try {
    const job = await engine.startStateDiscovery({
      userId: req.user.id,
      stateCode: req.body.stateCode,
      sourceSlug: req.body.sourceSlug || "osm-overpass",
    });
    await audit(req, "collection.state", "collection_job", job.id);
    res.status(201).json(job);
  } catch (err) {
    next(err);
  }
});

router.post("/:id/pause", requirePermission("collection.manage"), async (req, res, next) => {
  try {
    res.json(await engine.pauseJob(req.params.id));
  } catch (err) {
    next(err);
  }
});

router.post("/:id/resume", requirePermission("collection.manage"), async (req, res, next) => {
  try {
    res.json(await engine.resumeJob(req.params.id));
  } catch (err) {
    next(err);
  }
});

router.post("/:id/cancel", requirePermission("collection.manage"), async (req, res, next) => {
  try {
    res.json(await engine.cancelJob(req.params.id));
  } catch (err) {
    next(err);
  }
});

router.post("/import-dataset", requirePermission("collection.run"), async (req, res, next) => {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    const source = await db.BusinessSource.findOne({ where: { adapterKey: "licensed_dataset" } });
    const adapter = createAdapter(source);
    const normalized = await adapter.discoverBusinesses({ rows, batchId: uuid() });
    const categories = await db.BusinessCategory.findAll();
    const categoryBySlug = Object.fromEntries(categories.map((c) => [c.slug, c]));
    const stats = await ingestBatch(normalized, { source, categoryBySlug, state: null });
    await audit(req, "collection.import", "source", source.id, { stats, count: rows.length });
    res.json({ imported: rows.length, ...stats });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
