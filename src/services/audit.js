const db = require("../models");

async function audit(req, action, entityType, entityId, meta) {
  await db.AuditLog.create({
    userId: req.user?.id || null,
    action,
    entityType,
    entityId: entityId != null ? String(entityId) : null,
    ipAddress: req.ip,
    meta: meta || null,
  });
}

module.exports = { audit };
