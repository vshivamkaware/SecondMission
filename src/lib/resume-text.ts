import type { ServiceBranch } from "../types/domain";
import { BRANCH_LABELS } from "./taxonomy";

export interface PlainTextResumeInput {
  displayName: string;
  civilianTitle: string;
  summary: string;
  competencies: string[];
  bullets: string[];
  branch: ServiceBranch;
  yearsOfService: number;
}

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
 * online application forms and ATS parsers. Standard section headings, plain
 * "-" bullets, no tables, icons or special characters.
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
  if (summary) push("", "SUMMARY", summary);

  const competencies = input.competencies.map((c) => c.trim()).filter(Boolean);
  if (competencies.length > 0) push("", "CORE COMPETENCIES", competencies.join(", "));

  const bullets = input.bullets.map((b) => b.trim()).filter(Boolean);
  if (bullets.length > 0) push("", "EXPERIENCE HIGHLIGHTS", ...bullets.map((b) => `- ${b}`));

  return `${lines.join("\n")}\n`;
}
