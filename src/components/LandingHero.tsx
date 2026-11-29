import { ArrowDown } from "lucide-react";

const ANCHORS = [
  { href: "#workspace", label: "Veteran Workspace" },
  { href: "#why-needed", label: "Why it's needed" },
  { href: "#why-use", label: "Why use it" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#how-to-use", label: "How to use it" },
  { href: "#responsible-design", label: "Responsible design" },
];

/** Compact top band: what SecondMission is, plus one-click jumps into the workspace and the guide below it. */
export function LandingHero() {
  return (
    <header className="no-print space-y-6">
      <div className="rounded-2xl bg-navy px-6 py-10 text-white sm:px-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-amber-brand">
          Skills-to-career transition for Indian veterans
        </p>
        <h1 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
          Turn your service into a civilian career, without sharing anything that must stay classified.
        </h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-200">
          SecondMission translates your <strong className="text-white">non-sensitive</strong> military experience into civilian competencies and a
          plain-language resume, matches you to verified roles with a clear skill-gap and reskilling path, and lets you decide who sees your profile and your
          family’s checklist.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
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
                className="inline-flex min-h-11 items-center rounded-full border border-navy bg-white px-4 text-sm font-semibold text-navy hover:bg-slate-100"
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
