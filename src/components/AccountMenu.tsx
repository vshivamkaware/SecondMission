"use client";

import { Bell, FileText, LogOut, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { initialsOf, ROLE_LABEL, type useSessionUser } from "./useSessionUser";

/**
 * The avatar in the top bar, as a real account menu: who you are, your profile and settings, role shortcuts and
 * Sign out. Closes on Escape, on a click outside, and when a link is followed.
 */
export function AccountMenu({ session }: { session: ReturnType<typeof useSessionUser> }) {
  const { user, signOut } = session;
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent): void => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        setOpen(false);
        rootRef.current?.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.focus();
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  const item = "flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium text-ink hover:bg-surface-muted";

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Account menu for ${user.name}`}
        onClick={() => setOpen((v) => !v)}
        className="grid size-9 shrink-0 place-items-center rounded-full bg-[#059669] text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#047857]"
      >
        {initialsOf(user.name)}
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-11 z-50 w-64 rounded-xl border border-line bg-card p-1.5 shadow-lg"
          style={{ right: 0, left: "auto", maxWidth: "calc(100vw - 2rem)" }}
          onClick={(e) => {
            if ((e.target as Element).closest("a")) setOpen(false);
          }}
        >
          <div className="border-b border-line px-3 pb-2.5 pt-2">
            <p className="truncate text-sm font-bold">{user.name}</p>
            <p className="truncate text-xs text-slate-ink">{user.email}</p>
            <p className="mt-1.5"><span className="badge-ok">{ROLE_LABEL[user.role]} account</span></p>
          </div>
          <div className="py-1">
            <Link role="menuitem" href="/account" className={item}>
              <UserRound aria-hidden className="size-4" /> Profile &amp; account
            </Link>
            {user.role === "veteran" ? (
              <>
                <Link role="menuitem" href="/resume" className={item}><FileText aria-hidden className="size-4" /> My resume</Link>
                <Link role="menuitem" href="/notifications" className={item}><Bell aria-hidden className="size-4" /> Notifications</Link>
              </>
            ) : null}
            <Link role="menuitem" href="/account#security" className={item}>
              <Settings aria-hidden className="size-4" /> Password &amp; security
            </Link>
          </div>
          <div className="border-t border-line pt-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => void signOut()}
              className={`${item} text-danger-ink hover:bg-danger-bg`}
            >
              <LogOut aria-hidden className="size-4" /> Sign out
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
