"use client";

import { BadgeCheck, CalendarCheck, Medal } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/client";
import { scanForSensitiveContent } from "@/lib/opsec";
import { BRANCH_LABELS, CADRE_LABELS, INTERVIEW_MODES, INTERVIEW_MODE_LABEL } from "@/lib/taxonomy";
import type { InterviewMode, Job, ServiceBranch, VeteranProfile } from "@/types/domain";

interface Props {
  profiles: VeteranProfile[];
  /** The company's open roles: the only ones an invite can be sent for. */
  roles: Job[];
  /** Profile id -> ids of roles this employer account has already invited the veteran to. */
  invited: Record<string, string[]>;
}

type SortKey = "EXPERIENCE" | "NAME";

function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((word) => word.replace(/[^A-Za-z]/g, "").charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join("");
  return letters.toUpperCase() || "V";
}

/** Veterans who published their profile with consent. Filter, then invite one to an open role of your company. */
export function CandidatesBoard({ profiles, roles, invited: initialInvited }: Props) {
  const [query, setQuery] = useState("");
  const [competency, setCompetency] = useState("");
  const [branch, setBranch] = useState<"" | ServiceBranch>("");
  const [sort, setSort] = useState<SortKey>("EXPERIENCE");
  const [invited, setInvited] = useState(initialInvited);
  const [selectedRole, setSelectedRole] = useState<Record<string, string>>({});
  const [modes, setModes] = useState<Record<string, InterviewMode | "">>({});
  const [windows, setWindows] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const competencies = useMemo(
    () => [...new Set(profiles.flatMap((p) => p.competencies))].sort((a, b) => a.localeCompare(b)),
    [profiles],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return profiles
      .filter(
        (p) =>
          (!competency || p.competencies.includes(competency)) &&
          (!branch || p.branch === branch) &&
          (!needle || [p.displayName, p.civilianTitle, p.summary, ...p.competencies].some((t) => t.toLowerCase().includes(needle))),
      )
      .sort((a, b) => (sort === "NAME" ? a.displayName.localeCompare(b.displayName) : b.yearsOfService - a.yearsOfService));
  }, [profiles, query, competency, branch, sort]);

  const filtering = query !== "" || competency !== "" || branch !== "";

  async function invite(profileId: string, jobId: string): Promise<void> {
    setBusyId(profileId);
    setError(null);
    try {
      const mode = modes[profileId];
      const window = (windows[profileId] ?? "").trim();
      await api("/api/applications", {
        method: "POST",
        body: { jobId, veteranId: profileId, ...(mode ? { interviewMode: mode } : {}), ...(window ? { proposedWindow: window } : {}) },
      });
      setInvited((prev) => ({ ...prev, [profileId]: [...(prev[profileId] ?? []), jobId] }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the invite.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {roles.length === 0 ? (
        <p role="status" className="card flex flex-wrap items-center justify-between gap-3 border-amber-dark/50 bg-warn-bg text-sm text-warn-ink">
          <span>You have no open roles yet, so you cannot send invites. Post a role first.</span>
          <Link href="/employer/roles" className="btn-primary min-h-9 px-3 py-1.5">Post a role</Link>
        </p>
      ) : null}

      <section aria-label="Filter candidates" className="card space-y-3 p-4 sm:p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="profile-search" className="field-label">Search</label>
            <input id="profile-search" type="search" className="field" placeholder="Name, title or skill" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div>
            <label htmlFor="competency" className="field-label">Competency</label>
            <select id="competency" className="field" value={competency} onChange={(e) => setCompetency(e.target.value)}>
              <option value="">All competencies</option>
              {competencies.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="branch" className="field-label">Service branch</label>
            <select id="branch" className="field" value={branch} onChange={(e) => setBranch(e.target.value as "" | ServiceBranch)}>
              <option value="">All branches</option>
              {(Object.keys(BRANCH_LABELS) as ServiceBranch[]).map((b) => <option key={b} value={b}>{BRANCH_LABELS[b]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="cand-sort" className="field-label">Sort by</label>
            <select id="cand-sort" className="field" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="EXPERIENCE">Most experience</option>
              <option value="NAME">Name A to Z</option>
            </select>
          </div>
        </div>
        <p role="status" className="flex items-center gap-3 text-sm font-semibold tabular-nums">
          Showing {visible.length} of {profiles.length} consented profiles
          {filtering ? (
            <button type="button" className="font-semibold text-amber-dark hover:underline" onClick={() => { setQuery(""); setCompetency(""); setBranch(""); }}>
              Reset
            </button>
          ) : null}
        </p>
      </section>
      {error ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}

      {visible.length === 0 ? (
        <p className="card max-w-prose text-sm text-slate-ink">
          No published profiles match. Veterans appear here only after they review and approve publishing.
        </p>
      ) : (
        <ul className="space-y-5">
          {visible.map((p) => {
            const jobId = selectedRole[p.id] ?? roles[0]?.id ?? "";
            const alreadyInvited = (invited[p.id] ?? []).includes(jobId);
            const invitedCount = (invited[p.id] ?? []).length;
            return (
              <li key={p.id} className="card overflow-hidden p-0">
                <div className="space-y-4 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-navy text-sm font-bold text-white">{initials(p.displayName)}</span>
                      <div>
                        <h2 className="text-lg font-bold tracking-tight">{p.displayName} · {p.civilianTitle}</h2>
                        <p className="text-sm text-slate-ink">{BRANCH_LABELS[p.branch]} · {CADRE_LABELS[p.cadre].split(" (")[0]}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="badge-muted tabular-nums"><Medal aria-hidden className="size-3.5" />{p.yearsOfService} years of service</span>
                      <span className="badge-ok"><BadgeCheck aria-hidden className="size-3.5" />Veteran-approved profile</span>
                    </div>
                  </div>
                  <p className="max-w-prose text-sm leading-relaxed">{p.summary}</p>
                  <ul className="flex flex-wrap gap-2" aria-label="Civilian competencies">
                    {p.competencies.map((c) => <li key={c} className="chip">{c}</li>)}
                  </ul>
                  <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed marker:text-ink">
                    {p.bullets.slice(0, 3).map((b) => <li key={b}>{b}</li>)}
                  </ul>
                </div>

                <div className="flex flex-wrap items-end gap-3 border-t border-line bg-surface-muted px-5 py-4 sm:px-6">
                  <div className="min-w-64 flex-1">
                    <label htmlFor={`job-${p.id}`} className="field-label">Interview for role</label>
                    <select id={`job-${p.id}`} className="field" disabled={roles.length === 0} value={jobId} onChange={(e) => setSelectedRole((s) => ({ ...s, [p.id]: e.target.value }))}>
                      {roles.length === 0 ? <option value="">No open roles</option> : null}
                      {roles.map((j) => <option key={j.id} value={j.id}>{j.title} · {j.location}</option>)}
                    </select>
                  </div>
                  <div className="min-w-40">
                    <label htmlFor={`mode-${p.id}`} className="field-label">Interview mode</label>
                    <select id={`mode-${p.id}`} className="field" value={modes[p.id] ?? ""} onChange={(e) => setModes((m) => ({ ...m, [p.id]: e.target.value as InterviewMode | "" }))}>
                      <option value="">Not set</option>
                      {INTERVIEW_MODES.map((m) => <option key={m} value={m}>{INTERVIEW_MODE_LABEL[m]}</option>)}
                    </select>
                  </div>
                  <div className="min-w-56 flex-1">
                    <label htmlFor={`window-${p.id}`} className="field-label">Proposed window</label>
                    <input
                      id={`window-${p.id}`}
                      className="field"
                      maxLength={80}
                      placeholder="e.g., Next Tue–Thu, 11:00–13:00 IST"
                      value={windows[p.id] ?? ""}
                      aria-invalid={!scanForSensitiveContent(windows[p.id] ?? "").safe}
                      onChange={(e) => setWindows((w) => ({ ...w, [p.id]: e.target.value }))}
                    />
                    {!scanForSensitiveContent(windows[p.id] ?? "").safe ? (
                      <p role="alert" className="mt-1 text-xs font-medium text-danger-ink">Use only a day and time range, with no names, places or numbers.</p>
                    ) : null}
                  </div>
                  <button type="button" className="btn-primary" disabled={alreadyInvited || busyId === p.id || !jobId || !scanForSensitiveContent(windows[p.id] ?? "").safe} onClick={() => invite(p.id, jobId)}>
                    <CalendarCheck aria-hidden className="size-4" />
                    {alreadyInvited ? "Invite sent" : "Send interview invite"}
                  </button>
                  {invitedCount > 0 ? <span className="badge-ok tabular-nums">Invited to {invitedCount} {invitedCount === 1 ? "role" : "roles"}</span> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
