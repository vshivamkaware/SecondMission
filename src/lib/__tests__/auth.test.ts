process.env.SECONDMISSION_DB = ":memory:";

import { describe, expect, it } from "vitest";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { getDemoRole } from "../http";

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

describe("real session auth", () => {
  it("logs in with a seeded demo account, resolves role from cookie, and logs out", async () => {
    const loginRes = await loginPost(
      jsonReq("/api/auth/login", "POST", { email: "rajesh.veteran@secondmission.in", password: "demo1234" }),
    );
    expect(loginRes.status).toBe(200);
    const cookie = loginRes.headers.get("set-cookie")?.split(";")[0] ?? "";
    expect(cookie).toContain("sm_session=");

    const meRes = await meGet(jsonReq("/api/auth/me", "GET", undefined, cookie));
    const meJson = (await meRes.json()) as { user: { email: string; role: string } | null };
    expect(meJson.user?.email).toBe("rajesh.veteran@secondmission.in");
    expect(meJson.user?.role).toBe("veteran");
    expect(getDemoRole(jsonReq("/api/profile", "GET", undefined, cookie))).toBe("veteran");

    const logoutRes = await logoutPost(jsonReq("/api/auth/logout", "POST", undefined, cookie));
    expect(logoutRes.status).toBe(200);

    const afterRes = await meGet(jsonReq("/api/auth/me", "GET", undefined, cookie));
    const afterJson = (await afterRes.json()) as { user: unknown };
    expect(afterJson.user).toBeNull();
  });

  it("registers a new user, blocks duplicate email, and rejects bad passwords", async () => {
    const regRes = await registerPost(
      jsonReq("/api/auth/register", "POST", {
        name: "Ananya R.",
        email: "ananya.hr@example.com",
        password: "strongpassword",
        role: "employer",
      }),
    );
    expect(regRes.status).toBe(201);
    const cookie = regRes.headers.get("set-cookie")?.split(";")[0] ?? "";
    expect(getDemoRole(jsonReq("/api/applications", "POST", undefined, cookie))).toBe("employer");

    const dupRes = await registerPost(
      jsonReq("/api/auth/register", "POST", {
        name: "Ananya R.",
        email: "ananya.hr@example.com",
        password: "strongpassword",
        role: "employer",
      }),
    );
    expect(dupRes.status).toBe(409);

    const badLogin = await loginPost(
      jsonReq("/api/auth/login", "POST", { email: "ananya.hr@example.com", password: "wrong" }),
    );
    expect(badLogin.status).toBe(401);
  });

  it("treats a malformed session cookie as signed out instead of crashing", async () => {
    const res = await meGet(jsonReq("/api/auth/me", "GET", undefined, "sm_session=%E0%A4%A"));
    expect(res.status).toBe(200);
    expect(((await res.json()) as { user: unknown }).user).toBeNull();
    expect(getDemoRole(jsonReq("/api/profile", "GET", undefined, "sm_session=%E0%A4%A"))).toBe("family");
  });

  it("rejects invalid registration input", async () => {
    const cases = [
      { name: "A", email: "a@b.co", password: "secret12" },
      { name: "Valid Name", email: "no-at-sign", password: "secret12" },
      { name: "Valid Name", email: "a@b", password: "secret12" },
      { name: "Valid Name", email: "ok@example.com", password: "short" },
      { name: "Valid Name", email: "ok@example.com", password: "x".repeat(129) },
    ];
    for (const body of cases) {
      const res = await registerPost(jsonReq("/api/auth/register", "POST", body));
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
  });
});
