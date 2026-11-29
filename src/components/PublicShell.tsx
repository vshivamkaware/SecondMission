"use client";

import { BarChart3, BookOpen, ShieldCheck, UserRound, Workflow, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ThemeToggle } from "./ThemeToggle";

const LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/how-it-works", label: "How it works", icon: Workflow },
  { href: "/impact", label: "Impact", icon: BarChart3 },
  { href: "/safeguards", label: "Safeguards", icon: ShieldCheck },
  { href: "/api-docs", label: "API", icon: BookOpen },
];

/** Frame for signed-out visitors: a simple top bar (front page, trust pages, sign in) and a footer. No sidebar. */
export function PublicShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const onLogin = pathname === "/login";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-line bg-card/85 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-2 sm:h-16 sm:flex-nowrap sm:px-6 sm:py-0">
          <Link href="/" className="mr-1 flex shrink-0 items-center gap-3 text-ink">
            <span aria-hidden className="grid size-9 place-items-center rounded-xl bg-[#059669] text-white shadow-xs">
              <UserRound className="size-5" />
            </span>
            <span className="leading-tight">
              <span className="block text-base font-bold tracking-tight">SecondMission</span>
              <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-slate-ink">Transition OS</span>
            </span>
          </Link>

          <nav aria-label="Public pages" className="order-3 flex w-full flex-wrap items-center gap-1 border-t border-line/60 pt-1 sm:order-none sm:w-auto sm:min-w-0 sm:flex-1 sm:flex-nowrap sm:border-t-0 sm:pt-0">
            {LINKS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors ${
                    active ? "bg-ok-bg font-semibold text-ok-ink" : "text-slate-ink hover:bg-surface-muted hover:text-ink"
                  }`}
                >
                  <Icon aria-hidden className="size-4" />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            {onLogin ? null : (
              <>
                <Link href="/login" className="btn-secondary min-h-10 px-3 py-1.5">Sign in</Link>
                <Link href="/login?mode=register" className="btn-primary hidden min-h-10 px-3 py-1.5 sm:inline-flex">Get started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <div id="main" className="flex flex-1 flex-col">{children}</div>

      <footer className="no-print border-t border-line bg-card px-6 py-6 text-center text-xs leading-relaxed text-slate-ink">
        <p>
          Employers and mentors shown are illustrative demo data. SecondMission never asks for classified, unit, location or
          service-number details.
        </p>
        <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="font-semibold text-ink underline underline-offset-2 hover:text-amber-dark">
              {label}
            </Link>
          ))}
        </p>
      </footer>
    </div>
  );
}
