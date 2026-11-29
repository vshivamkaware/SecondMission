import { describe, expect, it } from "vitest";
import { cleanSourceUrl, deriveJobId, inferFamily, normalizeFeed, slugify } from "../job-feed";

const options = { today: "2026-11-29", defaultSourceType: "partner_feed" as const };

const valid = {
  title: "Warehouse Supervisor",
  employer: "Example Logistics",
  location: "Nashik",
  sector: "Logistics",
  requiredSkills: ["warehouse", "Inventory Management", "ERP"],
};

describe("job feed normalisation", () => {
  it("accepts a minimal job, canonicalises skills, derives id and family, and applies safe defaults", () => {
    const { accepted, rejected } = normalizeFeed({ jobs: [valid] }, options);
    expect(rejected).toEqual([]);
    expect(accepted).toHaveLength(1);
    const job = accepted[0];
    expect(job.requiredSkills).toEqual(["Warehouse Operations", "Inventory Management", "ERP Systems"]);
    expect(job.id).toBe("job-example-logistics-warehouse-supervisor");
    expect(job.familyId).toBe("SUPPLY_CHAIN");
    expect(job.sourceType).toBe("partner_feed");
    expect(job.lastVerifiedAt).toBe("2026-11-29");
    expect(job.salaryRangeLpa).toBe("Not disclosed");
    expect(job.sourceUrl).toBeNull();
  });

  it("never assumes a listing is zero-fee or employer-verified", () => {
    const [job] = normalizeFeed([valid], options).accepted;
    expect(job.zeroFeeVerified).toBe(false);
    expect(job.verified).toBe(false);
    const [asserted] = normalizeFeed([{ ...valid, zeroFeeVerified: true, employerVerified: true }], options).accepted;
    expect(asserted.zeroFeeVerified).toBe(true);
    expect(asserted.verified).toBe(true);
  });

  it("accepts a bare array as well as { jobs: [...] }", () => {
    expect(normalizeFeed([valid], options).accepted).toHaveLength(1);
    expect(normalizeFeed({ jobs: [valid] }, options).accepted).toHaveLength(1);
  });

  it("deduplicates skills and honours an explicit id, family and source type", () => {
    const [job] = normalizeFeed(
      [{ ...valid, id: "job-custom-1", familyId: "FACILITIES_EHS", sourceType: "dgr_reference", requiredSkills: ["erp", "ERP Systems", "sap"] }],
      options,
    ).accepted;
    expect(job.requiredSkills).toEqual(["ERP Systems"]);
    expect(job.id).toBe("job-custom-1");
    expect(job.familyId).toBe("FACILITIES_EHS");
    expect(job.sourceType).toBe("dgr_reference");
  });

  it.each([
    [{ ...valid, title: "" }, /title is required/],
    [{ ...valid, employer: undefined }, /employer is required/],
    [{ ...valid, requiredSkills: [] }, /requiredSkills must be a list/],
    [{ ...valid, requiredSkills: ["juggling"] }, /unknown skills.*juggling/],
    [{ ...valid, familyId: "NOPE" }, /familyId must be one of/],
    [{ ...valid, sourceType: "scraped" }, /sourceType must be one of/],
    [{ ...valid, zeroFeeVerified: "yes" }, /zeroFeeVerified must be true or false/],
    [{ ...valid, lastVerifiedAt: "2026-02-30" }, /real date/],
    [{ ...valid, lastVerifiedAt: "2027-01-01" }, /future/],
    [{ ...valid, sourceUrl: "ftp://example.com/x" }, /http or https/],
    [{ ...valid, sourceUrl: "https://user:pw@example.com/x" }, /credentials/],
    [{ ...valid, sourceUrl: "not a url" }, /valid URL/],
    [{ ...valid, id: "Bad Id!" }, /id must be/],
    [{ ...valid, employer: "Acme hr@acme.com" }, /personal data/],
    [{ ...valid, location: "Call 98765 43210" }, /personal data/],
    ["just a string", /must be an object/],
    [{ ...valid, requiredSkills: ["warehouse", 42] }, /unknown skills/],
  ])("rejects an invalid entry: %#", (entry, reason) => {
    const { accepted, rejected } = normalizeFeed([entry], options);
    expect(accepted).toEqual([]);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toMatch(reason);
  });

  it("does not flag ordinary civilian job titles that contain operational-sounding words", () => {
    const { accepted } = normalizeFeed([{ ...valid, title: "Deployment Engineer, Operation Manager" }], options);
    expect(accepted).toHaveLength(1);
  });

  it("rejects the second of two jobs with the same id and keeps going", () => {
    const { accepted, rejected } = normalizeFeed([valid, valid, { ...valid, title: "Other Role" }], options);
    expect(accepted.map((j) => j.title)).toEqual(["Warehouse Supervisor", "Other Role"]);
    expect(rejected).toEqual([{ index: 1, title: "Warehouse Supervisor", reason: expect.stringContaining("duplicate id") }]);
  });

  it("rejects malformed feeds and oversize feeds outright", () => {
    expect(() => normalizeFeed({ nope: [] }, options)).toThrow(/array of jobs/);
    expect(() => normalizeFeed("x", options)).toThrow(/array of jobs/);
    expect(() => normalizeFeed(new Array(1001).fill(valid), options)).toThrow(/limit/);
  });

  it("strips control characters and collapses whitespace in text fields", () => {
    const [job] = normalizeFeed([{ ...valid, title: "  Warehouse\u0000\n   Supervisor  " }], options).accepted;
    expect(job.title).toBe("Warehouse Supervisor");
  });
});

describe("job feed helpers", () => {
  it("slugifies and derives bounded ids", () => {
    expect(slugify(" Hello, World! ")).toBe("hello-world");
    const id = deriveJobId("A".repeat(60), "B".repeat(60));
    expect(id.length).toBeLessThanOrEqual(64);
    expect(id).toMatch(/^[a-z0-9-]+$/);
    expect(id.endsWith("-")).toBe(false);
  });

  it("cleans source URLs: http(s) only, no credentials, fragment removed", () => {
    expect(cleanSourceUrl("https://example.com/a?b=1#frag")).toEqual({ url: "https://example.com/a?b=1" });
    expect(cleanSourceUrl("javascript:alert(1)")).toHaveProperty("error");
    expect(cleanSourceUrl("https://u:p@example.com")).toHaveProperty("error");
    expect(cleanSourceUrl(`https://example.com/${"a".repeat(600)}`)).toEqual({ error: "sourceUrl is too long" });
  });

  it("infers the family with the greatest skill overlap, or none", () => {
    expect(inferFamily(["Network Security", "Incident Response", "Risk Assessment"])).toBe("CYBERSECURITY");
    expect(inferFamily(["Healthcare Administration", "Procurement"])).toBe("HEALTHCARE_OPS");
    expect(inferFamily([])).toBeUndefined();
  });

  it("falls back on skill groups when no family lists the skills directly", () => {
    // None of these three is in any family's core list; their groups point at manufacturing and quality.
    expect(inferFamily(["Quality Management Systems", "Root Cause Analysis", "Compliance Auditing"])).toBe("MANUFACTURING_OPS");
    expect(inferFamily(["Business Continuity Planning", "Access Control"])).toBe("CYBERSECURITY");
    expect(inferFamily(["Contract Management", "Stakeholder Management"])).toBe("PROGRAM_MANAGEMENT");
    // Direct overlap still outranks group votes.
    expect(inferFamily(["Healthcare Administration", "Procurement", "Inventory Management"])).toBe("HEALTHCARE_OPS");
  });
});
