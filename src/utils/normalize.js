function normalizeName(value) {
  if (!value) return null;
  return String(value)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(ltd|limited|plc|inc|llc|nig|nigeria|company|co|ent|enterprise|nig ltd)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizePhone(value) {
  if (!value) return null;
  let digits = String(value).replace(/\D/g, "");
  if (digits.startsWith("234") && digits.length >= 13) digits = `0${digits.slice(3)}`;
  if (digits.startsWith("2340")) digits = digits.slice(3);
  if (digits.length === 10 && digits.startsWith("0") === false) digits = `0${digits}`;
  return digits || null;
}

function normalizeWebsite(value) {
  if (!value) return null;
  let url = String(value).trim().toLowerCase();
  if (!url) return null;
  if (!/^https?:\/\//.test(url)) url = `https://${url}`;
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/$/, "")}`;
  } catch {
    return null;
  }
}

function normalizeEmail(value) {
  if (!value) return null;
  const email = String(value).trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function completenessScore(record) {
  const weights = {
    name: 20,
    address: 15,
    stateCode: 10,
    phone: 15,
    email: 10,
    website: 10,
    latitude: 8,
    categoryId: 7,
    lgaId: 5,
  };
  let score = 0;
  if (record.name) score += weights.name;
  if (record.address) score += weights.address;
  if (record.stateCode) score += weights.stateCode;
  if (record.phone) score += weights.phone;
  if (record.email) score += weights.email;
  if (record.website) score += weights.website;
  if (record.latitude != null) score += weights.latitude;
  if (record.categoryId) score += weights.categoryId;
  if (record.lgaId) score += weights.lgaId;
  return Math.min(100, score);
}

function addressSimilarity(a, b) {
  if (!a || !b) return 0;
  const tokens = (s) =>
    new Set(
      String(s)
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((t) => t.length > 2)
    );
  const A = tokens(a);
  const B = tokens(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach((t) => {
    if (B.has(t)) inter += 1;
  });
  return inter / Math.min(A.size, B.size);
}

module.exports = {
  normalizeName,
  normalizePhone,
  normalizeWebsite,
  normalizeEmail,
  completenessScore,
  addressSimilarity,
};
