"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  CartesianGrid,
} from "recharts";

const TIP = {
  background: "#121823",
  border: "1px solid #1E2733",
  borderRadius: 8,
  color: "#F5F7FA",
};

export function MarketProfitChart({
  data,
}: {
  data: { market: string; profit: number }[];
}) {
  if (data.length === 0)
    return <Empty note="Settle bets across markets to see profit by market." />;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="market" tick={{ fill: "#8A94A6", fontSize: 11 }} />
        <YAxis tick={{ fill: "#8A94A6", fontSize: 11 }} width={56} />
        <Tooltip contentStyle={TIP} formatter={(v: number) => [`$${v.toFixed(2)}`, "Profit"]} />
        <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.profit >= 0 ? "#43B649" : "#C8102E"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StakeByMarketChart({
  data,
}: {
  data: { market: string; staked: number }[];
}) {
  if (data.length === 0) return <Empty note="No stakes recorded yet." />;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="market" tick={{ fill: "#8A94A6", fontSize: 11 }} />
        <YAxis tick={{ fill: "#8A94A6", fontSize: 11 }} width={56} />
        <Tooltip contentStyle={TIP} formatter={(v: number) => [`$${v.toFixed(2)}`, "Staked"]} />
        <Bar dataKey="staked" radius={[4, 4, 0, 0]} fill="#F0B323" />
      </BarChart>
    </ResponsiveContainer>
  );
}

function Empty({ note }: { note: string }) {
  return <div className="flex h-52 items-center justify-center text-sm text-muted">{note}</div>;
}
