"use client";

import { BadgeCheck, Check, CircleAlert, MapPin, Send, Trophy } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/client";
import type { MatchesResponse } from "@/types/api";
import type { JobMatch, ReskillingCourse } from "@/types/domain";
import { ProvenanceBadge } from "./ProvenanceBadge";

interface Props {
  data: MatchesResponse;
  onChanged: () => void;
}

export function JobMatchList({ data, onChanged }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const courseById = new Map<string, ReskillingCourse>(data.catalogue.map((c) => [c.id, c]));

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
            courses={(data.jobCourseIds[match.job.id] ?? []).slice(0, 2).map((id) => courseById.get(id)).filter((c): c is ReskillingCourse => c !== undefined)}
            startedCourseIds={data.startedCourseIds}
            busyKey={busyKey}
            onApply={() => act(`apply-${match.job.id}`, () => api("veteran", "/api/applications", { method: "POST", body: { jobId: match.job.id } }))}
            onPlaced={(id) => act(`placed-${match.job.id}`, () => api("veteran", "/api/applications", { method: "PATCH", body: { applicationId: id, status: "PLACED" } }))}
            onStart={(courseId) => act(`start-${courseId}`, () => api("veteran", "/api/pathways", { method: "POST", body: { courseId } }))}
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
  courses: ReskillingCourse[];
  startedCourseIds: string[];
  busyKey: string | null;
  onApply: () => void;
  onPlaced: (applicationId: number) => void;
  onStart: (courseId: string) => void;
}

function JobCard({ match, applicationId, placed, invited, courses, startedCourseIds, busyKey, onApply, onPlaced, onStart }: CardProps) {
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

      {courses.length > 0 ? (
        <div className="rounded-lg bg-slate-50 p-3">
          <p className="text-sm font-semibold">Close these gaps</p>
          <ul className="mt-2 space-y-2">
            {courses.map((c) => {
              const started = startedCourseIds.includes(c.id);
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>{c.title} · {c.durationWeeks} weeks</span>
                  <button type="button" className="btn-secondary" disabled={started || busyKey === `start-${c.id}`} onClick={() => onStart(c.id)}>
                    {started ? "Pathway started" : "Start Pathway"}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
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
