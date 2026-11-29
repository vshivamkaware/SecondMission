"use client";

import { Clock, GraduationCap } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { CADRE_LABELS } from "@/lib/taxonomy";
import type { MatchesResponse } from "@/types/api";
import type { CadreLevel, ReskillingCourse } from "@/types/domain";
import { ProvenanceBadge } from "./ProvenanceBadge";

interface Props {
  data: MatchesResponse;
  cadre: CadreLevel;
  onChanged: () => void;
  /** Course to scroll to and highlight (set when arriving from a job's reskilling bridge). */
  focusCourseId?: string | null;
}

export function ReskillingList({ data, cadre, onChanged, focusCourseId = null }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!focusCourseId) return;
    const card = document.getElementById(`pathway-${focusCourseId}`);
    card?.scrollIntoView({ block: "center" });
    card?.focus({ preventScroll: true });
  }, [focusCourseId]);

  const recommendedIds = new Set(data.courses.map((r) => r.course.id));
  const others = data.catalogue.filter((c) => !recommendedIds.has(c.id));

  async function complete(courseId: string): Promise<void> {
    setBusyId(courseId);
    setError(null);
    try {
      await api("/api/pathways", { method: "PATCH", body: { courseId, status: "COMPLETED" } });
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusyId(null);
    }
  }

  async function start(courseId: string): Promise<void> {
    setBusyId(courseId);
    setError(null);
    try {
      await api("/api/pathways", { method: "POST", body: { courseId } });
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start pathway.");
    } finally {
      setBusyId(null);
    }
  }

  const renderCard = (course: ReskillingCourse, closesSkills: string[], eligible: boolean) => {
    const started = data.startedCourseIds.includes(course.id);
    const enrollment = data.enrollments?.find((e) => e.courseId === course.id);
    return (
      <li
        key={course.id}
        id={`pathway-${course.id}`}
        tabIndex={-1}
        className={`card space-y-3 ${focusCourseId === course.id ? "ring-4 ring-amber-brand" : ""}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{course.title}</h2>
            <p className="flex items-center gap-3 text-sm text-slate-ink">
              <span>{course.provider}</span>
              <span className="inline-flex items-center gap-1"><Clock aria-hidden className="size-4" />{course.durationWeeks} weeks</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-primary" disabled={started || busyId === course.id} onClick={() => start(course.id)}>
              <GraduationCap aria-hidden className="size-4" />
              {started ? "Pathway started" : "Start Pathway"}
            </button>
            {enrollment?.status === "STARTED" ? (
              <button type="button" className="btn-secondary" disabled={busyId === course.id} onClick={() => complete(course.id)}>I completed this</button>
            ) : null}
            {enrollment?.status === "COMPLETED" ? (
              <span className={enrollment.confirmed ? "badge-ok" : "badge-warn"}>{enrollment.confirmed ? "Completion confirmed by the provider" : "You reported this complete"}</span>
            ) : null}
          </div>
        </div>
        {closesSkills.length > 0 ? (
          <div>
            <p className="text-sm font-semibold">Closes your skill gaps</p>
            <ul className="mt-1 flex flex-wrap gap-2">
              {closesSkills.map((s) => (
                <li key={s} className="badge-warn">{s}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <p className="text-sm">
          <span className={`mr-2 ${eligible ? "badge-ok" : "badge-muted"}`}>
            {eligible ? `Open to ${CADRE_LABELS[cadre].split(" (")[0]}` : "Check eligibility for your cadre"}
          </span>
          {course.eligibilityNote}
        </p>
        {course.creditBridge ? (
          <p className={`rounded-lg border px-3 py-2 text-sm leading-relaxed ${cadre === "AGNIVEER" ? "border-ok/50 bg-ok-bg text-ok-ink" : "border-line bg-surface-muted text-slate-ink"}`}>
            <span className="mr-2 badge-ok font-semibold">NSQF · IGNOU credit bridge</span>
            {course.creditBridge}
          </p>
        ) : null}
        <div className="space-y-1">
          {course.postedByProvider ? (
            <p className="text-xs font-semibold text-warn-ink">Posted directly by {course.provider}. Not yet verified by SecondMission, so never pay anyone to enrol.</p>
          ) : (
            <ProvenanceBadge provenance={course} />
          )}
          {course.sourceUrl && /^https?:\/\//.test(course.sourceUrl) ? (
            <p className="text-xs">
              <a
                href={course.sourceUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="font-semibold text-ink underline underline-offset-2 hover:text-amber-dark"
              >
                View official course / portal<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </p>
          ) : null}
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-4">
      <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
        Pathways ranked by how many of your top skill gaps ({data.gapSkills.slice(0, 6).join(", ") || "none"}) they close. DGR resettlement terms change; confirm eligibility with your Zila Sainik Board.
        {cadre === "AGNIVEER" ? " As an Agniveer, look for the NSQF · IGNOU credit bridge on a pathway: it can count towards a diploma or the first year of a degree." : ""}
      </p>
      {error ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}
      <ul className="space-y-4">
        {data.courses.map((r) => renderCard(r.course, r.closesSkills, r.eligibleForCadre))}
      </ul>
      {others.length > 0 ? (
        <>
          <h2 className="pt-2 text-base font-bold">More pathways</h2>
          <ul className="space-y-4">
            {others.map((c) => renderCard(c, [], c.cadres.includes(cadre)))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
