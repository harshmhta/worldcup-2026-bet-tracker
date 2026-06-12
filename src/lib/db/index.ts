// SQLite connection + schema bootstrap. A single shared connection is reused
// across requests (Next.js dev hot-reload safe via a global cache). The DB file
// lives in /data and is gitignored.

import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const DB_PATH = join(process.cwd(), "data", "tracker.db");
const SCHEMA_PATH = join(process.cwd(), "src", "lib", "db", "schema.sql");

declare global {
  // eslint-disable-next-line no-var
  var __wc2026_db: Database.Database | undefined;
}

function create(): Database.Database {
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  const schema = readFileSync(SCHEMA_PATH, "utf8");
  db.exec(schema);
  seedDefaults(db);
  return db;
}

/** Seed default settings the first time the DB is created. */
function seedDefaults(db: Database.Database) {
  const startingBankroll = process.env.STARTING_BANKROLL_USD ?? "500";
  const dailyBudget = process.env.DAILY_BUDGET_USD ?? "25";

  const upsert = db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING"
  );
  upsert.run("starting_bankroll", startingBankroll);
  upsert.run("daily_budget", dailyBudget);
  upsert.run("odds_format", "american");

  // If the bankroll ledger is empty, seed the opening deposit so balance math
  // has a starting point.
  const count = db.prepare("SELECT COUNT(*) AS n FROM bankroll_entries").get() as {
    n: number;
  };
  if (count.n === 0) {
    db.prepare(
      `INSERT INTO bankroll_entries (occurred_at, amount, kind, memo)
       VALUES (?, ?, 'deposit', 'Opening bankroll')`
    ).run(new Date().toISOString(), Number(startingBankroll));
  }
}

export function getDb(): Database.Database {
  if (!global.__wc2026_db) {
    global.__wc2026_db = create();
  }
  return global.__wc2026_db;
}
