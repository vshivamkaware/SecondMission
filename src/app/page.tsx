import { LandingGuide } from "@/components/LandingGuide";
import { LandingHero } from "@/components/LandingHero";
import { Workspace } from "@/components/Workspace";
import { getProfile } from "@/lib/repo";

export const dynamic = "force-dynamic";

export default function Home() {
  const profile = getProfile();
  if (!profile) throw new Error("Demo veteran profile is missing; run `npm run db:seed`.");

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      <LandingHero />

      <section id="workspace" aria-labelledby="workspace-heading" className="scroll-mt-20 space-y-6">
        <div className="no-print max-w-3xl">
          <h2 id="workspace-heading" className="text-2xl font-bold tracking-tight">Veteran Workspace</h2>
          <p className="mt-2 text-slate-ink">
            Turn your non-sensitive service experience into a civilian resume, then review and approve it before anyone sees it.
          </p>
        </div>
        <Workspace initialProfile={profile} />
      </section>

      <LandingGuide />
    </main>
  );
}
