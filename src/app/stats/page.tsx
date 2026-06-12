"use client";

import { useEffect, useState, useCallback } from "react";
import { apiGet, apiSend } from "@/lib/fetcher";
import { StatCard, Money } from "@/components/ui";
import { MarketProfitChart, StakeByMarketChart } from "@/components/StatsCharts";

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
    lostCount: number;
    winRate: number;
    boostedProfit: number;
    nonBoostedProfit: number;
  };
  dailyBudget: number;
  byMarket: Record<string, { staked: number; profit: number; count: number }>;
  byType: Record<string, { won: number; total: number }>;
}

export default function StatsPage() {
  const [data, setData] = useState<StatsResponse | null>(null);
  const [budgetInput, setBudgetInput] = useState("");
  const [depositInput, setDepositInput] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const d = await apiGet<StatsResponse>("/api/stats");
    setData(d);
    setBudgetInput(String(d.dailyBudget));
  }, []);

  useEffect(() => {
    load().catch(console.error);
  }, [load]);

  async function saveBudget() {
    await apiSend("/api/settings", "PATCH", { daily_budget: Number(budgetInput) });
    setMsg("Daily budget updated.");
    await load();
  }
  async function deposit() {
    const amt = Number(depositInput);
    if (!amt) return;
    await apiSend("/api/settings", "PATCH", { deposit: amt });
    setMsg(`${amt > 0 ? "Deposited" : "Withdrew"} $${Math.abs(amt).toFixed(2)}.`);
    setDepositInput("");
    await load();
  }

  if (!data) return <div className="text-muted">Loading stats…</div>;

  const { stats } = data;
  const marketData = Object.entries(data.byMarket).map(([market, v]) => ({
    market,
    profit: Math.round(v.profit * 100) / 100,
    staked: Math.round(v.staked * 100) / 100,
  }));

  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl tracking-wide">Stats</h1>

      {msg && <div className="card border border-elevated p-2 text-sm text-pitch-bright">{msg}</div>}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Total staked" accent="gold">
          <Money amount={stats.totalStaked} />
        </StatCard>
        <StatCard label="Total returned">
          <Money amount={stats.totalReturned} />
        </StatCard>
        <StatCard label="Net P&L" accent={stats.netProfit >= 0 ? "pitch" : "loss"}>
          <Money amount={stats.netProfit} sign />
        </StatCard>
        <StatCard label="ROI">
          <span className="tnum">{(stats.roi * 100).toFixed(1)}%</span>
        </StatCard>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card border border-elevated p-5">
          <h2 className="mb-3 font-head text-lg font-semibold uppercase tracking-wide">
            Profit by market
          </h2>
          <MarketProfitChart data={marketData.map((d) => ({ market: d.market, profit: d.profit }))} />
        </div>
        <div className="card border border-elevated p-5">
          <h2 className="mb-3 font-head text-lg font-semibold uppercase tracking-wide">
            Stake by market
          </h2>
          <StakeByMarketChart data={marketData.map((d) => ({ market: d.market, staked: d.staked }))} />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card border border-elevated p-5">
          <h2 className="mb-2 font-head text-sm uppercase tracking-widest text-muted">
            Boosted vs regular
          </h2>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="text-sm">⚡ Boosted P&L</span>
              <Money amount={stats.boostedProfit} sign />
            </div>
            <div className="flex justify-between">
              <span className="text-sm">Regular P&L</span>
              <Money amount={stats.nonBoostedProfit} sign />
            </div>
          </div>
        </div>
        <div className="card border border-elevated p-5">
          <h2 className="mb-2 font-head text-sm uppercase tracking-widest text-muted">
            Record
          </h2>
          <div className="stat-value">
            {stats.wonCount}<span className="text-muted text-xl">W</span> –{" "}
            {stats.lostCount}<span className="text-muted text-xl">L</span>
          </div>
          <div className="text-sm text-muted">
            {(stats.winRate * 100).toFixed(0)}% win rate · {stats.betCount} bets total
          </div>
        </div>
        <div className="card border border-elevated p-5">
          <h2 className="mb-2 font-head text-sm uppercase tracking-widest text-muted">
            Single vs parlay
          </h2>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Singles</span>
              <span className="tnum">
                {data.byType.single.won}/{data.byType.single.total} won
              </span>
            </div>
            <div className="flex justify-between">
              <span>Parlays</span>
              <span className="tnum">
                {data.byType.parlay.won}/{data.byType.parlay.total} won
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="card border border-gold/30 p-5">
        <h2 className="mb-3 font-head text-lg font-semibold uppercase tracking-wide">
          Bankroll controls
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Daily budget (USD)</label>
            <div className="flex gap-2">
              <input
                className="input tnum"
                type="number"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
              />
              <button onClick={saveBudget} className="btn-primary">
                Save
              </button>
            </div>
            <p className="mt-1 text-xs text-muted">Bump this up as you win — it gates the rec engine&apos;s stakes.</p>
          </div>
          <div>
            <label className="label">Deposit / withdraw (USD)</label>
            <div className="flex gap-2">
              <input
                className="input tnum"
                type="number"
                value={depositInput}
                onChange={(e) => setDepositInput(e.target.value)}
                placeholder="e.g. 100 or -50"
              />
              <button onClick={deposit} className="btn-gold">
                Apply
              </button>
            </div>
            <p className="mt-1 text-xs text-muted">Adjusts your bankroll balance directly.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
