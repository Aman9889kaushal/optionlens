"use client";

import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Field, Input, Select } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatIst } from "@/lib/time";
import {
  DRAFT_KEY,
  type ChainDetail,
  type ChainRow,
  type ChainSummary,
  type Strategy,
  type StrategyDraft,
  type StrategyLeg,
} from "@/lib/types";

const PRESETS = [
  { id: "long-straddle", label: "Long straddle" },
  { id: "bull-call-spread", label: "Bull call spread" },
  { id: "iron-condor", label: "Iron condor" },
] as const;

const quoteFor = (rows: ChainRow[], strike: number, type: "CE" | "PE") =>
  rows.find((row) => row.strike === strike && row.type === type);

export default function StrategiesPage() {
  const router = useRouter();
  const [chains, setChains] = useState<ChainSummary[]>([]);
  const [chain, setChain] = useState<ChainDetail | null>(null);
  const [name, setName] = useState("");
  const [legs, setLegs] = useState<StrategyLeg[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Strategy[]>([]);

  const strikes = useMemo(
    () => [...new Set((chain?.rows ?? []).map((row) => row.strike))].sort((a, b) => a - b),
    [chain],
  );
  const atm = useMemo(
    () =>
      chain && strikes.length
        ? strikes.reduce((best, s) =>
            Math.abs(s - chain.spot) < Math.abs(best - chain.spot) ? s : best,
          )
        : 0,
    [chain, strikes],
  );

  const loadChain = async (id: string) => {
    if (!id) {
      setChain(null);
      return;
    }
    try {
      const response = await api.get<ChainDetail>(`option-chain/${id}`);
      setChain(response.data);
      setLegs([]);
      setError("");
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  useEffect(() => {
    Promise.all([api.get<ChainSummary[]>("option-chain"), api.get<Strategy[]>("strategies")])
      .then(async ([chainList, strategyList]) => {
        setChains(chainList.data);
        setSaved(strategyList.data);
        if (chainList.data[0]) await loadChain(chainList.data[0].id);
      })
      .catch((cause) => setError(errorMessage(cause)))
      .finally(() => setLoading(false));
  }, []);

  /** Changing strike or type re-reads the LTP from the chain; it is never typed by hand. */
  const updateLeg = (id: string, patch: Partial<StrategyLeg>) => {
    setLegs((current) =>
      current.map((leg) => {
        if (leg.id !== id) return leg;
        const next = { ...leg, ...patch };
        const quote = chain ? quoteFor(chain.rows, next.strike, next.type) : undefined;
        return { ...next, ltp: quote?.ltp ?? Number.NaN };
      }),
    );
  };

  const addLeg = () => {
    if (!chain || legs.length >= 4) return;
    const quote = quoteFor(chain.rows, atm, "CE");
    setLegs((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        strike: atm,
        type: "CE",
        action: "BUY",
        lots: 1,
        ltp: quote?.ltp ?? Number.NaN,
      },
    ]);
  };

  const applyPreset = async (preset: string) => {
    if (!chain) {
      setError("Upload or select a chain first.");
      return;
    }
    try {
      const response = await api.get<{ legs: StrategyLeg[] }>(
        `strategies/presets/${preset}?snapshotId=${chain.id}&lots=1`,
      );
      setLegs(response.data.legs.map((leg) => ({ ...leg, id: crypto.randomUUID() })));
      setName(PRESETS.find((p) => p.id === preset)?.label ?? "");
      setError("");
      setMessage("");
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  const missingQuote = legs.some((leg) => !Number.isFinite(leg.ltp));
  const canUse = chain !== null && legs.length >= 1 && legs.length <= 4 && !missingQuote;

  const draft = (): StrategyDraft | null =>
    chain
      ? {
          name: name || "Untitled strategy",
          symbol: chain.symbol,
          spot: chain.spot,
          lotSize: chain.lotSize,
          snapshotId: chain.id,
          snapshotTime: chain.snapshotTime,
          expiry: chain.expiry,
          legs,
        }
      : null;

  const analyse = () => {
    const current = draft();
    if (!current) return;
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(current));
    router.push("/results?draft=1");
  };

  const save = async () => {
    if (!chain) return;
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const response = await api.post<Strategy>("strategies", {
        name: name.trim() || "Untitled strategy",
        snapshotId: chain.id,
        legs: legs.map(({ strike, type, action, lots }) => ({ strike, type, action, lots })),
      });
      setMessage(`Saved "${response.data.name}".`);
      const list = await api.get<Strategy[]>("strategies");
      setSaved(list.data);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-400">Loading chains…</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Strategy builder</h1>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <Button
              key={preset.id}
              variant="secondary"
              disabled={!chain}
              onClick={() => applyPreset(preset.id)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </div>
      {error ? <Alert kind="error">{error}</Alert> : null}
      {message ? <Alert kind="success">{message}</Alert> : null}

      {chains.length === 0 ? (
        <Alert kind="info">
          No option chain yet.{" "}
          <Link className="underline" href="/chains">
            Upload one first
          </Link>
          .
        </Alert>
      ) : null}

      <Card title="Strategy details">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Name">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. December iron condor"
            />
          </Field>
          <Field label="Chain snapshot">
            <Select value={chain?.id ?? ""} onChange={(event) => loadChain(event.target.value)}>
              <option value="">Select a chain</option>
              {chains.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.symbol} {item.expiry} · {formatIst(item.snapshotTime)}
                </option>
              ))}
            </Select>
          </Field>
          {chain ? (
            <div className="rounded-lg border border-slate-800 p-3 text-sm text-slate-300">
              Spot <b>{chain.spot}</b> · lot size <b>{chain.lotSize}</b> · ATM <b>{atm}</b>
              <div className="text-xs text-slate-500">
                Expiry {chain.expiry} 15:30 IST · snapshot {formatIst(chain.snapshotTime)}
              </div>
            </div>
          ) : null}
        </div>
      </Card>

      <Card title={`Legs (${legs.length}/4)`}>
        {legs.length === 0 ? (
          <p className="text-sm text-slate-400">Pick a preset or add a leg.</p>
        ) : (
          <div className="space-y-4">
            {legs.map((leg, index) => {
              const quote = chain ? quoteFor(chain.rows, leg.strike, leg.type) : undefined;
              return (
                <div key={leg.id} className="grid items-end gap-3 md:grid-cols-6">
                  <Field label={`Leg ${index + 1} side`}>
                    <Select
                      value={leg.action}
                      onChange={(event) =>
                        updateLeg(leg.id, { action: event.target.value as "BUY" | "SELL" })
                      }
                    >
                      <option value="BUY">BUY</option>
                      <option value="SELL">SELL</option>
                    </Select>
                  </Field>
                  <Field label="Type">
                    <Select
                      value={leg.type}
                      onChange={(event) =>
                        updateLeg(leg.id, { type: event.target.value as "CE" | "PE" })
                      }
                    >
                      <option value="CE">CE (call)</option>
                      <option value="PE">PE (put)</option>
                    </Select>
                  </Field>
                  <Field label="Strike">
                    <Select
                      value={leg.strike}
                      onChange={(event) =>
                        updateLeg(leg.id, { strike: Number(event.target.value) })
                      }
                    >
                      {strikes.map((strike) => (
                        <option key={strike} value={strike}>
                          {strike}
                          {strike === atm ? " (ATM)" : ""}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Lots">
                    <Input
                      type="number"
                      min={1}
                      step={1}
                      value={leg.lots}
                      onChange={(event) =>
                        updateLeg(leg.id, {
                          lots: Math.max(1, Math.floor(Number(event.target.value) || 1)),
                        })
                      }
                    />
                  </Field>
                  <div className="text-sm">
                    <div className="text-slate-300">Premium (chain LTP)</div>
                    {quote ? (
                      <div className="py-2">
                        ₹{quote.ltp.toFixed(2)}{" "}
                        <span className="text-xs text-slate-500">
                          bid {quote.bid} / ask {quote.ask}
                        </span>
                      </div>
                    ) : (
                      <div className="py-2 text-amber-400">not in chain</div>
                    )}
                  </div>
                  <Button
                    variant="danger"
                    type="button"
                    aria-label={`Remove leg ${index + 1}`}
                    onClick={() =>
                      setLegs((current) => current.filter((item) => item.id !== leg.id))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            variant="secondary"
            type="button"
            onClick={addLeg}
            disabled={!chain || legs.length >= 4}
          >
            <Plus className="mr-2 h-4 w-4" /> Add leg
          </Button>
          <Button type="button" onClick={analyse} disabled={!canUse}>
            Analyse
          </Button>
          <Button variant="secondary" type="button" onClick={save} disabled={!canUse || saving}>
            {saving ? "Saving…" : "Save strategy"}
          </Button>
        </div>
        {missingQuote ? (
          <p className="mt-3 text-sm text-amber-400">
            A leg uses a strike/type the chain does not list.
          </p>
        ) : null}
      </Card>

      <Card title="Saved strategies">
        {saved.length === 0 ? (
          <p className="text-sm text-slate-400">No saved strategies yet.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {saved.map((strategy) => (
              <li key={strategy.id} className="flex justify-between border-b border-slate-800 py-2">
                <span>
                  {strategy.name} · {strategy.legs.length} legs · {strategy.expiry}
                </span>
                <Link
                  className="text-sky-400 hover:underline"
                  href={`/results?strategyId=${strategy.id}`}
                >
                  Analyse
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
