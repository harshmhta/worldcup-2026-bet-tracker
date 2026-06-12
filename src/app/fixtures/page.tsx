"use client";

import { useEffect, useState, useCallback } from "react";
import { apiGet, apiSend } from "@/lib/fetcher";
import { Flag } from "@/components/Flag";
import { OddsBadge } from "@/components/ui";
import { GROUPS } from "@/data/teams";
import type { Fixture, OddsQuote } from "@/lib/types";

type FixtureWithOdds = Fixture & { odds: OddsQuote[] };

export default function FixturesPage() {
  const [fixtures, setFixtures] = useState<FixtureWithOdds[]>([]);
  const [group, setGroup] = useState<string>("all");
  const [loadingOdds, setLoadingOdds] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFixtures(await apiGet<FixtureWithOdds[]>("/api/fixtures?withOdds=1"));
  }, []);

  useEffect(() => {
    load().catch(console.error);
  }, [load]);

  async function fetchOdds(eventId: string) {
    setLoadingOdds(eventId);
    try {
      await apiSend(`/api/sync?event=${encodeURIComponent(eventId)}`, "POST");
      await load();
    } finally {
      setLoadingOdds(null);
    }
  }

  const filtered =
    group === "all" ? fixtures : fixtures.filter((f) => f.group === group);

  // Group display: dated first (sorted), then undated.
  const sorted = [...filtered].sort((a, b) => {
    if (a.starts_at && b.starts_at) return a.starts_at.localeCompare(b.starts_at);
    if (a.starts_at) return -1;
    if (b.starts_at) return 1;
    return a.id.localeCompare(b.id);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl tracking-wide">Fixtures & Odds</h1>
        <p className="text-sm text-muted">
          The real group draw. Connect a BetsAPI token for live bet365 prices; otherwise
          illustrative model odds are shown.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setGroup("all")}
          className={`chip uppercase ${group === "all" ? "bg-pitch text-ink" : "bg-elevated text-muted"}`}
        >
          All
        </button>
        {GROUPS.map((g) => (
          <button
            key={g}
            onClick={() => setGroup(g)}
            className={`chip uppercase ${group === g ? "bg-pitch text-ink" : "bg-elevated text-muted"}`}
          >
            Grp {g}
          </button>
        ))}
      </div>

      <ul className="space-y-3">
        {sorted.map((f) => (
          <li key={f.id} className="card border border-elevated p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Flag iso2={f.home_iso2} name={f.home} size={28} />
                <span className="font-head text-lg font-semibold">{f.home}</span>
                <span className="text-xs text-muted">vs</span>
                <span className="font-head text-lg font-semibold">{f.away}</span>
                <Flag iso2={f.away_iso2} name={f.away} size={28} />
              </div>
              <div className="flex items-center gap-2 text-xs text-muted">
                {f.group && <span className="chip bg-elevated">Grp {f.group}</span>}
                {f.status === "ended" && f.home_score != null && (
                  <span className="chip bg-pitch/20 text-pitch-bright tnum">
                    FT {f.home_score}–{f.away_score}
                  </span>
                )}
                {f.starts_at ? (
                  <span>
                    {new Date(f.starts_at).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                ) : (
                  <span className="italic">date TBD</span>
                )}
              </div>
            </div>

            {f.venue && <div className="mt-1 text-xs text-muted">{f.venue}</div>}

            {f.odds.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {f.odds
                  .filter((o) => o.market === "Match Result")
                  .map((o) => (
                    <div
                      key={o.selection}
                      className="flex items-center gap-1.5 rounded-lg border border-elevated px-2 py-1 text-sm"
                    >
                      <span className="text-muted">{o.selection}</span>
                      <OddsBadge decimal={o.decimal_odds} />
                    </div>
                  ))}
                {f.odds.some((o) => o.market !== "Match Result") && (
                  <span className="self-center text-xs text-muted">
                    +{new Set(f.odds.filter((o) => o.market !== "Match Result").map((o) => o.market)).size} more markets
                  </span>
                )}
              </div>
            ) : (
              <button
                onClick={() => fetchOdds(f.id)}
                disabled={loadingOdds === f.id}
                className="btn-ghost mt-3"
              >
                {loadingOdds === f.id ? "Loading odds…" : "Load odds"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
