const fs = require("fs");
const path = require("path");
const ExcelJS = require("exceljs");
const { Op } = require("sequelize");
const db = require("../models");

const EXPORT_DIR = path.join(process.cwd(), "exports");
if (!fs.existsSync(EXPORT_DIR)) fs.mkdirSync(EXPORT_DIR, { recursive: true });

const DEFAULT_COLUMNS = [
  "id",
  "name",
  "tradingName",
  "description",
  "phone",
  "email",
  "website",
  "address",
  "city",
  "stateCode",
  "latitude",
  "longitude",
  "verificationStatus",
  "completenessScore",
  "sourceUrl",
  "discoveredAt",
  "cacNumber",
];

function businessWhere(filters = {}) {
  const where = { mergedIntoId: null };
  if (filters.stateId) where.stateId = filters.stateId;
  if (filters.stateCode) where.stateCode = filters.stateCode;
  if (filters.lgaId) where.lgaId = filters.lgaId;
  if (filters.categoryId) where.categoryId = filters.categoryId;
  if (filters.industryId) where.industryId = filters.industryId;
  if (filters.ids?.length) where.id = { [Op.in]: filters.ids };
  if (filters.verificationStatus) where.verificationStatus = filters.verificationStatus;
  return where;
}

async function runExport(exportJobId) {
  const job = await db.ExportJob.findByPk(exportJobId);
  if (!job) throw new Error("Export job not found");
  await job.update({ status: "running" });
  const columns = job.columns?.length ? job.columns : DEFAULT_COLUMNS;
  const filters = job.filters || {};
  const where = businessWhere(filters);
  if (filters.collectionJobId) {
    const links = await db.CollectionJobBusiness.findAll({
      where: { jobId: filters.collectionJobId },
      attributes: ["businessId"],
    });
    const jobIds = links.map((l) => l.businessId);
    const current = where.id?.[Op.in];
    const ids = current ? current.filter((id) => jobIds.includes(id)) : jobIds;
    where.id = { [Op.in]: ids.length ? ids : ["00000000-0000-0000-0000-000000000000"] };
  }
  const rows = await db.Business.findAll({
    where,
    include: [
      { model: db.NigerianState, attributes: ["name", "code"] },
      { model: db.LocalGovernmentArea, attributes: ["name"] },
      { model: db.BusinessCategory, attributes: ["name"] },
      { model: db.Industry, attributes: ["name"] },
      { model: db.BusinessSource, attributes: ["name", "slug"] },
    ],
  });
  const fileBase = path.join(EXPORT_DIR, `${job.id}.${job.format}`);
  if (job.format === "json") {
    const data = rows.map((r) => pick(r, columns));
    fs.writeFileSync(fileBase, JSON.stringify(data, null, 2));
  } else if (job.format === "csv") {
    const header = columns.join(",");
    const lines = rows.map((r) => columns.map((c) => csvCell(valueOf(r, c))).join(","));
    fs.writeFileSync(fileBase, [header, ...lines].join("\n"));
  } else {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Businesses");
    sheet.addRow(columns);
    rows.forEach((r) => sheet.addRow(columns.map((c) => valueOf(r, c))));
    await workbook.xlsx.writeFile(fileBase);
  }
  await job.update({ status: "completed", filePath: fileBase, rowCount: rows.length });
  return job;
}

function valueOf(row, col) {
  if (col === "state") return row.NigerianState?.name;
  if (col === "lga") return row.LocalGovernmentArea?.name;
  if (col === "category") return row.BusinessCategory?.name;
  if (col === "industry") return row.Industry?.name;
  if (col === "source") return row.BusinessSource?.name;
  return row[col];
}

function pick(row, columns) {
  const o = {};
  columns.forEach((c) => {
    o[c] = valueOf(row, c);
  });
  return o;
}

function csvCell(v) {
  if (v == null) return "";
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

module.exports = { runExport, DEFAULT_COLUMNS, businessWhere, EXPORT_DIR };
