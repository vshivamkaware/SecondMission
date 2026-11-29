"use client";

import { ArrowRight, BadgeCheck, Check, CircleAlert, MapPin, Send, Trophy } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/client";
import type { MatchesResponse } from "@/types/api";
import type { CourseRecommendation, JobMatch } from "@/types/domain";
import { ProvenanceBadge } from "./ProvenanceBadge";

interface Props {
  data: MatchesResponse;
  onChanged: () => void;
  /** Jump to the Reskilling tab, highlighting this course. */
  onViewPathway: (courseId: string) => void;
}

export function JobMatchList({ data, onChanged, onViewPathway }: Props) {
  const [error, setError] = useState<string | null>(null);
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
    <div className="space-y-4">
      <p className="text-sm text-slate-ink">
        Match score = share of a role’s required skills you can credibly claim ({data.heldSkills.length} skills evidenced from your profile). No hidden weights.
        Listings are curated demo data, not live job feeds.
      </p>
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-900">{error}</p> : null}
      <ul className="space-y-4">
        {data.jobs.map((match) => (
          <JobCard
            key={match.job.id}
            match={match}
            applicationId={data.applications.find((a) => a.jobId === match.job.id)?.id}
            placed={[...data.applications, ...data.invites].some((a) => a.jobId === match.job.id && a.status === "PLACED")}
            invited={data.invites.some((i) => i.jobId === match.job.id)}
            bridge={data.jobBridges[match.job.id] ?? []}
            startedCourseIds={data.startedCourseIds}
            busyKey={busyKey}
            onApply={() => act(`apply-${match.job.id}`, () => api("veteran", "/api/applications", { method: "POST", body: { jobId: match.job.id } }))}
            onPlaced={(id) => act(`placed-${match.job.id}`, () => api("veteran", "/api/applications", { method: "PATCH", body: { applicationId: id, status: "PLACED" } }))}
            onStart={(courseId) => act(`start-${courseId}`, () => api("veteran", "/api/pathways", { method: "POST", body: { courseId } }))}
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
  placed: boolean;
  invited: boolean;
  bridge: CourseRecommendation[];
  startedCourseIds: string[];
  busyKey: string | null;
  onApply: () => void;
  onPlaced: (applicationId: number) => void;
  onStart: (courseId: string) => void;
  onViewPathway: (courseId: string) => void;
}

function JobCard({ match, applicationId, placed, invited, bridge, startedCourseIds, busyKey, onApply, onPlaced, onStart, onViewPathway }: CardProps) {
  const { job, scorePercent, matchedSkills, missingSkills } = match;
  const applied = applicationId !== undefined;
  return (
    <li className="card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{job.title}</h2>
          <p className="text-sm text-slate-ink">
            {job.employer} · {job.sector}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-ink">
            <span className="inline-flex items-center gap-1"><MapPin aria-hidden className="size-4" />{job.location}</span>
            <span>₹{job.salaryRangeLpa} LPA</span>
            {job.verified ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-800"><BadgeCheck aria-hidden className="size-4" />Verified employer</span>
            ) : null}
          </p>
        </div>
        <div className="min-w-40 text-right">
          <p className="text-2xl font-bold">{scorePercent}% <span className="text-sm font-semibold text-slate-ink">match</span></p>
          <div role="progressbar" aria-label={`${job.title} match`} aria-valuenow={scorePercent} aria-valuemin={0} aria-valuemax={100} className="mt-1 h-2 rounded-full bg-slate-200">
            <div className="h-2 rounded-full bg-amber-dark" style={{ width: `${scorePercent}%` }} />
          </div>
          <p className="mt-1 text-xs text-slate-ink">{matchedSkills.length} of {job.requiredSkills.length} required skills</p>
        </div>
      </div>

      <ProvenanceBadge provenance={job} />
      {job.sourceUrl && /^https?:\/\//.test(job.sourceUrl) ? (
        <p className="text-xs">
          <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-navy underline underline-offset-2 hover:text-amber-dark">
            View the original listing<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className="text-sm font-semibold">Skills you match</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {matchedSkills.length === 0 ? <li className="text-sm text-slate-ink">None yet</li> : null}
            {matchedSkills.map((s) => (
              <li key={s} className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-900"><Check aria-hidden className="size-3" />{s}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">Skill gaps</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {missingSkills.length === 0 ? <li className="text-sm text-slate-ink">No gaps — ready to apply</li> : null}
            {missingSkills.map((s) => (
              <li key={s} className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-950 ring-1 ring-amber-dark"><CircleAlert aria-hidden className="size-3" />{s}</li>
            ))}
          </ul>
        </div>
      </div>

      {missingSkills.length > 0 ? (
        <section aria-label={`Recommended reskilling bridge for ${job.title}`} className="rounded-lg bg-slate-50 p-3">
          <h3 className="text-sm font-bold">Recommended Reskilling Bridge</h3>
          {bridge.length === 0 ? (
            <p className="mt-1 text-sm text-slate-ink">No pathway in the catalogue covers these gaps yet. Ask a mentor how they closed them.</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {bridge.map(({ course, closesSkills, eligibleForCadre }) => {
                const started = startedCourseIds.includes(course.id);
                return (
                  <li key={course.id} className="space-y-1 text-sm">
                    <p className="font-semibold">{course.title} · {course.durationWeeks} weeks</p>
                    <p>
                      Closes {closesSkills.length} of {missingSkills.length} gaps: <span className="font-semibold">{closesSkills.join(", ")}</span>
                    </p>
                    <p>
                      <span className={`mr-2 rounded px-2 py-0.5 text-xs font-bold ${eligibleForCadre ? "bg-emerald-100 text-emerald-900" : "bg-slate-200 text-navy"}`}>
                        {eligibleForCadre ? "Open to your cadre" : "Check eligibility for your cadre"}
                      </span>
                      {course.eligibilityNote}
                    </p>
                    <ProvenanceBadge provenance={course} />
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button type="button" className="btn-primary" disabled={started || busyKey === `start-${course.id}`} onClick={() => onStart(course.id)}>
                        {started ? "Pathway started" : "Start Pathway"}
                      </button>
                      <button type="button" className="btn-secondary" onClick={() => onViewPathway(course.id)}>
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

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" disabled={applied || busyKey === `apply-${job.id}`} onClick={onApply}>
          <Send aria-hidden className="size-4" />
          {applied ? "Interest sent" : "Express Interest / Apply"}
        </button>
        {invited ? <span className="text-sm font-semibold text-emerald-800">Interview invite received</span> : null}
        {applied && !placed ? (
          <button type="button" className="btn-secondary" disabled={busyKey === `placed-${job.id}`} onClick={() => onPlaced(applicationId)}>
            <Trophy aria-hidden className="size-4" /> I got this job
          </button>
        ) : null}
        {placed ? <span className="text-sm font-semibold text-emerald-800">Placement reported — congratulations!</span> : null}
      </div>
    </li>
  );
}
