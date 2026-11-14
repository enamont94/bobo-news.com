"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

export type AdminTab = { id: string; label: string; content: ReactNode };

/** Onglets accessibles (flèches gauche/droite) pour ranger le détail de l'accueil admin. */
export function AdminTabs({ tabs, label }: { tabs: AdminTab[]; label: string }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const baseId = useId();
  const onKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = tabs[(index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    setActive(next.id);
    document.getElementById(`${baseId}-tab-${next.id}`)?.focus();
  };
  return (
    <section className="mt-6 min-w-0" aria-label={label}>
      <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto rounded-xl border border-[var(--bn-line)] bg-white p-1">
        {tabs.map((tab, index) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              id={`${baseId}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
              onKeyDown={(event) => onKey(event, index)}
              className={`min-h-11 shrink-0 rounded-lg px-4 text-sm font-semibold transition-colors ${selected ? "bg-[var(--bn-navy)] text-white" : "text-neutral-600 hover:bg-[var(--bn-surface)]"}`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div key={tab.id} id={`${baseId}-panel-${tab.id}`} role="tabpanel" aria-labelledby={`${baseId}-tab-${tab.id}`} hidden={tab.id !== active} className="mt-4 min-w-0">
          {tab.content}
        </div>
      ))}
    </section>
  );
}
