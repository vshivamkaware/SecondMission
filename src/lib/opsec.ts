import type { OpsecFinding, OpsecScanResult } from "../types/domain";

/**
 * OPSEC guard. Pure functions with no Node APIs so the same checks run in the
 * browser (live shield) and in API route handlers (enforcement before DB writes).
 */

export const REDACTION_TOKEN = "[REDACTED]";

interface Rule {
  category: OpsecFinding["category"];
  pattern: RegExp;
}

const RULES: Rule[] = [
  // Service / regiment / personal numbers: IC-12345, JC 98765, 1234567A.
  { category: "SERVICE_NUMBER", pattern: /\b(?:IC|JC|NJ|NRS|SS|MR|NR|AC|AF|NA|PC)[-\s]?\d{4,7}[A-Z]?\b/gi },
  { category: "SERVICE_NUMBER", pattern: /\b\d{6,8}[A-Z]\b/g },
  // Unit and formation designations.
  { category: "UNIT_FORMATION", pattern: /\b(?:\d{1,3}(?:st|nd|rd|th)?\s+)?(?:battalion|regiment|squadron|brigade|platoon|flotilla)\b/gi },
  { category: "UNIT_FORMATION", pattern: /\bINS\s+[A-Z][A-Za-z]+/g },
  { category: "UNIT_FORMATION", pattern: /\b(?:command|corps|division)\s+(?:HQ|headquarters)\b/gi },
  { category: "UNIT_FORMATION", pattern: /\bHQ\b/g },
  // Operational / classified terms.
  { category: "OPERATIONAL_TERM", pattern: /\b(?:top[\s-]+)?(?:secret|classified)\b/gi },
  { category: "OPERATIONAL_TERM", pattern: /\bdeploy(?:ment|ments|ed)\b/gi },
  { category: "OPERATIONAL_TERM", pattern: /\bOperation\s+[A-Z][A-Za-z]+/g },
  { category: "OPERATIONAL_TERM", pattern: /\bpatrol\s+coordinates?\b/gi },
  { category: "OPERATIONAL_TERM", pattern: /\b(?:LOC|LAC)\b/g },
  // Bases and sensitive geography.
  { category: "LOCATION", pattern: /\b(?:air\s?base|cantonment|naval\s+base|forward\s+base|army\s+camp)\b/gi },
  { category: "LOCATION", pattern: /\b(?:Siachen|Kargil|Galwan|Doklam|Pangong|Tawang|Sir\s+Creek)\b/gi },
  { category: "LOCATION", pattern: /\b\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}\b/g },
];

/** Finds sensitive spans, merging overlaps, and returns a redacted copy of the text. */
export function scanForSensitiveContent(text: string): OpsecScanResult {
  const raw: OpsecFinding[] = [];
  for (const rule of RULES) {
    for (const m of text.matchAll(rule.pattern)) {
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
