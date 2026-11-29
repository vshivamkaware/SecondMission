"use client";

import { Check, CheckCircle2, ClipboardCopy, FileText, Plus, Printer, Save, Send, Undo2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { redactSensitiveContent, scanForSensitiveContent } from "@/lib/opsec";
import { ATS_HEADINGS, atsChecks, toPlainTextResume } from "@/lib/resume-text";
import { BRANCH_LABELS } from "@/lib/taxonomy";
import type { VeteranProfile } from "@/types/domain";
import { AtsReadiness } from "./AtsReadiness";
import { OpsecBanner } from "./OpsecBanner";

export const CONSENT_TEXT =
  "I confirm this profile contains no classified, unit, or deployment details and approve it for publishing.";

export type ResumeDraft = Pick<
  VeteranProfile,
  | "displayName"
  | "branch"
  | "cadre"
  | "roleFamily"
  | "yearsOfService"
  | "taskIds"
  | "civilianTitle"
  | "summary"
  | "competencies"
  | "bullets"
>;

export function toDraft(p: VeteranProfile): ResumeDraft {
  return {
    displayName: p.displayName,
    branch: p.branch,
    cadre: p.cadre,
    roleFamily: p.roleFamily,
    yearsOfService: p.yearsOfService,
    taskIds: p.taskIds,
    civilianTitle: p.civilianTitle,
    summary: p.summary,
    competencies: p.competencies,
    bullets: p.bullets,
  };
}

interface Props {
  draft: ResumeDraft;
  onDraftChange: (draft: ResumeDraft) => void;
  saved: VeteranProfile;
  onSaved: (profile: VeteranProfile) => void;
}

export function ResumeStudio({ draft, onDraftChange, saved, onSaved }: Props) {
  const [consent, setConsent] = useState(false);
  const [newCompetency, setNewCompetency] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [exportMessage, setExportMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const allText = useMemo(
    () => [draft.displayName, draft.civilianTitle, draft.summary, ...draft.competencies, ...draft.bullets].join("\n"),
    [draft],
  );
  const scan = useMemo(() => scanForSensitiveContent(allText), [allText]);
  const ats = useMemo(() => atsChecks(draft), [draft]);
  const dirty = JSON.stringify(toDraft(saved)) !== JSON.stringify(draft);
  const complete = draft.civilianTitle.trim() !== "" && draft.summary.trim() !== "" && draft.bullets.some((b) => b.trim() !== "");
  const published = saved.status === "PUBLISHED" && !dirty;

  const set = <K extends keyof ResumeDraft>(key: K, value: ResumeDraft[K]): void => {
    setConsent(false);
    onDraftChange({ ...draft, [key]: value });
  };

  function redactAll(): void {
    setConsent(false);
    onDraftChange({
      ...draft,
      displayName: redactSensitiveContent(draft.displayName),
      civilianTitle: redactSensitiveContent(draft.civilianTitle),
      summary: redactSensitiveContent(draft.summary),
      competencies: draft.competencies.map(redactSensitiveContent),
      bullets: draft.bullets.map(redactSensitiveContent),
    });
  }

  function cleaned(): ResumeDraft {
    return {
      ...draft,
      competencies: draft.competencies.map((c) => c.trim()).filter(Boolean),
      bullets: draft.bullets.map((b) => b.trim()).filter(Boolean),
    };
  }

  async function copyAtsResume(): Promise<void> {
    const text = toPlainTextResume(cleaned());
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard API can be unavailable (insecure origin, denied permission): fall back to a hidden textarea.
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const done = document.execCommand("copy");
      document.body.removeChild(area);
      if (!done) {
        setExportMessage({ kind: "error", text: "Could not copy automatically. Select the resume preview and copy it manually." });
        return;
      }
    }
    setCopied(true);
    setExportMessage({ kind: "ok", text: "Copied: the plain-text ATS resume is on your clipboard." });
  }

  async function run(action: () => Promise<string>): Promise<void> {
    setBusy(true);
    setMessage(null);
    try {
      setMessage({ kind: "ok", text: await action() });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  const saveDraft = () =>
    run(async () => {
      const { profile } = await api<{ profile: VeteranProfile }>("veteran", "/api/profile", { method: "POST", body: cleaned() });
      onSaved(profile);
      onDraftChange(toDraft(profile));
      return "Draft saved. It stays private until you approve it for publishing.";
    });

  const publish = () =>
    run(async () => {
      const first = await api<{ profile: VeteranProfile }>("veteran", "/api/profile", { method: "POST", body: cleaned() });
      const { profile } = await api<{ profile: VeteranProfile }>("veteran", "/api/profile", {
        method: "PUT",
        body: { status: "PUBLISHED", consent: true },
      });
      onSaved(profile);
      onDraftChange(toDraft(first.profile));
      setConsent(false);
      return "Profile published. Verified employers can now find it.";
    });

  const unpublish = () =>
    run(async () => {
      const { profile } = await api<{ profile: VeteranProfile }>("veteran", "/api/profile", {
        method: "PUT",
        body: { status: "DRAFT" },
      });
      onSaved(profile);
      return "Profile returned to DRAFT and hidden from employers.";
    });

  return (
    <section id="resume-studio" aria-labelledby="studio-heading" className="scroll-mt-36 space-y-4">
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="kicker">Step 3 · Consent review and ATS resume</p>
          <h2 id="studio-heading" className="mt-1 flex items-center gap-2 text-xl font-bold tracking-tight">
            <FileText aria-hidden className="size-5 text-navy" />
            Plain-Language Resume Studio
          </h2>
        </div>
        <span className={published ? "badge-ok" : "badge-muted"}>
          {published ? "PUBLISHED (Visible to Verified Employers)" : dirty ? "DRAFT (Private, unsaved changes)" : "DRAFT (Private)"}
        </span>
      </div>

      <div className="print-layout grid gap-6 lg:grid-cols-2">
        <div className="card no-print space-y-4">
          <h3 className="text-base font-bold">Edit your profile</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="displayName" className="field-label">Display name</label>
              <input id="displayName" className="field" maxLength={60} value={draft.displayName} onChange={(e) => set("displayName", e.target.value)} />
            </div>
            <div>
              <label htmlFor="civilianTitle" className="field-label">Civilian title</label>
              <input id="civilianTitle" className="field" maxLength={120} value={draft.civilianTitle} onChange={(e) => set("civilianTitle", e.target.value)} />
            </div>
          </div>
          <div>
            <label htmlFor="summary" className="field-label">Professional summary</label>
            <textarea id="summary" rows={3} maxLength={2000} className="field" value={draft.summary} onChange={(e) => set("summary", e.target.value)} />
          </div>

          <fieldset>
            <legend className="field-label">Civilian competencies</legend>
            <ul className="mb-2 flex flex-wrap gap-2">
              {draft.competencies.map((c, i) => (
                <li key={`${c}-${i}`} className="chip">
                  {c}
                  <button type="button" aria-label={`Remove ${c}`} className="rounded-full p-0.5 hover:bg-white/20" onClick={() => set("competencies", draft.competencies.filter((_, j) => j !== i))}>
                    <X aria-hidden className="size-3" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <label htmlFor="newCompetency" className="sr-only">Add a competency</label>
              <input
                id="newCompetency"
                className="field"
                placeholder="Add a competency"
                value={newCompetency}
                onChange={(e) => setNewCompetency(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newCompetency.trim()) {
                    e.preventDefault();
                    set("competencies", [...draft.competencies, newCompetency.trim()]);
                    setNewCompetency("");
                  }
                }}
              />
              <button
                type="button"
                className="btn-secondary"
                disabled={!newCompetency.trim()}
                onClick={() => {
                  set("competencies", [...draft.competencies, newCompetency.trim()]);
                  setNewCompetency("");
                }}
              >
                <Plus aria-hidden className="size-4" /> Add
              </button>
            </div>
          </fieldset>

          <fieldset>
            <legend className="field-label">Resume bullets</legend>
            <ul className="space-y-2">
              {draft.bullets.map((b, i) => (
                <li key={i} className="flex gap-2">
                  <label htmlFor={`bullet-${i}`} className="sr-only">Bullet {i + 1}</label>
                  <textarea
                    id={`bullet-${i}`}
                    rows={2}
                    maxLength={400}
                    className="field"
                    value={b}
                    onChange={(e) => set("bullets", draft.bullets.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  <button type="button" aria-label={`Remove bullet ${i + 1}`} className="btn-secondary self-start px-3" onClick={() => set("bullets", draft.bullets.filter((_, j) => j !== i))}>
                    <X aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn-secondary mt-2" onClick={() => set("bullets", [...draft.bullets, ""])}>
              <Plus aria-hidden className="size-4" /> Add bullet
            </button>
          </fieldset>

          <OpsecBanner scan={scan} onRedact={redactAll} />
          <AtsReadiness checks={ats} />

          <div className="card-inset space-y-3">
            <p className="text-sm font-bold">Consent and publishing</p>
            <label className="flex cursor-pointer items-start gap-3 text-sm font-medium">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-amber-dark"
                checked={consent}
                disabled={!scan.safe || !complete}
                onChange={(e) => setConsent(e.target.checked)}
              />
              {CONSENT_TEXT}
            </label>
            {!complete ? <p className="text-sm text-slate-ink">Add a title, summary and at least one bullet to enable publishing.</p> : null}
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn-secondary" onClick={saveDraft} disabled={busy || !scan.safe || !complete || !dirty}>
                <Save aria-hidden className="size-4" /> Save draft
              </button>
              <button type="button" className="btn-primary" onClick={publish} disabled={busy || !consent || !scan.safe || !complete}>
                <Send aria-hidden className="size-4" /> Publish profile
              </button>
              {published ? (
                <button type="button" className="btn-ghost" onClick={unpublish} disabled={busy}>
                  <Undo2 aria-hidden className="size-4" /> Unpublish
                </button>
              ) : null}
            </div>
            <div aria-live="polite">
              {message ? (
                <p role={message.kind === "error" ? "alert" : "status"} className={`flex items-center gap-2 text-sm font-medium ${message.kind === "error" ? "text-danger-ink" : "text-ok-ink"}`}>
                  {message.kind === "ok" ? <CheckCircle2 aria-hidden className="size-4" /> : null}
                  {message.text}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        <div className="space-y-3 lg:sticky lg:top-40 lg:self-start">
          {/* Document tools are separate from publishing: exporting never changes who can see the profile. */}
          <div role="group" aria-label="Resume export tools" className="no-print card-inset flex flex-wrap items-center gap-2 p-3">
            <p className="mr-auto text-sm font-bold">Your resume</p>
            <button type="button" className="btn-secondary" onClick={() => window.print()}>
              <Printer aria-hidden className="size-4" /> Print / Export PDF
            </button>
            <button type="button" className="btn-secondary" onClick={copyAtsResume} disabled={!scan.safe || !complete}>
              {copied ? <Check aria-hidden className="size-4" /> : <ClipboardCopy aria-hidden className="size-4" />}
              {copied ? "Copied" : "Copy Plain-Text ATS Resume"}
            </button>
            <div aria-live="polite" className="w-full">
              {exportMessage ? (
                <p
                  role={exportMessage.kind === "error" ? "alert" : "status"}
                  className={`flex items-center gap-2 text-sm font-medium ${exportMessage.kind === "error" ? "text-danger-ink" : "text-ok-ink"}`}
                >
                  {exportMessage.kind === "ok" ? <CheckCircle2 aria-hidden className="size-4" /> : null}
                  {exportMessage.text}
                </p>
              ) : null}
            </div>
          </div>

          <article aria-label="Resume preview" className="print-resume rounded-xl border-2 border-navy/15 bg-white p-6 shadow-sm sm:p-8">
            <header className="border-b-2 border-navy pb-4">
              <h3 className="text-3xl font-bold tracking-tight">{draft.displayName || "Your name"}</h3>
              <p className="mt-1 text-lg font-semibold text-slate-ink">{draft.civilianTitle || "Civilian title"}</p>
              <p className="mt-1 text-sm text-slate-ink">
                Veteran, {BRANCH_LABELS[draft.branch]} | {draft.yearsOfService} years of service
              </p>
            </header>
            <section className="mt-5">
              <h4 className="border-b border-navy/20 pb-1 text-xs font-bold uppercase tracking-[0.14em]">{ATS_HEADINGS.summary}</h4>
              <p className="mt-2 text-sm leading-relaxed">{draft.summary || "Your professional summary appears here."}</p>
            </section>
            <section className="mt-5">
              <h4 className="border-b border-navy/20 pb-1 text-xs font-bold uppercase tracking-[0.14em]">{ATS_HEADINGS.skills}</h4>
              <p className="mt-2 text-sm leading-relaxed">{draft.competencies.join(", ") || "Add your skills in the editor."}</p>
            </section>
            <section className="mt-5">
              <h4 className="border-b border-navy/20 pb-1 text-xs font-bold uppercase tracking-[0.14em]">{ATS_HEADINGS.experience}</h4>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed marker:text-navy">
                {draft.bullets.filter((b) => b.trim()).map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </section>
          </article>
        </div>
      </div>
    </section>
  );
}
