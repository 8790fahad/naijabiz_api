const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CollectionJobBusiness = sequelize.define(
  "CollectionJobBusiness",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    jobId: { type: DataTypes.CHAR(36), allowNull: false },
    businessId: { type: DataTypes.CHAR(36), allowNull: false },
  },
  {
    tableName: "collection_job_businesses",
    indexes: [
      { unique: true, fields: ["job_id", "business_id"] },
      { fields: ["business_id"] },
    ],
  }
);

module.exports = CollectionJobBusiness;
