import type { ReactNode } from "react";
import { Copy, FileText, Trash2 } from "lucide-react";

import { StatusNotice } from "../../shared/components/StatusNotice";
import type { TextStudioState } from "./useTextStudio";

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-[18px] bg-[var(--surface-card)] p-3.5 shadow-[0_8px_22px_rgba(15,15,15,0.05)]">
      {title && (
        <h3 className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
          {title}
        </h3>
      )}
      {children}
    </section>
  );
}

/** Right-sidebar panel shared across Text Styler, Text Utilities, and Cryptography. */
export function TextOptionsPanel({ text }: { text: TextStudioState }) {
  const {
    inputText,
    activeOutput,
    activeOutputLabel,
    metrics,
    handleCopy,
    handleSaveTxt,
    handleClear,
  } = text;

  const primaryContent = activeOutput || inputText;

  return (
    <div className="flex flex-col gap-3">
      <Section title="Text Stats">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Characters
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-[var(--text-primary)] tabular-nums">
              {metrics.chars.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Words
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-[var(--text-primary)] tabular-nums">
              {metrics.words.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Lines
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-[var(--text-primary)] tabular-nums">
              {metrics.lines.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              UTF-8 Bytes
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-[var(--text-primary)] tabular-nums">
              {metrics.bytes.toLocaleString()}
            </p>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs">
          <span className="font-semibold text-[var(--text-secondary)]">Read Time</span>
          <span className="font-bold text-[var(--text-primary)] tabular-nums">
            {metrics.readTimeLabel}
          </span>
        </div>
      </Section>

      <button
        type="button"
        onClick={() => handleCopy(primaryContent, activeOutputLabel)}
        disabled={!primaryContent}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0F0F0F] px-6 py-3 text-sm font-bold text-white shadow-[0_10px_24px_rgba(15,15,15,0.26)] transition hover:bg-[#222222] active:scale-95 disabled:opacity-50 dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200"
      >
        <Copy className="h-[18px] w-[18px]" strokeWidth={2.2} />
        <span>Copy {activeOutput ? "Output" : "Text"}</span>
      </button>

      <Section title="Export & Reset">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => handleSaveTxt(primaryContent, "omnisave_text")}
            disabled={!primaryContent}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95 disabled:opacity-50"
          >
            <FileText className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Save .txt</span>
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={!inputText && !activeOutput}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-red-500/12 hover:text-red-600 active:scale-95 disabled:opacity-50 dark:hover:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Clear Text</span>
          </button>
        </div>
      </Section>

      <StatusNotice
        variant="info"
        layout="compact"
        message="All text styling, formatting, and AES-256 cryptography run 100% locally offline."
      />
    </div>
  );
}
