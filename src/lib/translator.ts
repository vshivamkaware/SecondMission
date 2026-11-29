import type {
  CadreLevel,
  CivilianRoleFamilyId,
  CivilianRoleMatch,
  ServiceBranch,
  TranslationResult,
  TranslatorInput,
} from "../types/domain";
import { redactSensitiveContent } from "./opsec";
import { findSkillsInText } from "./skills";
import {
  CIVILIAN_FAMILIES,
  NSQF_BY_CADRE,
  ROLE_DEFAULT_COMPETENCY,
  ROLE_FAMILIES,
  ROLE_HOME_FAMILY,
  TASKS,
} from "./taxonomy";

export type SkillSource = Pick<
  TranslatorInput,
  "branch" | "cadre" | "roleFamily" | "yearsOfService" | "taskIds"
> & {
  /**
   * Optional free text that is evidence of skills: redacted accomplishments when translating, or the
   * veteran's approved summary and bullets when matching. Skills are recognised against src/data/skills.json.
   */
  evidenceText?: string;
};

const ROLE_WEIGHT = 3;
const TASK_WEIGHT = 2;
/** A skill the veteran names in their own words counts as much as a ticked task. */
const TEXT_WEIGHT = 2;
/** A skill counts as "held" only when evidence adds up to at least this weight. */
export const HELD_SKILL_THRESHOLD = 2;
/** Weight at which a skill is considered fully evidenced for fit scoring. */
const FULL_EVIDENCE = 5;
const MAX_FIT = 97;
/** Share of the fit score reserved for the role family's natural civilian home. */
const HOME_FAMILY_SHARE = 0.25;

const CADRE_BOOSTS: Record<CadreLevel, string[]> = {
  OFFICER: ["Project Management", "Budgeting", "Team Leadership"],
  JCO: ["Team Leadership", "Training & Development", "Quality Assurance"],
  OR: [],
  AGNIVEER: [],
};

const BRANCH_BOOSTS: Record<ServiceBranch, string[]> = {
  ARMY: ["Logistics Planning", "Team Leadership"],
  NAVY: ["Preventive Maintenance", "Electrical Systems"],
  AIR_FORCE: ["Quality Assurance", "Safety Compliance"],
};

const CADRE_TITLE_SUFFIX: Record<CadreLevel, string> = {
  OFFICER: "Manager",
  JCO: "Lead",
  OR: "Specialist",
  AGNIVEER: "Associate",
};

/** Military jargon rewritten in plain HR-ready language. */
const JARGON: Array<[RegExp, string]> = [
  [/\b(?:jawans|troops|men under (?:my )?command)\b/gi, "team members"],
  [/\bNCOs?\b/g, "supervisors"],
  [/\bSOPs?\b/g, "standard operating procedures"],
  [/\bMT\b/g, "motor transport"],
  [/\brecce\b/gi, "site survey"],
  [/\bops\b/gi, "operations"],
  [/\badjutant\b/gi, "administrative lead"],
];

/** Prepositions left hanging once a redacted phrase is removed from a sentence. */
const DANGLING_TAIL = /(?:\s+(?:in|at|during|with|from|to|of|on|and|under|near|for|by))+$/i;

const MIN_BULLETS = 3;
const MAX_BULLETS = 8;

/** Transparent evidence weights per civilian skill. */
export function skillWeights(source: SkillSource): Map<string, number> {
  const weights = new Map<string, number>();
  const add = (skill: string, amount: number): void => {
    weights.set(skill, (weights.get(skill) ?? 0) + amount);
  };

  for (const skill of ROLE_FAMILIES[source.roleFamily].skills) add(skill, ROLE_WEIGHT);
  for (const taskId of source.taskIds) {
    const task = TASKS.find((t) => t.id === taskId);
    if (task) for (const skill of task.skills) add(skill, TASK_WEIGHT);
  }
  for (const skill of findSkillsInText(source.evidenceText ?? "")) add(skill, TEXT_WEIGHT);
  for (const skill of CADRE_BOOSTS[source.cadre]) add(skill, 1);
  for (const skill of BRANCH_BOOSTS[source.branch]) add(skill, 1);
  if (source.yearsOfService >= 15) add("Team Leadership", 1);
  else if (source.yearsOfService >= 8) add("Team Leadership", 0.5);

  return weights;
}

/** Civilian skills the veteran can credibly claim, sorted for stable output. */
export function heldSkills(source: SkillSource): string[] {
  return [...skillWeights(source)]
    .filter(([, weight]) => weight >= HELD_SKILL_THRESHOLD)
    .map(([skill]) => skill)
    .sort();
}

function rankRoleFamilies(
  weights: Map<string, number>,
  homeFamily: CivilianRoleFamilyId,
): CivilianRoleMatch[] {
  const matches = (Object.keys(CIVILIAN_FAMILIES) as CivilianRoleFamilyId[]).map((familyId) => {
    const family = CIVILIAN_FAMILIES[familyId];
    const evidence = family.skills.map((skill) => ({
      skill,
      share: Math.min((weights.get(skill) ?? 0) / FULL_EVIDENCE, 1),
    }));
    const denominator = Math.ceil(family.skills.length * 0.6);
    const coverage = Math.min(evidence.reduce((sum, e) => sum + e.share, 0) / denominator, 1);
    const homeBonus = familyId === homeFamily ? HOME_FAMILY_SHARE : 0;
    const fitPercent = Math.min(
      Math.round((coverage * (1 - HOME_FAMILY_SHARE) + homeBonus) * 100),
      MAX_FIT,
    );
    const strongest = evidence
      .filter((e) => e.share > 0)
      .sort((a, b) => b.share - a.share || a.skill.localeCompare(b.skill))
      .slice(0, 3)
      .map((e) => e.skill);
    const rationale =
      strongest.length > 0
        ? `Your experience maps to ${strongest.join(", ")}, which are core to ${family.title}.`
        : `Limited direct overlap today; reskilling could open ${family.title}.`;
    return { familyId, title: family.title, fitPercent, rationale, ncoCode: family.nco.code, ncoTitle: family.nco.title };
  });
  return matches.sort((a, b) => b.fitPercent - a.fitPercent || a.familyId.localeCompare(b.familyId));
}

function plainLanguage(text: string): string {
  return JARGON.reduce((out, [pattern, replacement]) => out.replace(pattern, replacement), text);
}

/** Words that carry no meaning on their own once the sensitive phrase between them is removed. */
const FUNCTION_WORDS = new Set(
  ["in", "at", "during", "with", "from", "to", "of", "on", "and", "under", "near", "for", "by", "the", "a", "an", "as", "into", "over", "after", "before"],
);
const MIN_CONTENT_WORDS_AFTER_REDACTION = 3;

/** A redacted sentence is only usable if enough real content survives (not just "Served with during near the"). */
function hasEnoughContentAfterRedaction(sentence: string): boolean {
  if (!sentence.includes("[REDACTED]")) return true;
  const contentWords = sentence
    .replace(/\[REDACTED\]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !FUNCTION_WORDS.has(w.toLowerCase()));
  return contentWords.length >= MIN_CONTENT_WORDS_AFTER_REDACTION;
}

function accomplishmentBullets(accomplishments: string): string[] {
  return redactSensitiveContent(accomplishments)
    .split(/[\n.;]+/)
    .filter(hasEnoughContentAfterRedaction)
    .map((line) =>
      plainLanguage(
        line
          .replace(/\[REDACTED\]/g, "")
          .replace(/\s+/g, " ")
          .trim()
          .replace(DANGLING_TAIL, ""),
      ),
    )
    .filter((line) => line.length >= 12)
    .map((line) => line.charAt(0).toUpperCase() + line.slice(1));
}

/** Deterministic military-to-civilian translation; never calls an external service. */
export function translateExperience(input: TranslatorInput): TranslationResult {
  // Only redacted text is ever analysed, so a sensitive phrase can never become evidence or output.
  const evidenceText = redactSensitiveContent(input.accomplishments);
  const detectedSkills = findSkillsInText(evidenceText);
  const weights = skillWeights({ ...input, evidenceText });
  const roleMatches = rankRoleFamilies(weights, ROLE_HOME_FAMILY[input.roleFamily]).slice(0, 3);
  const top = roleMatches[0];

  const selectedTasks = input.taskIds
    .map((id) => TASKS.find((t) => t.id === id))
    .filter((t): t is (typeof TASKS)[number] => t !== undefined);

  const competencies = [
    ...new Set([...selectedTasks.map((t) => t.competency), ROLE_DEFAULT_COMPETENCY[input.roleFamily]]),
  ].slice(0, 6);

  const bullets = [
    ...selectedTasks.map((t) => t.bullet),
    ...accomplishmentBullets(input.accomplishments),
  ];
  for (const skill of ROLE_FAMILIES[input.roleFamily].skills) {
    if (bullets.length >= MIN_BULLETS) break;
    bullets.push(
      `Applied ${skill.toLowerCase()} expertise from ${ROLE_FAMILIES[input.roleFamily].label.toLowerCase()} to deliver reliable results under pressure`,
    );
  }
  if (input.yearsOfService > 0 && bullets.length > 0) {
    bullets[0] = `${bullets[0]} across ${input.yearsOfService} years of service`;
  }

  const suggestedTitle = `${top.title.split(/ & | \(/)[0]} ${CADRE_TITLE_SUFFIX[input.cadre]}`;
  const summary = `Results-driven ${top.title.toLowerCase()} professional with ${input.yearsOfService} years of disciplined service experience. Known for ${competencies.slice(0, 3).join(", ")}.`;

  return {
    nsqfEquivalent: NSQF_BY_CADRE[input.cadre],
    detectedSkills,
    roleMatches,
    competencies,
    bullets: bullets.slice(0, MAX_BULLETS),
    suggestedTitle,
    summary,
  };
}
