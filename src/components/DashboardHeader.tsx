import Link from "next/link";
import type { ReactNode } from "react";

interface Action {
  href: string;
  label: string;
  primary?: boolean;
  icon?: ReactNode;
}

interface Props {
  kicker: string;
  title: string;
  description: ReactNode;
  actions?: Action[];
}

/** Top of every role's home page: who this workspace is for, what it does, and the one or two next actions. */
export function DashboardHeader({ kicker, title, description, actions = [] }: Props) {
  return (
    <header className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ok-ink">{kicker}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-ink">{description}</p>
      </div>
      {actions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2.5">
          {actions.map((a) => (
            <Link key={a.href + a.label} href={a.href} className={a.primary ? "btn-primary" : "btn-secondary"}>
              {a.icon}
              {a.label}
            </Link>
          ))}
        </div>
      ) : null}
    </header>
  );
}
