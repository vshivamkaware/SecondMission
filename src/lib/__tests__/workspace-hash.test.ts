import { describe, expect, it } from "vitest";
import { resolveWorkspaceHash } from "../workspace-hash";

describe("workspace hash routing", () => {
  it("opens the right section for each landing-page anchor", () => {
    expect(resolveWorkspaceHash("#skill-translator")).toEqual({ tab: "translator", scrollTo: "workspace" });
    expect(resolveWorkspaceHash("#resume-studio")).toEqual({ tab: "resume", scrollTo: "workspace" });
    expect(resolveWorkspaceHash("#verified-jobs")?.tab).toBe("jobs");
    expect(resolveWorkspaceHash("#reskilling")?.tab).toBe("courses");
    expect(resolveWorkspaceHash("#mentors")?.tab).toBe("mentors");
    expect(resolveWorkspaceHash("#family-hub")?.tab).toBe("family");
    expect(resolveWorkspaceHash("#workspace")).toEqual({ tab: "translator", scrollTo: "workspace" });
  });

  it("accepts the id with or without the leading #", () => {
    expect(resolveWorkspaceHash("verified-jobs")).toEqual(resolveWorkspaceHash("#verified-jobs"));
  });

  it("ignores unrelated, empty and prototype-polluting hashes", () => {
    for (const hash of ["", "#", "#how-it-works", "#why-use", "#constructor", "#__proto__", "#toString"]) {
      expect(resolveWorkspaceHash(hash)).toBeNull();
    }
  });
});
