"use client";

import {
  BarChart3,
  BookOpen,
  Briefcase,
  FileText,
  GraduationCap,
  Handshake,
  Languages,
  LogIn,
  LogOut,
  ShieldCheck,
  UserRound,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { NAV_GROUPS, resolveNavHref, type NavIcon } from "@/lib/nav";

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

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
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = (): void => {
      fetch("/api/auth/me")
        .then((r) => r.json())
        .then((d: { user?: AuthUser | null }) => {
          if (!cancelled) setUser(d.user ?? null);
        })
        .catch(() => undefined);
    };
    load();
    window.addEventListener("sm-auth-change", load);
    return () => {
      cancelled = true;
      window.removeEventListener("sm-auth-change", load);
    };
  }, [pathname]);

  async function logout(): Promise<void> {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    window.dispatchEvent(new Event("sm-auth-change"));
    router.push("/login");
    router.refresh();
  }

  const initials = user
    ? user.name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() ?? "")
        .join("")
    : "GS";

  return (
    <div className="flex h-full flex-col text-ink" onClick={(e) => ((e.target as Element).closest("a") ? onNavigate?.() : undefined)}>
      <Link href="/" className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-5 text-ink">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#059669] text-white shadow-xs">
          <UserRound className="size-5" />
        </span>
        <span className="leading-tight">
          <span className="block text-base font-bold tracking-tight">SecondMission</span>
          <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-slate-ink">Transition OS</span>
        </span>
      </Link>

      <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {NAV_GROUPS.map((group) => (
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
            <div className="flex min-w-0 items-center gap-2.5">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[#059669] text-xs font-bold text-white">{initials}</span>
              <p className="min-w-0 text-sm leading-tight">
                <span className="block truncate font-semibold text-ink">{user.name}</span>
                <span className="block truncate text-xs capitalize text-slate-ink">{user.role} · signed in</span>
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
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
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[#059669] text-xs font-bold text-white">GS</span>
              <p className="min-w-0 text-sm leading-tight">
                <span className="block truncate font-semibold text-ink">Sign in / Register</span>
                <span className="block truncate text-xs text-slate-ink">Simulated demo ready</span>
              </p>
            </div>
            <LogIn aria-hidden className="size-4 shrink-0 text-amber-dark" />
          </Link>
        )}
      </div>
    </div>
  );
}
