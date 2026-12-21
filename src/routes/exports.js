const express = require("express");
const path = require("path");
const { uuid } = require("../utils/ids");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");
const { audit } = require("../services/audit");
const { DEFAULT_COLUMNS } = require("../services/exportService");
const engine = require("../services/collectionEngine");

const router = express.Router();
router.use(authenticate, requirePermission("exports.create"));

router.get("/columns", (req, res) => res.json(DEFAULT_COLUMNS));

router.get("/", async (req, res, next) => {
  try {
    res.json(await db.ExportJob.findAll({ order: [["createdAt", "DESC"]], limit: 50 }));
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const format = req.body.format || "xlsx";
    if (!["xlsx", "csv", "json"].includes(format)) return res.status(400).json({ error: "Invalid format" });
    const job = await db.ExportJob.create({
      id: uuid(),
      format,
      filters: req.body.filters || {},
      columns: req.body.columns || DEFAULT_COLUMNS,
      createdBy: req.user.id,
      status: "queued",
    });
    const coll = await db.CollectionJob.create({
      id: uuid(),
      type: "export_generation",
      status: "queued",
      createdBy: req.user.id,
      config: { exportJobId: job.id },
      progressTotal: 1,
    });
    await engine.enqueueTask(
      coll.id,
      "export_generation",
      { exportJobId: job.id },
      engine.fingerprint(["export", job.id])
    );
    await job.update({ collectionJobId: coll.id });
    await audit(req, "export.create", "export_job", job.id);
    res.status(201).json(job);
  } catch (err) {
    next(err);
  }
});

router.get("/:id/download", async (req, res, next) => {
  try {
    const job = await db.ExportJob.findByPk(req.params.id);
    if (!job || job.status !== "completed" || !job.filePath) {
      return res.status(404).json({ error: "Export not ready" });
    }
    res.download(path.resolve(job.filePath));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
