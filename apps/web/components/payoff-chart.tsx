"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PayoffPoint } from "@optionlens/engine";

interface PayoffChartProps {
  expiryCurve: PayoffPoint[];
  todayCurve: PayoffPoint[];
  spot?: number;
  breakevens?: number[];
}

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/**
 * Both curves come from the engine on the same spot grid (which includes every
 * strike and breakeven), so they are zipped by index. The x-axis is numeric
 * because the grid is not evenly spaced, and the lines are drawn "linear": a
 * smoothed spline would round off the payoff kinks at the strikes.
 */
export function PayoffChart({ expiryCurve, todayCurve, spot, breakevens = [] }: PayoffChartProps) {
  if (expiryCurve.length === 0) {
    return (
      <div className="flex h-72 items-center justify-center rounded-xl border border-dashed border-slate-700 text-sm text-slate-400">
        Evaluate a strategy to see the payoff and today curves.
      </div>
    );
  }

  const data = expiryCurve.map((point, index) => ({
    spot: point.spot,
    expiry: Number(point.pnl.toFixed(2)),
    today: todayCurve[index] ? Number(todayCurve[index]!.pnl.toFixed(2)) : null,
  }));

  return (
    <div className="h-96 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 24, bottom: 10, left: 24 }}>
          <CartesianGrid stroke="#1e293b" />
          <XAxis
            dataKey="spot"
            type="number"
            domain={["dataMin", "dataMax"]}
            stroke="#94a3b8"
            tickFormatter={(value: number) => inr.format(value)}
          />
          <YAxis stroke="#94a3b8" tickFormatter={(value: number) => `₹${inr.format(value)}`} />
          <Tooltip
            labelFormatter={(value) => `Spot ${inr.format(Number(value))}`}
            formatter={(value) => `₹${inr.format(Number(value))}`}
          />
          <Legend />
          <ReferenceLine y={0} stroke="#64748b" />
          {spot ? (
            <ReferenceLine x={spot} stroke="#f59e0b" strokeDasharray="4 4" label="spot" />
          ) : null}
          {breakevens.map((value) => (
            <ReferenceLine key={value} x={value} stroke="#475569" strokeDasharray="2 4" />
          ))}
          <Line
            type="linear"
            dataKey="expiry"
            name="At expiry"
            stroke="#38bdf8"
            dot={false}
            strokeWidth={2}
          />
          <Line
            type="linear"
            dataKey="today"
            name="Today (Black–Scholes)"
            stroke="#a78bfa"
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
