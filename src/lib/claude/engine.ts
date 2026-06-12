// The Claude Fable recommendation engine. Three operations:
//   - valuePicks: analyze live odds + bankroll → +EV picks with suggested stakes
//   - postMortem: review settled bet history → feedback on patterns/leaks
//   - parseBetSlip: vision — turn a bet-slip screenshot into a structured bet
//
// All three use structuredCall() to force Fable 5 into typed JSON via tool use.

import { structuredCall } from "./client";
import type { Bet, Fixture, OddsQuote, Recommendation } from "../types";
import { decimalToAmerican, expectedValue, impliedProbability } from "../odds";
import type Anthropic from "@anthropic-ai/sdk";

// ── Value picks ───────────────────────────────────────────────────────────
const VALUE_PICKS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["picks", "summary"],
  properties: {
    summary: { type: "string", description: "1-2 sentence read on today's slate." },
    picks: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "event_id",
          "match_label",
          "market",
          "selection",
          "decimal_odds",
          "model_probability",
          "suggested_stake",
          "confidence",
          "rationale",
        ],
        properties: {
          event_id: { type: "string" },
          match_label: { type: "string" },
          market: { type: "string" },
          selection: { type: "string" },
          decimal_odds: { type: "number" },
          model_probability: {
            type: "number",
            description: "Your estimated win probability (0-1) for this selection.",
          },
          suggested_stake: {
            type: "number",
            description: "Suggested stake in USD, never exceeding the remaining daily budget.",
          },
          confidence: { type: "string", enum: ["low", "medium", "high"] },
          rationale: { type: "string" },
        },
      },
    },
  },
};

interface RawPick {
  event_id: string;
  match_label: string;
  market: string;
  selection: string;
  decimal_odds: number;
  model_probability: number;
  suggested_stake: number;
  confidence: "low" | "medium" | "high";
  rationale: string;
}

export interface ValuePicksInput {
  bankroll: number;
  dailyBudget: number;
  budgetRemaining: number;
  fixtures: Array<Fixture & { odds: OddsQuote[] }>;
  recentBets: Bet[];
  screenshots?: Anthropic.ImageBlockParam[];
}

export async function valuePicks(
  input: ValuePicksInput
): Promise<{ summary: string; recommendations: Recommendation[] }> {
  const system = [
    "You are a disciplined football betting analyst for a personal bet tracker covering the 2026 North America men's football tournament.",
    "You are given live/market odds, the user's bankroll, their remaining daily budget, and recent bet history.",
    "Find genuine positive expected-value bets. For each, estimate a realistic win probability and explain the edge concisely.",
    "Hard rules: never suggest a single stake larger than the remaining daily budget; prefer 1-3 of the best spots over a long list; size stakes conservatively (think fractional Kelly, not all-in). Be honest when there is little or no edge — it is fine to return few or no picks.",
    "This is for personal, informational use. Do not moralize; just give sharp, grounded analysis.",
  ].join(" ");

  const fixtureLines = input.fixtures
    .map((f) => {
      const odds = f.odds
        .map((o) => `${o.market}/${o.selection} @ ${o.decimal_odds} (${decimalToAmerican(o.decimal_odds)})`)
        .join("; ");
      return `- [${f.id}] ${f.home} vs ${f.away}${f.group ? ` (Group ${f.group})` : ""}${
        f.starts_at ? ` @ ${f.starts_at}` : ""
      }\n    Markets: ${odds || "none available"}`;
    })
    .join("\n");

  const historyLines = input.recentBets
    .slice(0, 20)
    .map(
      (b) =>
        `- ${b.title}: $${b.stake} @ ${b.odds} → ${b.status}${
          b.boosted ? " (boosted)" : ""
        }`
    )
    .join("\n");

  const textBlock: Anthropic.TextBlockParam = {
    type: "text",
    text: [
      `Bankroll: $${input.bankroll.toFixed(2)}`,
      `Daily budget: $${input.dailyBudget.toFixed(2)} — remaining today: $${input.budgetRemaining.toFixed(2)}`,
      "",
      "Upcoming fixtures with market odds (decimal + American):",
      fixtureLines || "(no fixtures with odds available)",
      "",
      "Recent bets:",
      historyLines || "(none yet)",
      "",
      input.screenshots?.length
        ? "The attached screenshot(s) are extra context (e.g. a bet slip or odds boost offer) — use them."
        : "",
      "Return your best value picks via the tool. Keep total suggested stakes within the remaining daily budget.",
    ].join("\n"),
  };

  const content: Anthropic.ContentBlockParam[] = [textBlock, ...(input.screenshots ?? [])];

  const result = await structuredCall<{ summary: string; picks: RawPick[] }>({
    system,
    content,
    toolName: "submit_value_picks",
    toolDescription: "Submit your value bet recommendations for the user's review.",
    schema: VALUE_PICKS_SCHEMA,
    maxTokens: 4096,
  });

  const recommendations: Recommendation[] = (result.picks ?? []).map((p) => ({
    kind: "value_pick",
    event_id: p.event_id,
    match_label: p.match_label,
    market: p.market,
    selection: p.selection,
    odds: p.decimal_odds,
    model_probability: p.model_probability,
    edge: expectedValue(p.decimal_odds, p.model_probability),
    // Defensively clamp the stake to the remaining budget regardless of model output.
    suggested_stake: Math.min(p.suggested_stake, input.budgetRemaining),
    confidence: p.confidence,
    rationale: p.rationale,
  }));

  return { summary: result.summary, recommendations };
}

// ── Post-mortem ─────────────────────────────────────────────────────────
const POST_MORTEM_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["findings", "summary"],
  properties: {
    summary: { type: "string", description: "Overall read on the user's betting so far." },
    findings: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "detail", "severity"],
        properties: {
          title: { type: "string" },
          detail: { type: "string" },
          severity: { type: "string", enum: ["info", "watch", "leak"] },
        },
      },
    },
  },
};

export interface PostMortemResult {
  summary: string;
  findings: Array<{ title: string; detail: string; severity: "info" | "watch" | "leak" }>;
}

export async function postMortem(input: {
  bets: Bet[];
  bankroll: number;
  netProfit: number;
  roi: number;
  screenshots?: Anthropic.ImageBlockParam[];
}): Promise<PostMortemResult> {
  const system = [
    "You are a sharp, honest betting coach reviewing a personal bettor's settled history for the 2026 North America football tournament.",
    "Identify patterns, leaks, and what is working. Be specific and reference the data. Cover staking discipline, market selection, boosted-vs-regular performance, and chasing.",
    "Constructive and direct. This is personal, informational feedback — no moralizing.",
  ].join(" ");

  const betLines = input.bets
    .map((b) => {
      const profit = b.returned != null ? (b.returned - b.stake).toFixed(2) : "pending";
      const legs = b.legs
        .map((l) => `${l.market}/${l.selection}@${l.odds}`)
        .join(" + ");
      return `- ${b.title}: $${b.stake} @ ${b.odds}${
        b.boosted ? ` (boosted from ${b.original_odds ?? "?"})` : ""
      } → ${b.status}, P/L ${profit} | ${legs}`;
    })
    .join("\n");

  const textBlock: Anthropic.TextBlockParam = {
    type: "text",
    text: [
      `Bankroll: $${input.bankroll.toFixed(2)} | Net P/L: $${input.netProfit.toFixed(2)} | ROI: ${(input.roi * 100).toFixed(1)}%`,
      "",
      "Bet history:",
      betLines || "(no bets yet)",
      "",
      input.screenshots?.length ? "Attached screenshots are extra context." : "",
      "Return your post-mortem findings via the tool.",
    ].join("\n"),
  };

  const content: Anthropic.ContentBlockParam[] = [textBlock, ...(input.screenshots ?? [])];

  return structuredCall<PostMortemResult>({
    system,
    content,
    toolName: "submit_post_mortem",
    toolDescription: "Submit your review of the user's betting history.",
    schema: POST_MORTEM_SCHEMA,
    maxTokens: 4096,
  });
}

// ── Screenshot bet-slip parser (vision) ──────────────────────────────────
const SLIP_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "stake", "boosted", "legs"],
  properties: {
    title: { type: "string", description: "Short label for the bet." },
    stake: { type: "number", description: "Stake in USD." },
    boosted: { type: "boolean" },
    combined_odds: { type: "number", description: "Combined decimal odds if shown." },
    original_odds: { type: "number", description: "Pre-boost decimal odds if a boost is shown." },
    legs: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["match_label", "market", "selection", "decimal_odds"],
        properties: {
          match_label: { type: "string" },
          market: { type: "string" },
          selection: { type: "string" },
          decimal_odds: { type: "number" },
        },
      },
    },
  },
};

export interface ParsedSlip {
  title: string;
  stake: number;
  boosted: boolean;
  combined_odds?: number;
  original_odds?: number;
  legs: Array<{
    match_label: string;
    market: string;
    selection: string;
    decimal_odds: number;
  }>;
}

export async function parseBetSlip(
  image: Anthropic.ImageBlockParam
): Promise<ParsedSlip> {
  const system = [
    "You extract structured bet data from a sportsbook bet-slip screenshot (e.g. bet365).",
    "Read every leg: the match, the market, the selection, and its odds. Convert any American or fractional odds to DECIMAL odds.",
    "If the slip shows an odds boost, set boosted=true and capture both the boosted combined odds and the original pre-boost odds when visible.",
    "If a value is genuinely not visible, make your best inference from context but do not invent specific numbers that aren't supported.",
  ].join(" ");

  const content: Anthropic.ContentBlockParam[] = [
    image,
    {
      type: "text",
      text: "Extract this bet slip into the structured tool format. Odds must be decimal.",
    },
  ];

  return structuredCall<ParsedSlip>({
    system,
    content,
    toolName: "submit_parsed_slip",
    toolDescription: "Submit the structured bet parsed from the screenshot.",
    schema: SLIP_SCHEMA,
    maxTokens: 2048,
    effort: "medium",
  });
}

/** Implied probability helper re-exported for the API layer's convenience. */
export { impliedProbability };
