const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const DuplicateCandidate = sequelize.define(
  "DuplicateCandidate",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    businessId: { type: DataTypes.CHAR(36), allowNull: false },
    matchBusinessId: { type: DataTypes.CHAR(36), allowNull: false },
    score: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
    reasons: { type: DataTypes.JSON },
    status: { type: DataTypes.ENUM("pending", "merged", "dismissed"), defaultValue: "pending" },
    reviewedBy: { type: DataTypes.CHAR(36) },
    reviewedAt: { type: DataTypes.DATE },
  },
  {
    tableName: "duplicate_candidates",
    indexes: [
      { unique: true, fields: ["business_id", "match_business_id"] },
      { fields: ["status"] },
    ],
  }
);

module.exports = DuplicateCandidate;
