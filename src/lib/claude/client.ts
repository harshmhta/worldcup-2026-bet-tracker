// Claude Fable 5 client wrapper. Centralizes model config + the Fable-specific
// request shape so the rec-engine and screenshot parser stay simple.
//
// Fable 5 specifics baked in here (per the Anthropic API guidance):
//  - Thinking is always on: we OMIT the `thinking` param entirely (an explicit
//    {type:"disabled"} returns 400). Depth is controlled via output_config.effort.
//  - No assistant prefill — we force structured output via tool use instead.
//  - Always check stop_reason === "refusal" before reading content.

import Anthropic from "@anthropic-ai/sdk";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-fable-5";

let cached: Anthropic | null = null;

export function hasClaudeKey(): boolean {
  return !!process.env.ANTHROPIC_API_KEY?.trim();
}

export function getClaude(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY?.trim()) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Add it to .env to use the recommendation engine."
    );
  }
  if (!cached) {
    cached = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return cached;
}

export class ClaudeRefusalError extends Error {
  constructor(public category: string | null) {
    super(
      `Claude declined this request${category ? ` (category: ${category})` : ""}.`
    );
    this.name = "ClaudeRefusalError";
  }
}

/**
 * Call Claude Fable 5 and force a single tool call whose input matches `schema`,
 * returning the parsed input. This is the no-prefill way to get structured JSON
 * out of Fable 5. `effort` defaults to "high" for analysis quality.
 */
export async function structuredCall<T>(opts: {
  system: string;
  content: Anthropic.ContentBlockParam[];
  toolName: string;
  toolDescription: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
  effort?: "low" | "medium" | "high" | "xhigh" | "max";
}): Promise<T> {
  const client = getClaude();

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: opts.maxTokens ?? 4096,
    // NOTE: no `thinking` field — Fable 5 rejects an explicit disabled and
    // thinks adaptively by default. Depth is set via effort below.
    output_config: { effort: opts.effort ?? "high" },
    system: opts.system,
    tools: [
      {
        name: opts.toolName,
        description: opts.toolDescription,
        input_schema: opts.schema as Anthropic.Tool.InputSchema,
      },
    ],
    tool_choice: { type: "tool", name: opts.toolName },
    messages: [{ role: "user", content: opts.content }],
  });

  if (response.stop_reason === "refusal") {
    throw new ClaudeRefusalError(response.stop_details?.category ?? null);
  }

  const toolUse = response.content.find((b) => b.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    throw new Error("Claude did not return the expected structured tool call.");
  }
  return toolUse.input as T;
}
