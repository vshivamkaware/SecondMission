import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY, nextTheme } from "../theme";

const css = fs.readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");

/** Reads the `--name: value;` declarations of the first rule whose selector matches. */
function tokens(selector: RegExp): Record<string, string> {
  const match = selector.exec(css);
  if (!match) throw new Error(`selector not found: ${selector}`);
  const body = css.slice(match.index + match[0].length, css.indexOf("}", match.index + match[0].length));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const light = tokens(/:root,\s*\.paper\s*\{/);
const dark = tokens(/:root\[data-theme="dark"\]\s*\{/);
const constant = tokens(/Constant across themes\.\s*\*\/\s*:root\s*\{/);

const THEMED = [
  "--ink", "--slate", "--surface", "--surface-muted", "--card", "--line", "--line-strong", "--amber-dark",
  "--ok", "--ok-bg", "--ok-ink", "--warn-bg", "--warn-ink", "--danger", "--danger-bg", "--danger-ink", "--bar", "--chip",
];

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}
function luminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`expected a 6-digit hex colour, got "${hex}"`);
  const n = parseInt(m[1], 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("theme token sets", () => {
  it("define every themed token in both themes, and nothing extra in dark", () => {
    for (const name of THEMED) {
      expect(light[name], `light ${name}`).toBeDefined();
      expect(dark[name], `dark ${name}`).toBeDefined();
    }
    expect(Object.keys(dark).filter((k) => !(k in light))).toEqual([]);
  });

  it("keeps brand constants out of the themed sets so the sidebar and buttons never change", () => {
    for (const name of ["--navy", "--navy-soft", "--amber", "--amber-on-dark"]) {
      expect(constant[name], name).toBeDefined();
      expect(light[name]).toBeUndefined();
      expect(dark[name]).toBeUndefined();
    }
  });

  it("scopes the always-white .paper documents to the light tokens", () => {
    expect(css).toMatch(/:root,\s*\.paper\s*\{/);
    expect(css).toMatch(/\.paper\s*\{[^}]*background:\s*#ffffff/);
  });
});

describe.each([
  ["light", light],
  ["dark", dark],
] as const)("%s theme contrast (WCAG 2.x)", (_name, t) => {
  const text: Array<[string, string, number]> = [
    ["--ink", "--card", 7],
    ["--ink", "--surface", 7],
    ["--ink", "--surface-muted", 7],
    ["--slate", "--card", 4.5],
    ["--slate", "--surface", 4.5],
    ["--slate", "--surface-muted", 4.5],
    ["--ok-ink", "--ok-bg", 4.5],
    ["--ok-ink", "--card", 4.5],
    ["--ok-ink", "--surface", 4.5],
    ["--warn-ink", "--warn-bg", 4.5],
    ["--warn-ink", "--card", 4.5],
    ["--danger-ink", "--danger-bg", 4.5],
    ["--danger-ink", "--surface", 4.5],
    ["--danger-ink", "--card", 4.5],
    ["--amber-dark", "--card", 4.5],
    ["--amber-dark", "--surface", 4.5],
    ["--amber-dark", "--surface-muted", 4.5],
    ["--amber-dark", "--warn-bg", 4.5],
    ["--card", "--ink", 7], // selected tab and current step: card-coloured text on an ink fill
  ];
  it.each(text)("text %s on %s is at least %f:1", (fg, bg, min) => {
    expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(min);
  });

  const nonText: Array<[string, string, number]> = [
    ["--line-strong", "--card", 3], // form-control borders
    ["--line-strong", "--surface", 3],
    ["--ok", "--card", 3], // check icons and progress fills
    ["--ok", "--surface-muted", 3],
    ["--card", "--ok", 3], // the tick drawn on a finished step
    ["--bar", "--surface-muted", 3], // progress bars against their track
  ];
  it.each(nonText)("graphic %s against %s is at least %f:1", (fg, bg, min) => {
    expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(min);
  });

  it("keeps white chip text readable on the chip fill", () => {
    expect(contrast("#ffffff", t["--chip"])).toBeGreaterThanOrEqual(4.5);
  });
});

describe("constant brand pairs (same in both themes)", () => {
  it("meets contrast for the sidebar, hero and primary button", () => {
    expect(contrast(constant["--navy"], constant["--amber"])).toBeGreaterThanOrEqual(4.5); // primary button text
    expect(contrast(constant["--amber-on-dark"], constant["--navy"])).toBeGreaterThanOrEqual(7); // eyebrow, active nav item
    expect(contrast("#ffffff", constant["--navy"])).toBeGreaterThanOrEqual(7);
    expect(contrast("#e2e8f0", constant["--navy"])).toBeGreaterThanOrEqual(7); // slate-200 sidebar links
    expect(contrast("#94a3b8", constant["--navy"])).toBeGreaterThanOrEqual(4.5); // slate-400 group labels
  });
});

describe("API explorer colour overrides", () => {
  it("uses AA-contrast fills under white method labels", () => {
    const fills = [...css.matchAll(/\.opblock-(get|post|put|patch|delete) \.opblock-summary-method\s*\{\s*background:\s*(#[0-9a-f]{6})/gi)];
    expect(fills.map((m) => m[1]).sort()).toEqual(["delete", "get", "patch", "post", "put"]);
    for (const [, method, hex] of fills) expect(contrast("#ffffff", hex), method).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the Authorize button, version badges and links readable on white", () => {
    expect(contrast("#047857", "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#ffffff", "#475569")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#ffffff", "#3f6212")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#1d4ed8", "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });

  it("covers Try it out controls, parameter labels and JSON numbers", () => {
    expect(contrast("#ffffff", "#1d4ed8")).toBeGreaterThanOrEqual(4.5); // Execute
    expect(contrast("#b91c1c", "#ffffff")).toBeGreaterThanOrEqual(4.5); // Cancel
    expect(contrast("#475569", "#eff7ff")).toBeGreaterThanOrEqual(4.5); // "(query)" on the parameter row
    expect(contrast("#ff9b9b", "#333333")).toBeGreaterThanOrEqual(4.5); // numbers in the dark code block
    for (const selector of [".btn.execute", ".btn.try-out__btn.cancel", ".parameter__in", ".microlight span"]) {
      expect(css, selector).toContain(selector);
    }
  });
});

describe("theme switching", () => {
  it("toggles between exactly two themes", () => {
    expect(nextTheme("light")).toBe("dark");
    expect(nextTheme("dark")).toBe("light");
  });

  it("applies a saved or system theme before first paint, falling back safely", () => {
    expect(THEME_INIT_SCRIPT).toContain(`localStorage.getItem("${THEME_STORAGE_KEY}")`);
    expect(THEME_INIT_SCRIPT).toContain("prefers-color-scheme: dark");
    expect(THEME_INIT_SCRIPT).toContain('setAttribute("data-theme"');
    // Wrapped in try/catch so blocked storage can never break the page.
    expect(THEME_INIT_SCRIPT).toMatch(/try\{.*\}catch\(e\)\{/);
  });

  it("runs the init script as plain, self-contained code that sets the attribute for each branch", () => {
    const run = (stored: string | null, prefersDark: boolean): string | null => {
      let attr: string | null = null;
      const doc = { documentElement: { setAttribute: (_k: string, v: string) => (attr = v) } };
      const win = { matchMedia: () => ({ matches: prefersDark }) };
      const store = { getItem: () => stored };
      new Function("document", "window", "localStorage", THEME_INIT_SCRIPT)(doc, win, store);
      return attr;
    };
    expect(run("dark", false)).toBe("dark");
    expect(run("light", true)).toBe("light");
    expect(run(null, true)).toBe("dark");
    expect(run(null, false)).toBe("light");
    expect(run("garbage", true)).toBe("dark");
  });
});
