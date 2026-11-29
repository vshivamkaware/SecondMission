"use client";

import { Clock, GraduationCap, Info, Plus } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import type { ManagedPathway } from "@/lib/provider";
import { SKILLS, SKILL_GROUPS } from "@/lib/skills";
import { CADRE_LABELS } from "@/lib/taxonomy";
import type { CadreLevel, ReskillingCourse } from "@/types/domain";

const CADRES = Object.keys(CADRE_LABELS) as CadreLevel[];

/** The provider's pathways, with open/close controls and a form to post a new one. */
export function PathwaysManager({ initial, organisation }: { initial: ManagedPathway[]; organisation: string }) {
  const [items, setItems] = useState(initial);
  const [showForm, setShowForm] = useState(initial.length === 0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [weeks, setWeeks] = useState("");
  const [note, setNote] = useState("");
  const [cadres, setCadres] = useState<CadreLevel[]>(["JCO", "OR", "AGNIVEER"]);
  const [skills, setSkills] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const toggle = <T,>(list: T[], v: T, max = 99): T[] => (list.includes(v) ? list.filter((x) => x !== v) : list.length >= max ? list : [...list, v]);

  async function post(e: FormEvent): Promise<void> {
    e.preventDefault();
    setFormError(null);
    if (skills.length < 1) return setFormError("Choose at least one skill the pathway teaches.");
    if (cadres.length < 1) return setFormError("Choose at least one cadre the pathway is open to.");
    setSaving(true);
    try {
      const { course } = await api<{ course: ReskillingCourse }>("/api/provider/courses", {
        method: "POST",
        body: { title, durationWeeks: Number(weeks), teachesSkills: skills, eligibilityNote: note, cadres },
      });
      setItems((prev) => [{ course, learners: 0, completed: 0, confirmed: 0 }, ...prev]);
      setTitle("");
      setWeeks("");
      setNote("");
      setSkills([]);
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not post the pathway.");
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(courseId: string, status: "OPEN" | "CLOSED"): Promise<void> {
    setBusy(courseId);
    setError(null);
    try {
      const { course } = await api<{ course: ReskillingCourse }>("/api/provider/courses", { method: "PATCH", body: { courseId, status } });
      setItems((prev) => prev.map((p) => (p.course.id === courseId ? { ...p, course } : p)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the pathway.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
          Pathways for <strong className="font-semibold text-ink">{organisation}</strong>. Open pathways are shown to veterans, who can start them and later report a completion for you to confirm.
        </p>
        <button type="button" className="btn-primary" aria-expanded={showForm} onClick={() => setShowForm((v) => !v)}>
          <Plus aria-hidden className="size-4" /> {showForm ? "Hide form" : "Post a pathway"}
        </button>
      </div>

      {showForm ? (
        <form onSubmit={post} className="card space-y-4" aria-label="Post a pathway">
          <h2 className="text-lg font-bold">Post a new pathway</h2>
          <p className="flex items-start gap-2 rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn-ink">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            Veterans see your pathway as provider-posted and not yet verified by SecondMission. Never ask for a fee, a link or a phone number in this text.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="pw-title" className="field-label">Pathway title</label>
              <input id="pw-title" className="field" required minLength={4} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Warehouse Management Fundamentals" />
            </div>
            <div>
              <label htmlFor="pw-weeks" className="field-label">Duration (weeks)</label>
              <input id="pw-weeks" type="number" min={1} max={104} required className="field max-w-40" value={weeks} onChange={(e) => setWeeks(e.target.value)} />
            </div>
            <fieldset>
              <legend className="field-label">Open to</legend>
              <ul className="flex flex-wrap gap-2">
                {CADRES.map((c) => (
                  <li key={c}>
                    <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm ring-1 ${cadres.includes(c) ? "bg-ok-bg font-semibold text-ok-ink ring-ok/40" : "bg-card ring-line"}`}>
                      <input type="checkbox" className="size-4 accent-amber-dark" checked={cadres.includes(c)} onChange={() => setCadres((l) => toggle(l, c))} />
                      {CADRE_LABELS[c].split(" (")[0]}
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            <div className="sm:col-span-2">
              <label htmlFor="pw-note" className="field-label">Who it suits and any conditions</label>
              <textarea id="pw-note" rows={3} required minLength={10} maxLength={300} className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g., Suits stores and logistics trades. Weekend batches available." />
            </div>
          </div>
          <fieldset className="space-y-3">
            <legend className="field-label">Skills it teaches <span className="font-normal text-slate-ink">(1 to 6, {skills.length} chosen)</span></legend>
            {SKILL_GROUPS.map((group) => (
              <div key={group.id}>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-ink">{group.label}</p>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {SKILLS.filter((s) => s.group === group.id).map((s) => (
                    <li key={s.name}>
                      <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm ring-1 ${skills.includes(s.name) ? "bg-ok-bg font-semibold text-ok-ink ring-ok/40" : "bg-card ring-line"}`}>
                        <input type="checkbox" className="size-4 accent-amber-dark" checked={skills.includes(s.name)} onChange={() => setSkills((l) => toggle(l, s.name, 6))} />
                        {s.name}
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </fieldset>
          {formError ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{formError}</p> : null}
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Posting…" : "Post pathway"}</button>
            <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      ) : null}

      {error ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}

      {items.length === 0 ? (
        <div className="card mx-auto max-w-lg space-y-2 py-10 text-center">
          <span aria-hidden className="mx-auto grid size-12 place-items-center rounded-full bg-surface-muted ring-1 ring-line"><GraduationCap className="size-6 text-slate-ink" /></span>
          <p className="text-lg font-bold">No pathways yet</p>
          <p className="text-sm text-slate-ink">Post your first pathway so veterans can find and start it.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map(({ course, learners, completed, confirmed }) => (
            <li key={course.id} className={`card flex flex-wrap items-start justify-between gap-4 ${course.closed ? "opacity-80" : ""}`}>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold">{course.title}</h3>
                  <span className={course.closed ? "badge-muted" : "badge-ok"}>{course.closed ? "Closed" : "Open"}</span>
                  {course.postedByProvider ? <span className="badge-warn">Posted by your team · unverified</span> : <span className="badge-ok">Curated and verified</span>}
                </div>
                <p className="flex flex-wrap items-center gap-x-3 text-sm text-slate-ink">
                  <span className="inline-flex items-center gap-1"><Clock aria-hidden className="size-4" />{course.durationWeeks} weeks</span>
                  <span>Open to {course.cadres.map((c) => CADRE_LABELS[c].split(" (")[0]).join(", ")}</span>
                </p>
                <ul className="flex flex-wrap gap-1.5" aria-label="Skills taught">
                  {course.teachesSkills.map((s) => <li key={s} className="badge-muted">{s}</li>)}
                </ul>
                <p className="text-sm tabular-nums">
                  <Link href="/provider/learners" className="font-semibold text-amber-dark hover:underline">{learners} {learners === 1 ? "learner" : "learners"}</Link>
                  {" · "}{completed} reported complete · {confirmed} confirmed
                </p>
              </div>
              <button type="button" className={course.closed ? "btn-primary" : "btn-secondary"} disabled={busy === course.id} onClick={() => setStatus(course.id, course.closed ? "OPEN" : "CLOSED")}>
                {course.closed ? "Reopen pathway" : "Close pathway"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
