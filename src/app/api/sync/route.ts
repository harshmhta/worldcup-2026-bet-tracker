import { NextRequest } from "next/server";
import { guard } from "@/lib/api";
import { syncMarketData, syncOdds } from "@/lib/betsapi";

export const dynamic = "force-dynamic";

// POST /api/sync         → pull fixtures + results, auto-settle
// POST /api/sync?event=X → refresh odds for one fixture
export async function POST(req: NextRequest) {
  const event = req.nextUrl.searchParams.get("event");
  const day = req.nextUrl.searchParams.get("day") ?? undefined;
  return guard(async () => {
    if (event) {
      const count = await syncOdds(event);
      return { oddsQuotes: count };
    }
    return syncMarketData({ day });
  });
}
