const logger = require("../config/logger");
const { runOnce } = require("../services/collectionEngine");

let workerTimer = null;
let bullConnection = null;
let Queue = null;
let Worker = null;

async function tryRedis() {
  if (process.env.USE_REDIS === "false") return null;
  let conn;
  try {
    const IORedis = require("ioredis");
    conn = new IORedis(process.env.REDIS_URL || "redis://127.0.0.1:6379", {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      connectTimeout: 1500,
      lazyConnect: true,
      retryStrategy: () => null,
    });
    conn.on("error", () => {});
    await conn.connect();
    await conn.ping();
    const bullmq = require("bullmq");
    Queue = bullmq.Queue;
    Worker = bullmq.Worker;
    bullConnection = conn;
    logger.info("Redis connected — BullMQ enabled");
    return conn;
  } catch (err) {
    logger.warn(`Redis unavailable (${err.message}). Using in-process job runner.`);
    try {
      if (conn) conn.disconnect();
    } catch {
      /* ignore */
    }
    return null;
  }
}

async function loopInProcess() {
  try {
    const worked = await runOnce();
    workerTimer = setTimeout(loopInProcess, worked ? 50 : 1500);
  } catch (err) {
    logger.error(err);
    workerTimer = setTimeout(loopInProcess, 2500);
  }
}

async function startWorkers() {
  const redis = await tryRedis();
  if (redis && Queue && Worker) {
    const queue = new Queue("naijabiz-collection", { connection: redis });
    new Worker(
      "naijabiz-collection",
      async () => {
        await runOnce();
      },
      { connection: redis, concurrency: 1 }
    );
    setInterval(() => {
      queue.add("tick", {}, { removeOnComplete: 50, removeOnFail: 50 }).catch(() => {});
    }, 2000);
    return;
  }
  loopInProcess();
}

function stopWorkers() {
  if (workerTimer) clearTimeout(workerTimer);
}

module.exports = { startWorkers, stopWorkers };
