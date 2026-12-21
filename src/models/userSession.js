const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const UserSession = sequelize.define(
  "UserSession",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    userId: { type: DataTypes.CHAR(36), allowNull: false },
    tokenJti: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    userAgent: { type: DataTypes.STRING(255) },
    ipAddress: { type: DataTypes.STRING(64) },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    revokedAt: { type: DataTypes.DATE },
  },
  { tableName: "user_sessions", indexes: [{ fields: ["user_id"] }] }
);

module.exports = UserSession;
