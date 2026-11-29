import { describe, expect, it } from "vitest";
import { ALL_NAV_ITEMS, NAV_GROUPS, filterNavItems, isHomeHashLink, navGroupsFor, resolveNavHref } from "../nav";
import { resolveWorkspaceHash } from "../workspace-hash";

describe("navigation model", () => {
  it("keeps the workspace entry points, with their exact labels, as the first group", () => {
    const roles = NAV_GROUPS[0];
    expect(roles.ariaLabel).toBe("Your workspace");
    expect(roles.items.map((i) => [i.label, i.href])).toEqual([
      ["Veteran Workspace", "/workspace"],
      ["Employer Dashboard", "/employer"],
      ["Family View", "/family"],
      ["Impact & SaaS Metrics", "/impact"],
    ]);
  });

  it("shows each account type only its own workspace, never another role's pages", () => {
    const hrefs = (role: Parameters<typeof navGroupsFor>[0]) => navGroupsFor(role).flatMap((g) => g.items.map((i) => i.href));
    expect(hrefs("veteran")).toEqual(expect.arrayContaining(["/workspace", "/translator", "/resume", "/jobs", "/family-hub"]));
    expect(hrefs("veteran")).not.toContain("/employer");
    expect(hrefs("veteran")).not.toContain("/family");
    expect(hrefs("employer")).toEqual(["/employer", "/employer/candidates", "/employer/applications", "/employer/invites", "/employer/roles", "/account"]);
    expect(hrefs("employer")).not.toContain("/translator");
    expect(hrefs("employer")).not.toContain("/workspace");
    expect(hrefs("family")).toEqual(["/family", "/support", "/account"]);
    expect(hrefs("organization")).toEqual(["/organization", "/organization/resources", "/organization/requests", "/account"]);
    expect(hrefs("organization")).not.toContain("/support");
    expect(hrefs("family")).not.toContain("/family-hub");
    // The public trust pages live in the signed-out top bar, so no signed-in account sees a "Trust & developers" group.
    for (const role of ["veteran", "employer", "family"] as const) {
      expect(hrefs(role), role).not.toEqual(expect.arrayContaining(["/safeguards"]));
      expect(hrefs(role), role).not.toContain("/how-it-works");
      expect(hrefs(role), role).not.toContain("/api-docs");
      expect(hrefs(role), role).not.toContain("/impact");
      expect(navGroupsFor(role).map((g) => g.id), role).not.toContain("trust");
    }
    // Signed-out visitors see only the public pages.
    expect(hrefs(null)).toEqual(["/impact", "/safeguards", "/how-it-works", "/api-docs"]);
  });

  it("has unique hrefs and labels, and names every landmark", () => {
    expect(new Set(ALL_NAV_ITEMS.map((i) => i.href)).size).toBe(ALL_NAV_ITEMS.length);
    expect(new Set(ALL_NAV_ITEMS.map((i) => i.label)).size).toBe(ALL_NAV_ITEMS.length);
    expect(new Set(NAV_GROUPS.map((g) => g.ariaLabel)).size).toBe(NAV_GROUPS.length);
    for (const item of ALL_NAV_ITEMS) {
      expect(item.description.length, item.label).toBeGreaterThan(5);
      expect(item.keywords.length, item.label).toBeGreaterThan(0);
    }
  });

  it("only links to hashes the home page can handle", () => {
    // Workspace targets are opened by Workspace via resolveWorkspaceHash; the rest are plain page sections.
    const pageSections = new Set(["responsible-design", "how-it-works", "why-needed", "why-use", "how-to-use"]);
    for (const item of ALL_NAV_ITEMS.filter((i) => isHomeHashLink(i.href))) {
      const hash = item.href.slice(2);
      expect(resolveWorkspaceHash(hash) !== null || pageSections.has(hash), item.href).toBe(true);
    }
  });

  it("turns home-page hash links into in-page anchors only while on the home page", () => {
    expect(resolveNavHref("/", "/#verified-jobs")).toEqual({ href: "#verified-jobs", inPage: true });
    expect(resolveNavHref("/impact", "/#verified-jobs")).toEqual({ href: "/#verified-jobs", inPage: false });
    expect(resolveNavHref("/", "/employer")).toEqual({ href: "/employer", inPage: false });
  });

  it("recognises home-page hash links only", () => {
    expect(isHomeHashLink("/#verified-jobs")).toBe(true);
    expect(isHomeHashLink("/employer")).toBe(false);
    expect(isHomeHashLink("/api-docs")).toBe(false);
  });
});

describe("command palette search", () => {
  const find = (q: string) => filterNavItems(ALL_NAV_ITEMS, q).map((i) => i.label);

  it("returns everything, in menu order, for an empty query", () => {
    expect(find("")).toEqual(ALL_NAV_ITEMS.map((i) => i.label));
    expect(find("   ")).toEqual(ALL_NAV_ITEMS.map((i) => i.label));
  });

  it("matches labels, descriptions and keywords case-insensitively", () => {
    expect(find("EMPLOYER")[0]).toBe("Employer Dashboard");
    expect(find("openapi")).toEqual(["API Documentation"]);
    expect(find("sparsh")).toContain("Family Hub");
    expect(find("courses")[0]).toBe("Reskilling Pathways");
  });

  it("ranks label matches above keyword-only matches", () => {
    const results = find("family");
    expect(results.slice(0, 2)).toEqual(["Family View", "Family Hub"]);
  });

  it("requires every word to match, and returns nothing when one does not", () => {
    expect(find("resume print")).toEqual(["Resume Studio"]);
    expect(find("resume zzzz")).toEqual([]);
    expect(find("zzzz")).toEqual([]);
  });

  it("does not mutate its input", () => {
    const copy = [...ALL_NAV_ITEMS];
    filterNavItems(ALL_NAV_ITEMS, "jobs");
    expect(ALL_NAV_ITEMS).toEqual(copy);
  });
});
