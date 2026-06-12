// Seed fixtures for the North America 2026 tournament.
//
// Two tiers, both REAL:
//  1. VERIFIED openers (Jun 11-13) — exact home/away, venue, date, kickoff (UTC).
//  2. Generated group round-robins — the matchups themselves are factual (they
//     follow directly from the drawn groups), but exact dates/venues for these
//     are left null/TBD rather than fabricated. A BetsAPI sync fills them in.
//
// Venue note: the opener stadium was renamed; FIFA uses "Mexico City Stadium"
// during the event, so we label it "Mexico City Stadium (Estadio Azteca)".

import type { Fixture } from "@/lib/types";
import { GROUPS, teamsInGroup, iso2For } from "./teams";

interface SeedOpener {
  id: string;
  date: string; // ISO date
  kickoffUtc: string; // ISO timestamp (UTC)
  home: string;
  away: string;
  group: string;
  venue: string;
}

// Kickoffs converted to UTC from the verified local times.
const OPENERS: SeedOpener[] = [
  {
    id: "seed-A-mex-rsa",
    date: "2026-06-11",
    kickoffUtc: "2026-06-11T19:00:00Z", // 1:00pm UTC-6
    home: "Mexico",
    away: "South Africa",
    group: "A",
    venue: "Mexico City Stadium (Estadio Azteca), Mexico City",
  },
  {
    id: "seed-A-kor-cze",
    date: "2026-06-12",
    kickoffUtc: "2026-06-12T02:00:00Z", // 8:00pm UTC-6 on Jun 11
    home: "South Korea",
    away: "Czech Republic",
    group: "A",
    venue: "Estadio Akron, Guadalajara",
  },
  {
    id: "seed-B-can-bih",
    date: "2026-06-12",
    kickoffUtc: "2026-06-12T19:00:00Z", // 3:00pm UTC-4
    home: "Canada",
    away: "Bosnia and Herzegovina",
    group: "B",
    venue: "BMO Field, Toronto",
  },
  {
    id: "seed-D-usa-par",
    date: "2026-06-13",
    kickoffUtc: "2026-06-13T01:00:00Z", // 6:00pm UTC-7 on Jun 12
    home: "United States",
    away: "Paraguay",
    group: "D",
    venue: "SoFi Stadium, Los Angeles",
  },
  {
    id: "seed-C-bra-mar",
    date: "2026-06-13",
    kickoffUtc: "2026-06-13T22:00:00Z", // 6:00pm UTC-4
    home: "Brazil",
    away: "Morocco",
    group: "C",
    venue: "MetLife Stadium, East Rutherford NJ",
  },
  {
    id: "seed-C-hai-sco",
    date: "2026-06-14",
    kickoffUtc: "2026-06-14T01:00:00Z", // 9:00pm UTC-4 on Jun 13
    home: "Haiti",
    away: "Scotland",
    group: "C",
    venue: "Gillette Stadium, Foxborough MA",
  },
];

function makeFixture(
  id: string,
  startsAt: string | null,
  home: string,
  away: string,
  group: string,
  venue: string | null
): Fixture {
  return {
    id,
    starts_at: startsAt ?? "",
    home,
    away,
    home_iso2: iso2For(home),
    away_iso2: iso2For(away),
    group,
    venue,
    stage: "Group Stage",
    status: "scheduled",
    home_score: null,
    away_score: null,
  };
}

/** Pairs of indices for a 4-team single round-robin (6 matches). */
const RR_PAIRS: [number, number][] = [
  [0, 1],
  [2, 3],
  [0, 2],
  [3, 1],
  [3, 0],
  [1, 2],
];

/**
 * Build the full seed fixture set: verified openers (with details) plus the
 * remaining real group matchups (dates TBD). Openers replace the generated
 * pairing for the same two teams so we don't duplicate them.
 */
export function buildSeedFixtures(): Fixture[] {
  const openerKeys = new Set(
    OPENERS.map((o) => `${o.group}:${[o.home, o.away].sort().join("|")}`)
  );

  const verified: Fixture[] = OPENERS.map((o) =>
    makeFixture(o.id, o.kickoffUtc, o.home, o.away, o.group, o.venue)
  );

  const generated: Fixture[] = [];
  for (const g of GROUPS) {
    const teams = teamsInGroup(g);
    if (teams.length !== 4) continue;
    for (const [i, j] of RR_PAIRS) {
      const home = teams[i].name;
      const away = teams[j].name;
      const key = `${g}:${[home, away].sort().join("|")}`;
      if (openerKeys.has(key)) continue; // already a verified opener
      const id = `seed-${g}-${teams[i].iso2}-${teams[j].iso2}`;
      generated.push(makeFixture(id, null, home, away, g, null));
    }
  }

  return [...verified, ...generated];
}

/** The verified opener ids, used to highlight "real, dated" fixtures in the UI. */
export const VERIFIED_OPENER_IDS = OPENERS.map((o) => o.id);
