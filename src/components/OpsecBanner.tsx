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

/** Live OPSEC Shield status with a 1-click redaction action. */
export function OpsecBanner({ scan, onRedact }: Props) {
  if (scan.safe) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-900">
        <ShieldCheck aria-hidden className="size-4 shrink-0" />
        OPSEC Shield Active — no sensitive terms detected.
      </p>
    );
  }
  return (
    <div role="alert" className="rounded-lg border-2 border-amber-dark bg-amber-50 px-3 py-3 text-sm text-navy">
      <p className="flex items-center gap-2 font-semibold">
        <ShieldAlert aria-hidden className="size-4 shrink-0 text-amber-dark" />
        OPSEC Shield Active — {scan.findings.length} sensitive{" "}
        {scan.findings.length === 1 ? "term" : "terms"} flagged. Never include unit, location, service number or mission details.
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {scan.findings.map((f) => (
          <li key={`${f.start}-${f.end}`} className="rounded bg-white px-2 py-1 text-xs font-medium ring-1 ring-amber-dark">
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
