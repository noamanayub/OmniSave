import { useMemo } from "react";
import { Calendar, Layers, QrCode } from "lucide-react";

import type { PageTab } from "../../shared/components/PageTabs";
import { StatusNotice } from "../../shared/components/StatusNotice";
import { buildBarcodeSvg, svgToDataUri } from "./barcodeRenderer";
import type { QrPayloadKind, QrStudioTab, QrTemplateKind } from "./barcodeTypes";
import { BarcodeDesignInspector } from "./BarcodeDesignInspector";
import { BarcodePreviewStage } from "./BarcodePreviewStage";
import type { BarcodeStudioState } from "./useBarcodeStudio";

export const QR_STUDIO_TABS: PageTab<QrStudioTab>[] = [
  { id: "standard", label: "Standard QR", icon: QrCode, color: "#134E5E" },
  { id: "templates", label: "Smart Templates", icon: Calendar, color: "#D62976" },
  { id: "batch", label: "Batch QR", icon: Layers, color: "#1E6BFF" },
];

const QR_KINDS: Array<{ id: QrPayloadKind; label: string }> = [
  { id: "url", label: "URL" },
  { id: "text", label: "Text" },
  { id: "wifi", label: "Wi-Fi" },
  { id: "vcard", label: "vCard" },
  { id: "email", label: "Email" },
  { id: "phone", label: "Phone" },
  { id: "sms", label: "SMS" },
  { id: "geo", label: "Geo" },
];

const QR_TEMPLATES: Array<{ id: QrTemplateKind; label: string; hint: string }> = [
  {
    id: "event",
    label: "Calendar Event",
    hint: "Encodes an iCalendar (.ics) VEVENT that phones add straight to Calendar.",
  },
  {
    id: "whatsapp",
    label: "WhatsApp Chat",
    hint: "Opens a direct WhatsApp chat with a prefilled message.",
  },
  {
    id: "gs1",
    label: "GS1 Digital Link",
    hint: "Next-gen retail URI combining GTIN, optional lot/batch, and serial number.",
  },
  {
    id: "sepa",
    label: "SEPA Payment",
    hint: "EPC069-12 bank transfer QR code for European banking apps.",
  },
];

const QUICK_LINKS = [
  { label: "Arise Ability YouTube", url: "https://www.youtube.com/@AriseAbility" },
  { label: "Noaman Ayub LinkedIn", url: "https://www.linkedin.com/in/noamanayub/" },
  { label: "Arise Ability Instagram", url: "https://www.instagram.com/ariseabilityofficial/" },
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

export function QrCodesView({ studio }: { studio: BarcodeStudioState }) {
  const {
    qrTab,
    qrKind,
    setQrKind,
    qrFields,
    setQrFields,
    qrTemplateKind,
    setQrTemplateKind,
    qrTemplateFields,
    setQrTemplateFields,
    qrBatchInput,
    setQrBatchInput,
    activePayload,
    activeDesign,
  } = studio;

  const updateField = <K extends keyof typeof qrFields>(
    key: K,
    value: (typeof qrFields)[K],
  ) => {
    setQrFields((prev) => ({ ...prev, [key]: value }));
  };

  const updateTemplate = <K extends keyof typeof qrTemplateFields>(
    key: K,
    value: (typeof qrTemplateFields)[K],
  ) => {
    setQrTemplateFields((prev) => ({ ...prev, [key]: value }));
  };

  const batchLines = useMemo(
    () =>
      qrBatchInput
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 100),
    [qrBatchInput],
  );

  const batchPreviews = useMemo(() => {
    if (qrTab !== "batch") return [];
    return batchLines.slice(0, 12).map((line, idx) => {
      const built = buildBarcodeSvg("qr", line, "CODE128", activeDesign, `qbp${idx}`);
      return {
        key: `${idx}-${line.slice(0, 16)}`,
        line,
        valid: built.valid,
        uri: built.valid ? svgToDataUri(built.svgString) : "",
      };
    });
  }, [qrTab, batchLines, activeDesign]);

  if (qrTab === "batch") {
    return (
      <div className="grid grid-cols-1 gap-4 pb-6 xl:grid-cols-[minmax(0,1fr)_370px]">
        <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Batch QR Entries (One Per Line)
            </h3>
            <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)] tabular-nums">
              {batchLines.length} / 100
            </span>
          </div>

          <textarea
            value={qrBatchInput}
            onChange={(e) => setQrBatchInput(e.target.value)}
            rows={7}
            placeholder="Paste up to 100 URLs or text strings (one per line)..."
            className="w-full resize-y rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:font-sans placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
          />

          <StatusNotice
            variant="info"
            layout="compact"
            message="All QR codes share the design on the right. Click Export ZIP in the right sidebar to save them all."
          />

          <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3 md:grid-cols-4">
            {batchPreviews.map((item) => (
              <div
                key={item.key}
                className="flex flex-col items-center gap-1.5 rounded-2xl bg-[var(--surface-subtle)] p-2.5"
              >
                {item.valid ? (
                  <img
                    src={item.uri}
                    alt={item.line}
                    className="mx-auto h-28 w-full rounded-xl bg-white object-contain p-1.5"
                  />
                ) : (
                  <div className="flex h-28 w-full items-center justify-center rounded-xl bg-amber-500/12 p-2 text-center text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                    Invalid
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

  const templateMeta =
    QR_TEMPLATES.find((t) => t.id === qrTemplateKind) ?? QR_TEMPLATES[0];

  return (
    <div className="grid grid-cols-1 gap-4 pb-6 xl:grid-cols-[minmax(0,1fr)_370px]">
      <div className="flex flex-col gap-4">
        <BarcodePreviewStage
          studio={studio}
          badgeLabel={
            qrTab === "templates" ? templateMeta.label : `QR ${qrKind.toUpperCase()}`
          }
          payloadLabel={studio.renderResult.displayValue || activePayload}
        />

        {qrTab === "standard" ? (
          <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                QR Content Type
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {QR_KINDS.map((kind) => (
                  <button
                    key={kind.id}
                    type="button"
                    onClick={() => setQrKind(kind.id)}
                    className={`rounded-full px-3 py-1 text-[10.5px] font-bold transition active:scale-95 ${
                      qrKind === kind.id
                        ? "bg-[#0F0F0F] text-white dark:bg-white dark:text-[#0F0F0F]"
                        : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                    }`}
                  >
                    {kind.label}
                  </button>
                ))}
              </div>
            </div>

            {qrKind === "url" && (
              <div className="flex flex-col gap-2">
                <Field
                  label="Website URL"
                  value={qrFields.url}
                  onChange={(v) => updateField("url", v)}
                  placeholder="https://example.com"
                  type="url"
                />
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_LINKS.map((link) => (
                    <button
                      key={link.url}
                      type="button"
                      onClick={() => updateField("url", link.url)}
                      className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-[10px] font-bold text-[var(--text-secondary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                    >
                      {link.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {qrKind === "text" && (
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  Plain Text Message
                </span>
                <textarea
                  value={qrFields.text}
                  onChange={(e) => updateField("text", e.target.value)}
                  rows={3}
                  placeholder="Enter any message or note..."
                  className="w-full resize-y rounded-xl bg-[var(--surface-subtle)] p-3 text-xs text-[var(--text-primary)] outline-none ring-1 ring-transparent transition focus:ring-[var(--accent)]/40"
                />
              </label>
            )}

            {qrKind === "wifi" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field
                  label="Network Name (SSID)"
                  value={qrFields.wifiSsid}
                  onChange={(v) => updateField("wifiSsid", v)}
                />
                <Field
                  label="Password"
                  value={qrFields.wifiPassword}
                  onChange={(v) => updateField("wifiPassword", v)}
                />
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                    Security
                  </span>
                  <select
                    value={qrFields.wifiEncryption}
                    onChange={(e) =>
                      updateField("wifiEncryption", e.target.value as "WPA" | "WEP" | "nopass")
                    }
                    className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none"
                  >
                    <option value="WPA">WPA / WPA2 / WPA3</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">Open (No Password)</option>
                  </select>
                </label>
                <label className="flex cursor-pointer items-center justify-between self-end rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                  <span>Hidden Network</span>
                  <input
                    type="checkbox"
                    checked={qrFields.wifiHidden}
                    onChange={(e) => updateField("wifiHidden", e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--accent)]"
                  />
                </label>
              </div>
            )}

            {qrKind === "vcard" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field
                  label="First Name"
                  value={qrFields.vcardFirst}
                  onChange={(v) => updateField("vcardFirst", v)}
                />
                <Field
                  label="Last Name"
                  value={qrFields.vcardLast}
                  onChange={(v) => updateField("vcardLast", v)}
                />
                <Field
                  label="Organization"
                  value={qrFields.vcardOrg}
                  onChange={(v) => updateField("vcardOrg", v)}
                />
                <Field
                  label="Job Title"
                  value={qrFields.vcardTitle}
                  onChange={(v) => updateField("vcardTitle", v)}
                />
                <Field
                  label="Phone"
                  value={qrFields.vcardPhone}
                  onChange={(v) => updateField("vcardPhone", v)}
                />
                <Field
                  label="Email"
                  value={qrFields.vcardEmail}
                  onChange={(v) => updateField("vcardEmail", v)}
                />
                <div className="sm:col-span-2">
                  <Field
                    label="Website"
                    value={qrFields.vcardWebsite}
                    onChange={(v) => updateField("vcardWebsite", v)}
                  />
                </div>
              </div>
            )}

            {qrKind === "email" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field
                  label="Recipient Email"
                  value={qrFields.emailTo}
                  onChange={(v) => updateField("emailTo", v)}
                />
                <Field
                  label="Subject"
                  value={qrFields.emailSubject}
                  onChange={(v) => updateField("emailSubject", v)}
                />
                <div className="sm:col-span-2">
                  <Field
                    label="Message Body"
                    value={qrFields.emailBody}
                    onChange={(v) => updateField("emailBody", v)}
                  />
                </div>
              </div>
            )}

            {qrKind === "phone" && (
              <Field
                label="Phone Number"
                value={qrFields.phone}
                onChange={(v) => updateField("phone", v)}
                placeholder="+15550199"
              />
            )}

            {qrKind === "sms" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field
                  label="Phone Number"
                  value={qrFields.smsTo}
                  onChange={(v) => updateField("smsTo", v)}
                />
                <Field
                  label="SMS Message"
                  value={qrFields.smsBody}
                  onChange={(v) => updateField("smsBody", v)}
                />
              </div>
            )}

            {qrKind === "geo" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field
                  label="Latitude"
                  value={qrFields.geoLat}
                  onChange={(v) => updateField("geoLat", v)}
                />
                <Field
                  label="Longitude"
                  value={qrFields.geoLng}
                  onChange={(v) => updateField("geoLng", v)}
                />
              </div>
            )}
          </section>
        ) : (
          <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Smart QR Template
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {QR_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setQrTemplateKind(tpl.id)}
                    className={`rounded-full px-3 py-1 text-[10.5px] font-bold transition active:scale-95 ${
                      qrTemplateKind === tpl.id
                        ? "bg-[#0F0F0F] text-white dark:bg-white dark:text-[#0F0F0F]"
                        : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-xs text-[var(--text-secondary)]">{templateMeta.hint}</p>

            {qrTemplateKind === "event" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Field
                    label="Event Title"
                    value={qrTemplateFields.eventTitle}
                    onChange={(v) => updateTemplate("eventTitle", v)}
                  />
                </div>
                <Field
                  label="Start Date & Time"
                  value={qrTemplateFields.eventStart}
                  onChange={(v) => updateTemplate("eventStart", v)}
                  type="datetime-local"
                />
                <Field
                  label="End Date & Time"
                  value={qrTemplateFields.eventEnd}
                  onChange={(v) => updateTemplate("eventEnd", v)}
                  type="datetime-local"
                />
                <Field
                  label="Location"
                  value={qrTemplateFields.eventLocation}
                  onChange={(v) => updateTemplate("eventLocation", v)}
                />
                <Field
                  label="Notes"
                  value={qrTemplateFields.eventNotes}
                  onChange={(v) => updateTemplate("eventNotes", v)}
                />
              </div>
            )}

            {qrTemplateKind === "whatsapp" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field
                  label="Phone (Country Code + Digits)"
                  value={qrTemplateFields.waPhone}
                  onChange={(v) => updateTemplate("waPhone", v)}
                  placeholder="15550199"
                />
                <Field
                  label="Prefilled Message"
                  value={qrTemplateFields.waMessage}
                  onChange={(v) => updateTemplate("waMessage", v)}
                />
              </div>
            )}

            {qrTemplateKind === "gs1" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field
                  label="Resolver Domain"
                  value={qrTemplateFields.gs1Domain}
                  onChange={(v) => updateTemplate("gs1Domain", v)}
                />
                <Field
                  label="GTIN-14 (/01/)"
                  value={qrTemplateFields.gs1Gtin}
                  onChange={(v) => updateTemplate("gs1Gtin", v)}
                />
                <Field
                  label="Lot / Batch (/10/)"
                  value={qrTemplateFields.gs1Lot}
                  onChange={(v) => updateTemplate("gs1Lot", v)}
                />
                <Field
                  label="Serial Number (/21/)"
                  value={qrTemplateFields.gs1Serial}
                  onChange={(v) => updateTemplate("gs1Serial", v)}
                />
              </div>
            )}

            {qrTemplateKind === "sepa" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field
                  label="Recipient Name"
                  value={qrTemplateFields.sepaName}
                  onChange={(v) => updateTemplate("sepaName", v)}
                />
                <Field
                  label="IBAN"
                  value={qrTemplateFields.sepaIban}
                  onChange={(v) => updateTemplate("sepaIban", v)}
                />
                <Field
                  label="BIC / SWIFT"
                  value={qrTemplateFields.sepaBic}
                  onChange={(v) => updateTemplate("sepaBic", v)}
                />
                <Field
                  label="Amount (EUR)"
                  value={qrTemplateFields.sepaAmount}
                  onChange={(v) => updateTemplate("sepaAmount", v)}
                />
                <div className="sm:col-span-2">
                  <Field
                    label="Payment Reference"
                    value={qrTemplateFields.sepaReference}
                    onChange={(v) => updateTemplate("sepaReference", v)}
                  />
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      <BarcodeDesignInspector studio={studio} />
    </div>
  );
}
