"use client";

import { ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ROLE_VIEWS } from "@/lib/roles";

export function NavBar() {
  const pathname = usePathname();
  return (
    <header className="no-print bg-navy text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-amber-brand text-navy">
            <UserRound className="size-5" />
          </span>
          SecondMission
        </Link>

        {/* Segmented control: the 1-click demo role switcher. */}
        <nav aria-label="Demo role switcher" className="order-3 w-full md:order-none md:w-auto">
          <ul className="flex gap-1 overflow-x-auto rounded-full bg-navy-soft p-1 ring-1 ring-white/10">
            {ROLE_VIEWS.map((view) => {
              const active = pathname === view.href;
              return (
                <li key={view.href} className="shrink-0">
                  <Link
                    href={view.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-10 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${
                      active ? "bg-white text-navy shadow-xs" : "text-slate-200 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {view.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <Link
          href="/#responsible-design"
          aria-label="OPSEC Shield active. Read how your information is protected."
          className="flex min-h-10 items-center gap-2 rounded-full border border-amber-400/50 bg-amber-400/10 px-3.5 text-sm font-semibold text-amber-300 transition-colors hover:bg-amber-400/20"
        >
          <ShieldCheck aria-hidden className="size-4" />
          OPSEC Shield Active
        </Link>
      </div>
    </header>
  );
}
