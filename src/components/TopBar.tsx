"use client";

import { Menu, PanelLeftClose, PanelLeftOpen, Search, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { NotificationBell } from "./NotificationBell";
import { ThemeToggle } from "./ThemeToggle";
import { initialsOf, ROLE_LABEL, type useSessionUser } from "./useSessionUser";

interface Props {
  session: ReturnType<typeof useSessionUser>;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
  /** Desktop sidebar state and its toggle. */
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
}

/** Sticky, translucent top bar: menu (mobile), search/command palette, trust badge, primary action. */
export function TopBar({ session, onOpenMenu, onOpenSearch, sidebarCollapsed, onToggleSidebar }: Props) {
  const { user } = session;
  const startClass = "btn-primary hidden sm:inline-flex";

  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-card/85 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <button type="button" onClick={onOpenMenu} aria-label="Open navigation menu" className="btn-ghost -ml-2 px-2.5 lg:hidden">
          <Menu aria-hidden className="size-5" />
        </button>
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? "Show sidebar" : "Hide sidebar"}
          aria-pressed={sidebarCollapsed}
          title={sidebarCollapsed ? "Show sidebar" : "Hide sidebar"}
          className="btn-ghost -ml-2 hidden px-2.5 lg:inline-flex"
        >
          {sidebarCollapsed ? <PanelLeftOpen aria-hidden className="size-5" /> : <PanelLeftClose aria-hidden className="size-5" />}
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-haspopup="dialog"
          aria-keyshortcuts="Control+K Meta+K"
          className="flex h-10 min-w-0 max-w-md flex-1 items-center gap-2.5 rounded-xl border border-line bg-surface-muted px-3 text-left text-sm text-slate-ink transition-colors hover:border-ink/30"
        >
          <Search aria-hidden className="size-4 shrink-0" />
          <span className="truncate">Search pages…</span>
          <kbd className="ml-auto hidden shrink-0 rounded-md border border-line bg-card px-1.5 py-0.5 text-[0.7rem] font-semibold text-slate-ink sm:inline">Ctrl K</kbd>
        </button>

        <div className="ml-auto flex items-center gap-2">
          <Link href="/safeguards" aria-label="OPSEC Shield active. Read how your information is protected." className="badge-ok min-h-10 px-3 hover:bg-ok/10">
            <ShieldCheck aria-hidden className="size-4" />
            <span className="hidden md:inline">OPSEC Shield Active</span>
          </Link>

          {user?.role === "veteran" ? (
            <Link href="/translator" className={startClass}>
              <Sparkles aria-hidden className="size-4" /> Start translating
            </Link>
          ) : null}

          {user?.role === "veteran" ? <NotificationBell /> : null}

          <ThemeToggle />

          {user ? (
            <span
              role="img"
              aria-label={`Signed in as ${user.name}, ${ROLE_LABEL[user.role]} account`}
              title={`${user.name} · ${ROLE_LABEL[user.role]}`}
              className="grid size-9 shrink-0 place-items-center rounded-full bg-[#059669] text-xs font-bold text-white shadow-xs"
            >
              {initialsOf(user.name)}
            </span>
          ) : (
            <Link href="/login" className="btn-secondary min-h-9 px-3 py-1.5">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
