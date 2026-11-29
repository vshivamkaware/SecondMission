import { describe, expect, it } from "vitest";
import type { Job, ReskillingCourse } from "../../types/domain";
import { recommendBridge, scoreJob } from "../matcher";

const job: Job = {
  id: "job-x",
  title: "Supply Chain Lead",
  employer: "Acme",
  location: "Pune",
  sector: "Logistics",
  familyId: "SUPPLY_CHAIN",
  requiredSkills: ["Logistics Planning", "Procurement", "Vendor Management", "Data Analysis"],
  salaryRangeLpa: "10–15",
  verified: true,
  sourceType: "curated_demo",
  lastVerifiedAt: "2026-11-20",
  zeroFeeVerified: true,
  sourceUrl: null, closed: false, postedByEmployer: false, roleTrack: "FULL_TIME", inclusionTags: [],
};

const course = (id: string, teachesSkills: string[], cadres: ReskillingCourse["cadres"]): ReskillingCourse => ({
  id,
  title: id,
  provider: "Provider",
  durationWeeks: 6,
  teachesSkills,
  eligibilityNote: "",
  cadres,
  creditBridge: null, sourceUrl: null, postedByProvider: false, closed: false,
  sourceType: "dgr_reference",
  lastVerifiedAt: "2026-11-15",
  zeroFeeVerified: true,
});

describe("reskilling bridge", () => {
  const match = scoreJob(job, ["Logistics Planning"]);
  const catalogue = [
    course("procure-only", ["Procurement"], ["JCO"]),
    course("covers-three", ["Procurement", "Vendor Management", "Data Analysis"], ["OFFICER"]),
    course("unrelated", ["Avionics Maintenance"], ["JCO"]),
    course("covers-two-eligible", ["Vendor Management", "Data Analysis"], ["JCO"]),
  ];

  it("ranks courses by how many of this job's own gaps they close", () => {
    const bridge = recommendBridge(match, catalogue, "JCO", 3);
    expect(bridge.map((b) => b.course.id)).toEqual(["covers-three", "covers-two-eligible", "procure-only"]);
    expect(bridge[0].closesSkills).toEqual(["Procurement", "Vendor Management", "Data Analysis"]);
  });

  it("flags cadre eligibility without hiding ineligible courses", () => {
    const bridge = recommendBridge(match, catalogue, "JCO", 3);
    expect(bridge.find((b) => b.course.id === "covers-three")?.eligibleForCadre).toBe(false);
    expect(bridge.find((b) => b.course.id === "covers-two-eligible")?.eligibleForCadre).toBe(true);
  });

  it("limits the bridge and never recommends unrelated courses", () => {
    expect(recommendBridge(match, catalogue, "JCO")).toHaveLength(2);
    expect(recommendBridge(match, catalogue, "JCO", 10).map((b) => b.course.id)).not.toContain("unrelated");
  });

  it("returns an empty bridge when there are no gaps", () => {
    const full = scoreJob(job, job.requiredSkills);
    expect(full.missingSkills).toEqual([]);
    expect(recommendBridge(full, catalogue, "JCO")).toEqual([]);
  });
});
