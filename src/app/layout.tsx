import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { getPageUser } from "@/lib/session";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SecondMission — Skills-to-Career Transition for Veterans",
  description:
    "OPSEC-safe skill translation, verified employers, reskilling pathways and mentors for Indian veterans.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Known on the server, so the right frame (public or dashboard) renders on the first paint with no flash.
  const user = await getPageUser();
  return (
    // suppressHydrationWarning: THEME_INIT_SCRIPT sets data-theme before React hydrates.
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning className={`${inter.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <a href="#main" className="no-print sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3 focus:text-ink">
          Skip to content
        </a>
        <AppShell initialUser={user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null}>{children}</AppShell>
      </body>
    </html>
  );
}
