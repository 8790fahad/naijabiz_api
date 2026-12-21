const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const BusinessFieldProvenance = sequelize.define(
  "BusinessFieldProvenance",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    businessId: { type: DataTypes.CHAR(36), allowNull: false },
    fieldName: { type: DataTypes.STRING(64), allowNull: false },
    sourceId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    sourceUrl: { type: DataTypes.STRING(700) },
    collectedAt: { type: DataTypes.DATE, allowNull: false },
  },
  {
    tableName: "business_field_provenance",
    indexes: [{ fields: ["business_id"] }, { fields: ["field_name"] }],
  }
);

module.exports = BusinessFieldProvenance;
