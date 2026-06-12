import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api";
import { listBets, createBet, type NewBet } from "@/lib/db/bets";
import type { BetStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get("status") as BetStatus | null;
  const bets = listBets(status ? { status } : undefined);
  return ok(bets);
}

export async function POST(req: NextRequest) {
  let body: NewBet;
  try {
    body = (await req.json()) as NewBet;
  } catch {
    return fail("Invalid JSON body");
  }

  if (!body.title || typeof body.stake !== "number" || !Array.isArray(body.legs) || body.legs.length === 0) {
    return fail("A bet needs a title, a numeric stake, and at least one leg.");
  }
  for (const leg of body.legs) {
    if (!leg.match_label || !leg.market || !leg.selection || typeof leg.odds !== "number" || leg.odds <= 1) {
      return fail("Each leg needs match_label, market, selection, and decimal odds > 1.");
    }
  }

  const bet = createBet(body);
  return ok(bet, { status: 201 });
}
