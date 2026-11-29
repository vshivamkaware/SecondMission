import { describe, expect, it } from "vitest";
import { matchJobs, scoreJob } from "../matcher";
import { getDb } from "../db";
import { findSkillsInText, isKnownSkill, resolveSkillName, skillGroupLabel, SKILL_GROUPS, SKILLS } from "../skills";
import { CIVILIAN_FAMILIES, ROLE_FAMILIES, TASKS } from "../taxonomy";
import { heldSkills, translateExperience } from "../translator";
import type { Job, TranslatorInput } from "../../types/domain";

process.env.SECONDMISSION_DB = ":memory:";

describe("skill vocabulary integrity", () => {
  it("has unique canonical names and valid groups", () => {
    const names = SKILLS.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
    const groupIds = new Set(SKILL_GROUPS.map((g) => g.id));
    for (const s of SKILLS) expect(groupIds.has(s.group), `${s.name} group`).toBe(true);
    expect(SKILLS.length).toBeGreaterThanOrEqual(40);
  });

  it("keeps aliases lowercase, non-empty and unambiguous across skills", () => {
    const seen = new Map<string, string>();
    for (const s of SKILLS) {
      expect(s.aliases.length, s.name).toBeGreaterThan(0);
      for (const alias of s.aliases) {
        expect(alias, `${s.name} alias`).toBe(alias.toLowerCase().trim());
        expect(alias.length).toBeGreaterThan(1);
        const owner = seen.get(alias);
        expect(owner === undefined || owner === s.name, `alias "${alias}" used by ${owner} and ${s.name}`).toBe(true);
        seen.set(alias, s.name);
      }
      // A canonical name must not be an alias of a different skill.
      const clash = seen.get(s.name.toLowerCase());
      expect(clash === undefined || clash === s.name).toBe(true);
    }
  });

  it("covers every skill referenced by role families, tasks and civilian families", () => {
    const referenced = new Set<string>([
      ...Object.values(ROLE_FAMILIES).flatMap((f) => f.skills),
      ...TASKS.flatMap((t) => t.skills),
      ...Object.values(CIVILIAN_FAMILIES).flatMap((f) => f.skills),
    ]);
    for (const skill of referenced) expect(isKnownSkill(skill), `${skill} missing from skills.json`).toBe(true);
  });

  it("covers every skill used by seeded jobs, courses and mentors", () => {
    getDb();
    const rows = [
      ...getDb().prepare("SELECT required_skills AS s FROM jobs").all(),
      ...getDb().prepare("SELECT teaches_skills AS s FROM reskilling_courses").all(),
      ...getDb().prepare("SELECT skills AS s FROM mentors").all(),
    ] as { s: string }[];
    expect(rows.length).toBeGreaterThan(20);
    for (const { s } of rows) for (const skill of JSON.parse(s) as string[]) expect(isKnownSkill(skill), `${skill} in seed`).toBe(true);
  });

  it("describes each task with known skills and a unique id", () => {
    expect(new Set(TASKS.map((t) => t.id)).size).toBe(TASKS.length);
    for (const t of TASKS) expect(t.skills.every(isKnownSkill), t.id).toBe(true);
  });
});

describe("skill recognition", () => {
  it("finds skills from plain-English phrasing, case-insensitively and with plurals", () => {
    const found = findSkillsInText("Forecast demand for 40 depots and ran the WAREHOUSE in SAP; wrote SOPs and managed stakeholders.");
    expect(found).toEqual(expect.arrayContaining(["Demand Forecasting", "Warehouse Operations", "ERP Systems", "Technical Writing", "Stakeholder Management"]));
  });

  it("matches whole phrases only", () => {
    expect(findSkillsInText("The leaner approach was radically different")).toEqual([]);
    expect(findSkillsInText("a sapling and a wmsx code")).toEqual([]);
    expect(findSkillsInText("")).toEqual([]);
  });

  it("returns each skill once, in vocabulary order", () => {
    const found = findSkillsInText("warehouse warehouse warehousing, then logistics");
    expect(found).toEqual(["Logistics Planning", "Warehouse Operations"]);
  });

  it("resolves canonical names and aliases to the canonical name", () => {
    expect(resolveSkillName("  erp  ")).toBe("ERP Systems");
    expect(resolveSkillName("Route Optimisation")).toBe("Route Optimization");
    expect(resolveSkillName("logistics planning")).toBe("Logistics Planning");
    expect(resolveSkillName("underwater basket weaving")).toBeUndefined();
  });

  it("labels skills with their group", () => {
    expect(skillGroupLabel("Warehouse Operations")).toBe("Supply chain & logistics");
    expect(skillGroupLabel("unknown")).toBeUndefined();
  });
});

const base: TranslatorInput = {
  branch: "ARMY",
  cadre: "JCO",
  roleFamily: "PERSONNEL_TRAINING_ADMIN",
  yearsOfService: 10,
  taskIds: ["t-records"],
  accomplishments: "",
};

describe("translator and matcher use the vocabulary", () => {
  it("reports skills recognised in the accomplishments text", () => {
    const result = translateExperience({ ...base, accomplishments: "Forecast demand and ran the warehouse stock records in SAP." });
    expect(result.detectedSkills).toEqual(expect.arrayContaining(["Demand Forecasting", "Warehouse Operations", "ERP Systems"]));
  });

  it("counts text-recognised skills as evidence, so the veteran can claim them", () => {
    expect(heldSkills(base)).not.toContain("Demand Forecasting");
    expect(heldSkills({ ...base, evidenceText: "Forecast demand for all depots" })).toContain("Demand Forecasting");
  });

  it("never analyses sensitive text: skills inside a redacted phrase are not credited", () => {
    const result = translateExperience({ ...base, accomplishments: "Forecast demand during Op Rakshak at 5 Para" });
    expect(result.detectedSkills).toContain("Demand Forecasting");
    const hidden = translateExperience({ ...base, accomplishments: "Op Forecast" });
    expect(hidden.detectedSkills).not.toContain("Demand Forecasting");
  });

  it("new tasks feed civilian competencies and held skills", () => {
    const result = translateExperience({ ...base, taskIds: ["t-warehouse", "t-contract"] });
    expect(result.competencies).toEqual(expect.arrayContaining(["Warehouse & Depot Operations", "Contract & Stakeholder Management"]));
    expect(heldSkills({ ...base, taskIds: ["t-warehouse"] })).toContain("Warehouse Operations");
  });

  it("lets a job requiring a new skill match once the veteran has evidence", () => {
    const job: Job = {
      id: "job-wh", title: "Warehouse Operations Manager", employer: "Acme", location: "Pune", sector: "Logistics",
      familyId: "SUPPLY_CHAIN", requiredSkills: ["Warehouse Operations", "ERP Systems", "Inventory Management"],
      salaryRangeLpa: "10-14", verified: true, sourceType: "curated_demo", lastVerifiedAt: "2026-11-20", zeroFeeVerified: true, sourceUrl: null, closed: false, postedByEmployer: false, roleTrack: "FULL_TIME", inclusionTags: [],
    };
    const without = scoreJob(job, heldSkills({ ...base, roleFamily: "LOGISTICS_CONVOY", taskIds: [] }));
    const withEvidence = scoreJob(job, heldSkills({ ...base, roleFamily: "LOGISTICS_CONVOY", taskIds: ["t-warehouse"], evidenceText: "Managed ERP stock records" }));
    expect(withEvidence.scorePercent).toBeGreaterThan(without.scorePercent);
    expect(matchJobs([job], ["Warehouse Operations"])[0].matchedSkills).toEqual(["Warehouse Operations"]);
  });
});
