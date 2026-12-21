const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const Joi = require("joi");
const { uuid } = require("../utils/ids");
const db = require("../models");
const { authenticate } = require("../middleware/auth");
const { audit } = require("../services/audit");

const router = express.Router();

function sign(user) {
  const jti = crypto.randomBytes(16).toString("hex");
  const token = jwt.sign(
    { sub: user.id, email: user.email, role: user.Role?.slug, jti },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "12h" }
  );
  return { token, jti };
}

router.post("/login", async (req, res, next) => {
  try {
    const { error, value } = Joi.object({
      email: Joi.string().email({ tlds: { allow: false } }).required(),
      password: Joi.string().required(),
    }).validate(req.body);
    if (error) return res.status(400).json({ error: error.message });
    const user = await db.User.findOne({
      where: { email: value.email.toLowerCase() },
      include: [db.Role],
    });
    if (!user || !(await bcrypt.compare(value.password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    if (user.status !== "active") return res.status(401).json({ error: "Account disabled" });
    const { token, jti } = sign(user);
    const decoded = jwt.decode(token);
    await db.UserSession.create({
      id: uuid(),
      userId: user.id,
      tokenJti: jti,
      userAgent: req.get("user-agent"),
      ipAddress: req.ip,
      expiresAt: new Date(decoded.exp * 1000),
    });
    await user.update({ lastLoginAt: new Date() });
    req.user = user;
    await audit(req, "auth.login", "user", user.id);
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.Role?.slug,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", authenticate, async (req, res, next) => {
  try {
    await req.session.update({ revokedAt: new Date() });
    await audit(req, "auth.logout", "user", req.user.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get("/me", authenticate, async (req, res) => {
  res.json({
    id: req.user.id,
    email: req.user.email,
    firstName: req.user.firstName,
    lastName: req.user.lastName,
    role: req.user.Role?.slug,
    permissions: req.permissions,
  });
});

router.post("/forgot-password", async (req, res, next) => {
  try {
    const email = String(req.body.email || "").toLowerCase();
    const user = await db.User.findOne({ where: { email } });
    if (user) {
      const token = crypto.randomBytes(24).toString("hex");
      await user.update({
        passwordResetToken: token,
        passwordResetExpires: new Date(Date.now() + 60 * 60 * 1000),
      });
      await audit(req, "auth.password_reset_requested", "user", user.id);
    }
    res.json({ message: "If the account exists, a reset token was generated." });
  } catch (err) {
    next(err);
  }
});

router.post("/reset-password", async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const user = await db.User.findOne({ where: { passwordResetToken: token } });
    if (!user || !user.passwordResetExpires || user.passwordResetExpires < new Date()) {
      return res.status(400).json({ error: "Invalid or expired token" });
    }
    await user.update({
      passwordHash: await bcrypt.hash(password, 10),
      passwordResetToken: null,
      passwordResetExpires: null,
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
