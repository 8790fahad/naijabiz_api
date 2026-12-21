require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const swaggerUi = require("swagger-ui-express");
const logger = require("./config/logger");
const { specs } = require("./config/swagger");
const { errorHandler } = require("./middleware/errorHandler");
const { ensureDatabase } = require("./scripts/sync");
const seed = require("./scripts/seed");
const { startWorkers } = require("./jobs/queue");
const { startScheduler } = require("./jobs/scheduler");

const app = express();
const port = Number(process.env.PORT || 43010);

app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      const allowed = (process.env.FRONTEND_URL || "http://localhost:5178")
        .split(",")
        .map((s) => s.trim());
      allowed.push("http://localhost:5178", "http://127.0.0.1:5178");
      if (allowed.includes(origin) || process.env.NODE_ENV !== "production") return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(morgan("combined"));
app.use(
  rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.get("/health", async (req, res) => {
  const db = require("./models");
  try {
    await db.sequelize.authenticate();
    res.json({
      status: "ok",
      service: "naijabiz-api",
      time: new Date().toISOString(),
      database: "up",
    });
  } catch {
    res.status(503).json({ status: "degraded", database: "down" });
  }
});

app.get("/", (req, res) => {
  res.json({
    name: "NaijaBiz Intelligence API",
    docs: "/api-docs",
    health: "/health",
  });
});

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(specs));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/dashboard", require("./routes/dashboard"));
app.use("/api/businesses", require("./routes/businesses"));
app.use("/api/categories", require("./routes/categories"));
app.use("/api/industries", require("./routes/industries"));
app.use("/api/locations", require("./routes/locations"));
app.use("/api/sources", require("./routes/sources"));
app.use("/api/collection-jobs", require("./routes/collectionJobs"));
app.use("/api/verification", require("./routes/verification"));
app.use("/api/duplicates", require("./routes/duplicates"));
app.use("/api/exports", require("./routes/exports"));
app.use("/api/users", require("./routes/users"));
app.use("/api/audit-logs", require("./routes/auditLogs"));
app.use("/api/corrections", require("./routes/corrections"));
app.use("/api/schedules", require("./routes/schedules"));

app.use(errorHandler);

async function boot() {
  await ensureDatabase();
  const db = require("./models");
  await db.sequelize.sync();
  const users = await db.User.count();
  if (!users) await seed();
  startWorkers();
  startScheduler();
  app.listen(port, () => {
    logger.info(`NaijaBiz API listening on ${port}`);
  });
}

if (require.main === module) {
  boot().catch((err) => {
    logger.error(err);
    process.exit(1);
  });
}

module.exports = app;
