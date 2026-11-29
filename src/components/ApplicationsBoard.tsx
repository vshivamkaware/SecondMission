"use client";

import { Check, CircleAlert, FileText } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/client";
import type { Applicant } from "@/lib/employer";
import { employerMoves, STATUS_LABEL, type ApplicationStatus, type EmployerMove } from "@/lib/pipeline";
import { BRANCH_LABELS, CADRE_LABELS } from "@/lib/taxonomy";

type Filter = "ALL" | ApplicationStatus;
type SortKey = "NEWEST" | "MATCH";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "SUBMITTED", label: "New" },
  { key: "SHORTLISTED", label: "Shortlisted" },
  { key: "INTERVIEW", label: "Interview" },
  { key: "DECLINED", label: "Declined" },
  { key: "PLACED", label: "Placed" },
];

const MOVE_LABEL: Record<EmployerMove, string> = {
  SHORTLISTED: "Shortlist",
  INTERVIEW: "Move to interview",
  DECLINED: "Decline",
};

function badgeClass(status: ApplicationStatus): string {
  if (status === "SUBMITTED") return "badge-warn";
  if (status === "DECLINED") return "badge-muted";
  return "badge-ok";
}

function when(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** Applications to this company's roles. Every move is validated by the server and the veteran is notified. */
export function ApplicationsBoard({ initial, roles }: { initial: Applicant[]; roles: { id: string; title: string }[] }) {
  const [items, setItems] = useState(initial);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [role, setRole] = useState("");
  const [sort, setSort] = useState<SortKey>("NEWEST");
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: items.length };
    for (const a of items) c[a.status] = (c[a.status] ?? 0) + 1;
    return c;
  }, [items]);

  const visible = useMemo(
    () =>
      items
        .filter((a) => (filter === "ALL" || a.status === filter) && (!role || a.job.id === role))
        .sort((x, y) => (sort === "MATCH" ? y.scorePercent - x.scorePercent : y.appliedAt.localeCompare(x.appliedAt))),
    [items, filter, role, sort],
  );

  async function move(applicationId: number, status: EmployerMove): Promise<void> {
    setBusy(applicationId);
    setError(null);
    try {
      const { applicant } = await api<{ applicant: Applicant }>("/api/employer/applications", { method: "PATCH", body: { applicationId, status } });
      setItems((prev) => prev.map((a) => (a.applicationId === applicationId ? applicant : a)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the application.");
    } finally {
      setBusy(null);
    }
  }

  if (items.length === 0) {
    return (
      <div className="card mx-auto max-w-lg space-y-2 py-10 text-center">
        <span aria-hidden className="mx-auto grid size-12 place-items-center rounded-full bg-surface-muted ring-1 ring-line"><FileText className="size-6 text-slate-ink" /></span>
        <p className="text-lg font-bold">No applications yet</p>
        <p className="text-sm leading-relaxed text-slate-ink">
          When a veteran applies to one of your open roles, their profile and skill match appear here. Applying shares the veteran’s current profile with you.
        </p>
        <Link href="/employer/roles" className="btn-secondary mt-2">Manage your roles</Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section aria-label="Filter applications" className="card space-y-3 p-4 sm:p-4">
        <div role="group" aria-label="Application status" className="flex flex-wrap gap-1.5">
          {FILTERS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition-colors ${filter === key ? "bg-ok-bg font-semibold text-ok-ink ring-ok/40" : "bg-card text-slate-ink ring-line hover:text-ink"}`}
            >
              {label} <span className="tabular-nums">({counts[key] ?? 0})</span>
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="app-role" className="field-label">Role</label>
            <select id="app-role" className="field" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">All roles</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="app-sort" className="field-label">Sort by</label>
            <select id="app-sort" className="field" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="NEWEST">Newest first</option>
              <option value="MATCH">Best skill match</option>
            </select>
          </div>
        </div>
      </section>
      {error ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}
      {visible.length === 0 ? <p className="card text-sm text-slate-ink">No applications in this view.</p> : null}

      <ul className="space-y-4">
        {visible.map((a) => {
          const moves = employerMoves(a.status);
          return (
            <li key={a.applicationId} className="card space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold tracking-tight">{a.profile.displayName}{a.profile.civilianTitle ? ` · ${a.profile.civilianTitle}` : ""}</h2>
                  <p className="text-sm text-slate-ink">
                    {BRANCH_LABELS[a.profile.branch]} · {CADRE_LABELS[a.profile.cadre].split(" (")[0]} · {a.profile.yearsOfService} years of service
                  </p>
                  <p className="mt-1 text-sm">Applied for <strong className="font-semibold">{a.job.title}</strong> on {when(a.appliedAt)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge-ok tabular-nums">{a.scorePercent}% match</span>
                  <span className={badgeClass(a.status)}>{STATUS_LABEL[a.status]}</span>
                </div>
              </div>

              {a.profile.summary ? <p className="max-w-prose text-sm leading-relaxed">{a.profile.summary}</p> : (
                <p className="text-sm text-slate-ink">This veteran has not written a profile summary yet.</p>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-bold">Skills for this role they match</p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {a.matchedSkills.length === 0 ? <li className="text-sm text-slate-ink">None yet</li> : null}
                    {a.matchedSkills.map((s) => <li key={s} className="badge-ok"><Check aria-hidden className="size-3" />{s}</li>)}
                  </ul>
                </div>
                <div>
                  <p className="text-sm font-bold">Gaps</p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {a.missingSkills.length === 0 ? <li className="text-sm text-slate-ink">No gaps</li> : null}
                    {a.missingSkills.map((s) => <li key={s} className="badge-warn"><CircleAlert aria-hidden className="size-3" />{s}</li>)}
                  </ul>
                </div>
              </div>

              {a.profile.bullets.length > 0 ? (
                <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed marker:text-ink">
                  {a.profile.bullets.slice(0, 3).map((b) => <li key={b}>{b}</li>)}
                </ul>
              ) : null}

              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                {moves.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={m === "DECLINED" ? "btn-secondary" : "btn-primary"}
                    disabled={busy === a.applicationId}
                    onClick={() => move(a.applicationId, m)}
                  >
                    {MOVE_LABEL[m]}
                  </button>
                ))}
                {moves.length === 0 ? (
                  <p className="text-sm text-slate-ink">
                    {a.status === "PLACED" ? "The veteran reported a placement." : "This application is closed."}
                  </p>
                ) : null}
                <span className="ml-auto text-xs text-slate-ink">Last change {when(a.updatedAt)}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
