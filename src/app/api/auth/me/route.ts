import { getSessionUser } from "@/lib/auth";
import { getProfile } from "@/lib/repo";
import { ok } from "@/lib/http";

export const dynamic = "force-dynamic";

/** The signed-in account, or `{ user: null }`. A family account also reports the veteran it follows. */
export async function GET(request: Request): Promise<Response> {
  const user = getSessionUser(request);
  if (!user) return ok({ user: null });
  const followed = user.role === "family" && user.profileId ? getProfile(user.profileId) : undefined;
  return ok({ user, ...(followed ? { following: { displayName: followed.displayName } } : {}) });
}
