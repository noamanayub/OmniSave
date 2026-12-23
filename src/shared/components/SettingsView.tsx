import type { ReactNode } from "react";
import { FolderOpen, PanelLeft, Wrench, type LucideIcon } from "lucide-react";

import { NAV_GROUPS, type NavSection } from "../config/navigation";
import type { FeatureStatus, PackId } from "../config/toolPacks";
import { ToolPacks } from "./ToolPacks";

interface Props {
  outputDir: string;
  onChooseFolder: () => void;
  status: FeatureStatus | null;
  isChecking: boolean;
  onRefresh: () => void;
  openPack: PackId | null;
  onOpenPack: (id: PackId | null) => void;
  hidden: NavSection[];
  onSetVisible: (ids: NavSection[], visible: boolean) => void;
  showToast: (message: string, kind?: "info" | "error") => void;
}

function Card({ icon: Icon, title, hint, children }: { icon: LucideIcon; title: string; hint: string; children: ReactNode }) {
  return (
    <section className="rounded-[20px] bg-[var(--surface-card)] p-5 shadow-[0_12px_30px_rgba(15,15,15,0.05)]">
      <div className="mb-4 flex items-start gap-2.5">
        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" strokeWidth={1.8} />
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">{title}</h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{hint}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

const CHECKBOX = "h-4 w-4 shrink-0 accent-[var(--accent)]";

export function SettingsView({ outputDir, onChooseFolder, hidden, onSetVisible, onRefresh, ...packs }: Props) {
  const { status } = packs;
  return (
    <div className="flex flex-col gap-4 pb-6">
      <Card
        icon={Wrench}
        title="Tools & AI Models"
        hint={
          status
            ? `This computer: ${status.osName}, ${status.memoryGb} GB memory. Add only what you want to use.`
            : "Looking at this computer..."
        }
      >
        <ToolPacks {...packs} onRefresh={onRefresh} outputDir={outputDir} />
      </Card>

      <Card icon={PanelLeft} title="Sidebar" hint="Uncheck what you do not need. You can bring it back here at any time.">
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
          {NAV_GROUPS.map((group) => {
            const items = group.items.filter((i) => i.id !== "settings");
            const shown = items.filter((i) => !hidden.includes(i.id)).length;
            return (
              <fieldset key={group.label} className="min-w-0 rounded-[18px] bg-[var(--surface-subtle)] p-3.5">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    className={CHECKBOX}
                    checked={shown > 0}
                    ref={(el) => {
                      if (el) el.indeterminate = shown > 0 && shown < items.length;
                    }}
                    onChange={() => onSetVisible(items.map((i) => i.id), shown < items.length)}
                  />
                  <span className="flex-1">{group.label}</span>
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums">{shown} of {items.length}</span>
                </label>
                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  {items.map((item) => (
                    <label
                      key={item.id}
                      className="flex min-w-0 cursor-pointer items-center gap-2 rounded-xl bg-[var(--surface-card)] px-2.5 py-2 text-[11.5px] font-semibold text-[var(--text-primary)]"
                    >
                      <input
                        type="checkbox"
                        className={CHECKBOX}
                        checked={!hidden.includes(item.id)}
                        onChange={(e) => onSetVisible([item.id], e.target.checked)}
                      />
                      <span className="truncate">{item.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          })}
        </div>
      </Card>

      <Card icon={FolderOpen} title="Download Folder" hint={outputDir || "Not chosen yet"}>
        <button
          type="button"
          onClick={onChooseFolder}
          className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)]"
        >
          Change Folder
        </button>
      </Card>
    </div>
  );
}
