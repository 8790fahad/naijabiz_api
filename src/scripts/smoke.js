const axios = require("axios");
const base = "http://localhost:43010";

(async () => {
  const health = await axios.get(`${base}/health`);
  console.log("health", health.data.status, health.data.database);
  const login = await axios.post(`${base}/api/auth/login`, {
    email: "admin@naijabiz.local",
    password: "ChangeMeNow!",
  });
  console.log("login", login.data.user.email, login.data.user.role);
  const h = { Authorization: `Bearer ${login.data.token}` };
  const dash = await axios.get(`${base}/api/dashboard`, { headers: h });
  console.log("totals", dash.data.totals);
  const states = await axios.get(`${base}/api/locations/states`, { headers: h });
  console.log("states", states.data.length);
  const cats = await axios.get(`${base}/api/categories`, { headers: h });
  console.log("categories", cats.data.length);
  const sources = await axios.get(`${base}/api/sources`, { headers: h });
  console.log(
    "sources",
    sources.data.map((s) => s.slug)
  );
  const job = await axios.post(
    `${base}/api/collection-jobs/nationwide`,
    { sourceSlug: "osm-overpass" },
    { headers: h }
  );
  console.log("nationwide", job.data.id, job.data.status, "tasks", job.data.progressTotal);
  const listed = await axios.get(`${base}/api/collection-jobs`, { headers: h });
  console.log("jobs", listed.data.length, listed.data[0]?.status);
})().catch((err) => {
  console.error(err.response?.data || err.message);
  process.exit(1);
});
