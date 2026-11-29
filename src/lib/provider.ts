import crypto from "node:crypto";
import type { CadreLevel, ReskillingCourse } from "../types/domain";
import { all, count, get, run } from "./db";
import { getCompany } from "./employer";
import { toCourse, type CourseRow } from "./repo";
import { resolveSkillName } from "./skills";
import { CADRE_LABELS } from "./taxonomy";
import type { Parsed } from "./validate";

/**
 * Everything a skilling-provider account works with: the pathways it posts, the veterans who started or finished them,
 * and the completions it confirms. A provider only ever sees its own pathways and the learners on them.
 */

export { getCompany };

export interface PathwayInput {
  title: string;
  durationWeeks: number;
  teachesSkills: string[];
  eligibilityNote: string;
  cadres: CadreLevel[];
}

const PLAIN = /^[\p{L}\p{N} &,.()/+'’:–-]+$/u;

export function parsePathwayInput(body: Record<string, unknown> | undefined): Parsed<PathwayInput> {
  if (!body) return { ok: false, error: "Request body must be a JSON object." };
  const title = typeof body.title === "string" ? body.title.trim().replace(/\s+/g, " ") : "";
  if (title.length < 4 || title.length > 100 || !PLAIN.test(title)) return { ok: false, error: "title must be 4 to 100 plain characters." };

  const weeks = body.durationWeeks;
  if (typeof weeks !== "number" || !Number.isInteger(weeks) || weeks < 1 || weeks > 104) return { ok: false, error: "durationWeeks must be a whole number from 1 to 104." };

  if (!Array.isArray(body.teachesSkills) || body.teachesSkills.length > 10) return { ok: false, error: "teachesSkills must be a list of 1 to 6 known skills." };
  const skills: string[] = [];
  for (const raw of body.teachesSkills) {
    const name = typeof raw === "string" ? resolveSkillName(raw) : undefined;
    if (!name) return { ok: false, error: `Unknown skill: ${String(raw).slice(0, 40)}. Choose from the skill list.` };
    if (!skills.includes(name)) skills.push(name);
  }
  if (skills.length < 1 || skills.length > 6) return { ok: false, error: "teachesSkills must contain 1 to 6 different skills." };

  const note = typeof body.eligibilityNote === "string" ? body.eligibilityNote.trim().replace(/\s+/g, " ") : "";
  if (note.length < 10 || note.length > 300) return { ok: false, error: "eligibilityNote must be 10 to 300 characters." };

  const known = Object.keys(CADRE_LABELS) as CadreLevel[];
  const cadres: CadreLevel[] = [];
  if (!Array.isArray(body.cadres) || body.cadres.length === 0) return { ok: false, error: "cadres must list at least one of OFFICER, JCO, OR, AGNIVEER." };
  for (const c of body.cadres) {
    if (typeof c !== "string" || !known.includes(c as CadreLevel)) return { ok: false, error: `Unknown cadre: ${String(c).slice(0, 20)}.` };
    if (!cadres.includes(c as CadreLevel)) cadres.push(c as CadreLevel);
  }
  return { ok: true, value: { title, durationWeeks: weeks, teachesSkills: skills, eligibilityNote: note, cadres } };
}

export interface ManagedPathway {
  course: ReskillingCourse;
  learners: number;
  completed: number;
  confirmed: number;
}

export function listManagedPathways(userId: string): ManagedPathway[] {
  return all<CourseRow>("SELECT * FROM reskilling_courses WHERE provider_user_id = ? ORDER BY closed, id", userId).map((row) => ({
    course: toCourse(row),
    learners: count("SELECT COUNT(*) AS n FROM enrollments WHERE course_id = ?", row.id),
    completed: count("SELECT COUNT(*) AS n FROM enrollments WHERE course_id = ? AND status = 'COMPLETED'", row.id),
    confirmed: count("SELECT COUNT(*) AS n FROM enrollments WHERE course_id = ? AND confirmed = 1", row.id),
  }));
}

export function getManagedCourse(userId: string, courseId: string): ReskillingCourse | undefined {
  const row = get<CourseRow>("SELECT * FROM reskilling_courses WHERE id = ? AND provider_user_id = ?", courseId, userId);
  return row ? toCourse(row) : undefined;
}

/**
 * Posts a pathway. It is labelled for veterans as provider-posted, not verified by SecondMission, with fee status
 * unverified, so it is never mistaken for a curated, verified listing.
 */
export function createPathway(userId: string, organisation: string, input: PathwayInput): ReskillingCourse {
  const slug = organisation.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 20) || "provider";
  const id = `course-${slug}-${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
  run(
    `INSERT INTO reskilling_courses (id, title, provider, duration_weeks, teaches_skills, eligibility_note, cadres,
       source_type, last_verified_at, zero_fee_verified, provider_user_id, closed)
     VALUES (?,?,?,?,?,?,?,'partner_feed',?,0,?,0)`,
    id,
    input.title,
    organisation,
    input.durationWeeks,
    JSON.stringify(input.teachesSkills),
    input.eligibilityNote,
    JSON.stringify(input.cadres),
    new Date().toISOString().slice(0, 10),
    userId,
  );
  return toCourse(get<CourseRow>("SELECT * FROM reskilling_courses WHERE id = ?", id) as CourseRow);
}

export function setPathwayClosed(userId: string, courseId: string, closed: boolean): boolean {
  return run("UPDATE reskilling_courses SET closed = ? WHERE id = ? AND provider_user_id = ?", closed ? 1 : 0, courseId, userId).changes > 0;
}

export interface Learner {
  enrollmentId: number;
  courseId: string;
  courseTitle: string;
  veteranName: string;
  status: "STARTED" | "COMPLETED";
  confirmed: boolean;
  startedAt: string;
  completedAt: string | null;
}

/** Veterans on this provider's pathways. Only the display name is shown, never the profile. */
export function listLearners(userId: string): Learner[] {
  return all<{ id: number; course_id: string; title: string; display_name: string; status: "STARTED" | "COMPLETED"; confirmed: number; started_at: string; completed_at: string | null }>(
    `SELECT e.id, e.course_id, c.title, p.display_name, e.status, e.confirmed, e.started_at, e.completed_at
     FROM enrollments e
     JOIN reskilling_courses c ON c.id = e.course_id
     JOIN veteran_profiles p ON p.id = e.veteran_id
     WHERE c.provider_user_id = ? ORDER BY e.id DESC`,
    userId,
  ).map((r) => ({
    enrollmentId: Number(r.id),
    courseId: r.course_id,
    courseTitle: r.title,
    veteranName: r.display_name,
    status: r.status,
    confirmed: r.confirmed === 1,
    startedAt: r.started_at,
    completedAt: r.completed_at,
  }));
}

export type ConfirmResult = { ok: true } | { ok: false; status: number; error: string };

/** The provider confirms a completion the veteran reported. Only completed enrollments on the provider's own pathways. */
export function confirmCompletion(userId: string, enrollmentId: number): ConfirmResult {
  const row = get<{ status: string; confirmed: number }>(
    `SELECT e.status, e.confirmed FROM enrollments e JOIN reskilling_courses c ON c.id = e.course_id WHERE e.id = ? AND c.provider_user_id = ?`,
    enrollmentId,
    userId,
  );
  if (!row) return { ok: false, status: 404, error: "Learner not found on your pathways." };
  if (row.status !== "COMPLETED") return { ok: false, status: 409, error: "The learner has not reported a completion yet." };
  if (row.confirmed === 0) run("UPDATE enrollments SET confirmed = 1 WHERE id = ?", enrollmentId);
  return { ok: true };
}

export interface ProviderDashboard {
  organisation: string;
  pathways: { open: number; closed: number };
  learners: { total: number; completed: number; confirmed: number; completionRate: number };
  topPathways: { title: string; learners: number; completed: number }[];
  recent: { at: string; text: string }[];
}

export function buildProviderDashboard(userId: string, organisation: string): ProviderDashboard {
  const pathways = listManagedPathways(userId);
  const learners = listLearners(userId);
  const completed = learners.filter((l) => l.status === "COMPLETED").length;
  const recent = learners
    .flatMap((l) => [
      { at: l.startedAt, text: `${l.veteranName} started ${l.courseTitle}` },
      ...(l.completedAt ? [{ at: l.completedAt, text: `${l.veteranName} reported completing ${l.courseTitle}${l.confirmed ? " (confirmed)" : ""}` }] : []),
    ])
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);
  return {
    organisation,
    pathways: { open: pathways.filter((p) => !p.course.closed).length, closed: pathways.filter((p) => p.course.closed).length },
    learners: {
      total: learners.length,
      completed,
      confirmed: learners.filter((l) => l.confirmed).length,
      completionRate: learners.length === 0 ? 0 : Math.round((completed / learners.length) * 100),
    },
    topPathways: [...pathways].sort((a, b) => b.learners - a.learners).slice(0, 3).map((p) => ({ title: p.course.title, learners: p.learners, completed: p.completed })),
    recent,
  };
}
