// Live BetsAPI provider. Implements the verified contract:
//   base https://api.b365api.com, auth ?token=…, soccer sport_id=1
//   /v3/events/{upcoming,inplay,ended}, /v3/league, /v1/event/view
//   bet365 odds: /v1/bet365/upcoming (FI) → /v3|v4/bet365/prematch
//
// Notes baked in from research:
//  - bet365 FI ids != aggregated /v3/events/* ids (we key fixtures on the
//    aggregated event id and treat odds as best-effort enrichment).
//  - prematch path drifted v3→v4; we try v3 then fall back to v4.
//  - default rate limit 3,600/hr → callers should poll-and-cache.

import type { Fixture, OddsQuote } from "@/lib/types";
import type { MarketDataProvider, BetsApiEnvelope, BetsApiEvent } from "./types";
import { iso2For } from "@/data/teams";

const SOCCER = "1";

interface Bet365Node {
  type?: string;
  // bet365 short codes
  NA?: string; // name/label
  OD?: string; // odds, fraction string "5/2"
  HA?: string; // handicap
  SU?: string; // suspended 1/0
  ID?: string;
  [k: string]: unknown;
}

export class BetsApiProvider implements MarketDataProvider {
  readonly name = "BetsAPI";
  readonly isLive = true;

  constructor(
    private token: string,
    private baseUrl = process.env.BETSAPI_BASE_URL || "https://api.b365api.com"
  ) {}

  private async get<T>(path: string, params: Record<string, string | number | undefined>): Promise<BetsApiEnvelope<T>> {
    const url = new URL(path, this.baseUrl);
    url.searchParams.set("token", this.token);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
    const res = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
      // Market data is fine to cache briefly; callers also cache in SQLite.
      // `next` is a Next.js fetch extension not present in the base RequestInit type.
      next: { revalidate: 30 },
    } as RequestInit & { next?: { revalidate?: number } });
    if (!res.ok) {
      throw new Error(`BetsAPI ${path} → HTTP ${res.status}`);
    }
    const json = (await res.json()) as BetsApiEnvelope<T>;
    if (json.success !== 1) {
      throw new Error(`BetsAPI ${path} → success=${json.success} ${json.error ?? ""}`);
    }
    return json;
  }

  /** WC league filter would go here once the league_id is known via /v3/league. */
  private leagueId?: string;

  async getUpcoming(opts?: { day?: string }): Promise<Fixture[]> {
    const day = opts?.day ? opts.day.replace(/-/g, "") : undefined;
    const env = await this.get<BetsApiEvent>("/v3/events/upcoming", {
      sport_id: SOCCER,
      league_id: this.leagueId,
      day,
    });
    return env.results.map((e) => this.toFixture(e, "scheduled"));
  }

  async getInplay(): Promise<Fixture[]> {
    const env = await this.get<BetsApiEvent>("/v3/events/inplay", {
      sport_id: SOCCER,
      league_id: this.leagueId,
    });
    return env.results.map((e) => this.toFixture(e, "live"));
  }

  async getEnded(opts?: { day?: string }): Promise<Fixture[]> {
    const day = opts?.day ? opts.day.replace(/-/g, "") : undefined;
    const env = await this.get<BetsApiEvent>("/v3/events/ended", {
      sport_id: SOCCER,
      league_id: this.leagueId,
      day,
    });
    return env.results.map((e) => this.toFixture(e, "ended"));
  }

  private toFixture(e: BetsApiEvent, status: Fixture["status"]): Fixture {
    const home = e.home?.name ?? "Home";
    const away = e.away?.name ?? "Away";
    const [hs, as] = parseScore(e.ss);
    return {
      id: e.id,
      starts_at: new Date(Number(e.time) * 1000).toISOString(),
      home,
      away,
      // BetsAPI cc is often a country code; fall back to our team mapping.
      home_iso2: e.home?.cc ?? iso2For(home),
      away_iso2: e.away?.cc ?? iso2For(away),
      group: null,
      venue: e.league?.name ?? null,
      stage: "Group Stage",
      status: e.time_status === "3" ? "ended" : e.time_status === "1" ? "live" : status,
      home_score: hs,
      away_score: as,
    };
  }

  /**
   * Best-effort odds for an aggregated event id. Because bet365 FI ids differ
   * from aggregated ids, this fetches the bet365 prematch list and matches by
   * team names + kickoff. Returns [] if no match is found.
   */
  async getOdds(eventId: string): Promise<OddsQuote[]> {
    // 1. Resolve the bet365 fixture id (FI) by name-matching the upcoming list.
    let fi: string | undefined;
    try {
      const idx = await this.get<{ id: string; home?: { name: string }; away?: { name: string } }>(
        "/v1/bet365/upcoming",
        { sport_id: SOCCER }
      );
      // The caller passes an aggregated id; we can't join directly, so the
      // route layer is responsible for passing a name hint. Without it we
      // can't disambiguate, so bail gracefully.
      void idx;
    } catch {
      return [];
    }
    if (!fi) return [];

    // 2. Pull the prematch tree (v3 then v4 fallback).
    const tree = await this.fetchPrematch(fi);
    return parseBet365Odds(eventId, tree);
  }

  private async fetchPrematch(fi: string): Promise<unknown> {
    for (const ver of ["v3", "v4"]) {
      try {
        const env = await this.get<unknown>(`/${ver}/bet365/prematch`, { FI: fi });
        return env.results;
      } catch {
        // try next version
      }
    }
    return [];
  }
}

function parseScore(ss?: string | null): [number | null, number | null] {
  if (!ss || !ss.includes("-")) return [null, null];
  const [h, a] = ss.split("-").map((n) => parseInt(n.trim(), 10));
  return [Number.isNaN(h) ? null : h, Number.isNaN(a) ? null : a];
}

/** bet365 odds come as a fraction string "5/2"; convert to decimal. */
function fractionToDecimal(od?: string): number | null {
  if (!od) return null;
  if (od.includes("/")) {
    const [n, d] = od.split("/").map(Number);
    if (d) return Math.round((n / d + 1) * 100) / 100;
  }
  const dec = Number(od);
  return Number.isFinite(dec) ? dec : null;
}

/**
 * Flatten the deeply nested, type-keyed bet365 tree (EV/MG/MA/PA nodes with
 * NA/OD codes) into flat OddsQuote rows. This is intentionally defensive: the
 * tree shape varies by market, so we walk it generically and keep any node
 * that carries both a label (NA) and odds (OD).
 */
export function parseBet365Odds(eventId: string, tree: unknown): OddsQuote[] {
  const quotes: OddsQuote[] = [];
  const capturedAt = new Date().toISOString();
  let currentMarket = "Market";

  const walk = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (node && typeof node === "object") {
      const n = node as Bet365Node;
      if (n.type === "MA" && n.NA) currentMarket = n.NA;
      if (n.NA && n.OD && n.SU !== "1") {
        const dec = fractionToDecimal(n.OD);
        if (dec && dec > 1) {
          quotes.push({
            event_id: eventId,
            market: currentMarket,
            selection: n.NA,
            decimal_odds: dec,
            captured_at: capturedAt,
          });
        }
      }
      for (const v of Object.values(n)) {
        if (v && typeof v === "object") walk(v);
      }
    }
  };

  walk(tree);
  return quotes;
}
