const express = require("express");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");
const { audit } = require("../services/audit");

const router = express.Router();
router.use(authenticate, requirePermission("collection.manage"));

router.get("/", async (req, res, next) => {
  try {
    res.json(await db.ScheduleConfig.findAll({ order: [["name", "ASC"]] }));
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const row = await db.ScheduleConfig.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: "Not found" });
    const patch = {};
    ["enabled", "cronExpr", "config"].forEach((k) => {
      if (req.body[k] !== undefined) patch[k] = req.body[k];
    });
    await row.update(patch);
    await audit(req, "schedule.update", "schedule", row.id);
    res.json(row);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
