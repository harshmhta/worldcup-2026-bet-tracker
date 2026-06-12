"use client";

import { useState } from "react";
import { apiSend } from "@/lib/fetcher";
import { OddsBadge, Money, ConfidenceDot } from "@/components/ui";
import type { Recommendation } from "@/lib/types";

interface ValueResponse {
  mode: "value";
  summary: string;
  recommendations: Recommendation[];
}
interface PostMortemResponse {
  mode: "post_mortem";
  summary: string;
  findings: { title: string; detail: string; severity: "info" | "watch" | "leak" }[];
}

export default function RecommendationsPage() {
  const [mode, setMode] = useState<"value" | "post_mortem">("value");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [value, setValue] = useState<ValueResponse | null>(null);
  const [pm, setPm] = useState<PostMortemResponse | null>(null);
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  async function uploadContext(file: File) {
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const up = await fetch("/api/upload", { method: "POST", body: form });
      const json = await up.json();
      if (!json.ok) throw new Error(json.error);
      setScreenshots((s) => [...s, json.data.path]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setUploading(false);
    }
  }

  async function run(which: "value" | "post_mortem") {
    setBusy(true);
    setError(null);
    setMode(which);
    try {
      const res = await apiSend<ValueResponse | PostMortemResponse>("/api/recommend", "POST", {
        mode: which,
        screenshots,
      });
      if (res.mode === "value") {
        setValue(res as ValueResponse);
      } else {
        setPm(res as PostMortemResponse);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl tracking-wide">
          Picks <span className="text-gold">by Claude Fable</span>
        </h1>
        <p className="text-sm text-muted">
          Value bets and a post-mortem on your history, analyzed from your bankroll, the
          day&apos;s odds, and any screenshots you add for context.
        </p>
      </div>

      <div className="card border border-elevated p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => run("value")} disabled={busy} className="btn-primary">
            {busy && mode === "value" ? "Analyzing…" : "🎯 Get value picks"}
          </button>
          <button onClick={() => run("post_mortem")} disabled={busy} className="btn-gold">
            {busy && mode === "post_mortem" ? "Reviewing…" : "🔍 Post-mortem my bets"}
          </button>

          <label className="btn-ghost ml-auto cursor-pointer">
            {uploading ? "Uploading…" : "+ Add screenshot context"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadContext(f);
              }}
            />
          </label>
        </div>
        {screenshots.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {screenshots.map((s) => (
              <span key={s} className="chip bg-elevated text-muted">
                📎 {s.split("/").pop()}
              </span>
            ))}
            <button onClick={() => setScreenshots([])} className="text-xs text-loss">
              clear
            </button>
          </div>
        )}
      </div>

      {error && <div className="rounded-lg bg-loss/15 p-3 text-sm text-loss">{error}</div>}

      {mode === "value" && value && (
        <div className="space-y-4">
          <div className="card border border-pitch/30 p-4">
            <h2 className="font-head text-sm uppercase tracking-widest text-muted">
              Slate read
            </h2>
            <p className="mt-1">{value.summary}</p>
          </div>
          {value.recommendations.length === 0 ? (
            <div className="card border border-elevated p-6 text-center text-muted">
              No standout value spots right now — sometimes the disciplined play is to pass.
            </div>
          ) : (
            value.recommendations.map((r, i) => (
              <div key={i} className="card border border-elevated p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-head text-lg font-semibold">{r.selection}</span>
                      <span className="text-sm text-muted">— {r.market}</span>
                      {r.odds && <OddsBadge decimal={r.odds} />}
                    </div>
                    <div className="text-xs text-muted">{r.match_label}</div>
                  </div>
                  <div className="text-right text-sm">
                    {r.suggested_stake != null && (
                      <div>
                        Stake <Money amount={r.suggested_stake} />
                      </div>
                    )}
                    {r.edge != null && (
                      <div className="text-xs text-muted">
                        Edge {(r.edge * 100).toFixed(1)}% / $1
                      </div>
                    )}
                    <div className="mt-1 flex justify-end">
                      <ConfidenceDot confidence={r.confidence} />
                    </div>
                  </div>
                </div>
                {r.model_probability != null && (
                  <div className="mt-2 text-xs text-muted">
                    Model win prob: {(r.model_probability * 100).toFixed(0)}%
                  </div>
                )}
                <p className="mt-2 text-sm">{r.rationale}</p>
              </div>
            ))
          )}
          <p className="text-xs text-muted">
            Suggestions only — Claude can be wrong, and all stakes are capped to your remaining
            daily budget. You decide.
          </p>
        </div>
      )}

      {mode === "post_mortem" && pm && (
        <div className="space-y-4">
          <div className="card border border-gold/30 p-4">
            <h2 className="font-head text-sm uppercase tracking-widest text-muted">Summary</h2>
            <p className="mt-1">{pm.summary}</p>
          </div>
          {pm.findings.map((f, i) => (
            <div
              key={i}
              className={`card border p-4 ${
                f.severity === "leak"
                  ? "border-loss/40"
                  : f.severity === "watch"
                    ? "border-gold/30"
                    : "border-elevated"
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`chip uppercase ${
                    f.severity === "leak"
                      ? "bg-loss/20 text-loss"
                      : f.severity === "watch"
                        ? "bg-gold/20 text-gold"
                        : "bg-elevated text-muted"
                  }`}
                >
                  {f.severity}
                </span>
                <span className="font-head font-semibold">{f.title}</span>
              </div>
              <p className="mt-2 text-sm">{f.detail}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
