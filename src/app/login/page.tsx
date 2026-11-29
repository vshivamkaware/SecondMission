"use client";

import { LogIn, ShieldCheck, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { DemoRole } from "@/types/domain";

const DEMO_ACCOUNTS: { label: string; role: DemoRole; email: string; redirect: string }[] = [
  { label: "Veteran (Rajesh N.)", role: "veteran", email: "rajesh.veteran@secondmission.in", redirect: "/" },
  { label: "Verified Employer (Tata Logistics)", role: "employer", email: "hr@tatalogistics.in", redirect: "/employer" },
  { label: "Family Member (Sunita N.)", role: "family", email: "sunita.family@secondmission.in", redirect: "/family" },
];

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<DemoRole>("veteran");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function redirectFor(r: DemoRole): string {
    return r === "employer" ? "/employer" : r === "family" ? "/family" : "/";
  }

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload = mode === "login" ? { email, password } : { name, email, password, role };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { user?: { role: DemoRole }; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error ?? "Authentication failed.");
        return;
      }
      window.dispatchEvent(new Event("sm-auth-change"));
      router.push(redirectFor(data.user.role));
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function quickLogin(account: (typeof DEMO_ACCOUNTS)[number]): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: account.email, password: "demo1234" }),
      });
      if (!res.ok) {
        setError("Quick sign-in failed.");
        return;
      }
      window.dispatchEvent(new Event("sm-auth-change"));
      router.push(account.redirect);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-lg flex-1 space-y-6 px-4 py-8 sm:px-6">
      <div>
        <p className="kicker">Account &amp; Session</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          {mode === "login" ? "Sign in to SecondMission" : "Create your SecondMission account"}
        </h1>
        <p className="mt-2 text-sm text-slate-ink">
          Use real session authentication backed by SQLite, or sign in with one click using a simulated demo account.
        </p>
      </div>

      <div className="card space-y-5">
        <div className="flex gap-2 rounded-lg bg-surface-muted p-1">
          <button
            type="button"
            onClick={() => { setMode("login"); setError(null); }}
            className={`flex-1 rounded-md py-2 text-sm font-semibold transition-colors ${mode === "login" ? "bg-card text-ink shadow-xs" : "text-slate-ink"}`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => { setMode("register"); setError(null); }}
            className={`flex-1 rounded-md py-2 text-sm font-semibold transition-colors ${mode === "register" ? "bg-card text-ink shadow-xs" : "text-slate-ink"}`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {mode === "register" ? (
            <>
              <div>
                <label htmlFor="auth-name" className="field-label">Full name (no rank/unit needed)</label>
                <input id="auth-name" type="text" required className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Vikram S." />
              </div>
              <div>
                <label htmlFor="auth-role" className="field-label">Account role</label>
                <select id="auth-role" className="field" value={role} onChange={(e) => setRole(e.target.value as DemoRole)}>
                  <option value="veteran">Veteran / Transitioning Personnel</option>
                  <option value="employer">Verified Employer / Recruiter</option>
                  <option value="family">Family Member</option>
                </select>
              </div>
            </>
          ) : null}

          <div>
            <label htmlFor="auth-email" className="field-label">Email address</label>
            <input id="auth-email" type="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>

          <div>
            <label htmlFor="auth-password" className="field-label">Password</label>
            <input id="auth-password" type="password" required minLength={6} className="field" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
          </div>

          {error ? <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm font-medium text-danger-ink">{error}</p> : null}

          <button type="submit" disabled={busy} className="btn-primary w-full">
            {mode === "login" ? <LogIn aria-hidden className="size-4" /> : <UserPlus aria-hidden className="size-4" />}
            {mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>
      </div>

      <section className="card space-y-3">
        <p className="flex items-start gap-2 text-sm font-bold text-ink">
          <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-ok" />
          <span>
            1-Click Simulated Demo Accounts (password:{" "}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs font-semibold">demo1234</code>
            )
          </span>
        </p>
        <div className="grid gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              disabled={busy}
              onClick={() => quickLogin(acc)}
              className="btn-secondary justify-between text-left"
            >
              <span>{acc.label}</span>
              <span className="text-xs font-normal text-slate-ink">{acc.email}</span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
