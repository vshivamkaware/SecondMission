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

const SPARK_STYLE: Record<OverviewStatId, { badge: string; stroke: string; path: string }> = {
  profile: {
    badge: "bg-ok-bg text-ok",
    stroke: "#059669",
    path: "M2 22 C 25 20, 45 14, 70 16 C 95 18, 115 8, 140 10 C 165 12, 185 4, 200 3",
  },
  skills: {
    badge: "bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-400",
    stroke: "#0d9488",
    path: "M2 24 C 30 22, 55 18, 80 12 C 105 6, 130 14, 155 8 C 175 4, 190 6, 200 4",
  },
  match: {
    badge: "bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400",
    stroke: "#0284c7",
    path: "M2 20 C 30 10, 55 14, 85 18 C 115 22, 140 12, 165 14 C 185 15, 192 9, 200 7",
  },
  actions: {
    badge: "bg-warn-bg text-amber-dark",
    stroke: "#d97706",
    path: "M2 25 C 35 24, 65 20, 95 19 C 125 18, 155 12, 180 8 C 190 6, 195 4, 200 2",
  },
};

interface Props {
  profile: Pick<VeteranProfile, "status">;
  matches: MatchesResponse | null;
  loading: boolean;
}

/** Zenith-inspired KPI cards with tinted icon badges and subtle sparkline accents. */
export function OverviewStats({ profile, matches, loading }: Props) {
  const stats = buildOverview(profile, matches);
  return (
    <section aria-label="Workspace overview" aria-busy={loading} className="no-print">
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = ICONS[stat.id];
          const style = SPARK_STYLE[stat.id];
          const good = stat.id === "profile" && stat.value === "Published";
          return (
            <li key={stat.id} className="card relative overflow-hidden p-5 pb-8 sm:p-5 sm:pb-8">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="block text-xs font-medium text-slate-ink">{stat.label}</span>
                  <span className={`mt-1.5 block text-2xl font-bold tracking-tight tabular-nums ${good ? "text-ok-ink" : "text-ink"}`}>
                    {stat.value}
                  </span>
                  <span className="mt-1 block text-xs leading-snug text-slate-ink">{stat.caption}</span>
                </div>
                <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-lg ${style.badge}`}>
                  <Icon className="size-4" />
                </span>
              </div>
              <svg
                aria-hidden
                viewBox="0 0 202 28"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-7 w-full opacity-75"
              >
                <path d={style.path} fill="none" stroke={style.stroke} strokeWidth="2" strokeLinecap="round" />
              </svg>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
