import type { DemoRole } from "../types/domain";

/** Where each account type lands after signing in. Pure, so client and server share one answer. */
export function roleHomeFor(role: DemoRole): string {
  return role === "employer" ? "/employer" : role === "family" ? "/family" : "/workspace";
}

export const ROLE_LABEL: Record<DemoRole, string> = {
  veteran: "Veteran",
  employer: "Employer",
  family: "Family",
};

/** Pages anyone may open without signing in: the front page, login, and the public trust and impact pages. */
export const PUBLIC_PATHS = ["/login", "/safeguards", "/how-it-works", "/impact", "/api-docs"] as const;

export function isPublicPath(pathname: string): boolean {
  return pathname === "/" || PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
