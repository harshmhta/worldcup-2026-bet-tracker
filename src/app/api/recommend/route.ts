import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api";
import { hasClaudeKey, ClaudeRefusalError } from "@/lib/claude/client";
import { valuePicks, postMortem } from "@/lib/claude/engine";
import { imageBlockFromPath } from "@/lib/claude/images";
import { ensureSeedFixtures, syncOdds } from "@/lib/betsapi";
import { listFixtures, oddsForEvent } from "@/lib/db/fixtures";
import { listBets } from "@/lib/db/bets";
import { getBalance, getDailyBudget, stakedOn } from "@/lib/db/bankroll";
import { getDb } from "@/lib/db";
import type Anthropic from "@anthropic-ai/sdk";

export const dynamic = "force-dynamic";
export const maxDuration = 120; // Fable 5 turns can run long.

function saveRecommendation(kind: "value_pick" | "post_mortem", payload: unknown) {
  getDb()
    .prepare(
      "INSERT INTO recommendations (created_at, kind, payload_json) VALUES (?, ?, ?)"
    )
    .run(new Date().toISOString(), kind, JSON.stringify(payload));
}

async function loadScreenshots(paths?: string[]): Promise<Anthropic.ImageBlockParam[]> {
  if (!paths?.length) return [];
  return Promise.all(paths.map((p) => imageBlockFromPath(p)));
}

// POST { mode: "value" | "post_mortem", screenshots?: string[], day?: string }
export async function POST(req: NextRequest) {
  if (!hasClaudeKey()) {
    return fail("ANTHROPIC_API_KEY is not set — add it to .env to use the rec engine.", 503);
  }

  let body: { mode?: string; screenshots?: string[]; day?: string };
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON body");
  }

  const mode = body.mode ?? "value";

  try {
    const screenshots = await loadScreenshots(body.screenshots);

    if (mode === "post_mortem") {
      const bets = listBets();
      const settled = bets.filter((b) => b.status !== "pending");
      const { netProfit, roi } = quickStats(bets);
      const result = await postMortem({
        bets: settled.length ? settled : bets,
        bankroll: getBalance(),
        netProfit,
        roi,
        screenshots,
      });
      saveRecommendation("post_mortem", result);
      return ok({ mode, ...result });
    }

    // Value picks: gather upcoming fixtures with odds. Refresh odds for the
    // next few fixtures so Claude has prices to reason about.
    ensureSeedFixtures();
    const all = listFixtures();
    const upcoming = all.filter((f) => f.status !== "ended").slice(0, 12);

    // Ensure each candidate fixture has odds cached (offline provider derives them).
    await Promise.all(
      upcoming.map((f) => (oddsForEvent(f.id).length ? null : syncOdds(f.id)))
    );

    const fixtures = upcoming.map((f) => ({ ...f, odds: oddsForEvent(f.id) }));

    const dailyBudget = getDailyBudget();
    const stakedToday = stakedOn(new Date().toISOString());

    const result = await valuePicks({
      bankroll: getBalance(),
      dailyBudget,
      budgetRemaining: Math.max(0, dailyBudget - stakedToday),
      fixtures,
      recentBets: listBets().slice(0, 20),
      screenshots,
    });
    saveRecommendation("value_pick", result.recommendations);
    return ok({ mode, ...result });
  } catch (err) {
    if (err instanceof ClaudeRefusalError) return fail(err.message, 422);
    return fail(err instanceof Error ? err.message : String(err), 500);
  }
}

function quickStats(bets: ReturnType<typeof listBets>) {
  let staked = 0;
  let returned = 0;
  for (const b of bets) {
    if (b.status === "pending") continue;
    staked += b.stake;
    returned += b.returned ?? 0;
  }
  const netProfit = returned - staked;
  return { netProfit, roi: staked > 0 ? netProfit / staked : 0 };
}
