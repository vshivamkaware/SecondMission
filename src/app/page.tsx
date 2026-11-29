import { ShieldCheck } from "lucide-react";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-4 px-6 py-16">
      <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-amber-dark">
        <ShieldCheck aria-hidden className="size-5" /> OPSEC Shield Active
      </p>
      <h1 className="text-4xl font-bold text-navy">SecondMission</h1>
      <p className="max-w-2xl text-lg text-slate-ink">
        Translate non-sensitive military experience into civilian careers, with
        verified employers, reskilling pathways and veteran mentors.
      </p>
    </main>
  );
}
