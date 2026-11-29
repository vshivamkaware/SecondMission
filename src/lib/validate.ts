import type { CadreLevel, RoleFamilyId, ServiceBranch, TranslatorInput } from "../types/domain";
import { BRANCH_LABELS, CADRE_LABELS, ROLE_FAMILIES, TASKS } from "./taxonomy";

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
  if (!cadre) return { ok: false, error: "cadre must be OFFICER, JCO or OR." };
  const roleFamily = enumValue(o.roleFamily, Object.keys(ROLE_FAMILIES) as RoleFamilyId[]);
  if (!roleFamily) return { ok: false, error: "roleFamily is not a recognised role family." };

  const years = o.yearsOfService;
  if (typeof years !== "number" || !Number.isInteger(years) || years < 0 || years > 45) {
    return { ok: false, error: "yearsOfService must be a whole number from 0 to 45." };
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

export function parseId(value: unknown): string | undefined {
  return typeof value === "string" && /^[a-z0-9-]{3,64}$/.test(value) ? value : undefined;
}
