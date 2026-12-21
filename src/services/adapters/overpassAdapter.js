const axios = require("axios");
const BaseAdapter = require("./baseAdapter");
const { normalizeName, normalizePhone, normalizeWebsite, completenessScore } = require("../../utils/normalize");

function tagToCategory(tags = {}) {
  if (tags.shop === "supermarket" || tags.shop === "convenience") return "supermarkets";
  if (tags.shop === "wholesale") return "wholesalers";
  if (tags.shop === "electronics" || tags.shop === "mobile_phone") return "electronics";
  if (tags.shop === "car" || tags.shop === "car_repair" || tags.amenity === "fuel") return "automotive";
  if (tags.shop === "clothes" || tags.shop === "fashion") return "fashion";
  if (tags.shop === "beauty" || tags.shop === "cosmetics" || tags.shop === "hairdresser") return "beauty";
  if (tags.shop) return "retail-shops";
  if (tags.amenity === "restaurant" || tags.amenity === "fast_food" || tags.amenity === "cafe") return "restaurants";
  if (tags.tourism === "hotel" || tags.tourism === "guest_house") return "hotels";
  if (tags.amenity === "pharmacy") return "pharmacies";
  if (tags.amenity === "hospital" || tags.amenity === "clinic" || tags.amenity === "doctors") return "hospitals";
  if (tags.amenity === "school" || tags.amenity === "university" || tags.amenity === "college") return "schools";
  if (tags.amenity === "bank") return "banks";
  if (tags.office === "it" || tags.office === "telecommunication") return "ict";
  if (tags.office === "construction_company" || tags.office === "architect") return "construction";
  if (tags.office === "logistics") return "logistics";
  if (tags.office === "accountant") return "accounting";
  if (tags.office === "consulting") return "consulting";
  if (tags.office) return "professional";
  if (tags.industrial || tags.man_made === "works") return "factories";
  return "retail-shops";
}

const ENDPOINTS = [
  process.env.OVERPASS_URL,
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
].filter((v, i, a) => v && a.indexOf(v) === i);

class OverpassAdapter extends BaseAdapter {
  constructor(source, http = axios) {
    super(source);
    this.http = http;
    this.endpoints = ENDPOINTS;
  }

  buildQuery({ iso, bbox, tagGroup, timeout = 90 }) {
    const inner = tagGroup.query
      .split(";")
      .filter(Boolean)
      .map((part) => {
        if (bbox) {
          const [minLng, minLat, maxLng, maxLat] = bbox;
          return `${part}(${minLat},${minLng},${maxLat},${maxLng})`;
        }
        return `${part}(area.searchArea)`;
      })
      .join(";\n  ");
    if (bbox) {
      return `[out:json][timeout:${timeout}];\n(\n  ${inner};\n);\nout center tags;`;
    }
    return `[out:json][timeout:${timeout}];\narea["ISO3166-2"="${iso}"][admin_level=4]->.searchArea;\n(\n  ${inner};\n);\nout center tags;`;
  }

  async discoverBusinesses(query) {
    const q = this.buildQuery({ ...query, bbox: query.bbox });
    let lastErr = null;
    for (const endpoint of this.endpoints) {
      try {
        const { data } = await this.http.post(endpoint, q, {
          headers: {
            "Content-Type": "text/plain",
            "User-Agent": process.env.USER_AGENT || "NaijaBizIntelligence/1.0",
          },
          timeout: 90000,
        });
        const elements = Array.isArray(data?.elements) ? data.elements : [];
        return elements
          .map((el) => this.normalizeBusinessData(el, query))
          .filter((row) => this.validateBusinessData(row).ok);
      } catch (err) {
        lastErr = new Error(`Overpass ${endpoint} failed: ${err.response?.status || err.message}`);
      }
    }
    throw lastErr || new Error("Overpass unavailable");
  }

  latLng(el) {
    if (el.lat != null && el.lon != null) return { lat: el.lat, lng: el.lon };
    if (el.center) return { lat: el.center.lat, lng: el.center.lon };
    return { lat: null, lng: null };
  }

  normalizeBusinessData(el, query = {}) {
    const tags = el.tags || {};
    const name = tags.name || tags["name:en"] || tags.operator || null;
    const { lat, lng } = this.latLng(el);
    const phone = tags.phone || tags["contact:phone"] || tags["contact:mobile"] || null;
    const email = tags.email || tags["contact:email"] || null;
    const website = tags.website || tags["contact:website"] || tags.url || null;
    const osmType = el.type;
    const sourceRef = `${osmType}/${el.id}`;
    const normalized = {
      name,
      tradingName: tags.brand || null,
      description: tags.description || null,
      categorySlug: tagToCategory(tags),
      city: tags.addr_city || tags["addr:city"] || query.city || null,
      address: [
        tags["addr:housenumber"],
        tags["addr:street"],
        tags["addr:city"],
        query.stateName,
        "Nigeria",
      ]
        .filter(Boolean)
        .join(", ") || tags["addr:full"] || null,
      latitude: lat,
      longitude: lng,
      phone,
      email,
      website,
      sourceUrl: `https://www.openstreetmap.org/${sourceRef}`,
      sourceRef,
      osmId: String(el.id),
      stateCode: query.stateCode || null,
      lgaName: query.lgaName || null,
      cacNumber: null,
      businessSize: null,
    };
    normalized.normalizedName = normalizeName(normalized.name);
    normalized.normalizedPhone = normalizePhone(normalized.phone);
    normalized.normalizedWebsite = normalizeWebsite(normalized.website);
    normalized.completenessScore = completenessScore(normalized);
    return normalized;
  }

  validateBusinessData(normalized) {
    const errors = [];
    if (!normalized.name) errors.push("unnamed poi skipped");
    if (!normalized.sourceRef) errors.push("missing osm id");
    return { ok: errors.length === 0, errors };
  }
}

module.exports = OverpassAdapter;
