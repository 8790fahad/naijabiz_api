const { Op } = require("sequelize");
const { uuid } = require("../utils/ids");
const { completenessScore, addressSimilarity } = require("../utils/normalize");
const db = require("../models");

function pickFieldProvenance(record, sourceId, sourceUrl) {
  const fields = ["name", "phone", "email", "website", "address", "latitude", "description"];
  return fields
    .filter((f) => record[f] != null && record[f] !== "")
    .map((fieldName) => ({
      id: uuid(),
      businessId: record.id,
      fieldName,
      sourceId,
      sourceUrl,
      collectedAt: new Date(),
    }));
}

async function findDuplicate(row) {
  const or = [];
  if (row.normalizedPhone) or.push({ normalizedPhone: row.normalizedPhone });
  if (row.normalizedWebsite) or.push({ normalizedWebsite: row.normalizedWebsite });
  if (row.cacNumber) or.push({ cacNumber: row.cacNumber });
  if (row.normalizedName && row.stateCode) {
    or.push({ normalizedName: row.normalizedName, stateCode: row.stateCode });
  }
  if (!or.length) return { match: null, score: 0, reasons: [] };
  const candidates = await db.Business.findAll({
    where: { [Op.or]: or, mergedIntoId: null },
    limit: 8,
  });
  let best = null;
  for (const c of candidates) {
    const reasons = [];
    let score = 0;
    if (row.normalizedPhone && c.normalizedPhone === row.normalizedPhone) {
      score += 40;
      reasons.push("phone");
    }
    if (row.normalizedWebsite && c.normalizedWebsite === row.normalizedWebsite) {
      score += 35;
      reasons.push("website");
    }
    if (row.cacNumber && c.cacNumber && c.cacNumber === row.cacNumber) {
      score += 50;
      reasons.push("cac");
    }
    if (row.normalizedName && c.normalizedName === row.normalizedName) {
      score += 20;
      reasons.push("name");
    }
    const addr = addressSimilarity(row.address, c.address);
    if (addr >= 0.6) {
      score += 15;
      reasons.push("address");
    }
    if (!best || score > best.score) best = { match: c, score, reasons };
  }
  return best || { match: null, score: 0, reasons: [] };
}

async function linkJobBusiness(jobId, businessId) {
  if (!jobId || !businessId) return;
  await db.CollectionJobBusiness.findOrCreate({
    where: { jobId, businessId },
    defaults: { id: uuid(), jobId, businessId },
  });
}

async function ingestBatch(records, { source, jobId, categoryBySlug, state, stateByCode, lgaByName }) {
  let saved = 0;
  let duplicates = 0;
  let failed = 0;
  for (const rec of records) {
    try {
      const category = rec.categorySlug ? categoryBySlug[rec.categorySlug] : null;
      const recState = (rec.stateCode && stateByCode && stateByCode[rec.stateCode]) || state || null;
      const lga =
        rec.lgaName && lgaByName && recState && state && recState.id === state.id
          ? lgaByName[String(rec.lgaName).toLowerCase()]
          : null;
      const payload = {
        id: uuid(),
        name: rec.name,
        tradingName: rec.tradingName || null,
        normalizedName: rec.normalizedName,
        description: rec.description || null,
        industryId: category?.industryId || null,
        categoryId: category?.id || null,
        stateId: recState?.id || null,
        stateCode: rec.stateCode || recState?.code || null,
        lgaId: lga?.id || null,
        city: rec.city || null,
        address: rec.address || null,
        latitude: rec.latitude,
        longitude: rec.longitude,
        phone: rec.phone || null,
        normalizedPhone: rec.normalizedPhone || null,
        email: rec.email || null,
        website: rec.website || null,
        normalizedWebsite: rec.normalizedWebsite || null,
        sourceId: source.id,
        sourceUrl: rec.sourceUrl,
        sourceRef: rec.sourceRef,
        discoveredAt: new Date(),
        completenessScore: completenessScore(rec),
        cacNumber: rec.cacNumber || null,
        osmId: rec.osmId || null,
        needsReview: (rec.completenessScore || 0) < 40,
        qualityFlags: { completeness: rec.completenessScore },
      };

      const existing = await db.Business.findOne({
        where: { sourceId: source.id, sourceRef: rec.sourceRef },
      });
      if (existing) {
        duplicates += 1;
        await linkJobBusiness(jobId, existing.id);
        continue;
      }

      const dup = await findDuplicate(payload);
      const created = await db.sequelize.transaction(async (t) => {
        const row = await db.Business.create(payload, { transaction: t });
        const prov = pickFieldProvenance(row, source.id, rec.sourceUrl);
        if (prov.length) await db.BusinessFieldProvenance.bulkCreate(prov, { transaction: t });
        if (dup.match && dup.score >= 40) {
          await db.DuplicateCandidate.findOrCreate({
            where: { businessId: row.id, matchBusinessId: dup.match.id },
            defaults: {
              id: uuid(),
              businessId: row.id,
              matchBusinessId: dup.match.id,
              score: Math.min(99, dup.score),
              reasons: dup.reasons,
              status: "pending",
            },
            transaction: t,
          });
          duplicates += 1;
          if (dup.score < 70) {
            await row.update({ needsReview: true }, { transaction: t });
          }
        }
        return row;
      });
      await linkJobBusiness(jobId, created.id);
      saved += 1;
      if (created.website && process.env.ENRICHMENT_ENABLED !== "false") {
        created._enqueueEnrichment = true;
      }
    } catch (err) {
      failed += 1;
      if (jobId) {
        await db.CollectionJobLog.create({
          jobId,
          level: "warn",
          message: `Ingest skipped: ${err.message}`,
          meta: { sourceRef: rec.sourceRef },
        });
      }
    }
  }
  return { saved, duplicates, failed };
}

module.exports = { ingestBatch, findDuplicate };
