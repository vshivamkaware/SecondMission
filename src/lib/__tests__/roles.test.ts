import { describe, expect, it } from "vitest";
import { isPublicPath, roleHomeFor } from "../roles";

describe("account routing", () => {
  it("sends each account type to its own home", () => {
    expect(roleHomeFor("veteran")).toBe("/workspace");
    expect(roleHomeFor("employer")).toBe("/employer");
    expect(roleHomeFor("family")).toBe("/family");
  });

  it("makes only the front page, login and trust pages public", () => {
    for (const p of ["/", "/login", "/safeguards", "/how-it-works", "/impact", "/api-docs"]) expect(isPublicPath(p), p).toBe(true);
    for (const p of ["/workspace", "/translator", "/resume", "/jobs", "/employer", "/family", "/family-hub", "/api/profile"]) {
      expect(isPublicPath(p), p).toBe(false);
    }
    // Look-alike prefixes must not leak a private page.
    expect(isPublicPath("/loginx")).toBe(false);
    expect(isPublicPath("/safeguards-admin")).toBe(false);
  });
});
