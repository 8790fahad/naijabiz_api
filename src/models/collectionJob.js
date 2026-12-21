const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CollectionJob = sequelize.define(
  "CollectionJob",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    type: {
      type: DataTypes.ENUM(
        "nationwide_discovery",
        "state_discovery",
        "lga_discovery",
        "category_discovery",
        "website_enrichment",
        "data_validation",
        "duplicate_detection",
        "export_generation"
      ),
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("queued", "running", "paused", "completed", "failed", "cancelled"),
      defaultValue: "queued",
    },
    parentJobId: { type: DataTypes.CHAR(36) },
    sourceId: { type: DataTypes.INTEGER.UNSIGNED },
    config: { type: DataTypes.JSON },
    progressTotal: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    progressDone: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    discoveredCount: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    savedCount: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    duplicateCount: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    failedCount: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    enrichedCount: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    coverageNote: { type: DataTypes.TEXT },
    errorMessage: { type: DataTypes.TEXT },
    createdBy: { type: DataTypes.CHAR(36) },
    startedAt: { type: DataTypes.DATE },
    finishedAt: { type: DataTypes.DATE },
    pausedAt: { type: DataTypes.DATE },
  },
  { tableName: "collection_jobs", indexes: [{ fields: ["status"] }, { fields: ["type"] }, { fields: ["created_at"] }] }
);

module.exports = CollectionJob;
