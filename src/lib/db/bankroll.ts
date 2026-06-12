// Bankroll ledger queries + aggregate stats. The ledger is the source of truth
// for the balance; settings hold configurable knobs like the daily budget.

import { getDb } from "./index";
import type { BankrollEntry } from "../types";

export function getSetting(key: string): string | null {
  const db = getDb();
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare(
      "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    )
    .run(key, value);
}

export function getDailyBudget(): number {
  return Number(getSetting("daily_budget") ?? "25");
}

export function getOddsFormat(): string {
  return getSetting("odds_format") ?? "american";
}

/** Current bankroll balance = sum of all ledger amounts. */
export function getBalance(): number {
  const db = getDb();
  const row = db
    .prepare("SELECT COALESCE(SUM(amount), 0) AS bal FROM bankroll_entries")
    .get() as { bal: number };
  return row.bal;
}

export function listLedger(limit = 200): BankrollEntry[] {
  return getDb()
    .prepare(
      "SELECT * FROM bankroll_entries ORDER BY occurred_at DESC, id DESC LIMIT ?"
    )
    .all(limit) as BankrollEntry[];
}

export function addDeposit(amount: number, memo = "Deposit"): void {
  getDb()
    .prepare(
      `INSERT INTO bankroll_entries (occurred_at, amount, kind, memo)
       VALUES (?, ?, 'deposit', ?)`
    )
    .run(new Date().toISOString(), Math.abs(amount), memo);
}

/** Sum of stakes placed on a given calendar day (local), as a positive number. */
export function stakedOn(dateIso: string): number {
  const db = getDb();
  const day = dateIso.slice(0, 10);
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(-amount), 0) AS staked
         FROM bankroll_entries
        WHERE kind = 'stake' AND substr(occurred_at, 1, 10) = ?`
    )
    .get(day) as { staked: number };
  return row.staked;
}

export interface BankrollStats {
  balance: number;
  totalDeposited: number;
  totalStaked: number;
  totalReturned: number;
  netProfit: number;
  roi: number; // netProfit / totalStaked
  betCount: number;
  settledCount: number;
  wonCount: number;
  lostCount: number;
  winRate: number; // wonCount / settledCount
  boostedProfit: number;
  nonBoostedProfit: number;
}

export function getStats(): BankrollStats {
  const db = getDb();

  const dep = db
    .prepare(
      "SELECT COALESCE(SUM(amount),0) AS v FROM bankroll_entries WHERE kind='deposit'"
    )
    .get() as { v: number };
  const staked = db
    .prepare(
      "SELECT COALESCE(SUM(-amount),0) AS v FROM bankroll_entries WHERE kind='stake'"
    )
    .get() as { v: number };
  const returned = db
    .prepare(
      "SELECT COALESCE(SUM(amount),0) AS v FROM bankroll_entries WHERE kind='payout'"
    )
    .get() as { v: number };

  const counts = db
    .prepare(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status <> 'pending' THEN 1 ELSE 0 END) AS settled,
         SUM(CASE WHEN status = 'won' THEN 1 ELSE 0 END) AS won,
         SUM(CASE WHEN status = 'lost' THEN 1 ELSE 0 END) AS lost
       FROM bets`
    )
    .get() as { total: number; settled: number; won: number; lost: number };

  // Profit split by boosted flag: returned - stake per settled bet.
  const boostRows = db
    .prepare(
      `SELECT boosted,
              COALESCE(SUM(COALESCE(returned,0) - stake),0) AS profit
         FROM bets WHERE status <> 'pending'
        GROUP BY boosted`
    )
    .all() as { boosted: number; profit: number }[];

  const boostedProfit = boostRows.find((r) => r.boosted === 1)?.profit ?? 0;
  const nonBoostedProfit = boostRows.find((r) => r.boosted === 0)?.profit ?? 0;

  const totalStaked = staked.v;
  const netProfit = returned.v - totalStaked;

  return {
    balance: dep.v - totalStaked + returned.v,
    totalDeposited: dep.v,
    totalStaked,
    totalReturned: returned.v,
    netProfit,
    roi: totalStaked > 0 ? netProfit / totalStaked : 0,
    betCount: counts.total ?? 0,
    settledCount: counts.settled ?? 0,
    wonCount: counts.won ?? 0,
    lostCount: counts.lost ?? 0,
    winRate: counts.settled > 0 ? counts.won / counts.settled : 0,
    boostedProfit,
    nonBoostedProfit,
  };
}

/** Cumulative bankroll balance over time, for the P&L chart. */
export function balanceTimeline(): { date: string; balance: number }[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT occurred_at, amount FROM bankroll_entries ORDER BY occurred_at ASC, id ASC"
    )
    .all() as { occurred_at: string; amount: number }[];

  let running = 0;
  return rows.map((r) => {
    running += r.amount;
    return { date: r.occurred_at, balance: running };
  });
}
