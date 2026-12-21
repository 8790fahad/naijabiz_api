const express = require("express");
const { Op } = require("sequelize");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");
const { audit } = require("../services/audit");

const router = express.Router();
router.use(authenticate, requirePermission("businesses.read"));

const include = [
  db.Industry,
  db.BusinessCategory,
  db.NigerianState,
  db.LocalGovernmentArea,
  db.BusinessSource,
  db.BusinessContact,
  db.BusinessSocialLink,
];

router.get("/", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 25)));
    const where = { mergedIntoId: null };
    if (req.query.q) {
      const q = `%${req.query.q}%`;
      where[Op.or] = [
        { name: { [Op.like]: q } },
        { phone: { [Op.like]: q } },
        { email: { [Op.like]: q } },
        { city: { [Op.like]: q } },
        { address: { [Op.like]: q } },
      ];
    }
    if (req.query.stateId) where.stateId = req.query.stateId;
    if (req.query.stateCode) where.stateCode = req.query.stateCode;
    if (req.query.lgaId) where.lgaId = req.query.lgaId;
    if (req.query.industryId) where.industryId = req.query.industryId;
    if (req.query.categoryId) where.categoryId = req.query.categoryId;
    if (req.query.verificationStatus) where.verificationStatus = req.query.verificationStatus;
    if (req.query.minCompleteness) where.completenessScore = { [Op.gte]: Number(req.query.minCompleteness) };
    if (req.query.hasPhone === "true") where.phone = { [Op.ne]: null };
    if (req.query.hasWebsite === "true") where.website = { [Op.ne]: null };
    if (req.query.hasEmail === "true") where.email = { [Op.ne]: null };
    const sort = req.query.sort === "name" ? ["name", "ASC"] : ["discoveredAt", "DESC"];
    const { rows, count } = await db.Business.findAndCountAll({
      where,
      include: [db.Industry, db.BusinessCategory, db.NigerianState, db.LocalGovernmentArea, db.BusinessSource],
      limit: pageSize,
      offset: (page - 1) * pageSize,
      order: [sort],
      distinct: true,
    });
    res.json({ rows, count, page, pageSize });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const row = await db.Business.findByPk(req.params.id, {
      include: [...include, db.BusinessFieldProvenance, db.BusinessVerification],
    });
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", requirePermission("businesses.write"), async (req, res, next) => {
  try {
    const row = await db.Business.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: "Not found" });
    const allowed = [
      "name",
      "tradingName",
      "description",
      "address",
      "city",
      "phone",
      "email",
      "website",
      "categoryId",
      "industryId",
      "stateId",
      "lgaId",
      "cacNumber",
      "businessSize",
    ];
    const patch = {};
    allowed.forEach((k) => {
      if (req.body[k] !== undefined) patch[k] = req.body[k];
    });
    await row.update(patch);
    await audit(req, "business.update", "business", row.id);
    res.json(row);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", requirePermission("businesses.delete"), async (req, res, next) => {
  try {
    const row = await db.Business.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: "Not found" });
    await row.destroy();
    await audit(req, "business.delete", "business", req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
