import { FamilyHub } from "@/components/FamilyHub";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function FamilyHubPage() {
  await requirePageUser("veteran");
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="max-w-3xl">
        <p className="kicker">Veteran-controlled checklist</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Family Hub</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-slate-ink">
          Track housing, schooling, ECHS, SPARSH, Zila Sainik Board, financial and spouse-career tasks, explore remote and flexible career pathways for a spouse or dependent, and control whether the Family View can see any of it.
        </p>
      </div>
      <FamilyHub mode="veteran" />
    </main>
  );
}
