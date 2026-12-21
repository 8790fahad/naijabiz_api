require("dotenv").config();
const db = require("../src/models");
(async () => {
  const t = await db.CollectionTask.findOne({ order: [["createdAt", "ASC"]] });
  console.log(JSON.stringify({ id: t.id, payload: t.payload, raw: t.getDataValue("payload") }, null, 2));
  process.exit(0);
})();
