import type { OpsecFinding, OpsecScanResult } from "../types/domain";

/**
 * OPSEC guard. Pure functions with no Node APIs so the same checks run in the
 * browser (live shield) and in API route handlers (enforcement before DB writes).
 *
 * No imports and no network access: everything here is plain, testable TypeScript.
 *
 * Design note: rules are deliberately context-aware. Words that are also ordinary
 * civilian vocabulary or community names (Para, GR, Jat, Sikh, "sector",
 * "cantonment") are flagged only in clear unit/operational context, so a
 * resume can still mention Pune, Bengaluru or the banking sector.
 */

export const REDACTION_TOKEN = "[REDACTED]";

interface Rule {
  category: OpsecFinding["category"];
  pattern: RegExp;
  /** Optional second check on a regex hit (for example a checksum) to cut false positives. */
  validate?: (match: string) => boolean;
}

// Verhoeff checksum tables (public-domain algorithm). Aadhaar numbers carry a Verhoeff check digit.
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

function passesVerhoeff(digits: string): boolean {
  let c = 0;
  [...digits].reverse().forEach((ch, i) => {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][Number(ch)]];
  });
  return c === 0;
}

/** Regiment / community names that are only a unit when paired with unit context. */
const REGIMENTS =
  "Para|GR|Mahar|Jat|Dogra|Sikh|Gorkha|Maratha|Rajput|Garhwal|Kumaon|Naga|Ladakh|Rif|Armd|Arty";

/** Capitalised words after "Op"/"Operation" that are ordinary civilian job phrases. */
const CIVILIAN_OP_WORDS =
  "Manager|Management|Manual|Team|Lead|Analyst|Executive|Support|Excellence|Planning|Head|Director|Center|Centre|Research|Ed|Amp|Eds";

const RULES: Rule[] = [
  // Service / regiment / personal numbers: IC-12345, JC 98765, 1234567A.
  { category: "SERVICE_NUMBER", pattern: /\b(?:IC|JC|NJ|NRS|SS|MR|NR|AC|AF|NA|PC)[-\s]?\d{4,7}[A-Z]?\b/gi },
  { category: "SERVICE_NUMBER", pattern: /\b\d{6,8}[A-Z]\b/g },

  // Unit and formation designations.
  { category: "UNIT_FORMATION", pattern: /\b(?:\d{1,3}(?:st|nd|rd|th)?\s+)?(?:battalion|regiment|squadron|brigade|platoon|flotilla)\b/gi },
  { category: "UNIT_FORMATION", pattern: /\bINS\s+[A-Z][A-Za-z]+/g },
  { category: "UNIT_FORMATION", pattern: /\b(?:command|corps|division)\s+(?:HQ|headquarters)\b/gi },
  { category: "UNIT_FORMATION", pattern: /\bHQ\b/g },
  // Unambiguous service abbreviations (case-sensitive).
  { category: "UNIT_FORMATION", pattern: /\b(?:Regt|Bn|Armd|Arty|Rif|AFB)\b/g },
  // "5 Para", "3 GR", "10 Sikh": a number directly before a regiment name.
  { category: "UNIT_FORMATION", pattern: new RegExp(`\\b\\d{1,3}\\s*(?:${REGIMENTS})\\b`, "g") },
  // "Sikh Regt", "Gorkha Rifles", "Maratha Light Infantry".
  {
    category: "UNIT_FORMATION",
    pattern: new RegExp(`\\b(?:${REGIMENTS})\\s+(?:Regt|Regiment|Bn|Battalion|Rifles|Rif|Light\\s+Infantry|LI|Scouts)\\b`, "g"),
  },
  // Special-forces style references.
  { category: "UNIT_FORMATION", pattern: /\bPara\s*\(\s*SF\s*\)|\bPara\s+(?:Commando|Brigade|SF)\b/g },

  // Operational / classified terms.
  { category: "OPERATIONAL_TERM", pattern: /\b(?:top[\s-]+)?(?:secret|classified)\b/gi },
  { category: "OPERATIONAL_TERM", pattern: /\bdeploy(?:ment|ments|ed)\b/gi },
  // Operation codenames: "Operation Vijay", "Op Rakshak", "Op-Parakram".
  {
    category: "OPERATIONAL_TERM",
    pattern: new RegExp(`\\b(?:Operation|Op)[\\s-]+(?!(?:${CIVILIAN_OP_WORDS})\\b)[A-Z][A-Za-z]+\\b`, "g"),
  },
  { category: "OPERATIONAL_TERM", pattern: /\bpatrol\s+coordinates?\b/gi },
  { category: "OPERATIONAL_TERM", pattern: /\b(?:LOC|LAC)\b/g },
  { category: "OPERATIONAL_TERM", pattern: /\bLine\s+of\s+(?:Actual\s+)?Control\b/gi },

  // Bases, posts and sensitive geography.
  { category: "LOCATION", pattern: /\b(?:air\s?base|naval\s+base|forward\s+base|army\s+camp|forward\s+posts?)\b/gi },
  // "cantonment" and "sector" are ordinary words; flag only next to operational context.
  { category: "LOCATION", pattern: /\bcantonment\s+(?:sector|ops|operations|HQ|headquarters)\b/gi },
  { category: "LOCATION", pattern: /\b(?:sector|ops|operations|forward)\s+cantonment\b/gi },
  { category: "LOCATION", pattern: /\b(?:forward|border|frontier|operational|patrol)\s+sector\b/gi },
  { category: "LOCATION", pattern: /\bsector\s+(?:HQ|headquarters|commander|patrol|ops|operations)\b/gi },
  { category: "LOCATION", pattern: /\b(?:Siachen|Kargil|Galwan|Doklam|Pangong|Tawang|Sir\s+Creek)\b/gi },
  { category: "LOCATION", pattern: /\b\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}\b/g },

  // Civilian personal data. Resumes here never need contact or ID details (employers reach veterans through
  // the platform), so these are blocked too. Each rule is deliberately narrow to avoid flagging ordinary numbers.
  { category: "PERSONAL_DATA", pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g },
  // Indian mobile numbers: 10 digits starting 6-9, optional +91 / 91 / 0 prefix, optional space or hyphen mid-number.
  { category: "PERSONAL_DATA", pattern: /(?<![\w.])(?:\+91[\s-]?|91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\w)/g },
  // Aadhaar: grouped 4-4-4 is a very specific format; bare 12 digits must also pass the Verhoeff checksum.
  { category: "PERSONAL_DATA", pattern: /(?<!\d)[2-9]\d{3}[\s-]\d{4}[\s-]\d{4}(?!\d)/g },
  { category: "PERSONAL_DATA", pattern: /(?<!\d)[2-9]\d{11}(?!\d)/g, validate: passesVerhoeff },
  // PAN: five letters (4th is the holder type), four digits, one letter.
  { category: "PERSONAL_DATA", pattern: /\b[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z]\b/g },
  // IFSC bank code: four letters, a zero, six alphanumerics.
  { category: "PERSONAL_DATA", pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  // Context-required identifiers (the bare shapes are too common to flag on their own).
  { category: "PERSONAL_DATA", pattern: /\bpassport(?:\s*(?:no\.?|number|#))?\s*[:-]?\s*[A-PR-WYa-pr-wy][1-9]\d{6}\b/gi },
  { category: "PERSONAL_DATA", pattern: /\b(?:voter\s*id|epic)(?:\s*(?:no\.?|number|#))?\s*[:-]?\s*[A-Za-z]{3}\d{7}\b/gi },
  { category: "PERSONAL_DATA", pattern: /\b(?:a\/c|acct?|account)(?:\s*(?:no\.?|number|#))?\s*[:-]?\s*\d{9,18}\b/gi },
];

/** Finds sensitive spans, merging overlaps, and returns a redacted copy of the text. */
export function scanForSensitiveContent(text: string): OpsecScanResult {
  const raw: OpsecFinding[] = [];
  for (const rule of RULES) {
    for (const m of text.matchAll(rule.pattern)) {
      if (rule.validate && !rule.validate(m[0])) continue;
      const start = m.index ?? 0;
      raw.push({ category: rule.category, match: m[0], start, end: start + m[0].length });
    }
  }
  raw.sort((a, b) => a.start - b.start || b.end - a.end);

  const findings: OpsecFinding[] = [];
  for (const f of raw) {
    const last = findings[findings.length - 1];
    if (last && f.start < last.end) {
      if (f.end > last.end) {
        last.end = f.end;
        last.match = text.slice(last.start, last.end);
      }
      continue;
    }
    findings.push({ ...f });
  }

  let redactedText = "";
  let cursor = 0;
  for (const f of findings) {
    redactedText += text.slice(cursor, f.start) + REDACTION_TOKEN;
    cursor = f.end;
  }
  redactedText += text.slice(cursor);

  return { safe: findings.length === 0, findings, redactedText };
}

export const OPSEC_CATEGORY_LABEL: Record<OpsecFinding["category"], string> = {
  SERVICE_NUMBER: "Service number",
  UNIT_FORMATION: "Unit / formation",
  OPERATIONAL_TERM: "Operational term",
  LOCATION: "Location",
  PERSONAL_DATA: "Personal data",
};

export interface RedactionDiffRow {
  category: OpsecFinding["category"];
  label: string;
  before: string;
  after: string;
}

/** The before and after of every redaction, in text order: what was flagged and what replaces it. */
export function redactionDiff(findings: readonly OpsecFinding[]): RedactionDiffRow[] {
  return findings.map((f) => ({ category: f.category, label: OPSEC_CATEGORY_LABEL[f.category], before: f.match, after: REDACTION_TOKEN }));
}

export function redactSensitiveContent(text: string): string {
  return scanForSensitiveContent(text).redactedText;
}

export interface FieldScan {
  safe: boolean;
  /** Field name -> findings, only for fields that contain sensitive content. */
  flagged: Record<string, OpsecFinding[]>;
}

/** Scans several named fields at once; used by API routes before any DB write. */
export function scanFields(fields: Record<string, string | string[]>): FieldScan {
  const flagged: Record<string, OpsecFinding[]> = {};
  for (const [name, value] of Object.entries(fields)) {
    const text = Array.isArray(value) ? value.join("\n") : value;
    const { findings } = scanForSensitiveContent(text);
    if (findings.length > 0) flagged[name] = findings;
  }
  return { safe: Object.keys(flagged).length === 0, flagged };
}
