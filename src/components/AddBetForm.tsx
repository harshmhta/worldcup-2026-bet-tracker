"use client";

import { useState } from "react";
import { apiSend } from "@/lib/fetcher";
import { americanToDecimal, parlayOdds } from "@/lib/odds";
import type { ParsedSlip } from "@/lib/claude/engine";

interface LegDraft {
  match_label: string;
  market: string;
  selection: string;
  oddsInput: string; // American as typed
}

const EMPTY_LEG: LegDraft = {
  match_label: "",
  market: "Match Result",
  selection: "",
  oddsInput: "",
};

export function AddBetForm({ onSaved }: { onSaved: () => void }) {
  const [title, setTitle] = useState("");
  const [stake, setStake] = useState("");
  const [boosted, setBoosted] = useState(false);
  const [originalOddsInput, setOriginalOddsInput] = useState("");
  const [legs, setLegs] = useState<LegDraft[]>([{ ...EMPTY_LEG }]);
  const [notes, setNotes] = useState("");
  const [screenshotPath, setScreenshotPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setLeg(i: number, patch: Partial<LegDraft>) {
    setLegs((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  async function handleUpload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const up = await fetch("/api/upload", { method: "POST", body: form });
      const upJson = await up.json();
      if (!upJson.ok) throw new Error(upJson.error);
      setScreenshotPath(upJson.data.path);

      // Ask Claude to parse it.
      const parsed = await apiSend<{ parsed: ParsedSlip; screenshot_path: string }>(
        "/api/parse-slip",
        "POST",
        { path: upJson.data.path }
      );
      applyParsed(parsed.parsed);
    } catch (e) {
      setError(
        e instanceof Error
          ? `${e.message} (you can still enter the bet manually below)`
          : String(e)
      );
    } finally {
      setBusy(false);
    }
  }

  function applyParsed(p: ParsedSlip) {
    setTitle(p.title || "Parsed bet");
    setStake(String(p.stake ?? ""));
    setBoosted(!!p.boosted);
    if (p.original_odds) setOriginalOddsInput(decToAmericanInput(p.original_odds));
    setLegs(
      (p.legs ?? []).map((l) => ({
        match_label: l.match_label,
        market: l.market,
        selection: l.selection,
        oddsInput: decToAmericanInput(l.decimal_odds),
      }))
    );
  }

  async function submit() {
    setError(null);
    const parsedLegs = legs.map((l) => ({
      match_label: l.match_label.trim(),
      market: l.market.trim(),
      selection: l.selection.trim(),
      odds: americanToDecimal(l.oddsInput),
    }));
    if (!title.trim() || !stake || parsedLegs.some((l) => !l.match_label || !l.selection || !Number.isFinite(l.odds) || l.odds <= 1)) {
      setError("Fill in title, stake, and every leg (match, selection, valid odds).");
      return;
    }
    setBusy(true);
    try {
      await apiSend("/api/bets", "POST", {
        title: title.trim(),
        stake: Number(stake),
        boosted,
        original_odds: boosted && originalOddsInput ? americanToDecimal(originalOddsInput) : null,
        screenshot_path: screenshotPath,
        notes: notes.trim() || null,
        legs: parsedLegs,
      });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const combinedDecimal = parlayOdds(
    legs.map((l) => americanToDecimal(l.oddsInput)).filter((n) => Number.isFinite(n) && n > 1)
  );

  return (
    <div className="card border border-pitch/30 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-head text-lg font-semibold uppercase tracking-wide">Add a bet</h2>
        <label className="btn-gold cursor-pointer">
          {busy ? "Working…" : "📷 Upload slip screenshot"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUpload(f);
            }}
          />
        </label>
      </div>

      {error && <div className="mb-3 rounded-lg bg-loss/15 p-2 text-sm text-loss">{error}</div>}
      {screenshotPath && (
        <p className="mb-3 text-xs text-pitch-bright">Screenshot attached & parsed. Review the fields below.</p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Title</label>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Day 1 Boost: Mexico ML"
          />
        </div>
        <div>
          <label className="label">Stake (USD)</label>
          <input
            className="input tnum"
            type="number"
            step="0.01"
            value={stake}
            onChange={(e) => setStake(e.target.value)}
            placeholder="25"
          />
        </div>
      </div>

      <div className="mt-3 space-y-3">
        {legs.map((leg, i) => (
          <div key={i} className="rounded-lg border border-elevated p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                Leg {i + 1}
              </span>
              {legs.length > 1 && (
                <button
                  onClick={() => setLegs((p) => p.filter((_, idx) => idx !== i))}
                  className="text-xs text-loss"
                >
                  remove
                </button>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              <input
                className="input sm:col-span-2"
                value={leg.match_label}
                onChange={(e) => setLeg(i, { match_label: e.target.value })}
                placeholder="Mexico vs South Africa"
              />
              <input
                className="input"
                value={leg.market}
                onChange={(e) => setLeg(i, { market: e.target.value })}
                placeholder="Match Result"
              />
              <input
                className="input"
                value={leg.selection}
                onChange={(e) => setLeg(i, { selection: e.target.value })}
                placeholder="Mexico"
              />
            </div>
            <div className="mt-2">
              <label className="label">Odds (American, e.g. +150 or -200)</label>
              <input
                className="input tnum max-w-[160px]"
                value={leg.oddsInput}
                onChange={(e) => setLeg(i, { oddsInput: e.target.value })}
                placeholder="+150"
              />
            </div>
          </div>
        ))}
        <button
          onClick={() => setLegs((p) => [...p, { ...EMPTY_LEG }])}
          className="btn-ghost"
        >
          + Add leg (parlay)
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={boosted}
            onChange={(e) => setBoosted(e.target.checked)}
          />
          Boosted odds
        </label>
        {boosted && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted">Original (pre-boost) odds:</span>
            <input
              className="input tnum max-w-[120px]"
              value={originalOddsInput}
              onChange={(e) => setOriginalOddsInput(e.target.value)}
              placeholder="+120"
            />
          </div>
        )}
        {Number.isFinite(combinedDecimal) && combinedDecimal > 1 && (
          <span className="ml-auto text-sm text-muted">
            Combined decimal odds:{" "}
            <span className="tnum text-ink">{combinedDecimal.toFixed(2)}</span>
          </span>
        )}
      </div>

      <div className="mt-3">
        <label className="label">Notes (optional)</label>
        <input
          className="input"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Why you liked it…"
        />
      </div>

      <div className="mt-4 flex justify-end">
        <button onClick={submit} disabled={busy} className="btn-primary">
          {busy ? "Saving…" : "Save bet"}
        </button>
      </div>
    </div>
  );
}

function decToAmericanInput(decimal: number): string {
  if (!Number.isFinite(decimal) || decimal <= 1) return "";
  return decimal >= 2
    ? `+${Math.round((decimal - 1) * 100)}`
    : `${Math.round(-100 / (decimal - 1))}`;
}
