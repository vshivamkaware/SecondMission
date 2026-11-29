import { deleteSession, readCookie, SESSION_COOKIE, sessionCookieHeader } from "@/lib/auth";

export async function POST(request: Request): Promise<Response> {
  const token = readCookie(request, SESSION_COOKIE);
  if (token) deleteSession(token);
  return Response.json(
    { ok: true },
    {
      status: 200,
      headers: { "Set-Cookie": sessionCookieHeader("", 0) },
    },
  );
}
