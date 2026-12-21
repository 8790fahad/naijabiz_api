const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const BusinessContact = sequelize.define(
  "BusinessContact",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    businessId: { type: DataTypes.CHAR(36), allowNull: false },
    type: { type: DataTypes.ENUM("phone", "email", "fax"), allowNull: false },
    value: { type: DataTypes.STRING(191), allowNull: false },
    sourceUrl: { type: DataTypes.STRING(700) },
    extractedAt: { type: DataTypes.DATE },
  },
  { tableName: "business_contacts", indexes: [{ fields: ["business_id"] }] }
);

module.exports = BusinessContact;
