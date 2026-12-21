"use strict";

/**
 * CAC public company search used by the ICRP public-search page.
 * Called from the server when an operator checks one directory record.
 */

const { normalizeName } = require("../utils/normalize");

const CLASSIFICATIONS = Object.freeze({
  1: "Enterprise",
  2: "Limited Liability",
  3: "Incorporated Trustees",
  4: "Limited Partnership",
  5: "Limited Liability Partnership",
});

function searchUrl() {
  return process.env.CAC_SEARCH_URL || "https://authapp.cac.gov.ng/name_similarity_app/api/public_search/search";
}

function normalizeRcNumber(rcNumber) {
  return String(rcNumber || "")
    .trim()
    .replace(/^(RC|BN|IT|LP|LLP)\s*/i, "")
    .replace(/\s+/g, "");
}

function namesMatch(directoryName, registryName) {
  const left = normalizeName(directoryName);
  const right = normalizeName(registryName);
  return Boolean(left && right && left === right);
}

async function searchClassification(term, classificationId) {
  let response;
  try {
    response = await fetch(searchUrl(), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Origin: "https://icrp.cac.gov.ng",
        Referer: "https://icrp.cac.gov.ng/public-search/",
      },
      body: JSON.stringify({
        SearchType: "ALL",
        searchTerm: term,
        classificationId: Number(classificationId),
      }),
      signal: AbortSignal.timeout(20000),
    });
  } catch (err) {
    const error = new Error(
      err.name === "TimeoutError" || err.name === "AbortError"
        ? "CAC did not respond in time."
        : "CAC search is not available right now.",
    );
    error.status = err.name === "TimeoutError" || err.name === "AbortError" ? 504 : 503;
    throw error;
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    const error = new Error("CAC did not return a company record.");
    error.status = 502;
    throw error;
  }
  if (!response.ok) {
    const error = new Error(payload.message || "CAC search failed.");
    error.status = 502;
    throw error;
  }
  const rows = Array.isArray(payload.data) ? payload.data : [];
  return rows.map((row) => ({
    name: String(row.approvedName || "").trim(),
    rcNumber: normalizeRcNumber(row.rcNumber),
    classificationId: Number(row.classificationId || classificationId),
    classification: CLASSIFICATIONS[row.classificationId] || String(row.classificationName || "").trim(),
    registryStatus: String(row.status || "").trim(),
    registrationDate: row.companyRegistrationDate || null,
    natureOfBusiness: String(row.natureOfBusiness || "").trim(),
  }));
}

async function searchCac({ rcNumber, name, classification }) {
  const rc = normalizeRcNumber(rcNumber);
  const companyName = String(name || "").trim();
  const chosen = String(classification || "").trim();
  if (chosen && !CLASSIFICATIONS[chosen]) {
    const error = new Error("Choose a CAC company type.");
    error.status = 400;
    throw error;
  }
  if (!rc && companyName.length < 3) {
    const error = new Error("Enter a CAC number or a business name to check.");
    error.status = 400;
    throw error;
  }

  const types = chosen ? [Number(chosen)] : [2, 1, 5, 4, 3];
  const term = rc || companyName;
  const seen = new Set();
  const matches = [];

  for (const type of types) {
    const rows = await searchClassification(term, type);
    for (const row of rows) {
      const key = `${row.classificationId}:${row.rcNumber}`;
      if (!row.rcNumber || seen.has(key)) continue;
      if (rc && row.rcNumber !== rc) continue;
      if (!rc && !namesMatch(companyName, row.name)) continue;
      seen.add(key);
      matches.push(row);
    }
    if (rc && matches.length) break;
  }

  return { rc, matches };
}

function decideMatch(directoryName, rc, matches) {
  if (!matches.length) {
    return {
      found: false,
      verified: false,
      status: null,
      message: "CAC has no matching company for this record.",
      company: null,
    };
  }
  const named = matches.filter((row) => namesMatch(directoryName, row.name));
  const pool = named.length ? named : matches;
  const active = pool.find((row) => row.registryStatus.toUpperCase() === "ACTIVE") || pool[0];
  const nameOk = namesMatch(directoryName, active.name);
  const rcOk = Boolean(rc) && active.rcNumber === rc;
  const activeOk = active.registryStatus.toUpperCase() === "ACTIVE";
  const verified = (rcOk || named.length === 1) && nameOk && activeOk;
  const status = verified ? "officially_verified" : "pending_review";
  const why = !nameOk
    ? "The CAC name is different from this directory record."
    : !activeOk
      ? `CAC lists this company as ${active.registryStatus || "not active"}.`
      : "CAC public search matches this record.";
  return {
    found: true,
    verified,
    status,
    message: why,
    company: active,
    alternatives: pool.slice(0, 5),
  };
}

module.exports = {
  CLASSIFICATIONS,
  normalizeRcNumber,
  searchCac,
  decideMatch,
};
