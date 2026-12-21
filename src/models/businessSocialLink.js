const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const BusinessSocialLink = sequelize.define(
  "BusinessSocialLink",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    businessId: { type: DataTypes.CHAR(36), allowNull: false },
    network: { type: DataTypes.STRING(40), allowNull: false },
    url: { type: DataTypes.STRING(500), allowNull: false },
    sourceUrl: { type: DataTypes.STRING(700) },
    extractedAt: { type: DataTypes.DATE },
  },
  { tableName: "business_social_links", indexes: [{ fields: ["business_id"] }] }
);

module.exports = BusinessSocialLink;
