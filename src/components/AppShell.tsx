"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CommandPalette } from "./CommandPalette";
import { SidebarNav } from "./SidebarNav";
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
      className="no-print fixed inset-y-0 left-0 m-0 h-full max-h-none w-72 max-w-[85vw] bg-navy p-0 text-white backdrop:bg-navy/60 lg:hidden"
    >
      <button type="button" onClick={() => ref.current?.close()} aria-label="Close navigation menu" className="absolute right-2 top-3 z-10 grid size-10 place-items-center rounded-lg text-slate-200 hover:bg-white/10">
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="app-shell min-h-screen lg:pl-64">
      <aside aria-label="Primary" className="no-print fixed inset-y-0 left-0 z-40 hidden w-64 bg-navy lg:block">
        <SidebarNav />
      </aside>

      <div className="flex min-h-screen flex-col">
        <TopBar onOpenMenu={() => setMenuOpen(true)} onOpenSearch={() => setSearchOpen(true)} />
        <div id="main" className="flex flex-1 flex-col">{children}</div>
        <footer className="no-print border-t border-line bg-white px-6 py-5 text-center text-xs leading-relaxed text-slate-ink">
          Employers and mentors shown are illustrative demo data. SecondMission never asks for classified, unit, location or service-number details.
        </footer>
      </div>

      {menuOpen ? <MobileDrawer onClose={() => setMenuOpen(false)} /> : null}
      {searchOpen ? <CommandPalette onClose={() => setSearchOpen(false)} /> : null}
    </div>
  );
}
