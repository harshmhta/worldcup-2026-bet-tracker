import { NextRequest } from "next/server";
import { ok } from "@/lib/api";
import { ensureSeedFixtures } from "@/lib/betsapi";
import { listFixtures, fixturesOnDate, oddsForEvent } from "@/lib/db/fixtures";

export const dynamic = "force-dynamic";

// GET /api/fixtures            → all fixtures
// GET /api/fixtures?day=YYYY-MM-DD → fixtures that day
// GET /api/fixtures?withOdds=1 → include odds quotes per fixture
export async function GET(req: NextRequest) {
  ensureSeedFixtures();
  const day = req.nextUrl.searchParams.get("day");
  const withOdds = req.nextUrl.searchParams.get("withOdds") === "1";

  const fixtures = day ? fixturesOnDate(day) : listFixtures();

  if (!withOdds) return ok(fixtures);

  const enriched = fixtures.map((f) => ({ ...f, odds: oddsForEvent(f.id) }));
  return ok(enriched);
}
