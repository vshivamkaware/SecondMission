"use client";

import { HeartHandshake, MapPin } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { redactSensitiveContent, scanForSensitiveContent } from "@/lib/opsec";
import { SUPPORT_CATEGORIES, SUPPORT_CATEGORY_LABEL, type SupportCategory, type SupportRequestSummary, type SupportResource } from "@/lib/support-types";
import { OpsecBanner } from "./OpsecBanner";

interface Props {
  resources: SupportResource[];
  requests: SupportRequestSummary[];
  /** Veterans can ask for help; families can only read. */
  canRequest: boolean;
}

/** Help for veterans and families: counselling, legal aid, welfare, housing, health, career coaching and education. */
export function SupportNetwork({ resources, requests: initialRequests, canRequest }: Props) {
  const [requests, setRequests] = useState(initialRequests);
  const [category, setCategory] = useState<"" | SupportCategory>("");
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<SupportResource | null>(null);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return resources.filter((r) => (!category || r.category === category) && (!needle || [r.title, r.organisation, r.city, r.description].some((t) => t.toLowerCase().includes(needle))));
  }, [resources, category, query]);

  return (
    <div className="space-y-5">
      <section aria-label="Filter support" className="card space-y-3 p-4 sm:p-4">
        <div className="max-w-sm">
          <label htmlFor="support-search" className="field-label">Search</label>
          <input id="support-search" type="search" className="field" placeholder="Topic, organisation or city" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div role="group" aria-label="Support category" className="flex flex-wrap gap-1.5">
          {([["", "All"], ...SUPPORT_CATEGORIES.map((c) => [c, SUPPORT_CATEGORY_LABEL[c]] as const)] as const).map(([key, label]) => (
            <button key={key || "all"} type="button" aria-pressed={category === key} onClick={() => setCategory(key as "" | SupportCategory)} className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ${category === key ? "bg-ok-bg font-semibold text-ok-ink ring-ok/40" : "bg-card text-slate-ink ring-line hover:text-ink"}`}>
              {label}
            </button>
          ))}
        </div>
        <p role="status" className="text-sm font-semibold tabular-nums">Showing {visible.length} of {resources.length} resources</p>
      </section>

      {visible.length === 0 ? <p className="card text-sm text-slate-ink">Nothing matches. Try another category or clear the search.</p> : null}
      <ul className="grid gap-4 md:grid-cols-2">
        {visible.map((r) => {
          const mine = requests.find((q) => q.resourceId === r.id);
          return (
            <li key={r.id} className="card flex flex-col gap-3">
              <div>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="badge-ok">{SUPPORT_CATEGORY_LABEL[r.category]}</span>
                  {r.postedByOrganisation ? <span className="badge-warn">Posted by the organisation · unverified</span> : <span className="badge-muted">Illustrative demo data</span>}
                </p>
                <h2 className="mt-2 text-lg font-bold">{r.title}</h2>
                <p className="text-sm text-slate-ink">{r.organisation} · <span className="inline-flex items-center gap-1"><MapPin aria-hidden className="size-3.5" />{r.city}</span></p>
              </div>
              <p className="text-sm leading-relaxed">{r.description}</p>
              {canRequest ? (
                mine ? (
                  <p><span className={mine.status === "ACKNOWLEDGED" ? "badge-ok" : "badge-warn"}>{mine.status === "ACKNOWLEDGED" ? "Received by the organisation" : "Request sent"}</span></p>
                ) : (
                  <button type="button" className="btn-primary mt-auto self-start" onClick={() => setTarget(r)}>
                    <HeartHandshake aria-hidden className="size-4" /> Ask for help
                  </button>
                )
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="max-w-prose text-xs leading-relaxed text-slate-ink">
        No phone numbers or emails are published here. Ask through SecondMission and the organisation follows up on the platform. Nobody on this network will ever ask you to pay, or to move to WhatsApp or Telegram.
      </p>
      {target ? (
        <RequestDialog
          resource={target}
          onClose={() => setTarget(null)}
          onSent={() => {
            setRequests((prev) => [...prev, { resourceId: target.id, status: "NEW" }]);
            setTarget(null);
          }}
        />
      ) : null}
    </div>
  );
}

function RequestDialog({ resource, onClose, onSent }: { resource: SupportResource; onClose: () => void; onSent: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState(`Hello, I would like help with: ${resource.title.toLowerCase()}.`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scan = useMemo(() => scanForSensitiveContent(message), [message]);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  async function send(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await api("/api/support/request", { method: "POST", body: { resourceId: resource.id, message } });
      onSent();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send your request.");
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} aria-labelledby="support-heading" onClose={onClose} className="m-auto w-[min(32rem,92vw)] rounded-xl border border-line bg-card p-6 text-ink backdrop:bg-navy/60">
      <h2 id="support-heading" className="text-lg font-bold">Ask {resource.organisation} for help</h2>
      <p className="mt-1 text-sm text-slate-ink">Keep it short and non-sensitive: no unit, location, service number, phone number or email.</p>
      <label htmlFor="support-message" className="field-label mt-4">Your message</label>
      <textarea id="support-message" rows={4} maxLength={500} className="field" value={message} onChange={(e) => setMessage(e.target.value)} />
      <div className="mt-2"><OpsecBanner scan={scan} onRedact={() => setMessage(redactSensitiveContent(message))} /></div>
      {error ? <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{error}</p> : null}
      <div className="mt-4 flex justify-end gap-3">
        <button type="button" className="btn-secondary" onClick={() => ref.current?.close()}>Cancel</button>
        <button type="button" className="btn-primary" disabled={busy || !scan.safe || message.trim() === ""} onClick={send}>Send request</button>
      </div>
    </dialog>
  );
}
