import { authorize, ok } from "@/lib/http";
import { listMyRequests, listOpenResources } from "@/lib/support";

export const dynamic = "force-dynamic";

/**
 * The support network: open resources for veterans and their families, filterable with ?category= and ?q=.
 * A veteran also gets the requests they have already made. No contact details are ever published.
 */
export async function GET(request: Request): Promise<Response> {
  const actor = authorize(request, ["veteran", "family"], "The support network is for veterans and their families.");
  if (actor instanceof Response) return actor;
  const url = new URL(request.url);
  const resources = listOpenResources({ category: url.searchParams.get("category") ?? undefined, q: url.searchParams.get("q") ?? undefined });
  return ok({ resources, requests: actor.role === "veteran" && actor.veteranId ? listMyRequests(actor.veteranId) : [] });
}
