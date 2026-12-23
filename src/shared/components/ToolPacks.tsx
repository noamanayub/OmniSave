import { useState } from "react";
import { CheckCircle2, ChevronDown, CircleAlert, Copy, Download, FolderOpen, Loader2, PackageOpen, RefreshCw } from "lucide-react";

import {
  AI_MODELS,
  SYSTEMS,
  TOOL_PACKS,
  installScript,
  packById,
  recommendedModel,
  type FeatureStatus,
  type PackId,
} from "../config/toolPacks";
import { revealDownloadedFile, saveToolFile } from "../services/tauriBridge";
import { friendlyError } from "../utils/friendlyError";
import { StatusNotice } from "./StatusNotice";
import { OptionPicker } from "./StudioKit";

const BUTTON =
  "flex items-center justify-center gap-2 rounded-full bg-[var(--surface-card)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:text-[var(--accent)] active:scale-95 disabled:opacity-60";
const PRIMARY =
  "flex items-center justify-center gap-2 rounded-full bg-[#0F0F0F] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#222222] active:scale-95 dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200";

/** Shown in place of a tool that cannot run yet. */
export function MissingTool({ pack: id, status, onOpenSettings }: { pack: PackId; status: FeatureStatus | null; onOpenSettings: (pack: PackId) => void }) {
  const pack = packById(id);
  const tip = status && pack.tip?.(status);
  return (
    <section
      role="status"
      className="flex min-h-[min(520px,calc(100vh-200px))] flex-col items-center justify-center gap-3 rounded-[26px] bg-[var(--surface-card)] p-8 text-center shadow-[0_12px_30px_rgba(15,15,15,0.05)]"
    >
      <span className="flex h-16 w-16 items-center justify-center rounded-3xl text-white" style={{ background: pack.color }}>
        <PackageOpen className="h-7 w-7" strokeWidth={1.8} />
      </span>
      <h2 className="mt-2 text-lg font-extrabold text-[var(--text-primary)]">You can't use this tool yet</h2>
      <p className="max-w-[420px] text-sm leading-relaxed text-[var(--text-secondary)]">
        {tip ?? `It needs ${pack.tools.map((t) => t.name).join(", ")}. Go to Settings and add ${pack.title} to turn it on.`}
      </p>
      <button type="button" onClick={() => onOpenSettings(id)} className={`${PRIMARY} mt-2 !px-6 !py-3 !text-sm`}>
        <Download className="h-4 w-4" strokeWidth={2.2} />
        <span>Get {pack.title}</span>
      </button>
    </section>
  );
}

function PackDetails({
  id,
  status,
  isChecking,
  onRefresh,
  outputDir,
  showToast,
}: PackProps & { id: PackId; status: FeatureStatus }) {
  const pack = packById(id);
  const suggested = recommendedModel(status.memoryGb);
  const [system, setSystem] = useState(status.os);
  const [model, setModel] = useState(suggested.id);
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const target = SYSTEMS.find((s) => s.id === system)!;
  const script = installScript(id, system, model);
  const tip = pack.tip?.(status);

  const download = async () => {
    try {
      const path = await saveToolFile(outputDir, {
        name: `Install ${pack.title}.${target.file}`,
        bytes: new TextEncoder().encode(script),
      });
      setSavedPath(path);
      showToast("Script saved to your download folder");
    } catch (err) {
      showToast(friendlyError(err), "error");
    }
  };

  return (
    <div className="flex flex-col gap-3 px-4 pb-4">
      <div className="flex flex-col gap-1.5">
        {pack.tools.map((tool) => {
          const found = tool.found(status);
          return (
            <div key={tool.name} className="flex items-center gap-3 rounded-xl bg-[var(--surface-card)] px-3 py-2">
              {found ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />
              ) : (
                <CircleAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" strokeWidth={2} />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-[var(--text-primary)]">{tool.name}</span>
                <span className="block text-[11px] text-[var(--text-secondary)]">{tool.use}</span>
              </span>
              <span className="shrink-0 text-[11px] font-semibold text-[var(--text-secondary)]">{found ? "Installed" : "Missing"}</span>
            </div>
          );
        })}
      </div>

      {tip && <StatusNotice layout="compact" message={tip} />}

      <OptionPicker
        title="Your System"
        value={system}
        options={SYSTEMS.map((s) => ({ id: s.id, label: s.id === status.os ? `${s.label} (this one)` : s.label }))}
        onChange={(next) => {
          setSystem(next);
          setSavedPath(null);
        }}
      />

      {id === "ai" && (
        <>
          <OptionPicker
            title="AI Model"
            value={model}
            options={AI_MODELS.map((m) => ({ id: m.id, label: `${m.label}, ${m.size}` }))}
            onChange={(next) => {
              setModel(next);
              setSavedPath(null);
            }}
          />
          <p className="px-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
            Recommended for this computer with {status.memoryGb} GB of memory: <b>{suggested.label}</b>. Larger models write better but are slower.
          </p>
        </>
      )}

      <div className="overflow-hidden rounded-2xl bg-[#0F0F0F] dark:ring-1 dark:ring-white/10">
        <pre className="max-h-56 overflow-auto p-4 font-mono text-[11px] leading-relaxed text-white/90">{script.trim()}</pre>
      </div>
      <p className="px-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">{target.steps}</p>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={download} className={PRIMARY}>
          <Download className="h-3.5 w-3.5" strokeWidth={2.2} />
          <span>Download Script</span>
        </button>
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(script).then(() => showToast("Copied script"), () => showToast("Could not copy the script", "error"))}
          className={BUTTON}
        >
          <Copy className="h-3.5 w-3.5" strokeWidth={2} />
          <span>Copy Script</span>
        </button>
        {savedPath && (
          <button type="button" onClick={() => revealDownloadedFile(savedPath)} className={BUTTON}>
            <FolderOpen className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Show in Folder</span>
          </button>
        )}
        <button type="button" onClick={onRefresh} disabled={isChecking} className={BUTTON}>
          <RefreshCw className={`h-3.5 w-3.5 ${isChecking ? "animate-spin" : ""}`} strokeWidth={2} />
          <span>Check Again</span>
        </button>
      </div>
    </div>
  );
}

interface PackProps {
  status: FeatureStatus | null;
  isChecking: boolean;
  onRefresh: () => void;
  outputDir: string;
  showToast: (message: string, kind?: "info" | "error") => void;
}

/** Settings list of optional tools; each box opens to its tools and install script. */
export function ToolPacks({ openPack, onOpenPack, ...props }: PackProps & { openPack: PackId | null; onOpenPack: (id: PackId | null) => void }) {
  const { status } = props;
  if (!status) return <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-[var(--accent)]" aria-label="Checking tools" />;

  return (
    <div className="flex flex-col gap-2.5">
      {TOOL_PACKS.map((pack) => {
        const Icon = pack.icon;
        const open = openPack === pack.id;
        const ready = pack.ready(status);
        return (
          <div key={pack.id} className="rounded-[18px] bg-[var(--surface-subtle)]">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => onOpenPack(open ? null : pack.id)}
              className="flex w-full items-center gap-3.5 p-4 text-left"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: pack.color }}>
                <Icon className="h-5 w-5" strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-[var(--text-primary)]">{pack.title}</span>
                <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">{pack.purpose}</span>
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {pack.features.map((f) => (
                    <span key={f} className="rounded-full bg-[var(--surface-card)] px-2.5 py-0.5 text-[10.5px] font-semibold text-[var(--text-primary)]">{f}</span>
                  ))}
                </span>
              </span>
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                  ready ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400" : "bg-[#0F0F0F] text-white dark:bg-white dark:text-[#0F0F0F]"
                }`}
              >
                {ready ? "Ready" : "Download"}
              </span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2} />
            </button>
            {open && <PackDetails id={pack.id} {...props} status={status} />}
          </div>
        );
      })}
    </div>
  );
}
