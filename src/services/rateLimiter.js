const lastRun = new Map();

async function waitForSlot(key, minIntervalMs) {
  const wait = Number(minIntervalMs || 0);
  if (wait <= 0) return;
  const prev = lastRun.get(key) || 0;
  const due = prev + wait - Date.now();
  if (due > 0) await new Promise((r) => setTimeout(r, due));
  lastRun.set(key, Date.now());
}

module.exports = { waitForSlot };
