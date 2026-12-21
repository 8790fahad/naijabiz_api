const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CollectionJobLog = sequelize.define(
  "CollectionJobLog",
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    jobId: { type: DataTypes.CHAR(36), allowNull: false },
    level: { type: DataTypes.ENUM("info", "warn", "error"), defaultValue: "info" },
    message: { type: DataTypes.TEXT, allowNull: false },
    meta: { type: DataTypes.JSON },
  },
  { tableName: "collection_job_logs", indexes: [{ fields: ["job_id"] }, { fields: ["created_at"] }] }
);

module.exports = CollectionJobLog;
