const express = require("express");
const Joi = require("joi");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");
const { audit } = require("../services/audit");

const router = express.Router();
router.use(authenticate);

router.get("/", async (req, res, next) => {
  try {
    res.json(await db.BusinessCategory.findAll({ include: [db.Industry], order: [["name", "ASC"]] }));
  } catch (err) {
    next(err);
  }
});

router.post("/", requirePermission("categories.manage"), async (req, res, next) => {
  try {
    const { value, error } = Joi.object({
      name: Joi.string().required(),
      slug: Joi.string().required(),
      industryId: Joi.number().optional(),
      description: Joi.string().allow("", null),
      osmTags: Joi.any().optional(),
    }).validate(req.body);
    if (error) return res.status(400).json({ error: error.message });
    const row = await db.BusinessCategory.create(value);
    await audit(req, "category.create", "category", row.id);
    res.status(201).json(row);
  } catch (err) {
    next(err);
  }
});

router.put("/:id", requirePermission("categories.manage"), async (req, res, next) => {
  try {
    const row = await db.BusinessCategory.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: "Not found" });
    await row.update(req.body);
    await audit(req, "category.update", "category", row.id);
    res.json(row);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", requirePermission("categories.manage"), async (req, res, next) => {
  try {
    const row = await db.BusinessCategory.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: "Not found" });
    await row.destroy();
    await audit(req, "category.delete", "category", req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get("/industries", async (req, res, next) => {
  try {
    res.json(await db.Industry.findAll({ order: [["name", "ASC"]] }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
