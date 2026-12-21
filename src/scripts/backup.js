require("dotenv").config();
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const dir = path.join(process.cwd(), "backups");
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const file = path.join(dir, `${process.env.DB_NAME || "naijabiz"}-${stamp}.sql`);
const host = process.env.DB_HOST || "localhost";
const user = process.env.DB_USERNAME || "root";
const pass = process.env.DB_PASSWORD || "";
const db = process.env.DB_NAME || "naijabiz";
const passArg = pass ? `-p${pass}` : "";
execSync(`mysqldump -h ${host} -u ${user} ${passArg} ${db} > "${file}"`, { stdio: "inherit", shell: true });
console.log(`Backup written to ${file}`);
