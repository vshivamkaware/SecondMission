import { authorizeProvider, fail, ok, readJson } from "@/lib/http";
import { confirmCompletion, listLearners } from "@/lib/provider";
import { asObject } from "@/lib/validate";

export const dynamic = "force-dynamic";

/** Veterans on the provider's pathways, with progress. Only display names, never profiles. */
export async function GET(request: Request): Promise<Response> {
  const actor = authorizeProvider(request, "Only skilling-provider accounts see learners.");
  if (actor instanceof Response) return actor;
  return ok({ learners: listLearners(actor.userId) });
}

/** Confirms a completion a veteran reported on one of the provider's own pathways. */
export async function PATCH(request: Request): Promise<Response> {
  const actor = authorizeProvider(request, "Only skilling-provider accounts confirm completions.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const id = body?.enrollmentId;
  if (typeof id !== "number" || !Number.isInteger(id) || body?.confirmed !== true) return fail(400, "Provide an integer enrollmentId and confirmed: true.");
  const result = confirmCompletion(actor.userId, id);
  if (!result.ok) return fail(result.status, result.error);
  return ok({ learners: listLearners(actor.userId) });
}
