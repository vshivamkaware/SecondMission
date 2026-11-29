import { describe, expect, it } from "vitest";
import type { MatchesResponse } from "../../types/api";
import type { Job, JobMatch } from "../../types/domain";
import { buildOverview } from "../overview";

const job = (id: string, title: string, employer: string): Job => ({
  id,
  title,
  employer,
  location: "Pune",
  sector: "Logistics",
  familyId: "SUPPLY_CHAIN",
  requiredSkills: ["Warehouse Operations"],
  salaryRangeLpa: "8-10",
  verified: true,
  sourceType: "curated_demo",
  lastVerifiedAt: "2026-11-20",
  zeroFeeVerified: true,
  sourceUrl: null, closed: false, postedByEmployer: false, roleTrack: "FULL_TIME", inclusionTags: [],
});

const match = (score: number, j: Job): JobMatch => ({ job: j, scorePercent: score, matchedSkills: [], missingSkills: [] });

const matches = (over: Partial<MatchesResponse> = {}): MatchesResponse => ({
  heldSkills: ["Logistics Planning", "Inventory Management", "Team Leadership"],
  gapSkills: ["Data Analysis", "Procurement"],
  jobs: [match(80, job("a", "Warehouse Operations Manager", "Blue Dart")), match(60, job("b", "Fleet Lead", "Mahindra"))],
  jobBridges: {},
  catalogue: [],
  courses: [],
  mentors: [],
  applications: [],
  invites: [],
  startedCourseIds: [],
  requestedMentorIds: [],
  requestedMentors: [], enrollments: [],
  ...over,
});

const byId = (stats: ReturnType<typeof buildOverview>) => Object.fromEntries(stats.map((s) => [s.id, s]));

describe("workspace overview", () => {
  it("always reports four stats in a fixed order", () => {
    expect(buildOverview({ status: "DRAFT" }, matches()).map((s) => s.id)).toEqual(["profile", "skills", "match", "actions"]);
    expect(buildOverview({ status: "DRAFT" }, null).map((s) => s.id)).toEqual(["profile", "skills", "match", "actions"]);
  });

  it("says plainly who can see the profile", () => {
    expect(byId(buildOverview({ status: "DRAFT" }, matches())).profile).toMatchObject({ value: "Draft", caption: "Private to you until you consent" });
    expect(byId(buildOverview({ status: "PUBLISHED" }, matches())).profile).toMatchObject({ value: "Published", caption: "Visible to verified employers" });
  });

  it("derives skills, best match and gaps from the matches response", () => {
    const s = byId(buildOverview({ status: "DRAFT" }, matches()));
    expect(s.skills).toMatchObject({ value: "3", caption: "2 gap skills to close" });
    expect(s.match).toMatchObject({ value: "80%", caption: "Warehouse Operations Manager, Blue Dart" });
  });

  it("uses singular wording for one gap and none for zero", () => {
    expect(byId(buildOverview({ status: "DRAFT" }, matches({ gapSkills: ["Procurement"] }))).skills.caption).toBe("1 gap skill to close");
    expect(byId(buildOverview({ status: "DRAFT" }, matches({ gapSkills: [] }))).skills.caption).toBe("No gap skills");
  });

  it("adds up applications, pathways and mentor intros as actions taken", () => {
    const s = byId(
      buildOverview(
        { status: "DRAFT" },
        matches({
          applications: [{ id: 1, jobId: "a", status: "SUBMITTED", interviewMode: null, proposedWindow: null }, { id: 2, jobId: "b", status: "PLACED", interviewMode: null, proposedWindow: null }],
          startedCourseIds: ["course-dgr-scm"],
          requestedMentorIds: ["m1"],
        }),
      ),
    );
    expect(s.actions).toMatchObject({ value: "4", caption: "2 applied · 1 pathway · 1 mentor intro" });
    expect(byId(buildOverview({ status: "DRAFT" }, matches())).actions).toMatchObject({ value: "0", caption: "0 applied · 0 pathways · 0 mentor intros" });
  });

  it("handles an empty job list without inventing a match", () => {
    expect(byId(buildOverview({ status: "DRAFT" }, matches({ jobs: [] }))).match).toMatchObject({ value: "—", caption: "No jobs to match yet" });
  });

  it("shows placeholders, never made-up numbers, while matches are unavailable", () => {
    const s = byId(buildOverview({ status: "PUBLISHED" }, null));
    expect(s.profile.value).toBe("Published"); // known without the network
    for (const id of ["skills", "match", "actions"] as const) {
      expect(s[id].value).toBe("—");
      expect(s[id].caption).toBe("Loading your matches");
    }
  });
});
