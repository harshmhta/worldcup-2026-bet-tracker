// Turn uploaded files / stored screenshot paths into Anthropic image blocks.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type Anthropic from "@anthropic-ai/sdk";

const MEDIA_BY_EXT: Record<string, "image/png" | "image/jpeg" | "image/webp" | "image/gif"> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

export function mediaTypeFor(filename: string): Anthropic.Base64ImageSource["media_type"] {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "png";
  return MEDIA_BY_EXT[ext] ?? "image/png";
}

/** Build an image block from a raw buffer + filename (for fresh uploads). */
export function imageBlockFromBuffer(
  buffer: Buffer,
  filename: string
): Anthropic.ImageBlockParam {
  return {
    type: "image",
    source: {
      type: "base64",
      media_type: mediaTypeFor(filename),
      data: buffer.toString("base64"),
    },
  };
}

/** Build an image block from a stored upload path (relative to /public). */
export async function imageBlockFromPath(
  publicPath: string
): Promise<Anthropic.ImageBlockParam> {
  const abs = join(process.cwd(), "public", publicPath.replace(/^\//, ""));
  const buffer = await readFile(abs);
  return imageBlockFromBuffer(buffer, publicPath);
}
