import Link from "next/link";
import { Activity, ChartNoAxesCombined, FileSpreadsheet, ShieldCheck } from "lucide-react";

const features = [
  {
    icon: FileSpreadsheet,
    title: "Upload a chain",
    body: "Bring your own option chain CSV with strike, premium, bid, ask and open interest.",
  },
  {
    icon: Activity,
    title: "Build and analyse",
    body: "Combine up to four legs and see exact breakevens, max profit, max loss and Greeks.",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Compare two views",
    body: "The expiry payoff and today's theoretical P&L curve, side by side on one chart.",
  },
  {
    icon: ShieldCheck,
    title: "Explain safely",
    body: "A beginner-friendly explanation built only from calculated numbers, with no advice.",
  },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen">
      <header className="flex w-full items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <ChartNoAxesCombined className="h-6 w-6 text-sky-400" />
          OptionLens
        </div>
        <nav className="flex gap-3 text-sm">
          <Link
            className="rounded-lg border border-slate-700 px-4 py-2 hover:bg-slate-800"
            href="/login"
          >
            Log in
          </Link>
          <Link
            className="rounded-lg bg-sky-500 px-4 py-2 font-medium text-slate-950 hover:bg-sky-400"
            href="/signup"
          >
            Sign up
          </Link>
        </nav>
      </header>

      <section className="w-full px-6 py-16">
        <p className="text-sm uppercase tracking-[0.2em] text-sky-400">
          Options strategy analytics
        </p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight md:text-5xl">
          Know the payoff, risk and Greeks before you place the trade.
        </h1>
        <p className="mt-6 max-w-2xl text-slate-400">
          OptionLens turns an uploaded option chain into a precise, explainable strategy analysis:
          implied volatility for every leg, net Greeks, exact breakevens and two P&amp;L curves.
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link
            className="rounded-lg bg-sky-500 px-6 py-3 font-medium text-slate-950 hover:bg-sky-400"
            href="/signup"
          >
            Create an account
          </Link>
          <Link
            className="rounded-lg border border-slate-700 px-6 py-3 hover:bg-slate-800"
            href="/login"
          >
            I already have one
          </Link>
        </div>
      </section>

      <section className="grid w-full gap-4 px-6 pb-16 md:grid-cols-2 lg:grid-cols-4">
        {features.map(({ icon: Icon, title, body }) => (
          <article key={title} className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <Icon className="mb-3 h-5 w-5 text-sky-400" />
            <h2 className="font-medium">{title}</h2>
            <p className="mt-2 text-sm text-slate-400">{body}</p>
          </article>
        ))}
      </section>

      <section className="w-full px-6 pb-20">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="text-lg font-semibold">How it works</h2>
          <ol className="mt-4 grid gap-4 text-sm text-slate-400 md:grid-cols-3">
            <li>
              <span className="text-sky-400">1.</span> Upload a chain with spot, lot size and
              snapshot time.
            </li>
            <li>
              <span className="text-sky-400">2.</span> Pick a preset or add your own 1â€“4 legs.
            </li>
            <li>
              <span className="text-sky-400">3.</span> Read the chart, Greeks and plain-English
              explanation.
            </li>
          </ol>
        </div>
      </section>
    </main>
  );
}
