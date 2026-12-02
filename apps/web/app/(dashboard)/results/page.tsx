"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { WireAmount } from "@optionlens/engine";
import { Alert, Button, Card, Stat } from "@/components/ui";
import { PayoffChart } from "@/components/payoff-chart";
import { api, errorMessage } from "@/lib/api";
import { formatIst } from "@/lib/time";
import { DRAFT_KEY, type AnalysisResult, type Strategy, type StrategyDraft } from "@/lib/types";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2 });

/** maxLoss is reported as a negative P&L; show it as a positive rupee amount. */
const money = (value: WireAmount): string =>
  value === "Unlimited" ? "Unlimited" : `₹${inr.format(Math.abs(value))}`;

const fixed = (value: number | undefined, dp: number) =>
  value === undefined ? "—" : value.toFixed(dp);

export default function ResultsPage() {
  const [strategy, setStrategy] = useState<StrategyDraft | null>(null);
  const [strategyId, setStrategyId] = useState<string | undefined>();
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [explanation, setExplanation] = useState("");
  const [provider, setProvider] = useState("");
  const [busy, setBusy] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [error, setError] = useState("");

  const analyse = useCallback(async (current: StrategyDraft, id?: string) => {
    setBusy(true);
    setError("");
    setExplanation("");
    try {
      const response = await api.post<{ result: AnalysisResult }>("analysis/evaluate", {
        strategyId: id,
        snapshotId: current.snapshotId || undefined,
        spot: current.spot,
        lotSize: current.lotSize,
        snapshotTime: current.snapshotTime,
        expiry: current.expiry,
        legs: current.legs.map(({ strike, type, action, lots, ltp }) => ({
          strike,
          type,
          action,
          lots,
          ltp,
        })),
      });
      setResult(response.data.result);
    } catch (cause) {
      setResult(null);
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("strategyId");
    if (id) {
      api
        .get<Strategy>(`strategies/${id}`)
        .then((response) => {
          const s = response.data;
          const loaded: StrategyDraft = {
            name: s.name,
            symbol: s.symbol,
            spot: s.spot,
            lotSize: s.lotSize,
            snapshotId: s.snapshotId ?? "",
            snapshotTime: s.snapshotTime,
            expiry: s.expiry,
            legs: s.legs,
          };
          setStrategy(loaded);
          setStrategyId(s.id);
          void analyse(loaded, s.id);
        })
        .catch((cause) => setError(errorMessage(cause)));
      return;
    }
    if (params.get("draft")) {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as StrategyDraft;
        setStrategy(draft);
        void analyse(draft);
      }
    }
  }, [analyse]);

  const explain = async () => {
    if (!result || !strategy) return;
    setExplaining(true);
    setError("");
    try {
      const response = await api.post<{ explanation: string; provider: string }>("ai/explain", {
        input: {
          symbol: strategy.symbol,
          spot: strategy.spot,
          lotSize: strategy.lotSize,
          expiry: strategy.expiry,
        },
        result,
      });
      setExplanation(response.data.explanation);
      setProvider(response.data.provider);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setExplaining(false);
    }
  };

  if (!strategy && !error) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Analysis results</h1>
        <Card>
          <p className="text-sm text-slate-400">
            Nothing to analyse yet. Build legs in the{" "}
            <Link className="text-sky-400 hover:underline" href="/strategies">
              strategy builder
            </Link>{" "}
            and press Analyse, or open a saved strategy.
          </p>
        </Card>
      </div>
    );
  }

  const flagged = result?.legs.filter((item) => item.flag) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{strategy?.name ?? "Analysis results"}</h1>
        {strategy ? (
          <Button variant="secondary" onClick={() => analyse(strategy, strategyId)} disabled={busy}>
            {busy ? "Calculating…" : "Recalculate"}
          </Button>
        ) : null}
      </div>
      {error ? <Alert kind="error">{error}</Alert> : null}

      {strategy ? (
        <Card>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-300">
            <span>
              {strategy.symbol} · spot <b>{strategy.spot}</b>
            </span>
            <span>lot size {strategy.lotSize}</span>
            <span>snapshot {formatIst(strategy.snapshotTime)}</span>
            <span>expiry {strategy.expiry} 15:30 IST</span>
            {result ? (
              <span>T = {(result.timeToExpiryYears * 365).toFixed(2)} calendar days</span>
            ) : null}
          </div>
        </Card>
      ) : null}

      {busy && !result ? <p className="text-sm text-slate-400">Calculating…</p> : null}

      {result ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Stat label="Max profit (at expiry)" value={money(result.payoff.maxProfit)} tone="up" />
            <Stat label="Max loss (at expiry)" value={money(result.payoff.maxLoss)} tone="down" />
            <Stat
              label="Breakevens"
              value={
                result.payoff.breakevens.map((value) => inr.format(value)).join("  ·  ") || "None"
              }
            />
          </div>

          {flagged.length > 0 ? (
            <Alert kind="error">
              {flagged.map((item) => (
                <div key={item.leg.id}>
                  {item.leg.action} {item.leg.strike} {item.leg.type}: {item.flag}. Its Greeks are
                  excluded from the net figures and from the &quot;today&quot; curve.
                </div>
              ))}
            </Alert>
          ) : null}

          <Card title="P&L at expiry vs theoretical P&L today (₹, whole position)">
            <PayoffChart
              expiryCurve={result.expiryCurve}
              todayCurve={result.todayCurve}
              spot={strategy?.spot}
              breakevens={result.payoff.breakevens}
            />
          </Card>

          <Card title="Legs, implied volatility and Greeks">
            <p className="mb-3 text-xs text-slate-500">
              Greeks are for the whole leg: per-unit value × lots × lot size, sign flipped for sold
              legs. Delta in units of the index (₹ per ₹1 move), theta in ₹ per calendar day, vega
              in ₹ per 1 IV point.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="py-2">Leg</th>
                    <th>Strike</th>
                    <th>Premium</th>
                    <th>Lots</th>
                    <th>Qty</th>
                    <th>IV</th>
                    <th>Delta</th>
                    <th>Gamma</th>
                    <th>Theta /day</th>
                    <th>Vega /pt</th>
                  </tr>
                </thead>
                <tbody>
                  {result.legs.map((item) => (
                    <tr key={item.leg.id} className="border-t border-slate-800">
                      <td
                        className={`py-2 ${item.leg.action === "SELL" ? "text-red-300" : "text-emerald-300"}`}
                      >
                        {item.leg.action} {item.leg.type}
                      </td>
                      <td>{item.leg.strike}</td>
                      <td>₹{item.leg.ltp.toFixed(2)}</td>
                      <td>{item.leg.lots}</td>
                      <td>{item.quantity}</td>
                      <td>
                        {item.iv === null ? (
                          <span className="text-amber-400" title={item.flag ?? undefined}>
                            n/a
                          </span>
                        ) : (
                          `${(item.iv * 100).toFixed(2)}%`
                        )}
                      </td>
                      <td>{fixed(item.greeks?.delta, 2)}</td>
                      <td>{fixed(item.greeks?.gamma, 4)}</td>
                      <td>{fixed(item.greeks?.theta, 2)}</td>
                      <td>{fixed(item.greeks?.vega, 2)}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-slate-700 font-semibold">
                    <td className="py-2" colSpan={6}>
                      Net
                    </td>
                    <td>{result.netGreeks.delta.toFixed(2)}</td>
                    <td>{result.netGreeks.gamma.toFixed(4)}</td>
                    <td>{result.netGreeks.theta.toFixed(2)}</td>
                    <td>{result.netGreeks.vega.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Explain this strategy">
            <Button variant="secondary" onClick={explain} disabled={explaining}>
              <Sparkles className="mr-2 h-4 w-4" />{" "}
              {explaining ? "Explaining…" : "Explain this strategy"}
            </Button>
            {explanation ? (
              <div className="mt-4 space-y-2">
                <p className="whitespace-pre-line text-sm text-slate-300">{explanation}</p>
                <p className="text-xs text-slate-500">
                  Generated by the {provider} provider from the numbers above. Educational only, not
                  investment advice.
                </p>
              </div>
            ) : null}
          </Card>
        </>
      ) : null}
    </div>
  );
}
