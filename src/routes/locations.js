const express = require("express");
const db = require("../models");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);

router.get("/states", async (req, res, next) => {
  try {
    const states = await db.NigerianState.findAll({
      include: [{ model: db.LocalGovernmentArea, attributes: ["id", "name", "slug"] }],
      order: [["name", "ASC"]],
    });
    res.json(states);
  } catch (err) {
    next(err);
  }
});

router.get("/lgas", async (req, res, next) => {
  try {
    const where = {};
    if (req.query.stateId) where.stateId = req.query.stateId;
    if (req.query.stateCode) {
      const st = await db.NigerianState.findOne({ where: { code: req.query.stateCode } });
      if (st) where.stateId = st.id;
    }
    const lgas = await db.LocalGovernmentArea.findAll({ where, order: [["name", "ASC"]] });
    res.json(lgas);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
