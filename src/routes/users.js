const express = require("express");
const bcrypt = require("bcryptjs");
const Joi = require("joi");
const { uuid } = require("../utils/ids");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");
const { audit } = require("../services/audit");

const router = express.Router();
router.use(authenticate, requirePermission("users.manage"));

router.get("/", async (req, res, next) => {
  try {
    const users = await db.User.findAll({
      include: [db.Role],
      attributes: { exclude: ["passwordHash", "passwordResetToken"] },
      order: [["createdAt", "DESC"]],
    });
    res.json(users);
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { value, error } = Joi.object({
      firstName: Joi.string().required(),
      lastName: Joi.string().required(),
      email: Joi.string().email({ tlds: { allow: false } }).required(),
      password: Joi.string().min(8).required(),
      roleId: Joi.number().required(),
    }).validate(req.body);
    if (error) return res.status(400).json({ error: error.message });
    const user = await db.User.create({
      id: uuid(),
      firstName: value.firstName,
      lastName: value.lastName,
      email: value.email.toLowerCase(),
      passwordHash: await bcrypt.hash(value.password, 10),
      roleId: value.roleId,
      status: "active",
    });
    await audit(req, "user.create", "user", user.id);
    res.status(201).json({ id: user.id, email: user.email });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const user = await db.User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: "Not found" });
    const patch = {};
    ["firstName", "lastName", "status", "roleId"].forEach((k) => {
      if (req.body[k] !== undefined) patch[k] = req.body[k];
    });
    if (req.body.password) patch.passwordHash = await bcrypt.hash(req.body.password, 10);
    await user.update(patch);
    await audit(req, "user.update", "user", user.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get("/roles", async (req, res, next) => {
  try {
    res.json(await db.Role.findAll({ include: [db.Permission] }));
  } catch (err) {
    next(err);
  }
});

router.get("/sessions/:userId", async (req, res, next) => {
  try {
    res.json(await db.UserSession.findAll({ where: { userId: req.params.userId }, order: [["createdAt", "DESC"]] }));
  } catch (err) {
    next(err);
  }
});

router.post("/sessions/:id/revoke", async (req, res, next) => {
  try {
    const s = await db.UserSession.findByPk(req.params.id);
    if (!s) return res.status(404).json({ error: "Not found" });
    await s.update({ revokedAt: new Date() });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
