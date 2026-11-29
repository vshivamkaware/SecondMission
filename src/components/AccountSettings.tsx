"use client";

import { KeyRound, LogOut, Save, ShieldAlert, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/client";
import type { Account } from "@/lib/auth";
import { MAX_PASSWORD, MIN_PASSWORD } from "@/lib/password-policy";
import { ROLE_LABEL } from "@/lib/roles";

function when(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

function Status({ kind, children }: { kind: "ok" | "error"; children: ReactNode }) {
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-sm font-medium ${kind === "error" ? "bg-danger-bg text-danger-ink" : "bg-ok-bg text-ok-ink"}`}>
      {children}
    </p>
  );
}

interface Props {
  account: Account;
  following: string | null;
  /** Veteran only: where their profile stands. */
  veteran: { published: boolean; sharing: boolean } | null;
}

interface Preferences {
  invitesOpen: boolean;
  blockedEmployers: { employerId: string; company: string }[];
}

/** A veteran decides who can contact them: pause all invites, and lift blocks they set. */
function ContactPreferences() {
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Preferences>("/api/account/preferences").then(setPrefs).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load."));
  }, []);

  async function toggle(): Promise<void> {
    if (!prefs) return;
    setError(null);
    try {
      setPrefs(await api<Preferences>("/api/account/preferences", { method: "PATCH", body: { invitesOpen: !prefs.invitesOpen } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    }
  }

  async function unblock(employerId: string): Promise<void> {
    setError(null);
    try {
      const res = await api<{ blockedEmployers: Preferences["blockedEmployers"] }>("/api/invites/block", { method: "DELETE", body: { employerId } });
      setPrefs((p) => (p ? { ...p, blockedEmployers: res.blockedEmployers } : p));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not unblock.");
    }
  }

  return (
    <section aria-labelledby="contact-heading" className="card space-y-3">
      <h2 id="contact-heading" className="text-lg font-bold">Who can contact you</h2>
      {!prefs ? (
        <p className="text-sm text-slate-ink">{error ?? "Loading…"}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
              <span className="font-semibold text-ink">{prefs.invitesOpen ? "Verified employers can invite you." : "Invites are paused."}</span>{" "}
              {prefs.invitesOpen ? "Pause them to disappear from the employer candidate list and receive nothing new." : "You are hidden from employers until you turn invites back on."}
            </p>
            <button type="button" role="switch" aria-checked={prefs.invitesOpen} onClick={toggle} className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${prefs.invitesOpen ? "bg-ok" : "bg-slate-500"}`}>
              <span className="sr-only">Allow employer invites</span>
              <span aria-hidden className={`absolute top-1 size-6 rounded-full bg-card shadow-xs transition-all ${prefs.invitesOpen ? "left-7" : "left-1"}`} />
            </button>
          </div>
          <div>
            <p className="text-sm font-semibold">Blocked employers</p>
            {prefs.blockedEmployers.length === 0 ? (
              <p className="mt-1 text-sm text-slate-ink">None. You can block or report a sender from any invite in Verified Jobs.</p>
            ) : (
              <ul className="mt-1 divide-y divide-line">
                {prefs.blockedEmployers.map((b) => (
                  <li key={b.employerId} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span>{b.company}</span>
                    <button type="button" className="font-semibold text-amber-dark hover:underline" onClick={() => unblock(b.employerId)}>Unblock</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {error ? <p role="alert" className="text-sm font-medium text-danger-ink">{error}</p> : null}
        </>
      )}
    </section>
  );
}

/** Profile, security and account controls. Every action is confirmed by the server; the page only shows the result. */
export function AccountSettings({ account, following, veteran }: Props) {
  const [name, setName] = useState(account.name);
  const [savedName, setSavedName] = useState(account.name);
  const [nameMsg, setNameMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [savingName, setSavingName] = useState(false);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [pwMsg, setPwMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const [allMsg, setAllMsg] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [delPassword, setDelPassword] = useState("");
  const [delMsg, setDelMsg] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function saveName(e: FormEvent): Promise<void> {
    e.preventDefault();
    setSavingName(true);
    setNameMsg(null);
    try {
      const { account: updated } = await api<{ account: Account }>("/api/account", { method: "PATCH", body: { name } });
      setSavedName(updated.name);
      setName(updated.name);
      setNameMsg({ kind: "ok", text: "Name updated." });
      window.dispatchEvent(new Event("sm-auth-change"));
    } catch (err) {
      setNameMsg({ kind: "error", text: err instanceof Error ? err.message : "Could not save." });
    } finally {
      setSavingName(false);
    }
  }

  async function changePassword(e: FormEvent): Promise<void> {
    e.preventDefault();
    setPwMsg(null);
    if (next !== again) {
      setPwMsg({ kind: "error", text: "The two new passwords do not match." });
      return;
    }
    setSavingPw(true);
    try {
      const res = await api<{ otherSessionsSignedOut: number }>("/api/account/password", { method: "POST", body: { currentPassword: current, newPassword: next } });
      setCurrent("");
      setNext("");
      setAgain("");
      setPwMsg({
        kind: "ok",
        text: res.otherSessionsSignedOut > 0 ? `Password changed. ${res.otherSessionsSignedOut} other ${res.otherSessionsSignedOut === 1 ? "device was" : "devices were"} signed out.` : "Password changed.",
      });
    } catch (err) {
      setPwMsg({ kind: "error", text: err instanceof Error ? err.message : "Could not change the password." });
    } finally {
      setSavingPw(false);
    }
  }

  async function signOutEverywhere(): Promise<void> {
    setAllMsg(null);
    try {
      await api("/api/auth/logout-all", { method: "POST" });
      window.dispatchEvent(new Event("sm-auth-change"));
      // A full reload on purpose: it drops every client-side cache of the signed-out account.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    } catch (err) {
      setAllMsg(err instanceof Error ? err.message : "Could not sign out.");
    }
  }

  async function deleteAccount(e: FormEvent): Promise<void> {
    e.preventDefault();
    setDeleting(true);
    setDelMsg(null);
    try {
      await api("/api/account", { method: "DELETE", body: { password: delPassword, confirm: confirmText } });
      window.dispatchEvent(new Event("sm-auth-change"));
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch (err) {
      setDelMsg(err instanceof Error ? err.message : "Could not delete the account.");
      setDeleting(false);
    }
  }

  const rows: [string, ReactNode][] = [
    ["Email", account.email],
    ["Account type", ROLE_LABEL[account.role]],
    ...(account.company ? ([["Company", account.company]] as [string, ReactNode][]) : []),
    ...(following ? ([["Following", `${following} (a veteran)`]] as [string, ReactNode][]) : []),
    ["Member since", when(account.createdAt)],
  ];

  return (
    <div className="space-y-6">
      <section aria-labelledby="profile-heading" className="card space-y-4">
        <h2 id="profile-heading" className="text-lg font-bold">Profile</h2>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-ink">{label}</dt>
              <dd className="mt-0.5 break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs leading-relaxed text-slate-ink">
          Your email, account type{account.company ? " and company" : ""} are fixed after registration. Contact support to change them.
        </p>

        <form onSubmit={saveName} className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
          <div className="min-w-56 flex-1 sm:max-w-sm">
            <label htmlFor="acct-name" className="field-label">Display name</label>
            <input id="acct-name" className="field" required minLength={2} maxLength={60} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary" disabled={savingName || name.trim() === savedName}>
            <Save aria-hidden className="size-4" /> {savingName ? "Saving…" : "Save name"}
          </button>
        </form>
        {nameMsg ? <Status kind={nameMsg.kind}>{nameMsg.text}</Status> : null}
      </section>

      {veteran ? (
        <section aria-labelledby="privacy-heading" className="card space-y-3">
          <h2 id="privacy-heading" className="text-lg font-bold">Your visibility</h2>
          <ul className="space-y-2 text-sm">
            <li className="flex flex-wrap items-center gap-2">
              <span className={veteran.published ? "badge-ok" : "badge-muted"}>{veteran.published ? "Published" : "Private draft"}</span>
              {veteran.published ? "Verified employers can find your profile." : "Only you can see your resume until you publish it."}
            </li>
            <li className="flex flex-wrap items-center gap-2">
              <span className={veteran.sharing ? "badge-ok" : "badge-muted"}>{veteran.sharing ? "Family sharing on" : "Family sharing off"}</span>
              {veteran.sharing ? "Your family can see your checklist." : "Your family sees nothing until you switch sharing on."}
            </li>
          </ul>
          <p className="flex flex-wrap gap-3 text-sm">
            <a href="/resume" className="font-semibold text-amber-dark hover:underline">Manage publishing in Resume Studio</a>
            <a href="/family-hub" className="font-semibold text-amber-dark hover:underline">Manage family sharing</a>
          </p>
        </section>
      ) : null}

      {veteran ? <ContactPreferences /> : null}

      <section id="security" aria-labelledby="security-heading" className="card scroll-mt-24 space-y-4">
        <h2 id="security-heading" className="flex items-center gap-2 text-lg font-bold"><KeyRound aria-hidden className="size-5" /> Password &amp; security</h2>
        <form onSubmit={changePassword} className="grid max-w-md gap-3">
          <div>
            <label htmlFor="pw-current" className="field-label">Current password</label>
            <input id="pw-current" type="password" className="field" required autoComplete="current-password" maxLength={MAX_PASSWORD} value={current} onChange={(e) => setCurrent(e.target.value)} />
          </div>
          <div>
            <label htmlFor="pw-new" className="field-label">New password</label>
            <input id="pw-new" type="password" className="field" required minLength={MIN_PASSWORD} maxLength={MAX_PASSWORD} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} aria-describedby="pw-help" />
            <p id="pw-help" className="mt-1 text-xs text-slate-ink">At least {MIN_PASSWORD} characters. Changing it signs out your other devices.</p>
          </div>
          <div>
            <label htmlFor="pw-again" className="field-label">Repeat new password</label>
            <input id="pw-again" type="password" className="field" required minLength={MIN_PASSWORD} maxLength={MAX_PASSWORD} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          </div>
          <div>
            <button type="submit" className="btn-primary" disabled={savingPw}>{savingPw ? "Changing…" : "Change password"}</button>
          </div>
        </form>
        {pwMsg ? <Status kind={pwMsg.kind}>{pwMsg.text}</Status> : null}

        <div className="border-t border-line pt-4">
          <p className="text-sm font-semibold">Sign out on all devices</p>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-slate-ink">Use this if you signed in on a shared or lost device. You will need to sign in again here too.</p>
          <button type="button" className="btn-secondary mt-3" onClick={signOutEverywhere}>
            <LogOut aria-hidden className="size-4" /> Sign out everywhere
          </button>
          {allMsg ? <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{allMsg}</p> : null}
        </div>
      </section>

      <section aria-labelledby="danger-heading" className="card space-y-3 border-danger/40">
        <h2 id="danger-heading" className="flex items-center gap-2 text-lg font-bold text-danger-ink"><ShieldAlert aria-hidden className="size-5" /> Delete account</h2>
        <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
          {account.role === "veteran"
            ? "This permanently deletes your profile, resume, applications, mentor requests, notifications and family checklist. Family members who followed you keep their accounts but lose the link."
            : account.role === "employer"
              ? "This permanently deletes your account. Roles you posted are closed so applicants' history stays consistent."
              : "This permanently deletes your account. The veteran you follow is not affected."}{" "}
          It cannot be undone.
        </p>
        <form onSubmit={deleteAccount} className="grid max-w-md gap-3">
          <div>
            <label htmlFor="del-password" className="field-label">Your password</label>
            <input id="del-password" type="password" className="field" required autoComplete="current-password" maxLength={MAX_PASSWORD} value={delPassword} onChange={(e) => setDelPassword(e.target.value)} />
          </div>
          <div>
            <label htmlFor="del-confirm" className="field-label">Type DELETE to confirm</label>
            <input id="del-confirm" className="field" required autoComplete="off" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
          </div>
          <div>
            <button type="submit" className="btn bg-danger text-white hover:opacity-90 disabled:opacity-50" disabled={deleting || confirmText !== "DELETE" || delPassword === ""}>
              <Trash2 aria-hidden className="size-4" /> {deleting ? "Deleting…" : "Delete my account"}
            </button>
          </div>
        </form>
        {delMsg ? <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{delMsg}</p> : null}
      </section>
    </div>
  );
}
