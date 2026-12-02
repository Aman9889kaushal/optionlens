"use client";

import {
  ChartNoAxesCombined,
  FileSpreadsheet,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Save,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth";

const navigation = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/chains", label: "Upload chain", icon: FileSpreadsheet },
  { href: "/strategies", label: "Strategy builder", icon: ListChecks },
  { href: "/results", label: "Analysis", icon: ChartNoAxesCombined },
  { href: "/saved", label: "Saved strategies", icon: Save },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const { user, ready, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  return (
    <div className="min-h-screen lg:flex">
      <aside className="border-b border-slate-800 bg-slate-950/70 p-4 lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="mb-6 flex items-center gap-2">
          <ChartNoAxesCombined className="h-6 w-6 text-sky-400" aria-hidden />
          <span className="text-lg font-semibold">OptionLens</span>
        </div>
        <nav className="flex flex-wrap gap-2 lg:flex-col lg:gap-1" aria-label="Main navigation">
          {navigation.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        {user ? (
          <button
            type="button"
            onClick={() => {
              logout();
              router.replace("/login");
            }}
            className="mt-8 flex items-center gap-2 text-sm text-slate-400 hover:text-white"
          >
            <LogOut className="h-4 w-4" /> Log out
          </button>
        ) : null}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-slate-800 px-6 py-4 text-sm text-slate-400">
          {user ? `Signed in as ${user.email}` : "Checking session…"}
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
