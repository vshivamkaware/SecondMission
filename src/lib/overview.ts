import type { MatchesResponse } from "../types/api";
import type { VeteranProfile } from "../types/domain";

export type OverviewStatId = "profile" | "skills" | "match" | "actions";

export interface OverviewStat {
  id: OverviewStatId;
  label: string;
  value: string;
  caption: string;
}

const PLACEHOLDER = "—";

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/**
 * The four headline numbers at the top of the Veteran Workspace. Pure: every figure comes from the saved
 * profile and the /api/matches response, so the strip always agrees with the tabs below it.
 * `matches` is null while loading or after a failure; the strip then shows placeholders, never invented numbers.
 */
export function buildOverview(profile: Pick<VeteranProfile, "status">, matches: MatchesResponse | null): OverviewStat[] {
  const published = profile.status === "PUBLISHED";
  const stats: OverviewStat[] = [
    {
      id: "profile",
      label: "Profile",
      value: published ? "Published" : "Draft",
      caption: published ? "Visible to verified employers" : "Private to you until you consent",
    },
  ];

  if (!matches) {
    return [
      ...stats,
      { id: "skills", label: "Skills evidenced", value: PLACEHOLDER, caption: "Loading your matches" },
      { id: "match", label: "Best job match", value: PLACEHOLDER, caption: "Loading your matches" },
      { id: "actions", label: "Actions taken", value: PLACEHOLDER, caption: "Loading your matches" },
    ];
  }

  const best = matches.jobs[0];
  const applied = matches.applications.length;
  const pathways = matches.startedCourseIds.length;
  const intros = matches.requestedMentorIds.length;

  stats.push(
    {
      id: "skills",
      label: "Skills evidenced",
      value: String(matches.heldSkills.length),
      caption: matches.gapSkills.length > 0 ? `${plural(matches.gapSkills.length, "gap skill", "gap skills")} to close` : "No gap skills",
    },
    {
      id: "match",
      label: "Best job match",
      value: best ? `${best.scorePercent}%` : PLACEHOLDER,
      caption: best ? `${best.job.title}, ${best.job.employer}` : "No jobs to match yet",
    },
    {
      id: "actions",
      label: "Actions taken",
      value: String(applied + pathways + intros),
      caption: `${applied} applied · ${plural(pathways, "pathway", "pathways")} · ${plural(intros, "mentor intro", "mentor intros")}`,
    },
  );
  return stats;
}
