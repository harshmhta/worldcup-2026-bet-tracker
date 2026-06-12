// Bet persistence + settlement. Settling a bet is the one place money moves, so
// it always writes a matching bankroll ledger entry inside a transaction.

import { getDb } from "./index";
import type { Bet, BetLeg, BetStatus } from "../types";
import { parlayOdds, returnOnWin } from "../odds";

interface BetRow {
  id: number;
  title: string;
  placed_at: string;
  stake: number;
  odds: number;
  boosted: number;
  original_odds: number | null;
  status: BetStatus;
  returned: number | null;
  screenshot_path: string | null;
  notes: string | null;
}

function rowToBet(row: BetRow, legs: BetLeg[]): Bet {
  return {
    id: row.id,
    title: row.title,
    placed_at: row.placed_at,
    stake: row.stake,
    odds: row.odds,
    boosted: !!row.boosted,
    original_odds: row.original_odds,
    status: row.status,
    returned: row.returned,
    screenshot_path: row.screenshot_path,
    notes: row.notes,
    legs,
  };
}

export interface NewBetLeg {
  event_id?: string | null;
  match_label: string;
  market: string;
  selection: string;
  odds: number; // decimal
}

export interface NewBet {
  title: string;
  placed_at?: string;
  stake: number;
  boosted?: boolean;
  original_odds?: number | null;
  screenshot_path?: string | null;
  notes?: string | null;
  legs: NewBetLeg[];
  /** Override combined odds; otherwise computed from legs (parlay product). */
  odds?: number;
}

export function createBet(input: NewBet): Bet {
  const db = getDb();
  const placedAt = input.placed_at ?? new Date().toISOString();
  const combinedOdds = input.odds ?? parlayOdds(input.legs.map((l) => l.odds));

  const tx = db.transaction((): number => {
    const res = db
      .prepare(
        `INSERT INTO bets (title, placed_at, stake, odds, boosted, original_odds,
                           status, screenshot_path, notes)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
      )
      .run(
        input.title,
        placedAt,
        input.stake,
        combinedOdds,
        input.boosted ? 1 : 0,
        input.original_odds ?? null,
        input.screenshot_path ?? null,
        input.notes ?? null
      );
    const betId = Number(res.lastInsertRowid);

    const insertLeg = db.prepare(
      `INSERT INTO bet_legs (bet_id, event_id, match_label, market, selection, odds, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`
    );
    for (const leg of input.legs) {
      insertLeg.run(
        betId,
        leg.event_id ?? null,
        leg.match_label,
        leg.market,
        leg.selection,
        leg.odds
      );
    }

    // Placing a bet debits the bankroll by the stake.
    db.prepare(
      `INSERT INTO bankroll_entries (occurred_at, amount, kind, bet_id, memo)
       VALUES (?, ?, 'stake', ?, ?)`
    ).run(placedAt, -Math.abs(input.stake), betId, `Stake: ${input.title}`);

    return betId;
  });

  const id = tx();
  return getBet(id)!;
}

export function getBet(id: number): Bet | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM bets WHERE id = ?").get(id) as
    | BetRow
    | undefined;
  if (!row) return null;
  const legs = db
    .prepare("SELECT * FROM bet_legs WHERE bet_id = ? ORDER BY id")
    .all(id) as BetLeg[];
  return rowToBet(row, legs);
}

export function listBets(filter?: { status?: BetStatus }): Bet[] {
  const db = getDb();
  const rows = (
    filter?.status
      ? db
          .prepare("SELECT * FROM bets WHERE status = ? ORDER BY placed_at DESC")
          .all(filter.status)
      : db.prepare("SELECT * FROM bets ORDER BY placed_at DESC").all()
  ) as BetRow[];

  const legStmt = db.prepare(
    "SELECT * FROM bet_legs WHERE bet_id = ? ORDER BY id"
  );
  return rows.map((r) => rowToBet(r, legStmt.all(r.id) as BetLeg[]));
}

/**
 * Settle a bet. For 'won' we compute the return from stake × odds unless an
 * explicit `returned` is provided (e.g. a cash-out amount). A payout ledger
 * entry is written so the bankroll reflects the result. Re-settling first
 * reverses the prior payout to stay idempotent.
 */
export function settleBet(
  id: number,
  status: Exclude<BetStatus, "pending">,
  opts: { returned?: number; settled_at?: string } = {}
): Bet | null {
  const db = getDb();
  const bet = getBet(id);
  if (!bet) return null;

  const settledAt = opts.settled_at ?? new Date().toISOString();

  let returned: number;
  if (typeof opts.returned === "number") {
    returned = opts.returned;
  } else if (status === "won") {
    returned = returnOnWin(bet.stake, bet.odds);
  } else if (status === "void") {
    returned = bet.stake; // stake refunded
  } else {
    returned = 0; // lost
  }

  const tx = db.transaction(() => {
    // Reverse any previous payout for idempotent re-settlement.
    db.prepare(
      "DELETE FROM bankroll_entries WHERE bet_id = ? AND kind = 'payout'"
    ).run(id);

    db.prepare(
      "UPDATE bets SET status = ?, returned = ? WHERE id = ?"
    ).run(status, returned, id);

    db.prepare(
      "UPDATE bet_legs SET status = ? WHERE bet_id = ? AND status = 'pending'"
    ).run(status === "won" ? "won" : status, id);

    if (returned !== 0) {
      db.prepare(
        `INSERT INTO bankroll_entries (occurred_at, amount, kind, bet_id, memo)
         VALUES (?, ?, 'payout', ?, ?)`
      ).run(settledAt, Math.abs(returned), id, `Payout: ${bet.title} (${status})`);
    }
  });

  tx();
  return getBet(id);
}

export function deleteBet(id: number): void {
  const db = getDb();
  const tx = db.transaction(() => {
    // Detach ledger entries (kept for history) then remove the bet + legs.
    db.prepare("DELETE FROM bankroll_entries WHERE bet_id = ?").run(id);
    db.prepare("DELETE FROM bets WHERE id = ?").run(id);
  });
  tx();
}
