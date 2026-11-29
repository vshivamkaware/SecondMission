import { Activity, BadgeCheck, Sparkles, Target, type LucideIcon } from "lucide-react";
import { buildOverview, type OverviewStatId } from "@/lib/overview";
import type { MatchesResponse } from "@/types/api";
import type { VeteranProfile } from "@/types/domain";

const ICONS: Record<OverviewStatId, LucideIcon> = {
  profile: BadgeCheck,
  skills: Sparkles,
  match: Target,
  actions: Activity,
};

interface Props {
  profile: Pick<VeteranProfile, "status">;
  matches: MatchesResponse | null;
  loading: boolean;
}

/** Dashboard-style headline numbers for the Veteran Workspace. */
export function OverviewStats({ profile, matches, loading }: Props) {
  const stats = buildOverview(profile, matches);
  return (
    <section aria-label="Workspace overview" aria-busy={loading} className="no-print">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = ICONS[stat.id];
          const good = stat.id === "profile" && stat.value === "Published";
          return (
            <li key={stat.id} className="card flex items-start gap-3 p-4 sm:p-4">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-muted ring-1 ring-line">
                <Icon className={`size-5 ${good ? "text-ok" : "text-ink"}`} />
              </span>
              <p className="min-w-0">
                <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-ink">{stat.label}</span>
                <span className={`mt-0.5 block text-2xl font-bold tracking-tight tabular-nums ${good ? "text-ok-ink" : ""}`}>{stat.value}</span>
                <span className="mt-0.5 block text-xs leading-snug text-slate-ink">{stat.caption}</span>
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
