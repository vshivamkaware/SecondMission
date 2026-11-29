import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ATS_HEADINGS, atsChecks, toPlainTextResume, type PlainTextResumeInput } from "../resume-text";

const input: PlainTextResumeInput = {
  displayName: "Rajesh N.",
  civilianTitle: "Supply Chain Lead",
  summary: "Logistics professional with 17 years of experience planning transport and leading teams.",
  competencies: ["Supply Chain Optimization", "Inventory Control", "Team Leadership", "Vendor Management"],
  bullets: ["Planned freight movements", "Led a team of 30", "Reduced delays by 20 percent"],
  branch: "ARMY",
  yearsOfService: 17,
};

describe("plain-text ATS resume", () => {
  it("uses standard headings, plain bullets and a single column", () => {
    expect(toPlainTextResume(input)).toBe(
      [
        "RAJESH N.",
        "Supply Chain Lead",
        "Veteran, Indian Army | 17 years of service",
        "",
        "SUMMARY",
        "Logistics professional with 17 years of experience planning transport and leading teams.",
        "",
        "SKILLS",
        "Supply Chain Optimization, Inventory Control, Team Leadership, Vendor Management",
        "",
        "EXPERIENCE",
        "- Planned freight movements",
        "- Led a team of 30",
        "- Reduced delays by 20 percent",
        "",
      ].join("\n"),
    );
  });

  it("uses the section names applicant-tracking systems recognise", () => {
    expect(ATS_HEADINGS).toEqual({ summary: "Summary", skills: "Skills", experience: "Experience" });
  });

  it("normalises typographic punctuation to ASCII so ATS parsers do not choke", () => {
    const text = toPlainTextResume({ ...input, bullets: ["Cut delays – “fast” and reliable… ‘always’ · every day"] });
    expect(text).toContain(`- Cut delays - "fast" and reliable... 'always' - every day`);
    expect(/[^\x00-\x7F]/.test(text)).toBe(false);
  });

  it("omits empty sections and ignores blank entries", () => {
    const text = toPlainTextResume({ ...input, summary: "  ", competencies: [" ", ""], bullets: ["", "Only one"] });
    expect(text).not.toContain("SUMMARY");
    expect(text).not.toContain("SKILLS");
    expect(text).toContain("- Only one");
    expect(text.match(/^- /gm)).toHaveLength(1);
  });

  it("falls back to a placeholder name", () => {
    expect(toPlainTextResume({ ...input, displayName: "  " }).startsWith("YOUR NAME\n")).toBe(true);
  });
});

describe("ATS readiness checks", () => {
  const byId = (checks: ReturnType<typeof atsChecks>) => Object.fromEntries(checks.map((c) => [c.id, c.ok]));

  it("passes a well-formed resume on every check", () => {
    const checks = atsChecks(input);
    expect(checks.every((c) => c.ok)).toBe(true);
    expect(new Set(checks.map((c) => c.id)).size).toBe(checks.length);
    expect(checks.every((c) => c.label.length > 0 && c.hint.length > 0)).toBe(true);
  });

  it("flags each weakness separately and tells the veteran how to fix it", () => {
    const weak = atsChecks({
      ...input,
      displayName: "",
      civilianTitle: "Ld",
      summary: "Too short.",
      competencies: ["One", "Two"],
      bullets: ["lowercase start", "x".repeat(300)],
    });
    expect(byId(weak)).toEqual({
      name: false,
      title: false,
      summary: false,
      skills: false,
      bullets: false,
      "bullet-length": false,
      "bullet-start": false,
      "plain-characters": true,
    });
    expect(weak.filter((c) => !c.ok).every((c) => c.hint.length > 10)).toBe(true);
  });

  it("checks summary length at both ends", () => {
    expect(byId(atsChecks({ ...input, summary: "x".repeat(39) })).summary).toBe(false);
    expect(byId(atsChecks({ ...input, summary: "x".repeat(40) })).summary).toBe(true);
    expect(byId(atsChecks({ ...input, summary: "x".repeat(600) })).summary).toBe(true);
    expect(byId(atsChecks({ ...input, summary: "x".repeat(601) })).summary).toBe(false);
  });

  it("flags non-ASCII characters anywhere in the resume, but only as advice", () => {
    expect(byId(atsChecks({ ...input, bullets: [...input.bullets, "Cut costs – by a lot"] }))["plain-characters"]).toBe(false);
    expect(byId(atsChecks({ ...input, displayName: "Rajesh “R” N." }))["plain-characters"]).toBe(false);
  });

  it("ignores blank bullets and skills when counting", () => {
    const checks = byId(atsChecks({ ...input, bullets: ["Planned a thing", "", "  ", "Led a thing"], competencies: ["A", "", " ", "B", "C", "D"] }));
    expect(checks.bullets).toBe(false); // only 2 real bullets
    expect(checks.skills).toBe(true); // 4 real skills
  });
});

describe("print stylesheet", () => {
  const css = fs.readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
  const print = css.slice(css.indexOf("@media print"));

  it("hides everything except the resume and forces a single plain column", () => {
    expect(print).toMatch(/\.no-print\s*\{[^}]*display:\s*none\s*!important/);
    expect(print).toMatch(/\.print-layout\s*\{[^}]*display:\s*block\s*!important/);
    expect(print).not.toMatch(/columns?\s*:|column-count|display:\s*grid|display:\s*flex/);
  });

  it("removes the dashboard shell's sidebar offset so the printed resume starts at the page edge", () => {
    expect(print).toMatch(/\.app-shell\s*\{[^}]*padding-left:\s*0\s*!important/);
  });

  it("uses a standard font, black text and no decoration that parsers can trip over", () => {
    expect(print).toMatch(/font-family:\s*Arial,\s*Helvetica,\s*sans-serif/);
    expect(print).toMatch(/\.print-resume \*\s*\{[^}]*color:\s*#000/);
    expect(print).toMatch(/box-shadow:\s*none/);
    expect(print).toMatch(/border:\s*none/);
  });

  it("keeps headings with their content and bullets unbroken", () => {
    expect(print).toMatch(/break-after:\s*avoid/);
    expect(print).toMatch(/\.print-resume li\s*\{[^}]*break-inside:\s*avoid/);
  });
});
