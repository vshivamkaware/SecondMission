import { ArrowDown } from "lucide-react";

const ANCHORS = [
  { href: "#skill-translator", label: "Skill Translator" },
  { href: "#why-needed", label: "Why it's needed" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#responsible-design", label: "Responsible design" },
];

/** Compact top band: what SecondMission is, plus one-click jumps into the workspace and the guide below it. */
export function LandingHero() {
  return (
    <header className="no-print space-y-6">
      <div className="rounded-2xl bg-navy px-5 py-6 text-white shadow-sm sm:px-8 sm:py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-on-dark">
          Skills-to-career transition for Indian veterans
        </p>
        <h1 className="mt-2 max-w-3xl text-2xl font-bold tracking-tight sm:text-3xl">
          Turn your service into a civilian career, without sharing anything that must stay classified.
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-200 sm:text-lg">
          SecondMission translates your <strong className="text-white">non-sensitive</strong> military experience into civilian competencies and a
          plain-language resume, matches you to verified roles with a clear skill-gap and reskilling path, and lets you decide who sees your profile and your
          family’s checklist.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href="#skill-translator" className="btn-primary">
            Start with the Skill Translator <ArrowDown aria-hidden className="size-4" />
          </a>
          <a href="#how-it-works" className="btn border border-white text-white hover:bg-white/10">
            See how it works
          </a>
        </div>
      </div>

      <nav aria-label="On this page">
        <ul className="flex flex-wrap gap-2">
          {ANCHORS.map((a) => (
            <li key={a.href}>
              <a
                href={a.href}
                className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-semibold text-navy shadow-xs hover:border-navy/40 hover:bg-surface-muted"
              >
                {a.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
