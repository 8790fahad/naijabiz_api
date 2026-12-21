const { Sequelize } = require("sequelize");
require("dotenv").config();

const sequelize = new Sequelize(
  process.env.DB_NAME || "naijabiz",
  process.env.DB_USERNAME || "root",
  process.env.DB_PASSWORD || "",
  {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    dialect: process.env.DB_DIALECT || "mysql",
    logging: process.env.SQL_LOG === "true" ? console.log : false,
    dialectOptions: { charset: "utf8mb4" },
    define: {
      charset: "utf8mb4",
      collate: "utf8mb4_unicode_ci",
      underscored: true,
    },
    pool: { max: 15, min: 0, acquire: 30000, idle: 10000 },
  }
);

module.exports = sequelize;
