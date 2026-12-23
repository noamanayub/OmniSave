import type { ReactNode } from "react";
import { Barcode, Copy, Download, FileCode2, QrCode, RefreshCw, ScanLine } from "lucide-react";

import { StatusNotice } from "../../shared/components/StatusNotice";
import { VenomOptionGroup } from "../../shared/components/VenomOptionGroup";
import type { BarcodeExportFormat, BarcodeExportSize } from "./barcodeTypes";
import type { BarcodeStudioState } from "./useBarcodeStudio";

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

const EXPORT_FORMATS: BarcodeExportFormat[] = ["png", "svg", "jpg", "webp"];
const EXPORT_SIZES: BarcodeExportSize[] = [512, 1024, 2048, 4096];

export function BarcodeOptionsPanel({ studio }: { studio: BarcodeStudioState }) {
  const {
    isToolsMode,
    isDynamicMode,
    isBatchMode,
    activeKind,
    activeLinearFormat,
    renderResult,
    scannability,
    exportFormat,
    setExportFormat,
    exportSize,
    setExportSize,
    isExporting,
    handleExportSingle,
    handleExportBatchZip,
    handleCopyImage,
    handleCopySvg,
    resetDesign,
    navigateSection,
  } = studio;

  if (isToolsMode) {
    return (
      <div className="flex flex-col gap-3">
        <Section title="Quick Jump">
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => navigateSection("barcode_qr")}
              className="flex items-center gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
            >
              <QrCode className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Open QR Codes</span>
            </button>
            <button
              type="button"
              onClick={() => navigateSection("barcode_linear")}
              className="flex items-center gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
            >
              <Barcode className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Open 1D Barcodes</span>
            </button>
            <button
              type="button"
              onClick={() => navigateSection("barcode_dynamic")}
              className="flex items-center gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
            >
              <ScanLine className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Open Dynamic Codes</span>
            </button>
          </div>
        </Section>

        <Section title="Supported Standards">
          <div className="flex flex-wrap gap-1.5 text-[10px] font-bold text-[var(--text-secondary)]">
            {[
              "QR v1-v40",
              "CODE 128",
              "EAN-13",
              "EAN-8",
              "UPC-A",
              "CODE 39",
              "ITF-14",
              "Codabar",
              "MSI",
              "Pharmacode",
              "ISBN-10/13",
              "ISSN",
              "Luhn",
            ].map((std) => (
              <span
                key={std}
                className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-[var(--text-primary)]"
              >
                {std}
              </span>
            ))}
          </div>
        </Section>

        <StatusNotice
          variant="info"
          layout="compact"
          message="All decoding, checksum math, and payload inspection run 100% locally offline."
        />
      </div>
    );
  }

  const formatLabel = activeKind === "qr" ? "QR Code" : activeLinearFormat;

  return (
    <div className="flex flex-col gap-3">
      <Section title="Code Summary">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
            <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Mode
            </p>
            <p className="mt-0.5 text-xs font-extrabold text-[var(--text-primary)]">
              {isDynamicMode ? "Dynamic" : "Static"}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
            <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Format
            </p>
            <p className="mt-0.5 text-xs font-extrabold text-[var(--text-primary)]">
              {formatLabel}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
            <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              {activeKind === "qr" ? "Matrix" : "Modules"}
            </p>
            <p className="mt-0.5 text-xs font-extrabold text-[var(--text-primary)] tabular-nums">
              {renderResult.matrixSize
                ? activeKind === "qr"
                  ? `${renderResult.matrixSize}x${renderResult.matrixSize}`
                  : `${renderResult.matrixSize} bars`
                : "N/A"}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
            <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Contrast
            </p>
            <p className="mt-0.5 text-xs font-extrabold text-[var(--text-primary)] tabular-nums">
              {scannability.contrastRatio}:1
            </p>
          </div>
        </div>

        {scannability.warnings.length > 0 && (
          <div className="mt-2.5">
            <StatusNotice
              variant={scannability.level === "warning" ? "warning" : "info"}
              layout="compact"
              message={scannability.warnings[0]}
            />
          </div>
        )}
      </Section>

      <Section title="Export Format">
        <VenomOptionGroup
          activeKey={exportFormat}
          pillRadiusClass="rounded-xl"
          className="grid grid-cols-4 gap-1.5"
        >
          {(register) =>
            EXPORT_FORMATS.map((fmt) => (
              <button
                key={fmt}
                ref={register(fmt)}
                type="button"
                onClick={() => setExportFormat(fmt)}
                className="rounded-xl bg-[var(--surface-subtle)] py-1.5 text-[11px] font-bold uppercase"
              >
                <span
                  className={`relative z-20 transition-colors ${
                    exportFormat === fmt
                      ? "text-white dark:text-[#0F0F0F]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {fmt}
                </span>
              </button>
            ))
          }
        </VenomOptionGroup>
      </Section>

      <Section title="Resolution">
        {exportFormat === "svg" ? (
          <p className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[11px] font-semibold text-[var(--text-secondary)]">
            Infinite scalable vector SVG (resolution independent).
          </p>
        ) : (
          <VenomOptionGroup
            activeKey={String(exportSize)}
            pillRadiusClass="rounded-xl"
            className="grid grid-cols-4 gap-1.5"
          >
            {(register) =>
              EXPORT_SIZES.map((sz) => (
                <button
                  key={sz}
                  ref={register(String(sz))}
                  type="button"
                  onClick={() => setExportSize(sz)}
                  className="rounded-xl bg-[var(--surface-subtle)] py-1.5 text-[10.5px] font-bold tabular-nums"
                >
                  <span
                    className={`relative z-20 transition-colors ${
                      exportSize === sz
                        ? "text-white dark:text-[#0F0F0F]"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {sz}
                  </span>
                </button>
              ))
            }
          </VenomOptionGroup>
        )}
      </Section>

      <button
        type="button"
        onClick={isBatchMode ? handleExportBatchZip : handleExportSingle}
        disabled={isExporting || (!isBatchMode && !renderResult.valid)}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0F0F0F] px-6 py-3 text-sm font-bold text-white shadow-[0_10px_24px_rgba(15,15,15,0.26)] transition hover:bg-[#222222] active:scale-95 disabled:opacity-50 dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200"
      >
        <Download className="h-[18px] w-[18px]" strokeWidth={2.2} />
        <span>
          {isExporting
            ? "Exporting..."
            : isBatchMode
              ? `Export ${exportFormat.toUpperCase()} ZIP`
              : `Download ${exportFormat.toUpperCase()}`}
        </span>
      </button>

      <Section title="Quick Actions">
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={handleCopyImage}
            disabled={!renderResult.valid}
            className="flex flex-col items-center justify-center gap-1 rounded-xl bg-[var(--surface-subtle)] px-2 py-2 text-[10px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95 disabled:opacity-50"
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Copy PNG</span>
          </button>
          <button
            type="button"
            onClick={handleCopySvg}
            disabled={!renderResult.valid}
            className="flex flex-col items-center justify-center gap-1 rounded-xl bg-[var(--surface-subtle)] px-2 py-2 text-[10px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95 disabled:opacity-50"
          >
            <FileCode2 className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Copy SVG</span>
          </button>
          <button
            type="button"
            onClick={resetDesign}
            className="flex flex-col items-center justify-center gap-1 rounded-xl bg-[var(--surface-subtle)] px-2 py-2 text-[10px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Reset</span>
          </button>
        </div>
      </Section>

      <StatusNotice
        variant="info"
        layout="compact"
        message={
          isDynamicMode
            ? "Dynamic codes encode a permanent short link or code ID. Export redirect files to host anywhere."
            : "All rendering, styling, and batch exports run 100% locally offline."
        }
      />
    </div>
  );
}
