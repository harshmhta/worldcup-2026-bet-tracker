// Auto-settlement: grade pending bet legs against finished fixtures, then
// settle the parent bet. A parlay wins only if every leg wins; it loses if any
// leg loses; void legs are treated as odds-1.0 (removed) per common book rules.

import { getDb } from "./index";
import { getBet, settleBet } from "./bets";
import { getFixture } from "./fixtures";
import type { BetLeg, Fixture } from "@/lib/types";

type LegOutcome = "won" | "lost" | "void" | "pending";

/** Grade a single leg against its linked finished fixture. */
export function gradeLeg(leg: BetLeg, fixture: Fixture): LegOutcome {
  if (fixture.status !== "ended") return "pending";
  const hs = fixture.home_score;
  const as = fixture.away_score;
  if (hs == null || as == null) return "pending";

  const market = leg.market.toLowerCase();
  const sel = leg.selection.trim().toLowerCase();
  const total = hs + as;

  // Match Result (1X2 / moneyline).
  if (market.includes("match result") || market.includes("moneyline") || market.includes("1x2") || market.includes("result")) {
    const homeWin = hs > as;
    const awayWin = as > hs;
    const draw = hs === as;
    if (sel === "draw" || sel === "x") return draw ? "won" : "lost";
    if (sel === fixture.home.toLowerCase()) return homeWin ? "won" : "lost";
    if (sel === fixture.away.toLowerCase()) return awayWin ? "won" : "lost";
    // Double chance / unrecognized selection — leave pending for manual review.
    return "pending";
  }

  // Over/Under total goals. Selection like "Over 2.5" / "Under 2.5".
  if (market.includes("over/under") || market.includes("total") || sel.startsWith("over") || sel.startsWith("under")) {
    const lineMatch = (leg.selection.match(/(\d+(\.\d+)?)/) || [])[1];
    const line = lineMatch ? parseFloat(lineMatch) : 2.5;
    if (sel.startsWith("over")) return total > line ? "won" : "lost";
    if (sel.startsWith("under")) return total < line ? "won" : "lost";
  }

  // Both Teams To Score.
  if (market.includes("both teams") || market.includes("btts")) {
    const yes = hs > 0 && as > 0;
    if (sel === "yes") return yes ? "won" : "lost";
    if (sel === "no") return !yes ? "won" : "lost";
  }

  // Unknown market → don't guess; leave for manual settlement.
  return "pending";
}

function combineLegs(outcomes: LegOutcome[]): "won" | "lost" | "void" | "pending" {
  if (outcomes.some((o) => o === "lost")) return "lost";
  if (outcomes.some((o) => o === "pending")) return "pending";
  if (outcomes.every((o) => o === "void")) return "void";
  // All remaining are won (void legs are effectively removed/won-at-1.0).
  return "won";
}

/**
 * Scan all pending bets; for each, grade its legs against linked fixtures and
 * settle the bet if a verdict can be reached. Returns the number settled.
 */
export function autoSettleFromResults(): number {
  const db = getDb();
  const pending = db
    .prepare("SELECT id FROM bets WHERE status = 'pending'")
    .all() as { id: number }[];

  let settled = 0;
  for (const { id } of pending) {
    const bet = getBet(id);
    if (!bet || bet.legs.length === 0) continue;

    const outcomes: LegOutcome[] = [];
    let allLinked = true;
    for (const leg of bet.legs) {
      if (!leg.event_id) {
        allLinked = false;
        break;
      }
      const fx = getFixture(leg.event_id);
      if (!fx) {
        allLinked = false;
        break;
      }
      outcomes.push(gradeLeg(leg, fx));
    }
    if (!allLinked) continue;

    const verdict = combineLegs(outcomes);
    if (verdict === "pending") continue;

    // Update per-leg statuses for display, then settle the parent.
    const updateLeg = db.prepare("UPDATE bet_legs SET status = ? WHERE id = ?");
    bet.legs.forEach((leg, i) => updateLeg.run(outcomes[i], leg.id));

    settleBet(id, verdict);
    settled++;
  }
  return settled;
}
