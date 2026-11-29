import { Workflow } from "lucide-react";
import { DashboardHeader } from "@/components/DashboardHeader";
import { Workspace } from "@/components/Workspace";
import Link from "next/link";
import { countUnreadNotifications, getProfile, listFamilyTasks, listNotifications } from "@/lib/repo";
import { requireVeteranPage } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Veteran Workspace — SecondMission" };

/** The single most useful next step for this veteran, from the state of their own profile. */
function nextStep(profile: NonNullable<ReturnType<typeof getProfile>>): { href: string; label: string; why: string } {
  if (!profile.civilianTitle || profile.bullets.length === 0) {
    return { href: "/translator", label: "Translate your experience", why: "Start by turning your non-sensitive service tasks into civilian skills." };
  }
  if (profile.status !== "PUBLISHED") {
    return { href: "/resume", label: "Review and publish your resume", why: "Your draft is ready. Confirm consent to let verified employers find you." };
  }
  return { href: "/jobs", label: "Check your job matches", why: "Your profile is published. See which roles fit and which skills to close." };
}

export default async function WorkspaceHome() {
  const user = await requireVeteranPage();
  const profile = getProfile(user.profileId);
  if (!profile) throw new Error("Veteran profile is missing for this account.");
  const next = nextStep(profile);
  const unread = countUnreadNotifications(user.profileId);
  const latest = listNotifications(user.profileId, 1)[0];
  const tasks = listFamilyTasks(user.profileId);
  const family = { done: tasks.filter((t) => t.done).length, total: tasks.length };

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      <DashboardHeader
        kicker="Veteran workspace · private to you"
        title={`Welcome, ${user.name}`}
        description={<>Next step: <strong className="font-semibold text-ink">{next.why}</strong></>}
        actions={[
          { href: "/how-it-works", label: "How it works", icon: <Workflow aria-hidden className="size-4" /> },
          { href: next.href, label: next.label, primary: true },
        ]}
      />
      {unread > 0 ? (
        <p role="status" className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ok/40 bg-ok-bg px-4 py-3 text-sm text-ok-ink">
          <span>
            <strong className="font-semibold">You have {unread} new {unread === 1 ? "notification" : "notifications"}.</strong>{" "}
            {latest && !latest.read ? latest.title : null}
          </span>
          <Link href="/notifications" className="btn-primary min-h-9 px-3 py-1.5">View now</Link>
        </p>
      ) : null}
      <section aria-labelledby="workspace-heading" className="space-y-6">
        <div className="no-print max-w-3xl">
          <h2 id="workspace-heading" className="text-xl font-bold tracking-tight">Your tools</h2>
          <p className="mt-1.5 text-slate-ink">Everything here is yours alone. Open a module below or use the sidebar.</p>
        </div>
        <Workspace initialProfile={profile} family={family} />
      </section>
    </main>
  );
}
