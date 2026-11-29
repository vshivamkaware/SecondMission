import { FamilyHub } from "@/components/FamilyHub";

export default function FamilyPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-6 py-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Family View</h1>
        <p className="mt-2 text-slate-ink">
          A read-only look at your veteran’s transition checklist. What you see is always the veteran’s choice.
        </p>
      </div>
      <FamilyHub mode="family" />
    </main>
  );
}
