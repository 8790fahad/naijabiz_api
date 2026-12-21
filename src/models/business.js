const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Business = sequelize.define(
  "Business",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    name: { type: DataTypes.STRING(255), allowNull: false },
    tradingName: { type: DataTypes.STRING(255) },
    normalizedName: { type: DataTypes.STRING(255) },
    description: { type: DataTypes.TEXT },
    industryId: { type: DataTypes.INTEGER.UNSIGNED },
    categoryId: { type: DataTypes.INTEGER.UNSIGNED },
    stateId: { type: DataTypes.INTEGER.UNSIGNED },
    stateCode: { type: DataTypes.STRING(8) },
    lgaId: { type: DataTypes.INTEGER.UNSIGNED },
    city: { type: DataTypes.STRING(120) },
    address: { type: DataTypes.STRING(500) },
    latitude: { type: DataTypes.DECIMAL(10, 7) },
    longitude: { type: DataTypes.DECIMAL(10, 7) },
    phone: { type: DataTypes.STRING(32) },
    normalizedPhone: { type: DataTypes.STRING(20) },
    email: { type: DataTypes.STRING(191) },
    website: { type: DataTypes.STRING(500) },
    normalizedWebsite: { type: DataTypes.STRING(500) },
    sourceId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    sourceUrl: { type: DataTypes.STRING(700) },
    sourceRef: { type: DataTypes.STRING(191) },
    discoveredAt: { type: DataTypes.DATE, allowNull: false },
    lastEnrichedAt: { type: DataTypes.DATE },
    verificationStatus: {
      type: DataTypes.ENUM(
        "unverified",
        "pending_review",
        "website_verified",
        "phone_verified",
        "email_verified",
        "officially_verified"
      ),
      defaultValue: "unverified",
    },
    completenessScore: { type: DataTypes.TINYINT.UNSIGNED, defaultValue: 0 },
    qualityFlags: { type: DataTypes.JSON },
    cacNumber: { type: DataTypes.STRING(32) },
    businessSize: { type: DataTypes.ENUM("micro", "small", "medium", "large", "unknown") },
    osmId: { type: DataTypes.STRING(32) },
    needsReview: { type: DataTypes.BOOLEAN, defaultValue: false },
    mergedIntoId: { type: DataTypes.CHAR(36) },
  },
  {
    tableName: "businesses",
    paranoid: true,
    indexes: [
      { fields: ["normalized_name"] },
      { fields: ["normalized_phone"] },
      { fields: ["normalized_website"] },
      { fields: ["state_code"] },
      { fields: ["category_id"] },
      { fields: ["industry_id"] },
      { fields: ["verification_status"] },
      { fields: ["completeness_score"] },
      { fields: ["discovered_at"] },
      { fields: ["source_id"] },
      { unique: true, fields: ["source_id", "source_ref"], name: "uniq_source_ref" },
      { fields: ["cac_number"] },
      { fields: ["name"] },
    ],
  }
);

module.exports = Business;
