require("dotenv").config();
const bcrypt = require("bcryptjs");
const { uuid } = require("../utils/ids");
const { STATES, slugify } = require("../data/nigeria-geo");
const { INDUSTRIES, CATEGORIES } = require("../data/classifications");
const db = require("../models");
const logger = require("../config/logger");

const PERMISSIONS = [
  ["dashboard.read", "View dashboard", "dashboard"],
  ["businesses.read", "View businesses", "businesses"],
  ["businesses.write", "Edit businesses", "businesses"],
  ["businesses.delete", "Delete businesses", "businesses"],
  ["collection.run", "Run collection jobs", "collection"],
  ["collection.manage", "Pause/stop jobs", "collection"],
  ["sources.manage", "Manage sources", "sources"],
  ["duplicates.manage", "Review duplicates", "duplicates"],
  ["verification.manage", "Verify businesses", "verification"],
  ["exports.create", "Create exports", "exports"],
  ["users.manage", "Manage users", "users"],
  ["audit.read", "View audit logs", "audit"],
  ["categories.manage", "Manage categories", "categories"],
];

const ROLE_PERMS = {
  super_admin: PERMISSIONS.map((p) => p[0]),
  administrator: PERMISSIONS.map((p) => p[0]).filter((s) => s !== "users.manage"),
  data_manager: [
    "dashboard.read",
    "businesses.read",
    "businesses.write",
    "collection.run",
    "collection.manage",
    "sources.manage",
    "duplicates.manage",
    "verification.manage",
    "exports.create",
    "categories.manage",
  ],
  researcher: ["dashboard.read", "businesses.read", "collection.run", "exports.create"],
  viewer: ["dashboard.read", "businesses.read"],
};

async function seed() {
  await db.sequelize.authenticate();
  await db.sequelize.sync({ alter: true });

  const permRows = [];
  for (const [slug, name, module] of PERMISSIONS) {
    const [row] = await db.Permission.findOrCreate({ where: { slug }, defaults: { name, module } });
    permRows.push(row);
  }
  const permBySlug = Object.fromEntries(permRows.map((p) => [p.slug, p]));

  const roles = [
    ["super_admin", "Super Administrator"],
    ["administrator", "Administrator"],
    ["data_manager", "Data Manager"],
    ["researcher", "Researcher"],
    ["viewer", "Viewer"],
  ];
  const roleBySlug = {};
  for (const [slug, name] of roles) {
    const [role] = await db.Role.findOrCreate({ where: { slug }, defaults: { name, description: name } });
    roleBySlug[slug] = role;
    for (const ps of ROLE_PERMS[slug]) {
      await db.RolePermission.findOrCreate({
        where: { roleId: role.id, permissionId: permBySlug[ps].id },
        defaults: { roleId: role.id, permissionId: permBySlug[ps].id },
      });
    }
  }

  const email = (process.env.ADMIN_EMAIL || "admin@naijabiz.local").toLowerCase();
  const existing = await db.User.findOne({ where: { email } });
  if (!existing) {
    await db.User.create({
      id: uuid(),
      firstName: "System",
      lastName: "Admin",
      email,
      passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD || "ChangeMeNow!", 10),
      roleId: roleBySlug.super_admin.id,
      status: "active",
    });
    logger.info(`Seeded admin ${email}`);
  }

  for (const ind of INDUSTRIES) {
    await db.Industry.findOrCreate({ where: { slug: ind.slug }, defaults: ind });
  }
  const industries = await db.Industry.findAll();
  const indBySlug = Object.fromEntries(industries.map((i) => [i.slug, i]));
  for (const cat of CATEGORIES) {
    await db.BusinessCategory.findOrCreate({
      where: { slug: cat.slug },
      defaults: {
        name: cat.name,
        industryId: indBySlug[cat.industry]?.id,
        osmTags: cat.osm,
      },
    });
  }

  for (const st of STATES) {
    const [row] = await db.NigerianState.findOrCreate({
      where: { code: st.code },
      defaults: {
        name: st.name,
        iso3166_2: st.iso,
        capital: st.capital,
        region: st.region,
        minLng: st.bbox[0],
        minLat: st.bbox[1],
        maxLng: st.bbox[2],
        maxLat: st.bbox[3],
        dense: Boolean(st.dense),
      },
    });
    for (const lga of st.lgAs) {
      const slug = slugify(lga);
      await db.LocalGovernmentArea.findOrCreate({
        where: { stateId: row.id, slug },
        defaults: { stateId: row.id, name: lga, slug, headquarters: lga },
      });
    }
  }

  const sources = [
    {
      slug: "osm-overpass",
      name: "OpenStreetMap Overpass API",
      sourceUrl: "https://overpass-api.de",
      sourceType: "open_data",
      accessMethod: "overpass_ql",
      adapterKey: "overpass",
      licenceStatus: "permitted",
      robotsTxtStatus: "not_applicable",
      enabled: true,
      health: "healthy",
      rateLimitPerMinute: 6,
      minIntervalMs: Number(process.env.OVERPASS_MIN_INTERVAL_MS || 8000),
      notes: "ODbL licensed geographic POI data. Coverage is not a complete business census.",
    },
    {
      slug: "google-places",
      name: "Google Places API",
      sourceUrl: "https://developers.google.com/maps/documentation/places",
      sourceType: "api",
      accessMethod: "official_api",
      adapterKey: "google_places",
      licenceStatus: process.env.GOOGLE_PLACES_API_KEY ? "licensed" : "restricted",
      robotsTxtStatus: "not_applicable",
      enabled: Boolean(process.env.GOOGLE_PLACES_API_KEY),
      health: process.env.GOOGLE_PLACES_API_KEY ? "healthy" : "unconfigured",
      rateLimitPerMinute: 30,
      minIntervalMs: 200,
      notes: "Requires a billed Google Cloud API key. Disabled until configured.",
    },
    {
      slug: "licensed-dataset",
      name: "Licensed business datasets",
      sourceUrl: null,
      sourceType: "licensed_dataset",
      accessMethod: "file_import",
      adapterKey: "licensed_dataset",
      licenceStatus: "licensed",
      robotsTxtStatus: "not_applicable",
      enabled: true,
      health: "healthy",
      rateLimitPerMinute: 60,
      minIntervalMs: 0,
      notes: "CSV/JSON files the operator is licensed to ingest.",
    },
    {
      slug: "website-enrichment",
      name: "Public business websites",
      sourceUrl: null,
      sourceType: "website",
      accessMethod: "http_robots",
      adapterKey: "website_enrichment",
      licenceStatus: "unknown",
      robotsTxtStatus: "compliant",
      enabled: process.env.ENRICHMENT_ENABLED !== "false",
      health: "healthy",
      rateLimitPerMinute: 10,
      minIntervalMs: Number(process.env.ENRICHMENT_MIN_INTERVAL_MS || 5000),
      notes: "Only fetches pages allowed by robots.txt. Does not bypass CAPTCHA or authentication.",
    },
  ];
  for (const s of sources) {
    await db.BusinessSource.findOrCreate({ where: { slug: s.slug }, defaults: s });
  }

  const schedules = [
    { name: "daily_new_discovery", cronExpr: "0 2 * * *", jobType: "nationwide_discovery", config: { mode: "incremental" }, enabled: false },
    { name: "weekly_collection", cronExpr: "0 3 * * 0", jobType: "nationwide_discovery", config: { mode: "full" }, enabled: false },
    { name: "monthly_collection", cronExpr: "0 4 1 * *", jobType: "nationwide_discovery", config: { mode: "full" }, enabled: false },
    { name: "reenrich_stale", cronExpr: "0 5 * * 3", jobType: "website_enrichment", config: { staleDays: 90 }, enabled: false },
  ];
  for (const sc of schedules) {
    await db.ScheduleConfig.findOrCreate({ where: { name: sc.name }, defaults: sc });
  }

  logger.info("Seed complete");
}

if (require.main === module) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error(err);
      process.exit(1);
    });
}

module.exports = seed;
