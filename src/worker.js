require("dotenv").config();
const logger = require("./config/logger");
const { startWorkers } = require("./jobs/queue");
const { startScheduler } = require("./jobs/scheduler");
const seed = require("./scripts/seed");

async function boot() {
  await seed();
  startWorkers();
  startScheduler();
  logger.info("NaijaBiz worker running");
}

boot().catch((err) => {
  logger.error(err);
  process.exit(1);
});
