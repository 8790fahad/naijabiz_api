class BaseAdapter {
  constructor(source) {
    this.source = source;
  }

  async discoverBusinesses() {
    throw new Error("discoverBusinesses not implemented");
  }

  async extractBusinessDetails(ref) {
    return ref;
  }

  normalizeBusinessData(raw) {
    return raw;
  }

  validateBusinessData(normalized) {
    const errors = [];
    if (!normalized.name) errors.push("name required");
    if (!normalized.sourceUrl && !normalized.sourceRef) errors.push("source attribution required");
    return { ok: errors.length === 0, errors };
  }

  getSourceMetadata() {
    return {
      slug: this.source?.slug,
      name: this.source?.name,
      licenceStatus: this.source?.licenceStatus,
      adapterKey: this.source?.adapterKey,
    };
  }
}

module.exports = BaseAdapter;
