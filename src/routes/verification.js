const express = require("express");
const { uuid } = require("../utils/ids");
const db = require("../models");
const { authenticate, requirePermission } = require("../middleware/auth");
const { audit } = require("../services/audit");
const { CLASSIFICATIONS, normalizeRcNumber, searchCac, decideMatch } = require("../services/cacLookup");

const router = express.Router();
router.use(authenticate, requirePermission("verification.manage"));

const ALLOWED = [
  "unverified",
  "pending_review",
  "website_verified",
  "phone_verified",
  "email_verified",
  "officially_verified",
];

router.post("/:businessId/cac", async (req, res, next) => {
  try {
    const biz = await db.Business.findByPk(req.params.businessId);
    if (!biz) return res.status(404).json({ error: "Not found" });
    const rcNumber = normalizeRcNumber(req.body?.rcNumber || biz.cacNumber);
    const { matches } = await searchCac({
      rcNumber,
      name: biz.name,
      classification: req.body?.classification,
    });
    const result = decideMatch(biz.name, rcNumber, matches);
    if (!result.found) {
      await audit(req, "verification.cac", "business", biz.id, { found: false });
      return res.json(result);
    }
    const company = result.company;
    const evidence = [
      `CAC public search: ${company.name}`,
      `RC ${company.rcNumber}`,
      company.classification,
      `status ${company.registryStatus || "unknown"}`,
      result.message,
    ].join(". ");
    const rec = await db.BusinessVerification.create({
      id: uuid(),
      businessId: biz.id,
      status: result.status,
      evidence,
      evidenceUrl: "https://icrp.cac.gov.ng/public-search/",
      reviewedBy: req.user.id,
      notes: result.verified ? "Checked against the CAC public search." : result.message,
    });
    const patch = { verificationStatus: result.status };
    if (result.verified && company.rcNumber) patch.cacNumber = company.rcNumber;
    await biz.update(patch);
    await audit(req, "verification.cac", "business", biz.id, {
      found: true,
      status: result.status,
      rcNumber: company.rcNumber,
    });
    res.json({ ...result, verification: rec, classifications: CLASSIFICATIONS });
  } catch (err) {
    next(err);
  }
});

router.post("/:businessId", async (req, res, next) => {
  try {
    const { status, evidence, evidenceUrl, notes } = req.body;
    if (!ALLOWED.includes(status)) return res.status(400).json({ error: "Invalid status" });
    if (status === "officially_verified" && !evidence) {
      return res.status(400).json({
        error: "Official verification requires evidence. Directory appearance is not sufficient.",
      });
    }
    const biz = await db.Business.findByPk(req.params.businessId);
    if (!biz) return res.status(404).json({ error: "Not found" });
    const rec = await db.BusinessVerification.create({
      id: uuid(),
      businessId: biz.id,
      status,
      evidence: evidence || null,
      evidenceUrl: evidenceUrl || null,
      reviewedBy: req.user.id,
      notes: notes || null,
    });
    await biz.update({ verificationStatus: status });
    await audit(req, "verification.update", "business", biz.id, { status });
    res.status(201).json(rec);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
