const express = require("express");
const { uuid } = require("../utils/ids");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();

router.post("/public", async (req, res, next) => {
  try {
    const row = await db.CorrectionRequest.create({
      id: uuid(),
      businessId: req.body.businessId || null,
      requesterName: req.body.requesterName || null,
      requesterEmail: req.body.requesterEmail,
      type: req.body.type || "correction",
      message: req.body.message,
    });
    res.status(201).json({ id: row.id, message: "Request received" });
  } catch (err) {
    next(err);
  }
});

router.get("/", authenticate, requirePermission("businesses.write"), async (req, res, next) => {
  try {
    res.json(await db.CorrectionRequest.findAll({ include: [db.Business], order: [["createdAt", "DESC"]] }));
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", authenticate, requirePermission("businesses.write"), async (req, res, next) => {
  try {
    const row = await db.CorrectionRequest.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: "Not found" });
    await row.update({
      status: req.body.status || row.status,
      resolution: req.body.resolution,
      handledBy: req.user.id,
    });
    res.json(row);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
