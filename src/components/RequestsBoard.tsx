"use client";

import { Check, Inbox } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/client";
import type { SupportRequestRow } from "@/lib/support";

function when(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** Requests veterans sent to the organisation. Marking one as seen tells the veteran. */
export function RequestsBoard({ initial }: { initial: SupportRequestRow[] }) {
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function acknowledge(requestId: number): Promise<void> {
    setBusy(requestId);
    setError(null);
    try {
      const res = await api<{ requests: SupportRequestRow[] }>("/api/organization/requests", { method: "PATCH", body: { requestId, status: "ACKNOWLEDGED" } });
      setItems(res.requests);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update.");
    } finally {
      setBusy(null);
    }
  }

  if (items.length === 0) {
    return (
      <div className="card mx-auto max-w-lg space-y-2 py-10 text-center">
        <span aria-hidden className="mx-auto grid size-12 place-items-center rounded-full bg-surface-muted ring-1 ring-line"><Inbox className="size-6 text-slate-ink" /></span>
        <p className="text-lg font-bold">No requests yet</p>
        <p className="text-sm leading-relaxed text-slate-ink">When a veteran asks for help with one of your resources, it appears here with the short message they wrote.</p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}
      <ul className="space-y-3">
        {items.map((r) => (
          <li key={r.requestId} className="card flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex flex-wrap items-center gap-2 font-bold">
                {r.veteranName}
                <span className={r.status === "NEW" ? "badge-warn" : "badge-ok"}>{r.status === "NEW" ? "New" : "Seen"}</span>
              </p>
              <p className="text-sm text-slate-ink">About <strong className="font-semibold text-ink">{r.resourceTitle}</strong> · {when(r.createdAt)}</p>
              <p className="max-w-prose rounded-lg bg-surface-muted px-3 py-2 text-sm leading-relaxed">{r.message || "No message."}</p>
            </div>
            {r.status === "NEW" ? (
              <button type="button" className="btn-primary" disabled={busy === r.requestId} onClick={() => acknowledge(r.requestId)}>
                <Check aria-hidden className="size-4" /> Mark as seen
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
