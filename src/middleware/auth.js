const jwt = require("jsonwebtoken");
const db = require("../models");

async function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Authentication required" });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const session = await db.UserSession.findOne({ where: { tokenJti: payload.jti } });
    if (!session || session.revokedAt || new Date(session.expiresAt) < new Date()) {
      return res.status(401).json({ error: "Session expired" });
    }
    const user = await db.User.findByPk(payload.sub, {
      include: [{ model: db.Role, include: [db.Permission] }],
    });
    if (!user || user.status !== "active") return res.status(401).json({ error: "Account disabled" });
    req.user = user;
    req.session = session;
    req.permissions = (user.Role?.Permissions || []).map((p) => p.slug);
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

function requirePermission(...slugs) {
  return (req, res, next) => {
    if (req.user?.Role?.slug === "super_admin") return next();
    const ok = slugs.some((s) => req.permissions?.includes(s));
    if (!ok) return res.status(403).json({ error: "Insufficient permissions" });
    next();
  };
}

module.exports = { authenticate, requirePermission };
