import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (rel: string): string => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

const NETWORK_USE = /\bfetch\s*\(|node:https?|from\s+["']https?["']|XMLHttpRequest|WebSocket\s*\(|\baxios\b/;

describe("offline and purity guarantees", () => {
  it("keeps opsec.ts free of runtime imports and network access", () => {
    const source = read("src/lib/opsec.ts");
    const runtimeImports = source.split("\n").filter((line) => /^import\s/.test(line) && !/^import\s+type\s/.test(line));
    expect(runtimeImports).toEqual([]);
    expect(source).not.toMatch(NETWORK_USE);
  });

  it("never wires the job-sync CLI into build, test, dev, start, lint or any page, route or component", () => {
    const scripts = (JSON.parse(read("package.json")) as { scripts: Record<string, string> }).scripts;
    for (const name of ["dev", "build", "start", "test", "lint"]) {
      expect(scripts[name], name).not.toMatch(/sync-jobs|jobs:sync|job-sync/);
    }
    expect(scripts["jobs:sync"]).toContain("scripts/sync-jobs.ts");

    const offenders: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of fs.readdirSync(path.join(process.cwd(), dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(rel);
        else if (/\.(ts|tsx)$/.test(entry.name) && /job-sync/.test(read(rel))) offenders.push(rel);
      }
    };
    walk("src/app");
    walk("src/components");
    expect(offenders).toEqual([]);
  });

  it.each(["src/lib/seed.ts","src/lib/db.ts", "src/lib/repo.ts", "src/lib/translator.ts", "src/lib/matcher.ts"])(
    "has no network calls in %s",
    (file) => {
      expect(read(file)).not.toMatch(NETWORK_USE);
    },
  );
});
