const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ExportJob = sequelize.define(
  "ExportJob",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    collectionJobId: { type: DataTypes.CHAR(36) },
    format: { type: DataTypes.ENUM("xlsx", "csv", "json"), allowNull: false },
    filters: { type: DataTypes.JSON },
    columns: { type: DataTypes.JSON },
    status: { type: DataTypes.ENUM("queued", "running", "completed", "failed"), defaultValue: "queued" },
    filePath: { type: DataTypes.STRING(500) },
    rowCount: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    createdBy: { type: DataTypes.CHAR(36) },
    errorMessage: { type: DataTypes.TEXT },
  },
  { tableName: "export_jobs" }
);

module.exports = ExportJob;
