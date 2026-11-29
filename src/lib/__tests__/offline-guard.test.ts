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

  it.each(["src/lib/seed.ts", "src/lib/db.ts", "src/lib/repo.ts", "src/lib/translator.ts", "src/lib/matcher.ts"])(
    "has no network calls in %s",
    (file) => {
      expect(read(file)).not.toMatch(NETWORK_USE);
    },
  );
});
