"use client";

import { useEffect, useState, useCallback } from "react";
import { apiGet, apiSend } from "@/lib/fetcher";
import { OddsBadge, Money, StatusChip } from "@/components/ui";
import { AddBetForm } from "@/components/AddBetForm";
import type { Bet, BetStatus } from "@/lib/types";

const FILTERS: { label: string; value: BetStatus | "all" }[] = [
  { label: "All", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "Won", value: "won" },
  { label: "Lost", value: "lost" },
];

export default function BetsPage() {
  const [bets, setBets] = useState<Bet[]>([]);
  const [filter, setFilter] = useState<BetStatus | "all">("all");
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    const url = filter === "all" ? "/api/bets" : `/api/bets?status=${filter}`;
    setBets(await apiGet<Bet[]>(url));
  }, [filter]);

  useEffect(() => {
    load().catch(console.error);
  }, [load]);

  async function settle(id: number, status: BetStatus) {
    await apiSend(`/api/bets/${id}`, "PATCH", { status });
    await load();
  }
  async function remove(id: number) {
    if (!confirm("Delete this bet? Its ledger entries will be removed too.")) return;
    await apiSend(`/api/bets/${id}`, "DELETE");
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl tracking-wide">Bets</h1>
        <button onClick={() => setShowForm((s) => !s)} className="btn-primary">
          {showForm ? "Close" : "+ Add bet"}
        </button>
      </div>

      {showForm && (
        <AddBetForm
          onSaved={() => {
            setShowForm(false);
            load();
          }}
        />
      )}

      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`chip uppercase ${
              filter === f.value ? "bg-pitch text-ink" : "bg-elevated text-muted"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {bets.length === 0 ? (
        <div className="card border border-elevated p-8 text-center text-muted">
          No bets yet. Add one manually or upload a bet-slip screenshot.
        </div>
      ) : (
        <ul className="space-y-3">
          {bets.map((bet) => (
            <li key={bet.id} className="card border border-elevated p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-head text-lg font-semibold">{bet.title}</span>
                    {bet.boosted && (
                      <span className="chip bg-gold/20 text-gold">⚡ Boosted</span>
                    )}
                    <StatusChip status={bet.status} />
                  </div>
                  <div className="mt-1 text-xs text-muted">
                    {new Date(bet.placed_at).toLocaleString()} ·{" "}
                    {bet.legs.length > 1 ? `${bet.legs.length}-leg parlay` : "Single"}
                  </div>
                  <ul className="mt-2 space-y-1">
                    {bet.legs.map((leg) => (
                      <li key={leg.id} className="flex items-center gap-2 text-sm">
                        <OddsBadge decimal={leg.odds} />
                        <span className="text-muted">{leg.market}:</span>
                        <span>{leg.selection}</span>
                        <span className="text-muted">— {leg.match_label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="text-right">
                  <div className="text-xs text-muted">Stake</div>
                  <div className="stat-value text-2xl">
                    <Money amount={bet.stake} />
                  </div>
                  <div className="mt-1 flex items-center justify-end gap-1.5 text-sm">
                    <OddsBadge decimal={bet.odds} />
                    {bet.boosted && bet.original_odds && (
                      <span className="text-xs text-muted line-through">
                        <OddsBadge decimal={bet.original_odds} />
                      </span>
                    )}
                  </div>
                  {bet.status !== "pending" && bet.returned != null && (
                    <div className="mt-1 text-sm">
                      Returned <Money amount={bet.returned} /> ·{" "}
                      <Money amount={bet.returned - bet.stake} sign />
                    </div>
                  )}
                </div>
              </div>

              {bet.status === "pending" && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-elevated pt-3">
                  <button onClick={() => settle(bet.id, "won")} className="btn-primary">
                    Won
                  </button>
                  <button
                    onClick={() => settle(bet.id, "lost")}
                    className="btn bg-loss text-ink hover:brightness-110"
                  >
                    Lost
                  </button>
                  <button onClick={() => settle(bet.id, "void")} className="btn-ghost">
                    Void
                  </button>
                  <button
                    onClick={() => remove(bet.id)}
                    className="btn-ghost ml-auto text-muted"
                  >
                    Delete
                  </button>
                </div>
              )}
              {bet.status !== "pending" && (
                <div className="mt-3 flex gap-2 border-t border-elevated pt-3">
                  <button onClick={() => settle(bet.id, "pending" as BetStatus)} className="btn-ghost text-muted" disabled>
                    Settled
                  </button>
                  <button
                    onClick={() => remove(bet.id)}
                    className="btn-ghost ml-auto text-muted"
                  >
                    Delete
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
