import { ShieldAlert, ShieldCheck } from "lucide-react";
import type { OpsecScanResult } from "@/types/domain";

const CATEGORY_LABEL = {
  SERVICE_NUMBER: "service number",
  UNIT_FORMATION: "unit / formation",
  OPERATIONAL_TERM: "operational term",
  LOCATION: "location",
  PERSONAL_DATA: "personal data",
} as const;

interface Props {
  scan: OpsecScanResult;
  onRedact: () => void;
}

/** Live OPSEC Shield status with a 1-click redaction action. Calm when clear, unmistakable when not. */
export function OpsecBanner({ scan, onRedact }: Props) {
  if (scan.safe) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-lg border border-ok/30 bg-ok-bg px-3 py-2 text-sm font-medium text-ok-ink">
        <ShieldCheck aria-hidden className="size-4 shrink-0" />
        OPSEC Shield Active — no sensitive terms detected.
      </p>
    );
  }
  return (
    <div role="alert" className="rounded-lg border-2 border-danger/50 bg-danger-bg px-4 py-3 text-sm text-navy">
      <p className="flex items-start gap-2 font-semibold text-danger-ink">
        <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          OPSEC Shield Active — {scan.findings.length} sensitive {scan.findings.length === 1 ? "term" : "terms"} flagged. Never include unit, location,
          service number, contact or mission details.
        </span>
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {scan.findings.map((f) => (
          <li key={`${f.start}-${f.end}`} className="badge-danger">
            “{f.match}” · {CATEGORY_LABEL[f.category]}
          </li>
        ))}
      </ul>
      <button type="button" onClick={onRedact} className="btn-primary mt-3">
        Redact Flagged Terms
      </button>
    </div>
  );
}
