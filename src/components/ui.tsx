// Small presentational primitives reused across pages.

import { decimalToAmerican, decimalToFractional, formatUsd } from "@/lib/odds";
import type { BetStatus } from "@/lib/types";

export function OddsBadge({
  decimal,
  format = "american",
}: {
  decimal: number;
  format?: string;
}) {
  const label =
    format === "decimal"
      ? decimal.toFixed(2)
      : format === "fractional"
        ? decimalToFractional(decimal)
        : decimalToAmerican(decimal);
  const positive = decimal >= 2;
  return (
    <span
      className={`chip tnum ${positive ? "bg-pitch/20 text-pitch-bright" : "bg-elevated text-ink"}`}
    >
      {label}
    </span>
  );
}

export function Money({ amount, sign = false }: { amount: number; sign?: boolean }) {
  const cls = amount > 0 ? "text-pitch-bright" : amount < 0 ? "text-loss" : "text-ink";
  return <span className={`tnum ${sign ? cls : ""}`}>{formatUsd(amount, { sign })}</span>;
}

const STATUS_STYLES: Record<BetStatus, string> = {
  pending: "bg-gold/15 text-gold",
  won: "bg-pitch/20 text-pitch-bright",
  lost: "bg-loss/15 text-loss",
  void: "bg-elevated text-muted",
  cashed_out: "bg-usa-navy/30 text-ink",
};

export function StatusChip({ status }: { status: BetStatus }) {
  return (
    <span className={`chip uppercase ${STATUS_STYLES[status]}`}>
      {status.replace("_", " ")}
    </span>
  );
}

export function StatCard({
  label,
  children,
  accent,
}: {
  label: string;
  children: React.ReactNode;
  accent?: "gold" | "pitch" | "loss";
}) {
  const ring =
    accent === "gold"
      ? "border-gold/30"
      : accent === "pitch"
        ? "border-pitch/30"
        : accent === "loss"
          ? "border-loss/30"
          : "border-elevated";
  return (
    <div className={`card border ${ring} p-4`}>
      <div className="stat-label">{label}</div>
      <div className="mt-1 stat-value">{children}</div>
    </div>
  );
}

export function ConfidenceDot({ confidence }: { confidence: "low" | "medium" | "high" }) {
  const color =
    confidence === "high" ? "bg-pitch-bright" : confidence === "medium" ? "bg-gold" : "bg-muted";
  return (
    <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted">
      <span className={`h-2 w-2 rounded-full ${color}`} /> {confidence}
    </span>
  );
}
