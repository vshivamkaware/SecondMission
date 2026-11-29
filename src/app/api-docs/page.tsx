import Link from "next/link";
import { ApiDocs } from "@/components/ApiDocs";
import { ROLE_LABEL } from "@/lib/roles";
import { getPageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "API Documentation — SecondMission" };

export default async function ApiDocsPage() {
  const user = await getPageUser();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-6 sm:px-6 sm:py-8">
      <div className="max-w-3xl">
        <p className="kicker">Developers</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">API documentation</h1>
        <p className="mt-2 leading-relaxed text-slate-ink">
          OpenAPI 3.1 reference for the SecondMission REST API. Anyone can read it. The raw spec is at{" "}
          <a className="font-semibold underline" href="/api/openapi.json">/api/openapi.json</a>.
        </p>
      </div>

      <p role="status" className={`w-full rounded-lg px-4 py-2.5 text-sm font-medium ${user ? "bg-ok-bg text-ok-ink" : "bg-warn-bg text-warn-ink"}`}>
        {user ? (
          <>
            You are signed in as <strong>{user.name}</strong> ({ROLE_LABEL[user.role]} account). <em>Try it out</em> sends your session, so
            requests run as you and only reach your own data.
          </>
        ) : (
          <>
            Every endpoint except sign-in and register needs a session. <Link href="/login" className="underline">Sign in</Link> first, then
            come back and use <em>Try it out</em>, or call <code>POST /api/auth/login</code> from here.
          </>
        )}
      </p>

      <ApiDocs />
    </main>
  );
}
