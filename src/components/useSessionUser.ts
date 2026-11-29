"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { DemoRole } from "@/types/domain";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: DemoRole;
}

export interface SessionState {
  user: AuthUser | null;
  /** For a family account: the name of the veteran it follows. */
  following: string | null;
  /** False until the first answer from the server arrives, so the menu does not flash the signed-out state. */
  ready: boolean;
}

/**
 * The signed-in account, kept fresh on navigation and on the "sm-auth-change" event that login, logout
 * and expired-session handling dispatch. Identity always comes from the server's session cookie.
 */
export function useSessionUser(initialUser: AuthUser | null = null): SessionState & { signOut: () => Promise<void> } {
  const pathname = usePathname();
  const [state, setState] = useState<SessionState>({ user: initialUser, following: null, ready: true });

  useEffect(() => {
    let cancelled = false;
    const load = (): void => {
      fetch("/api/auth/me", { cache: "no-store" })
        .then((r) => r.json())
        .then((d: { user?: AuthUser | null; following?: { displayName: string } }) => {
          if (!cancelled) setState({ user: d.user ?? null, following: d.following?.displayName ?? null, ready: true });
        })
        .catch(() => {
          if (!cancelled) setState((s) => ({ ...s, ready: true }));
        });
    };
    load();
    window.addEventListener("sm-auth-change", load);
    return () => {
      cancelled = true;
      window.removeEventListener("sm-auth-change", load);
    };
  }, [pathname]);

  const signOut = useCallback(async (): Promise<void> => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setState({ user: null, following: null, ready: true });
    window.dispatchEvent(new Event("sm-auth-change"));
    // A full reload on purpose: it drops every client-side cache of the previous account.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }, []);

  return { ...state, signOut };
}

export function initialsOf(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Za-z]/g, "").charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join("");
  return letters.toUpperCase() || "?";
}

export const ROLE_LABEL: Record<DemoRole, string> = {
  veteran: "Veteran",
  employer: "Employer",
  family: "Family",
};
