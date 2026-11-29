"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { THEME_EVENT, applyTheme, nextTheme, readTheme, type Theme } from "@/lib/theme";

function subscribe(onChange: () => void): () => void {
  window.addEventListener(THEME_EVENT, onChange);
  return () => window.removeEventListener(THEME_EVENT, onChange);
}

/** Light/dark switch. The saved or system theme is applied before paint by THEME_INIT_SCRIPT. */
export function ThemeToggle() {
  // The server cannot know the visitor's theme, so it renders "light"; the client corrects it right after hydration.
  const theme = useSyncExternalStore<Theme>(subscribe, readTheme, () => "light");
  const target = nextTheme(theme);
  return (
    <button
      type="button"
      onClick={() => applyTheme(target)}
      aria-label={`Switch to ${target} theme`}
      title={`Switch to ${target} theme`}
      className="btn-ghost size-10 min-h-10 px-0"
    >
      {theme === "dark" ? <Sun aria-hidden className="size-[1.15rem]" /> : <Moon aria-hidden className="size-[1.15rem]" />}
    </button>
  );
}
