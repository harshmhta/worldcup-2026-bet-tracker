"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { apiGet, apiSend } from "@/lib/fetcher";
import { StatCard, Money } from "@/components/ui";
import { PnlChart } from "@/components/PnlChart";
import { Flag } from "@/components/Flag";
import type { Fixture } from "@/lib/types";

interface StatsResponse {
  stats: {
    balance: number;
    totalStaked: number;
    totalReturned: number;
    netProfit: number;
    roi: number;
    betCount: number;
    settledCount: number;
    wonCount: number;
    winRate: number;
  };
  timeline: { date: string; balance: number }[];
  dailyBudget: number;
  stakedToday: number;
  budgetRemaining: number;
}

export default function Dashboard() {
  const [data, setData] = useState<StatsResponse | null>(null);
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [stats, fx] = await Promise.all([
      apiGet<StatsResponse>("/api/stats"),
      apiGet<Fixture[]>("/api/fixtures"),
    ]);
    setData(stats);
    // Soonest-first upcoming fixtures with a known kickoff.
    setFixtures(
      fx
        .filter((f) => f.starts_at)
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
        .slice(0, 6)
    );
  }, []);

  useEffect(() => {
    load().catch((e) => setSyncMsg(String(e)));
  }, [load]);

  async function sync() {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await apiSend<{ provider: string; settled: number; upcoming: number }>(
        "/api/sync",
        "POST"
      );
      setSyncMsg(
        `Synced via ${res.provider}: ${res.upcoming} fixtures, ${res.settled} bets auto-settled.`
      );
      await load();
    } catch (e) {
      setSyncMsg(String(e));
    } finally {
      setSyncing(false);
    }
  }

  if (!data) {
    return <div className="text-muted">Loading your bankroll…</div>;
  }

  const { stats, budgetRemaining, dailyBudget, stakedToday } = data;
  const budgetPct = dailyBudget > 0 ? Math.min(100, (stakedToday / dailyBudget) * 100) : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl tracking-wide">Dashboard</h1>
          <p className="text-sm text-muted">
            Your tournament bankroll, at a glance.
          </p>
        </div>
        <button onClick={sync} disabled={syncing} className="btn-gold">
          {syncing ? "Syncing…" : "Sync results & odds"}
        </button>
      </div>

      {syncMsg && (
        <div className="card border border-elevated p-3 text-sm text-muted">{syncMsg}</div>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Bankroll" accent="gold">
          <Money amount={stats.balance} />
        </StatCard>
        <StatCard label="Net P&L" accent={stats.netProfit >= 0 ? "pitch" : "loss"}>
          <Money amount={stats.netProfit} sign />
        </StatCard>
        <StatCard label="ROI">
          <span className="tnum">{(stats.roi * 100).toFixed(1)}%</span>
        </StatCard>
        <StatCard label="Win rate">
          <span className="tnum">
            {(stats.winRate * 100).toFixed(0)}%
          </span>
          <span className="ml-1 text-sm text-muted">
            ({stats.wonCount}/{stats.settledCount})
          </span>
        </StatCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card border border-elevated p-5 lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-head text-lg font-semibold uppercase tracking-wide">
              Bankroll over time
            </h2>
            <span className="text-xs text-muted">
              Staked ${stats.totalStaked.toFixed(0)} · Returned ${stats.totalReturned.toFixed(0)}
            </span>
          </div>
          <PnlChart data={data.timeline} />
        </div>

        <div className="card border border-gold/30 p-5">
          <h2 className="font-head text-lg font-semibold uppercase tracking-wide">
            Today&apos;s budget
          </h2>
          <div className="mt-3 stat-value">
            <Money amount={budgetRemaining} />
            <span className="ml-1 text-sm text-muted">left of ${dailyBudget.toFixed(0)}</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full rounded-full bg-gold transition-all"
              style={{ width: `${budgetPct}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted">
            ${stakedToday.toFixed(2)} staked today. Adjust your daily budget on the{" "}
            <Link href="/stats" className="text-pitch-bright underline">
              Stats
            </Link>{" "}
            page as you win.
          </p>
        </div>
      </div>

      <div className="card border border-elevated p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-head text-lg font-semibold uppercase tracking-wide">
            Upcoming fixtures
          </h2>
          <Link href="/fixtures" className="text-sm text-pitch-bright hover:underline">
            All fixtures →
          </Link>
        </div>
        {fixtures.length === 0 ? (
          <p className="text-sm text-muted">No dated fixtures yet — try a sync.</p>
        ) : (
          <ul className="divide-y divide-elevated">
            {fixtures.map((f) => (
              <li key={f.id} className="flex items-center gap-3 py-2.5">
                <div className="flex flex-1 items-center gap-2">
                  <Flag iso2={f.home_iso2} name={f.home} />
                  <span className="font-head font-semibold">{f.home}</span>
                  <span className="text-xs text-muted">vs</span>
                  <span className="font-head font-semibold">{f.away}</span>
                  <Flag iso2={f.away_iso2} name={f.away} />
                </div>
                {f.group && (
                  <span className="chip bg-elevated text-muted">Grp {f.group}</span>
                )}
                <span className="hidden text-xs text-muted sm:block">
                  {new Date(f.starts_at).toLocaleString([], {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
