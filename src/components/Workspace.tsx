"use client";

import { ArrowRight, Briefcase, FileText, GraduationCap, Handshake, Languages, Users } from "lucide-react";
import Link from "next/link";
import type { VeteranProfile } from "@/types/domain";
import { JourneyCard } from "./JourneyCard";
import { OverviewStats } from "./OverviewStats";
import { useMatches } from "./useMatches";
import { WorkflowSteps } from "./WorkflowSteps";

const WORKSPACE_CARDS = [
  {
    href: "/translator",
    title: "Skill Translator",
    detail: "Map non-sensitive service tasks to civilian competencies and NCO/NSQF levels with live OPSEC redaction.",
    cta: "Open Translator",
    icon: Languages,
  },
  {
    href: "/resume",
    title: "Resume Studio",
    detail: "Edit plain-language bullets, confirm the consent gate, publish to employers, or export a 1-page ATS PDF.",
    cta: "Open Resume Studio",
    icon: FileText,
  },
  {
    href: "/jobs",
    title: "Verified Jobs",
    detail: "See transparent skill-overlap scores, missing competencies, and one-click links to gap-closing courses.",
    cta: "Browse Jobs",
    icon: Briefcase,
  },
  {
    href: "/reskilling",
    title: "Reskilling Pathways",
    detail: "Explore DGR-eligible and civilian certifications ranked by the exact skill gaps they close.",
    cta: "View Pathways",
    icon: GraduationCap,
  },
  {
    href: "/mentors",
    title: "Veteran Mentors",
    detail: "Request introductions to veterans who completed similar transitions into Logistics, MRO, and Cyber.",
    cta: "Find Mentors",
    icon: Handshake,
  },
  {
    href: "/family-hub",
    title: "Family Hub",
    detail: "Manage housing, schooling, ECHS, SPARSH, and ZSB tasks—and control what the Family View can see.",
    cta: "Open Family Hub",
    icon: Users,
  },
] as const;

export function Workspace({ initialProfile, family }: { initialProfile: VeteranProfile; family: { done: number; total: number } }) {
  const matches = useMatches(`${initialProfile.updatedAt}|${initialProfile.taskIds.join(",")}`);
  const hasDraft = Boolean(initialProfile.civilianTitle && initialProfile.bullets.length > 0);
  const published = initialProfile.status === "PUBLISHED";
  const currentStep = published ? 4 : hasDraft ? 3 : 1;

  return (
    <div className="space-y-6">
      <JourneyCard profile={initialProfile} matches={matches.data} family={family} />
      <OverviewStats profile={initialProfile} matches={matches.data} loading={matches.loading} />
      <WorkflowSteps current={currentStep} done={[hasDraft, hasDraft, published, false]} />

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {WORKSPACE_CARDS.map(({ href, title, detail, cta, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="card group flex h-full flex-col justify-between gap-4 transition-colors hover:border-ok/50"
            >
              <div className="space-y-2">
                <span aria-hidden className="grid size-10 place-items-center rounded-lg bg-ok-bg text-ok">
                  <Icon className="size-5" />
                </span>
                <h3 className="text-lg font-bold text-ink">{title}</h3>
                <p className="text-sm leading-relaxed text-slate-ink">{detail}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ok-ink group-hover:underline">
                {cta} <ArrowRight aria-hidden className="size-4" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
