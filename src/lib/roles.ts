export interface RoleView {
  href: string;
  label: string;
}

/** Views reachable from the 1-click demo role switcher. */
export const ROLE_VIEWS: RoleView[] = [
  { href: "/", label: "Veteran Workspace" },
  { href: "/employer", label: "Verified Employer Portal" },
  { href: "/family", label: "Family View" },
  { href: "/impact", label: "Impact & SaaS Metrics" },
];
