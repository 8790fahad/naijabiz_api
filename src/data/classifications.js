const INDUSTRIES = [
  { slug: "retail", name: "Retail & Trade" },
  { slug: "manufacturing", name: "Manufacturing" },
  { slug: "hospitality", name: "Hospitality & Food" },
  { slug: "healthcare", name: "Healthcare" },
  { slug: "education", name: "Education" },
  { slug: "ict", name: "ICT & Technology" },
  { slug: "construction", name: "Construction & Real Estate" },
  { slug: "logistics", name: "Logistics & Transport" },
  { slug: "agriculture", name: "Agriculture" },
  { slug: "professional", name: "Professional Services" },
  { slug: "automotive", name: "Automotive" },
  { slug: "fashion", name: "Fashion, Beauty & Personal Care" },
  { slug: "finance", name: "Financial Services" },
  { slug: "energy", name: "Energy & Utilities" },
];

const CATEGORIES = [
  { slug: "retail-shops", name: "Retail shops", industry: "retail", osm: [{ k: "shop", v: "*" }] },
  { slug: "supermarkets", name: "Supermarkets", industry: "retail", osm: [{ k: "shop", v: "supermarket" }, { k: "shop", v: "convenience" }] },
  { slug: "wholesalers", name: "Wholesalers", industry: "retail", osm: [{ k: "shop", v: "wholesale" }] },
  { slug: "electronics", name: "Electronics retailers", industry: "retail", osm: [{ k: "shop", v: "electronics" }, { k: "shop", v: "mobile_phone" }] },
  { slug: "manufacturers", name: "Manufacturers", industry: "manufacturing", osm: [{ k: "man_made", v: "works" }, { k: "industrial", v: "*" }] },
  { slug: "factories", name: "Factories", industry: "manufacturing", osm: [{ k: "landuse", v: "industrial" }, { k: "building", v: "industrial" }] },
  { slug: "restaurants", name: "Restaurants", industry: "hospitality", osm: [{ k: "amenity", v: "restaurant" }, { k: "amenity", v: "fast_food" }, { k: "amenity", v: "cafe" }] },
  { slug: "hotels", name: "Hotels", industry: "hospitality", osm: [{ k: "tourism", v: "hotel" }, { k: "tourism", v: "guest_house" }] },
  { slug: "pharmacies", name: "Pharmacies", industry: "healthcare", osm: [{ k: "amenity", v: "pharmacy" }] },
  { slug: "hospitals", name: "Hospitals and clinics", industry: "healthcare", osm: [{ k: "amenity", v: "hospital" }, { k: "amenity", v: "clinic" }, { k: "amenity", v: "doctors" }] },
  { slug: "schools", name: "Schools", industry: "education", osm: [{ k: "amenity", v: "school" }, { k: "amenity", v: "university" }, { k: "amenity", v: "college" }] },
  { slug: "ict", name: "ICT companies", industry: "ict", osm: [{ k: "office", v: "it" }, { k: "office", v: "telecommunication" }] },
  { slug: "construction", name: "Construction companies", industry: "construction", osm: [{ k: "office", v: "construction_company" }, { k: "office", v: "architect" }] },
  { slug: "logistics", name: "Logistics companies", industry: "logistics", osm: [{ k: "office", v: "logistics" }, { k: "amenity", v: "freight_station" }] },
  { slug: "agriculture", name: "Agricultural businesses", industry: "agriculture", osm: [{ k: "landuse", v: "farmland" }, { k: "shop", v: "agrarian" }] },
  { slug: "distributors", name: "Distributors", industry: "retail", osm: [{ k: "office", v: "distributor" }] },
  { slug: "professional", name: "Professional services", industry: "professional", osm: [{ k: "office", v: "yes" }, { k: "office", v: "company" }] },
  { slug: "accounting", name: "Accounting firms", industry: "professional", osm: [{ k: "office", v: "accountant" }] },
  { slug: "consulting", name: "Consulting firms", industry: "professional", osm: [{ k: "office", v: "consulting" }] },
  { slug: "automotive", name: "Automotive businesses", industry: "automotive", osm: [{ k: "shop", v: "car" }, { k: "shop", v: "car_repair" }, { k: "amenity", v: "fuel" }] },
  { slug: "fashion", name: "Fashion businesses", industry: "fashion", osm: [{ k: "shop", v: "clothes" }, { k: "shop", v: "fashion" }] },
  { slug: "beauty", name: "Beauty and cosmetics businesses", industry: "fashion", osm: [{ k: "shop", v: "beauty" }, { k: "shop", v: "cosmetics" }, { k: "shop", v: "hairdresser" }] },
  { slug: "banks", name: "Banks and microfinance", industry: "finance", osm: [{ k: "amenity", v: "bank" }, { k: "amenity", v: "microfinance" }] },
];

const OSM_TAG_GROUPS = [
  { key: "shop", query: 'nwr["shop"]' },
  { key: "amenity", query: 'nwr["amenity"~"restaurant|fast_food|cafe|pharmacy|hospital|clinic|doctors|school|university|college|bank|fuel|marketplace"]' },
  { key: "office", query: 'nwr["office"]' },
  { key: "tourism", query: 'nwr["tourism"~"hotel|guest_house|motel"]' },
  { key: "craft", query: 'nwr["craft"]' },
  { key: "industrial", query: 'nwr["industrial"];nwr["man_made"="works"]' },
];

module.exports = { INDUSTRIES, CATEGORIES, OSM_TAG_GROUPS };
