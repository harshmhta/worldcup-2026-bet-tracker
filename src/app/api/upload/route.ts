import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

export const dynamic = "force-dynamic";

// Accepts a multipart form with a single `file` (a bet-slip screenshot),
// stores it under /public/uploads, and returns its public path.
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return fail("Expected a 'file' field with an image.");
  }
  if (!file.type.startsWith("image/")) {
    return fail("Only image uploads are supported.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = (file.name.split(".").pop() || "png").toLowerCase();
  // Deterministic-ish name from size + original name (no Date.now in build-safe code).
  const safeBase = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 40);
  const name = `slip_${buffer.length}_${safeBase || "upload"}.${ext}`.replace(/\.+/g, ".");
  const rel = `/uploads/${name}`;
  await writeFile(join(process.cwd(), "public", "uploads", name), buffer);

  return ok({ path: rel });
}
