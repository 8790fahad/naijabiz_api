const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Industry = sequelize.define(
  "Industry",
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    slug: { type: DataTypes.STRING(80), unique: true, allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false },
    description: { type: DataTypes.STRING(255) },
  },
  { tableName: "industries" }
);

module.exports = Industry;
