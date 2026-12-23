const axios = require("axios");
const cheerio = require("cheerio");
const robotsParser = require("robots-parser");
const BaseAdapter = require("./baseAdapter");
const { STATES } = require("../../data/nigeria-geo");
const {
  normalizeName,
  normalizePhone,
  normalizeWebsite,
  normalizeEmail,
  completenessScore,
} = require("../../utils/normalize");

const STOP_WORDS = new Set([
  "and",
  "the",
  "for",
  "of",
  "to",
  "in",
  "on",
  "a",
  "an",
  "services",
  "service",
  "companies",
  "company",
  "businesses",
  "business",
  "firms",
  "firm",
  "shops",
  "shop",
  "stores",
  "store",
  "other",
  "general",
  "all",
  "directory",
]);

const SOCIAL_HOSTS = /(facebook|twitter|x|instagram|linkedin|youtube|tiktok)\.com/i;
const BAD_LINK_TEXT =
  /^(home|about( us)?|contact( us)?|login|log in|sign in|sign up|register|advertise|view more|view details|read more|next|previous|prev|back|more|browse.*|companies directory.*|directory categories|blogs.*|jobs.*|privacy.*|terms.*|faq|help|sitemap)$/i;
const DETAIL_PATH = /\/(view|listing|listings|business|businesses|company|companies|profile|place|places|directory)\//i;

function cleanText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const STATE_ALIASES = [];
for (const s of STATES) {
  const base = String(s.name || "").replace(/\s+state$/i, "").trim();
  const names = new Set();
  if (base) names.add(base);
  if (s.code === "FC" || /abuja|fct/i.test(s.name || "")) {
    names.add("FCT");
    names.add("Abuja");
    names.add("FCT - Abuja");
  }
  for (const n of names) {
    STATE_ALIASES.push({ alias: n.toLowerCase(), code: s.code, name: s.name });
  }
}
STATE_ALIASES.sort((a, b) => b.alias.length - a.alias.length);

function matchState(text) {
  if (!text) return null;
  const lower = ` ${String(text).toLowerCase()} `;
  for (const item of STATE_ALIASES) {
    const re = new RegExp(`(^|[^a-z])${escapeRegExp(item.alias)}([^a-z]|$)`);
    if (re.test(lower)) return { code: item.code, name: item.name };
  }
  return null;
}

function categoryTokens(text) {
  const set = new Set();
  for (const raw of String(text || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)) {
    if (raw.length < 3) continue;
    if (STOP_WORDS.has(raw)) continue;
    set.add(raw);
  }
  return set;
}

function tokenMatches(a, b) {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4) return false;
  const prefix = Math.min(5, a.length, b.length);
  return a.slice(0, prefix) === b.slice(0, prefix);
}

function matchesCategory(category, textTokens) {
  const catTokens = categoryTokens([category.name, category.slug].join(" "));
  for (const ct of catTokens) {
    for (const tt of textTokens) {
      if (tokenMatches(ct, tt)) return true;
    }
  }
  return false;
}

function normalizeUrl(value) {
  try {
    const u = new URL(value);
    u.hash = "";
    return u.href;
  } catch {
    return String(value || "");
  }
}

class WebsiteDirectoryAdapter extends BaseAdapter {
  constructor(source, http = axios) {
    super(source);
    this.http = http;
    this.ua = process.env.USER_AGENT || "NaijaBizIntelligence/1.0";
    this.lastDiagnostics = {};
    this.robotsCache = {};
  }

  async robotsAllows(pageUrl) {
    try {
      const u = new URL(pageUrl);
      const origin = u.origin;
      if (!this.robotsCache[origin]) {
        const robotsUrl = `${origin}/robots.txt`;
        const { data } = await this.http.get(robotsUrl, {
          headers: { "User-Agent": this.ua },
          timeout: 10000,
          validateStatus: (s) => s < 500,
        });
        const robots = typeof data === "string" ? robotsParser(robotsUrl, data) : null;
        this.robotsCache[origin] = robots;
      }
      const robots = this.robotsCache[origin];
      if (!robots) return true;
      return robots.isAllowed(pageUrl, this.ua) !== false;
    } catch {
      return true;
    }
  }

  looksRestricted(html, status) {
    if (status === 401 || status === 403 || status === 429) return true;
    const t = String(html || "").toLowerCase();
    if (
      t.includes("cf-challenge") ||
      t.includes("please log in") ||
      t.includes("verify you are human") ||
      t.includes("access denied") ||
      /class=["'][^"']*g-recaptcha/.test(t)
    ) {
      return true;
    }
    const title = (String(html || "").match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
    const cleanTitle = cleanText(title.replace(/&[^;]+;/g, " "));
    return /^(login|log in|sign in)\b/i.test(cleanTitle);
  }

  async fetchHtml(pageUrl) {
    const res = await this.http.get(pageUrl, {
      headers: { "User-Agent": this.ua, Accept: "text/html,application/xhtml+xml" },
      timeout: 20000,
      maxRedirects: 5,
      validateStatus: (s) => s < 500,
    });
    if (this.looksRestricted(res.data, res.status)) {
      throw new Error("This link is restricted (login, CAPTCHA or blocked)");
    }
    if (typeof res.data !== "string") throw new Error("This link did not return an HTML page");
    return res.data;
  }

  extractJsonLd($, baseUrl) {
    const nodes = [];
    const pushNode = (n) => {
      if (!n || typeof n !== "object") return;
      if (Array.isArray(n)) {
        n.forEach(pushNode);
        return;
      }
      if (n["@graph"]) pushNode(n["@graph"]);
      nodes.push(n);
    };
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const raw = $(el).html() || $(el).text() || "";
        pushNode(JSON.parse(raw));
      } catch {
        // ignore broken JSON-LD blocks
      }
    });

    const typeOf = (n) => [].concat(n["@type"] || []).map((t) => String(t));
    let origin;
    try {
      origin = new URL(baseUrl).origin;
    } catch {
      return [];
    }

    const collectionItems = [];
    for (const n of nodes) {
      if (!typeOf(n).some((t) => /ItemList|CollectionPage/i.test(t))) continue;
      const list = n.itemListElement || n.mainEntity?.itemListElement;
      if (!Array.isArray(list)) continue;
      for (const li of list) {
        const item = li && typeof li.item === "object" ? li.item : li;
        if (!item) continue;
        const name = item.name || li.name;
        const rawUrl = item.url || item["@id"] || (typeof li.item === "string" ? li.item : null) || li.url;
        if (!name || !rawUrl) continue;
        try {
          const u = new URL(rawUrl, baseUrl);
          if (u.origin !== origin) continue;
          u.hash = "";
          collectionItems.push({
            name: cleanText(name),
            url: u.href,
            description: item.description ? cleanText(item.description) : null,
          });
        } catch {
          // ignore
        }
      }
    }
    if (collectionItems.length >= 2) return collectionItems;

    const localItems = [];
    for (const n of nodes) {
      if (!typeOf(n).some((t) => /(LocalBusiness|Organization|Corporation|Store|Restaurant)/i.test(t))) continue;
      const name = n.name;
      const rawUrl = n.url || n["@id"];
      if (!name || !rawUrl) continue;
      try {
        const u = new URL(rawUrl, baseUrl);
        if (u.origin !== origin) continue;
        u.hash = "";
        const addr = n.address;
        localItems.push({
          name: cleanText(name),
          url: u.href,
          description: n.description ? cleanText(n.description) : null,
          phone: n.telephone || null,
          email: n.email || null,
          website: typeof n.sameAs === "string" ? n.sameAs : null,
          address:
            typeof addr === "string"
              ? cleanText(addr)
              : addr
              ? cleanText([addr.streetAddress, addr.addressLocality, addr.addressRegion].filter(Boolean).join(", "))
              : null,
          stateName: addr && typeof addr === "object" ? addr.addressRegion || null : null,
        });
      } catch {
        // ignore
      }
    }
    return localItems;
  }

  extractFromAnchors($, pageUrl) {
    let pageOrigin;
    let pageKey;
    let pageSearch;
    try {
      const page = new URL(pageUrl);
      pageOrigin = page.origin;
      pageKey = page.pathname.replace(/\/+$/, "") || "/";
      pageSearch = page.search;
    } catch {
      return [];
    }
    const byUrl = new Map();
    $("a[href]").each((_, el) => {
      const href = $(el).attr("href");
      const text = cleanText($(el).text());
      if (!href || !text) return;
      if (/^(mailto:|tel:|javascript:|#)/i.test(href)) return;
      if (text.length < 2 || text.length > 140) return;
      if (BAD_LINK_TEXT.test(text)) return;
      if (/\(\d+\)\s*$/.test(text)) return;
      let u;
      try {
        u = new URL(href, pageUrl);
      } catch {
        return;
      }
      if (u.origin !== pageOrigin) return;
      u.hash = "";
      const p = u.pathname.replace(/\/+$/, "") || "/";
      if (p === "/") return;
      if (p === pageKey && (u.search === "" || u.search === pageSearch)) return;
      const key = (p + u.search).toLowerCase();
      if (!byUrl.has(key)) byUrl.set(key, { name: text, url: u.href });
    });

    const groups = new Map();
    for (const item of byUrl.values()) {
      const segs = new URL(item.url).pathname.split("/").filter(Boolean);
      const take = Math.max(1, Math.min(2, segs.length - 1));
      const sig = `/${segs.slice(0, take).join("/")}`.toLowerCase();
      if (!groups.has(sig)) groups.set(sig, []);
      groups.get(sig).push(item);
    }
    const ranked = [...groups.values()].sort((a, b) => b.length - a.length);
    if (ranked.length && ranked[0].length >= 3) return ranked[0];
    return [...byUrl.values()].filter((item) => DETAIL_PATH.test(new URL(item.url).pathname));
  }

  buildAnchorIndex($, pageUrl) {
    const map = new Map();
    $("a[href]").each((_, el) => {
      try {
        const u = new URL($(el).attr("href"), pageUrl);
        const full = (u.pathname.replace(/\/+$/, "") + u.search).toLowerCase();
        if (!map.has(full)) map.set(full, $(el));
        const pathOnly = u.pathname.replace(/\/+$/, "").toLowerCase();
        if (!map.has(pathOnly)) map.set(pathOnly, $(el));
      } catch {
        // ignore
      }
    });
    return map;
  }

  findCard($, anchor) {
    let best = null;
    let node = anchor;
    for (let i = 0; i < 6 && node && node.length; i++) {
      const cls = `${node.attr("class") || ""} ${node.attr("id") || ""}`;
      const tag = String(node.prop("tagName") || "").toLowerCase();
      const textLen = cleanText(node.text()).length;
      const isCard =
        /card|listing|result|item|company|business|directory|profile|entry|product/i.test(cls) ||
        tag === "article" ||
        tag === "li";
      if (isCard && textLen >= 10 && textLen <= 4000) best = node;
      if (textLen > 4000) break;
      node = node.parent();
    }
    if (best) return best;
    node = anchor.parent();
    for (let i = 0; i < 4 && node && node.length; i++) {
      const len = cleanText(node.text()).length;
      if (len > 30 && len < 2000) return node;
      node = node.parent();
    }
    return null;
  }

  extractFromCard($, card, item, origin) {
    const text = cleanText(card.text());
    let description = null;
    const pCard = card.find("p.card-text").first();
    if (pCard.length) description = cleanText(pCard.text());
    if (!description) {
      card.find("p").each((_, p) => {
        if (description) return;
        const t = cleanText($(p).text());
        if (t.length >= 15 && !/^(updated|added|views|pagerank|sort by)/i.test(t)) description = t;
      });
    }
    if (description) description = description.slice(0, 1000);

    let state = null;
    card.find(".badge, [class*='badge'], [class*='location'], [class*='state'], [class*='city']").each((_, el) => {
      if (state) return;
      const t = cleanText($(el).text());
      if (t && t.length <= 40) state = matchState(t);
    });
    if (!state) state = matchState(text);
    if (!state && item.stateName) state = matchState(item.stateName);

    let phone = item.phone || null;
    if (!phone) {
      const tel = card.find("a[href^='tel:']").first();
      if (tel.length) phone = cleanText(String(tel.attr("href")).replace(/^tel:/i, ""));
    }
    if (!phone) {
      const m = text.match(/(\+?234|0)[\s-]?\d[\d\s-]{8,12}/);
      if (m) {
        const n = normalizePhone(m[0]);
        if (n && n.length >= 10 && n.length <= 14) phone = m[0].trim();
      }
    }

    let email = item.email || null;
    if (!email) {
      const mail = card.find("a[href^='mailto:']").first();
      if (mail.length) email = cleanText(String(mail.attr("href")).replace(/^mailto:/i, "").split("?")[0]);
    }
    if (!email) {
      const m = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
      if (m) email = m[0];
    }

    let website = item.website || null;
    if (!website) {
      card.find("a[href]").each((_, a) => {
        if (website) return;
        const href = $(a).attr("href");
        if (!href || !/^https?:\/\//i.test(href)) return;
        try {
          const u = new URL(href);
          if (u.origin === origin) return;
          if (SOCIAL_HOSTS.test(u.hostname)) return;
          const label = `${cleanText($(a).text())} ${$(a).attr("class") || ""}`;
          if (/website|visit|earth|globe|web/i.test(label)) website = href;
        } catch {
          // ignore
        }
      });
    }

    let address = item.address || null;
    if (!address) {
      const el = card.find("address, [itemprop='address'], [class*='address']").first();
      if (el.length) address = cleanText(el.text()) || null;
    }

    let city = null;
    const cityEl = card.find("[class*='city'], [class*='locality']").first();
    if (cityEl.length) city = cleanText(cityEl.text()) || null;

    return { description, state, phone, email, website, address, city };
  }

  findNextPage($, pageUrl, currentNum) {
    let origin;
    try {
      origin = new URL(pageUrl).origin;
    } catch {
      return null;
    }
    const current = normalizeUrl(pageUrl);
    const candidates = [];
    let nextHref = null;
    $("a[href]").each((_, el) => {
      let u;
      try {
        u = new URL($(el).attr("href"), pageUrl);
      } catch {
        return;
      }
      if (u.origin !== origin) return;
      u.hash = "";
      if (normalizeUrl(u.href) === current) return;
      const linkText = cleanText($(el).text());
      const rel = String($(el).attr("rel") || "").toLowerCase();
      const m = u.search.match(/[?&]page=(\d+)/) || u.pathname.match(/\/page\/(\d+)/);
      if (m) {
        const num = Number(m[1]);
        if (!Number.isFinite(num)) return;
        const bonus = rel === "next" || /next|›|»/i.test(linkText) ? -10 : 0;
        candidates.push({ num, url: u.href, weight: u.search.length + bonus });
      } else if (rel === "next" || /^(next|next page|›|»)$/i.test(linkText)) {
        nextHref = u.href;
      }
    });
    const greater = candidates.filter((c) => c.num > currentNum).sort((a, b) => a.num - b.num || a.weight - b.weight);
    if (greater.length) {
      const minNum = greater[0].num;
      return greater.filter((c) => c.num === minNum).sort((a, b) => a.weight - b.weight)[0].url;
    }
    return nextHref;
  }

  async discoverBusinesses(query = {}) {
    const startUrl = query.pageUrl || this.source?.sourceUrl;
    if (!startUrl) throw new Error("Source has no link configured");
    const maxPages = Math.max(1, Math.min(50, Number(query.maxPages) || 10));
    const categories = Array.isArray(query.categories) ? query.categories : [];
    const selectedStateCode = query.stateCode || null;
    const minIntervalMs = Number(query.minIntervalMs ?? this.source?.minIntervalMs ?? 0);
    const visited = new Set();
    const seenRefs = new Set();
    const records = [];
    const pageMatchedSlugs = new Set();
    let pagesFetched = 0;
    let listingsFound = 0;
    let droppedByState = 0;
    let droppedByCategory = 0;
    let pageUrl = startUrl;

    for (let pageNo = 0; pageNo < maxPages && pageUrl; pageNo++) {
      const canonical = normalizeUrl(pageUrl);
      if (visited.has(canonical)) break;
      visited.add(canonical);

      const allowed = await this.robotsAllows(pageUrl);
      if (!allowed) {
        if (pagesFetched === 0) throw new Error("This link is blocked by the site's robots.txt rules");
        break;
      }
      if (pageNo > 0 && minIntervalMs > 0) await sleep(minIntervalMs);

      let html;
      try {
        html = await this.fetchHtml(pageUrl);
      } catch (err) {
        if (pagesFetched === 0) throw err;
        break;
      }
      pagesFetched += 1;

      const $ = cheerio.load(html);
      let origin;
      let urlPathText = "";
      try {
        const u = new URL(pageUrl);
        origin = u.origin;
        urlPathText = decodeURIComponent(u.pathname.replace(/[-_/]+/g, " "));
      } catch {
        origin = "";
      }
      const baseItems = this.extractJsonLd($, pageUrl);
      const items = baseItems.length ? baseItems : this.extractFromAnchors($, pageUrl);
      if (!items.length) break;

      const pageTokens = categoryTokens(
        [cleanText($("h1").first().text()), cleanText($("title").text()), urlPathText].join(" ")
      );
      const pageSlugs = categories.filter((c) => matchesCategory(c, pageTokens)).map((c) => c.slug);
      pageSlugs.forEach((s) => pageMatchedSlugs.add(s));

      const anchorIndex = this.buildAnchorIndex($, pageUrl);

      for (const item of items) {
        listingsFound += 1;
        let itemUrl;
        try {
          itemUrl = new URL(item.url, pageUrl);
        } catch {
          continue;
        }
        itemUrl.hash = "";
        const cleanPath = itemUrl.pathname.replace(/\/+$/, "");
        const ref = `${cleanPath}${itemUrl.search || ""}` || itemUrl.pathname;
        const refKey = ref.toLowerCase();
        if (seenRefs.has(refKey)) continue;
        seenRefs.add(refKey);

        const anchor =
          anchorIndex.get(`${cleanPath}${itemUrl.search || ""}`.toLowerCase()) ||
          anchorIndex.get(cleanPath.toLowerCase());
        const card = anchor ? this.findCard($, anchor) : null;
        const extra = card ? this.extractFromCard($, card, item, origin) : item;
        const stateDetected = extra.state || (item.stateName ? matchState(item.stateName) : null);

        if (selectedStateCode && stateDetected && stateDetected.code !== selectedStateCode) {
          droppedByState += 1;
          continue;
        }

        let slugs;
        if (!categories.length) {
          slugs = [];
        } else if (pageSlugs.length) {
          slugs = pageSlugs;
        } else {
          const textTokens = categoryTokens([item.name, extra.description, ref, item.url].filter(Boolean).join(" "));
          slugs = categories.filter((c) => matchesCategory(c, textTokens)).map((c) => c.slug);
        }
        if (categories.length && !slugs.length) {
          droppedByCategory += 1;
          continue;
        }

        const name = cleanText(item.name);
        if (!name) continue;
        const website = extra.website || item.website || null;
        const phone = extra.phone || item.phone || null;
        const email = extra.email || item.email || null;
        const stateCode = stateDetected?.code || selectedStateCode || null;
        const record = {
          name,
          normalizedName: normalizeName(name),
          description: extra.description || item.description || null,
          categorySlug: slugs[0] || null,
          city: extra.city || null,
          address: extra.address || item.address || null,
          latitude: null,
          longitude: null,
          phone,
          normalizedPhone: normalizePhone(phone),
          email: normalizeEmail(email),
          website,
          normalizedWebsite: normalizeWebsite(website),
          sourceUrl: itemUrl.href,
          sourceRef: ref,
          stateCode,
          lgaName: null,
          cacNumber: null,
          businessSize: null,
        };
        record.completenessScore = completenessScore(record);
        records.push(record);
      }

      const next = this.findNextPage($, pageUrl, pageNo + 1);
      pageUrl = next && !visited.has(normalizeUrl(next)) ? next : null;
    }

    this.lastDiagnostics = {
      pagesFetched,
      listingsFound,
      droppedByState,
      droppedByCategory,
      collected: records.length,
      pageCategorySlugs: [...pageMatchedSlugs],
    };
    return records;
  }
}

module.exports = WebsiteDirectoryAdapter;
