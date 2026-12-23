const express = require("express");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");
const { audit } = require("../services/audit");
const { slugify } = require("../data/nigeria-geo");

const router = express.Router();
router.use(authenticate, requirePermission("sources.manage", "dashboard.read"));

function isHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

router.get("/", async (req, res, next) => {
  try {
    const sources = await db.BusinessSource.findAll({ order: [["name", "ASC"]] });
    const safe = sources.map((s) => {
      const json = s.toJSON();
      if (json.apiConfig) {
        json.apiConfig = { ...json.apiConfig, apiKey: json.apiConfig.apiKey ? "[stored-on-server]" : undefined };
      }
      return json;
    });
    res.json(safe);
  } catch (err) {
    next(err);
  }
});

router.post("/", requirePermission("sources.manage"), async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const sourceUrl = String(req.body.sourceUrl || "").trim();
    if (!name) return res.status(400).json({ error: "Name is required" });
    if (!isHttpUrl(sourceUrl)) return res.status(400).json({ error: "Enter a valid http:// or https:// link" });
    const duplicate = await db.BusinessSource.findOne({ where: { sourceUrl } });
    if (duplicate) return res.status(409).json({ error: "A source with this link already exists" });

    const base = (`web-${slugify(name)}`.slice(0, 56) || "web-source").replace(/-+$/, "");
    let slug = base;
    let n = 2;
    while (await db.BusinessSource.findOne({ where: { slug } })) {
      slug = `${base}-${n}`;
      n += 1;
    }

    const row = await db.BusinessSource.create({
      slug,
      name,
      sourceUrl,
      sourceType: "website",
      accessMethod: "http_scrape",
      adapterKey: "website_directory",
      licenceStatus: "unknown",
      robotsTxtStatus: "unchecked",
      enabled: req.body.enabled === undefined ? true : Boolean(req.body.enabled),
      health: "healthy",
      rateLimitPerMinute: Number(req.body.rateLimitPerMinute) || 20,
      minIntervalMs:
        req.body.minIntervalMs === undefined ? 3000 : Math.max(0, Number(req.body.minIntervalMs) || 0),
      notes: req.body.notes ? String(req.body.notes) : `External link source: ${sourceUrl}`,
    });
    await audit(req, "source.create", "source", row.id, { sourceUrl });
    res.status(201).json(row);
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", requirePermission("sources.manage"), async (req, res, next) => {
  try {
    const row = await db.BusinessSource.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: "Not found" });
    const allowed = [
      "name",
      "enabled",
      "rateLimitPerMinute",
      "minIntervalMs",
      "licenceStatus",
      "robotsTxtStatus",
      "notes",
      "sourceUrl",
    ];
    const patch = {};
    allowed.forEach((k) => {
      if (req.body[k] !== undefined) patch[k] = req.body[k];
    });
    await row.update(patch);
    await audit(req, "source.update", "source", row.id);
    res.json(row);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
