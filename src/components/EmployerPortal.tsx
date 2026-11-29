"use client";

import { BadgeCheck, CalendarCheck, Medal } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "@/lib/client";
import { BRANCH_LABELS, CADRE_LABELS } from "@/lib/taxonomy";
import type { Job, VeteranProfile } from "@/types/domain";

interface Props {
  profiles: VeteranProfile[];
  jobs: Job[];
  /** Profile id -> ids of jobs the veteran has already been invited to. */
  invited: Record<string, string[]>;
}

function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((word) => word.replace(/[^A-Za-z]/g, "").charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join("");
  return letters.toUpperCase() || "V";
}

export function EmployerPortal({ profiles, jobs, invited: initialInvited }: Props) {
  const [competency, setCompetency] = useState("");
  const [invited, setInvited] = useState(initialInvited);
  const [selectedJob, setSelectedJob] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const competencies = useMemo(
    () => [...new Set(profiles.flatMap((p) => p.competencies))].sort((a, b) => a.localeCompare(b)),
    [profiles],
  );
  const visible = competency ? profiles.filter((p) => p.competencies.includes(competency)) : profiles;

  async function invite(profileId: string, jobId: string): Promise<void> {
    setBusyId(profileId);
    setError(null);
    try {
      await api("employer", "/api/applications", { method: "POST", body: { jobId, veteranId: profileId, kind: "EMPLOYER_INVITE" } });
      setInvited((prev) => ({ ...prev, [profileId]: [...(prev[profileId] ?? []), jobId] }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the invite.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-64 flex-1 sm:max-w-sm">
          <label htmlFor="competency" className="field-label">Filter by civilian competency</label>
          <select id="competency" className="field" value={competency} onChange={(e) => setCompetency(e.target.value)}>
            <option value="">All competencies</option>
            {competencies.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <p role="status" className="text-sm font-semibold tabular-nums">
          Showing {visible.length} of {profiles.length} consented profiles
        </p>
      </div>
      {error ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}

      {visible.length === 0 ? (
        <p className="card max-w-prose text-sm text-slate-ink">
          No published profiles match. Veterans appear here only after they review and approve publishing.
        </p>
      ) : (
        <ul className="space-y-5">
          {visible.map((p) => {
            const jobId = selectedJob[p.id] ?? jobs[0]?.id ?? "";
            const alreadyInvited = (invited[p.id] ?? []).includes(jobId);
            const invitedCount = (invited[p.id] ?? []).length;
            return (
              <li key={p.id} className="card overflow-hidden p-0">
                <div className="space-y-4 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-navy text-sm font-bold text-white">
                        {initials(p.displayName)}
                      </span>
                      <div>
                        <h2 className="text-lg font-bold tracking-tight">{p.displayName} · {p.civilianTitle}</h2>
                        <p className="text-sm text-slate-ink">
                          {BRANCH_LABELS[p.branch]} · {CADRE_LABELS[p.cadre].split(" (")[0]}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="badge-muted tabular-nums"><Medal aria-hidden className="size-3.5" />{p.yearsOfService} years of service</span>
                      <span className="badge-ok"><BadgeCheck aria-hidden className="size-3.5" />Veteran-approved profile</span>
                    </div>
                  </div>

                  <p className="max-w-prose text-sm leading-relaxed">{p.summary}</p>

                  <ul className="flex flex-wrap gap-2" aria-label="Civilian competencies">
                    {p.competencies.map((c) => (
                      <li key={c} className="chip">{c}</li>
                    ))}
                  </ul>

                  <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed marker:text-navy">
                    {p.bullets.slice(0, 3).map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>

                {/* Recruiter action bar, visually separate from the candidate's record. */}
                <div className="flex flex-wrap items-end gap-3 border-t border-line bg-surface-muted px-5 py-4 sm:px-6">
                  <div className="min-w-64 flex-1">
                    <label htmlFor={`job-${p.id}`} className="field-label">Interview for role</label>
                    <select id={`job-${p.id}`} className="field" value={jobId} onChange={(e) => setSelectedJob((s) => ({ ...s, [p.id]: e.target.value }))}>
                      {jobs.map((j) => (
                        <option key={j.id} value={j.id}>{j.title} — {j.employer}</option>
                      ))}
                    </select>
                  </div>
                  <button type="button" className="btn-primary" disabled={alreadyInvited || busyId === p.id || !jobId} onClick={() => invite(p.id, jobId)}>
                    <CalendarCheck aria-hidden className="size-4" />
                    {alreadyInvited ? "Invite sent" : "Send interview invite"}
                  </button>
                  {invitedCount > 0 ? (
                    <span className="badge-ok tabular-nums">Invited to {invitedCount} {invitedCount === 1 ? "role" : "roles"}</span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
