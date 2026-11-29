import { scamMessage, scamScan } from "@/lib/anti-spam";
import { authorizeProvider, fail, ok, readJson, requireVerified } from "@/lib/http";
import { DAY, rateLimit } from "@/lib/rate-limit";
import { createPathway, getManagedCourse, listManagedPathways, parsePathwayInput, setPathwayClosed } from "@/lib/provider";
import { asObject, parseId } from "@/lib/validate";

export const dynamic = "force-dynamic";

/** The signed-in provider's pathways (open first) with learner and completion counts. Never another provider's. */
export async function GET(request: Request): Promise<Response> {
  const actor = authorizeProvider(request, "Only skilling-provider accounts manage pathways.");
  if (actor instanceof Response) return actor;
  return ok({ organisation: actor.company, pathways: listManagedPathways(actor.userId) });
}

/**
 * Posts a pathway. Needs a verified account. Veterans see it labelled as provider-posted, not verified by
 * SecondMission, with fee status unverified. Text that asks for money or moves contact off the platform is refused.
 */
export async function POST(request: Request): Promise<Response> {
  const actor = authorizeProvider(request, "Only skilling-provider accounts can post pathways.");
  if (actor instanceof Response) return actor;
  const unverified = requireVerified(actor);
  if (unverified) return unverified;
  const parsed = parsePathwayInput(asObject(await readJson(request)));
  if (!parsed.ok) return fail(400, parsed.error);
  const spam = scamScan(`${parsed.value.title}. ${parsed.value.eligibilityNote}`);
  if (!spam.ok) return fail(422, scamMessage("The pathway text", spam), { reasons: spam.reasons });
  const cap = rateLimit(`pathway:${actor.userId}`, 10, DAY);
  if (!cap.allowed) {
    return Response.json({ error: "Daily limit of 10 new pathways reached. Try again tomorrow." }, { status: 429, headers: { "Retry-After": String(cap.retryAfterSeconds) } });
  }
  return ok({ course: createPathway(actor.userId, actor.company, parsed.value) }, 201);
}

/** Closes a pathway (hidden from veterans, nobody can start it) or reopens it. Own pathways only. */
export async function PATCH(request: Request): Promise<Response> {
  const actor = authorizeProvider(request, "Only skilling-provider accounts can change pathways.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const courseId = parseId(body?.courseId);
  if (!body || !courseId || (body.status !== "OPEN" && body.status !== "CLOSED")) return fail(400, "Provide courseId and status OPEN or CLOSED.");
  if (!getManagedCourse(actor.userId, courseId)) return fail(404, "Pathway not found for your account.");
  setPathwayClosed(actor.userId, courseId, body.status === "CLOSED");
  return ok({ course: getManagedCourse(actor.userId, courseId) });
}
