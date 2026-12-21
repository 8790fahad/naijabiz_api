const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const LocalGovernmentArea = sequelize.define(
  "LocalGovernmentArea",
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    stateId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false },
    slug: { type: DataTypes.STRING(140), allowNull: false },
    headquarters: { type: DataTypes.STRING(120) },
    minLng: { type: DataTypes.DECIMAL(10, 6) },
    minLat: { type: DataTypes.DECIMAL(10, 6) },
    maxLng: { type: DataTypes.DECIMAL(10, 6) },
    maxLat: { type: DataTypes.DECIMAL(10, 6) },
  },
  {
    tableName: "local_government_areas",
    indexes: [{ unique: true, fields: ["state_id", "slug"] }, { fields: ["state_id"] }],
  }
);

module.exports = LocalGovernmentArea;
