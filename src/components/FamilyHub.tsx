"use client";

import { CheckCircle2, Circle, Loader2, Lock, LockOpen } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { SPOUSE_MODE_LABEL, SPOUSE_PATHWAYS_NOTE, type SpousePathway } from "@/lib/spouse-pathways";
import type { FamilyTask } from "@/types/domain";

interface FamilyResponse {
  shareEnabled: boolean;
  tasks: FamilyTask[] | null;
  progress: { done: number; total: number } | null;
  /** Withheld together with the checklist when the veteran's sharing lock is OFF. */
  spousePathways: SpousePathway[] | null;
}

const CATEGORY_LABEL: Record<FamilyTask["category"], string> = {
  HOUSING: "Housing & relocation",
  SCHOOLING: "Children’s schooling",
  HEALTHCARE: "Healthcare (ECHS)",
  ADMIN: "Pension & admin (SPARSH, Zila Sainik Board)",
  FINANCE: "Financial planning",
  SPOUSE_CAREER: "Spouse & dependent career",
};

const CATEGORY_ORDER = Object.keys(CATEGORY_LABEL) as FamilyTask["category"][];

/** `veteran` can tick items and flip the sharing lock; `family` is read-only and server-gated. */
export function FamilyHub({ mode, veteranName }: { mode: "veteran" | "family"; veteranName?: string }) {
  const [data, setData] = useState<FamilyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api<FamilyResponse>("/api/family")
      .then((d) => {
        if (!cancelled) {
          setData(d);
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the family hub.");
      });
    return () => {
      cancelled = true;
    };
  }, [mode, attempt]);

  async function patch(body: Record<string, unknown>): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      setData(await api<FamilyResponse>("/api/family", { method: "PATCH", body }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed.");
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) {
    return (
      <div role="alert" className="card flex flex-wrap items-center gap-3">
        <p className="text-sm font-medium text-danger-ink">{error}</p>
        <button type="button" className="btn-secondary" onClick={() => setAttempt((n) => n + 1)}>Retry</button>
      </div>
    );
  }
  if (!data) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-slate-ink">
        <Loader2 aria-hidden className="size-4 animate-spin" /> Loading the family hub…
      </p>
    );
  }

  const { shareEnabled, tasks, progress } = data;
  const percent = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {mode === "veteran" ? (
        <div className={`card flex flex-wrap items-center justify-between gap-4 ${shareEnabled ? "" : "border-amber-dark/50 bg-warn-bg"}`}>
          <div className="flex items-start gap-3">
            {shareEnabled ? (
              <LockOpen aria-hidden className="mt-0.5 size-5 shrink-0 text-ok" />
            ) : (
              <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-amber-dark" />
            )}
            <div>
              <p id="share-label" className="text-base font-bold">
                Share transition progress with family view: {shareEnabled ? "ON" : "OFF"}
              </p>
              <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
                You decide what your family can see. Turning this OFF hides all progress from the Family View immediately.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={shareEnabled}
            aria-labelledby="share-label"
            disabled={busy}
            onClick={() => patch({ shareFamilyProgress: !shareEnabled })}
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-50 ${shareEnabled ? "bg-ok" : "bg-slate-500"}`}
          >
            <span aria-hidden className={`absolute top-1 size-6 rounded-full bg-card shadow-xs transition-all ${shareEnabled ? "left-7" : "left-1"}`} />
          </button>
        </div>
      ) : null}

      {mode === "family" && !shareEnabled ? (
        <div role="status" className="card mx-auto max-w-md space-y-3 py-8 text-center">
          <span aria-hidden className="mx-auto grid size-14 place-items-center rounded-full bg-warn-bg ring-1 ring-amber-dark/40">
            <Lock className="size-7 text-amber-dark" />
          </span>
          <p className="text-lg font-bold tracking-tight">Progress is private</p>
          <p className="text-sm leading-relaxed text-slate-ink">
            {veteranName ?? "The veteran"} has chosen not to share their transition progress right now. You can ask them to turn sharing on if you would like to follow along.
          </p>
        </div>
      ) : null}

      {tasks && progress ? (
        <>
          <div className="card">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-bold tabular-nums">{progress.done} of {progress.total} steps complete</p>
              <p className="text-sm font-semibold text-slate-ink tabular-nums">{percent}%</p>
            </div>
            <div role="progressbar" aria-label="Transition progress" aria-valuenow={progress.done} aria-valuemin={0} aria-valuemax={progress.total} className="mt-2 h-3 rounded-full bg-surface-muted ring-1 ring-line">
              <div className="h-full rounded-full bg-ok transition-all" style={{ width: `${percent}%` }} />
            </div>
          </div>
          {mode === "family" ? (
            <section aria-labelledby="open-heading" className="card space-y-3">
              <h2 id="open-heading" className="text-lg font-bold tracking-tight">Where you can help</h2>
              {tasks.some((t) => !t.done) ? (
                <ul className="space-y-2 text-sm">
                  {tasks
                    .filter((t) => !t.done)
                    .slice(0, 3)
                    .map((t) => (
                      <li key={t.id} className="flex items-start gap-2">
                        <Circle aria-hidden className="mt-0.5 size-4 shrink-0 text-amber-dark" />
                        <span>
                          <strong className="font-semibold">{t.title}</strong>
                          <span className="block text-slate-ink">{t.detail}</span>
                        </span>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-ink">Every step is complete. Nothing is waiting on the family.</p>
              )}
            </section>
          ) : null}
          {data.spousePathways ? (
            <section aria-labelledby="spouse-heading" className="card space-y-4">
              <div>
                <h2 id="spouse-heading" className="text-lg font-bold tracking-tight">Spouse &amp; Dependent Career Support</h2>
                <p className="mt-1 max-w-prose text-sm leading-relaxed text-slate-ink">
                  Remote-friendly and flexible ways for a military spouse or dependent to build a career that moves with the family.
                  {mode === "family" ? " Shared with you by the veteran." : " Shown to your family only while sharing is ON."}
                </p>
              </div>
              <ul className="grid gap-4 md:grid-cols-2">
                {data.spousePathways.map((p) => (
                  <li key={p.id} className="space-y-2 rounded-lg border border-line bg-surface-muted p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold">{p.title}</h3>
                      <span className="badge-ok">{SPOUSE_MODE_LABEL[p.mode]}</span>
                    </div>
                    <p className="text-sm leading-relaxed">{p.summary}</p>
                    <p className="text-sm text-slate-ink"><span className="font-semibold text-ink">Why it fits: </span>{p.whyItFits}</p>
                    <div>
                      <p className="text-sm font-semibold">First steps</p>
                      <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm leading-relaxed marker:text-slate-ink">
                        {p.firstSteps.map((step) => <li key={step}>{step}</li>)}
                      </ol>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-xs leading-relaxed text-slate-ink">{SPOUSE_PATHWAYS_NOTE}</p>
            </section>
          ) : null}
          {CATEGORY_ORDER.map((category) => {
            const items = tasks.filter((t) => t.category === category);
            if (items.length === 0) return null;
            const done = items.filter((t) => t.done).length;
            return (
              <section key={category} aria-labelledby={`cat-${category}`} className="card">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 id={`cat-${category}`} className="text-lg font-bold tracking-tight">{CATEGORY_LABEL[category]}</h2>
                  <span className="badge-muted tabular-nums">{done}/{items.length}</span>
                </div>
                <ul className="mt-4 space-y-3">
                  {items.map((task) => (
                    <li key={task.id}>
                      {mode === "veteran" ? (
                        <label className="flex cursor-pointer items-start gap-3">
                          <input
                            type="checkbox"
                            className="mt-1 size-5 shrink-0 accent-amber-dark"
                            checked={task.done}
                            disabled={busy}
                            onChange={(e) => patch({ taskId: task.id, done: e.target.checked })}
                          />
                          <TaskText task={task} />
                        </label>
                      ) : (
                        <div className="flex items-start gap-3">
                          {task.done ? (
                            <CheckCircle2 aria-label="Done" className="mt-0.5 size-5 shrink-0 text-ok" />
                          ) : (
                            <Circle aria-label="Not done" className="mt-0.5 size-5 shrink-0 text-slate-500" />
                          )}
                          <TaskText task={task} />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      ) : null}
      {error ? <p role="alert" className="text-sm font-medium text-danger-ink">{error}</p> : null}
    </div>
  );
}

function TaskText({ task }: { task: FamilyTask }) {
  return (
    <span>
      <span className={`block font-semibold ${task.done ? "text-slate-ink line-through" : ""}`}>{task.title}</span>
      <span className="block max-w-prose text-sm leading-relaxed text-slate-ink">{task.detail}</span>
    </span>
  );
}
