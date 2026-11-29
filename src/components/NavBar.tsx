"use client";

import { ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ROLE_VIEWS } from "@/lib/roles";

export function NavBar() {
  const pathname = usePathname();
  return (
    <header className="no-print bg-navy text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-3">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span aria-hidden className="grid size-8 place-items-center rounded-md bg-amber-brand text-navy">
            <UserRound className="size-5" />
          </span>
          SecondMission
        </Link>

        <nav aria-label="Demo role switcher" className="order-3 w-full md:order-none md:w-auto">
          <ul className="flex flex-wrap gap-1 rounded-lg bg-white/10 p-1">
            {ROLE_VIEWS.map((view) => {
              const active = pathname === view.href;
              return (
                <li key={view.href}>
                  <Link
                    href={view.href}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
                      active ? "bg-white text-navy" : "text-white hover:bg-white/20"
                    }`}
                  >
                    {view.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <p className="flex items-center gap-2 rounded-full border border-amber-brand px-3 py-1 text-sm font-semibold text-amber-brand">
          <ShieldCheck aria-hidden className="size-4" />
          OPSEC Shield Active
        </p>
      </div>
    </header>
  );
}
