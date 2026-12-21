const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const NigerianState = sequelize.define(
  "NigerianState",
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    code: { type: DataTypes.STRING(8), unique: true, allowNull: false },
    name: { type: DataTypes.STRING(64), allowNull: false },
    iso3166_2: { type: DataTypes.STRING(8), unique: true, allowNull: false },
    capital: { type: DataTypes.STRING(64) },
    region: { type: DataTypes.STRING(32) },
    minLng: { type: DataTypes.DECIMAL(10, 6) },
    minLat: { type: DataTypes.DECIMAL(10, 6) },
    maxLng: { type: DataTypes.DECIMAL(10, 6) },
    maxLat: { type: DataTypes.DECIMAL(10, 6) },
    dense: { type: DataTypes.BOOLEAN, defaultValue: false },
  },
  { tableName: "nigerian_states" }
);

module.exports = NigerianState;
