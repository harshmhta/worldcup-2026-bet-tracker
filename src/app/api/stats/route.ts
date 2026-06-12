import { ok } from "@/lib/api";
import {
  getStats,
  balanceTimeline,
  getDailyBudget,
  stakedOn,
  listLedger,
} from "@/lib/db/bankroll";
import { listBets } from "@/lib/db/bets";

export const dynamic = "force-dynamic";

export async function GET() {
  const stats = getStats();
  const timeline = balanceTimeline();
  const dailyBudget = getDailyBudget();
  const todayIso = new Date().toISOString();
  const stakedToday = stakedOn(todayIso);

  // Per-market breakdown for the stats page.
  const bets = listBets();
  const byMarket: Record<string, { staked: number; profit: number; count: number }> = {};
  const byType: Record<string, { won: number; total: number }> = {
    single: { won: 0, total: 0 },
    parlay: { won: 0, total: 0 },
  };

  for (const b of bets) {
    const market = b.legs.length > 1 ? "Parlay" : b.legs[0]?.market ?? "Other";
    byMarket[market] ??= { staked: 0, profit: 0, count: 0 };
    byMarket[market].staked += b.stake;
    byMarket[market].count += 1;
    if (b.status !== "pending" && b.returned != null) {
      byMarket[market].profit += b.returned - b.stake;
    }
    const key = b.legs.length > 1 ? "parlay" : "single";
    if (b.status !== "pending") {
      byType[key].total += 1;
      if (b.status === "won") byType[key].won += 1;
    }
  }

  return ok({
    stats,
    timeline,
    dailyBudget,
    stakedToday,
    budgetRemaining: Math.max(0, dailyBudget - stakedToday),
    byMarket,
    byType,
    ledger: listLedger(50),
  });
}
