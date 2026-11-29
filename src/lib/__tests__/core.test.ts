import { describe, expect, it } from "vitest";
import type { Job, Mentor, ReskillingCourse, TranslatorInput } from "../../types/domain";
import { matchJobs, matchMentors, recommendCourses, scoreJob, topGapSkills } from "../matcher";
import { redactSensitiveContent, scanFields, scanForSensitiveContent } from "../opsec";
import { heldSkills, translateExperience } from "../translator";

describe("OPSEC guard", () => {
  it.each([
    ["IC-12345", "SERVICE_NUMBER"],
    ["JC 98765", "SERVICE_NUMBER"],
    ["1234567A", "SERVICE_NUMBER"],
    ["5th Battalion", "UNIT_FORMATION"],
    ["Rajput Regiment", "UNIT_FORMATION"],
    ["No. 7 Squadron", "UNIT_FORMATION"],
    ["INS Vikrant", "UNIT_FORMATION"],
    ["Command HQ", "UNIT_FORMATION"],
    ["classified", "OPERATIONAL_TERM"],
    ["top secret", "OPERATIONAL_TERM"],
    ["deployment", "OPERATIONAL_TERM"],
    ["Operation Meghdoot", "OPERATIONAL_TERM"],
    ["patrol coordinates", "OPERATIONAL_TERM"],
    ["LAC", "OPERATIONAL_TERM"],
    ["forward base", "LOCATION"],
    ["Siachen", "LOCATION"],
  ])("flags %s as %s", (text, category) => {
    const result = scanForSensitiveContent(`I served at ${text} for years`);
    expect(result.safe).toBe(false);
    expect(result.findings.some((f) => f.category === category)).toBe(true);
  });

  it("leaves ordinary civilian-safe text untouched", () => {
    const text = "Managed logistics operations and ISO 45001 audits for a team of 40.";
    const result = scanForSensitiveContent(text);
    expect(result.safe).toBe(true);
    expect(result.redactedText).toBe(text);
  });

  it("redacts every finding and the result is itself safe", () => {
    const text = "Posted with IC-12345 in 5th Battalion during Operation Vijay deployment.";
    const redacted = redactSensitiveContent(text);
    expect(redacted).not.toMatch(/IC-12345|Battalion|Vijay|deployment/i);
    expect(redacted).toContain("[REDACTED]");
    expect(scanForSensitiveContent(redacted).safe).toBe(true);
  });

  it("merges overlapping matches into a single redaction", () => {
    const { findings } = scanForSensitiveContent("Top secret classified plan");
    expect(findings).toHaveLength(2);
  });

  it("handles empty input", () => {
    expect(scanForSensitiveContent("")).toEqual({ safe: true, findings: [], redactedText: "" });
  });

  it("scans named fields and reports only the flagged ones", () => {
    const scan = scanFields({ summary: "Clean summary", bullets: ["Led LAC patrol", "Fine"] });
    expect(scan.safe).toBe(false);
    expect(Object.keys(scan.flagged)).toEqual(["bullets"]);
  });
});

describe("OPSEC guard: expanded Indian Armed Forces patterns", () => {
  it.each([
    ["Op Rakshak", "OPERATIONAL_TERM"],
    ["Op-Parakram", "OPERATIONAL_TERM"],
    ["Operation Vijay", "OPERATIONAL_TERM"],
    ["Line of Control", "OPERATIONAL_TERM"],
    ["line of actual control", "OPERATIONAL_TERM"],
    ["5 Para", "UNIT_FORMATION"],
    ["3 GR", "UNIT_FORMATION"],
    ["10 Sikh", "UNIT_FORMATION"],
    ["Mahar Regiment", "UNIT_FORMATION"],
    ["Sikh Regt", "UNIT_FORMATION"],
    ["Gorkha Rifles", "UNIT_FORMATION"],
    ["Maratha Light Infantry", "UNIT_FORMATION"],
    ["Para (SF)", "UNIT_FORMATION"],
    ["Para Commando", "UNIT_FORMATION"],
    ["Armd", "UNIT_FORMATION"],
    ["Arty", "UNIT_FORMATION"],
    ["Rif", "UNIT_FORMATION"],
    ["Bn", "UNIT_FORMATION"],
    ["Regt", "UNIT_FORMATION"],
    ["AFB", "UNIT_FORMATION"],
    ["forward post", "LOCATION"],
    ["border sector", "LOCATION"],
    ["sector HQ", "LOCATION"],
    ["cantonment sector", "LOCATION"],
    ["ops cantonment", "LOCATION"],
  ])("flags %s as %s", (text, category) => {
    const result = scanForSensitiveContent(`I served at ${text} for years`);
    expect(result.safe).toBe(false);
    expect(result.findings.some((f) => f.category === category)).toBe(true);
    expect(result.redactedText).toContain("[REDACTED]");
  });

  it.each([
    "Managed a warehouse in Pune and a hub in Bengaluru",
    "Worked in the banking sector and the private sector",
    "Led operations for a plant in Navi Mumbai",
    "Operation Manager for a logistics firm",
    "Op Ed writer and Op Amp circuit design",
    "Lived near the Pune cantonment area",
    "Wrote a paragraph about the Sikh community festival",
    "Supply chain optimization with ISO 45001 audits",
  ])("does not flag ordinary civilian text: %s", (text) => {
    expect(scanForSensitiveContent(text).safe).toBe(true);
  });

  it("documents the accepted trade-off: a number directly before a regiment name reads as a unit", () => {
    const { findings } = scanForSensitiveContent("Trained 12 Jat students in welding");
    expect(findings.map((f) => f.match)).toEqual(["12 Jat"]);
  });

  it("redacts shorthand units and codenames together without leaving fragments", () => {
    const redacted = redactSensitiveContent("Posted to 5 Para during Op Rakshak near the Line of Control.");
    expect(redacted).not.toMatch(/Para|Rakshak|Line of Control/);
    expect(scanForSensitiveContent(redacted).safe).toBe(true);
  });
});

const base: TranslatorInput = {
  branch: "ARMY",
  cadre: "JCO",
  roleFamily: "LOGISTICS_CONVOY",
  yearsOfService: 17,
  taskIds: ["t-convoy", "t-inventory", "t-lead", "t-train"],
  accomplishments: "",
};

describe("skill translator", () => {
  it("maps an Army JCO logistics veteran to supply chain first", () => {
    const result = translateExperience(base);
    expect(result.roleMatches[0].familyId).toBe("SUPPLY_CHAIN");
    expect(result.competencies).toContain("Supply Chain Optimization");
    expect(result.competencies).toContain("Cross-Functional Team Leadership");
  });

  it("maps a Navy OR maintenance technician to manufacturing operations", () => {
    const result = translateExperience({
      ...base,
      branch: "NAVY",
      cadre: "OR",
      roleFamily: "FLEET_VEHICLE_MAINTENANCE",
      taskIds: ["t-maint", "t-electrical", "t-lead"],
    });
    expect(result.roleMatches[0].familyId).toBe("MANUFACTURING_OPS");
    expect(result.competencies).toContain("Preventive Maintenance Planning");
  });

  it("maps an IAF JCO avionics veteran to aviation maintenance", () => {
    const result = translateExperience({
      ...base,
      branch: "AIR_FORCE",
      roleFamily: "AVIATION_MRO",
      taskIds: ["t-avionics", "t-risk", "t-train"],
    });
    expect(result.roleMatches[0].familyId).toBe("AVIATION_MAINTENANCE");
  });

  it("maps an Army Officer in communications to cybersecurity", () => {
    const result = translateExperience({
      ...base,
      cadre: "OFFICER",
      roleFamily: "COMMS_RADAR",
      yearsOfService: 12,
      taskIds: ["t-comms", "t-infosec", "t-project"],
    });
    expect(result.roleMatches[0].familyId).toBe("CYBERSECURITY");
  });

  it("returns three ranked matches with fit between 0 and 100", () => {
    const { roleMatches } = translateExperience(base);
    expect(roleMatches).toHaveLength(3);
    for (const m of roleMatches) {
      expect(m.fitPercent).toBeGreaterThanOrEqual(0);
      expect(m.fitPercent).toBeLessThanOrEqual(100);
      expect(m.rationale.length).toBeGreaterThan(0);
    }
    expect(roleMatches[0].fitPercent).toBeGreaterThanOrEqual(roleMatches[1].fitPercent);
    expect(roleMatches[1].fitPercent).toBeGreaterThanOrEqual(roleMatches[2].fitPercent);
  });

  it("is deterministic", () => {
    expect(translateExperience(base)).toEqual(translateExperience(base));
  });

  it("differs by cadre in NSQF alignment and title", () => {
    const officer = translateExperience({ ...base, cadre: "OFFICER" });
    const jco = translateExperience(base);
    const other = translateExperience({ ...base, cadre: "OR" });
    expect(new Set([officer.nsqfEquivalent, jco.nsqfEquivalent, other.nsqfEquivalent]).size).toBe(3);
    expect(officer.suggestedTitle).toMatch(/Manager$/);
    expect(other.suggestedTitle).toMatch(/Specialist$/);
  });

  it("always produces at least three bullets, even with no tasks", () => {
    expect(translateExperience({ ...base, taskIds: [] }).bullets).toHaveLength(3);
    expect(translateExperience({ ...base, taskIds: ["t-lean"] }).bullets).toHaveLength(3);
  });

  it("redacts sensitive accomplishment text and rewrites jargon", () => {
    const { bullets } = translateExperience({
      ...base,
      accomplishments:
        "Trained 30 jawans in SOPs at 5th Battalion during Operation Vijay. Cut vehicle turnaround time by 20 percent.",
    });
    const joined = bullets.join(" ");
    expect(joined).not.toMatch(/Battalion|Vijay|jawans|SOPs/i);
    expect(joined).toContain("team members");
    expect(bullets.every((b) => !/\s(?:in|at|during|with)$/i.test(b))).toBe(true);
    expect(joined).toContain("Cut vehicle turnaround time by 20 percent");
  });

  it("drops sentences that are mostly sensitive instead of leaving nonsense fragments", () => {
    const { bullets } = translateExperience({
      ...base,
      accomplishments:
        "Served with 5 Para during Op Rakshak near the Line of Control. Managed a team in Pune and Bengaluru. Cut vehicle turnaround time by 20 percent.",
    });
    const joined = bullets.join(" | ");
    expect(joined).not.toMatch(/Served with|during near|REDACTED|Para|Rakshak|Line of Control/);
    expect(bullets).toContain("Managed a team in Pune and Bengaluru");
    expect(bullets).toContain("Cut vehicle turnaround time by 20 percent");
  });

  it("holds only skills with sufficient evidence", () => {
    const skills = heldSkills(base);
    expect(skills).toContain("Logistics Planning");
    expect(skills).not.toContain("Avionics Maintenance");
  });
});

const job = (id: string, requiredSkills: string[]): Job => ({
  id,
  title: id,
  employer: "Acme",
  location: "Pune",
  sector: "Logistics",
  familyId: "SUPPLY_CHAIN",
  requiredSkills,
  salaryRangeLpa: "10–15",
  verified: true,
  sourceType: "curated_demo",
  lastVerifiedAt: "2026-11-20",
  zeroFeeVerified: true,
});

const course = (id: string, teachesSkills: string[], cadres: ReskillingCourse["cadres"]): ReskillingCourse => ({
  id,
  title: id,
  provider: "DGR partner",
  durationWeeks: 8,
  teachesSkills,
  eligibilityNote: "",
  cadres,
  sourceType: "dgr_reference",
  lastVerifiedAt: "2026-11-15",
  zeroFeeVerified: true,
});

const mentor = (id: string, skills: string[], fromBranch: Mentor["fromBranch"]): Mentor => ({
  id,
  name: id,
  fromBranch,
  fromRole: "Logistics",
  toRole: "Lead",
  employer: "Acme",
  skills,
  bio: "",
});

describe("match engine", () => {
  const held = ["Logistics Planning", "Inventory Management", "Team Leadership"];

  it("scores as the share of required skills held", () => {
    const m = scoreJob(job("a", ["Logistics Planning", "Inventory Management", "Data Analysis", "Procurement"]), held);
    expect(m.scorePercent).toBe(50);
    expect(m.matchedSkills).toEqual(["Logistics Planning", "Inventory Management"]);
    expect(m.missingSkills).toEqual(["Data Analysis", "Procurement"]);
  });

  it("scores 0 for a job with no requirements", () => {
    expect(scoreJob(job("none", []), held).scorePercent).toBe(0);
  });

  it("sorts by score then id for stable ordering", () => {
    const matches = matchJobs(
      [job("b", ["Logistics Planning"]), job("a", ["Logistics Planning"]), job("c", ["Procurement"])],
      held,
    );
    expect(matches.map((m) => m.job.id)).toEqual(["a", "b", "c"]);
  });

  it("ranks gap skills by how often they block top jobs", () => {
    const matches = matchJobs(
      [job("a", ["Procurement", "Data Analysis"]), job("b", ["Procurement", "Vendor Management"])],
      held,
    );
    expect(topGapSkills(matches)[0]).toBe("Procurement");
  });

  it("recommends courses by gaps closed and flags cadre eligibility", () => {
    const recs = recommendCourses(
      ["Procurement", "Data Analysis"],
      [
        course("one", ["Procurement"], ["OR"]),
        course("two", ["Procurement", "Data Analysis"], ["OFFICER"]),
        course("none", ["Avionics Maintenance"], ["OR"]),
      ],
      "OR",
    );
    expect(recs.map((r) => r.course.id)).toEqual(["two", "one"]);
    expect(recs[0].eligibleForCadre).toBe(false);
    expect(recs[1].eligibleForCadre).toBe(true);
    expect(recs[0].closesSkills).toEqual(["Procurement", "Data Analysis"]);
  });

  it("ranks mentors by shared skills, gap coverage and branch", () => {
    const ranked = matchMentors(
      [
        mentor("far", ["Avionics Maintenance"], "NAVY"),
        mentor("gap", ["Procurement"], "NAVY"),
        mentor("shared", ["Logistics Planning", "Inventory Management"], "ARMY"),
      ],
      held,
      ["Procurement"],
      "ARMY",
    );
    expect(ranked.map((r) => r.mentor.id)).toEqual(["shared", "gap", "far"]);
    expect(ranked[0].relevanceScore).toBe(3);
    expect(ranked[1].gapSkillsCovered).toEqual(["Procurement"]);
  });
});
