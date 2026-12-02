"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, Button, Field, Input } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { credentialsSchema, type CredentialsInput } from "@/lib/schemas";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { login, register: signup } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CredentialsInput>({ resolver: zodResolver(credentialsSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setBusy(true);
    setError("");
    try {
      if (mode === "login") await login(values.email, values.password);
      else await signup(values.email, values.password);
      router.replace("/dashboard");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  });

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md space-y-5 rounded-xl border border-slate-800 bg-slate-900/70 p-8"
      >
        <div>
          <h1 className="text-2xl font-semibold">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {mode === "login"
              ? "Sign in to analyse strategies."
              : "Start with a free local account."}
          </p>
        </div>
        {error ? <Alert kind="error">{error}</Alert> : null}
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...register("email")} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <Input
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            {...register("password")}
          />
        </Field>
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Please wait…" : mode === "login" ? "Log in" : "Sign up"}
        </Button>
        <p className="text-center text-sm text-slate-400">
          {mode === "login" ? "Need an account?" : "Already registered?"}{" "}
          <Link
            className="text-sky-400 hover:underline"
            href={mode === "login" ? "/signup" : "/login"}
          >
            {mode === "login" ? "Sign up" : "Log in"}
          </Link>
        </p>
        {mode === "login" ? (
          <p className="rounded-lg border border-slate-800 p-3 text-center text-xs text-slate-400">
            Demo login: <b>{process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "demo@optionlens.dev"}</b> /{" "}
            <b>{process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "OptionLens@2026"}</b>
          </p>
        ) : null}
      </form>
    </main>
  );
}
