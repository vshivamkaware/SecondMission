"use client";

import { BellRing, CalendarCheck, CheckCheck, Loader2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { AppNotification } from "@/types/domain";

interface Response {
  notifications: AppNotification[];
  unreadCount: number;
}

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

/** The veteran's inbox: interview invites and other alerts, with read and unread state. */
export function NotificationsList() {
  const [data, setData] = useState<Response | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<Response>("/api/notifications")
      .then((d) => {
        setData(d);
        setError(null);
        window.dispatchEvent(new Event("sm-notifications-change"));
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load notifications."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function mark(body: { id: number } | { all: true }): Promise<void> {
    setBusy(true);
    try {
      setData(await api<Response>("/api/notifications", { method: "POST", body }));
      window.dispatchEvent(new Event("sm-notifications-change"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update.");
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) {
    return (
      <div role="alert" className="card flex flex-wrap items-center gap-3">
        <p className="text-sm font-medium text-danger-ink">{error}</p>
        <button type="button" className="btn-secondary" onClick={load}>Retry</button>
      </div>
    );
  }
  if (!data) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-slate-ink">
        <Loader2 aria-hidden className="size-4 animate-spin" /> Loading your notifications…
      </p>
    );
  }

  const { notifications, unreadCount } = data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm font-semibold tabular-nums">
          {unreadCount === 0 ? "You are all caught up" : `${unreadCount} unread`}
        </p>
        <button type="button" className="btn-secondary" disabled={busy || unreadCount === 0} onClick={() => mark({ all: true })}>
          <CheckCheck aria-hidden className="size-4" /> Mark all as read
        </button>
      </div>
      {error ? <p role="alert" className="text-sm font-medium text-danger-ink">{error}</p> : null}

      {notifications.length === 0 ? (
        <div className="card mx-auto max-w-md space-y-2 py-8 text-center">
          <span aria-hidden className="mx-auto grid size-12 place-items-center rounded-full bg-surface-muted ring-1 ring-line">
            <BellRing className="size-6 text-slate-ink" />
          </span>
          <p className="text-lg font-bold">No notifications yet</p>
          <p className="text-sm leading-relaxed text-slate-ink">
            When a verified employer invites you to interview, it appears here and on your workspace. Publishing your profile makes you visible to them.
          </p>
          <Link href="/resume" className="btn-secondary mt-2">Open Resume Studio</Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {notifications.map((n) => (
            <li key={n.id} className={`card flex flex-wrap items-start justify-between gap-3 ${n.read ? "" : "border-ok/50 bg-ok-bg/40"}`}>
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span aria-hidden className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-ok-bg text-ok">
                  <CalendarCheck className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-bold">
                    {n.title}
                    {n.read ? null : <span className="badge-ok">New</span>}
                  </p>
                  <p className="mt-1 max-w-prose text-sm leading-relaxed text-slate-ink">{n.body}</p>
                  <time dateTime={n.createdAt} className="mt-1 block text-xs text-slate-ink">{when(n.createdAt)}</time>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <Link href={n.href} onClick={() => (n.read ? undefined : void mark({ id: n.id }))} className="btn-primary min-h-9 px-3 py-1.5">
                  View role
                </Link>
                {n.read ? null : (
                  <button type="button" className="btn-secondary min-h-9 px-3 py-1.5" disabled={busy} onClick={() => mark({ id: n.id })}>
                    Mark read
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
