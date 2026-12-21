const cron = require("node-cron");
const db = require("../models");
const logger = require("../config/logger");
const { startNationwide } = require("../services/collectionEngine");

function startScheduler() {
  const jobs = [
    { expr: "0 2 * * *", name: "daily_new_discovery" },
    { expr: "0 3 * * 0", name: "weekly_collection" },
    { expr: "0 4 1 * *", name: "monthly_collection" },
    { expr: "0 5 * * 3", name: "reenrich_stale" },
  ];
  for (const def of jobs) {
    if (!cron.validate(def.expr)) continue;
    cron.schedule(def.expr, async () => {
      const sc = await db.ScheduleConfig.findOne({ where: { name: def.name, enabled: true } });
      if (!sc) return;
      try {
        if (sc.jobType === "nationwide_discovery") {
          await startNationwide({ userId: null, mode: sc.config?.mode || "incremental" });
        }
        await sc.update({ lastRunAt: new Date() });
        logger.info(`Schedule ${sc.name} started`);
      } catch (err) {
        if (!/already active/.test(err.message)) logger.warn(`Schedule ${sc.name}: ${err.message}`);
      }
    });
  }
}

module.exports = { startScheduler };
