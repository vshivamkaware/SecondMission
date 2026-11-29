import { ApiDocs } from "@/components/ApiDocs";

export const metadata = { title: "API Documentation — SecondMission" };

export default function ApiDocsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-6 py-8">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight">API Documentation</h1>
        <p className="mt-2 text-slate-ink">
          OpenAPI 3.1 reference for the SecondMission REST API. Click <strong>Authorize</strong> and enter a role
          (<code>veteran</code>, <code>employer</code> or <code>family</code>) to try requests against this running demo.
          The raw spec is at <a className="font-semibold underline" href="/api/openapi.json">/api/openapi.json</a>.
        </p>
      </div>
      <ApiDocs />
    </main>
  );
}
