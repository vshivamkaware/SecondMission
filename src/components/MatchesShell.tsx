"use client";

import { Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import type { CadreLevel } from "@/types/domain";
import { JobMatchList } from "./JobMatchList";
import { MentorList } from "./MentorList";
import { ReskillingList } from "./ReskillingList";
import { useMatches } from "./useMatches";

export function MatchesShell({
  view,
  cadre,
  refreshKey,
}: {
  view: "jobs" | "courses" | "mentors";
  cadre: CadreLevel;
  refreshKey: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const focusCourseId = view === "courses" ? searchParams.get("course") : null;
  const matches = useMatches(refreshKey);

  if (matches.loading) {
    return (
      <p role="status" className="flex min-h-[50vh] items-start gap-2 text-sm text-slate-ink">
        <Loader2 aria-hidden className="size-4 animate-spin" /> Loading your matches…
      </p>
    );
  }

  if (matches.error || !matches.data) {
    return (
      <div role="alert" className="card flex flex-wrap items-center gap-3">
        <p className="text-sm font-medium text-danger-ink">{matches.error ?? "Matches are unavailable."}</p>
        <button type="button" className="btn-secondary" onClick={matches.reload}>Retry</button>
      </div>
    );
  }

  if (view === "jobs") {
    return (
      <JobMatchList
        data={matches.data}
        onChanged={matches.reload}
        onViewPathway={(courseId) => router.push(`/reskilling?course=${encodeURIComponent(courseId)}`)}
      />
    );
  }
  if (view === "courses") {
    return <ReskillingList data={matches.data} cadre={cadre} onChanged={matches.reload} focusCourseId={focusCourseId} />;
  }
  return <MentorList data={matches.data} onChanged={matches.reload} />;
}
