"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

export function PnlChart({ data }: { data: { date: string; balance: number }[] }) {
  const points = data.map((d) => ({
    label: d.date.slice(5, 10),
    balance: Math.round(d.balance * 100) / 100,
  }));

  if (points.length < 2) {
    return (
      <div className="flex h-56 items-center justify-center text-sm text-muted">
        Place and settle a few bets to see your bankroll curve.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={224}>
      <AreaChart data={points} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="pnl" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#43B649" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#43B649" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="label" tick={{ fill: "#8A94A6", fontSize: 11 }} />
        <YAxis tick={{ fill: "#8A94A6", fontSize: 11 }} width={56} />
        <Tooltip
          contentStyle={{
            background: "#121823",
            border: "1px solid #1E2733",
            borderRadius: 8,
            color: "#F5F7FA",
          }}
          formatter={(v: number) => [`$${v.toFixed(2)}`, "Balance"]}
        />
        <Area
          type="monotone"
          dataKey="balance"
          stroke="#43B649"
          strokeWidth={2}
          fill="url(#pnl)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
