const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const BusinessSource = sequelize.define(
  "BusinessSource",
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    slug: { type: DataTypes.STRING(64), unique: true, allowNull: false },
    name: { type: DataTypes.STRING(160), allowNull: false },
    sourceUrl: { type: DataTypes.STRING(500) },
    sourceType: {
      type: DataTypes.ENUM("api", "open_data", "licensed_dataset", "website", "manual"),
      allowNull: false,
    },
    accessMethod: { type: DataTypes.STRING(64) },
    adapterKey: { type: DataTypes.STRING(64), allowNull: false },
    apiConfig: { type: DataTypes.JSON },
    rateLimitPerMinute: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 6 },
    minIntervalMs: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 8000 },
    licenceStatus: {
      type: DataTypes.ENUM("permitted", "licensed", "unknown", "restricted"),
      defaultValue: "unknown",
    },
    robotsTxtStatus: {
      type: DataTypes.ENUM("compliant", "not_applicable", "blocked", "unchecked"),
      defaultValue: "unchecked",
    },
    enabled: { type: DataTypes.BOOLEAN, defaultValue: true },
    health: {
      type: DataTypes.ENUM("healthy", "degraded", "down", "unconfigured"),
      defaultValue: "unconfigured",
    },
    lastSuccessAt: { type: DataTypes.DATE },
    lastErrorAt: { type: DataTypes.DATE },
    lastError: { type: DataTypes.TEXT },
    notes: { type: DataTypes.TEXT },
  },
  { tableName: "business_sources" }
);

module.exports = BusinessSource;
