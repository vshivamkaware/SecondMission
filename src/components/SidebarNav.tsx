"use client";

import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  FileText,
  GraduationCap,
  Handshake,
  Languages,
  LogIn,
  LogOut,
  Send,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { roleHomeFor as roleHome } from "@/lib/roles";
import { navGroupsFor, resolveNavHref, type NavIcon } from "@/lib/nav";
import { initialsOf, ROLE_LABEL, type useSessionUser } from "./useSessionUser";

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
  bell: Bell,
  send: Send,
  settings: Settings,
};

interface Props {
  /** The signed-in account (from useSessionUser); the menu only lists what that account type may open. */
  session: ReturnType<typeof useSessionUser>;
  /** Called after any link is followed; the mobile drawer uses it to close itself. */
  onNavigate?: () => void;
}

/** Grouped dashboard navigation, filtered to the signed-in account type. */
export function SidebarNav({ session, onNavigate }: Props) {
  const pathname = usePathname();
  const { user, following, signOut } = session;

  const homeHref = user ? roleHome(user.role) : "/";
  const initials = user ? initialsOf(user.name) : "?";

  return (
    <div className="flex h-full flex-col text-ink" onClick={(e) => ((e.target as Element).closest("a") ? onNavigate?.() : undefined)}>
      <Link href={homeHref} className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-5 text-ink">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#059669] text-white shadow-xs">
          <UserRound className="size-5" />
        </span>
        <span className="leading-tight">
          <span className="block text-base font-bold tracking-tight">SecondMission</span>
          <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-slate-ink">Transition OS</span>
        </span>
      </Link>

      <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {navGroupsFor(user?.role ?? null).map((group) => (
          <nav key={group.id} aria-label={group.ariaLabel}>
            <p aria-hidden className="px-3 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-slate-ink">
              {group.label}
            </p>
            <ul className="mt-1 space-y-0.5">
              {group.items.map((item) => {
                const Icon = ICONS[item.icon];
                const { href, inPage } = resolveNavHref(pathname, item.href);
                const active = pathname === item.href;
                const className = `flex min-h-8 items-center gap-2.5 rounded-xl px-3 py-1.5 text-[0.84rem] font-medium transition-colors ${
                  active
                    ? "bg-ok-bg font-semibold text-ok-ink"
                    : "text-slate-ink hover:bg-surface-muted hover:text-ink"
                }`;
                const content = (
                  <>
                    <Icon aria-hidden className={`size-[1.05rem] shrink-0 ${active ? "text-ok" : ""}`} />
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

      <div className="shrink-0 border-t border-line p-3">
        {user ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted p-2.5">
            <Link href="/account" aria-label="Open your profile and account settings" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg hover:opacity-80">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[#059669] text-xs font-bold text-white">{initials}</span>
              <p className="min-w-0 text-sm leading-tight">
                <span className="block truncate font-semibold text-ink">{user.name}</span>
                <span className="block truncate text-xs text-slate-ink">{ROLE_LABEL[user.role]}{following ? ` · following ${following}` : ""}</span>
              </p>
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              aria-label="Log out"
              title="Log out"
              className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-ink transition-colors hover:bg-card hover:text-ink"
            >
              <LogOut aria-hidden className="size-4" />
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted p-2.5 transition-colors hover:border-ink/40"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[#059669] text-xs font-bold text-white">?</span>
              <p className="min-w-0 text-sm leading-tight">
                <span className="block truncate font-semibold text-ink">Sign in / Register</span>
                <span className="block truncate text-xs text-slate-ink">Open your own workspace</span>
              </p>
            </div>
            <LogIn aria-hidden className="size-4 shrink-0 text-amber-dark" />
          </Link>
        )}
      </div>
    </div>
  );
}
