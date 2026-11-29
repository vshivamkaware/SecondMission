import { deleteSessionsFor, sessionCookieHeader } from "@/lib/auth";
import { authorize } from "@/lib/http";

/** Signs the account out on every device, this one included, and clears the cookie. */
export async function POST(request: Request): Promise<Response> {
  const actor = authorize(request, ["veteran", "employer", "family"]);
  if (actor instanceof Response) return actor;
  const ended = deleteSessionsFor(actor.userId);
  return Response.json({ ok: true, sessionsEnded: ended }, { status: 200, headers: { "Set-Cookie": sessionCookieHeader("", 0) } });
}
