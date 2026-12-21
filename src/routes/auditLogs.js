const express = require("express");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requirePermission("audit.read"));

router.get("/", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = 50;
    const { rows, count } = await db.AuditLog.findAndCountAll({
      include: [{ model: db.User, attributes: ["email", "firstName", "lastName"] }],
      order: [["createdAt", "DESC"]],
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });
    res.json({ rows, count, page, pageSize });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
