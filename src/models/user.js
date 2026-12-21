const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const User = sequelize.define(
  "User",
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    firstName: { type: DataTypes.STRING(80), allowNull: false },
    lastName: { type: DataTypes.STRING(80), allowNull: false },
    email: { type: DataTypes.STRING(191), allowNull: false, unique: true },
    passwordHash: { type: DataTypes.STRING(255), allowNull: false },
    roleId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    status: { type: DataTypes.ENUM("active", "disabled"), defaultValue: "active" },
    lastLoginAt: { type: DataTypes.DATE },
    passwordResetToken: { type: DataTypes.STRING(128) },
    passwordResetExpires: { type: DataTypes.DATE },
  },
  { tableName: "users", paranoid: true }
);

module.exports = User;
