const express = require("express");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");
const { audit } = require("../services/audit");
const { completenessScore } = require("../utils/normalize");

const router = express.Router();
router.use(authenticate, requirePermission("duplicates.manage"));

router.get("/", async (req, res, next) => {
  try {
    const rows = await db.DuplicateCandidate.findAll({
      where: { status: req.query.status || "pending" },
      include: [
        { model: db.Business, as: "business" },
        { model: db.Business, as: "match" },
      ],
      order: [["score", "DESC"]],
      limit: 100,
    });
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post("/:id/dismiss", async (req, res, next) => {
  try {
    const row = await db.DuplicateCandidate.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: "Not found" });
    await row.update({ status: "dismissed", reviewedBy: req.user.id, reviewedAt: new Date() });
    await audit(req, "duplicate.dismiss", "duplicate", row.id);
    res.json(row);
  } catch (err) {
    next(err);
  }
});

router.post("/:id/merge", async (req, res, next) => {
  try {
    const row = await db.DuplicateCandidate.findByPk(req.params.id, {
      include: [
        { model: db.Business, as: "business" },
        { model: db.Business, as: "match" },
      ],
    });
    if (!row) return res.status(404).json({ error: "Not found" });
    const a = row.business;
    const b = row.match;
    const keep = (a.completenessScore || 0) >= (b.completenessScore || 0) ? a : b;
    const drop = keep.id === a.id ? b : a;
    const fields = ["phone", "email", "website", "address", "description", "latitude", "longitude", "cacNumber", "city"];
    const patch = {};
    fields.forEach((f) => {
      if (!keep[f] && drop[f]) patch[f] = drop[f];
    });
    patch.completenessScore = completenessScore({ ...keep.toJSON(), ...patch });
    await db.sequelize.transaction(async (t) => {
      await keep.update(patch, { transaction: t });
      await drop.update({ mergedIntoId: keep.id }, { transaction: t });
      await row.update(
        { status: "merged", reviewedBy: req.user.id, reviewedAt: new Date() },
        { transaction: t }
      );
    });
    await audit(req, "duplicate.merge", "business", keep.id, { dropped: drop.id });
    res.json({ kept: keep.id, dropped: drop.id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
