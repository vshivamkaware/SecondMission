"use client";

import { BadgeCheck, Briefcase, Info, MapPin, Plus } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import type { ManagedRole } from "@/lib/employer";
import { SKILLS, SKILL_GROUPS } from "@/lib/skills";
import { CIVILIAN_FAMILIES, INCLUSION_TAGS, ROLE_TRACK_LABEL, ROLE_TRACKS } from "@/lib/taxonomy";
import { SECTORS } from "@/lib/validate";
import type { CivilianRoleFamilyId, Job, RoleTrack } from "@/types/domain";

const FAMILY_IDS = Object.keys(CIVILIAN_FAMILIES) as CivilianRoleFamilyId[];

/** The company's roles, with open/close controls and a form to post a new role. */
export function RolesManager({ initial, company }: { initial: ManagedRole[]; company: string }) {
  const [roles, setRoles] = useState(initial);
  const [showForm, setShowForm] = useState(initial.length === 0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [sector, setSector] = useState<string>(SECTORS[0]);
  const [familyId, setFamilyId] = useState<CivilianRoleFamilyId>(FAMILY_IDS[0]);
  const [low, setLow] = useState("");
  const [high, setHigh] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [roleTrack, setRoleTrack] = useState<RoleTrack>("FULL_TIME");
  const [tags, setTags] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function toggleSkill(name: string): void {
    setSkills((s) => (s.includes(name) ? s.filter((x) => x !== name) : s.length >= 8 ? s : [...s, name]));
  }

  async function post(e: FormEvent): Promise<void> {
    e.preventDefault();
    setFormError(null);
    if (skills.length < 3) {
      setFormError("Choose at least 3 required skills.");
      return;
    }
    setSaving(true);
    try {
      const { job } = await api<{ job: Job }>("/api/employer/jobs", {
        method: "POST",
        body: { title, location, sector, familyId, requiredSkills: skills, salaryRangeLpa: `${low}-${high}`, roleTrack, inclusionTags: tags },
      });
      setRoles((prev) => [{ job, applicants: 0, newApplicants: 0, invitesSent: 0 }, ...prev]);
      setTitle("");
      setLocation("");
      setLow("");
      setHigh("");
      setSkills([]);
      setRoleTrack("FULL_TIME");
      setTags([]);
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not post the role.");
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(jobId: string, status: "OPEN" | "CLOSED"): Promise<void> {
    setBusyId(jobId);
    setError(null);
    try {
      const { job } = await api<{ job: Job }>("/api/employer/jobs", { method: "PATCH", body: { jobId, status } });
      setRoles((prev) => prev.map((r) => (r.job.id === jobId ? { ...r, job } : r)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the role.");
    } finally {
      setBusyId(null);
    }
  }

  const open = roles.filter((r) => !r.job.closed);
  const closed = roles.filter((r) => r.job.closed);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
          Roles for <strong className="font-semibold text-ink">{company}</strong>. Open roles are shown to veterans and can receive applications and invites. Closing a role hides it at once.
        </p>
        <button type="button" className="btn-primary" aria-expanded={showForm} onClick={() => setShowForm((v) => !v)}>
          <Plus aria-hidden className="size-4" /> {showForm ? "Hide form" : "Post a role"}
        </button>
      </div>

      {showForm ? (
        <form onSubmit={post} className="card space-y-4" aria-label="Post a role">
          <h2 className="text-lg font-bold">Post a new role</h2>
          <p className="flex items-start gap-2 rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn-ink">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            Roles you post are shown to veterans as employer-posted, not yet verified by SecondMission. Never ask veterans for a fee.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="role-title" className="field-label">Role title</label>
              <input id="role-title" className="field" required minLength={3} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Depot Operations Manager" />
            </div>
            <div>
              <label htmlFor="role-location" className="field-label">City</label>
              <input id="role-location" className="field" required minLength={2} maxLength={60} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g., Nagpur" />
            </div>
            <div>
              <label htmlFor="role-sector" className="field-label">Sector</label>
              <select id="role-sector" className="field" value={sector} onChange={(e) => setSector(e.target.value)}>
                {SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="role-family" className="field-label">Closest civilian role family</label>
              <select id="role-family" className="field" value={familyId} onChange={(e) => setFamilyId(e.target.value as CivilianRoleFamilyId)}>
                {FAMILY_IDS.map((id) => <option key={id} value={id}>{CIVILIAN_FAMILIES[id].title}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="role-track" className="field-label">Role track</label>
              <select id="role-track" className="field" value={roleTrack} onChange={(e) => setRoleTrack(e.target.value as RoleTrack)}>
                {ROLE_TRACKS.map((t) => <option key={t} value={t}>{ROLE_TRACK_LABEL[t]}</option>)}
              </select>
              <p className="mt-1 text-xs text-slate-ink">
                {roleTrack === "PRE_EXIT_FELLOWSHIP" ? "A 12-week fellowship for people who are still serving, starting about 180 days before they leave. The pay is a stipend." : "A normal job for someone who has left service."}
              </p>
            </div>
            <fieldset className="sm:col-span-2">
              <legend className="field-label">Inclusion tracks you support <span className="font-normal text-slate-ink">(optional)</span></legend>
              <ul className="mt-1.5 flex flex-wrap gap-2">
                {INCLUSION_TAGS.map((tag) => {
                  const on = tags.includes(tag);
                  return (
                    <li key={tag}>
                      <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm ring-1 ${on ? "bg-ok-bg font-semibold text-ok-ink ring-ok/40" : "bg-card text-ink ring-line"}`}>
                        <input type="checkbox" className="size-4 accent-amber-dark" checked={on} onChange={() => setTags((t) => (on ? t.filter((x) => x !== tag) : [...t, tag]))} />
                        {tag}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
            <div className="sm:col-span-2">
              <span id="salary-label" className="field-label">Salary range (lakh rupees per year)</span>
              <div role="group" aria-labelledby="salary-label" className="flex items-center gap-2">
                <input aria-label="Lowest salary in lakh per year" className="field max-w-32" type="number" min={1} max={200} required value={low} onChange={(e) => setLow(e.target.value)} placeholder="12" />
                <span aria-hidden>to</span>
                <input aria-label="Highest salary in lakh per year" className="field max-w-32" type="number" min={1} max={200} required value={high} onChange={(e) => setHigh(e.target.value)} placeholder="18" />
                <span className="text-sm text-slate-ink">LPA</span>
              </div>
            </div>
          </div>

          <fieldset className="space-y-3">
            <legend className="field-label">Required skills <span className="font-normal text-slate-ink">(choose 3 to 8, {skills.length} chosen)</span></legend>
            {SKILL_GROUPS.map((group) => (
              <div key={group.id}>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-ink">{group.label}</p>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {SKILLS.filter((s) => s.group === group.id).map((s) => {
                    const on = skills.includes(s.name);
                    return (
                      <li key={s.name}>
                        <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm ring-1 ${on ? "bg-ok-bg font-semibold text-ok-ink ring-ok/40" : "bg-card text-ink ring-line"}`}>
                          <input type="checkbox" className="size-4 accent-amber-dark" checked={on} onChange={() => toggleSkill(s.name)} />
                          {s.name}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </fieldset>

          {formError ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{formError}</p> : null}
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Posting…" : "Post role"}</button>
            <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      ) : null}

      {error ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}

      {roles.length === 0 ? (
        <div className="card mx-auto max-w-lg space-y-2 py-10 text-center">
          <span aria-hidden className="mx-auto grid size-12 place-items-center rounded-full bg-surface-muted ring-1 ring-line"><Briefcase className="size-6 text-slate-ink" /></span>
          <p className="text-lg font-bold">No roles yet</p>
          <p className="text-sm text-slate-ink">Post your first role so veterans can apply and you can send invites.</p>
        </div>
      ) : null}

      {[["Open roles", open], ["Closed roles", closed]].map(([heading, list]) =>
        (list as ManagedRole[]).length === 0 ? null : (
          <section key={heading as string} aria-label={heading as string} className="space-y-3">
            <h2 className="text-lg font-bold">{heading as string} <span className="text-sm font-normal text-slate-ink tabular-nums">({(list as ManagedRole[]).length})</span></h2>
            <ul className="space-y-3">
              {(list as ManagedRole[]).map(({ job, applicants, newApplicants, invitesSent }) => (
                <li key={job.id} className={`card flex flex-wrap items-start justify-between gap-4 ${job.closed ? "opacity-80" : ""}`}>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold">{job.title}</h3>
                      <span className={job.closed ? "badge-muted" : "badge-ok"}>{job.closed ? "Closed" : "Open"}</span>
                      {job.postedByEmployer ? <span className="badge-warn">Posted by your team · unverified</span> : <span className="badge-ok"><BadgeCheck aria-hidden className="size-3.5" />Curated and verified</span>}
                    </div>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-ink">
                      <span className="inline-flex items-center gap-1"><MapPin aria-hidden className="size-4" />{job.location}</span>
                      <span>{job.sector}</span>
                      <span className="tabular-nums">₹{job.salaryRangeLpa} LPA</span>
                    </p>
                    {job.roleTrack === "PRE_EXIT_FELLOWSHIP" || job.inclusionTags.length > 0 ? (
                      <ul className="flex flex-wrap gap-1.5" aria-label="Track and inclusion tags">
                        {job.roleTrack === "PRE_EXIT_FELLOWSHIP" ? <li className="badge-warn font-semibold">{ROLE_TRACK_LABEL.PRE_EXIT_FELLOWSHIP}</li> : null}
                        {job.inclusionTags.map((t) => <li key={t} className="badge-muted">{t}</li>)}
                      </ul>
                    ) : null}
                    <ul className="flex flex-wrap gap-1.5" aria-label="Required skills">
                      {job.requiredSkills.map((s) => <li key={s} className="badge-muted">{s}</li>)}
                    </ul>
                    <p className="text-sm tabular-nums">
                      <Link href="/employer/applications" className="font-semibold text-amber-dark hover:underline">{applicants} {applicants === 1 ? "application" : "applications"}</Link>
                      {newApplicants > 0 ? <span className="ml-1 text-slate-ink">({newApplicants} new)</span> : null} · {invitesSent} {invitesSent === 1 ? "invite" : "invites"} sent
                    </p>
                  </div>
                  <button
                    type="button"
                    className={job.closed ? "btn-primary" : "btn-secondary"}
                    disabled={busyId === job.id}
                    onClick={() => setStatus(job.id, job.closed ? "OPEN" : "CLOSED")}
                  >
                    {job.closed ? "Reopen role" : "Close role"}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ),
      )}
    </div>
  );
}
