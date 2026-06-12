// Core domain types for the World Cup 2026 bet tracker.
// These describe how bets, their legs, and market data are modeled throughout
// the app. Odds are ALWAYS stored as decimal internally; display conversion to
// American format happens at the edges (see ./odds.ts).

export type BetStatus = "pending" | "won" | "lost" | "void" | "cashed_out";

/** A single selection. Straight bets have one leg; parlays have many. */
export interface BetLeg {
  id: number;
  bet_id: number;
  /** BetsAPI event id, when this leg is tied to a tracked fixture. */
  event_id: string | null;
  /** Free-text fallback when there is no linked fixture. */
  match_label: string;
  /** e.g. "Match Result", "Over/Under 2.5", "Both Teams to Score". */
  market: string;
  /** The chosen outcome, e.g. "Mexico", "Over 2.5", "Yes". */
  selection: string;
  /** Decimal odds for this leg as taken. */
  odds: number;
  /** Per-leg settlement, used to grade parlays. */
  status: BetStatus;
}

/**
 * A placed bet. A straight single has one leg; a parlay/accumulator has
 * several. `boosted` captures bet365 "boost" offers: we keep both the boosted
 * price actually taken (`odds`) and the original price (`original_odds`) so the
 * stats can show how much edge the boost added.
 */
export interface Bet {
  id: number;
  /** Display name, e.g. "Day 1 Boosted: Mexico ML". */
  title: string;
  placed_at: string; // ISO timestamp
  stake: number; // USD
  /** Combined decimal odds across all legs (product for parlays). */
  odds: number;
  boosted: boolean;
  /** Pre-boost combined decimal odds, when boosted. */
  original_odds: number | null;
  status: BetStatus;
  /** Total returned (stake + profit) once settled; null while pending. */
  returned: number | null;
  /** Optional path to an uploaded bet-slip screenshot. */
  screenshot_path: string | null;
  notes: string | null;
  legs: BetLeg[];
}

/** A row in the bankroll ledger — every deposit, settlement, or adjustment. */
export interface BankrollEntry {
  id: number;
  occurred_at: string;
  /** Positive = credit (deposit, winnings), negative = debit (stake, loss). */
  amount: number;
  kind: "deposit" | "stake" | "payout" | "adjustment";
  /** Links a stake/payout entry back to the bet that caused it. */
  bet_id: number | null;
  memo: string | null;
}

/** A World Cup fixture, sourced from BetsAPI and/or seeded reference data. */
export interface Fixture {
  /** BetsAPI event id when available; otherwise a synthetic seed id. */
  id: string;
  starts_at: string; // ISO timestamp
  home: string;
  away: string;
  home_iso2: string | null;
  away_iso2: string | null;
  group: string | null;
  venue: string | null;
  stage: string; // "Group Stage", "Round of 32", etc.
  status: "scheduled" | "live" | "ended";
  home_score: number | null;
  away_score: number | null;
}

/** A market quote attached to a fixture (one row per outcome). */
export interface OddsQuote {
  event_id: string;
  market: string;
  selection: string;
  decimal_odds: number;
  /** When this quote was captured, for freshness display. */
  captured_at: string;
}

/** A recommendation produced by the Claude Fable engine. */
export interface Recommendation {
  kind: "value_pick" | "post_mortem";
  /** For value picks: the fixture/market/selection being recommended. */
  event_id?: string;
  match_label?: string;
  market?: string;
  selection?: string;
  /** Decimal odds the pick is based on. */
  odds?: number;
  /** Claude's estimated win probability (0–1) for the selection. */
  model_probability?: number;
  /** Expected value per $1 staked, derived from odds + model probability. */
  edge?: number;
  /** Suggested stake in USD, capped to the daily budget. */
  suggested_stake?: number;
  confidence: "low" | "medium" | "high";
  rationale: string;
}
