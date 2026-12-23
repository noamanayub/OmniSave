import { useMemo, useState } from "react";
import {
  Copy,
  Download,
  FileCode2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ScanLine,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";

import type { PageTab } from "../../shared/components/PageTabs";
import { StatusNotice } from "../../shared/components/StatusNotice";
import {
  buildHtmlRedirector,
  buildJsonRedirects,
  buildLinearDynamicValue,
  buildNetlifyRedirects,
  buildShortLink,
  buildTargetUrlWithUtm,
  buildVercelRedirects,
  generateShortSlug,
  sanitizeSlug,
} from "./dynamicStore";
import type { DynamicBarcodeTab } from "./barcodeTypes";
import { BarcodeDesignInspector } from "./BarcodeDesignInspector";
import { BarcodePreviewStage } from "./BarcodePreviewStage";
import type { BarcodeStudioState } from "./useBarcodeStudio";

export const DYNAMIC_BARCODE_TABS: PageTab<DynamicBarcodeTab>[] = [
  { id: "manage", label: "Dynamic Codes", icon: ScanLine, color: "#E11D2E" },
  { id: "utm", label: "Campaign & UTM", icon: SlidersHorizontal, color: "#134E5E" },
  { id: "deploy", label: "Redirect Export", icon: FileCode2, color: "#1E6BFF" },
];

type DeployFormat = "netlify" | "vercel" | "json" | "html";

const DEPLOY_META: Array<{ id: DeployFormat; label: string; filename: string }> = [
  { id: "netlify", label: "Netlify / Cloudflare", filename: "_redirects" },
  { id: "vercel", label: "Vercel", filename: "vercel.json" },
  { id: "json", label: "JSON Manifest", filename: "redirects.json" },
  { id: "html", label: "Standalone HTML", filename: "index.html" },
];

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
      />
    </label>
  );
}

export function DynamicBarcodesView({ studio }: { studio: BarcodeStudioState }) {
  const {
    dynamicTab,
    dynamicRecords,
    selectedDynamic,
    setSelectedDynamicId,
    updateDynamicRecord,
    addDynamicRecord,
    duplicateDynamicRecord,
    deleteDynamicRecord,
    handleCopyText,
    handleSaveRedirectFile,
  } = studio;

  const [deployFormat, setDeployFormat] = useState<DeployFormat>("netlify");

  const deployContent = useMemo(() => {
    switch (deployFormat) {
      case "netlify":
        return buildNetlifyRedirects(dynamicRecords);
      case "vercel":
        return buildVercelRedirects(dynamicRecords);
      case "json":
        return buildJsonRedirects(dynamicRecords);
      case "html":
        return buildHtmlRedirector(dynamicRecords);
    }
  }, [deployFormat, dynamicRecords]);

  const activeDeployMeta =
    DEPLOY_META.find((m) => m.id === deployFormat) ?? DEPLOY_META[0];

  if (!selectedDynamic) {
    return null;
  }

  const shortLink = buildShortLink(selectedDynamic);
  const encodedLabel =
    selectedDynamic.kind === "qr" ? shortLink : buildLinearDynamicValue(selectedDynamic);
  const resolvedTarget = buildTargetUrlWithUtm(selectedDynamic);

  if (dynamicTab === "utm") {
    return (
      <div className="grid grid-cols-1 gap-4 pb-6 xl:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
          <div>
            <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Campaign UTM Parameters
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Editing parameters for {selectedDynamic.name} updates the redirect target without changing the printed barcode.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field
              label="utm_source"
              value={selectedDynamic.utm.source}
              onChange={(v) =>
                updateDynamicRecord(selectedDynamic.id, {
                  utm: { ...selectedDynamic.utm, source: v },
                })
              }
              placeholder="qr_print"
            />
            <Field
              label="utm_medium"
              value={selectedDynamic.utm.medium}
              onChange={(v) =>
                updateDynamicRecord(selectedDynamic.id, {
                  utm: { ...selectedDynamic.utm, medium: v },
                })
              }
              placeholder="poster"
            />
            <Field
              label="utm_campaign"
              value={selectedDynamic.utm.campaign}
              onChange={(v) =>
                updateDynamicRecord(selectedDynamic.id, {
                  utm: { ...selectedDynamic.utm, campaign: v },
                })
              }
              placeholder="summer_launch"
            />
            <Field
              label="utm_term"
              value={selectedDynamic.utm.term}
              onChange={(v) =>
                updateDynamicRecord(selectedDynamic.id, {
                  utm: { ...selectedDynamic.utm, term: v },
                })
              }
              placeholder="optional"
            />
            <div className="sm:col-span-2">
              <Field
                label="utm_content"
                value={selectedDynamic.utm.content}
                onChange={(v) =>
                  updateDynamicRecord(selectedDynamic.id, {
                    utm: { ...selectedDynamic.utm, content: v },
                  })
                }
                placeholder="optional variant label"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
            <Field
              label="Expiration Date (Optional)"
              value={selectedDynamic.expiresAt}
              onChange={(v) => updateDynamicRecord(selectedDynamic.id, { expiresAt: v })}
              type="date"
            />
            <Field
              label="Fallback URL (Paused / Expired)"
              value={selectedDynamic.fallbackUrl}
              onChange={(v) => updateDynamicRecord(selectedDynamic.id, { fallbackUrl: v })}
              placeholder="https://example.com/ended"
            />
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Resolved Destination URL
            </h3>
            <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--text-primary)] tabular-nums">
              {selectedDynamic.testScans} test scans
            </span>
          </div>

          <div className="min-h-[100px] break-all rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
            {resolvedTarget || "Enter a destination URL on the Dynamic Codes tab."}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleCopyText(resolvedTarget, "Destination URL")}
              disabled={!resolvedTarget}
              className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] disabled:opacity-50"
            >
              <Copy className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Copy Target URL</span>
            </button>
            <button
              type="button"
              onClick={() =>
                updateDynamicRecord(selectedDynamic.id, {
                  testScans: selectedDynamic.testScans + 1,
                })
              }
              className="flex items-center justify-center gap-1.5 rounded-full bg-[#0F0F0F] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#242424] active:scale-95 dark:bg-white dark:text-[#0F0F0F]"
            >
              <ScanLine className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Simulate Scan</span>
            </button>
          </div>

          <StatusNotice
            variant="info"
            layout="compact"
            message={`Short link ${shortLink} resolves to this destination when deployed via the Redirect Export tab.`}
          />
        </section>
      </div>
    );
  }

  if (dynamicTab === "deploy") {
    return (
      <div className="flex flex-col gap-4 pb-6">
        <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Self-Hostable Dynamic Redirect Routes
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Host this file on Netlify, Cloudflare Pages, Vercel, or any static web server so your printed dynamic barcodes redirect live.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleCopyText(deployContent, activeDeployMeta.filename)}
                className="flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-3 py-1.5 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
              >
                <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Copy Config</span>
              </button>
              <button
                type="button"
                onClick={() => handleSaveRedirectFile(activeDeployMeta.filename, deployContent)}
                className="flex items-center gap-1.5 rounded-full bg-[#0F0F0F] px-3.5 py-1.5 text-[10.5px] font-bold text-white transition hover:bg-[#242424] active:scale-95 dark:bg-white dark:text-[#0F0F0F]"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Save {activeDeployMeta.filename}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {DEPLOY_META.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDeployFormat(item.id)}
                className={`rounded-full px-3 py-1 text-[10.5px] font-bold transition ${
                  deployFormat === item.id
                    ? "bg-[#0F0F0F] text-white dark:bg-white dark:text-[#0F0F0F]"
                    : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <pre className="max-h-[420px] overflow-auto whitespace-pre rounded-xl bg-[#0F172A] p-4 font-mono text-[11.5px] leading-relaxed text-slate-100">
            {deployContent}
          </pre>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      <section className="flex flex-col gap-2.5 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Saved Dynamic Registry
            </h3>
            <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[9.5px] font-bold text-[var(--text-secondary)] tabular-nums">
              {dynamicRecords.length}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => addDynamicRecord("qr")}
              className="flex items-center gap-1 rounded-full bg-[#0F0F0F] px-3 py-1 text-[10.5px] font-bold text-white transition hover:bg-[#242424] active:scale-95 dark:bg-white dark:text-[#0F0F0F]"
            >
              <Plus className="h-3 w-3" strokeWidth={2.4} />
              <span>New QR</span>
            </button>
            <button
              type="button"
              onClick={() => addDynamicRecord("linear")}
              className="flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
            >
              <Plus className="h-3 w-3" strokeWidth={2.4} />
              <span>New 1D</span>
            </button>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {dynamicRecords.map((rec) => {
            const active = rec.id === selectedDynamic.id;
            return (
              <button
                key={rec.id}
                type="button"
                onClick={() => setSelectedDynamicId(rec.id)}
                className={`flex min-w-[180px] shrink-0 flex-col items-start gap-1 rounded-2xl px-3 py-2.5 text-left transition active:scale-[0.98] ${
                  active
                    ? "bg-[var(--accent-soft)] ring-2 ring-[var(--accent)]"
                    : "bg-[var(--surface-subtle)] hover:ring-1 hover:ring-[var(--accent)]/35"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                    {rec.name}
                  </span>
                  <span className="rounded-full bg-[var(--surface-card)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--text-secondary)]">
                    {rec.kind === "qr" ? "QR" : "1D"}
                  </span>
                </div>
                <div className="flex w-full items-center justify-between gap-2 text-[10px]">
                  <span className="truncate font-mono text-[var(--text-secondary)]">
                    /{rec.slug}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-bold uppercase ${
                      rec.status === "active"
                        ? "bg-emerald-500/14 text-emerald-700 dark:text-emerald-300"
                        : "bg-amber-500/18 text-amber-800 dark:text-amber-300"
                    }`}
                  >
                    {rec.status}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_370px]">
        <div className="flex flex-col gap-4">
          <BarcodePreviewStage
            studio={studio}
            badgeLabel={`Dynamic ${selectedDynamic.kind === "qr" ? "QR" : "CODE 128"}`}
            payloadLabel={encodedLabel}
          />

          <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Dynamic Target Settings
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateDynamicRecord(selectedDynamic.id, {
                      status: selectedDynamic.status === "active" ? "paused" : "active",
                    })
                  }
                  className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                    selectedDynamic.status === "active"
                      ? "bg-emerald-500/14 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/18 text-amber-800 dark:text-amber-300"
                  }`}
                >
                  {selectedDynamic.status === "active" ? (
                    <>
                      <Pause className="h-3 w-3" strokeWidth={2.2} />
                      <span>Active</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3" strokeWidth={2.2} />
                      <span>Paused</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Duplicate dynamic barcode"
                  onClick={() => duplicateDynamicRecord(selectedDynamic.id)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-primary)] hover:text-[var(--accent)]"
                >
                  <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  aria-label="Delete dynamic barcode"
                  onClick={() => deleteDynamicRecord(selectedDynamic.id)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Field
                label="Code Name"
                value={selectedDynamic.name}
                onChange={(v) => updateDynamicRecord(selectedDynamic.id, { name: v })}
              />
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  Code Type
                </span>
                <select
                  value={selectedDynamic.kind}
                  onChange={(e) =>
                    updateDynamicRecord(selectedDynamic.id, {
                      kind: e.target.value as "qr" | "linear",
                    })
                  }
                  className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none"
                >
                  <option value="qr">Dynamic QR Code</option>
                  <option value="linear">Dynamic 1D Barcode (CODE 128)</option>
                </select>
              </label>

              <Field
                label="Short Link Domain"
                value={selectedDynamic.baseUrl}
                onChange={(v) => updateDynamicRecord(selectedDynamic.id, { baseUrl: v })}
                placeholder="https://go.yourdomain.com"
              />
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  Permanent Slug
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={selectedDynamic.slug}
                    onChange={(e) =>
                      updateDynamicRecord(selectedDynamic.id, {
                        slug: sanitizeSlug(e.target.value),
                      })
                    }
                    className="min-w-0 flex-1 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Generate random slug"
                    onClick={() =>
                      updateDynamicRecord(selectedDynamic.id, { slug: generateShortSlug(6) })
                    }
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-subtle)] text-[var(--text-primary)] hover:text-[var(--accent)]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                </div>
              </label>
            </div>

            <Field
              label="Editable Destination URL"
              value={selectedDynamic.destinationUrl}
              onChange={(v) => updateDynamicRecord(selectedDynamic.id, { destinationUrl: v })}
              placeholder="https://your-destination.com/page"
              type="url"
            />

            <StatusNotice
              variant="info"
              layout="compact"
              message="Changing the Destination URL keeps the printed barcode pattern identical. Deploy updated routes from the Redirect Export tab."
            />
          </section>
        </div>

        <BarcodeDesignInspector studio={studio} />
      </div>
    </div>
  );
}
