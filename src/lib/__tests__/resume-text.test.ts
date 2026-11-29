import { describe, expect, it } from "vitest";
import { toPlainTextResume, type PlainTextResumeInput } from "../resume-text";

const input: PlainTextResumeInput = {
  displayName: "Rajesh N.",
  civilianTitle: "Supply Chain Lead",
  summary: "Logistics professional with 17 years of experience.",
  competencies: ["Supply Chain Optimization", "Inventory Control"],
  bullets: ["Planned freight movements", "Led a team of 30"],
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
        "Logistics professional with 17 years of experience.",
        "",
        "CORE COMPETENCIES",
        "Supply Chain Optimization, Inventory Control",
        "",
        "EXPERIENCE HIGHLIGHTS",
        "- Planned freight movements",
        "- Led a team of 30",
        "",
      ].join("\n"),
    );
  });

  it("normalises typographic punctuation to ASCII so ATS parsers do not choke", () => {
    const text = toPlainTextResume({
      ...input,
      bullets: ["Cut delays – “fast” and reliable… ‘always’ · every day"],
    });
    expect(text).toContain(`- Cut delays - "fast" and reliable... 'always' - every day`);
    expect(/[^\x00-\x7F]/.test(text)).toBe(false);
  });

  it("omits empty sections and ignores blank entries", () => {
    const text = toPlainTextResume({ ...input, summary: "  ", competencies: [" ", ""], bullets: ["", "Only one"] });
    expect(text).not.toContain("SUMMARY");
    expect(text).not.toContain("CORE COMPETENCIES");
    expect(text).toContain("- Only one");
    expect(text.match(/^- /gm)).toHaveLength(1);
  });

  it("falls back to a placeholder name", () => {
    expect(toPlainTextResume({ ...input, displayName: "  " }).startsWith("YOUR NAME\n")).toBe(true);
  });
});
