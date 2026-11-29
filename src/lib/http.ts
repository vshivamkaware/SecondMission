import type { DemoRole } from "@/types/domain";
import { getSessionUser } from "./auth";

export type { DemoRole };

const ROLE_HEADER = "x-demo-role";

export function ok<T>(data: T, status = 200): Response {
  return Response.json(data, { status });
}

export function fail(status: number, error: string, extra: Record<string, unknown> = {}): Response {
  return Response.json({ error, ...extra }, { status });
}

/** Parses a JSON body; returns undefined if it is missing or malformed. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/**
 * Demo-only role gate mirroring the role switcher. There is no real
 * authentication in this MVP; the header lets the API refuse cross-role writes
 * (for example a family viewer toggling the privacy lock).
 * A missing or unknown header resolves to the least-privileged role.
 */
export function getDemoRole(request: Request): DemoRole {
  const sessionUser = getSessionUser(request);
  if (sessionUser) return sessionUser.role;
  const value = request.headers.get(ROLE_HEADER);
  return value === "veteran" || value === "employer" ? value : "family";
}

export const DEMO_ROLE_HEADER = ROLE_HEADER;
