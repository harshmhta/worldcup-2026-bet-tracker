import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api";
import { getBet, settleBet, deleteBet } from "@/lib/db/bets";
import type { BetStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const SETTLE_STATUSES: BetStatus[] = ["won", "lost", "void", "cashed_out"];

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const bet = getBet(Number(id));
  return bet ? ok(bet) : fail("Bet not found", 404);
}

// Settle a bet: { status: "won" | "lost" | "void" | "cashed_out", returned?: number }
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let body: { status?: BetStatus; returned?: number };
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON body");
  }
  if (!body.status || !SETTLE_STATUSES.includes(body.status)) {
    return fail(`status must be one of: ${SETTLE_STATUSES.join(", ")}`);
  }
  const bet = settleBet(Number(id), body.status as Exclude<BetStatus, "pending">, {
    returned: body.returned,
  });
  return bet ? ok(bet) : fail("Bet not found", 404);
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  deleteBet(Number(id));
  return ok({ deleted: true });
}
