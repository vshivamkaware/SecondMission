"use client";

import { CheckCircle2, Circle, Loader2, Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { FamilyTask } from "@/types/domain";

interface FamilyResponse {
  shareEnabled: boolean;
  tasks: FamilyTask[] | null;
  progress: { done: number; total: number } | null;
}

const CATEGORY_LABEL: Record<FamilyTask["category"], string> = {
  HOUSING: "Housing & relocation",
  SCHOOLING: "Children’s schooling",
  HEALTHCARE: "Healthcare (ECHS)",
  ADMIN: "Pension & admin (SPARSH, Zila Sainik Board)",
  FINANCE: "Financial planning",
};

const CATEGORY_ORDER = Object.keys(CATEGORY_LABEL) as FamilyTask["category"][];

/** `veteran` can tick items and flip the sharing lock; `family` is read-only and server-gated. */
export function FamilyHub({ mode }: { mode: "veteran" | "family" }) {
  const [data, setData] = useState<FamilyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api<FamilyResponse>(mode, "/api/family")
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
      setData(await api<FamilyResponse>("veteran", "/api/family", { method: "PATCH", body }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed.");
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) {
    return (
      <div role="alert" className="card flex flex-wrap items-center gap-3">
        <p className="text-sm font-medium text-red-900">{error}</p>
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

  return (
    <div className="space-y-6">
      {mode === "veteran" ? (
        <div className="card flex flex-wrap items-center justify-between gap-4">
          <div>
            <p id="share-label" className="text-base font-bold">
              Share transition progress with family view: {shareEnabled ? "ON" : "OFF"}
            </p>
            <p className="text-sm text-slate-ink">You decide what your family can see. Turning this OFF hides all progress from the Family View immediately.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={shareEnabled}
            aria-labelledby="share-label"
            disabled={busy}
            onClick={() => patch({ shareFamilyProgress: !shareEnabled })}
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-50 ${shareEnabled ? "bg-amber-dark" : "bg-slate-500"}`}
          >
            <span aria-hidden className={`absolute top-1 size-6 rounded-full bg-white transition-all ${shareEnabled ? "left-7" : "left-1"}`} />
          </button>
        </div>
      ) : null}

      {mode === "family" && !shareEnabled ? (
        <div role="status" className="card flex items-start gap-3">
          <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-amber-dark" />
          <div>
            <p className="font-bold">Progress is private</p>
            <p className="text-sm text-slate-ink">The veteran has chosen not to share their transition progress right now. Ask them to turn sharing on if you would like to follow along.</p>
          </div>
        </div>
      ) : null}

      {tasks && progress ? (
        <>
          <div>
            <p className="text-sm font-semibold">{progress.done} of {progress.total} steps complete</p>
            <div role="progressbar" aria-label="Transition progress" aria-valuenow={progress.done} aria-valuemin={0} aria-valuemax={progress.total} className="mt-1 h-3 rounded-full bg-slate-200">
              <div className="h-3 rounded-full bg-amber-dark" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
            </div>
          </div>
          {CATEGORY_ORDER.map((category) => {
            const items = tasks.filter((t) => t.category === category);
            if (items.length === 0) return null;
            return (
              <section key={category} aria-labelledby={`cat-${category}`} className="card">
                <h2 id={`cat-${category}`} className="text-lg font-bold">{CATEGORY_LABEL[category]}</h2>
                <ul className="mt-3 space-y-3">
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
                            <CheckCircle2 aria-label="Done" className="mt-0.5 size-5 shrink-0 text-emerald-700" />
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
      {error ? <p role="alert" className="text-sm font-medium text-red-900">{error}</p> : null}
    </div>
  );
}

function TaskText({ task }: { task: FamilyTask }) {
  return (
    <span>
      <span className={`block font-semibold ${task.done ? "text-slate-ink line-through" : ""}`}>{task.title}</span>
      <span className="block text-sm text-slate-ink">{task.detail}</span>
    </span>
  );
}
