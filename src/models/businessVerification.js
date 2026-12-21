const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const BusinessVerification = sequelize.define(
  "BusinessVerification",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    businessId: { type: DataTypes.CHAR(36), allowNull: false },
    status: { type: DataTypes.STRING(40), allowNull: false },
    evidence: { type: DataTypes.TEXT },
    evidenceUrl: { type: DataTypes.STRING(700) },
    reviewedBy: { type: DataTypes.CHAR(36) },
    notes: { type: DataTypes.TEXT },
  },
  { tableName: "business_verifications", indexes: [{ fields: ["business_id"] }] }
);

module.exports = BusinessVerification;
