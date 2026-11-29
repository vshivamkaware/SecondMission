import type { ServiceBranch } from "../types/domain";
import { BRANCH_LABELS } from "./taxonomy";

/**
 * ATS-friendly resume helpers. Written from general, widely published principles (single column, standard
 * section headings, plain bullets, plain characters); no code from any resume project is used.
 */

export interface PlainTextResumeInput {
  displayName: string;
  civilianTitle: string;
  summary: string;
  competencies: string[];
  bullets: string[];
  branch: ServiceBranch;
  yearsOfService: number;
}

/** Section names applicant-tracking systems recognise. Shared by the on-screen preview and the plain-text copy. */
export const ATS_HEADINGS = {
  summary: "Summary",
  skills: "Skills",
  experience: "Experience",
} as const;

/** Applicant-tracking systems parse plain ASCII best: normalise typographic punctuation. */
function asciiOnly(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[·•]/g, "-")
    .replace(/ /g, " ")
    .replace(/\s+\n/g, "\n")
    .trim();
}

/**
 * Builds a clean, single-column, no-markup resume suitable for pasting into
 * online application forms and ATS parsers. Standard headings, plain "-" bullets,
 * no tables, icons or special characters.
 */
export function toPlainTextResume(input: PlainTextResumeInput): string {
  const lines: string[] = [];
  const push = (...parts: string[]): void => {
    for (const p of parts) lines.push(asciiOnly(p));
  };

  push(input.displayName.trim().toUpperCase() || "YOUR NAME");
  push(input.civilianTitle.trim());
  push(`Veteran, ${BRANCH_LABELS[input.branch]} | ${input.yearsOfService} years of service`);

  const summary = input.summary.trim();
  if (summary) push("", ATS_HEADINGS.summary.toUpperCase(), summary);

  const competencies = input.competencies.map((c) => c.trim()).filter(Boolean);
  if (competencies.length > 0) push("", ATS_HEADINGS.skills.toUpperCase(), competencies.join(", "));

  const bullets = input.bullets.map((b) => b.trim()).filter(Boolean);
  if (bullets.length > 0) push("", ATS_HEADINGS.experience.toUpperCase(), ...bullets.map((b) => `- ${b}`));

  return `${lines.join("\n")}\n`;
}

export interface AtsCheck {
  id: string;
  label: string;
  ok: boolean;
  /** What to do when the check does not pass. */
  hint: string;
}

const SUMMARY_MIN = 40;
const SUMMARY_MAX = 600;
const MIN_SKILLS = 4;
const MIN_BULLETS = 3;
/** Roughly two printed lines; longer bullets are hard to scan for people and parsers alike. */
const MAX_BULLET_CHARS = 220;

/**
 * Advisory readiness checks for how an applicant-tracking system will read this resume.
 * Purely informational: they never block saving, consent or publishing.
 */
export function atsChecks(input: PlainTextResumeInput): AtsCheck[] {
  const summary = input.summary.trim();
  const skills = input.competencies.map((c) => c.trim()).filter(Boolean);
  const bullets = input.bullets.map((b) => b.trim()).filter(Boolean);
  const allText = [input.displayName, input.civilianTitle, input.summary, ...input.competencies, ...input.bullets].join("\n");

  return [
    {
      id: "name",
      label: "Name is present",
      ok: input.displayName.trim().length >= 2,
      hint: "Add a display name so employers can recognise your profile.",
    },
    {
      id: "title",
      label: "Civilian job title is present",
      ok: input.civilianTitle.trim().length >= 3,
      hint: "Add a civilian job title; recruiters search on it.",
    },
    {
      id: "summary",
      label: `Summary is ${SUMMARY_MIN}-${SUMMARY_MAX} characters`,
      ok: summary.length >= SUMMARY_MIN && summary.length <= SUMMARY_MAX,
      hint: `Write a short summary of 2 to 4 sentences (${SUMMARY_MIN}-${SUMMARY_MAX} characters).`,
    },
    {
      id: "skills",
      label: `At least ${MIN_SKILLS} skills listed`,
      ok: skills.length >= MIN_SKILLS,
      hint: "List at least 4 skills or competencies; applicant-tracking filters match on keywords.",
    },
    {
      id: "bullets",
      label: `At least ${MIN_BULLETS} experience bullets`,
      ok: bullets.length >= MIN_BULLETS,
      hint: "Add at least 3 bullets that each describe one result.",
    },
    {
      id: "bullet-length",
      label: "Every bullet is one or two lines",
      ok: bullets.every((b) => b.length <= MAX_BULLET_CHARS),
      hint: `Shorten any bullet over ${MAX_BULLET_CHARS} characters; split it into two.`,
    },
    {
      id: "bullet-start",
      label: "Every bullet starts with a capital letter",
      ok: bullets.every((b) => /^[A-Z]/.test(b)),
      hint: "Start each bullet with a capital letter and an action word such as Led, Planned or Reduced.",
    },
    {
      id: "plain-characters",
      label: "Plain characters only",
      ok: !/[^\x00-\x7F]/.test(allText),
      hint: "Curly quotes, long dashes and symbols can confuse parsers. Use Copy Plain-Text ATS Resume, which converts them.",
    },
  ];
}
