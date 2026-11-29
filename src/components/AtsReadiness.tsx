import { CircleAlert, CircleCheck } from "lucide-react";
import type { AtsCheck } from "@/lib/resume-text";

/** Advisory list of how an applicant-tracking system will read the resume. Never blocks anything. */
export function AtsReadiness({ checks }: { checks: AtsCheck[] }) {
  const passed = checks.filter((c) => c.ok).length;
  return (
    <section aria-labelledby="ats-heading" className="rounded-lg border border-line bg-white p-4">
      <h3 id="ats-heading" className="text-base font-bold">
        ATS readiness: {passed} of {checks.length} checks passed
      </h3>
      <p className="mt-1 text-xs text-slate-ink">
        Applicant-tracking systems read a single column of plain text under standard headings. These checks are advice only; they never stop you saving or publishing.
      </p>
      <ul className="mt-3 space-y-2">
        {checks.map((c) => (
          <li key={c.id} className="flex items-start gap-2 text-sm">
            {c.ok ? (
              <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-700" />
            ) : (
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-amber-dark" />
            )}
            <span>
              <span className="font-semibold">
                <span className="sr-only">{c.ok ? "Passed: " : "Needs attention: "}</span>
                {c.label}
              </span>
              {c.ok ? null : <span className="block text-slate-ink">{c.hint}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
