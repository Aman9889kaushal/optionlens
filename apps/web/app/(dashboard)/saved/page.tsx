"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Button, Card } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import type { Strategy } from "@/lib/types";

export default function SavedPage() {
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = () => {
    api
      .get<Strategy[]>("strategies")
      .then((response) => setStrategies(response.data))
      .catch((cause) => setError(errorMessage(cause)));
  };

  useEffect(load, []);

  const remove = async (id: string) => {
    try {
      await api.delete(`strategies/${id}`);
      setMessage("Strategy deleted.");
      load();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Saved strategies</h1>
      {error ? <Alert kind="error">{error}</Alert> : null}
      {message ? <Alert kind="success">{message}</Alert> : null}
      <Card>
        {strategies.length === 0 ? (
          <p className="text-sm text-slate-400">
            No saved strategies. Build one in the strategy builder.
          </p>
        ) : (
          <ul className="divide-y divide-slate-800">
            {strategies.map((strategy) => (
              <li
                key={strategy.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div>
                  <div className="font-medium">{strategy.name}</div>
                  <div className="text-sm text-slate-400">
                    {strategy.symbol} · {strategy.legs.length} legs · expiry{" "}
                    {strategy.expiry.slice(0, 10)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Link
                    className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
                    href={`/results?strategyId=${strategy.id}`}
                  >
                    View analysis
                  </Link>
                  <Button variant="danger" onClick={() => remove(strategy.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
