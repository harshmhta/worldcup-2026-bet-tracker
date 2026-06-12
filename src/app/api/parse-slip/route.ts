import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api";
import { hasClaudeKey, ClaudeRefusalError } from "@/lib/claude/client";
import { parseBetSlip } from "@/lib/claude/engine";
import { imageBlockFromPath } from "@/lib/claude/images";

export const dynamic = "force-dynamic";

// POST { path: "/uploads/slip_x.png" } → parsed bet structure (not yet saved).
export async function POST(req: NextRequest) {
  if (!hasClaudeKey()) {
    return fail("ANTHROPIC_API_KEY is not set — add it to .env to parse screenshots.", 503);
  }
  let body: { path?: string };
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON body");
  }
  if (!body.path) return fail("Provide the uploaded screenshot 'path'.");

  try {
    const image = await imageBlockFromPath(body.path);
    const parsed = await parseBetSlip(image);
    return ok({ parsed, screenshot_path: body.path });
  } catch (err) {
    if (err instanceof ClaudeRefusalError) return fail(err.message, 422);
    return fail(err instanceof Error ? err.message : String(err), 500);
  }
}
