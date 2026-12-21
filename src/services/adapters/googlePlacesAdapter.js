const axios = require("axios");
const BaseAdapter = require("./baseAdapter");
const { normalizeName, normalizePhone, normalizeWebsite, completenessScore } = require("../../utils/normalize");

class GooglePlacesAdapter extends BaseAdapter {
  constructor(source, http = axios) {
    super(source);
    this.http = http;
    this.apiKey = process.env.GOOGLE_PLACES_API_KEY;
  }

  async discoverBusinesses(query) {
    if (!this.apiKey) {
      return [];
    }
    const { data } = await this.http.get("https://maps.googleapis.com/maps/api/place/nearbysearch/json", {
      params: {
        key: this.apiKey,
        location: `${query.lat},${query.lng}`,
        radius: query.radiusMeters || 3000,
        keyword: query.keyword || "business",
      },
      timeout: 30000,
    });
    if (data.status && !["OK", "ZERO_RESULTS"].includes(data.status)) {
      throw new Error(`Google Places: ${data.status} ${data.error_message || ""}`.trim());
    }
    const results = data.results || [];
    return results.map((p) => this.normalizeBusinessData(p, query)).filter((r) => this.validateBusinessData(r).ok);
  }

  async extractBusinessDetails(ref) {
    if (!this.apiKey || !ref.placeId) return ref;
    const { data } = await this.http.get("https://maps.googleapis.com/maps/api/place/details/json", {
      params: {
        key: this.apiKey,
        place_id: ref.placeId,
        fields: "name,formatted_address,formatted_phone_number,website,geometry,url",
      },
      timeout: 30000,
    });
    const p = data.result || {};
    return this.normalizeBusinessData({ ...p, place_id: ref.placeId }, ref);
  }

  normalizeBusinessData(place, query = {}) {
    const loc = place.geometry?.location || {};
    const normalized = {
      name: place.name || null,
      address: place.formatted_address || place.vicinity || null,
      latitude: loc.lat ?? null,
      longitude: loc.lng ?? null,
      phone: place.formatted_phone_number || place.international_phone_number || null,
      website: place.website || null,
      email: null,
      sourceUrl: place.url || `https://www.google.com/maps/place/?q=place_id:${place.place_id}`,
      sourceRef: place.place_id,
      placeId: place.place_id,
      stateCode: query.stateCode || null,
      city: query.city || null,
      categorySlug: query.categorySlug || "professional",
    };
    normalized.normalizedName = normalizeName(normalized.name);
    normalized.normalizedPhone = normalizePhone(normalized.phone);
    normalized.normalizedWebsite = normalizeWebsite(normalized.website);
    normalized.completenessScore = completenessScore(normalized);
    return normalized;
  }
}

module.exports = GooglePlacesAdapter;
