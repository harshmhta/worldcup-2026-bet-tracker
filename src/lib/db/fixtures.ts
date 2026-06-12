// Fixture + odds persistence. Fixtures come from two sources that share this
// table: seeded reference data (the real WC2026 schedule) and live BetsAPI
// syncs. Upserts are keyed on the fixture id so a BetsAPI sync can enrich a
// seeded row (e.g. attach scores) without creating duplicates.

import { getDb } from "./index";
import type { Fixture, OddsQuote } from "../types";

interface FixtureRow extends Omit<Fixture, "group"> {
  group: string | null;
}

export function upsertFixture(f: Fixture): void {
  getDb()
    .prepare(
      `INSERT INTO fixtures (id, starts_at, home, away, home_iso2, away_iso2,
                             "group", venue, stage, status, home_score, away_score, updated_at)
       VALUES (@id, @starts_at, @home, @away, @home_iso2, @away_iso2,
               @group, @venue, @stage, @status, @home_score, @away_score, @updated_at)
       ON CONFLICT(id) DO UPDATE SET
         starts_at  = excluded.starts_at,
         home       = excluded.home,
         away       = excluded.away,
         home_iso2  = COALESCE(excluded.home_iso2, fixtures.home_iso2),
         away_iso2  = COALESCE(excluded.away_iso2, fixtures.away_iso2),
         "group"    = COALESCE(excluded."group", fixtures."group"),
         venue      = COALESCE(excluded.venue, fixtures.venue),
         stage      = excluded.stage,
         status     = excluded.status,
         home_score = COALESCE(excluded.home_score, fixtures.home_score),
         away_score = COALESCE(excluded.away_score, fixtures.away_score),
         updated_at = excluded.updated_at`
    )
    .run({
      ...f,
      group: f.group ?? null,
      updated_at: new Date().toISOString(),
    });
}

export function upsertFixtures(fixtures: Fixture[]): void {
  const db = getDb();
  const tx = db.transaction((rows: Fixture[]) => {
    for (const f of rows) upsertFixture(f);
  });
  tx(fixtures);
}

function rowToFixture(r: FixtureRow): Fixture {
  return { ...r, group: r.group };
}

export function getFixture(id: string): Fixture | null {
  const r = getDb()
    .prepare('SELECT * FROM fixtures WHERE id = ?')
    .get(id) as FixtureRow | undefined;
  return r ? rowToFixture(r) : null;
}

export function listFixtures(opts: { from?: string; to?: string; limit?: number } = {}): Fixture[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: Record<string, unknown> = {};
  if (opts.from) {
    clauses.push("starts_at >= @from");
    params.from = opts.from;
  }
  if (opts.to) {
    clauses.push("starts_at <= @to");
    params.to = opts.to;
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const limit = opts.limit ?? 500;
  const rows = db
    .prepare(`SELECT * FROM fixtures ${where} ORDER BY starts_at ASC LIMIT ${limit}`)
    .all(params) as FixtureRow[];
  return rows.map(rowToFixture);
}

/** Fixtures on a given local calendar day (YYYY-MM-DD). */
export function fixturesOnDate(day: string): Fixture[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM fixtures WHERE substr(starts_at, 1, 10) = ? ORDER BY starts_at ASC"
    )
    .all(day) as FixtureRow[];
  return rows.map(rowToFixture);
}

// ── Odds ────────────────────────────────────────────────────────────────
export function upsertOdds(quotes: OddsQuote[]): void {
  const db = getDb();
  const stmt = db.prepare(
    `INSERT INTO odds_quotes (event_id, market, selection, decimal_odds, captured_at)
     VALUES (@event_id, @market, @selection, @decimal_odds, @captured_at)
     ON CONFLICT(event_id, market, selection) DO UPDATE SET
       decimal_odds = excluded.decimal_odds,
       captured_at  = excluded.captured_at`
  );
  const tx = db.transaction((rows: OddsQuote[]) => {
    for (const q of rows) stmt.run(q);
  });
  tx(quotes);
}

export function oddsForEvent(eventId: string): OddsQuote[] {
  return getDb()
    .prepare(
      "SELECT * FROM odds_quotes WHERE event_id = ? ORDER BY market, decimal_odds"
    )
    .all(eventId) as OddsQuote[];
}
