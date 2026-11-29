"use client";

import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CommandPalette } from "./CommandPalette";
import { SidebarNav } from "./SidebarNav";
import { isPublicPath } from "@/lib/roles";
import { TopBar } from "./TopBar";
import { PublicShell } from "./PublicShell";
import { useSessionUser, type AuthUser } from "./useSessionUser";
import { useSidebarCollapsed } from "./useSidebarCollapsed";

/** Slide-in navigation for small screens. Mounted only while open so it always starts fresh. */
function MobileDrawer({ onClose, session }: { onClose: () => void; session: ReturnType<typeof useSessionUser> }) {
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
      <SidebarNav session={session} onNavigate={() => ref.current?.close()} />
    </dialog>
  );
}

/**
 * Dashboard frame: fixed dark sidebar on large screens, a drawer on small ones, a sticky top bar with a
 * command palette (Ctrl/Cmd + K), and the page content. Everything but the content is hidden when printing.
 */
export function AppShell({ children, initialUser }: { children: ReactNode; initialUser: AuthUser | null }) {
  const pathname = usePathname();
  const session = useSessionUser(initialUser);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [collapsed, toggleSidebar] = useSidebarCollapsed();

  const publicView = !session.user && isPublicPath(pathname);

  useEffect(() => {
    if (publicView) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [publicView]);

  // Signed-out visitors get the public frame (front page, login, trust pages); signed-in accounts get their dashboard.
  if (publicView) return <PublicShell>{children}</PublicShell>;

  return (
    <div className={`app-shell min-h-screen ${collapsed ? "" : "lg:pl-64"}`}>
      <aside aria-label="Primary" className={`no-print fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-line bg-card ${collapsed ? "" : "lg:block"}`}>
        <SidebarNav session={session} />
      </aside>

      <div className="flex min-h-screen flex-col">
        <TopBar
          session={session}
          onOpenMenu={() => setMenuOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          sidebarCollapsed={collapsed}
          onToggleSidebar={toggleSidebar}
        />
        <div id="main" className="flex flex-1 flex-col">{children}</div>
        <footer className="no-print border-t border-line bg-card px-6 py-5 text-center text-xs leading-relaxed text-slate-ink">
          Employers and mentors shown are illustrative demo data. SecondMission never asks for classified, unit, location or service-number details.
        </footer>
      </div>

      {menuOpen ? <MobileDrawer session={session} onClose={() => setMenuOpen(false)} /> : null}
      {searchOpen ? <CommandPalette role={session.user?.role ?? null} onClose={() => setSearchOpen(false)} /> : null}
    </div>
  );
}
