import type { CatalogSourceBreakdown, ListingProvenance, SourceType } from "../types/domain";

export const SOURCE_LABEL: Record<SourceType, string> = {
  curated_demo: "Curated Demo Data",
  dgr_reference: "DGR Reference Data",
  partner_feed: "Partner Feed",
};

const SOURCE_ORDER: readonly SourceType[] = ["partner_feed", "dgr_reference", "curated_demo"];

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

/** Summarizes source provenance, zero-fee coverage, and latest verification date across listings. */
export function summarizeProvenance(items: readonly ListingProvenance[]): {
  total: number;
  zeroFeeCount: number;
  zeroFeePercent: number;
  latestVerifiedAt: string | null;
  bySource: CatalogSourceBreakdown[];
} {
  const counts = new Map<SourceType, number>(SOURCE_ORDER.map((s) => [s, 0]));
  let zeroFeeCount = 0;
  let latestVerifiedAt: string | null = null;

  for (const item of items) {
    const key: SourceType = item.sourceType in SOURCE_LABEL ? item.sourceType : "curated_demo";
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (item.zeroFeeVerified) zeroFeeCount += 1;
    if (/^\d{4}-\d{2}-\d{2}$/.test(item.lastVerifiedAt)) {
      if (!latestVerifiedAt || item.lastVerifiedAt > latestVerifiedAt) {
        latestVerifiedAt = item.lastVerifiedAt;
      }
    }
  }

  const total = items.length;
  return {
    total,
    zeroFeeCount,
    zeroFeePercent: total === 0 ? 0 : Math.round((zeroFeeCount / total) * 100),
    latestVerifiedAt,
    bySource: SOURCE_ORDER.map((sourceType) => ({
      sourceType,
      label: SOURCE_LABEL[sourceType],
      count: counts.get(sourceType) ?? 0,
    })),
  };
}
