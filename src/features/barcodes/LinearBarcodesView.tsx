import { useMemo } from "react";
import { Barcode, Layers, Sparkles } from "lucide-react";

import type { PageTab } from "../../shared/components/PageTabs";
import { StatusNotice } from "../../shared/components/StatusNotice";
import { buildBarcodeSvg, svgToDataUri } from "./barcodeRenderer";
import { LINEAR_FORMAT_META, type LinearStudioTab } from "./barcodeTypes";
import { BarcodeDesignInspector } from "./BarcodeDesignInspector";
import { BarcodePreviewStage } from "./BarcodePreviewStage";
import type { BarcodeStudioState } from "./useBarcodeStudio";

export const LINEAR_STUDIO_TABS: PageTab<LinearStudioTab>[] = [
  { id: "single", label: "1D Barcode", icon: Barcode, color: "#059669" },
  { id: "batch", label: "Batch Barcodes", icon: Layers, color: "#1E6BFF" },
];

export function LinearBarcodesView({ studio }: { studio: BarcodeStudioState }) {
  const {
    linearTab,
    linearFormat,
    setLinearFormat,
    linearValue,
    setLinearValue,
    linearBatchInput,
    setLinearBatchInput,
    activePayload,
    activeDesign,
  } = studio;

  const linearMeta =
    LINEAR_FORMAT_META.find((m) => m.id === linearFormat) ?? LINEAR_FORMAT_META[0];

  const batchLines = useMemo(
    () =>
      linearBatchInput
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 100),
    [linearBatchInput],
  );

  const batchPreviews = useMemo(() => {
    if (linearTab !== "batch") return [];
    return batchLines.slice(0, 12).map((line, idx) => {
      const built = buildBarcodeSvg("linear", line, linearFormat, activeDesign, `lbp${idx}`);
      return {
        key: `${idx}-${line.slice(0, 16)}`,
        line,
        valid: built.valid,
        uri: built.valid ? svgToDataUri(built.svgString) : "",
      };
    });
  }, [linearTab, batchLines, linearFormat, activeDesign]);

  if (linearTab === "batch") {
    return (
      <div className="grid grid-cols-1 gap-4 pb-6 xl:grid-cols-[minmax(0,1fr)_370px]">
        <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Batch {linearMeta.label} Entries (One Per Line)
            </h3>
            <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)] tabular-nums">
              {batchLines.length} / 100
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {LINEAR_FORMAT_META.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => setLinearFormat(fmt.id)}
                className={`rounded-full px-3 py-1 text-[10px] font-bold transition active:scale-95 ${
                  linearFormat === fmt.id
                    ? "bg-[#0F0F0F] text-white dark:bg-white dark:text-[#0F0F0F]"
                    : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                }`}
              >
                {fmt.label}
              </button>
            ))}
          </div>

          <textarea
            value={linearBatchInput}
            onChange={(e) => setLinearBatchInput(e.target.value)}
            rows={7}
            placeholder={`Paste up to 100 valid ${linearMeta.label} codes (one per line)...`}
            className="w-full resize-y rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:font-sans placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
          />

          <StatusNotice
            variant="info"
            layout="compact"
            message="All barcodes share the style on the right. Click Export ZIP in the right sidebar to save them all."
          />

          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2 lg:grid-cols-3">
            {batchPreviews.map((item) => (
              <div
                key={item.key}
                className="flex flex-col items-center gap-1.5 rounded-2xl bg-[var(--surface-subtle)] p-2.5"
              >
                {item.valid ? (
                  <img
                    src={item.uri}
                    alt={item.line}
                    className="mx-auto h-24 w-full rounded-xl bg-white object-contain p-1.5"
                  />
                ) : (
                  <div className="flex h-24 w-full items-center justify-center rounded-xl bg-amber-500/12 p-2 text-center text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                    Invalid {linearMeta.label}
                  </div>
                )}
                <span className="w-full truncate text-center font-mono text-[10px] font-semibold text-[var(--text-secondary)]">
                  {item.line}
                </span>
              </div>
            ))}
          </div>
        </section>

        <BarcodeDesignInspector studio={studio} />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 pb-6 xl:grid-cols-[minmax(0,1fr)_370px]">
      <div className="flex flex-col gap-4">
        <BarcodePreviewStage
          studio={studio}
          badgeLabel={linearMeta.label}
          payloadLabel={studio.renderResult.displayValue || activePayload}
        />

        <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              1D Symbology ({LINEAR_FORMAT_META.length} Formats)
            </h3>
            <button
              type="button"
              onClick={() => setLinearValue(linearMeta.sample)}
              className="flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-[10px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
            >
              <Sparkles className="h-3 w-3" strokeWidth={2} />
              <span>Use Sample</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {LINEAR_FORMAT_META.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => {
                  setLinearFormat(fmt.id);
                  setLinearValue(fmt.sample);
                }}
                className={`rounded-full px-3 py-1 text-[10.5px] font-bold transition active:scale-95 ${
                  linearFormat === fmt.id
                    ? "bg-[#0F0F0F] text-white dark:bg-white dark:text-[#0F0F0F]"
                    : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                }`}
              >
                {fmt.label}
              </button>
            ))}
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              {linearMeta.label} Value
            </span>
            <input
              type="text"
              value={linearValue}
              onChange={(e) => setLinearValue(e.target.value)}
              placeholder={linearMeta.sample}
              className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5 font-mono text-xs text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
            />
          </label>
          <p className="text-[11px] text-[var(--text-secondary)]">{linearMeta.hint}</p>
        </section>
      </div>

      <BarcodeDesignInspector studio={studio} />
    </div>
  );
}
