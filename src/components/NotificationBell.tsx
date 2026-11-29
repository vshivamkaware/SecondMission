"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** Bell with an unread count for veterans. Refreshes on navigation, every 30 seconds, and when the inbox changes. */
export function NotificationBell() {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = (): void => {
      fetch("/api/notifications", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { unreadCount?: number } | null) => {
          if (!cancelled && d) setUnread(d.unreadCount ?? 0);
        })
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 30_000);
    window.addEventListener("sm-notifications-change", load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("sm-notifications-change", load);
    };
  }, [pathname]);

  const label = unread > 0 ? `Notifications, ${unread} unread` : "Notifications";
  return (
    <Link href="/notifications" aria-label={label} title={label} className="btn-ghost relative min-h-10 px-2.5">
      <Bell aria-hidden className="size-5" />
      {unread > 0 ? (
        <span aria-hidden className="absolute right-0.5 top-0.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[0.65rem] font-bold leading-4 text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
