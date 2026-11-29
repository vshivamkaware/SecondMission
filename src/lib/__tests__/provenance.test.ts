import { describe, expect, it } from "vitest";
import { formatVerifiedDate, isDemoSource, provenanceLabel } from "../provenance";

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
});
