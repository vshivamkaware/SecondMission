import { NextResponse, type NextRequest } from "next/server";

import { isPublicPath } from "./lib/roles";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico" ||
    isPublicPath(pathname)
  ) {
    return NextResponse.next();
  }

  const hasSession = Boolean(request.cookies.get("sm_session")?.value);
  if (!hasSession) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
