import fs from "node:fs";
import path from "node:path";
import SwaggerParser from "@apidevtools/swagger-parser";
import { describe, expect, it } from "vitest";
import { openApiSpec } from "../openapi";

const API_DIR = path.join(process.cwd(), "src", "app", "api");
const METHODS = ["get", "post", "put", "patch", "delete"] as const;

/** Maps every route.ts under src/app/api to its URL path and exported HTTP methods. */
function discoverRoutes(dir: string, urlPrefix = "/api"): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (entry.name === "__tests__") continue;
      for (const [url, methods] of discoverRoutes(path.join(dir, entry.name), `${urlPrefix}/${entry.name}`)) {
        found.set(url, methods);
      }
    } else if (entry.name === "route.ts") {
      const source = fs.readFileSync(path.join(dir, entry.name), "utf8");
      const methods = new Set(
        [...source.matchAll(/export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1].toLowerCase()),
      );
      found.set(urlPrefix, methods);
    }
  }
  return found;
}

describe("OpenAPI specification", () => {
  it("is a valid OpenAPI 3.1 document with all references resolvable", async () => {
    const api = await SwaggerParser.validate(structuredClone(openApiSpec) as never);
    expect((api as { openapi?: string }).openapi).toBe("3.1.0");
  });

  it("documents exactly the routes and methods that exist in the code", () => {
    // The spec itself is served from /api/openapi.json and is intentionally not self-described.
    const actual = discoverRoutes(API_DIR);
    actual.delete("/api/openapi.json");

    const documented = new Map<string, Set<string>>(
      Object.entries(openApiSpec.paths).map(([url, item]) => [
        url,
        new Set(METHODS.filter((m) => m in (item as Record<string, unknown>))),
      ]),
    );

    expect([...documented.keys()].sort()).toEqual([...actual.keys()].sort());
    for (const [url, methods] of actual) {
      expect([...(documented.get(url) ?? [])].sort(), url).toEqual([...methods].sort());
    }
  });

  it("gives every operation a unique id, a tag and at least one response", () => {
    const ids: string[] = [];
    for (const item of Object.values(openApiSpec.paths)) {
      for (const method of METHODS) {
        const op = (item as Record<string, { operationId?: string; tags?: string[]; responses?: object }>)[method];
        if (!op) continue;
        expect(op.operationId).toBeTruthy();
        expect(op.tags?.length).toBeGreaterThan(0);
        expect(Object.keys(op.responses ?? {}).length).toBeGreaterThan(0);
        ids.push(op.operationId as string);
      }
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("stays in sync with the exported docs/openapi.json", () => {
    const exported = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs", "openapi.json"), "utf8"));
    expect(exported).toEqual(JSON.parse(JSON.stringify(openApiSpec)));
  });
});
