import { Info, ShieldCheck } from "lucide-react";
import { isDemoSource, provenanceLabel } from "@/lib/provenance";
import type { ListingProvenance } from "@/types/domain";

/** Makes the origin and anti-scam status of a listing unambiguous. */
export function ProvenanceBadge({ provenance }: { provenance: ListingProvenance }) {
  const Icon = provenance.zeroFeeVerified ? ShieldCheck : Info;
  return (
    <p
      className={`flex flex-wrap items-center gap-1.5 text-xs font-semibold ${
        provenance.zeroFeeVerified ? "text-ok-ink" : "text-warn-ink"
      }`}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <span>{provenanceLabel(provenance)}</span>
      {isDemoSource(provenance) ? (
        <>
          {" "}
          <span className="font-normal text-slate-ink">(not a live feed)</span>
        </>
      ) : null}
    </p>
  );
}
