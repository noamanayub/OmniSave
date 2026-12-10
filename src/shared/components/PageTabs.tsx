import type { LucideIcon } from "lucide-react";

import { VenomOptionGroup } from "./VenomOptionGroup";

export interface PageTab<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  /** Optional Venom ink color for this tab; omit for the default black/white. */
  color?: string;
}

interface Props<T extends string> {
  tabs: PageTab<T>[];
  active: T;
  onSelect: (id: T) => void;
}

/** Segmented navbar tabs with a smooth Venom liquid-ink active pill transfer. */
export function PageTabs<T extends string>({ tabs, active, onSelect }: Props<T>) {
  const activeColor = tabs.find((t) => t.id === active)?.color;
  return (
    <nav
      className="min-w-0 overflow-x-auto rounded-full bg-[var(--surface-card)] p-1 shadow-[0_6px_16px_rgba(15,15,15,0.05)]"
      aria-label="Page options"
    >
      <VenomOptionGroup
        activeKey={active}
        blobColor={activeColor}
        pillRadiusClass="rounded-full"
        className="flex flex-nowrap items-center gap-1"
      >
        {(register) =>
          tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = active === tab.id;
            return (
              <button
                key={tab.id}
                ref={register(tab.id)}
                type="button"
                onClick={() => onSelect(tab.id)}
                aria-current={isActive ? "page" : undefined}
                className="relative flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-semibold"
              >
                <span
                  className={`relative z-20 flex items-center gap-1.5 transition-colors duration-500 ${
                    isActive
                      ? tab.color
                        ? "text-white"
                        : "text-white dark:text-[#0F0F0F]"
                      : "text-[var(--text-secondary)] hover:text-[#0F0F0F] dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
                  <span>{tab.label}</span>
                </span>
              </button>
            );
          })
        }
      </VenomOptionGroup>
    </nav>
  );
}
