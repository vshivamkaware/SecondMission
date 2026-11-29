import { ArrowRight, ShieldAlert, ShieldCheck } from "lucide-react";
import { redactionDiff } from "@/lib/opsec";
import type { OpsecScanResult } from "@/types/domain";

interface Props {
  scan: OpsecScanResult;
  onRedact: () => void;
}

/** Live OPSEC Shield status with a before and after redaction diff and a 1-click redaction action. */
export function OpsecBanner({ scan, onRedact }: Props) {
  if (scan.safe) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-lg border border-ok/30 bg-ok-bg px-3 py-2 text-sm font-medium text-ok-ink">
        <ShieldCheck aria-hidden className="size-4 shrink-0" />
        OPSEC Shield Active — no sensitive terms detected.
      </p>
    );
  }
  const diff = redactionDiff(scan.findings);
  return (
    <div role="alert" className="rounded-lg border-2 border-danger/50 bg-danger-bg px-4 py-3 text-sm text-ink">
      <p className="flex items-start gap-2 font-semibold text-danger-ink">
        <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          OPSEC Shield Active — {scan.findings.length} sensitive {scan.findings.length === 1 ? "term" : "terms"} flagged. Never include unit, location,
          service number, contact or mission details.
        </span>
      </p>
      <div className="mt-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-danger-ink">Redaction preview: before → after</p>
        <ul aria-label="Redaction preview" className="mt-1.5 divide-y divide-danger/20 rounded-md bg-card/60 ring-1 ring-danger/20">
          {diff.map((row, i) => (
            <li key={`${row.category}-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
              <span className="badge-danger w-36 shrink-0 justify-center">{row.label}</span>
              <del className="break-all font-mono text-[0.8rem] text-danger-ink">“{row.before}”</del>
              <ArrowRight aria-hidden className="size-4 shrink-0 text-slate-ink" />
              <ins className="font-mono text-[0.8rem] font-semibold text-ok-ink no-underline">{row.after}</ins>
            </li>
          ))}
        </ul>
      </div>
      <button type="button" onClick={onRedact} className="btn-primary mt-3">
        Redact Flagged Terms
      </button>
    </div>
  );
}
