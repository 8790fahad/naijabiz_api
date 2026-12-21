const BaseAdapter = require("./baseAdapter");
const { normalizeName, normalizePhone, normalizeWebsite, normalizeEmail, completenessScore } = require("../../utils/normalize");

class LicensedDatasetAdapter extends BaseAdapter {
  async discoverBusinesses(query) {
    const rows = Array.isArray(query.rows) ? query.rows : [];
    return rows.map((row, i) => this.normalizeBusinessData(row, { ...query, index: i })).filter((r) => this.validateBusinessData(r).ok);
  }

  normalizeBusinessData(row, query = {}) {
    const name = row.name || row.business_name || row.company || null;
    const normalized = {
      name,
      tradingName: row.trading_name || null,
      description: row.description || null,
      address: row.address || null,
      city: row.city || null,
      stateCode: row.state_code || row.stateCode || query.stateCode || null,
      lgaName: row.lga || row.lgaName || null,
      phone: row.phone || null,
      email: normalizeEmail(row.email),
      website: row.website || null,
      cacNumber: row.cac_number || row.cac || null,
      latitude: row.latitude != null ? Number(row.latitude) : null,
      longitude: row.longitude != null ? Number(row.longitude) : null,
      categorySlug: row.category_slug || query.categorySlug || "professional",
      sourceUrl: row.source_url || query.sourceUrl || "licensed-dataset-import",
      sourceRef: row.external_id || row.id || `import-${query.batchId || "x"}-${query.index}`,
    };
    normalized.normalizedName = normalizeName(normalized.name);
    normalized.normalizedPhone = normalizePhone(normalized.phone);
    normalized.normalizedWebsite = normalizeWebsite(normalized.website);
    normalized.completenessScore = completenessScore(normalized);
    return normalized;
  }
}

module.exports = LicensedDatasetAdapter;
