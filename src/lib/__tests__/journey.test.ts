import { describe, expect, it } from "vitest";
import { buildJourney, stageFor } from "../journey";
import type { MatchesResponse } from "../../types/api";

const empty = { civilianTitle: "", summary: "", bullets: [], competencies: [], status: "DRAFT" as const };
const full = {
  civilianTitle: "Supply Lead",
  summary: "Logistics professional with years of experience leading teams and stores.",
  bullets: ["a", "b", "c"],
  competencies: ["x", "y", "z"],
  status: "PUBLISHED" as const,
};
const matches = (over: Partial<MatchesResponse> = {}): MatchesResponse => ({
  heldSkills: [], gapSkills: [], jobs: [], jobBridges: {}, catalogue: [], courses: [], mentors: [],
  applications: [], invites: [], startedCourseIds: [], requestedMentorIds: [], requestedMentors: [], enrollments: [], ...over,
});

describe("transition journey", () => {
  it("starts at zero with the translate step next, and weights add up to 100", () => {
    const j = buildJourney({ profile: empty, matches: null, family: { done: 0, total: 10 } });
    expect(j.score).toBe(0);
    expect(j.stage).toBe("Just starting");
    expect(j.milestones.reduce((s, m) => s + m.weight, 0)).toBe(100);
    expect(j.next.map((m) => m.id)).toEqual(["translate", "polish"]);
    expect(j.badges.every((b) => !b.earned)).toBe(true);
  });

  it("scores each milestone and unlocks the matching badge", () => {
    const j = buildJourney({ profile: full, matches: matches({ applications: [{ id: 1, jobId: "a", status: "SUBMITTED", interviewMode: null, proposedWindow: null }], startedCourseIds: ["c1"], requestedMentorIds: ["m1"] }), family: { done: 2, total: 10 } });
    expect(j.score).toBe(100);
    expect(j.stage).toBe("Mission ready");
    expect(j.next).toEqual([]);
    const earned = j.badges.filter((b) => b.earned).map((b) => b.id);
    expect(earned).toEqual(expect.arrayContaining(["first-translation", "consent-champion", "applicant", "learner", "connected", "family-ready"]));
  });

  it("never invents progress while matches are still loading", () => {
    const j = buildJourney({ profile: full, matches: null, family: { done: 0, total: 0 } });
    expect(j.score).toBe(55); // translate 20 + polish 10 + publish 25
    expect(j.milestones.find((m) => m.id === "apply")?.done).toBe(false);
    expect(j.milestones.find((m) => m.id === "family")?.done).toBe(false);
  });

  it("awards Noticed for an invite or a shortlist, not for a plain application", () => {
    const base = { profile: full, family: { done: 0, total: 0 } };
    const plain = matches({ applications: [{ id: 1, jobId: "a", status: "SUBMITTED", interviewMode: null, proposedWindow: null }] });
    expect(buildJourney({ ...base, matches: plain }).badges.find((b) => b.id === "noticed")?.earned).toBe(false);
    const shortlisted = matches({ applications: [{ id: 1, jobId: "a", status: "SHORTLISTED", interviewMode: null, proposedWindow: null }] });
    expect(buildJourney({ ...base, matches: shortlisted }).badges.find((b) => b.id === "noticed")?.earned).toBe(true);
    const invited = matches({ invites: [{ id: 2, jobId: "b", status: "SUBMITTED", interviewMode: "VIDEO", proposedWindow: null }] });
    expect(buildJourney({ ...base, matches: invited }).badges.find((b) => b.id === "noticed")?.earned).toBe(true);
  });

  it("names the stages at the right thresholds", () => {
    expect([0, 24, 25, 49, 50, 74, 75, 99, 100].map(stageFor)).toEqual([
      "Just starting", "Just starting", "Building momentum", "Building momentum", "Job-ready", "Job-ready", "Nearly there", "Nearly there", "Mission ready",
    ]);
  });
});
