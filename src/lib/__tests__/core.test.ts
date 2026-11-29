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

describe("OPSEC guard: civilian PII detectors", () => {
  it.each([
    ["email", "reach me at rajesh.nair+jobs@example.co.in please"],
    ["mobile with +91", "call +91 98765 43210 today"],
    ["mobile bare", "call 9876543210 today"],
    ["mobile with hyphen", "call 98765-43210 today"],
    ["mobile with 0 prefix", "call 09876543210 today"],
    ["Aadhaar grouped", "id 2345 6789 0123 on file"],
    ["Aadhaar hyphenated", "id 2345-6789-0123 on file"],
    ["Aadhaar bare, valid checksum", "id 234567890124 on file"],
    ["Aadhaar bare, other valid checksum", "id 987654321096 on file"],
    ["PAN", "my PAN is ABCPE1234F here"],
    ["IFSC", "bank SBIN0001234 branch"],
    ["passport", "passport no: K1234567 expires soon"],
    ["voter id", "Voter ID ABC1234567 issued"],
    ["bank account", "A/C No. 123456789012 at the bank"],
  ])("flags %s", (_label, text) => {
    const result = scanForSensitiveContent(text);
    expect(result.safe).toBe(false);
    expect(result.findings.some((f) => f.category === "PERSONAL_DATA")).toBe(true);
    expect(result.redactedText).toContain("[REDACTED]");
  });

  it("redacts the whole value, leaving no digits or address behind", () => {
    const redacted = redactSensitiveContent("Mail rajesh@example.com or call +91 98765 43210, Aadhaar 2345 6789 0123.");
    expect(redacted).toBe("Mail [REDACTED] or call [REDACTED], Aadhaar [REDACTED].");
  });

  it("requires a valid Verhoeff checksum for bare 12-digit numbers", () => {
    expect(scanForSensitiveContent("order 234567890124 shipped").safe).toBe(false);
    // Same digits with the last one changed fail the checksum, so it is treated as an ordinary number.
    expect(scanForSensitiveContent("order 234567890125 shipped").safe).toBe(true);
    // Numbers that cannot be Aadhaar (leading 0 or 1) are never flagged.
    expect(scanForSensitiveContent("ref 123456789012 and 012345678901").safe).toBe(true);
  });

  it.each([
    "Cut turnaround time by 20 percent across 3 depots",
    "ISO 45001 and ISO 9001 audits for 14-20 LPA roles",
    "Managed 1200 vehicles and a 5000000 rupee budget",
    "Updated 2026-11-20, 3 of 5 required skills, 97% fit",
    "Trained 250 people over 17 years, 9 courses",
    "Visit https://example.com/careers for the SAP MM course",
    "Project code ABCDE-1234 and ticket 4567",
    "Part number 1234567890 was ordered",
    "Model SX-9000 and version 6.8.2",
    "Pincode 411001 in Pune and 560001 in Bengaluru",
    "Passport office queue was long; voter turnout was high; account management skills",
  ])("does not flag ordinary text: %s", (text) => {
    expect(scanForSensitiveContent(text).findings).toEqual([]);
  });

  it("still catches military rules next to civilian PII in one pass", () => {
    const { findings } = scanForSensitiveContent("IC-12345, 5 Para, mail a@b.com");
    expect(findings.map((f) => f.category).sort()).toEqual(["PERSONAL_DATA", "SERVICE_NUMBER", "UNIT_FORMATION"]);
  });

  it("blocks PII in the profile fields scanned before any write", () => {
    expect(scanFields({ summary: "Contact: a.b@example.com", bullets: ["Fine"] }).flagged.summary?.[0].category).toBe("PERSONAL_DATA");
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
  sourceUrl: null, closed: false, postedByEmployer: false, roleTrack: "FULL_TIME", inclusionTags: [],
});

const course = (id: string, teachesSkills: string[], cadres: ReskillingCourse["cadres"]): ReskillingCourse => ({
  id,
  title: id,
  provider: "DGR partner",
  durationWeeks: 8,
  teachesSkills,
  eligibilityNote: "",
  cadres,
  creditBridge: null, sourceUrl: null, postedByProvider: false, closed: false,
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
