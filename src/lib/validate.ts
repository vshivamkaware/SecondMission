import type { CadreLevel, CivilianRoleFamilyId, InterviewMode, MentorSessionType, RoleFamilyId, RoleTrack, ServiceBranch, TranslatorInput } from "../types/domain";
import { resolveSkillName } from "./skills";
import { AGNIVEER_MAX_YEARS, BRANCH_LABELS, CADRE_LABELS, CIVILIAN_FAMILIES, INCLUSION_TAGS, INTERVIEW_MODES, ROLE_FAMILIES, ROLE_TRACKS, SESSION_TYPES, TASKS } from "./taxonomy";

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const MAX_TEXT = 2000;
const MAX_LIST = 20;
const MAX_ITEM = 400;

type Obj = Record<string, unknown>;

export function asObject(body: unknown): Obj | undefined {
  return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Obj) : undefined;
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

function text(value: unknown, max: number, required: boolean): string | undefined {
  if (value === undefined || value === null) return required ? undefined : "";
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed.length > max || (required && trimmed.length === 0)) return undefined;
  return trimmed;
}

function stringList(value: unknown, maxItems: number, maxLength: number): string[] | undefined {
  if (!Array.isArray(value) || value.length > maxItems) return undefined;
  const items: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string" || entry.length > maxLength) return undefined;
    const trimmed = entry.trim();
    if (trimmed) items.push(trimmed);
  }
  return items;
}

export function parseTranslatorInput(body: unknown): Parsed<TranslatorInput> {
  const o = asObject(body);
  if (!o) return { ok: false, error: "Request body must be a JSON object." };

  const branch = enumValue(o.branch, Object.keys(BRANCH_LABELS) as ServiceBranch[]);
  if (!branch) return { ok: false, error: "branch must be ARMY, NAVY or AIR_FORCE." };
  const cadre = enumValue(o.cadre, Object.keys(CADRE_LABELS) as CadreLevel[]);
  if (!cadre) return { ok: false, error: "cadre must be OFFICER, JCO, OR or AGNIVEER." };
  const roleFamily = enumValue(o.roleFamily, Object.keys(ROLE_FAMILIES) as RoleFamilyId[]);
  if (!roleFamily) return { ok: false, error: "roleFamily is not a recognised role family." };

  const years = o.yearsOfService;
  if (typeof years !== "number" || !Number.isInteger(years) || years < 0 || years > 45) {
    return { ok: false, error: "yearsOfService must be a whole number from 0 to 45." };
  }
  if (cadre === "AGNIVEER" && years > AGNIVEER_MAX_YEARS) {
    return { ok: false, error: `An Agniveer serves a ${AGNIVEER_MAX_YEARS}-year term, so yearsOfService must be ${AGNIVEER_MAX_YEARS} or less.` };
  }

  // Every known task may be selected, so the cap is the catalogue size (not the generic list limit).
  const taskIds = stringList(o.taskIds ?? [], TASKS.length, 40);
  const knownTasks = new Set(TASKS.map((t) => t.id));
  if (!taskIds || taskIds.some((id) => !knownTasks.has(id))) {
    return { ok: false, error: "taskIds must be a list of known task ids." };
  }

  const accomplishments = text(o.accomplishments, MAX_TEXT, false);
  if (accomplishments === undefined) {
    return { ok: false, error: `accomplishments must be text up to ${MAX_TEXT} characters.` };
  }

  return {
    ok: true,
    value: { branch, cadre, roleFamily, yearsOfService: years, taskIds: [...new Set(taskIds)], accomplishments },
  };
}

export interface ProfileDraftInput extends Omit<TranslatorInput, "accomplishments"> {
  displayName: string;
  civilianTitle: string;
  summary: string;
  competencies: string[];
  bullets: string[];
}

export function parseProfileDraft(body: unknown): Parsed<ProfileDraftInput> {
  const o = asObject(body);
  if (!o) return { ok: false, error: "Request body must be a JSON object." };

  const base = parseTranslatorInput({ ...o, accomplishments: "" });
  if (!base.ok) return base;

  const displayName = text(o.displayName, 60, true);
  if (!displayName) return { ok: false, error: "displayName is required (max 60 characters)." };
  const civilianTitle = text(o.civilianTitle, 120, true);
  if (!civilianTitle) return { ok: false, error: "civilianTitle is required (max 120 characters)." };
  const summary = text(o.summary, MAX_TEXT, true);
  if (!summary) return { ok: false, error: "summary is required." };
  const competencies = stringList(o.competencies, MAX_LIST, 120);
  if (!competencies) return { ok: false, error: "competencies must be a list of short strings." };
  const bullets = stringList(o.bullets, MAX_LIST, MAX_ITEM);
  if (!bullets) return { ok: false, error: "bullets must be a list of strings." };

  const { branch, cadre, roleFamily, yearsOfService, taskIds } = base.value;
  return {
    ok: true,
    value: { branch, cadre, roleFamily, yearsOfService, taskIds, displayName, civilianTitle, summary, competencies, bullets },
  };
}

export function parseMessage(value: unknown): string | undefined {
  return text(value, 500, false);
}

/** Missing means a plain career chat; anything that is not one of the four session types is invalid. */
export function parseSessionType(value: unknown): Parsed<MentorSessionType> {
  if (value === undefined || value === null) return { ok: true, value: "CAREER_CHAT" };
  const type = enumValue(value, [...SESSION_TYPES]);
  return type ? { ok: true, value: type } : { ok: false, error: "sessionType must be CAREER_CHAT, MOCK_INTERVIEW, RESUME_REVIEW or ONBOARDING_BUDDY." };
}

export function parseId(value: unknown): string | undefined {
  return typeof value === "string" && /^[a-z0-9-]{3,64}$/.test(value) ? value : undefined;
}

// ---------- employer roles ----------

/** Industries an employer can post a role under (same values the curated listings use). */
export const SECTORS = [
  "E-commerce",
  "Logistics",
  "Manufacturing",
  "Automotive",
  "IT Services",
  "Banking",
  "Aviation",
  "Aerospace",
  "Steel & Mining",
  "Real Estate Services",
  "Infrastructure",
  "Healthcare",
  "FMCG Manufacturing",
  "Other",
] as const;

export interface RoleInput {
  title: string;
  location: string;
  sector: string;
  familyId: CivilianRoleFamilyId;
  requiredSkills: string[];
  /** Lakh rupees per annum, normalised to "low–high". */
  salaryRangeLpa: string;
  roleTrack: RoleTrack;
  inclusionTags: string[];
}

const PLAIN_TEXT = /^[\p{L}\p{N} &,.()/+'’-]+$/u;

export function parseRoleInput(body: unknown): Parsed<RoleInput> {
  const o = asObject(body);
  if (!o) return { ok: false, error: "Request body must be a JSON object." };

  const title = text(o.title, 80, true);
  if (!title || title.length < 3 || !PLAIN_TEXT.test(title)) return { ok: false, error: "title must be 3 to 80 plain characters." };
  const location = text(o.location, 60, true);
  if (!location || location.length < 2 || !PLAIN_TEXT.test(location)) return { ok: false, error: "location must be 2 to 60 plain characters." };
  const sector = typeof o.sector === "string" ? (SECTORS as readonly string[]).find((x) => x === o.sector) : undefined;
  if (!sector) return { ok: false, error: "sector must be one of the listed sectors." };
  const familyId = enumValue(o.familyId, Object.keys(CIVILIAN_FAMILIES) as CivilianRoleFamilyId[]);
  if (!familyId) return { ok: false, error: "familyId is not a recognised civilian role family." };

  if (!Array.isArray(o.requiredSkills) || o.requiredSkills.length > 12) {
    return { ok: false, error: "requiredSkills must be a list of 3 to 8 known skills." };
  }
  const skills: string[] = [];
  for (const raw of o.requiredSkills) {
    const name = typeof raw === "string" ? resolveSkillName(raw) : undefined;
    if (!name) return { ok: false, error: `Unknown skill: ${String(raw).slice(0, 40)}. Choose from the skill list.` };
    if (!skills.includes(name)) skills.push(name);
  }
  if (skills.length < 3 || skills.length > 8) return { ok: false, error: "requiredSkills must contain 3 to 8 different skills." };

  const range = typeof o.salaryRangeLpa === "string" ? /^(\d{1,3})\s*[-–]\s*(\d{1,3})$/.exec(o.salaryRangeLpa.trim()) : null;
  const low = range ? Number(range[1]) : NaN;
  const high = range ? Number(range[2]) : NaN;
  if (!range || low < 1 || high < low || high > 200) {
    return { ok: false, error: "salaryRangeLpa must look like 12-18 (lakh rupees per year, low to high, at most 200)." };
  }

  const roleTrack = o.roleTrack === undefined ? "FULL_TIME" : enumValue(o.roleTrack, [...ROLE_TRACKS]);
  if (!roleTrack) return { ok: false, error: "roleTrack must be FULL_TIME or PRE_EXIT_FELLOWSHIP." };

  const tags: string[] = [];
  if (o.inclusionTags !== undefined) {
    if (!Array.isArray(o.inclusionTags) || o.inclusionTags.length > INCLUSION_TAGS.length) {
      return { ok: false, error: "inclusionTags must be a list of known inclusion tags." };
    }
    for (const raw of o.inclusionTags) {
      const tag = (INCLUSION_TAGS as readonly string[]).find((t) => t === raw);
      if (!tag) return { ok: false, error: `Unknown inclusion tag: ${String(raw).slice(0, 40)}.` };
      if (!tags.includes(tag)) tags.push(tag);
    }
  }

  return { ok: true, value: { title, location, sector, familyId, requiredSkills: skills, salaryRangeLpa: `${low}–${high}`, roleTrack, inclusionTags: tags } };
}

// ---------- interview scheduling ----------

export interface InterviewDetails {
  interviewMode: InterviewMode | null;
  proposedWindow: string | null;
}

const WINDOW_TEXT = /^[\p{L}\p{N} ,.:;()/+'’–—-]+$/u;

/**
 * Optional details an employer attaches to an invite. The window is short plain text such as
 * "Next Tue–Thu, 11:00–13:00 IST". The route also runs it through the OPSEC scan before saving.
 */
export function parseInterviewDetails(body: Obj): Parsed<InterviewDetails> {
  let interviewMode: InterviewMode | null = null;
  if (body.interviewMode !== undefined && body.interviewMode !== null) {
    interviewMode = enumValue(body.interviewMode, [...INTERVIEW_MODES]) ?? null;
    if (!interviewMode) return { ok: false, error: "interviewMode must be VIDEO, ONSITE or PHONE." };
  }
  let proposedWindow: string | null = null;
  if (body.proposedWindow !== undefined && body.proposedWindow !== null) {
    if (typeof body.proposedWindow !== "string") return { ok: false, error: "proposedWindow must be text." };
    const trimmed = body.proposedWindow.trim().replace(/\s+/g, " ");
    if (trimmed.length > 0) {
      if (trimmed.length < 3 || trimmed.length > 80 || !WINDOW_TEXT.test(trimmed)) {
        return { ok: false, error: "proposedWindow must be 3 to 80 plain characters, for example \"Next Tue–Thu, 11:00–13:00 IST\"." };
      }
      proposedWindow = trimmed;
    }
  }
  return { ok: true, value: { interviewMode, proposedWindow } };
}
