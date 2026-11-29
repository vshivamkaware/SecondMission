export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "sm-theme";
export const THEME_EVENT = "sm-theme-change";

/**
 * Runs in <head> before first paint so the page never flashes the wrong theme. It uses the saved choice when
 * there is one, otherwise the operating system's preference. Static text: nothing user-controlled is interpolated.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)}catch(e){document.documentElement.setAttribute("data-theme","light")}})();`;

export function nextTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

/** Applies a theme to the page and remembers it. Storage can be blocked (private mode), so failures are ignored. */
export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The choice still applies for this visit.
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function readTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}
