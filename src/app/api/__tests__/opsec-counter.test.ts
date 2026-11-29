// The OPSEC redaction diff and the anonymous counter. In-memory database.
process.env.SECONDMISSION_DB = ":memory:";

import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { getDb, initializeSchema } from "@/lib/db";
import { redactionDiff, scanForSensitiveContent } from "@/lib/opsec";
import { impactMetrics, logOpsecCatches, opsecRedactionsByCategory } from "@/lib/repo";
import { GET as getImpact } from "../impact/route";
import { POST as register } from "../auth/register/route";
import { POST as postProfile } from "../profile/route";
import { POST as postTranslate } from "../translate/route";

type Handler = (request: Request) => Promise<Response>;

async function send(handler: Handler, path: string, cookie: string | undefined, method = "GET", body?: unknown) {
  const response = await handler(
    new Request(`http://test${path}`, {
      method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: body === undefined || method === "GET" ? undefined : JSON.stringify(body),
    }),
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: response.status, json: (await response.json()) as Record<string, any> };
}

async function signUp(email: string): Promise<string> {
  const res = await register(new Request("http://test/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Shield Vet", email, password: "password123", role: "veteran" }) }));
  expect(res.status).toBe(201);
  return res.headers.get("set-cookie")?.split(";")[0] ?? "";
}

describe("redaction diff", () => {
  it("lists every flagged span with its category label and the [REDACTED] replacement, in text order", () => {
    const text = "Led 30 jawans in 5th Battalion IC-12345 deployment near the LAC. Mail a.b@example.com";
    const scan = scanForSensitiveContent(text);
    const diff = redactionDiff(scan.findings);
    expect(diff.length).toBe(scan.findings.length);
    expect(diff.length).toBeGreaterThanOrEqual(3);
    for (const row of diff) {
      expect(row.after).toBe("[REDACTED]");
      expect(row.before.length).toBeGreaterThan(0);
      expect(row.label.length).toBeGreaterThan(3);
      expect(scan.redactedText).not.toContain(row.before);
    }
    expect(new Set(diff.map((d) => d.category)).size).toBeGreaterThanOrEqual(2);
    expect(redactionDiff([])).toEqual([]);
  });
});

describe("anonymous OPSEC counter", async () => {
  const vet = await signUp("shield@example.com");
  const sensitive = "Led 30 jawans in 5th Battalion IC-12345 deployment. Cut turnaround by 20 percent.";
  const body = { branch: "ARMY", cadre: "JCO", roleFamily: "LOGISTICS_CONVOY", yearsOfService: 12, taskIds: ["t-convoy"] };

  it("starts at zero and does not count clean text", async () => {
    expect(impactMetrics().opsecRedactions).toBe(0);
    await send(postTranslate, "/api/translate", vet, "POST", { ...body, accomplishments: "Planned vehicle movements and cut turnaround by 20 percent." });
    expect(impactMetrics().opsecRedactions).toBe(0);
  });

  it("counts each caught term when the translator sees sensitive text, without storing it", async () => {
    const expected = scanForSensitiveContent(sensitive).findings.length;
    expect(expected).toBeGreaterThanOrEqual(3);
    const res = await send(postTranslate, "/api/translate", vet, "POST", { ...body, accomplishments: sensitive });
    expect(res.status).toBe(200);
    expect(impactMetrics().opsecRedactions).toBe(expected);

    const rows = getDb().prepare("SELECT veteran_id, ref_id FROM impact_events WHERE type = 'OPSEC_REDACTED'").all() as { veteran_id: string; ref_id: string }[];
    expect(rows).toHaveLength(expected);
    for (const r of rows) {
      expect(r.veteran_id).toBe("anonymous");
      expect(r.ref_id).toMatch(/^[A-Z_]+:[0-9a-f-]{36}$/);
      for (const secret of ["Battalion", "IC-12345", "jawans", "deployment"]) expect(r.ref_id).not.toContain(secret);
    }
  });

  it("counts terms caught when a profile save is rejected", async () => {
    const before = impactMetrics().opsecRedactions;
    const res = await send(postProfile, "/api/profile", vet, "POST", {
      ...body, displayName: "Shield V.", civilianTitle: "Lead", summary: "Served in 5th Battalion near the LAC", competencies: ["Fleet Management"], bullets: ["Kept stock accurate."],
    });
    expect(res.status).toBe(422);
    expect(impactMetrics().opsecRedactions).toBeGreaterThan(before);
    // A clean save adds nothing.
    const mid = impactMetrics().opsecRedactions;
    const ok = await send(postProfile, "/api/profile", vet, "POST", {
      ...body, displayName: "Shield V.", civilianTitle: "Lead", summary: "Plans transport.", competencies: ["Fleet Management"], bullets: ["Kept stock accurate."],
    });
    expect(ok.status).toBe(200);
    expect(impactMetrics().opsecRedactions).toBe(mid);
  });

  it("shows the total and the per-category counts on /api/impact", async () => {
    const res = await send(getImpact, "/api/impact", vet);
    expect(res.status).toBe(200);
    expect(res.json.metrics.opsecRedactions).toBe(impactMetrics().opsecRedactions);
    const byCategory = res.json.opsecByCategory as Record<string, number>;
    expect(Object.values(byCategory).reduce((a, b) => a + b, 0)).toBe(res.json.metrics.opsecRedactions);
    expect(byCategory).toEqual(opsecRedactionsByCategory());
    expect(Object.keys(byCategory).length).toBeGreaterThanOrEqual(2);
  });

  it("only ever stores a category name, never arbitrary text", () => {
    const before = impactMetrics().opsecRedactions;
    expect(logOpsecCatches(["Battalion 5 at the LAC", "ok", "lower_case", "UNIT_FORMATION"])).toBe(1);
    expect(impactMetrics().opsecRedactions).toBe(before + 1);
  });
});

describe("upgrading an older impact_events table", () => {
  it("widens the type CHECK and keeps existing rows", () => {
    const db = new DatabaseSync(":memory:");
    db.exec(`
      CREATE TABLE impact_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL CHECK (type IN ('EMPLOYER_CONNECTION','PATHWAY_STARTED','INTERVIEW_SCHEDULED','PLACEMENT_REPORTED','MENTOR_REQUESTED')),
        veteran_id TEXT NOT NULL,
        ref_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE (type, veteran_id, ref_id)
      );
      INSERT INTO impact_events (type, veteran_id, ref_id, created_at) VALUES ('PATHWAY_STARTED','v1','c1','t');
    `);
    expect(() => db.exec("INSERT INTO impact_events (type, veteran_id, ref_id, created_at) VALUES ('OPSEC_REDACTED','anonymous','LOCATION:x','t')")).toThrow();
    initializeSchema(db);
    expect(db.prepare("SELECT COUNT(*) AS n FROM impact_events").get()).toMatchObject({ n: 1 });
    db.exec("INSERT INTO impact_events (type, veteran_id, ref_id, created_at) VALUES ('OPSEC_REDACTED','anonymous','LOCATION:x','t')");
    expect(db.prepare("SELECT COUNT(*) AS n FROM impact_events").get()).toMatchObject({ n: 2 });
    initializeSchema(db);
    expect(db.prepare("SELECT COUNT(*) AS n FROM impact_events").get()).toMatchObject({ n: 2 });
    db.close();
  });
});
