"use client";

import { CornerDownLeft, Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { filterNavItems, isHomeHashLink, navGroupsFor, type NavItem } from "@/lib/nav";
import type { DemoRole } from "@/types/domain";

/**
 * Quick-jump palette (Ctrl/Cmd + K). Mounted only while open, so its search state resets every time.
 * Implements the combobox + listbox pattern: arrows move, Enter opens, Escape closes.
 */
export function CommandPalette({ onClose, role }: { onClose: () => void; role: DemoRole | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const groups = useMemo(() => navGroupsFor(role), [role]);
  const groupOf = useMemo(() => new Map(groups.flatMap((g) => g.items.map((i) => [i.href, g.label] as const))), [groups]);
  const results = useMemo(() => filterNavItems(groups.flatMap((g) => g.items), query), [groups, query]);
  const activeIndex = Math.min(active, Math.max(results.length - 1, 0));
  const optionId = (i: number): string => `palette-option-${i}`;

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  useEffect(() => {
    document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, results]);

  function go(item: NavItem): void {
    onClose();
    window.setTimeout(() => {
      if (pathname === "/" && isHomeHashLink(item.href)) {
        // A real anchor click lets the workspace open the right tab, even when the hash is already current.
        const anchor = document.createElement("a");
        anchor.href = item.href.slice(1);
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } else {
        router.push(item.href);
      }
    }, 0);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (results.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((activeIndex + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((activeIndex - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(results[activeIndex]);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-label="Search pages and actions"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close();
      }}
      className="no-print mx-auto mt-[12vh] w-[min(36rem,92vw)] rounded-2xl border border-line bg-card p-0 text-ink shadow-xl backdrop:bg-navy/60"
    >
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search aria-hidden className="size-5 shrink-0 text-slate-ink" />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-autocomplete="list"
          aria-activedescendant={results.length > 0 ? optionId(activeIndex) : undefined}
          aria-label="Search pages and actions"
          placeholder="Search pages and actions…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          className="h-14 w-full bg-transparent text-base text-ink placeholder:text-slate-ink focus:outline-none"
        />
      </div>

      {results.length === 0 ? (
        <p role="status" className="px-4 py-8 text-center text-sm text-slate-ink">
          Nothing matches “{query}”. Try “resume”, “jobs” or “family”.
        </p>
      ) : (
        <ul id="palette-list" role="listbox" aria-label="Pages and actions" className="max-h-[50vh] overflow-y-auto p-2">
          {results.map((item, i) => (
            <li
              key={item.href}
              id={optionId(i)}
              role="option"
              aria-selected={i === activeIndex}
              onMouseMove={() => setActive(i)}
              onClick={() => go(item)}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 ${i === activeIndex ? "bg-surface-muted ring-1 ring-line" : ""}`}
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{item.label}</span>
                <span className="block truncate text-xs text-slate-ink">{item.description}</span>
              </span>
              <span className="badge-muted shrink-0">{groupOf.get(item.href)}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="flex items-center gap-3 border-t border-line px-4 py-2.5 text-xs text-slate-ink">
        <span>↑ ↓ to move</span>
        <span className="inline-flex items-center gap-1"><CornerDownLeft aria-hidden className="size-3" /> to open</span>
        <span>Esc to close</span>
      </p>
    </dialog>
  );
}
