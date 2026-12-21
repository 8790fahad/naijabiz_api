const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ScheduleConfig = sequelize.define(
  "ScheduleConfig",
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(80), unique: true, allowNull: false },
    cronExpr: { type: DataTypes.STRING(64), allowNull: false },
    jobType: { type: DataTypes.STRING(64), allowNull: false },
    config: { type: DataTypes.JSON },
    enabled: { type: DataTypes.BOOLEAN, defaultValue: false },
    lastRunAt: { type: DataTypes.DATE },
  },
  { tableName: "schedule_configs" }
);

module.exports = ScheduleConfig;
