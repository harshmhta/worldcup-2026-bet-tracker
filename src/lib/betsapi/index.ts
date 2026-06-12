// Provider factory + sync orchestration.
//
// getProvider() returns the live BetsAPI client when a token is configured,
// otherwise the offline seed provider — so the app always works.

import type { MarketDataProvider } from "./types";
import { BetsApiProvider } from "./client";
import { OfflineProvider } from "./offline";
import { upsertFixtures, upsertOdds, listFixtures } from "@/lib/db/fixtures";
import { buildSeedFixtures } from "@/data/fixtures";
import { autoSettleFromResults } from "@/lib/db/settlement";

export function getProvider(): MarketDataProvider {
  const token = process.env.BETSAPI_TOKEN?.trim();
  if (token) return new BetsApiProvider(token);
  return new OfflineProvider();
}

/** Ensure the seed reference fixtures exist in the DB (idempotent). */
export function ensureSeedFixtures(): void {
  const existing = listFixtures({ limit: 1 });
  if (existing.length === 0) {
    upsertFixtures(buildSeedFixtures());
  }
}

export interface SyncResult {
  provider: string;
  isLive: boolean;
  upcoming: number;
  inplay: number;
  ended: number;
  settled: number;
  error?: string;
}

/**
 * Pull fixtures + results from the provider into the DB and auto-settle any
 * pending bets whose linked fixtures have finished.
 */
export async function syncMarketData(opts: { day?: string } = {}): Promise<SyncResult> {
  const provider = getProvider();
  ensureSeedFixtures();

  const result: SyncResult = {
    provider: provider.name,
    isLive: provider.isLive,
    upcoming: 0,
    inplay: 0,
    ended: 0,
    settled: 0,
  };

  try {
    const [upcoming, inplay, ended] = await Promise.all([
      provider.getUpcoming(opts).catch(() => []),
      provider.getInplay().catch(() => []),
      provider.getEnded(opts).catch(() => []),
    ]);

    const all = [...upcoming, ...inplay, ...ended];
    if (all.length) upsertFixtures(all);

    result.upcoming = upcoming.length;
    result.inplay = inplay.length;
    result.ended = ended.length;

    // Auto-settle pending bets from any newly-finished fixtures.
    result.settled = autoSettleFromResults();
  } catch (err) {
    result.error = err instanceof Error ? err.message : String(err);
  }

  return result;
}

/** Refresh + persist odds for a single fixture. */
export async function syncOdds(eventId: string): Promise<number> {
  const provider = getProvider();
  const quotes = await provider.getOdds(eventId).catch(() => []);
  if (quotes.length) upsertOdds(quotes);
  return quotes.length;
}

export { getProvider as default };
