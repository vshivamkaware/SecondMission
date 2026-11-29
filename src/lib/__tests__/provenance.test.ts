import { describe, expect, it } from "vitest";
import { formatVerifiedDate, isDemoSource, provenanceLabel, summarizeProvenance } from "../provenance";

describe("listing provenance labels", () => {
  it("renders the full trust line for curated demo data", () => {
    expect(provenanceLabel({ sourceType: "curated_demo", lastVerifiedAt: "2026-11-20", zeroFeeVerified: true })).toBe(
      "Curated Demo Data · Zero-Fee Verified · Updated 20 Nov 2026",
    );
  });

  it("says plainly when fee status is not verified", () => {
    expect(provenanceLabel({ sourceType: "dgr_reference", lastVerifiedAt: "2026-01-05", zeroFeeVerified: false })).toBe(
      "DGR Reference Data · Fee status unverified · Updated 5 Jan 2026",
    );
  });

  it("formats dates without time-zone drift and falls back on bad input", () => {
    expect(formatVerifiedDate("2026-12-31")).toBe("31 Dec 2026");
    expect(formatVerifiedDate("not-a-date")).toBe("not-a-date");
    expect(formatVerifiedDate("2026-13-01")).toBe("2026-13-01");
  });

  it("treats only partner feeds as live", () => {
    expect(isDemoSource({ sourceType: "curated_demo", lastVerifiedAt: "2026-11-20", zeroFeeVerified: true })).toBe(true);
    expect(isDemoSource({ sourceType: "dgr_reference", lastVerifiedAt: "2026-11-20", zeroFeeVerified: true })).toBe(true);
    expect(isDemoSource({ sourceType: "partner_feed", lastVerifiedAt: "2026-11-20", zeroFeeVerified: true })).toBe(false);
  });

  it("summarizes source counts, zero-fee coverage and latest verified date", () => {
    const summary = summarizeProvenance([
      { sourceType: "curated_demo", lastVerifiedAt: "2026-11-18", zeroFeeVerified: true },
      { sourceType: "dgr_reference", lastVerifiedAt: "2026-11-22", zeroFeeVerified: false },
      { sourceType: "partner_feed", lastVerifiedAt: "2026-11-20", zeroFeeVerified: true },
    ]);
    expect(summary.total).toBe(3);
    expect(summary.zeroFeeCount).toBe(2);
    expect(summary.zeroFeePercent).toBe(67);
    expect(summary.latestVerifiedAt).toBe("2026-11-22");
    expect(summary.bySource).toEqual([
      { sourceType: "partner_feed", label: "Partner Feed", count: 1 },
      { sourceType: "dgr_reference", label: "DGR Reference Data", count: 1 },
      { sourceType: "curated_demo", label: "Curated Demo Data", count: 1 },
    ]);
  });

  it("handles empty catalogs cleanly", () => {
    const empty = summarizeProvenance([]);
    expect(empty.total).toBe(0);
    expect(empty.zeroFeePercent).toBe(0);
    expect(empty.latestVerifiedAt).toBeNull();
  });
});
