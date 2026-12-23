import { useRef } from "react";
import { Moon, Sun } from "lucide-react";

import { NAV_GROUPS, type NavSection } from "../config/navigation";
import { useSmoothScroll } from "../hooks/useSmoothScroll";

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  activeDownloadsCount: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  hidden: NavSection[];
}

export function Sidebar({
  activeSection,
  onSelectSection,
  activeDownloadsCount,
  darkMode,
  onToggleDarkMode,
  hidden,
}: SidebarProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  useSmoothScroll(scrollRef);

  return (
    <aside className="flex h-full w-[212px] shrink-0 flex-col justify-between bg-[var(--surface-card)]/75 py-5 pr-3.5 backdrop-blur-2xl">
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto py-1">
        <nav className="flex flex-col gap-3" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((i) => !hidden.includes(i.id)) })).filter((group) => group.items.length > 0).map((group) => (
            <div key={group.label} className="flex flex-col gap-0.5">
              <p className="mb-1 pl-5 text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]/80">
                {group.label}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectSection(item.id)}
                    className="group relative flex w-full items-center justify-between overflow-hidden rounded-r-full py-1.5 pl-5 pr-2.5 text-left text-[12px] font-semibold transition-transform duration-150 active:scale-[0.97]"
                  >
                    {/* Crisp left-origin fill bloom on active selection (clean at any distance) */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 origin-left rounded-r-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        active
                          ? "scale-x-100 bg-[var(--accent)] opacity-100 shadow-[0_8px_20px_var(--accent-glow)]"
                          : "scale-x-0 bg-[var(--surface-subtle)] opacity-0 group-hover:scale-x-100 group-hover:opacity-100"
                      }`}
                    />

                    <span
                      className={`relative z-10 flex items-center gap-2.5 transition-colors duration-200 ${
                        active
                          ? "text-white"
                          : "text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {item.tile ? (
                        <span
                          className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-md shadow-sm ring-1 ring-black/5 transition-transform duration-200 group-hover:scale-105"
                          style={{ background: item.tile }}
                        >
                          {item.brandPath ? (
                            <svg viewBox="0 0 24 24" className="h-[12px] w-[12px]" fill="#FFFFFF" aria-hidden="true">
                              <path d={item.brandPath} />
                            </svg>
                          ) : (
                            Icon && <Icon className="h-[12px] w-[12px] text-white" strokeWidth={2} />
                          )}
                        </span>
                      ) : (
                        <span className="flex h-[20px] w-[20px] shrink-0 items-center justify-center">
                          {Icon && (
                            <Icon
                              className={`h-[14px] w-[14px] transition-all duration-200 group-hover:scale-105 ${
                                active ? "text-white" : "text-[var(--text-secondary)] group-hover:text-[var(--accent)]"
                              }`}
                              strokeWidth={1.8}
                            />
                          )}
                        </span>
                      )}
                      <span className={item.ready || active ? "" : "opacity-70"}>{item.label}</span>
                    </span>

                    {!item.ready && (
                      <span
                        className={`relative z-10 rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide transition-colors duration-200 ${
                          active ? "bg-white/25 text-white" : "bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                        }`}
                      >
                        Soon
                      </span>
                    )}

                    {item.id === "downloads" && activeDownloadsCount > 0 && (
                      <span
                        className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums transition-colors duration-200 ${
                          active ? "bg-white/25 text-white" : "bg-[var(--accent-soft)] text-[var(--accent)]"
                        }`}
                      >
                        {activeDownloadsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className="shrink-0 pt-3 pl-4 pr-1">
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--surface-subtle)] px-3.5 py-2 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-[0.98]"
        >
          {darkMode ? (
            <>
              <Sun className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span>Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span>Dark Mode</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
