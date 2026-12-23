const express = require("express");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");
const { audit } = require("../services/audit");
const engine = require("../services/collectionEngine");
const { uuid } = require("../utils/ids");
const { createAdapter } = require("../services/adapters");
const { ingestBatch } = require("../services/ingestService");
const { DEFAULT_COLUMNS } = require("../services/exportService");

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

router.get("/:id/businesses", requirePermission("collection.run", "dashboard.read"), async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 25)));
    const { rows, count } = await db.CollectionJobBusiness.findAndCountAll({
      where: { jobId: req.params.id },
      include: [
        {
          model: db.Business,
          include: [db.BusinessCategory, db.NigerianState, db.LocalGovernmentArea],
        },
      ],
      order: [["createdAt", "DESC"]],
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });
    res.json({ rows: rows.map((r) => r.Business).filter(Boolean), count, page, pageSize });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/export", requirePermission("exports.create"), async (req, res, next) => {
  try {
    const job = await db.CollectionJob.findByPk(req.params.id);
    if (!job) return res.status(404).json({ error: "Not found" });
    const format = req.body.format || "csv";
    if (!["xlsx", "csv", "json"].includes(format)) return res.status(400).json({ error: "Invalid format" });
    const exportJob = await db.ExportJob.create({
      id: uuid(),
      format,
      filters: { collectionJobId: job.id },
      columns: req.body.columns || DEFAULT_COLUMNS,
      createdBy: req.user.id,
      status: "queued",
    });
    const coll = await db.CollectionJob.create({
      id: uuid(),
      type: "export_generation",
      status: "queued",
      createdBy: req.user.id,
      config: { exportJobId: exportJob.id },
      progressTotal: 1,
    });
    await engine.enqueueTask(
      coll.id,
      "export_generation",
      { exportJobId: exportJob.id },
      engine.fingerprint(["export", exportJob.id])
    );
    await exportJob.update({ collectionJobId: coll.id });
    await audit(req, "export.create", "export_job", exportJob.id, { collectionJobId: job.id });
    res.status(201).json(exportJob);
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
      categorySlugs: Array.isArray(req.body.categorySlugs) ? req.body.categorySlugs : [],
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
      mode: req.body.mode || "full",
      categorySlugs: Array.isArray(req.body.categorySlugs) ? req.body.categorySlugs : [],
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
