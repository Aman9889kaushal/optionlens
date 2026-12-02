"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { Alert, Button, Card, Field, Input, Select } from "@/components/ui";
import { IvSmileChart } from "@/components/iv-smile-chart";
import { api, errorMessage, rowErrors, type RowError } from "@/lib/api";
import { uploadSchema, type UploadInput } from "@/lib/schemas";
import { formatIst, istInputToIso } from "@/lib/time";
import type { ChainDetail, ChainSummary } from "@/lib/types";

type ValidationError = RowError;

export default function ChainsPage() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<string[]>([]);
  const [chains, setChains] = useState<ChainSummary[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [chainDetail, setChainDetail] = useState<ChainDetail | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors: formErrors },
  } = useForm<UploadInput>({
    resolver: zodResolver(uploadSchema) as unknown as Resolver<UploadInput>,
  });

  useEffect(() => {
    api
      .get<ChainSummary[]>("option-chain")
      .then((response) => {
        setChains(response.data);
        if (response.data[0]) setSelectedId(response.data[0].id);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setChainDetail(null);
      return;
    }
    api
      .get<ChainDetail>(`option-chain/${selectedId}`)
      .then((response) => setChainDetail(response.data))
      .catch(() => setChainDetail(null));
  }, [selectedId]);

  const onFile = (selected: File | null) => {
    setFile(selected);
    setErrors([]);
    setMessage("");
    if (!selected) {
      setPreview([]);
      return;
    }
    selected
      .text()
      .then((text) => setPreview(text.split(/\r?\n/).filter(Boolean).slice(0, 8)))
      .catch(() => setPreview([]));
  };

  const onSubmit = handleSubmit(async (values) => {
    if (!file) {
      setMessage("Choose a CSV file first.");
      return;
    }
    setBusy(true);
    setErrors([]);
    setMessage("");
    const body = new FormData();
    body.append("file", file);
    body.append("symbol", values.symbol);
    body.append("expiry", values.expiry);
    body.append("spot", String(values.spot));
    body.append("lotSize", String(values.lotSize));
    // The form time is IST; send it with an explicit +05:30 offset.
    body.append("snapshotTime", istInputToIso(values.snapshotTime));
    try {
      const response = await api.post<{ id: string; rowCount: number }>(
        "option-chain/upload",
        body,
      );
      setMessage(`Saved ${response.data.rowCount} rows as snapshot ${response.data.id}.`);
      setSelectedId(response.data.id);
      api
        .get<ChainSummary[]>("option-chain")
        .then((list) => setChains(list.data))
        .catch(() => undefined);
    } catch (cause) {
      setErrors(rowErrors(cause));
      setMessage(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Upload an option chain</h1>
        <p className="mt-2 text-sm text-slate-400">
          CSV columns: symbol, expiry, strike, type, ltp, bid, ask, oi. The sample file was
          generated with spot 24000, lot size 75, snapshot 01 Dec 2026 09:20 IST and expiry
          2026-12-29.
        </p>
        <a
          className="mt-2 inline-block text-sm text-sky-400 hover:underline"
          href="/sample-option-chain.csv"
          download
        >
          Download sample chain
        </a>
      </div>

      <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-2">
        <Card title="Chain details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Symbol" error={formErrors.symbol?.message}>
              <Input defaultValue="NIFTY" {...register("symbol")} />
            </Field>
            <Field label="Expiry (YYYY-MM-DD)" error={formErrors.expiry?.message}>
              <Input type="date" {...register("expiry")} />
            </Field>
            <Field label="Spot price" error={formErrors.spot?.message}>
              <Input type="number" step="0.05" {...register("spot")} />
            </Field>
            <Field label="Lot size" error={formErrors.lotSize?.message}>
              <Input type="number" defaultValue={75} {...register("lotSize")} />
            </Field>
            <Field label="Snapshot time (IST)" error={formErrors.snapshotTime?.message}>
              <Input type="datetime-local" {...register("snapshotTime")} />
            </Field>
          </div>
          <div className="mt-5">
            <label className="block text-sm text-slate-300">CSV file</label>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => onFile(event.target.files?.[0] ?? null)}
              className="mt-2 block w-full text-sm text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-sky-500 file:px-4 file:py-2 file:text-slate-950"
            />
          </div>
          <Button type="submit" disabled={busy} className="mt-6">
            <Upload className="mr-2 h-4 w-4" /> {busy ? "Uploading…" : "Upload chain"}
          </Button>
          {message ? (
            <div className="mt-4">
              <Alert kind={errors.length ? "error" : "success"}>{message}</Alert>
            </div>
          ) : null}
        </Card>

        <Card title="Preview and validation">
          {preview.length === 0 ? (
            <p className="text-sm text-slate-400">Select a CSV file to preview its first lines.</p>
          ) : (
            <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-300">
              {preview.join("\n")}
            </pre>
          )}
          {errors.length > 0 ? (
            <ul className="mt-4 space-y-2 text-sm text-red-300">
              {errors.map((error, index) => (
                <li key={index}>
                  Row {error.row}
                  {error.column ? ` · ${error.column}` : ""}: {error.reason}
                </li>
              ))}
            </ul>
          ) : null}
          {!errors.length && message.startsWith("Saved") ? (
            <p className="mt-4 flex items-center gap-2 text-sm text-emerald-400">
              <CheckCircle2 className="h-4 w-4" /> Snapshot persisted in MongoDB.
            </p>
          ) : null}
        </Card>
      </form>

      <Card title="IV smile across strikes (nice-to-have)">
        <p className="mb-4 text-sm text-slate-400">
          Implied volatility solved from each uploaded LTP. Unsolvable legs are shown as gaps.
        </p>
        {chains.length === 0 ? (
          <p className="text-sm text-slate-400">Upload a chain to see its IV smile.</p>
        ) : (
          <>
            <Select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
              {chains.map((chain) => (
                <option key={chain.id} value={chain.id}>
                  {chain.symbol} {chain.expiry} · spot {chain.spot} ·{" "}
                  {formatIst(chain.snapshotTime)} · {chain.fileName}
                </option>
              ))}
            </Select>
            <div className="mt-4">
              {chainDetail ? (
                <IvSmileChart chain={chainDetail} />
              ) : (
                <p className="text-sm text-slate-400">Loading chain…</p>
              )}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
