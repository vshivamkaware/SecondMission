import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { initializeSchema } from "../db";
import { recommendBridge } from "../matcher";
import { seedDatabase } from "../seed";
import { AGNIVEER_MAX_YEARS, CADRE_LABELS, CIVILIAN_FAMILIES, NSQF_BY_CADRE } from "../taxonomy";
import { translateExperience } from "../translator";
import { parseTranslatorInput } from "../validate";
import type { CivilianRoleFamilyId, ReskillingCourse, TranslatorInput } from "../../types/domain";

const base: TranslatorInput = {
  branch: "ARMY",
  cadre: "AGNIVEER",
  roleFamily: "FLEET_VEHICLE_MAINTENANCE",
  yearsOfService: 4,
  taskIds: ["t-maint", "t-convoy"],
  accomplishments: "",
};

describe("NCO occupation codes", () => {
  it("gives every civilian family a unique 4-digit NCO code and title", () => {
    const codes = (Object.keys(CIVILIAN_FAMILIES) as CivilianRoleFamilyId[]).map((id) => CIVILIAN_FAMILIES[id].nco);
    for (const nco of codes) {
      expect(nco.code).toMatch(/^\d{4}$/);
      expect(nco.title.length).toBeGreaterThan(5);
    }
    expect(new Set(codes.map((c) => c.code)).size).toBe(codes.length);
  });

  it("returns the NCO code and title on every role match", () => {
    const result = translateExperience({ ...base, cadre: "JCO", yearsOfService: 17 });
    expect(result.roleMatches).toHaveLength(3);
    for (const match of result.roleMatches) {
      expect(match.ncoCode).toBe(CIVILIAN_FAMILIES[match.familyId].nco.code);
      expect(match.ncoTitle).toBe(CIVILIAN_FAMILIES[match.familyId].nco.title);
    }
  });
});

describe("Agniveer 4-year exit track", () => {
  it("is a labelled cadre with its own NSQF note", () => {
    expect(CADRE_LABELS.AGNIVEER).toMatch(/Agniveer/);
    expect(NSQF_BY_CADRE.AGNIVEER).toMatch(/NSQF Level 4–5/);
    expect(NSQF_BY_CADRE.AGNIVEER).toMatch(/Agniveer Skill Certificate/);
  });

  it("translates an Agniveer profile deterministically with a suitable title", () => {
    const a = translateExperience(base);
    const b = translateExperience(base);
    expect(a).toEqual(b);
    expect(a.nsqfEquivalent).toBe(NSQF_BY_CADRE.AGNIVEER);
    expect(a.suggestedTitle).toMatch(/Associate$/);
    expect(a.roleMatches.every((m) => /^\d{4}$/.test(m.ncoCode))).toBe(true);
  });

  it("accepts up to the four-year term and rejects a longer Agniveer service", () => {
    expect(parseTranslatorInput({ ...base, yearsOfService: AGNIVEER_MAX_YEARS }).ok).toBe(true);
    const tooLong = parseTranslatorInput({ ...base, yearsOfService: AGNIVEER_MAX_YEARS + 1 });
    expect(tooLong.ok).toBe(false);
    expect(parseTranslatorInput({ ...base, cadre: "JCO", yearsOfService: 17 }).ok).toBe(true);
    expect(parseTranslatorInput({ ...base, cadre: "OFFICERS" }).ok).toBe(false);
  });
});

describe("Agniveer in the database", () => {
  it("seeds an Agniveer profile, opens OR courses to Agniveers and adds credit bridges", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON;");
    initializeSchema(db);
    seedDatabase(db);

    const profile = db.prepare("SELECT cadre, status, years_of_service FROM veteran_profiles WHERE id = 'vet-peer-agni'").get() as { cadre: string; status: string; years_of_service: number };
    expect(profile).toEqual({ cadre: "AGNIVEER", status: "PUBLISHED", years_of_service: 4 });

    const courses = db.prepare("SELECT id, cadres, credit_bridge FROM reskilling_courses").all() as { id: string; cadres: string; credit_bridge: string | null }[];
    for (const c of courses) {
      const cadres = JSON.parse(c.cadres) as string[];
      if (cadres.includes("OR")) expect(cadres, c.id).toContain("AGNIVEER");
    }
    const bridged = courses.filter((c) => c.credit_bridge);
    expect(bridged.length).toBeGreaterThanOrEqual(3);
    for (const c of bridged) expect(c.credit_bridge).toMatch(/IGNOU/);
    db.close();
  });

  it("recommends a credit-bridge course as eligible for an Agniveer", () => {
    const course: ReskillingCourse = {
      id: "c1", title: "C1", provider: "P", durationWeeks: 8, teachesSkills: ["Data Analysis"], eligibilityNote: "", cadres: ["OR", "AGNIVEER"],
      creditBridge: "IGNOU bridge", sourceUrl: null, postedByProvider: false, closed: false, sourceType: "curated_demo", lastVerifiedAt: "2026-11-20", zeroFeeVerified: true,
    };
    const job = { job: { id: "j" }, scorePercent: 50, matchedSkills: [], missingSkills: ["Data Analysis"] } as never;
    const [rec] = recommendBridge(job, [course], "AGNIVEER");
    expect(rec.eligibleForCadre).toBe(true);
    expect(rec.course.creditBridge).toBe("IGNOU bridge");
  });

  it("upgrades an older database: widens the cadre CHECK and keeps every row and reference", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON;");
    // The pre-Agniveer shape of the two tables involved.
    db.exec(`
      CREATE TABLE veteran_profiles (
        id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        branch TEXT NOT NULL CHECK (branch IN ('ARMY','NAVY','AIR_FORCE')),
        cadre TEXT NOT NULL CHECK (cadre IN ('OFFICER','JCO','OR')),
        role_family TEXT NOT NULL,
        years_of_service INTEGER NOT NULL CHECK (years_of_service BETWEEN 0 AND 45),
        task_ids TEXT NOT NULL DEFAULT '[]',
        civilian_title TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL DEFAULT '',
        competencies TEXT NOT NULL DEFAULT '[]',
        bullets TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PUBLISHED')),
        consent_given INTEGER NOT NULL DEFAULT 0 CHECK (consent_given IN (0,1)),
        share_family_progress INTEGER NOT NULL DEFAULT 1 CHECK (share_family_progress IN (0,1)),
        updated_at TEXT NOT NULL
      );
      INSERT INTO veteran_profiles (id, display_name, branch, cadre, role_family, years_of_service, updated_at)
        VALUES ('vet-old', 'Old Vet', 'ARMY', 'JCO', 'LOGISTICS_CONVOY', 17, '2026-01-01');
    `);
    expect(() => db.exec("INSERT INTO veteran_profiles (id, display_name, branch, cadre, role_family, years_of_service, updated_at) VALUES ('x','x','ARMY','AGNIVEER','LOGISTICS_CONVOY',3,'t')")).toThrow();

    initializeSchema(db);

    expect(db.prepare("SELECT display_name, cadre FROM veteran_profiles WHERE id = 'vet-old'").get()).toMatchObject({ display_name: "Old Vet", cadre: "JCO" });
    db.exec("INSERT INTO veteran_profiles (id, display_name, branch, cadre, role_family, years_of_service, updated_at) VALUES ('vet-new','New','ARMY','AGNIVEER','LOGISTICS_CONVOY',3,'t')");
    expect(db.prepare("SELECT cadre FROM veteran_profiles WHERE id = 'vet-new'").get()).toMatchObject({ cadre: "AGNIVEER" });
    // Tables that reference profiles still work (foreign keys back on, no orphans).
    expect(db.prepare("PRAGMA foreign_keys").get()).toMatchObject({ foreign_keys: 1 });
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    // Running the upgrade again changes nothing.
    initializeSchema(db);
    expect((db.prepare("SELECT COUNT(*) AS n FROM veteran_profiles").get() as { n: number }).n).toBe(2);
    db.close();
  });
});
