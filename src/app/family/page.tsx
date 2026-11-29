import { FamilyHub } from "@/components/FamilyHub";

export default function FamilyPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <p className="kicker">Family</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Family View</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-slate-ink">
          A read-only look at your veteran’s transition checklist. What you see is always the veteran’s choice.
        </p>
      </div>
      <FamilyHub mode="family" />
    </main>
  );
}
