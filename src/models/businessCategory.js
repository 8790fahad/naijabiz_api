const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const BusinessCategory = sequelize.define(
  "BusinessCategory",
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    slug: { type: DataTypes.STRING(80), unique: true, allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false },
    industryId: { type: DataTypes.INTEGER.UNSIGNED },
    osmTags: { type: DataTypes.JSON },
    description: { type: DataTypes.STRING(255) },
  },
  { tableName: "business_categories" }
);

module.exports = BusinessCategory;
