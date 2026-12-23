import { useState } from "react";
import { ShieldCheck, AlertTriangle } from "lucide-react";

import { StatusNotice } from "../../shared/components/StatusNotice";
import { DESIGN_PRESETS } from "./barcodeTypes";
import type { BarcodeStudioState } from "./useBarcodeStudio";

type StageBackdrop = "light" | "dark" | "grid";

const CHECKER_STYLE = {
  backgroundColor: "#F1F5F9",
  backgroundImage:
    "linear-gradient(45deg, #CBD5E1 25%, transparent 25%), linear-gradient(-45deg, #CBD5E1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #CBD5E1 75%), linear-gradient(-45deg, transparent 75%, #CBD5E1 75%)",
  backgroundSize: "18px 18px",
  backgroundPosition: "0 0, 0 9px, 9px -9px, -9px 0px",
};

export function BarcodePreviewStage({
  studio,
  badgeLabel,
  payloadLabel,
}: {
  studio: BarcodeStudioState;
  badgeLabel: string;
  payloadLabel: string;
}) {
  const [backdrop, setBackdrop] = useState<StageBackdrop>("light");
  const { renderResult, previewDataUri, scannability, updateDesign } = studio;

  const stageBgClass =
    backdrop === "dark"
      ? "bg-[#0B1120]"
      : backdrop === "light"
        ? "bg-[#F8FAFC] dark:bg-[#1E293B]"
        : "";

  const statusTone =
    scannability.level === "excellent"
      ? "bg-emerald-500/14 text-emerald-700 dark:text-emerald-300"
      : scannability.level === "good"
        ? "bg-sky-500/14 text-sky-700 dark:text-sky-300"
        : "bg-amber-500/18 text-amber-800 dark:text-amber-300";

  return (
    <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#0F0F0F] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white dark:bg-white dark:text-[#0F0F0F]">
            {badgeLabel}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusTone}`}
          >
            {scannability.level === "warning" ? (
              <AlertTriangle className="h-3 w-3" strokeWidth={2.2} />
            ) : (
              <ShieldCheck className="h-3 w-3" strokeWidth={2.2} />
            )}
            <span>
              {scannability.label} ({scannability.contrastRatio}:1)
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] p-0.5">
          {(["light", "dark", "grid"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setBackdrop(mode)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold capitalize transition ${
                backdrop === mode
                  ? "bg-[var(--surface-card)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <div
        className={`flex min-h-[300px] w-full items-center justify-center rounded-[18px] p-6 transition-colors duration-200 ${stageBgClass}`}
        style={backdrop === "grid" ? CHECKER_STYLE : undefined}
      >
        {renderResult.valid && previewDataUri ? (
          <img
            src={previewDataUri}
            alt={badgeLabel}
            className="mx-auto block max-h-[290px] max-w-full rounded-xl object-contain shadow-[0_12px_30px_rgba(15,23,42,0.14)]"
          />
        ) : (
          <div className="max-w-sm">
            <StatusNotice
              variant="warning"
              title="Cannot render code"
              message={renderResult.error || "Enter valid data below to generate a preview."}
            />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
          <span className="shrink-0 text-[9.5px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
            Encoded
          </span>
          <span className="truncate font-mono text-[11px] font-semibold text-[var(--text-primary)]">
            {payloadLabel || "Empty"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {DESIGN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                updateDesign((prev) => ({
                  ...prev,
                  ...preset.patch,
                }))
              }
              className="flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-[10px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
            >
              <span
                aria-hidden="true"
                className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/10"
                style={{ background: preset.swatch }}
              />
              <span>{preset.name}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
