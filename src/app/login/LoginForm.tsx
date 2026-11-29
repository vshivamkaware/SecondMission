"use client";

import { Eye, EyeOff, LogIn, ShieldCheck, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { DemoRole } from "@/types/domain";

const DEMO_ACCOUNTS: { label: string; role: DemoRole; email: string; redirect: string }[] = [
  { label: "Veteran (Rajesh N.)", role: "veteran", email: "rajesh.veteran@secondmission.in", redirect: "/workspace" },
  { label: "Verified Employer (Tata Logistics)", role: "employer", email: "hr@tatalogistics.in", redirect: "/employer" },
  { label: "Family Member (Sunita N.)", role: "family", email: "sunita.family@secondmission.in", redirect: "/family" },
];

export function LoginForm({ initialMode = "login", initialRole = "veteran" }: { initialMode?: "login" | "register"; initialRole?: DemoRole }) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<DemoRole>(initialRole);
  const [veteranEmail, setVeteranEmail] = useState("");
  const [company, setCompany] = useState("");
  const [website, setWebsite] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function redirectFor(r: DemoRole): string {
    return r === "employer" ? "/employer" : r === "family" ? "/family" : "/workspace";
  }

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, email, password, role, website, ...(role === "family" ? { veteranEmail } : {}), ...(role === "employer" || role === "provider" || role === "organization" ? { company } : {}) };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { user?: { role: DemoRole }; error?: string };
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
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? `Quick sign-in failed (server error ${res.status}). Restart the dev server and try again.`);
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
          Every account has its own private workspace. A veteran’s profile, applications and checklist are never visible to another account, and family members see only what their veteran chooses to share.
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
                <input id="auth-name" type="text" required maxLength={60} autoComplete="name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Vikram S." />
              </div>
              <div>
                <label htmlFor="auth-role" className="field-label">Account role</label>
                <select id="auth-role" className="field" value={role} onChange={(e) => setRole(e.target.value as DemoRole)}>
                  <option value="veteran">Veteran / Transitioning Personnel</option>
                  <option value="employer">Employer / Recruiter</option>
                  <option value="provider">Skilling provider (training institute)</option>
                  <option value="organization">Veteran-support organisation</option>
                  <option value="family">Family Member</option>
                </select>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-ink">
                  {role === "veteran"
                    ? "You get your own private profile, resume and checklist."
                    : role === "provider"
                      ? "You post reskilling pathways and see the display names of veterans who start them. New provider accounts are verified before they can publish."
                    : role === "organization"
                      ? "You list counselling, legal-aid, welfare or housing help and see requests veterans choose to send. New organisation accounts are verified before they can post."
                    : role === "employer"
                      ? "You can browse only profiles that veterans have published with consent. New employer accounts are verified before they can invite."
                      : "You follow one veteran and see their checklist only while they share it."}
                </p>
              </div>
              {role === "employer" || role === "provider" || role === "organization" ? (
                <div>
                  <label htmlFor="auth-company" className="field-label">{role === "provider" || role === "organization" ? "Organisation name" : "Company name"}</label>
                  <input
                    id="auth-company"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    autoComplete="organization"
                    className="field"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g., Tata Logistics"
                  />
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-ink">
                    You manage this company’s roles and see applications to them. Use the same name as your listings.
                  </p>
                </div>
              ) : null}
              {role === "family" ? (
                <div>
                  <label htmlFor="auth-veteran-email" className="field-label">Email of the veteran you follow</label>
                  <input
                    id="auth-veteran-email"
                    type="email"
                    required
                    autoComplete="off"
                    className="field"
                    value={veteranEmail}
                    onChange={(e) => setVeteranEmail(e.target.value)}
                    placeholder="the email they registered with"
                  />
                </div>
              ) : null}
            </>
          ) : null}

          {/* Honeypot: hidden from people and assistive tech; bots that fill every field get refused. */}
          <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor="auth-website">Website</label>
            <input id="auth-website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>

          <div>
            <label htmlFor="auth-email" className="field-label">Email address</label>
            <input id="auth-email" type="email" required maxLength={254} autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>

          <div>
            <label htmlFor="auth-password" className="field-label">Password</label>
            <div className="flex items-stretch gap-2">
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={mode === "register" ? 8 : undefined}
                maxLength={128}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                className="field flex-1"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="btn-secondary shrink-0 px-3"
              >
                {showPassword ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
              </button>
            </div>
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
            Try a demo account (password:{" "}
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
