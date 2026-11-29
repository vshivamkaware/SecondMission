import type { DemoRole } from "../types/domain";

/** Where each account type lands after signing in. Pure, so client and server share one answer. */
export function roleHomeFor(role: DemoRole): string {
  switch (role) {
    case "employer": return "/employer";
    case "family": return "/family";
    case "provider": return "/provider";
    case "organization": return "/organization";
    case "admin": return "/admin";
    default: return "/workspace";
  }
}

export const ROLE_LABEL: Record<DemoRole, string> = {
  veteran: "Veteran",
  employer: "Employer",
  family: "Family",
  provider: "Skilling provider",
  organization: "Support organisation",
  admin: "Admin",
};

/** Pages anyone may open without signing in: the front page, login, and the public trust and impact pages. */
export const PUBLIC_PATHS = ["/login", "/safeguards", "/how-it-works", "/impact", "/api-docs"] as const;

export function isPublicPath(pathname: string): boolean {
  return pathname === "/" || PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Account types a visitor may create. Admin accounts are never self-registered. */
export const REGISTRABLE_ROLES: readonly DemoRole[] = ["veteran", "family", "employer", "provider", "organization"];
