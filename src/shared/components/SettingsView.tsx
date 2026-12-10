import { CheckCircle2, Wrench } from "lucide-react";

import type { ToolchainStatus } from "../types/media";

interface Props {
  toolchain: ToolchainStatus | null;
  outputDir: string;
  onChooseFolder: () => void;
}

export function SettingsView({ toolchain, outputDir, onChooseFolder }: Props) {
  return (
    <section className="rounded-[20px] bg-[var(--surface-card)] p-5 shadow-[0_12px_30px_rgba(15,15,15,0.05)]">
      <div className="flex items-center gap-2.5">
        <Wrench className="h-5 w-5 text-[var(--accent)]" strokeWidth={1.8} />
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          Settings
        </h2>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-[18px] bg-[var(--surface-subtle)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              Video Downloader
            </span>
            <CheckCircle2
              className={`h-4 w-4 ${
                toolchain?.ytDlpFound ? "text-emerald-600" : "text-[var(--accent)]"
              }`}
            />
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {toolchain?.ytDlpFound ? "Ready to use" : "Needs setup"}
          </p>
        </div>

        <div className="rounded-[18px] bg-[var(--surface-subtle)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              Video & Audio Converter
            </span>
            <CheckCircle2
              className={`h-4 w-4 ${
                toolchain?.ffmpegFound ? "text-emerald-600" : "text-[var(--accent)]"
              }`}
            />
          </div>
          <p className="mt-1.5 truncate text-xs text-[var(--text-secondary)]">
            {toolchain?.ffmpegFound ? "Ready to use" : "Needs setup"}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-[var(--surface-subtle)] p-4">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[var(--text-primary)]">
            Download Folder
          </p>
          <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">
            {outputDir || "Not chosen yet"}
          </p>
        </div>
        <button
          type="button"
          onClick={onChooseFolder}
          className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)]"
        >
          Change Folder
        </button>
      </div>
    </section>
  );
}
