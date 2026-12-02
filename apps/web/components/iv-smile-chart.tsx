"use client";

import { solveImpliedVolatility, timeToExpiryYears } from "@optionlens/engine";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChainDetail } from "@/lib/types";

const RATE = Number(process.env.NEXT_PUBLIC_RISK_FREE_RATE ?? 0.065);

interface Point {
  strike: number;
  ce: number | null;
  pe: number | null;
}

/** Nice-to-have: strike-specific IV smile derived from the uploaded chain. */
export function IvSmileChart({ chain }: { chain: ChainDetail }) {
  let years: number;
  try {
    years = timeToExpiryYears(chain.snapshotTime, chain.expiry);
  } catch (error) {
    return <p className="text-sm text-amber-400">{(error as Error).message}</p>;
  }
  const byStrike = new Map<number, Point>();

  for (const row of chain.rows) {
    const point = byStrike.get(row.strike) ?? { strike: row.strike, ce: null, pe: null };
    const iv = solveImpliedVolatility(row.ltp, {
      spot: chain.spot,
      strike: row.strike,
      timeToExpiry: years,
      rate: RATE,
      type: row.type,
    });
    if (iv !== null) {
      if (row.type === "CE") point.ce = Number((iv * 100).toFixed(2));
      else point.pe = Number((iv * 100).toFixed(2));
    }
    byStrike.set(row.strike, point);
  }

  const data = [...byStrike.values()].sort((a, b) => a.strike - b.strike);
  if (data.length === 0) {
    return <p className="text-sm text-slate-400">No solvable IV values in this chain.</p>;
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
          <CartesianGrid stroke="#1e293b" />
          <XAxis dataKey="strike" stroke="#94a3b8" />
          <YAxis stroke="#94a3b8" unit="%" />
          <Tooltip />
          <Legend />
          <Line
            type="monotone"
            dataKey="ce"
            name="CE IV"
            stroke="#38bdf8"
            connectNulls
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="pe"
            name="PE IV"
            stroke="#f472b6"
            connectNulls
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
