// The market-data provider interface. The rest of the app talks ONLY to this,
// so a different data reseller (e.g. a RapidAPI bet365 listing) can be dropped
// in by writing one new implementation — nothing else changes.

import type { Fixture, OddsQuote } from "@/lib/types";

export interface MarketDataProvider {
  /** Human-readable name shown in the UI ("BetsAPI" / "Offline seed data"). */
  readonly name: string;
  /** Whether this provider talks to a real remote API (vs. local seed data). */
  readonly isLive: boolean;

  /** Upcoming/scheduled fixtures, optionally filtered by ISO date (YYYY-MM-DD). */
  getUpcoming(opts?: { day?: string }): Promise<Fixture[]>;

  /** Currently live fixtures with scores. */
  getInplay(): Promise<Fixture[]>;

  /** Finished fixtures with final scores, optionally for a given day. */
  getEnded(opts?: { day?: string }): Promise<Fixture[]>;

  /** Odds quotes for a single fixture (prematch or live). Empty if unavailable. */
  getOdds(eventId: string): Promise<OddsQuote[]>;
}

/** Raw BetsAPI event object (subset we use), from /v3/events/*. */
export interface BetsApiEvent {
  id: string;
  sport_id?: string;
  time: string; // epoch seconds (string)
  time_status?: string; // "0" not started, "1" inplay, "3" ended
  league?: { id: string; name: string; cc?: string | null };
  home?: { id: string; name: string; cc?: string | null; image_id?: string | null };
  away?: { id: string; name: string; cc?: string | null; image_id?: string | null };
  ss?: string | null; // score "2-1"
}

export interface BetsApiEnvelope<T> {
  success: number;
  pager?: { page: number; per_page: number; total: number };
  results: T[];
  error?: string;
}
