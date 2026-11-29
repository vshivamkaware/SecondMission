"use client";

import { BadgeCheck, GraduationCap } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import type { Learner } from "@/lib/provider";

function when(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** Veterans on the provider's pathways. The provider confirms completions a veteran has reported. */
export function LearnersBoard({ initial }: { initial: Learner[] }) {
  const [learners, setLearners] = useState(initial);
  const [filter, setFilter] = useState<"ALL" | "STARTED" | "COMPLETED">("ALL");
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function confirm(enrollmentId: number): Promise<void> {
    setBusy(enrollmentId);
    setError(null);
    try {
      const res = await api<{ learners: Learner[] }>("/api/provider/learners", { method: "PATCH", body: { enrollmentId, confirmed: true } });
      setLearners(res.learners);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not confirm.");
    } finally {
      setBusy(null);
    }
  }

  if (learners.length === 0) {
    return (
      <div className="card mx-auto max-w-lg space-y-2 py-10 text-center">
        <span aria-hidden className="mx-auto grid size-12 place-items-center rounded-full bg-surface-muted ring-1 ring-line"><GraduationCap className="size-6 text-slate-ink" /></span>
        <p className="text-lg font-bold">No learners yet</p>
        <p className="text-sm leading-relaxed text-slate-ink">When a veteran starts one of your pathways, they appear here with their progress. Only their display name is shown.</p>
        <Link href="/provider/pathways" className="btn-secondary mt-2">Manage pathways</Link>
      </div>
    );
  }

  const visible = learners.filter((l) => filter === "ALL" || l.status === filter);
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Learner status" className="flex flex-wrap gap-1.5">
        {([["ALL", "All"], ["STARTED", "In progress"], ["COMPLETED", "Reported complete"]] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ${filter === key ? "bg-ok-bg font-semibold text-ok-ink ring-ok/40" : "bg-card text-slate-ink ring-line hover:text-ink"}`}>
            {label} <span className="tabular-nums">({learners.filter((l) => key === "ALL" || l.status === key).length})</span>
          </button>
        ))}
      </div>
      {error ? <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-slate-ink">
              <th scope="col" className="py-2 pr-3 font-semibold">Veteran</th>
              <th scope="col" className="px-3 py-2 font-semibold">Pathway</th>
              <th scope="col" className="px-3 py-2 font-semibold">Started</th>
              <th scope="col" className="px-3 py-2 font-semibold">Status</th>
              <th scope="col" className="py-2 pl-3 font-semibold"><span className="sr-only">Action</span></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((l) => (
              <tr key={l.enrollmentId} className="border-b border-line last:border-0">
                <th scope="row" className="py-2.5 pr-3 font-semibold">{l.veteranName}</th>
                <td className="px-3 py-2.5">{l.courseTitle}</td>
                <td className="px-3 py-2.5 text-slate-ink">{when(l.startedAt)}</td>
                <td className="px-3 py-2.5">
                  {l.status === "COMPLETED" ? (
                    l.confirmed ? <span className="badge-ok"><BadgeCheck aria-hidden className="size-3.5" />Confirmed complete</span> : <span className="badge-warn">Reported complete</span>
                  ) : (
                    <span className="badge-muted">In progress</span>
                  )}
                </td>
                <td className="py-2.5 pl-3 text-right">
                  {l.status === "COMPLETED" && !l.confirmed ? (
                    <button type="button" className="btn-primary min-h-9 px-3 py-1.5" disabled={busy === l.enrollmentId} onClick={() => confirm(l.enrollmentId)}>Confirm completion</button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
