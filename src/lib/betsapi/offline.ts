// Offline market-data provider. Used when no BetsAPI token is configured so the
// whole app is usable out of the box. It serves the REAL verified reference
// fixtures and derives illustrative (clearly synthetic) odds from a simple
// strength model — never presented as live bet365 prices.

import type { Fixture, OddsQuote } from "@/lib/types";
import type { MarketDataProvider } from "./types";
import { buildSeedFixtures } from "@/data/fixtures";

// Rough attacking-strength tiers, only to make the demo odds sensible. Not a
// prediction system — purely so the seed UI isn't full of identical numbers.
const STRENGTH: Record<string, number> = {
  Argentina: 92, France: 92, Spain: 91, Brazil: 90, England: 89, Portugal: 88,
  Netherlands: 87, Germany: 86, Belgium: 84, Croatia: 82, Uruguay: 82,
  Colombia: 80, Morocco: 80, Switzerland: 78, Japan: 78, Senegal: 78,
  Mexico: 77, "United States": 76, Ecuador: 74, "South Korea": 74,
  Australia: 72, Sweden: 72, Austria: 72, Egypt: 72, "Ivory Coast": 71,
  Norway: 74, Iran: 71, Canada: 71, Paraguay: 70, Qatar: 68,
  Scotland: 70, Tunisia: 69, "Saudi Arabia": 67, Ghana: 69, Algeria: 72,
  Panama: 64, "South Africa": 66, "Cape Verde": 62, Curacao: 60, Haiti: 60,
  "Bosnia and Herzegovina": 70, "Czech Republic": 72, Turkey: 74,
  "DR Congo": 68, Uzbekistan: 66, Iraq: 63, Jordan: 62, "New Zealand": 60,
};

function strength(name: string): number {
  return STRENGTH[name] ?? 68;
}

function deviglDecimal(prob: number): number {
  // Add a small margin and clamp so demo odds look like a real book.
  const withMargin = prob * 0.94;
  const dec = 1 / Math.max(0.04, Math.min(0.94, withMargin));
  return Math.round(dec * 100) / 100;
}

/** 1X2 + O/U 2.5 + BTTS quotes derived from team strengths. */
function syntheticOdds(f: Fixture): OddsQuote[] {
  const capturedAt = "seed";
  const hs = strength(f.home) + 4; // small home nudge
  const as = strength(f.away);
  const total = hs + as;

  // Win/draw/lose split.
  const pHome = (hs / total) * 0.82;
  const pAway = (as / total) * 0.82;
  const pDraw = 1 - pHome - pAway;

  // Goals expectation from combined strength → over/under 2.5 + BTTS.
  const attack = total / 2; // ~60-95
  const pOver = Math.min(0.78, Math.max(0.32, (attack - 60) / 45));
  const pBtts = Math.min(0.75, Math.max(0.34, (Math.min(hs, as) - 58) / 40));

  const q = (market: string, selection: string, p: number): OddsQuote => ({
    event_id: f.id,
    market,
    selection,
    decimal_odds: deviglDecimal(p),
    captured_at: capturedAt,
  });

  return [
    q("Match Result", f.home, pHome),
    q("Match Result", "Draw", pDraw),
    q("Match Result", f.away, pAway),
    q("Over/Under 2.5", "Over 2.5", pOver),
    q("Over/Under 2.5", "Under 2.5", 1 - pOver),
    q("Both Teams to Score", "Yes", pBtts),
    q("Both Teams to Score", "No", 1 - pBtts),
  ];
}

export class OfflineProvider implements MarketDataProvider {
  readonly name = "Offline seed data";
  readonly isLive = false;

  private fixtures = buildSeedFixtures();

  async getUpcoming(opts?: { day?: string }): Promise<Fixture[]> {
    let list = this.fixtures.filter((f) => f.status === "scheduled");
    if (opts?.day) list = list.filter((f) => f.starts_at.startsWith(opts.day!));
    return list;
  }

  async getInplay(): Promise<Fixture[]> {
    return this.fixtures.filter((f) => f.status === "live");
  }

  async getEnded(opts?: { day?: string }): Promise<Fixture[]> {
    let list = this.fixtures.filter((f) => f.status === "ended");
    if (opts?.day) list = list.filter((f) => f.starts_at.startsWith(opts.day!));
    return list;
  }

  async getOdds(eventId: string): Promise<OddsQuote[]> {
    const f = this.fixtures.find((x) => x.id === eventId);
    return f ? syntheticOdds(f) : [];
  }
}
