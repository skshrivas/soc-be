import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import { readFileSync, existsSync, mkdirSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const dbPath = process.env.DATABASE_PATH || join(root, "data", "alerts.db");

export function openDb() {
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  initSchema(db);
  ensureSeed(db);
  return db;
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      timestamp TEXT NOT NULL,
      title TEXT NOT NULL,
      severity TEXT NOT NULL,
      status TEXT NOT NULL,
      category TEXT NOT NULL,
      source TEXT NOT NULL,
      affected_asset TEXT NOT NULL,
      assignee TEXT,
      description TEXT NOT NULL,
      raw_event TEXT NOT NULL
    );
  `);
}

function ensureSeed(db) {
  const count = db.prepare("SELECT COUNT(*) AS c FROM alerts").get().c;
  if (count > 0) return;

  const seedPath = join(root, "data", "alerts.seed.json");
  let alerts;
  if (existsSync(seedPath)) {
    alerts = JSON.parse(readFileSync(seedPath, "utf8"));
  } else {
    throw new Error(
      `No alerts in DB and missing seed file: ${seedPath}. Run: npm run generate-seed`
    );
  }

  const insert = db.prepare(`
    INSERT INTO alerts (id, timestamp, title, severity, status, category, source, affected_asset, assignee, description, raw_event)
    VALUES (@id, @timestamp, @title, @severity, @status, @category, @source, @affected_asset, @assignee, @description, @raw_event)
  `);

  const tx = db.transaction((rows) => {
    for (const row of rows) {
      insert.run({
        ...row,
        assignee: row.assignee ?? null,
        raw_event:
          typeof row.raw_event === "string" ? row.raw_event : JSON.stringify(row.raw_event),
      });
    }
  });
  tx(alerts);
}

export function ensureAnalystUser(db, username, passwordPlain) {
  const row = db.prepare("SELECT id FROM users WHERE username = ?").get(username);
  if (row) return;
  const hash = bcrypt.hashSync(passwordPlain, 10);
  db.prepare("INSERT INTO users (username, password_hash) VALUES (?, ?)").run(username, hash);
}
