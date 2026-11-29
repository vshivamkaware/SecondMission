import { Suspense } from "react";
import { MatchesShell } from "@/components/MatchesShell";
import { getProfile } from "@/lib/repo";
import { requireVeteranPage } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ReskillingPage() {
  const user = await requireVeteranPage();
  const profile = getProfile(user.profileId);
  if (!profile) throw new Error("Veteran profile is missing for this account.");

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="max-w-3xl">
        <p className="kicker">DGR &amp; civilian upskilling</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Reskilling Pathways</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-slate-ink">
          Courses and certifications ranked by how many of your skill gaps they close, with cadre-specific DGR eligibility notes.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-slate-ink">Loading pathways…</p>}>
        <MatchesShell view="courses" cadre={profile.cadre} refreshKey={`${profile.updatedAt}|${profile.taskIds.join(",")}`} />
      </Suspense>
    </main>
  );
}
