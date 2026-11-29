"use client";

import { Languages, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "@/lib/client";
import { redactSensitiveContent, scanForSensitiveContent } from "@/lib/opsec";
import { BRANCH_LABELS, CADRE_LABELS, ROLE_FAMILIES, TASKS } from "@/lib/taxonomy";
import type { OpsecScanResult, TranslationResult, TranslatorInput } from "@/types/domain";
import { OpsecBanner } from "./OpsecBanner";

export type TranslateResponse = TranslationResult & {
  enhancedBy: "openai" | "gemini" | null;
  opsec: OpsecScanResult & { redactedAccomplishments: string };
};

interface Props {
  initial: Omit<TranslatorInput, "accomplishments">;
  onApply: (input: TranslatorInput, result: TranslateResponse) => void;
}

export function SkillTranslator({ initial, onApply }: Props) {
  const [form, setForm] = useState<TranslatorInput>({ ...initial, accomplishments: "" });
  const [result, setResult] = useState<TranslateResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const scan = useMemo(() => scanForSensitiveContent(form.accomplishments), [form.accomplishments]);

  const update = <K extends keyof TranslatorInput>(key: K, value: TranslatorInput[K]): void =>
    setForm((f) => ({ ...f, [key]: value }));

  const toggleTask = (id: string): void =>
    update("taskIds", form.taskIds.includes(id) ? form.taskIds.filter((t) => t !== id) : [...form.taskIds, id]);

  async function translate(): Promise<void> {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await api<TranslateResponse>("/api/translate", { method: "POST", body: form });
      const next = response.opsec.safe
        ? form
        : { ...form, accomplishments: response.opsec.redactedAccomplishments };
      if (!response.opsec.safe) {
        setForm(next);
        setNotice("Sensitive terms were removed before translating. Review your accomplishments text.");
      }
      setResult(response);
      onApply(next, response);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Translation failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="skill-translator" aria-labelledby="translator-heading" className="card no-print scroll-mt-36 space-y-6">
      <div>
        <p className="kicker">Step 1 · OPSEC-guarded input</p>
        <h2 id="translator-heading" className="mt-1 flex items-center gap-2 text-xl font-bold tracking-tight">
          <Languages aria-hidden className="size-5 text-ink" />
          Guided Skill Translator
        </h2>
        <p className="mt-1 text-sm text-slate-ink">
          Choose non-sensitive role details only. Never enter unit names, locations, service numbers or mission details.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="branch" className="field-label">Service branch</label>
          <select id="branch" className="field" value={form.branch} onChange={(e) => update("branch", e.target.value as TranslatorInput["branch"])}>
            {Object.entries(BRANCH_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="cadre" className="field-label">Cadre level</label>
          <select id="cadre" className="field" value={form.cadre} onChange={(e) => update("cadre", e.target.value as TranslatorInput["cadre"])}>
            {Object.entries(CADRE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="roleFamily" className="field-label">Non-sensitive role family</label>
          <select id="roleFamily" className="field" value={form.roleFamily} onChange={(e) => update("roleFamily", e.target.value as TranslatorInput["roleFamily"])}>
            {Object.entries(ROLE_FAMILIES).map(([value, def]) => (
              <option key={value} value={value}>{def.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="years" className="field-label">Years of service</label>
          <input
            id="years"
            type="number"
            min={0}
            max={45}
            className="field"
            value={form.yearsOfService}
            onChange={(e) => update("yearsOfService", Math.min(45, Math.max(0, Math.trunc(Number(e.target.value) || 0))))}
          />
        </div>
      </div>

      <fieldset>
        <legend className="field-label">Leadership and technical tasks you performed</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {TASKS.map((task) => (
            <label key={task.id} className="flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border border-line bg-card px-3 py-2 text-sm transition-colors hover:bg-surface-muted has-[:checked]:border-ink has-[:checked]:bg-surface-muted has-[:checked]:font-medium">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-amber-dark"
                checked={form.taskIds.includes(task.id)}
                onChange={() => toggleTask(task.id)}
              />
              {task.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="card-inset space-y-2">
        <label htmlFor="accomplishments" className="field-label">Optional accomplishments (plain text)</label>
        <textarea
          id="accomplishments"
          rows={4}
          maxLength={2000}
          className="field"
          placeholder="e.g. Cut vehicle turnaround time by 20 percent by redesigning the maintenance schedule."
          value={form.accomplishments}
          onChange={(e) => update("accomplishments", e.target.value)}
          aria-describedby="accomplishments-shield"
        />
        <div id="accomplishments-shield">
          <OpsecBanner scan={scan} onRedact={() => update("accomplishments", redactSensitiveContent(form.accomplishments))} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" onClick={translate} disabled={busy || form.taskIds.length === 0}>
          {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
          Translate to civilian profile
        </button>
        <p className="text-sm text-slate-ink">
          {form.taskIds.length === 0
            ? "Select at least one task to translate."
            : "Translating replaces the title, summary, competencies and bullets in your draft below."}
        </p>
      </div>

      <div aria-live="polite">
        {error ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}
        {notice ? <p className="rounded-lg border border-amber-dark/40 bg-warn-bg px-3 py-2 text-sm font-medium text-warn-ink">{notice}</p> : null}
      </div>

      {result ? <TranslationOutput result={result} /> : null}
    </section>
  );
}

function TranslationOutput({ result }: { result: TranslateResponse }) {
  return (
    <div className="space-y-6 border-t border-line pt-6">
      <div>
        <p className="kicker">Step 2 · Civilian competencies and bullets</p>
        <h3 className="mt-1 text-lg font-bold tracking-tight">Top civilian role families</h3>
        <ul className="mt-3 space-y-4">
          {result.roleMatches.map((m, i) => (
            <li key={m.familyId}>
              <div className="flex items-baseline justify-between gap-3 text-sm font-semibold">
                <span className="flex flex-wrap items-center gap-2">
                  {m.title}
                  <span className="badge-muted font-semibold" title={`NCO-2015: ${m.ncoTitle}. Indicative; confirm the exact occupation on the NCO portal.`}>NCO {m.ncoCode}</span>
                </span>
                <span className="tabular-nums">{m.fitPercent}% fit</span>
              </div>
              <div role="progressbar" aria-label={`${m.title} fit`} aria-valuenow={m.fitPercent} aria-valuemin={0} aria-valuemax={100} className="mt-1.5 h-2.5 rounded-full bg-surface-muted ring-1 ring-line">
                <div className={`h-full rounded-full ${i === 0 ? "bg-ok" : "bg-bar/70"}`} style={{ width: `${m.fitPercent}%` }} />
              </div>
              <p className="mt-1.5 max-w-prose text-sm text-slate-ink">{m.rationale}</p>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="text-base font-bold tracking-tight">Recognised civilian competencies</h3>
        <p className="flex flex-wrap items-center gap-2 text-sm text-slate-ink">
          <span className="badge-ok font-semibold">NSQF</span>
          Indicative alignment: {result.nsqfEquivalent}
        </p>
        {result.roleMatches[0] ? (
          <p className="mt-1 text-xs text-slate-ink">
            Occupation code (NCO-2015) for your top match: <strong className="font-semibold text-ink">{result.roleMatches[0].ncoCode}</strong>, {result.roleMatches[0].ncoTitle}. Indicative only.
          </p>
        ) : null}
        <ul className="mt-2 flex flex-wrap gap-2">
          {result.competencies.map((c) => (
            <li key={c} className="chip">{c}</li>
          ))}
        </ul>
      </div>

      {result.detectedSkills.length > 0 ? (
        <div>
          <h3 className="text-base font-bold tracking-tight">Skills recognised in your own words</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {result.detectedSkills.map((s) => (
              <li key={s} className="badge-ok">{s}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div>
        <h3 className="text-base font-bold tracking-tight">Plain-language resume bullets</h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed marker:text-ink">
          {result.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-ink">
          {result.enhancedBy
            ? `Phrasing polished by ${result.enhancedBy === "openai" ? "OpenAI" : "Gemini"} after OPSEC redaction.`
            : "Generated by the built-in deterministic engine (no API key needed)."}{" "}
          Results are now in your Resume Studio below.
        </p>
      </div>
    </div>
  );
}
