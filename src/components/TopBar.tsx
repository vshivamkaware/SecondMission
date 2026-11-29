"use client";

import { Menu, Search, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { resolveNavHref } from "@/lib/nav";
import { ThemeToggle } from "./ThemeToggle";

interface Props {
  onOpenMenu: () => void;
  onOpenSearch: () => void;
}

/** Sticky, translucent top bar: menu (mobile), search/command palette, trust badge, primary action. */
export function TopBar({ onOpenMenu, onOpenSearch }: Props) {
  const pathname = usePathname();
  const start = resolveNavHref(pathname, "/#skill-translator");
  const startClass = "btn-primary hidden sm:inline-flex";
  const safeguards = resolveNavHref(pathname, "/#responsible-design");

  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-card/85 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <button type="button" onClick={onOpenMenu} aria-label="Open navigation menu" className="btn-ghost -ml-2 px-2.5 lg:hidden">
          <Menu aria-hidden className="size-5" />
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-haspopup="dialog"
          aria-keyshortcuts="Control+K Meta+K"
          className="flex h-10 min-w-0 max-w-md flex-1 items-center gap-2.5 rounded-xl border border-line bg-surface-muted px-3 text-left text-sm text-slate-ink transition-colors hover:border-ink/30"
        >
          <Search aria-hidden className="size-4 shrink-0" />
          <span className="truncate">Search pages and actions…</span>
          <kbd className="ml-auto hidden shrink-0 rounded-md border border-line bg-card px-1.5 py-0.5 text-[0.7rem] font-semibold text-slate-ink sm:inline">Ctrl K</kbd>
        </button>

        <div className="ml-auto flex items-center gap-2">
          {safeguards.inPage ? (
            <a href={safeguards.href} aria-label="OPSEC Shield active. Read how your information is protected." className="badge-ok min-h-10 px-3 hover:bg-ok/10">
              <ShieldCheck aria-hidden className="size-4" />
              <span className="hidden md:inline">OPSEC Shield Active</span>
            </a>
          ) : (
            <Link href={safeguards.href} aria-label="OPSEC Shield active. Read how your information is protected." className="badge-ok min-h-10 px-3 hover:bg-ok/10">
              <ShieldCheck aria-hidden className="size-4" />
              <span className="hidden md:inline">OPSEC Shield Active</span>
            </Link>
          )}

          {start.inPage ? (
            <a href={start.href} className={startClass}>
              <Sparkles aria-hidden className="size-4" /> Start translating
            </a>
          ) : (
            <Link href={start.href} className={startClass}>
              <Sparkles aria-hidden className="size-4" /> Start translating
            </Link>
          )}

          <ThemeToggle />

          <span
            role="img"
            aria-label="Demo veteran account (no sign-in)"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-navy text-xs font-bold text-white"
          >
            DV
          </span>
        </div>
      </div>
    </header>
  );
}
