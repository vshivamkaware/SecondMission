"use client";

import { BarChart3, HeartHandshake, Inbox, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/organization", label: "Dashboard", icon: BarChart3 },
  { href: "/organization/resources", label: "Resources", icon: HeartHandshake },
  { href: "/organization/requests", label: "Requests", icon: Inbox },
];

/** Section tabs for the support-organisation workspace. */
export function OrganizationTabs({ newRequests }: { newRequests: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Organisation sections" className="no-print no-scrollbar -mx-1 flex gap-1 overflow-x-auto border-b border-line px-1">
      {TABS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors ${active ? "border-ok font-semibold text-ink" : "border-transparent text-slate-ink hover:text-ink"}`}>
            <Icon aria-hidden className="size-4" /> {label}
            {href === "/organization/requests" && newRequests > 0 ? <span className="grid min-w-5 place-items-center rounded-full bg-danger px-1.5 text-[0.68rem] font-bold leading-5 text-white">{newRequests}<span className="sr-only"> new</span></span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
