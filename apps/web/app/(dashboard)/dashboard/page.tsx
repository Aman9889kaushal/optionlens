"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import type { ChainSummary, Strategy } from "@/lib/types";
import { Alert, Card, Stat } from "@/components/ui";

export default function DashboardPage() {
  const [chains, setChains] = useState<ChainSummary[]>([]);
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get<ChainSummary[]>("option-chain"), api.get<Strategy[]>("strategies")])
      .then(([chainResponse, strategyResponse]) => {
        setChains(chainResponse.data);
        setStrategies(strategyResponse.data);
      })
      .catch((cause) => setError(errorMessage(cause)));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Overview</h1>
      {error ? <Alert kind="error">{error}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Uploaded chains" value={String(chains.length)} />
        <Stat label="Saved strategies" value={String(strategies.length)} />
        <Stat label="Engine" value="Pure TypeScript" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Start here">
          <p className="text-sm text-slate-400">
            Upload an option chain before building a strategy.
          </p>
          <Link className="mt-4 inline-block text-sky-400 hover:underline" href="/chains">
            Upload chain →
          </Link>
        </Card>
        <Card title="Build a strategy">
          <p className="text-sm text-slate-400">Use a preset or add up to four custom legs.</p>
          <Link className="mt-4 inline-block text-sky-400 hover:underline" href="/strategies">
            Open builder →
          </Link>
        </Card>
        <Card title="Analyse">
          <p className="text-sm text-slate-400">Inspect payoff, Greeks and breakevens.</p>
          <Link className="mt-4 inline-block text-sky-400 hover:underline" href="/results">
            Open analysis →
          </Link>
        </Card>
      </div>
      <Card title="Recent uploads">
        {chains.length === 0 ? (
          <p className="text-sm text-slate-400">No chains uploaded yet.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {chains.slice(0, 5).map((chain) => (
              <li key={chain.id} className="flex justify-between border-b border-slate-800 py-2">
                <span>
                  {chain.symbol} · {chain.expiry}
                </span>
                <span className="text-slate-500">{chain.fileName}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
