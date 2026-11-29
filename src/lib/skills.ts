import vocabulary from "../data/skills.json";

/**
 * Access to the local civilian skill vocabulary (src/data/skills.json).
 * Pure and offline: the vocabulary ships with the app and is never fetched.
 */

export interface SkillGroup {
  id: string;
  label: string;
}

export interface SkillDef {
  /** Canonical name used everywhere else (tasks, jobs, courses, mentors). */
  name: string;
  group: string;
  /** Lowercase plain-English phrases that signal this skill in free text. */
  aliases: string[];
}

export const SKILL_GROUPS: readonly SkillGroup[] = vocabulary.groups;
export const SKILLS: readonly SkillDef[] = vocabulary.skills;

const norm = (text: string): string => text.toLowerCase().replace(/\s+/g, " ").trim();

const BY_NAME = new Map(SKILLS.map((s) => [norm(s.name), s]));
const BY_PHRASE = new Map<string, SkillDef>();
for (const skill of SKILLS) {
  BY_PHRASE.set(norm(skill.name), skill);
  for (const alias of skill.aliases) BY_PHRASE.set(norm(alias), skill);
}

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** One compiled matcher per skill: whole-phrase, case-insensitive, tolerating a plural ending. */
const MATCHERS: ReadonlyArray<{ skill: SkillDef; pattern: RegExp }> = SKILLS.map((skill) => {
  const phrases = [skill.name, ...skill.aliases].map((p) => escapeRegExp(norm(p)).replace(/ /g, "\\s+"));
  return { skill, pattern: new RegExp(`(?<![a-z0-9])(?:${phrases.join("|")})(?:s|es)?(?![a-z0-9])`, "i") };
});

export function isKnownSkill(name: string): boolean {
  return BY_NAME.has(norm(name));
}

/** Maps a canonical name or any alias (any case) to the canonical skill name, or undefined if unknown. */
export function resolveSkillName(raw: string): string | undefined {
  return BY_PHRASE.get(norm(raw))?.name;
}

export function skillGroupId(skillName: string): string | undefined {
  return BY_NAME.get(norm(skillName))?.group;
}

export function skillGroupLabel(skillName: string): string | undefined {
  const skill = BY_NAME.get(norm(skillName));
  return skill ? SKILL_GROUPS.find((g) => g.id === skill.group)?.label : undefined;
}

/** Canonical skills mentioned in free text, in vocabulary order, without duplicates. */
export function findSkillsInText(text: string): string[] {
  if (!text.trim()) return [];
  return MATCHERS.filter(({ pattern }) => pattern.test(text)).map(({ skill }) => skill.name);
}
