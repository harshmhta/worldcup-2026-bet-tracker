import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api";
import {
  getSetting,
  setSetting,
  getBalance,
  addDeposit,
} from "@/lib/db/bankroll";

export const dynamic = "force-dynamic";

export async function GET() {
  return ok({
    daily_budget: Number(getSetting("daily_budget") ?? "25"),
    odds_format: getSetting("odds_format") ?? "american",
    starting_bankroll: Number(getSetting("starting_bankroll") ?? "500"),
    balance: getBalance(),
  });
}

// PATCH { daily_budget?, odds_format?, deposit? }
export async function PATCH(req: NextRequest) {
  let body: { daily_budget?: number; odds_format?: string; deposit?: number };
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON body");
  }

  if (typeof body.daily_budget === "number" && body.daily_budget >= 0) {
    setSetting("daily_budget", String(body.daily_budget));
  }
  if (body.odds_format && ["american", "decimal", "fractional"].includes(body.odds_format)) {
    setSetting("odds_format", body.odds_format);
  }
  if (typeof body.deposit === "number" && body.deposit !== 0) {
    addDeposit(body.deposit, body.deposit > 0 ? "Deposit" : "Withdrawal");
  }

  return ok({
    daily_budget: Number(getSetting("daily_budget")),
    odds_format: getSetting("odds_format"),
    balance: getBalance(),
  });
}
