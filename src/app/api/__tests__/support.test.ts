// The veteran-support organisation workspace and the support network. In-memory database.
process.env.SECONDMISSION_DB = ":memory:";

import { describe, expect, it } from "vitest";
import { setVerification } from "@/lib/auth";
import { parseResourceInput } from "@/lib/support";
import { POST as register } from "../auth/register/route";
import { GET as getNotifications } from "../notifications/route";
import { GET as getRequests, PATCH as patchRequest } from "../organization/requests/route";
import { GET as getResources, PATCH as patchResource, POST as postResource } from "../organization/resources/route";
import { GET as getSupport } from "../support/route";
import { POST as requestSupport } from "../support/request/route";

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

async function signUp(body: Record<string, unknown>) {
  const res = await register(new Request("http://test/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: "password123", ...body }) }));
  expect(res.status, JSON.stringify(body)).toBe(201);
  const user = ((await res.json()) as { user: { id: string; verification: string } }).user;
  return { cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "", id: user.id, verification: user.verification };
}

const resource = {
  title: "Pension and records help desk",
  category: "LEGAL_AID",
  city: "Pune",
  description: "Volunteer ex-servicemen help families understand pension and records paperwork.",
};

describe("resource validation", () => {
  it("accepts a good resource and rejects bad fields", () => {
    expect(parseResourceInput(resource).ok).toBe(true);
    const bad = [
      { ...resource, title: "abc" }, { ...resource, category: "CASINO" }, { ...resource, city: "" },
      { ...resource, description: "too short" }, { ...resource, title: "Help <b>now</b>" },
    ];
    for (const body of bad) expect(parseResourceInput(body).ok, JSON.stringify(body)).toBe(false);
  });
});

describe("support organisation workspace", async () => {
  const org = await signUp({ name: "Welfare Lead", email: "lead@helpers.example.com", role: "organization", company: "Helpers Trust" });
  const rival = await signUp({ name: "Rival Lead", email: "lead@rival-trust.example.com", role: "organization", company: "Rival Trust" });
  const vet = await signUp({ name: "Asha Vet", email: "asha@example.com", role: "veteran" });
  const employer = await signUp({ name: "Hiring Lead", email: "hr@company.example.com", role: "employer", company: "Acme Logistics" });
  let resourceId = "";

  it("starts pending, cannot post until verified, and only organisations use the API", async () => {
    expect(org.verification).toBe("PENDING");
    const blocked = await send(postResource, "/api/organization/resources", org.cookie, "POST", resource);
    expect(blocked.status).toBe(403);
    expect(blocked.json.verification).toBe("PENDING");
    expect((await send(getResources, "/api/organization/resources", vet.cookie)).status).toBe(403);
    expect((await send(getRequests, "/api/organization/requests", employer.cookie)).status).toBe(403);
    expect((await send(getResources, "/api/organization/resources", undefined)).status).toBe(401);
    setVerification(org.id, "VERIFIED");
    setVerification(rival.id, "VERIFIED");
  });

  it("posts a labelled resource, refuses scam text and validates input", async () => {
    const res = await send(postResource, "/api/organization/resources", org.cookie, "POST", resource);
    expect(res.status).toBe(201);
    resourceId = res.json.resource.id as string;
    expect(res.json.resource).toMatchObject({ organisation: "Helpers Trust", postedByOrganisation: true, closed: false });

    const scam = await send(postResource, "/api/organization/resources", org.cookie, "POST", { ...resource, description: "Pay a registration fee on UPI to get your pension sorted quickly" });
    expect(scam.status).toBe(422);
    expect((await send(postResource, "/api/organization/resources", org.cookie, "POST", { ...resource, category: "CASINO" })).status).toBe(400);
  });

  it("shows the resource to veterans and families only, and hides it once closed", async () => {
    const list = await send(getSupport, "/api/support", vet.cookie);
    expect(list.status).toBe(200);
    expect((list.json.resources as { id: string }[]).some((r) => r.id === resourceId)).toBe(true);
    expect((await send(getSupport, "/api/support", employer.cookie)).status).toBe(403);
    expect((await send(getSupport, "/api/support", undefined)).status).toBe(401);
    const filtered = await send(getSupport, "/api/support?category=HOUSING", vet.cookie);
    expect((filtered.json.resources as { category: string }[]).every((r) => r.category === "HOUSING")).toBe(true);

    expect((await send(patchResource, "/api/organization/resources", rival.cookie, "PATCH", { resourceId, status: "CLOSED" })).status).toBe(404);
    expect((await send(patchResource, "/api/organization/resources", org.cookie, "PATCH", { resourceId, status: "CLOSED" })).json.resource.closed).toBe(true);
    const after = await send(getSupport, "/api/support", vet.cookie);
    expect((after.json.resources as { id: string }[]).some((r) => r.id === resourceId)).toBe(false);
    expect((await send(requestSupport, "/api/support/request", vet.cookie, "POST", { resourceId, message: "Hello" })).status).toBe(400);
    await send(patchResource, "/api/organization/resources", org.cookie, "PATCH", { resourceId, status: "OPEN" });
  });

  it("refuses sensitive or scammy request messages and non-veterans", async () => {
    const opsec = await send(requestSupport, "/api/support/request", vet.cookie, "POST", { resourceId, message: "My classified deployment during Operation Vijay shaped my needs" });
    expect(opsec.status).toBe(422);
    const scam = await send(requestSupport, "/api/support/request", vet.cookie, "POST", { resourceId, message: "Send me money on WhatsApp 9876543210" });
    expect(scam.status).toBe(422);
    expect((await send(requestSupport, "/api/support/request", employer.cookie, "POST", { resourceId, message: "Hi" })).status).toBe(403);
    expect((await send(requestSupport, "/api/support/request", vet.cookie, "POST", { message: "Hi" })).status).toBe(400);
  });

  it("delivers a request to its own organisation only, then acknowledges and notifies the veteran", async () => {
    const made = await send(requestSupport, "/api/support/request", vet.cookie, "POST", { resourceId, message: "Could you help me understand my pension entitlement?" });
    expect(made.status, JSON.stringify(made.json)).toBe(201);
    expect((await send(requestSupport, "/api/support/request", vet.cookie, "POST", { resourceId, message: "Again please" })).status).toBe(200);

    const mine = (await send(getRequests, "/api/organization/requests", org.cookie)).json.requests as { requestId: number; veteranName: string; status: string }[];
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ veteranName: "Asha Vet", status: "NEW" });
    expect(Object.keys(mine[0]).sort()).toEqual(["createdAt", "message", "requestId", "resourceId", "resourceTitle", "status", "veteranName"]);
    expect((await send(getRequests, "/api/organization/requests", rival.cookie)).json.requests).toEqual([]);

    const requestId = mine[0].requestId;
    expect((await send(patchRequest, "/api/organization/requests", rival.cookie, "PATCH", { requestId, status: "ACKNOWLEDGED" })).status).toBe(404);
    expect((await send(patchRequest, "/api/organization/requests", org.cookie, "PATCH", { requestId, status: "WHATEVER" })).status).toBe(400);
    const ack = await send(patchRequest, "/api/organization/requests", org.cookie, "PATCH", { requestId, status: "ACKNOWLEDGED" });
    expect(ack.status).toBe(200);
    expect(ack.json.requests[0].status).toBe("ACKNOWLEDGED");

    const notes = (await send(getNotifications, "/api/notifications", vet.cookie)).json.notifications as { kind: string; body: string }[];
    expect(notes.some((n) => n.kind === "SUPPORT_UPDATE")).toBe(true);
    const mineAfter = (await send(getSupport, "/api/support", vet.cookie)).json.requests as { resourceId: string; status: string }[];
    expect(mineAfter).toContainEqual({ resourceId, status: "ACKNOWLEDGED" });
  });
});
