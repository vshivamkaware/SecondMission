"use client";

import { ArrowRight, BadgeCheck, Check, CircleAlert, GraduationCap, Info, MapPin, RotateCcw, Send, Trophy } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "@/lib/client";
import type { MatchesResponse, TrackedApplication } from "@/types/api";
import type { CourseRecommendation, JobMatch } from "@/types/domain";
import { matchesTrackAndTags, type TrackFilter } from "@/lib/job-filters";
import { VETERAN_APPLICATION_LABEL, type ApplicationStatus } from "@/lib/pipeline";
import { INCLUSION_TAGS, ROLE_TRACK_LABEL, describeInterview } from "@/lib/taxonomy";
import { ProvenanceBadge } from "./ProvenanceBadge";

interface Props {
  data: MatchesResponse;
  onChanged: () => void;
  /** Jump to the Reskilling tab, highlighting this course. */
  onViewPathway: (courseId: string) => void;
}

/** A plain-language verdict next to the number, so the score never relies on colour alone. */
function verdict(score: number): { label: string; bar: string } {
  if (score >= 75) return { label: "Strong match", bar: "bg-ok" };
  if (score >= 50) return { label: "Good match", bar: "bg-bar" };
  if (score >= 25) return { label: "Partial match", bar: "bg-slate-500" };
  return { label: "Early match", bar: "bg-slate-400" };
}

type StatusFilter = "ALL" | "OPEN" | "APPLIED" | "INVITED";
type SortKey = "MATCH" | "SALARY" | "TITLE";

/** Lower end of a "14–20" LPA range, for sorting. */
function salaryFloor(range: string): number {
  const n = Number.parseFloat(range);
  return Number.isFinite(n) ? n : 0;
}

export function JobMatchList({ data, onChanged, onViewPathway }: Props) {
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("");
  const [minScore, setMinScore] = useState(0);
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [track, setTrack] = useState<TrackFilter>("ALL");
  const [tags, setTags] = useState<string[]>([]);
  const [sort, setSort] = useState<SortKey>("MATCH");
  const [error, setError] = useState<string | null>(null);

  const sectors = useMemo(() => [...new Set(data.jobs.map((m) => m.job.sector))].sort((a, b) => a.localeCompare(b)), [data.jobs]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const applied = new Set(data.applications.map((a) => a.jobId));
    const invited = new Set(data.invites.map((i) => i.jobId));
    return data.jobs
      .filter((m) => {
        if (needle && ![m.job.title, m.job.employer, m.job.location, m.job.sector].some((t) => t.toLowerCase().includes(needle))) return false;
        if (sector && m.job.sector !== sector) return false;
        if (!matchesTrackAndTags(m.job, track, tags)) return false;
        if (m.scorePercent < minScore) return false;
        if (status === "APPLIED") return applied.has(m.job.id);
        if (status === "INVITED") return invited.has(m.job.id);
        if (status === "OPEN") return !applied.has(m.job.id);
        return true;
      })
      .sort((a, b) =>
        sort === "SALARY"
          ? salaryFloor(b.job.salaryRangeLpa) - salaryFloor(a.job.salaryRangeLpa)
          : sort === "TITLE"
            ? a.job.title.localeCompare(b.job.title)
            : b.scorePercent - a.scorePercent || a.job.title.localeCompare(b.job.title),
      );
  }, [data, query, sector, minScore, status, sort, track, tags]);

  const filtering = query !== "" || sector !== "" || minScore !== 0 || status !== "ALL" || sort !== "MATCH" || track !== "ALL" || tags.length > 0;
  const reset = (): void => {
    setQuery("");
    setSector("");
    setMinScore(0);
    setStatus("ALL");
    setSort("MATCH");
    setTrack("ALL");
    setTags([]);
  };
  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function act(key: string, action: () => Promise<unknown>): Promise<void> {
    setBusyKey(key);
    setError(null);
    try {
      await action();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-5">
      <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
        Match score = share of a role’s required skills you can credibly claim ({data.heldSkills.length} skills evidenced from your profile). No hidden weights.
        Listings are curated demo data, not live job feeds.
      </p>
      {/* Stays in view while the list scrolls, just under the top bar, so filters are never out of reach. */}
      <section aria-label="Filter and sort jobs" className="card space-y-3 p-4 sm:p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2">
            <label htmlFor="job-search" className="field-label">Search</label>
            <input id="job-search" type="search" className="field" placeholder="Role, employer or city" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div>
            <label htmlFor="job-sector" className="field-label">Sector</label>
            <select id="job-sector" className="field" value={sector} onChange={(e) => setSector(e.target.value)}>
              <option value="">All sectors</option>
              {sectors.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="job-score" className="field-label">Minimum match</label>
            <select id="job-score" className="field" value={minScore} onChange={(e) => setMinScore(Number(e.target.value))}>
              <option value={0}>Any match</option>
              <option value={25}>25% or more</option>
              <option value={50}>50% or more</option>
              <option value={75}>75% or more</option>
            </select>
          </div>
          <div>
            <label htmlFor="job-sort" className="field-label">Sort by</label>
            <select id="job-sort" className="field" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="MATCH">Best match</option>
              <option value="SALARY">Highest salary</option>
              <option value="TITLE">Role A to Z</option>
            </select>
          </div>
        </div>
        <div className="space-y-2">
          <div role="group" aria-label="Role track" className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-sm font-semibold">Role track</span>
            {([["ALL", "All"], ["FULL_TIME", "Full-Time"], ["PRE_EXIT_FELLOWSHIP", "Pre-Exit Fellowship (T-180d)"]] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={track === key}
                onClick={() => setTrack(key)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition-colors ${track === key ? "bg-ok-bg font-semibold text-ok-ink ring-ok/40" : "bg-card text-slate-ink ring-line hover:text-ink"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Inclusion tracks" className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-sm font-semibold">Inclusion</span>
            {INCLUSION_TAGS.map((tag) => {
              const on = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTags((t) => (on ? t.filter((x) => x !== tag) : [...t, tag]))}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition-colors ${on ? "bg-ok-bg font-semibold text-ok-ink ring-ok/40" : "bg-card text-slate-ink ring-line hover:text-ink"}`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Application status" className="flex flex-wrap gap-1.5">
            {([["ALL", "All"], ["OPEN", "Not applied"], ["APPLIED", "Applied"], ["INVITED", "Invited to interview"]] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={status === key}
                onClick={() => setStatus(key)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition-colors ${status === key ? "bg-ok-bg font-semibold text-ok-ink ring-ok/40" : "bg-card text-slate-ink ring-line hover:text-ink"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <p role="status" className="flex items-center gap-3 text-sm font-semibold tabular-nums">
            Showing {visible.length} of {data.jobs.length} jobs
            {filtering ? (
              <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-sm font-semibold text-amber-dark hover:underline">
                <RotateCcw aria-hidden className="size-3.5" /> Reset
              </button>
            ) : null}
          </p>
        </div>
      </section>
      {error ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}
      {visible.length === 0 ? (
        <p className="card max-w-prose text-sm text-slate-ink">No jobs match these filters. Try a lower minimum match or press Reset.</p>
      ) : null}
      <ul className="space-y-5">
        {visible.map((match) => (
          <JobCard
            key={match.job.id}
            match={match}
            applicationId={data.applications.find((a) => a.jobId === match.job.id)?.id}
            applicationStatus={data.applications.find((a) => a.jobId === match.job.id)?.status as ApplicationStatus | undefined}
            invite={data.invites.find((i) => i.jobId === match.job.id)}
            placed={[...data.applications, ...data.invites].some((a) => a.jobId === match.job.id && a.status === "PLACED")}
            invited={data.invites.some((i) => i.jobId === match.job.id)}
            bridge={data.jobBridges[match.job.id] ?? []}
            startedCourseIds={data.startedCourseIds}
            busyKey={busyKey}
            onApply={() => act(`apply-${match.job.id}`, () => api("/api/applications", { method: "POST", body: { jobId: match.job.id } }))}
            onPlaced={(id) => act(`placed-${match.job.id}`, () => api("/api/applications", { method: "PATCH", body: { applicationId: id, status: "PLACED" } }))}
            onRespond={(id, status) => act(`respond-${match.job.id}`, () => api("/api/applications", { method: "PATCH", body: { applicationId: id, status } }))}
            onBlock={(id, report) => act(`respond-${match.job.id}`, () => api("/api/invites/block", { method: "POST", body: { applicationId: id, report } }))}
            onStart={(courseId) => act(`start-${courseId}`, () => api("/api/pathways", { method: "POST", body: { courseId } }))}
            onViewPathway={onViewPathway}
          />
        ))}
      </ul>
    </div>
  );
}

interface CardProps {
  match: JobMatch;
  applicationId: number | undefined;
  applicationStatus: ApplicationStatus | undefined;
  /** The employer invite for this job, if any. */
  invite: TrackedApplication | undefined;
  placed: boolean;
  invited: boolean;
  bridge: CourseRecommendation[];
  startedCourseIds: string[];
  busyKey: string | null;
  onApply: () => void;
  onPlaced: (applicationId: number) => void;
  onRespond: (applicationId: number, status: "ACCEPTED" | "DECLINED") => void;
  onBlock: (applicationId: number, report: boolean) => void;
  onStart: (courseId: string) => void;
  onViewPathway: (courseId: string) => void;
}

function JobCard({ match, applicationId, applicationStatus, invite, onRespond, onBlock, placed, invited, bridge, startedCourseIds, busyKey, onApply, onPlaced, onStart, onViewPathway }: CardProps) {
  const { job, scorePercent, matchedSkills, missingSkills } = match;
  const applied = applicationId !== undefined;
  const { label: verdictLabel, bar } = verdict(scorePercent);
  return (
    <li className="card space-y-4">
      {/* Band 1: the role and how well the veteran fits it */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold tracking-tight">{job.title}</h2>
          <p className="text-sm text-slate-ink">
            {job.employer} · {job.sector}
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-ink">
            <span className="inline-flex items-center gap-1"><MapPin aria-hidden className="size-4" />{job.location}</span>
            <span className="tabular-nums">{job.roleTrack === "PRE_EXIT_FELLOWSHIP" ? "Stipend " : ""}₹{job.salaryRangeLpa} LPA</span>
            {job.verified ? (
              <span className="badge-ok"><BadgeCheck aria-hidden className="size-3.5" />Verified employer</span>
            ) : null}
          </p>
          {job.roleTrack === "PRE_EXIT_FELLOWSHIP" || job.inclusionTags.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Track and inclusion tags">
              {job.roleTrack === "PRE_EXIT_FELLOWSHIP" ? <li className="badge-warn font-semibold">{ROLE_TRACK_LABEL.PRE_EXIT_FELLOWSHIP} · 12 weeks</li> : null}
              {job.inclusionTags.map((t) => <li key={t} className="badge-muted">{t}</li>)}
            </ul>
          ) : null}
        </div>
        <div className="w-48 shrink-0 text-right sm:w-56">
          <p className="text-3xl font-bold tracking-tight tabular-nums">
            {scorePercent}% <span className="text-sm font-semibold text-slate-ink">match</span>
          </p>
          <div role="progressbar" aria-label={`${job.title} match`} aria-valuenow={scorePercent} aria-valuemin={0} aria-valuemax={100} className="mt-1.5 h-2.5 rounded-full bg-surface-muted ring-1 ring-line">
            <div className={`h-full rounded-full ${bar}`} style={{ width: `${scorePercent}%` }} />
          </div>
          <p className="mt-1.5 whitespace-nowrap text-xs font-semibold text-slate-ink tabular-nums">
            {verdictLabel} · {matchedSkills.length} of {job.requiredSkills.length} skills
          </p>
        </div>
      </div>

      <div className="space-y-1">
        {job.postedByEmployer ? (
          <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-warn-ink">
            <Info aria-hidden className="size-4 shrink-0" />
            <span>Posted directly by {job.employer}. Not yet verified by SecondMission, so never pay anyone to apply.</span>
          </p>
        ) : (
          <ProvenanceBadge provenance={job} />
        )}
        {job.sourceUrl && /^https?:\/\//.test(job.sourceUrl) ? (
          <p className="text-xs">
            <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-ink underline underline-offset-2 hover:text-amber-dark">
              View the original listing<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        ) : null}
      </div>

      {/* Band 2: what matches and what is missing */}
      <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
        <div>
          <p className="text-sm font-bold">Skills you match</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {matchedSkills.length === 0 ? <li className="text-sm text-slate-ink">None yet</li> : null}
            {matchedSkills.map((s) => (
              <li key={s} className="badge-ok"><Check aria-hidden className="size-3" />{s}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-bold">Skill gaps</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {missingSkills.length === 0 ? <li className="text-sm text-slate-ink">No gaps — ready to apply</li> : null}
            {missingSkills.map((s) => (
              <li key={s} className="badge-warn"><CircleAlert aria-hidden className="size-3" />{s}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Band 3: close the gap, then apply */}
      {missingSkills.length > 0 ? (
        <section aria-label={`Recommended reskilling bridge for ${job.title}`} className="rounded-xl border-2 border-amber-dark/40 bg-warn-bg p-4">
          <p className="kicker flex items-center gap-1.5"><GraduationCap aria-hidden className="size-4" />Recommended Reskilling Bridge</p>
          <h3 className="mt-1 text-base font-bold tracking-tight">Close Gap with Reskilling</h3>
          {bridge.length === 0 ? (
            <p className="mt-2 text-sm text-slate-ink">No pathway in the catalogue covers these gaps yet. Ask a mentor how they closed them.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {bridge.map(({ course, closesSkills, eligibleForCadre }) => {
                const started = startedCourseIds.includes(course.id);
                return (
                  <li key={course.id} className="space-y-2 rounded-lg border border-line bg-card p-3 text-sm">
                    <p className="font-semibold">{course.title} · {course.durationWeeks} weeks</p>
                    <p className="tabular-nums">
                      Closes {closesSkills.length} of {missingSkills.length} gaps: <span className="font-semibold">{closesSkills.join(", ")}</span>
                    </p>
                    <p className="max-w-prose leading-relaxed">
                      <span className={`mr-2 ${eligibleForCadre ? "badge-ok" : "badge-muted"}`}>
                        {eligibleForCadre ? "Open to your cadre" : "Check eligibility for your cadre"}
                      </span>
                      {course.eligibilityNote}
                    </p>
                    <ProvenanceBadge provenance={course} />
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button type="button" className="btn-primary" disabled={started || busyKey === `start-${course.id}`} onClick={() => onStart(course.id)}>
                        {started ? "Pathway started" : "Start Pathway"}
                      </button>
                      <button type="button" className="btn-ghost" onClick={() => onViewPathway(course.id)}>
                        View in Reskilling <ArrowRight aria-hidden className="size-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <button
          type="button"
          className={missingSkills.length === 0 ? "btn-primary" : "btn-secondary"}
          disabled={applied || busyKey === `apply-${job.id}`}
          onClick={onApply}
        >
          <Send aria-hidden className="size-4" />
          {applied ? "Interest sent" : "Express Interest / Apply"}
        </button>
        {applied && applicationStatus ? (
          <span className={applicationStatus === "DECLINED" ? "badge-muted" : "badge-ok"}>{VETERAN_APPLICATION_LABEL[applicationStatus]}</span>
        ) : null}
        {invited && invite?.status === "SUBMITTED" ? (
          <>
            <span className="badge-ok"><BadgeCheck aria-hidden className="size-3.5" />Interview invite received</span>
            {describeInterview(invite.interviewMode, invite.proposedWindow) ? (
              <span className="badge-muted font-semibold">Interview: {describeInterview(invite.interviewMode, invite.proposedWindow)}</span>
            ) : null}
            <button type="button" className="btn-primary" disabled={busyKey === `respond-${job.id}`} onClick={() => onRespond(invite.id, "ACCEPTED")}>Accept interview</button>
            <button type="button" className="btn-secondary" disabled={busyKey === `respond-${job.id}`} onClick={() => onRespond(invite.id, "DECLINED")}>Decline</button>
            <button type="button" className="btn-ghost text-sm" disabled={busyKey === `respond-${job.id}`} onClick={() => onBlock(invite.id, false)}>Block sender</button>
            <button type="button" className="btn-ghost text-sm text-danger-ink" disabled={busyKey === `respond-${job.id}`} onClick={() => onBlock(invite.id, true)}>Report as spam</button>
          </>
        ) : invited ? (
          <span className={invite?.status === "DECLINED" ? "badge-muted" : "badge-ok"}>
            <BadgeCheck aria-hidden className="size-3.5" />
            {invite?.status === "ACCEPTED" ? `You accepted the interview invite${describeInterview(invite.interviewMode, invite.proposedWindow) ? ` (${describeInterview(invite.interviewMode, invite.proposedWindow)})` : ""}` : invite?.status === "DECLINED" ? "You declined the interview invite" : "Interview invite received"}
          </span>
        ) : null}
        {applied && !placed ? (
          <button type="button" className="btn-secondary" disabled={busyKey === `placed-${job.id}`} onClick={() => onPlaced(applicationId)}>
            <Trophy aria-hidden className="size-4" /> I got this job
          </button>
        ) : null}
        {placed ? <span className="badge-ok"><Trophy aria-hidden className="size-3.5" />Placement reported — congratulations!</span> : null}
      </div>
    </li>
  );
}
