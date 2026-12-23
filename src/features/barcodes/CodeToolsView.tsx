import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Copy,
  ScanSearch,
  Sparkles,
  Upload,
  XCircle,
} from "lucide-react";

import type { PageTab } from "../../shared/components/PageTabs";
import { StatusNotice } from "../../shared/components/StatusNotice";
import type { CodeToolsTab } from "./barcodeTypes";
import {
  analyzeChecksum,
  CHECKSUM_STANDARDS,
  decodeBarcodeImage,
  inspectCodePayload,
  type ChecksumStandard,
  type DecodedBarcodeResult,
} from "./codeToolsEngine";
import type { BarcodeStudioState } from "./useBarcodeStudio";

export const CODE_TOOLS_TABS: PageTab<CodeToolsTab>[] = [
  { id: "scan", label: "Scan & Decode", icon: ScanSearch, color: "#7C3AED" },
  { id: "checksum", label: "Checksum Lab", icon: Calculator, color: "#059669" },
  { id: "inspect", label: "Code Inspector", icon: Sparkles, color: "#1E6BFF" },
];

export function CodeToolsView({ studio }: { studio: BarcodeStudioState }) {
  const { toolsTab, handleCopyText, openInQrStudio, openInLinearStudio } = studio;

  // Scan & Decode state
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [scanPreview, setScanPreview] = useState<string>("");
  const [scanLoading, setScanLoading] = useState(false);
  const [scanResult, setScanResult] = useState<DecodedBarcodeResult | null>(null);

  // Checksum Lab state
  const [checksumStd, setChecksumStd] = useState<ChecksumStandard>("EAN13");
  const [checksumInput, setChecksumInput] = useState("590123412345");

  // Inspector state
  const [inspectInput, setInspectInput] = useState(
    "https://www.youtube.com/@AriseAbility",
  );

  const checksumMeta =
    CHECKSUM_STANDARDS.find((s) => s.id === checksumStd) ?? CHECKSUM_STANDARDS[0];
  const checksumResult = useMemo(
    () => analyzeChecksum(checksumStd, checksumInput),
    [checksumStd, checksumInput],
  );
  const inspection = useMemo(
    () => inspectCodePayload(inspectInput),
    [inspectInput],
  );

  const processScanFile = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    if (scanPreview) URL.revokeObjectURL(scanPreview);
    setScanPreview(URL.createObjectURL(file));
    setScanLoading(true);
    setScanResult(null);
    try {
      const res = await decodeBarcodeImage(file);
      setScanResult(res);
    } catch (err) {
      setScanResult({
        found: false,
        format: "",
        payloadType: "",
        value: "",
        engine: "none",
        error: err instanceof Error ? err.message : "Could not scan image.",
      });
    } finally {
      setScanLoading(false);
    }
  };

  useEffect(() => {
    if (toolsTab !== "scan") return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) void processScanFile(blob);
          break;
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toolsTab, scanPreview]);

  useEffect(() => {
    return () => {
      if (scanPreview) URL.revokeObjectURL(scanPreview);
    };
  }, [scanPreview]);

  if (toolsTab === "checksum") {
    return (
      <div className="grid grid-cols-1 gap-4 pb-6 xl:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Checksum Standard
            </h3>
            <button
              type="button"
              onClick={() => setChecksumInput(checksumMeta.sample)}
              className="flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-[10px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
            >
              <Sparkles className="h-3 w-3" strokeWidth={2} />
              <span>Use Sample</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CHECKSUM_STANDARDS.map((std) => (
              <button
                key={std.id}
                type="button"
                onClick={() => {
                  setChecksumStd(std.id);
                  setChecksumInput(std.sample);
                }}
                className={`rounded-full px-3 py-1 text-[10.5px] font-bold transition active:scale-95 ${
                  checksumStd === std.id
                    ? "bg-[#0F0F0F] text-white dark:bg-white dark:text-[#0F0F0F]"
                    : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                }`}
              >
                {std.label}
              </button>
            ))}
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Digits to Calculate or Verify
            </span>
            <input
              type="text"
              value={checksumInput}
              onChange={(e) => setChecksumInput(e.target.value)}
              placeholder={checksumMeta.sample}
              className="w-full rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2.5 font-mono text-sm font-semibold tracking-wider text-[var(--text-primary)] outline-none ring-1 ring-transparent transition focus:ring-[var(--accent)]/40"
            />
          </label>

          {checksumResult.error && (
            <StatusNotice variant="warning" layout="compact" message={checksumResult.error} />
          )}
        </section>

        <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Validation Result
            </h3>
            {checksumResult.validInput && checksumResult.isComplete && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  checksumResult.isChecksumValid
                    ? "bg-emerald-500/14 text-emerald-700 dark:text-emerald-300"
                    : "bg-red-500/14 text-red-600 dark:text-red-400"
                }`}
              >
                {checksumResult.isChecksumValid ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" strokeWidth={2.2} />
                    <span>Valid</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-3 w-3" strokeWidth={2.2} />
                    <span>Invalid Check Digit</span>
                  </>
                )}
              </span>
            )}
          </div>

          {checksumResult.validInput ? (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[var(--surface-subtle)] p-3">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Check Digit
                  </p>
                  <p className="mt-1 font-mono text-2xl font-extrabold text-[var(--accent)] tabular-nums">
                    {checksumResult.checkDigit}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--surface-subtle)] p-3">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Complete Valid Code
                  </p>
                  <p className="mt-2 break-all font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                    {checksumResult.fullCode}
                  </p>
                </div>
              </div>

              <p className="rounded-xl bg-[var(--surface-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                {checksumResult.explanation}
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyText(checksumResult.fullCode, checksumMeta.label)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                >
                  <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                  <span>Copy Code</span>
                </button>
                {checksumResult.linearFormat && (
                  <button
                    type="button"
                    onClick={() =>
                      openInLinearStudio(
                        checksumResult.linearFormat!,
                        checksumResult.fullCode,
                      )
                    }
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0F0F0F] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#242424] active:scale-95 dark:bg-white dark:text-[#0F0F0F]"
                  >
                    <span>Generate 1D Barcode</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                )}
              </div>
            </>
          ) : (
            <p className="rounded-xl bg-[var(--surface-subtle)] p-4 text-xs text-[var(--text-secondary)]">
              Enter digits on the left to compute and validate the check digit offline.
            </p>
          )}
        </section>
      </div>
    );
  }

  if (toolsTab === "inspect") {
    return (
      <div className="flex flex-col gap-4 pb-6">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Payload to Inspect
            </h3>
            <textarea
              value={inspectInput}
              onChange={(e) => setInspectInput(e.target.value)}
              rows={5}
              placeholder="Enter any URL, text, Wi-Fi string, or SKU..."
              className="w-full resize-y rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] outline-none ring-1 ring-transparent transition focus:ring-[var(--accent)]/40"
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl bg-[var(--surface-subtle)] p-2.5">
                <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Bytes
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-[var(--text-primary)] tabular-nums">
                  {inspection.bytes}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--surface-subtle)] p-2.5">
                <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Characters
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-[var(--text-primary)] tabular-nums">
                  {inspection.chars}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--surface-subtle)] p-2.5">
                <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  CODE 128
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-[var(--text-primary)] tabular-nums">
                  {inspection.code128Valid ? `${inspection.code128Modules} bars` : "N/A"}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--surface-subtle)] p-2.5">
                <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Encoding
                </p>
                <p className="mt-0.5 text-xs font-extrabold text-[var(--text-primary)]">
                  {inspection.isAscii ? "ASCII" : "UTF-8"}
                </p>
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              QR Version & Density by Error Correction
            </h3>
            {inspection.qrSpecs.length > 0 ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {inspection.qrSpecs.map((spec) => (
                  <div
                    key={spec.level}
                    className="flex flex-col gap-1 rounded-xl bg-[var(--surface-subtle)] p-3"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                      ECC {spec.level}
                    </span>
                    <span className="text-base font-extrabold text-[var(--text-primary)] tabular-nums">
                      v{spec.version}
                    </span>
                    <span className="font-mono text-[10.5px] text-[var(--text-secondary)] tabular-nums">
                      {spec.size}x{spec.size} ({spec.densityPct}% dark)
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-[var(--surface-subtle)] p-3 text-xs text-[var(--text-secondary)]">
                Enter content to calculate QR version and density.
              </p>
            )}

            <div className="flex flex-col gap-1.5 pt-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                CODE 128 Binary Bar Pattern Preview (First 120 Modules)
              </span>
              {inspection.binaryPreview.length > 0 ? (
                <div className="flex h-12 w-full overflow-hidden rounded-xl bg-white p-2 ring-1 ring-black/8">
                  {inspection.binaryPreview.map((dark, i) => (
                    <span
                      key={i}
                      className="h-full flex-1"
                      style={{ backgroundColor: dark ? "#0F172A" : "transparent" }}
                    />
                  ))}
                </div>
              ) : (
                <p className="rounded-xl bg-[var(--surface-subtle)] p-2.5 text-xs text-[var(--text-secondary)]">
                  CODE 128 preview requires printable ASCII text.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 pb-6 xl:grid-cols-2">
      <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
            Upload or Paste Barcode Image
          </h3>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processScanFile(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-full bg-[#0F0F0F] px-3 py-1.5 text-[10.5px] font-bold text-white transition hover:bg-[#242424] active:scale-95 dark:bg-white dark:text-[#0F0F0F]"
          >
            <Upload className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Choose Image</span>
          </button>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) void processScanFile(file);
          }}
          onClick={() => fileRef.current?.click()}
          className="flex min-h-[240px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[18px] border-2 border-dashed border-black/12 bg-[var(--surface-subtle)] p-6 text-center transition hover:border-[var(--accent)]/50 dark:border-white/14"
        >
          {scanPreview ? (
            <img
              src={scanPreview}
              alt="Uploaded barcode"
              className="mx-auto max-h-[200px] max-w-full rounded-xl object-contain shadow-sm"
            />
          ) : (
            <>
              <ScanSearch className="h-9 w-9 text-[var(--text-secondary)]" strokeWidth={1.6} />
              <p className="text-xs font-bold text-[var(--text-primary)]">
                Drop a QR code or barcode image here, click to browse, or press Ctrl+V
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Decodes offline using jsQR and native BarcodeDetector when available.
              </p>
            </>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
            Decoded Result
          </h3>
          {scanResult?.found && (
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-emerald-500/14 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                {scanResult.format}
              </span>
              <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-primary)]">
                {scanResult.payloadType}
              </span>
            </div>
          )}
        </div>

        {scanLoading ? (
          <p className="rounded-xl bg-[var(--surface-subtle)] p-4 text-xs font-semibold text-[var(--text-secondary)]">
            Scanning image offline...
          </p>
        ) : scanResult?.found ? (
          <>
            <pre className="min-h-[140px] overflow-auto whitespace-pre-wrap break-all rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
              {scanResult.value}
            </pre>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCopyText(scanResult.value, "Decoded payload")}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
              >
                <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Copy Payload</span>
              </button>
              <button
                type="button"
                onClick={() => openInQrStudio(scanResult.value)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0F0F0F] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#242424] active:scale-95 dark:bg-white dark:text-[#0F0F0F]"
              >
                <span>Open in QR Codes</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
          </>
        ) : scanResult?.error ? (
          <StatusNotice variant="warning" title="No code found" message={scanResult.error} />
        ) : (
          <p className="rounded-xl bg-[var(--surface-subtle)] p-4 text-xs text-[var(--text-secondary)]">
            Upload or paste an image on the left to decode its QR or barcode payload locally.
          </p>
        )}
      </section>
    </div>
  );
}
