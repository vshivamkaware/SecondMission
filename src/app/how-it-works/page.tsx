import { ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";

const STEPS = [
  {
    href: "/translator",
    title: "1. OPSEC-guarded input & translation",
    body: "Select your branch, cadre, non-sensitive role family, and tasks. Any sensitive service numbers, unit names, or operational terms typed in free text are flagged live and redacted before translation.",
    cta: "Open Skill Translator",
  },
  {
    href: "/resume",
    title: "2. Plain-language Resume Studio & consent",
    body: "Review and edit your deterministic civilian competencies and resume bullets. Profiles remain private DRAFTs until you tick the consent box and publish, or export a 1-page ATS PDF / plain-text resume.",
    cta: "Open Resume Studio",
  },
  {
    href: "/jobs",
    title: "3. Transparent skill-gap matching & reskilling",
    body: "See exact skill-overlap percentages for verified roles, which skills you already hold vs. miss, and a direct Reskilling Bridge to DGR-eligible or civilian certifications that close the gap.",
    cta: "Browse Verified Jobs",
  },
  {
    href: "/family-hub",
    title: "4. Veteran-controlled Family Hub & outcomes",
    body: "Track SPARSH, ECHS, Zila Sainik Board, housing, and schooling tasks in one place, while keeping full control over what the read-only Family View can see.",
    cta: "Open Family Hub",
  },
];

export default function HowItWorksPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="max-w-3xl">
        <p className="kicker">Workflow</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">How SecondMission Works</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-slate-ink">
          A deterministic, four-step transition workflow that works offline with zero AI-key dependency.
        </p>
      </div>

      <ol className="grid gap-4 md:grid-cols-2">
        {STEPS.map((s) => (
          <li key={s.title} className="card flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-ok-ink">
                <CheckCircle2 aria-hidden className="size-5 shrink-0" />
                <h2 className="text-lg font-bold text-ink">{s.title}</h2>
              </div>
              <p className="text-sm leading-relaxed text-slate-ink">{s.body}</p>
            </div>
            <Link href={s.href} className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-dark hover:underline">
              {s.cta} <ArrowRight aria-hidden className="size-4" />
            </Link>
          </li>
        ))}
      </ol>
    </main>
  );
}
