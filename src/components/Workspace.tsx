"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { resolveWorkspaceHash } from "@/lib/workspace-hash";
import type { VeteranProfile } from "@/types/domain";
import { FamilyHub } from "./FamilyHub";
import { JobMatchList } from "./JobMatchList";
import { MentorList } from "./MentorList";
import { OverviewStats } from "./OverviewStats";
import { ReskillingList } from "./ReskillingList";
import { ResumeStudio, toDraft, type ResumeDraft } from "./ResumeStudio";
import { SkillTranslator } from "./SkillTranslator";
import { useMatches } from "./useMatches";
import { WorkflowSteps } from "./WorkflowSteps";

const TABS = [
  { id: "studio", label: "Translator & Resume" },
  { id: "jobs", label: "Verified Jobs" },
  { id: "courses", label: "Reskilling Pathways" },
  { id: "mentors", label: "Veteran Mentors" },
  { id: "family", label: "Family Hub" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function Workspace({ initialProfile }: { initialProfile: VeteranProfile }) {
  const [saved, setSaved] = useState(initialProfile);
  const [draft, setDraft] = useState<ResumeDraft>(toDraft(initialProfile));
  const [tab, setTab] = useState<TabId>("studio");
  const [focusCourseId, setFocusCourseId] = useState<string | null>(null);
  const [translated, setTranslated] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Landing-page anchors (for example #verified-jobs) open the matching tab, then scroll to it.
  useEffect(() => {
    const apply = (hash: string): void => {
      const target = resolveWorkspaceHash(hash);
      if (!target) return;
      // Commit the tab change first so the panel is visible and laid out before scrolling to it.
      flushSync(() => setTab(target.tab));
      document.getElementById(target.scrollTo)?.scrollIntoView({ block: "start" });
    };
    // Browser back/forward and manual URL edits.
    const onHashChange = (): void => apply(window.location.hash);
    // In-page links are handled directly: clicking a link to the hash that is already current fires no hashchange.
    const onClick = (event: MouseEvent): void => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest("a[href^='#']");
      const hash = anchor?.getAttribute("href") ?? "";
      if (!resolveWorkspaceHash(hash)) return;
      event.preventDefault();
      if (window.location.hash !== hash) window.history.pushState(null, "", hash);
      apply(hash);
    };
    const initial = window.setTimeout(() => apply(window.location.hash), 0);
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onClick);
    return () => {
      window.clearTimeout(initial);
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onClick);
    };
  }, []);

  function viewPathway(courseId: string): void {
    setFocusCourseId(courseId);
    setTab("courses");
  }
  const matches = useMatches(`${saved.updatedAt}|${saved.taskIds.join(",")}`);

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    const offset = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (offset === 0) return;
    event.preventDefault();
    const next = TABS[(index + offset + TABS.length) % TABS.length];
    setTab(next.id);
    tabRefs.current[next.id]?.focus();
  }

  const matchPanel = (render: (data: NonNullable<typeof matches.data>) => ReactNode): ReactNode => {
    if (matches.loading) {
      return (
        // Reserve height while loading so the guide below does not jump when the list arrives.
        <p role="status" className="flex min-h-[70vh] items-start gap-2 text-sm text-slate-ink">
          <Loader2 aria-hidden className="size-4 animate-spin" /> Loading your matches…
        </p>
      );
    }
    if (matches.error || !matches.data) {
      return (
        <div role="alert" className="card flex flex-wrap items-center gap-3">
          <p className="text-sm font-medium text-danger-ink">{matches.error ?? "Matches are unavailable."}</p>
          <button type="button" className="btn-secondary" onClick={matches.reload}>Retry</button>
        </div>
      );
    }
    return render(matches.data);
  };

  const inMatches = tab === "jobs" || tab === "courses" || tab === "mentors";
  const currentStep = inMatches ? 4 : tab === "family" ? null : translated ? 3 : 1;

  return (
    <div className="space-y-6">
      <OverviewStats profile={saved} matches={matches.data} loading={matches.loading} />
      <WorkflowSteps current={currentStep} done={[translated, translated, saved.status === "PUBLISHED", false]} />

      {/* Sticky so switching sections never means scrolling back to the top. */}
      <div
        role="tablist"
        aria-label="Veteran workspace sections"
        className="no-print sticky top-[4.5rem] z-20 flex gap-1 overflow-x-auto rounded-xl bg-card/95 p-1 shadow-xs ring-1 ring-line backdrop-blur sm:flex-wrap"
      >
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[t.id] = el;
            }}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onTabKeyDown(e, i)}
            className={`min-h-11 shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              tab === t.id ? "bg-ink text-card shadow-xs" : "text-ink hover:bg-surface-muted"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id="panel-studio" role="tabpanel" aria-labelledby="tab-studio" hidden={tab !== "studio"} className="space-y-8">
        <SkillTranslator
          initial={{
            branch: draft.branch,
            cadre: draft.cadre,
            roleFamily: draft.roleFamily,
            yearsOfService: draft.yearsOfService,
            taskIds: draft.taskIds,
          }}
          onApply={(input, result) => {
            setTranslated(true);
            setDraft((d) => ({
              ...d,
              branch: input.branch,
              cadre: input.cadre,
              roleFamily: input.roleFamily,
              yearsOfService: input.yearsOfService,
              taskIds: input.taskIds,
              civilianTitle: result.suggestedTitle,
              summary: result.summary,
              competencies: result.competencies,
              bullets: result.bullets,
            }));
          }}
        />
        <ResumeStudio draft={draft} onDraftChange={setDraft} saved={saved} onSaved={setSaved} />
      </div>

      <div id="panel-jobs" role="tabpanel" aria-labelledby="tab-jobs" hidden={tab !== "jobs"} className="no-print">
        {tab === "jobs" ? matchPanel((data) => <JobMatchList data={data} onChanged={matches.reload} onViewPathway={viewPathway} />) : null}
      </div>
      <div id="panel-courses" role="tabpanel" aria-labelledby="tab-courses" hidden={tab !== "courses"} className="no-print">
        {tab === "courses" ? matchPanel((data) => <ReskillingList data={data} cadre={saved.cadre} onChanged={matches.reload} focusCourseId={focusCourseId} />) : null}
      </div>
      <div id="panel-mentors" role="tabpanel" aria-labelledby="tab-mentors" hidden={tab !== "mentors"} className="no-print">
        {tab === "mentors" ? matchPanel((data) => <MentorList data={data} onChanged={matches.reload} />) : null}
      </div>
      <div id="panel-family" role="tabpanel" aria-labelledby="tab-family" hidden={tab !== "family"} className="no-print">
        {tab === "family" ? <FamilyHub mode="veteran" /> : null}
      </div>
    </div>
  );
}
