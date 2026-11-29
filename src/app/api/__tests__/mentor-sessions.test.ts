// Structured mentorship sessions: the veteran picks what kind of help they want. In-memory database.
process.env.SECONDMISSION_DB = ":memory:";

import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { initializeSchema } from "@/lib/db";
import { parseSessionType } from "@/lib/validate";
import { POST as register } from "../auth/register/route";
import { GET as getMatches } from "../matches/route";
import { POST as postMentorRequest } from "../mentors/request/route";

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
  const res = await register(new Request("http://test/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Session Vet", email, password: "password123", role: "veteran" }) }));
  expect(res.status).toBe(201);
  return res.headers.get("set-cookie")?.split(";")[0] ?? "";
}

describe("session type parsing", () => {
  it("defaults to a career chat and rejects anything unknown", () => {
    expect(parseSessionType(undefined)).toEqual({ ok: true, value: "CAREER_CHAT" });
    expect(parseSessionType("MOCK_INTERVIEW")).toEqual({ ok: true, value: "MOCK_INTERVIEW" });
    for (const bad of ["mock_interview", "CHAT", 3, {}, ""]) expect(parseSessionType(bad).ok, String(bad)).toBe(false);
  });
});

describe("mentor requests with a session type", async () => {
  const vet = await signUp("sessions@example.com");
  const other = await signUp("other-sessions@example.com");

  it("stores the chosen type and reports it back, scoped to the veteran", async () => {
    const mock = await send(postMentorRequest, "/api/mentors/request", vet, "POST", { mentorId: "mentor-army-scm", message: "Could we practise an interview?", sessionType: "MOCK_INTERVIEW" });
    expect(mock.status).toBe(201);
    expect(mock.json).toMatchObject({ created: true, sessionType: "MOCK_INTERVIEW" });

    const review = await send(postMentorRequest, "/api/mentors/request", vet, "POST", { mentorId: "mentor-navy-reliability", message: "Please look at my resume.", sessionType: "RESUME_REVIEW" });
    expect(review.json.sessionType).toBe("RESUME_REVIEW");

    const mine = (await send(getMatches, "/api/matches", vet)).json;
    expect(mine.requestedMentorIds.sort()).toEqual(["mentor-army-scm", "mentor-navy-reliability"]);
    expect(mine.requestedMentors).toEqual([
      { mentorId: "mentor-army-scm", sessionType: "MOCK_INTERVIEW" },
      { mentorId: "mentor-navy-reliability", sessionType: "RESUME_REVIEW" },
    ]);
    expect((await send(getMatches, "/api/matches", other)).json.requestedMentors).toEqual([]);
  });

  it("defaults to a career chat when no type is sent", async () => {
    const res = await send(postMentorRequest, "/api/mentors/request", other, "POST", { mentorId: "mentor-army-soc", message: "Hello there" });
    expect(res.json.sessionType).toBe("CAREER_CHAT");
  });

  it("keeps the first type when the same mentor is requested again, and still scans the message", async () => {
    const again = await send(postMentorRequest, "/api/mentors/request", vet, "POST", { mentorId: "mentor-army-scm", message: "Different", sessionType: "ONBOARDING_BUDDY" });
    expect(again.status).toBe(200);
    expect(again.json.created).toBe(false);
    expect((await send(getMatches, "/api/matches", vet)).json.requestedMentors[0].sessionType).toBe("MOCK_INTERVIEW");

    expect((await send(postMentorRequest, "/api/mentors/request", vet, "POST", { mentorId: "mentor-army-fleet", message: "Call me on 9876543210", sessionType: "MOCK_INTERVIEW" })).status).toBe(422);
    expect((await send(postMentorRequest, "/api/mentors/request", vet, "POST", { mentorId: "mentor-army-fleet", message: "Hi", sessionType: "GOSSIP" })).status).toBe(400);
  });
});

describe("upgrading an older mentorship table", () => {
  it("adds session_type with a safe default and a CHECK", () => {
    const db = new DatabaseSync(":memory:");
    initializeSchema(db);
    db.exec("INSERT INTO veteran_profiles (id, display_name, branch, cadre, role_family, years_of_service, updated_at) VALUES ('v1','V','ARMY','JCO','LOGISTICS_CONVOY',5,'t')");
    db.exec("INSERT INTO mentors (id, name, from_branch, from_role, to_role, employer, skills, bio) VALUES ('m1','M','ARMY','r','t','e','[]','b')");
    db.exec("INSERT INTO mentorship_requests (mentor_id, veteran_id, message, created_at) VALUES ('m1','v1','hi','t')");
    db.exec("ALTER TABLE mentorship_requests DROP COLUMN session_type");
    initializeSchema(db);
    expect(db.prepare("SELECT session_type FROM mentorship_requests").get()).toMatchObject({ session_type: "CAREER_CHAT" });
    expect(() => db.exec("UPDATE mentorship_requests SET session_type = 'GOSSIP'")).toThrow();
    db.close();
  });
});
