"use client";

import {
  BarChart3,
  BookOpen,
  Briefcase,
  FileText,
  GraduationCap,
  Handshake,
  Languages,
  ShieldCheck,
  UserRound,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_GROUPS, resolveNavHref, type NavIcon } from "@/lib/nav";

const ICONS: Record<NavIcon, LucideIcon> = {
  user: UserRound,
  briefcase: Briefcase,
  users: Users,
  chart: BarChart3,
  languages: Languages,
  file: FileText,
  graduation: GraduationCap,
  handshake: Handshake,
  shield: ShieldCheck,
  workflow: Workflow,
  book: BookOpen,
};

interface Props {
  /** Called after any link is followed; the mobile drawer uses it to close itself. */
  onNavigate?: () => void;
}

/** Grouped dashboard navigation. The first group is the 1-click demo role switcher. */
export function SidebarNav({ onNavigate }: Props) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col text-white" onClick={(e) => ((e.target as Element).closest("a") ? onNavigate?.() : undefined)}>
      <Link href="/" className="flex h-16 shrink-0 items-center gap-2.5 border-b border-white/10 px-5 text-lg font-bold tracking-tight">
        <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-amber-brand text-navy">
          <UserRound className="size-5" />
        </span>
        SecondMission
      </Link>

      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {NAV_GROUPS.map((group) => (
          <nav key={group.id} aria-label={group.ariaLabel}>
            <p aria-hidden className="px-3 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-slate-400">
              {group.label}
            </p>
            <ul className="mt-2 space-y-0.5">
              {group.items.map((item) => {
                const Icon = ICONS[item.icon];
                const { href, inPage } = resolveNavHref(pathname, item.href);
                const active = group.id === "roles" && pathname === item.href;
                const className = `flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                  active ? "bg-white/10 text-amber-on-dark" : "text-slate-200 hover:bg-white/5 hover:text-white"
                }`;
                const content = (
                  <>
                    <Icon aria-hidden className="size-[1.1rem] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </>
                );
                return (
                  <li key={item.href}>
                    {inPage ? (
                      <a href={href} className={className}>{content}</a>
                    ) : (
                      <Link href={href} aria-current={active ? "page" : undefined} className={className}>{content}</Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
        ))}
      </div>

      <div className="shrink-0 border-t border-white/10 p-4">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-brand text-xs font-bold text-navy">DV</span>
          <p className="min-w-0 text-sm leading-tight">
            <span className="block truncate font-semibold">Demo veteran</span>
            <span className="block truncate text-xs text-slate-300">No sign-in · demo data</span>
          </p>
        </div>
      </div>
    </div>
  );
}
