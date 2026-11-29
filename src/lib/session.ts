import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { DemoRole } from "../types/domain";
import { getSessionUserByToken, SESSION_COOKIE, type SessionUser } from "./auth";

import { roleHomeFor } from "./roles";

/** Where each account type lands after signing in. */
export const roleHome = roleHomeFor;

/** Server-component helper: the signed-in user for this request, or null. */
export async function getPageUser(): Promise<SessionUser | null> {
  const store = await cookies();
  return getSessionUserByToken(store.get(SESSION_COOKIE)?.value);
}

/**
 * Guards a page by account type. Signed-out (or expired) visitors go to the login page, and an account
 * that opens another role's page is sent to its own home, so workspaces never mix.
 */
export async function requirePageUser(...roles: DemoRole[]): Promise<SessionUser> {
  const user = await getPageUser();
  if (!user) redirect("/login");
  if (roles.length > 0 && !roles.includes(user.role)) redirect(roleHome(user.role));
  return user;
}

/** Like requirePageUser("veteran") but also returns the veteran's profile id. */
export async function requireVeteranPage(): Promise<SessionUser & { profileId: string }> {
  const user = await requirePageUser("veteran");
  if (!user.profileId) redirect("/login");
  return { ...user, profileId: user.profileId };
}
