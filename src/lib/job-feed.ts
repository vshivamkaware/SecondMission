import type { CivilianRoleFamilyId, SourceType } from "../types/domain";
import { scanForSensitiveContent } from "./opsec";
import { resolveSkillName, skillGroupId } from "./skills";
import { CIVILIAN_FAMILIES, GROUP_HOME_FAMILY } from "./taxonomy";

/**
 * Validation and normalisation of an operator-supplied job feed.
 * Pure and offline: it never reads files or touches the network. See docs/job-sync.md.
 *
 * Feed shape: `{ "jobs": [ ... ] }` or a bare array. Per job (all text trimmed, control characters removed):
 *   title*, employer*, location*, sector*, requiredSkills* (names or aliases from src/data/skills.json),
 *   familyId (inferred from the skills when omitted), salaryRangeLpa, sourceUrl (http/https), lastVerifiedAt (YYYY-MM-DD),
 *   zeroFeeVerified (boolean, defaults to false), employerVerified (boolean, defaults to false),
 *   sourceType (curated_demo | dgr_reference | partner_feed), id (derived from employer and title when omitted).
 */

export interface NormalizedJob {
  id: string;
  title: string;
  employer: string;
  location: string;
  sector: string;
  familyId: CivilianRoleFamilyId;
  requiredSkills: string[];
  salaryRangeLpa: string;
  /** Whether the employer itself is verified (shown as the "Verified employer" badge). */
  verified: boolean;
  sourceType: SourceType;
  sourceUrl: string | null;
  lastVerifiedAt: string;
  zeroFeeVerified: boolean;
}

export interface RejectedJob {
  /** Zero-based position in the feed. */
  index: number;
  title?: string;
  reason: string;
}

export interface FeedReport {
  accepted: NormalizedJob[];
  rejected: RejectedJob[];
}

export interface NormalizeOptions {
  /** Today's date (YYYY-MM-DD), injected so results are deterministic in tests. */
  today: string;
  /** Used when a job does not state its own sourceType. */
  defaultSourceType: SourceType;
}

const SOURCE_TYPES: readonly SourceType[] = ["curated_demo", "dgr_reference", "partner_feed"];
const FAMILY_IDS = Object.keys(CIVILIAN_FAMILIES) as CivilianRoleFamilyId[];
const MAX_JOBS = 1000;
const MAX_SKILLS = 12;
const MAX_URL = 500;

type Obj = Record<string, unknown>;

function clean(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  // Strip control characters, collapse whitespace.
  const text = value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  return text.length > 0 && text.length <= max ? text : undefined;
}

export function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function deriveJobId(employer: string, title: string): string {
  const id = `job-${slugify(employer)}-${slugify(title)}`.slice(0, 64).replace(/-+$/g, "");
  return id;
}

function isRealDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}

/** http/https only, no embedded credentials, no fragment; returns the cleaned URL or an error message. */
export function cleanSourceUrl(raw: string): { url: string } | { error: string } {
  if (raw.length > MAX_URL) return { error: "sourceUrl is too long" };
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { error: "sourceUrl is not a valid URL" };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return { error: "sourceUrl must be http or https" };
  if (parsed.username || parsed.password) return { error: "sourceUrl must not contain credentials" };
  parsed.hash = "";
  return { url: parsed.toString() };
}

/**
 * Picks the civilian family for a set of skills. Direct overlap with a family's core skills counts double;
 * each skill's vocabulary group adds one vote for that group's home family. Ties go to the first family in
 * taxonomy order, and no signal at all returns undefined.
 */
export function inferFamily(skills: readonly string[]): CivilianRoleFamilyId | undefined {
  const score = new Map<CivilianRoleFamilyId, number>();
  const add = (id: CivilianRoleFamilyId, points: number): void => {
    score.set(id, (score.get(id) ?? 0) + points);
  };
  for (const id of FAMILY_IDS) add(id, 2 * CIVILIAN_FAMILIES[id].skills.filter((s) => skills.includes(s)).length);
  for (const skill of skills) {
    const group = skillGroupId(skill);
    if (group && GROUP_HOME_FAMILY[group]) add(GROUP_HOME_FAMILY[group], 1);
  }
  let best: CivilianRoleFamilyId | undefined;
  let bestScore = 0;
  for (const id of FAMILY_IDS) {
    const s = score.get(id) ?? 0;
    if (s > bestScore) {
      best = id;
      bestScore = s;
    }
  }
  return best;
}

function normalizeOne(raw: unknown, options: NormalizeOptions): { job: NormalizedJob } | { reason: string } {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { reason: "entry must be an object" };
  const o = raw as Obj;

  const title = clean(o.title, 120);
  const employer = clean(o.employer, 80);
  const location = clean(o.location, 80);
  const sector = clean(o.sector, 60);
  if (!title) return { reason: "title is required (max 120 characters)" };
  if (!employer) return { reason: "employer is required (max 80 characters)" };
  if (!location) return { reason: "location is required (max 80 characters)" };
  if (!sector) return { reason: "sector is required (max 60 characters)" };

  // Listings must not carry contact or ID details (recruiter emails and phone numbers are common in feeds).
  const personal = scanForSensitiveContent([title, employer, location, sector].join("\n")).findings.find((f) => f.category === "PERSONAL_DATA");
  if (personal) return { reason: "text contains personal data (email, phone or ID number); remove it from the feed" };

  if (!Array.isArray(o.requiredSkills) || o.requiredSkills.length === 0 || o.requiredSkills.length > MAX_SKILLS) {
    return { reason: `requiredSkills must be a list of 1 to ${MAX_SKILLS} skills` };
  }
  const requiredSkills: string[] = [];
  const unknown: string[] = [];
  for (const entry of o.requiredSkills) {
    const canonical = typeof entry === "string" ? resolveSkillName(entry) : undefined;
    if (!canonical) unknown.push(typeof entry === "string" ? entry.slice(0, 40) : "(non-text)");
    else if (!requiredSkills.includes(canonical)) requiredSkills.push(canonical);
  }
  if (unknown.length > 0) return { reason: `unknown skills (add them to src/data/skills.json first): ${unknown.join(", ")}` };

  let familyId: CivilianRoleFamilyId | undefined;
  if (o.familyId === undefined) {
    familyId = inferFamily(requiredSkills);
    if (!familyId) return { reason: "familyId is missing and could not be inferred from the skills" };
  } else if (typeof o.familyId === "string" && (FAMILY_IDS as string[]).includes(o.familyId)) {
    familyId = o.familyId as CivilianRoleFamilyId;
  } else {
    return { reason: `familyId must be one of ${FAMILY_IDS.join(", ")}` };
  }

  let sourceType: SourceType = options.defaultSourceType;
  if (o.sourceType !== undefined) {
    if (typeof o.sourceType !== "string" || !(SOURCE_TYPES as readonly string[]).includes(o.sourceType)) {
      return { reason: `sourceType must be one of ${SOURCE_TYPES.join(", ")}` };
    }
    sourceType = o.sourceType as SourceType;
  }

  let sourceUrl: string | null = null;
  if (o.sourceUrl !== undefined && o.sourceUrl !== null) {
    if (typeof o.sourceUrl !== "string") return { reason: "sourceUrl must be text" };
    const result = cleanSourceUrl(o.sourceUrl.trim());
    if ("error" in result) return { reason: result.error };
    sourceUrl = result.url;
  }

  let lastVerifiedAt = options.today;
  if (o.lastVerifiedAt !== undefined) {
    if (typeof o.lastVerifiedAt !== "string" || !isRealDate(o.lastVerifiedAt)) return { reason: "lastVerifiedAt must be a real date (YYYY-MM-DD)" };
    if (o.lastVerifiedAt > options.today) return { reason: "lastVerifiedAt cannot be in the future" };
    lastVerifiedAt = o.lastVerifiedAt;
  }

  // Never assume safety: a listing is only "zero-fee verified" or "employer verified" if the feed says so.
  for (const flag of ["zeroFeeVerified", "employerVerified"] as const) {
    if (o[flag] !== undefined && typeof o[flag] !== "boolean") return { reason: `${flag} must be true or false` };
  }

  const salaryRangeLpa = clean(o.salaryRangeLpa, 20) ?? "Not disclosed";

  let id: string;
  if (o.id !== undefined) {
    if (typeof o.id !== "string" || !/^[a-z0-9-]{3,64}$/.test(o.id)) return { reason: "id must be 3-64 lowercase letters, digits or hyphens" };
    id = o.id;
  } else {
    id = deriveJobId(employer, title);
    if (!/^[a-z0-9-]{3,64}$/.test(id)) return { reason: "could not derive a valid id; provide one" };
  }

  return {
    job: {
      id,
      title,
      employer,
      location,
      sector,
      familyId,
      requiredSkills,
      salaryRangeLpa,
      verified: o.employerVerified === true,
      sourceType,
      sourceUrl,
      lastVerifiedAt,
      zeroFeeVerified: o.zeroFeeVerified === true,
    },
  };
}

/** Validates a whole feed. Bad entries are rejected with a reason; good ones are normalised. */
export function normalizeFeed(raw: unknown, options: NormalizeOptions): FeedReport {
  const list: unknown =
    Array.isArray(raw) ? raw : typeof raw === "object" && raw !== null && "jobs" in raw ? (raw as { jobs: unknown }).jobs : undefined;
  if (!Array.isArray(list)) throw new Error('Feed must be an array of jobs or an object like { "jobs": [ ... ] }.');
  if (list.length > MAX_JOBS) throw new Error(`Feed has ${list.length} jobs; the limit is ${MAX_JOBS} per run.`);

  const accepted: NormalizedJob[] = [];
  const rejected: RejectedJob[] = [];
  const seen = new Set<string>();

  list.forEach((entry, index) => {
    const result = normalizeOne(entry, options);
    const title = typeof (entry as Obj | null)?.title === "string" ? clean((entry as Obj).title, 80) : undefined;
    if ("reason" in result) {
      rejected.push({ index, title, reason: result.reason });
    } else if (seen.has(result.job.id)) {
      rejected.push({ index, title, reason: `duplicate id "${result.job.id}" in this feed` });
    } else {
      seen.add(result.job.id);
      accepted.push(result.job);
    }
  });
  return { accepted, rejected };
}
