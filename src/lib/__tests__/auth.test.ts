process.env.SECONDMISSION_DB = ":memory:";

import { describe, expect, it } from "vitest";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { clearLoginFailures, loginLockSeconds, recordLoginFailure } from "../auth";
import { getActor } from "../http";

function jsonReq(path: string, method: string, body?: unknown, cookie?: string): Request {
  return new Request(`http://test${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const cookieOf = (res: Response): string => res.headers.get("set-cookie")?.split(";")[0] ?? "";

async function register(body: Record<string, unknown>): Promise<Response> {
  return registerPost(jsonReq("/api/auth/register", "POST", body));
}

describe("real session auth", () => {
  it("logs in with a seeded demo account, resolves identity from the cookie, and logs out", async () => {
    const loginRes = await loginPost(
      jsonReq("/api/auth/login", "POST", { email: "rajesh.veteran@secondmission.in", password: "demo1234" }),
    );
    expect(loginRes.status).toBe(200);
    const cookie = cookieOf(loginRes);
    expect(cookie).toContain("sm_session=");
    expect(loginRes.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    expect(JSON.stringify(await loginRes.json())).not.toMatch(/passwordHash|password_hash|scrypt/i);

    const meJson = (await (await meGet(jsonReq("/api/auth/me", "GET", undefined, cookie))).json()) as {
      user: { email: string; role: string; profileId: string } | null;
    };
    expect(meJson.user?.email).toBe("rajesh.veteran@secondmission.in");
    expect(meJson.user?.role).toBe("veteran");
    expect(meJson.user?.profileId).toBe("vet-demo");
    expect(getActor(jsonReq("/api/profile", "GET", undefined, cookie))?.veteranId).toBe("vet-demo");

    expect((await logoutPost(jsonReq("/api/auth/logout", "POST", undefined, cookie))).status).toBe(200);
    const after = (await (await meGet(jsonReq("/api/auth/me", "GET", undefined, cookie))).json()) as { user: unknown };
    expect(after.user).toBeNull();
    expect(getActor(jsonReq("/api/profile", "GET", undefined, cookie))).toBeNull();
  });

  it("ignores the old x-demo-role header: identity comes only from the session", () => {
    const spoof = new Request("http://test/api/profile", { headers: { "x-demo-role": "veteran" } });
    expect(getActor(spoof)).toBeNull();
  });

  it("registers a new user, blocks duplicate email, and rejects bad passwords", async () => {
    const body = { name: "Ananya R.", email: "ananya.hr@example.com", password: "strongpassword", role: "employer", company: "Acme Freight" };
    const regRes = await register(body);
    expect(regRes.status).toBe(201);
    const actor = getActor(jsonReq("/api/applications", "POST", undefined, cookieOf(regRes)));
    expect(actor?.role).toBe("employer");
    expect(actor?.veteranId).toBeNull();
    expect(actor?.company).toBe("Acme Freight");
    // An employer must name a company.
    expect((await register({ ...body, email: "nocompany@example.com", company: "" })).status).toBe(400);

    expect((await register({ ...body, email: "ANANYA.HR@example.com" })).status).toBe(409);
    const badLogin = await loginPost(jsonReq("/api/auth/login", "POST", { email: body.email, password: "wrong-pass" }));
    expect(badLogin.status).toBe(401);
  });

  it("treats a malformed session cookie as signed out instead of crashing", async () => {
    const res = await meGet(jsonReq("/api/auth/me", "GET", undefined, "sm_session=%E0%A4%A"));
    expect(res.status).toBe(200);
    expect(((await res.json()) as { user: unknown }).user).toBeNull();
    expect(getActor(jsonReq("/api/profile", "GET", undefined, "sm_session=%E0%A4%A"))).toBeNull();
  });

  it("rejects invalid registration input", async () => {
    const cases = [
      { name: "A", email: "a@b.co", password: "secret123" },
      { name: "Valid Name", email: "no-at-sign", password: "secret123" },
      { name: "Valid Name", email: "a@b", password: "secret123" },
      { name: "Valid Name", email: "ok@example.com", password: "short" },
      { name: "Valid Name", email: "ok@example.com", password: "1234567" },
      { name: "Valid Name", email: "ok@example.com", password: "x".repeat(129) },
    ];
    for (const body of cases) {
      expect((await register(body)).status, JSON.stringify(body)).toBe(400);
    }
  });

  it("gives every new veteran a private profile and links a family account to one veteran only", async () => {
    const vet = await register({ name: "Meera K.", email: "meera.vet@example.com", password: "password123", role: "veteran" });
    expect(vet.status).toBe(201);
    const vetActor = getActor(jsonReq("/x", "GET", undefined, cookieOf(vet)));
    expect(vetActor?.veteranId).toMatch(/^vet-[0-9a-f]{10}$/);
    expect(vetActor?.veteranId).not.toBe("vet-demo");

    // A family account must name an existing veteran, and then follows exactly that profile.
    expect((await register({ name: "Ravi K.", email: "ravi.fam@example.com", password: "password123", role: "family" })).status).toBe(400);
    expect(
      (await register({ name: "Ravi K.", email: "ravi.fam@example.com", password: "password123", role: "family", veteranEmail: "nobody@example.com" })).status,
    ).toBe(404);
    const fam = await register({
      name: "Ravi K.",
      email: "ravi.fam@example.com",
      password: "password123",
      role: "family",
      veteranEmail: "Meera.Vet@example.com",
    });
    expect(fam.status).toBe(201);
    expect(getActor(jsonReq("/x", "GET", undefined, cookieOf(fam)))?.veteranId).toBe(vetActor?.veteranId);

    // An employer address cannot be followed as a veteran.
    expect(
      (await register({ name: "Ravi K.", email: "ravi2.fam@example.com", password: "password123", role: "family", veteranEmail: "hr@tatalogistics.in" })).status,
    ).toBe(404);
  });
});

describe("login throttling", () => {
  it("locks an account after repeated failures and unlocks on success or after the window", async () => {
    const email = "rajesh.veteran@secondmission.in";
    clearLoginFailures(email);
    for (let i = 0; i < 5; i += 1) {
      const res = await loginPost(jsonReq("/api/auth/login", "POST", { email, password: `wrong-pass-${i}` }));
      expect(res.status).toBe(401);
    }
    const locked = await loginPost(jsonReq("/api/auth/login", "POST", { email, password: "demo1234" }));
    expect(locked.status).toBe(429);
    expect(Number(locked.headers.get("retry-after"))).toBeGreaterThan(0);

    const now = Date.now();
    expect(loginLockSeconds(email, now + 16 * 60_000)).toBe(0);
    clearLoginFailures(email);
    expect((await loginPost(jsonReq("/api/auth/login", "POST", { email, password: "demo1234" }))).status).toBe(200);
  });

  it("counts failures per account, so one lock does not affect another", () => {
    recordLoginFailure("someone@example.com");
    expect(loginLockSeconds("someone@example.com")).toBe(0);
    expect(loginLockSeconds("other@example.com")).toBe(0);
    clearLoginFailures("someone@example.com");
  });
});
