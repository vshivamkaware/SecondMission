import type { ListingProvenance, SourceType } from "../types/domain";

const SOURCE_LABEL: Record<SourceType, string> = {
  curated_demo: "Curated Demo Data",
  dgr_reference: "DGR Reference Data",
  partner_feed: "Partner Feed",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-11-20" -> "20 Nov 2026" without time-zone surprises; falls back to the raw value. */
export function formatVerifiedDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const month = MONTHS[Number(m[2]) - 1];
  return month ? `${Number(m[3])} ${month} ${m[1]}` : iso;
}

/** One-line trust label, e.g. "Curated Demo Data · Zero-Fee Verified · Updated 20 Nov 2026". */
export function provenanceLabel(p: ListingProvenance): string {
  const source = SOURCE_LABEL[p.sourceType] ?? "Curated Demo Data";
  const fee = p.zeroFeeVerified ? "Zero-Fee Verified" : "Fee status unverified";
  const updated = p.lastVerifiedAt ? formatVerifiedDate(p.lastVerifiedAt) : "20 Nov 2026";
  return `${source} · ${fee} · Updated ${updated}`;
}

/** True when the listing is not a live partner feed, so the UI can say so plainly. */
export function isDemoSource(p: ListingProvenance): boolean {
  return p.sourceType !== "partner_feed";
}
