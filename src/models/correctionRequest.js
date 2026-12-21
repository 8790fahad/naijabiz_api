const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CorrectionRequest = sequelize.define(
  "CorrectionRequest",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    businessId: { type: DataTypes.CHAR(36) },
    requesterName: { type: DataTypes.STRING(160) },
    requesterEmail: { type: DataTypes.STRING(191), allowNull: false },
    type: { type: DataTypes.ENUM("correction", "deletion"), allowNull: false },
    message: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.ENUM("open", "in_progress", "resolved", "rejected"), defaultValue: "open" },
    resolution: { type: DataTypes.TEXT },
    handledBy: { type: DataTypes.CHAR(36) },
  },
  { tableName: "correction_requests" }
);

module.exports = CorrectionRequest;
