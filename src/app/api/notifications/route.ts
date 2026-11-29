import { authorizeVeteran, fail, ok, readJson } from "@/lib/http";
import { countUnreadNotifications, listNotifications, markNotificationsRead } from "@/lib/repo";
import { asObject } from "@/lib/validate";

export const dynamic = "force-dynamic";

function snapshot(veteranId: string) {
  return { notifications: listNotifications(veteranId), unreadCount: countUnreadNotifications(veteranId) };
}

/** The signed-in veteran's own alerts (for example employer interview invites), newest first. */
export async function GET(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only veterans have notifications.");
  if (actor instanceof Response) return actor;
  return ok(snapshot(actor.veteranId));
}

/** Marks one alert (`{ id }`) or all of them (`{ all: true }`) as read. Only the veteran's own rows are touched. */
export async function POST(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only veterans have notifications.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  if (body?.all === true) {
    markNotificationsRead(actor.veteranId);
  } else if (typeof body?.id === "number" && Number.isInteger(body.id) && body.id > 0) {
    markNotificationsRead(actor.veteranId, body.id);
  } else {
    return fail(400, "Send { \"id\": <number> } or { \"all\": true }.");
  }
  return ok(snapshot(actor.veteranId));
}
