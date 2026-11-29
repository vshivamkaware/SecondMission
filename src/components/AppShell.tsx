"use client";

import { ShieldCheck, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CommandPalette } from "./CommandPalette";
import { SidebarNav } from "./SidebarNav";
import { ThemeToggle } from "./ThemeToggle";
import { TopBar } from "./TopBar";

/** Slide-in navigation for small screens. Mounted only while open so it always starts fresh. */
function MobileDrawer({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Navigation menu"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close();
      }}
      className="no-print fixed inset-y-0 left-0 m-0 h-full max-h-none w-72 max-w-[85vw] border-r border-line bg-card p-0 text-ink backdrop:bg-navy/40 lg:hidden"
    >
      <button type="button" onClick={() => ref.current?.close()} aria-label="Close navigation menu" className="absolute right-2 top-3 z-10 grid size-10 place-items-center rounded-lg text-slate-ink hover:bg-surface-muted hover:text-ink">
        <X aria-hidden className="size-5" />
      </button>
      <SidebarNav onNavigate={() => ref.current?.close()} />
    </dialog>
  );
}

/**
 * Dashboard frame: fixed dark sidebar on large screens, a drawer on small ones, a sticky top bar with a
 * command palette (Ctrl/Cmd + K), and the page content. Everything but the content is hidden when printing.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const isAuthPage = pathname === "/login";

  useEffect(() => {
    if (isAuthPage) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isAuthPage]);

  if (isAuthPage) {
    return (
      <div className="flex min-h-screen flex-col">
        <header className="no-print border-b border-line bg-card/85 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link href="/login" className="flex items-center gap-3 text-ink">
              <span aria-hidden className="grid size-9 place-items-center rounded-xl bg-[#059669] text-white shadow-xs">
                <UserRound className="size-5" />
              </span>
              <span className="leading-tight">
                <span className="block text-base font-bold tracking-tight">SecondMission</span>
                <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-slate-ink">Transition OS</span>
              </span>
            </Link>
            <div className="flex items-center gap-2">
              <Link href="/safeguards" className="badge-ok min-h-9 px-3 hover:bg-ok/10">
                <ShieldCheck aria-hidden className="size-4" />
                <span className="hidden sm:inline">OPSEC Safeguards</span>
              </Link>
              <ThemeToggle />
            </div>
          </div>
        </header>
        <div id="main" className="flex flex-1 flex-col">{children}</div>
      </div>
    );
  }

  return (
    <div className="app-shell min-h-screen lg:pl-64">
      <aside aria-label="Primary" className="no-print fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-line bg-card lg:block">
        <SidebarNav />
      </aside>

      <div className="flex min-h-screen flex-col">
        <TopBar onOpenMenu={() => setMenuOpen(true)} onOpenSearch={() => setSearchOpen(true)} />
        <div id="main" className="flex flex-1 flex-col">{children}</div>
        <footer className="no-print border-t border-line bg-card px-6 py-5 text-center text-xs leading-relaxed text-slate-ink">
          Employers and mentors shown are illustrative demo data. SecondMission never asks for classified, unit, location or service-number details.
        </footer>
      </div>

      {menuOpen ? <MobileDrawer onClose={() => setMenuOpen(false)} /> : null}
      {searchOpen ? <CommandPalette onClose={() => setSearchOpen(false)} /> : null}
    </div>
  );
}
