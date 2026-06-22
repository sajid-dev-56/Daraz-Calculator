/** Tabs — simple accessible tab bar. */
import { useState, type ReactNode } from "react";

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

export function Tabs({ items }: { items: TabItem[] }) {
  const [active, setActive] = useState(items[0]?.id ?? "");
  const current = items.find((t) => t.id === active) ?? items[0];

  return (
    <div className="w-full">
      <div
        role="tablist"
        aria-label="Calculator sections"
        className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1"
      >
        {items.map((t) => {
          const isActive = t.id === current?.id;
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setActive(t.id)}
              className={
                "flex-1 min-w-[7rem] rounded-lg px-4 py-2 text-sm font-medium transition " +
                (isActive
                  ? "bg-white text-brand-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900")
              }
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" className="mt-4">
        {current?.content}
      </div>
    </div>
  );
}
