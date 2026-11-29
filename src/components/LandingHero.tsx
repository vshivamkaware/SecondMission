import { Plus, Workflow } from "lucide-react";
import Link from "next/link";

/** Zenith-style clean dashboard header: title, concise value prop, and direct primary CTA. */
export function LandingHero() {
  return (
    <header className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ok-ink">
          SecondMission · PS 08 Veteran Transition
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Veteran Dashboard
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-ink">
          Translate <strong className="font-semibold text-ink">non-sensitive</strong> military experience into civilian competencies, close skill gaps, and manage your family checklist.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <Link href="/how-it-works" className="btn-secondary">
          <Workflow aria-hidden className="size-4" /> How it works
        </Link>
        <Link href="/translator" className="btn-primary">
          <Plus aria-hidden className="size-4" /> Start translating
        </Link>
      </div>
    </header>
  );
}
