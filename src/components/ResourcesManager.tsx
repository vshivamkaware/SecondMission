"use client";

import { HeartHandshake, Info, MapPin, Plus } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import type { ManagedResource } from "@/lib/support";
import { SUPPORT_CATEGORIES, SUPPORT_CATEGORY_LABEL, type SupportCategory, type SupportResource } from "@/lib/support-types";

/** The organisation's resources, with open/close controls and a form to post a new one. */
export function ResourcesManager({ initial, organisation }: { initial: ManagedResource[]; organisation: string }) {
  const [items, setItems] = useState(initial);
  const [showForm, setShowForm] = useState(initial.length === 0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<SupportCategory>("COUNSELLING");
  const [city, setCity] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function post(e: FormEvent): Promise<void> {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const { resource } = await api<{ resource: SupportResource }>("/api/organization/resources", { method: "POST", body: { title, category, city, description } });
      setItems((prev) => [{ resource, requests: 0, newRequests: 0 }, ...prev]);
      setTitle("");
      setCity("");
      setDescription("");
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not post the resource.");
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(resourceId: string, status: "OPEN" | "CLOSED"): Promise<void> {
    setBusy(resourceId);
    setError(null);
    try {
      const { resource } = await api<{ resource: SupportResource }>("/api/organization/resources", { method: "PATCH", body: { resourceId, status } });
      setItems((prev) => prev.map((m) => (m.resource.id === resourceId ? { ...m, resource } : m)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
          Help offered by <strong className="font-semibold text-ink">{organisation}</strong>. Open resources are shown to veterans and families in the Support network.
        </p>
        <button type="button" className="btn-primary" aria-expanded={showForm} onClick={() => setShowForm((v) => !v)}>
          <Plus aria-hidden className="size-4" /> {showForm ? "Hide form" : "Post a resource"}
        </button>
      </div>

      {showForm ? (
        <form onSubmit={post} className="card space-y-4" aria-label="Post a resource">
          <h2 className="text-lg font-bold">Post a new resource</h2>
          <p className="flex items-start gap-2 rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn-ink">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            Do not include phone numbers, emails, links or fees: they are refused. Veterans will contact you through SecondMission.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="res-title" className="field-label">Title</label>
              <input id="res-title" className="field" required minLength={4} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Pension and records help desk" />
            </div>
            <div>
              <label htmlFor="res-category" className="field-label">Category</label>
              <select id="res-category" className="field" value={category} onChange={(e) => setCategory(e.target.value as SupportCategory)}>
                {SUPPORT_CATEGORIES.map((c) => <option key={c} value={c}>{SUPPORT_CATEGORY_LABEL[c]}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="res-city" className="field-label">City or area</label>
              <input id="res-city" className="field" required minLength={2} maxLength={60} value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g., Pune, or Online" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="res-desc" className="field-label">What you offer and who it is for</label>
              <textarea id="res-desc" rows={4} required minLength={20} maxLength={400} className="field" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </div>
          {formError ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{formError}</p> : null}
          <div className="flex gap-3">
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Posting…" : "Post resource"}</button>
            <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      ) : null}

      {error ? <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}
      {items.length === 0 ? (
        <div className="card mx-auto max-w-lg space-y-2 py-10 text-center">
          <span aria-hidden className="mx-auto grid size-12 place-items-center rounded-full bg-surface-muted ring-1 ring-line"><HeartHandshake className="size-6 text-slate-ink" /></span>
          <p className="text-lg font-bold">No resources yet</p>
          <p className="text-sm text-slate-ink">Post the help you offer so veterans and families can find it.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map(({ resource, requests, newRequests }) => (
            <li key={resource.id} className={`card flex flex-wrap items-start justify-between gap-4 ${resource.closed ? "opacity-80" : ""}`}>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold">{resource.title}</h3>
                  <span className={resource.closed ? "badge-muted" : "badge-ok"}>{resource.closed ? "Closed" : "Open"}</span>
                  <span className="badge-muted">{SUPPORT_CATEGORY_LABEL[resource.category]}</span>
                </div>
                <p className="flex items-center gap-1 text-sm text-slate-ink"><MapPin aria-hidden className="size-4" />{resource.city}</p>
                <p className="max-w-prose text-sm leading-relaxed">{resource.description}</p>
                <p className="text-sm tabular-nums">
                  <Link href="/organization/requests" className="font-semibold text-amber-dark hover:underline">{requests} {requests === 1 ? "request" : "requests"}</Link>
                  {newRequests > 0 ? <span className="ml-1 text-slate-ink">({newRequests} new)</span> : null}
                </p>
              </div>
              <button type="button" className={resource.closed ? "btn-primary" : "btn-secondary"} disabled={busy === resource.id} onClick={() => setStatus(resource.id, resource.closed ? "OPEN" : "CLOSED")}>
                {resource.closed ? "Reopen" : "Close"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
