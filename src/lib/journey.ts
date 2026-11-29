import type { MatchesResponse } from "../types/api";
import type { VeteranProfile } from "../types/domain";

/**
 * The veteran's transition journey: a readiness score, a path of milestones and a shelf of badges.
 * Pure: everything is derived from the saved profile, the /api/matches response and the family checklist, so the
 * numbers can always be explained. `matches` is null while loading; milestones that need it then count as not done.
 */

export interface JourneyInput {
  profile: Pick<VeteranProfile, "civilianTitle" | "summary" | "bullets" | "competencies" | "status">;
  matches: MatchesResponse | null;
  family: { done: number; total: number };
}

export interface Milestone {
  id: "translate" | "polish" | "publish" | "apply" | "learn" | "mentor" | "family";
  label: string;
  detail: string;
  href: string;
  action: string;
  done: boolean;
  /** Share of the readiness score this milestone is worth. The weights add up to 100. */
  weight: number;
}

export interface Badge {
  id: string;
  label: string;
  detail: string;
  earned: boolean;
}

export interface Journey {
  /** 0 to 100. */
  score: number;
  stage: string;
  milestones: Milestone[];
  badges: Badge[];
  /** The next one or two milestones still to do, in path order. */
  next: Milestone[];
}

export function stageFor(score: number): string {
  if (score >= 100) return "Mission ready";
  if (score >= 75) return "Nearly there";
  if (score >= 50) return "Job-ready";
  if (score >= 25) return "Building momentum";
  return "Just starting";
}

export function buildJourney({ profile, matches, family }: JourneyInput): Journey {
  const translated = Boolean(profile.civilianTitle) && profile.bullets.length > 0;
  const polished = profile.summary.trim().length >= 40 && profile.bullets.length >= 3 && profile.competencies.length >= 3;
  const published = profile.status === "PUBLISHED";
  const applied = (matches?.applications.length ?? 0) > 0;
  const learning = (matches?.startedCourseIds.length ?? 0) > 0;
  const mentored = (matches?.requestedMentorIds.length ?? 0) > 0;
  const familyReady = family.total > 0 && family.done >= 2;

  const milestones: Milestone[] = [
    { id: "translate", label: "Translate your service skills", detail: "Turn non-sensitive tasks into civilian competencies.", href: "/translator", action: "Open the translator", done: translated, weight: 20 },
    { id: "polish", label: "Polish your resume", detail: "A clear summary, three strong bullets and three skills.", href: "/resume", action: "Edit your resume", done: polished, weight: 10 },
    { id: "publish", label: "Publish with consent", detail: "Let verified employers find you, only when you say so.", href: "/resume", action: "Review and publish", done: published, weight: 25 },
    { id: "apply", label: "Apply to a matching role", detail: "See exactly which skills each job needs.", href: "/jobs", action: "Browse matches", done: applied, weight: 15 },
    { id: "learn", label: "Start a reskilling pathway", detail: "Close a skill gap with a course that fits your cadre.", href: "/reskilling", action: "Pick a pathway", done: learning, weight: 10 },
    { id: "mentor", label: "Meet a mentor", detail: "Ask someone who made a similar move for a session.", href: "/mentors", action: "Find a mentor", done: mentored, weight: 10 },
    { id: "family", label: "Plan the family move", detail: "Tick off your first two checklist steps.", href: "/family-hub", action: "Open the checklist", done: familyReady, weight: 10 },
  ];

  const score = milestones.reduce((sum, m) => sum + (m.done ? m.weight : 0), 0);
  const noticed = Boolean(matches && (matches.invites.length > 0 || matches.applications.some((x) => x.status === "SHORTLISTED" || x.status === "INTERVIEW")));

  const badges: Badge[] = [
    { id: "first-translation", label: "First translation", detail: "Turned service into civilian skills", earned: translated },
    { id: "consent-champion", label: "Consent champion", detail: "Published your profile on your terms", earned: published },
    { id: "applicant", label: "Applicant", detail: "Applied to a verified role", earned: applied },
    { id: "learner", label: "Learner", detail: "Started a reskilling pathway", earned: learning },
    { id: "connected", label: "Connected", detail: "Asked a mentor for a session", earned: mentored },
    { id: "family-ready", label: "Family ready", detail: "Started the family checklist", earned: familyReady },
    { id: "noticed", label: "Noticed", detail: "An employer invited or shortlisted you", earned: noticed },
  ];

  return { score, stage: stageFor(score), milestones, badges, next: milestones.filter((m) => !m.done).slice(0, 2) };
}
