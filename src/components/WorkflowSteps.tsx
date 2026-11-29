import { Check } from "lucide-react";

const STEPS = [
  { href: "#skill-translator", title: "OPSEC-guarded input", detail: "Choose non-sensitive details" },
  { href: "#skill-translator", title: "Competency translation", detail: "Civilian skills and bullets" },
  { href: "#resume-studio", title: "Consent and ATS resume", detail: "Review, approve, publish" },
  { href: "#verified-jobs", title: "Matches and reskilling", detail: "Jobs, courses, mentors" },
] as const;

interface Props {
  /** 1-based step the veteran is on, or null when on a tab outside this flow. */
  current: number | null;
  /** Whether each step is complete, in order. */
  done: readonly boolean[];
}

/** Four-step progression through the Veteran Workspace. Links reuse the workspace's in-page anchors. */
export function WorkflowSteps({ current, done }: Props) {
  return (
    <nav aria-label="Veteran workflow" className="no-print">
      <ol className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {STEPS.map((step, i) => {
          const number = i + 1;
          const isCurrent = current === number;
          const isDone = done[i] === true;
          return (
            <li key={step.title}>
              <a
                href={step.href}
                aria-current={isCurrent ? "step" : undefined}
                className={`flex h-full items-start gap-3 rounded-xl border p-3 transition-colors ${
                  isCurrent ? "border-navy bg-white shadow-xs" : "border-line bg-white/70 hover:bg-white"
                }`}
              >
                <span
                  aria-hidden
                  className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums ${
                    isDone ? "bg-ok text-white" : isCurrent ? "bg-navy text-white" : "bg-surface-muted text-navy ring-1 ring-line"
                  }`}
                >
                  {isDone ? <Check className="size-4" /> : number}
                </span>
                <span>
                  <span className="block text-sm font-bold leading-tight">
                    <span className="sr-only">Step {number}{isDone ? " (done)" : isCurrent ? " (current)" : ""}: </span>
                    {step.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-ink">{step.detail}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
