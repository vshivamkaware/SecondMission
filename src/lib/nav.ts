/**
 * Single source of truth for navigation: the sidebar, the mobile drawer and the command palette
 * all render from NAV_GROUPS, so they can never disagree. Pure data and functions (no React).
 */

import type { DemoRole } from "../types/domain";

export type NavIcon =
  | "user"
  | "briefcase"
  | "users"
  | "chart"
  | "languages"
  | "file"
  | "graduation"
  | "handshake"
  | "shield"
  | "workflow"
  | "book"
  | "bell"
  | "send"
  | "settings";

export interface NavItem {
  href: string;
  label: string;
  /** One line shown under the label in the command palette. */
  description: string;
  icon: NavIcon;
  /** Extra words the palette search should match. */
  keywords: string[];
  /** Account types that see this item; omitted means everyone, including signed-out visitors. */
  roles?: readonly DemoRole[];
  /** Shown to signed-out visitors only (the public top bar covers them); a signed-in account does not need them in its menu. */
  signedOutOnly?: boolean;
}

export interface NavGroup {
  id: string;
  label: string;
  /** Accessible name of the <nav> landmark for this group. */
  ariaLabel: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "roles",
    label: "Your workspace",
    ariaLabel: "Your workspace",
    items: [
      { href: "/workspace", label: "Veteran Workspace", description: "Translate experience, build and publish your resume", icon: "user", keywords: ["home", "veteran", "dashboard"], roles: ["veteran"] },
      { href: "/employer", label: "Employer Dashboard", description: "Applications, invites and hiring activity at a glance", icon: "briefcase", keywords: ["employer", "recruiter", "hiring", "invite"], roles: ["employer"] },
      { href: "/family", label: "Family View", description: "Read-only transition checklist, if the veteran shares it", icon: "users", keywords: ["family", "checklist", "spouse"], roles: ["family"] },
      { href: "/impact", label: "Impact & SaaS Metrics", description: "Live outcomes, revenue model and responsible-design audit", icon: "chart", keywords: ["impact", "metrics", "kpi", "saas", "analytics"], signedOutOnly: true },
    ],
  },
  {
    id: "admin",
    label: "Administration",
    ariaLabel: "Administration",
    items: [
      { href: "/admin", label: "Account Review", description: "Verify organisation accounts and review reports", icon: "shield", keywords: ["admin", "verify", "review", "reports", "approve", "trust"], roles: ["admin"] },
    ],
  },
  {
    id: "provider",
    label: "Skilling",
    ariaLabel: "Skilling provider tools",
    items: [
      { href: "/provider", label: "Provider Dashboard", description: "Learners, completions and your pathways at a glance", icon: "chart", keywords: ["provider", "skilling", "training", "dashboard"], roles: ["provider"] },
      { href: "/provider/pathways", label: "Pathways", description: "Post, close and reopen your reskilling pathways", icon: "graduation", keywords: ["pathways", "post", "training", "institute"], roles: ["provider"] },
      { href: "/provider/learners", label: "Learners", description: "Veterans on your pathways, and completions to confirm", icon: "users", keywords: ["learners", "students", "completion", "confirm"], roles: ["provider"] },
    ],
  },
  {
    id: "organization",
    label: "Support organisation",
    ariaLabel: "Support organisation tools",
    items: [
      { href: "/organization", label: "Organisation Dashboard", description: "Your resources and incoming requests at a glance", icon: "chart", keywords: ["organisation", "organization", "ngo", "welfare", "support", "dashboard"], roles: ["organization"] },
      { href: "/organization/resources", label: "Resources", description: "Post, close and reopen the help you offer", icon: "handshake", keywords: ["resources", "counselling", "legal", "welfare", "post"], roles: ["organization"] },
      { href: "/organization/requests", label: "Requests", description: "Requests from veterans and families, and replies", icon: "bell", keywords: ["requests", "veterans", "acknowledge", "inbox"], roles: ["organization"] },
    ],
  },
  {
    id: "hiring",
    label: "Hiring",
    ariaLabel: "Hiring tools",
    items: [
      { href: "/employer/candidates", label: "Candidates", description: "Browse consented profiles and send invites", icon: "users", keywords: ["candidates", "veterans", "profiles", "search", "invite"], roles: ["employer"] },
      { href: "/employer/applications", label: "Applications", description: "Review, shortlist and decline applicants", icon: "file", keywords: ["applications", "applicants", "shortlist", "pipeline"], roles: ["employer"] },
      { href: "/employer/invites", label: "Invites", description: "Interview invites you sent and replies", icon: "send", keywords: ["invites", "interview", "replies"], roles: ["employer"] },
      { href: "/employer/roles", label: "Job Roles", description: "Post, close and reopen your roles", icon: "briefcase", keywords: ["roles", "jobs", "post", "openings", "listings"], roles: ["employer"] },
    ],
  },
  {
    id: "workspace",
    label: "Workspace shortcuts",
    ariaLabel: "Workspace shortcuts",
    items: [
      { href: "/notifications", label: "Notifications", description: "Interview invites and alerts sent to you", icon: "bell", keywords: ["notifications", "invites", "alerts", "inbox", "interview"], roles: ["veteran"] },
      { href: "/translator", label: "Skill Translator", description: "Step 1: OPSEC-guarded input", icon: "languages", keywords: ["translate", "translator", "opsec", "input"], roles: ["veteran"] },
      { href: "/resume", label: "Resume Studio", description: "Step 3: consent, ATS resume, print and copy", icon: "file", keywords: ["resume", "cv", "ats", "publish", "consent", "print"], roles: ["veteran"] },
      { href: "/jobs", label: "Verified Jobs", description: "Step 4: matches, skill gaps and reskilling bridge", icon: "briefcase", keywords: ["jobs", "matches", "apply", "gaps"], roles: ["veteran"] },
      { href: "/reskilling", label: "Reskilling Pathways", description: "Courses that close your skill gaps", icon: "graduation", keywords: ["courses", "training", "dgr", "certification", "pathway"], roles: ["veteran"] },
      { href: "/mentors", label: "Veteran Mentors", description: "Request an intro to a mentor", icon: "handshake", keywords: ["mentor", "intro", "guidance"], roles: ["veteran"] },
      { href: "/support", label: "Support Network", description: "Counselling, legal aid, welfare and housing help from verified organisations", icon: "handshake", keywords: ["support", "welfare", "counselling", "legal", "housing", "ngo", "help"], roles: ["veteran", "family"] },
      { href: "/family-hub", label: "Family Hub", description: "Your checklist and the family sharing lock", icon: "users", keywords: ["family", "sharing", "lock", "echs", "sparsh", "privacy"], roles: ["veteran"] },
    ],
  },
  {
    id: "account",
    label: "Account",
    ariaLabel: "Account",
    items: [
      { href: "/account", label: "Profile & Account", description: "Your name, password, security and account options", icon: "settings", keywords: ["profile", "account", "settings", "password", "security", "logout", "sign out", "delete"], roles: ["veteran", "employer", "family", "provider", "organization", "admin"] },
    ],
  },
  {
    id: "trust",
    label: "Trust & developers",
    ariaLabel: "Trust and developer links",
    items: [
      { href: "/safeguards", label: "Safeguards", description: "OPSEC, consent and demo-data transparency", icon: "shield", keywords: ["opsec", "privacy", "responsible", "safety", "consent", "demo data"], signedOutOnly: true },
      { href: "/how-it-works", label: "How it works", description: "The four-step flow", icon: "workflow", keywords: ["guide", "help", "steps", "overview"], signedOutOnly: true },
      { href: "/api-docs", label: "API Documentation", description: "OpenAPI 3.1 explorer with Try it out", icon: "book", keywords: ["api", "openapi", "swagger", "docs", "developer"], signedOutOnly: true },
    ],
  },
];

/** Menu groups for an account type; signed-out visitors (null) see only the public trust pages; signed-in accounts never see them. Empty groups are dropped. */
export function navGroupsFor(role: DemoRole | null): NavGroup[] {
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => (i.signedOutOnly ? role === null : i.roles ? role !== null && i.roles.includes(role) : true)),
  })).filter((g) => g.items.length > 0);
}

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

/**
 * Command-palette search: every word of the query must match the label, description or keywords
 * (case-insensitive). Label matches rank above description and keyword matches; ties keep menu order.
 */
export function filterNavItems(items: readonly NavItem[], query: string): NavItem[] {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [...items];

  const ranked: { item: NavItem; score: number; order: number }[] = [];
  items.forEach((item, order) => {
    const label = item.label.toLowerCase();
    const rest = `${item.description} ${item.keywords.join(" ")}`.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (label.split(/\s+/).some((word) => word.startsWith(token))) score += 0;
      else if (label.includes(token)) score += 1;
      else if (rest.includes(token)) score += 2;
      else return; // a word that matches nothing excludes the item
    }
    ranked.push({ item, score, order });
  });
  return ranked.sort((a, b) => a.score - b.score || a.order - b.order).map((r) => r.item);
}

/** True for a link that stays on the home page and targets an element or workspace tab by hash. */
export function isHomeHashLink(href: string): boolean {
  return href.startsWith("/#");
}

/**
 * On the home page a "/#section" link becomes a plain "#section" anchor, which the workspace opens and scrolls to
 * without a navigation. From any other page it stays a normal link to "/#section".
 */
export function resolveNavHref(pathname: string, href: string): { href: string; inPage: boolean } {
  return pathname === "/" && isHomeHashLink(href) ? { href: href.slice(1), inPage: true } : { href, inPage: false };
}
