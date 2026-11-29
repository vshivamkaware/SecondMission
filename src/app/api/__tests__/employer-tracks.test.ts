// Employers post fellowships and tagged roles; veterans receive the track and tags. In-memory database.
process.env.SECONDMISSION_DB = ":memory:";

import { describe, expect, it } from "vitest";
import { setVerification } from "@/lib/auth";
import { POST as register } from "../auth/register/route";
import { POST as postEmployerJob } from "../employer/jobs/route";
import { GET as getMatches } from "../matches/route";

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

async function signUp(body: Record<string, unknown>): Promise<{ cookie: string; id: string }> {
  const res = await register(new Request("http://test/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
  expect(res.status).toBe(201);
  const user = ((await res.json()) as { user: { id: string } }).user;
  return { cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "", id: user.id };
}

const role = {
  title: "Network Planning Fellow",
  location: "Gurugram",
  sector: "Logistics",
  familyId: "SUPPLY_CHAIN",
  requiredSkills: ["Route Optimization", "Demand Forecasting", "Data Analysis"],
  salaryRangeLpa: "3-5",
};

describe("role tracks over the API", async () => {
  const employer = await signUp({ name: "Fellowship HR", email: "hr@fellow.example.com", password: "password123", role: "employer", company: "Fellow Freight" });
  setVerification(employer.id, "VERIFIED");
  const vet = await signUp({ name: "Serving Vet", email: "serving@example.com", password: "password123", role: "veteran" });

  it("posts a pre-exit fellowship with inclusion tags and rejects bad values", async () => {
    const ok = await send(postEmployerJob, "/api/employer/jobs", employer.cookie, "POST", { ...role, roleTrack: "PRE_EXIT_FELLOWSHIP", inclusionTags: ["Women Veterans", "GCC / Tech Fast-Track"] });
    expect(ok.status).toBe(201);
    expect(ok.json.job).toMatchObject({ roleTrack: "PRE_EXIT_FELLOWSHIP", inclusionTags: ["Women Veterans", "GCC / Tech Fast-Track"], verified: false });

    const plain = await send(postEmployerJob, "/api/employer/jobs", employer.cookie, "POST", { ...role, title: "Depot Lead" });
    expect(plain.json.job).toMatchObject({ roleTrack: "FULL_TIME", inclusionTags: [] });

    expect((await send(postEmployerJob, "/api/employer/jobs", employer.cookie, "POST", { ...role, roleTrack: "GIG" })).status).toBe(400);
    expect((await send(postEmployerJob, "/api/employer/jobs", employer.cookie, "POST", { ...role, inclusionTags: ["Nope"] })).status).toBe(400);
  });

  it("returns the track and tags to veterans, including the seeded fellowships", async () => {
    const jobs = (await send(getMatches, "/api/matches", vet.cookie)).json.jobs as { job: { title: string; roleTrack: string; inclusionTags: string[] } }[];
    const fellowships = jobs.filter((m) => m.job.roleTrack === "PRE_EXIT_FELLOWSHIP");
    expect(fellowships.length).toBeGreaterThanOrEqual(4); // three seeded plus the one just posted
    expect(jobs.some((m) => m.job.title === "Network Planning Fellow" && m.job.inclusionTags.includes("Women Veterans"))).toBe(true);
    expect(jobs.some((m) => m.job.roleTrack === "FULL_TIME" && m.job.inclusionTags.length > 0)).toBe(true);
  });
});
