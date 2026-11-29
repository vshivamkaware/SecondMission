/**
 * Single source of truth for navigation: the sidebar, the mobile drawer and the command palette
 * all render from NAV_GROUPS, so they can never disagree. Pure data and functions (no React).
 */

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
  | "book";

export interface NavItem {
  href: string;
  label: string;
  /** One line shown under the label in the command palette. */
  description: string;
  icon: NavIcon;
  /** Extra words the palette search should match. */
  keywords: string[];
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
    label: "Demo roles",
    // Kept from the original role switcher so existing docs, tests and scripts keep working.
    ariaLabel: "Demo role switcher",
    items: [
      { href: "/", label: "Veteran Workspace", description: "Translate experience, build and publish your resume", icon: "user", keywords: ["home", "veteran", "dashboard"] },
      { href: "/employer", label: "Verified Employer Portal", description: "Browse consented profiles and send interview invites", icon: "briefcase", keywords: ["employer", "recruiter", "hiring", "invite"] },
      { href: "/family", label: "Family View", description: "Read-only transition checklist, if the veteran shares it", icon: "users", keywords: ["family", "checklist", "spouse"] },
      { href: "/impact", label: "Impact & SaaS Metrics", description: "Live outcomes, revenue model and responsible-design audit", icon: "chart", keywords: ["impact", "metrics", "kpi", "saas", "analytics"] },
    ],
  },
  {
    id: "workspace",
    label: "Workspace shortcuts",
    ariaLabel: "Workspace shortcuts",
    items: [
      { href: "/#skill-translator", label: "Skill Translator", description: "Step 1: OPSEC-guarded input", icon: "languages", keywords: ["translate", "translator", "opsec", "input"] },
      { href: "/#resume-studio", label: "Resume Studio", description: "Step 3: consent, ATS resume, print and copy", icon: "file", keywords: ["resume", "cv", "ats", "publish", "consent", "print"] },
      { href: "/#verified-jobs", label: "Verified Jobs", description: "Step 4: matches, skill gaps and reskilling bridge", icon: "briefcase", keywords: ["jobs", "matches", "apply", "gaps"] },
      { href: "/#reskilling", label: "Reskilling Pathways", description: "Courses that close your skill gaps", icon: "graduation", keywords: ["courses", "training", "dgr", "certification", "pathway"] },
      { href: "/#mentors", label: "Veteran Mentors", description: "Request an intro to a mentor", icon: "handshake", keywords: ["mentor", "intro", "guidance"] },
      { href: "/#family-hub", label: "Family Hub", description: "Your checklist and the family sharing lock", icon: "users", keywords: ["family", "sharing", "lock", "echs", "sparsh", "privacy"] },
    ],
  },
  {
    id: "trust",
    label: "Trust & developers",
    ariaLabel: "Trust and developer links",
    items: [
      { href: "/#responsible-design", label: "Safeguards", description: "OPSEC, consent and demo-data transparency", icon: "shield", keywords: ["opsec", "privacy", "responsible", "safety", "consent", "demo data"] },
      { href: "/#how-it-works", label: "How it works", description: "The four-step flow", icon: "workflow", keywords: ["guide", "help", "steps", "overview"] },
      { href: "/api-docs", label: "API Documentation", description: "OpenAPI 3.1 explorer with Try it out", icon: "book", keywords: ["api", "openapi", "swagger", "docs", "developer"] },
    ],
  },
];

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
