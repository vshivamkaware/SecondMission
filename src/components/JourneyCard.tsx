"use client";

import { ArrowRight, Award, Check, Lock } from "lucide-react";
import Link from "next/link";
import { buildJourney } from "@/lib/journey";
import type { MatchesResponse } from "@/types/api";
import type { VeteranProfile } from "@/types/domain";
import { ProgressRing } from "./ProgressRing";

interface Props {
  profile: VeteranProfile;
  matches: MatchesResponse | null;
  family: { done: number; total: number };
}

/** The veteran's journey at a glance: readiness ring, the next two steps, a milestone path and earned badges. */
export function JourneyCard({ profile, matches, family }: Props) {
  const journey = buildJourney({ profile, matches, family });
  const earned = journey.badges.filter((b) => b.earned).length;

  return (
    <section aria-labelledby="journey-heading" className="card space-y-6 overflow-hidden">
      <div className="flex flex-wrap items-center gap-6">
        <ProgressRing value={journey.score} label="Transition readiness" size={124} />
        <div className="min-w-56 flex-1 space-y-2">
          <p className="kicker">Your transition journey</p>
          <h2 id="journey-heading" className="text-2xl font-bold tracking-tight">{journey.stage}</h2>
          <p className="text-sm leading-relaxed text-slate-ink">
            {journey.next.length === 0
              ? "Every milestone is done. Keep your profile fresh and answer employer invites."
              : `${journey.milestones.filter((m) => m.done).length} of ${journey.milestones.length} milestones done. Here is what to do next:`}
          </p>
          <div className="flex flex-wrap gap-2">
            {journey.next.map((m, i) => (
              <Link key={m.id} href={m.href} className={i === 0 ? "btn-primary" : "btn-secondary"}>
                {m.action} <ArrowRight aria-hidden className="size-4" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      <ol aria-label="Journey milestones" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
        {journey.milestones.map((m, i) => (
          <li key={m.id} className="relative">
            <Link
              href={m.href}
              className={`flex h-full flex-col gap-2 rounded-xl border p-3 text-sm transition-colors hover:border-ok/60 ${m.done ? "border-ok/40 bg-ok-bg" : "border-line bg-surface-muted"}`}
            >
              <span className="flex items-center justify-between">
                <span
                  aria-hidden
                  className={`grid size-7 place-items-center rounded-full text-xs font-bold ${m.done ? "bg-ok text-white" : "bg-card text-slate-ink ring-1 ring-line"}`}
                >
                  {m.done ? <Check className="size-4" /> : i + 1}
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-ink">+{m.weight}</span>
              </span>
              <span className={`font-semibold leading-snug ${m.done ? "text-ok-ink" : "text-ink"}`}>{m.label}</span>
              <span className="sr-only">{m.done ? "Done" : "Not done yet"}</span>
            </Link>
          </li>
        ))}
      </ol>

      <div>
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <Award aria-hidden className="size-4 text-amber-dark" /> Badges <span className="font-normal text-slate-ink">({earned} of {journey.badges.length} earned)</span>
        </h3>
        <ul className="mt-2 flex flex-wrap gap-2">
          {journey.badges.map((b) => (
            <li
              key={b.id}
              title={b.detail}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${b.earned ? "bg-warn-bg text-warn-ink ring-amber-dark/40" : "bg-surface-muted text-slate-ink ring-line"}`}
            >
              {b.earned ? <Award aria-hidden className="size-3.5" /> : <Lock aria-hidden className="size-3.5" />}
              {b.label}
              <span className="sr-only">{b.earned ? ", earned" : ", locked"}. {b.detail}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
