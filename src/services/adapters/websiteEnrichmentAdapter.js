const axios = require("axios");
const cheerio = require("cheerio");
const robotsParser = require("robots-parser");
const BaseAdapter = require("./baseAdapter");
const { normalizeEmail, normalizePhone } = require("../../utils/normalize");

const SOCIAL = {
  facebook: /facebook\.com/i,
  twitter: /(twitter|x)\.com/i,
  instagram: /instagram\.com/i,
  linkedin: /linkedin\.com/i,
  youtube: /youtube\.com/i,
};

class WebsiteEnrichmentAdapter extends BaseAdapter {
  constructor(source, http = axios) {
    super(source);
    this.http = http;
    this.ua = process.env.USER_AGENT || "NaijaBizIntelligence/1.0";
  }

  async robotsAllows(pageUrl) {
    try {
      const u = new URL(pageUrl);
      const robotsUrl = `${u.origin}/robots.txt`;
      const { data } = await this.http.get(robotsUrl, {
        headers: { "User-Agent": this.ua },
        timeout: 10000,
        validateStatus: (s) => s < 500,
      });
      if (typeof data !== "string") return true;
      const robots = robotsParser(robotsUrl, data);
      return robots.isAllowed(pageUrl, this.ua) !== false;
    } catch {
      return true;
    }
  }

  looksRestricted(html, status) {
    if (status === 401 || status === 403 || status === 429) return true;
    const t = String(html || "").toLowerCase();
    return t.includes("captcha") || t.includes("cf-challenge") || t.includes("please log in");
  }

  extractFromHtml(html, pageUrl) {
    const $ = cheerio.load(html);
    const text = $("body").text() || "";
    const emails = new Set();
    const phones = new Set();
    const social = [];
    const emailRe = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
    (text.match(emailRe) || []).forEach((e) => {
      const n = normalizeEmail(e);
      if (n && !n.endsWith(".png") && !n.endsWith(".jpg")) emails.add(n);
    });
    $("a[href^='mailto:']").each((_, a) => {
      const n = normalizeEmail($(a).attr("href").replace(/^mailto:/i, "").split("?")[0]);
      if (n) emails.add(n);
    });
    $("a[href^='tel:']").each((_, a) => {
      const n = normalizePhone($(a).attr("href").replace(/^tel:/i, ""));
      if (n) phones.add(n);
    });
    (text.match(/(\+?234|0)[\s-]?\d[\d\s-]{8,12}/g) || []).forEach((p) => {
      const n = normalizePhone(p);
      if (n && n.length >= 10) phones.add(n);
    });
    $("a[href]").each((_, a) => {
      const href = $(a).attr("href");
      if (!href) return;
      for (const [network, re] of Object.entries(SOCIAL)) {
        if (re.test(href)) social.push({ network, url: href, sourceUrl: pageUrl, extractedAt: new Date() });
      }
    });
    const description =
      $('meta[name="description"]').attr("content") ||
      $('meta[property="og:description"]').attr("content") ||
      null;
    const about = $("h1").first().text() || null;
    return {
      emails: [...emails].slice(0, 8),
      phones: [...phones].slice(0, 8),
      social: social.slice(0, 8),
      description: description || about,
      sourceUrl: pageUrl,
    };
  }

  async extractBusinessDetails(ref) {
    const website = ref.website;
    if (!website) return { skipped: true, reason: "no_website" };
    let pageUrl = website.startsWith("http") ? website : `https://${website}`;
    try {
      // eslint-disable-next-line no-new
      new URL(pageUrl);
    } catch {
      return { skipped: true, reason: "invalid_url" };
    }
    const allowed = await this.robotsAllows(pageUrl);
    if (!allowed) return { skipped: true, reason: "robots_disallow", sourceUrl: pageUrl };
    const res = await this.http.get(pageUrl, {
      headers: { "User-Agent": this.ua, Accept: "text/html" },
      timeout: 15000,
      maxRedirects: 3,
      validateStatus: (s) => s < 500,
    });
    if (this.looksRestricted(res.data, res.status)) {
      return { skipped: true, reason: "access_restricted", sourceUrl: pageUrl };
    }
    if (typeof res.data !== "string") return { skipped: true, reason: "non_html" };
    const extracted = this.extractFromHtml(res.data, pageUrl);
    return this.normalizeBusinessData(extracted, ref);
  }

  normalizeBusinessData(extracted, ref = {}) {
    return {
      email: extracted.emails?.[0] || ref.email || null,
      phone: extracted.phones?.[0] || ref.phone || null,
      description: extracted.description || ref.description || null,
      emails: extracted.emails || [],
      phones: extracted.phones || [],
      social: extracted.social || [],
      sourceUrl: extracted.sourceUrl,
      extractedAt: new Date(),
      skipped: false,
    };
  }
}

module.exports = WebsiteEnrichmentAdapter;
