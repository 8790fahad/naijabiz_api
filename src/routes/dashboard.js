const express = require("express");
const { Op, fn, col, literal } = require("sequelize");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requirePermission("dashboard.read"));

router.get("/", async (req, res, next) => {
  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const where = { mergedIntoId: null };
    const [
      total,
      withPhone,
      withWebsite,
      withEmail,
      newlyDiscovered,
      duplicates,
      byState,
      byIndustry,
      jobs,
      recentLogs,
      sources,
    ] = await Promise.all([
      db.Business.count({ where }),
      db.Business.count({ where: { ...where, phone: { [Op.ne]: null } } }),
      db.Business.count({ where: { ...where, website: { [Op.ne]: null } } }),
      db.Business.count({ where: { ...where, email: { [Op.ne]: null } } }),
      db.Business.count({ where: { ...where, discoveredAt: { [Op.gte]: since } } }),
      db.DuplicateCandidate.count({ where: { status: "pending" } }),
      db.Business.findAll({
        where,
        attributes: ["stateCode", [fn("COUNT", col("id")), "count"]],
        group: ["stateCode"],
        order: [[literal("count"), "DESC"]],
      }),
      db.sequelize.query(
        `SELECT COALESCE(i.name, 'Unclassified') AS industry, COUNT(b.id) AS count
         FROM businesses b
         LEFT JOIN industries i ON i.id = b.industry_id
         WHERE b.deleted_at IS NULL AND b.merged_into_id IS NULL
         GROUP BY i.name
         ORDER BY count DESC`,
        { type: db.sequelize.QueryTypes.SELECT }
      ),
      db.CollectionJob.findAll({ order: [["createdAt", "DESC"]], limit: 12 }),
      db.CollectionJobLog.findAll({ order: [["createdAt", "DESC"]], limit: 20 }),
      db.BusinessSource.findAll(),
    ]);

    const jobStats = {
      successful: await db.CollectionJob.count({ where: { status: "completed" } }),
      failed: await db.CollectionJob.count({ where: { status: "failed" } }),
      running: await db.CollectionJob.count({ where: { status: { [Op.in]: ["queued", "running"] } } }),
    };

    const sourceStats = await Promise.all(
      sources.map(async (s) => ({
        slug: s.slug,
        name: s.name,
        health: s.health,
        enabled: s.enabled,
        lastSuccessAt: s.lastSuccessAt,
        count: await db.Business.count({ where: { sourceId: s.id, mergedIntoId: null } }),
      }))
    );

    res.json({
      totals: {
        businesses: total,
        withPhone,
        withWebsite,
        withEmail,
        newlyDiscovered,
        duplicates,
      },
      byState: byState.map((r) => ({ state: r.stateCode, count: Number(r.get("count")) })),
      byIndustry: byIndustry.map((r) => ({
        industry: r.industry || "Unclassified",
        count: Number(r.count),
      })),
      jobs,
      jobStats,
      recentLogs,
      sourceStats,
      coverage:
        "Figures reflect records actually stored from permitted sources. They do not represent every business in Nigeria.",
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
