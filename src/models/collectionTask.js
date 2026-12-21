const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CollectionTask = sequelize.define(
  "CollectionTask",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    jobId: { type: DataTypes.CHAR(36), allowNull: false },
    type: { type: DataTypes.STRING(40), allowNull: false },
    fingerprint: { type: DataTypes.STRING(191), allowNull: false },
    payload: {
      type: DataTypes.JSON,
      allowNull: false,
      get() {
        const raw = this.getDataValue("payload");
        if (!raw) return {};
        if (typeof raw === "object") return raw;
        try {
          return JSON.parse(raw);
        } catch {
          return {};
        }
      },
    },
    status: {
      type: DataTypes.ENUM("pending", "running", "completed", "failed", "skipped", "cancelled"),
      defaultValue: "pending",
    },
    attempts: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    maxAttempts: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 5 },
    runAfter: { type: DataTypes.DATE },
    lastError: { type: DataTypes.TEXT },
  },
  {
    tableName: "collection_tasks",
    indexes: [
      { fields: ["job_id", "status"] },
      { fields: ["status", "run_after"] },
      { unique: true, fields: ["fingerprint"] },
    ],
  }
);

module.exports = CollectionTask;
