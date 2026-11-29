"use client";

import { Check, ShieldAlert, X } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/client";
import { ROLE_LABEL } from "@/lib/roles";
import type { ReviewAccount } from "@/lib/trust";

interface Data {
  pending: ReviewAccount[];
  reported: ReviewAccount[];
}

function when(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** Admin queue: approve or reject new organisation accounts, and review accounts veterans have reported. */
export function AdminReview({ initial }: { initial: Data }) {
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(id: string, verification: "VERIFIED" | "REJECTED"): Promise<void> {
    setBusy(id);
    setError(null);
    try {
      await api("/api/admin/accounts", { method: "PATCH", body: { userId: id, verification } });
      const update = (list: ReviewAccount[]): ReviewAccount[] => list.map((a) => (a.id === id ? { ...a, verification } : a));
      setData((d) => ({ pending: d.pending.filter((a) => a.id !== id), reported: update(d.reported) }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the decision.");
    } finally {
      setBusy(null);
    }
  }

  const card = (a: ReviewAccount, showStatus: boolean) => (
    <li key={a.id} className="card flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <p className="flex flex-wrap items-center gap-2 font-bold">
          {a.company ?? a.name}
          <span className="badge-muted">{ROLE_LABEL[a.role]}</span>
          {showStatus ? <span className={a.verification === "VERIFIED" ? "badge-ok" : a.verification === "REJECTED" ? "badge-danger" : "badge-warn"}>{a.verification}</span> : null}
          {a.reports > 0 ? <span className="badge-danger"><ShieldAlert aria-hidden className="size-3.5" />{a.reports} {a.reports === 1 ? "report" : "reports"}</span> : null}
        </p>
        <p className="text-sm text-slate-ink">{a.name} · {a.email} · registered {when(a.createdAt)}</p>
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn-primary min-h-9 px-3 py-1.5" disabled={busy === a.id || a.verification === "VERIFIED"} onClick={() => decide(a.id, "VERIFIED")}>
          <Check aria-hidden className="size-4" /> Verify
        </button>
        <button type="button" className="btn-secondary min-h-9 px-3 py-1.5" disabled={busy === a.id || a.verification === "REJECTED"} onClick={() => decide(a.id, "REJECTED")}>
          <X aria-hidden className="size-4" /> Reject
        </button>
      </div>
    </li>
  );

  return (
    <div className="space-y-8">
      {error ? <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}
      <section aria-labelledby="pending-heading" className="space-y-3">
        <h2 id="pending-heading" className="text-lg font-bold">Waiting for verification <span className="text-sm font-normal text-slate-ink">({data.pending.length})</span></h2>
        {data.pending.length === 0 ? <p className="card text-sm text-slate-ink">Nothing is waiting. New employer, provider and organisation accounts appear here.</p> : <ul className="space-y-3">{data.pending.map((a) => card(a, false))}</ul>}
      </section>
      <section aria-labelledby="reported-heading" className="space-y-3">
        <h2 id="reported-heading" className="text-lg font-bold">Reported by veterans <span className="text-sm font-normal text-slate-ink">({data.reported.length})</span></h2>
        {data.reported.length === 0 ? <p className="card text-sm text-slate-ink">No reports. Three reports from different veterans suspend an account automatically.</p> : <ul className="space-y-3">{data.reported.map((a) => card(a, true))}</ul>}
      </section>
    </div>
  );
}
