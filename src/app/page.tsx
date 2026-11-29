import { Workspace } from "@/components/Workspace";
import { getProfile } from "@/lib/repo";

export const dynamic = "force-dynamic";

export default function Home() {
  const profile = getProfile();
  if (!profile) throw new Error("Demo veteran profile is missing; run `npm run db:seed`.");

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-6 py-8">
      <div className="no-print max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight">Veteran Workspace</h1>
        <p className="mt-2 text-slate-ink">
          Turn your non-sensitive service experience into a civilian resume, then review and approve it before anyone sees it.
        </p>
      </div>
      <Workspace initialProfile={profile} />
    </main>
  );
}
