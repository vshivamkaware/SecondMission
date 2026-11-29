import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { NavBar } from "@/components/NavBar";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SecondMission — Skills-to-Career Transition for Veterans",
  description:
    "OPSEC-safe skill translation, verified employers, reskilling pathways and mentors for Indian veterans.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <a href="#main" className="no-print sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">
          Skip to content
        </a>
        <NavBar />
        <div id="main" className="flex flex-1 flex-col">{children}</div>
        <footer className="no-print border-t border-line bg-white px-6 py-5 text-center text-xs leading-relaxed text-slate-ink">
          Employers and mentors shown are illustrative demo data. SecondMission never asks for classified, unit, location or service-number details.
        </footer>
      </body>
    </html>
  );
}
