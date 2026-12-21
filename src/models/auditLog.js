const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const AuditLog = sequelize.define(
  "AuditLog",
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.CHAR(36) },
    action: { type: DataTypes.STRING(80), allowNull: false },
    entityType: { type: DataTypes.STRING(64) },
    entityId: { type: DataTypes.STRING(64) },
    ipAddress: { type: DataTypes.STRING(64) },
    meta: { type: DataTypes.JSON },
  },
  { tableName: "audit_logs", indexes: [{ fields: ["user_id"] }, { fields: ["created_at"] }, { fields: ["action"] }] }
);

module.exports = AuditLog;
