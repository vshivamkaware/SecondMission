import { scanForSensitiveContent } from "./opsec";

/**
 * Anti-spam and anti-scam helpers. Veterans are a target for fake recruiters, so everything an employer, provider or
 * organisation can publish is checked for the classic signs: asking for money, moving the conversation to chat apps,
 * links and phone numbers, and guaranteed-job promises. Pure functions: no network, no database.
 */

/** Throwaway-mailbox domains. Registration refuses them so an account is tied to a real, lasting address. */
const DISPOSABLE_DOMAINS: ReadonlySet<string> = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "10minutemail.com", "10minutemail.net", "tempmail.com", "temp-mail.org",
  "yopmail.com", "trashmail.com", "throwawaymail.com", "getnada.com", "sharklasers.com", "maildrop.cc", "dispostable.com",
  "fakeinbox.com", "mailnesia.com", "mintemail.com", "mytemp.email", "tempinbox.com", "emailondeck.com", "moakt.com", "burnermail.io",
]);

export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1] ?? "";
  return DISPOSABLE_DOMAINS.has(domain);
}

interface Rule {
  reason: string;
  pattern: RegExp;
}

const SCAM_RULES: Rule[] = [
  { reason: "asks for a fee or payment", pattern: /\b(registration|processing|security|training|application|joining|admin|interview|verification|kit)\s+(fee|fees|charge|charges|deposit|amount)\b/i },
  { reason: "asks for a fee or payment", pattern: /\b(pay|send|transfer|deposit|remit)\b[^.\n]{0,40}\b(rs\.?|₹|inr|rupees|money|amount|fee|upi|advance)\b/i },
  { reason: "asks for a fee or payment", pattern: /\b(upi|paytm|phonepe|gpay|google\s?pay|bhim|bank\s+transfer|western\s+union|crypto|bitcoin|gift\s?card)\b/i },
  { reason: "asks for a fee or payment", pattern: /\badvance\s+(payment|fee|money)\b/i },
  { reason: "promises a guaranteed outcome", pattern: /\b(guaranteed|100%\s*(job|placement|selection))\b[^.\n]{0,25}\b(job|placement|selection|income|salary|interview)\b/i },
  { reason: "promises easy money", pattern: /\b(earn|make)\b[^.\n]{0,20}\b(daily|per\s+day|per\s+hour|weekly)\b|\bwork\s+from\s+home\s+and\s+earn\b/i },
  { reason: "moves contact to a chat app", pattern: /\b(whats\s?app|telegram|signal\s+me|dm\s+me|text\s+me)\b/i },
  { reason: "moves contact off the platform", pattern: /\b(contact|call|message|reach)\s+(me|us)\s+(on|at|via|directly)\b/i },
  { reason: "contains a link", pattern: /(https?:\/\/|www\.)\S+/i },
];

export interface ScamScan {
  ok: boolean;
  reasons: string[];
}

/** Checks free text a third party wants to show to veterans. `ok: false` lists plain-language reasons. */
export function scamScan(text: string): ScamScan {
  const reasons = new Set<string>();
  for (const rule of SCAM_RULES) if (rule.pattern.test(text)) reasons.add(rule.reason);
  // Phone numbers and emails are also off-platform contact attempts.
  if (scanForSensitiveContent(text).findings.some((f) => f.category === "PERSONAL_DATA")) reasons.add("includes a phone number or email address");
  return { ok: reasons.size === 0, reasons: [...reasons] };
}

/** One message for a rejected text, ready to show the author. */
export function scamMessage(field: string, scan: ScamScan): string {
  return `${field} was not accepted because it ${scan.reasons.join(" and ")}. SecondMission is zero-fee and keeps contact on the platform; veterans must never be asked to pay or to move to a chat app.`;
}
