"use client";

import { BarChart3, GraduationCap, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/provider", label: "Dashboard", icon: BarChart3 },
  { href: "/provider/pathways", label: "Pathways", icon: GraduationCap },
  { href: "/provider/learners", label: "Learners", icon: Users },
];

/** Section tabs for the skilling-provider workspace. */
export function ProviderTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Provider sections" className="no-print no-scrollbar -mx-1 flex gap-1 overflow-x-auto border-b border-line px-1">
      {TABS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors ${active ? "border-ok font-semibold text-ink" : "border-transparent text-slate-ink hover:text-ink"}`}>
            <Icon aria-hidden className="size-4" /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
