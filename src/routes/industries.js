const express = require("express");
const db = require("../models");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);

router.get("/", async (req, res, next) => {
  try {
    res.json(await db.Industry.findAll({ order: [["name", "ASC"]] }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
