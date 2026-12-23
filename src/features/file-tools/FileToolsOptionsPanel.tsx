import type { ReactNode } from "react";
import { ArrowRight, FolderOpen, ImagePlus, RefreshCw, Square, Trash2, Undo2 } from "lucide-react";

import { StatusNotice } from "../../shared/components/StatusNotice";
import { ActionButton, DownloadButton, OptionPicker, Section, TextActions } from "../../shared/components/StudioKit";
import type { DownloadJobItem } from "../../shared/types/media";
import { formatFileSize } from "../../shared/utils/formatters";
import { FONTS, POSITIONS, type ToolOptions } from "./tools";
import type { FileToolsState } from "./useFileTools";

const FIELD =
  "w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40";
const SMALL_BUTTON =
  "flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95";

const COMBINED = ["merge", "organize", "compare", "images_to_pdf", "scan_to_pdf"];

const choices = (...pairs: [string, string][]) => pairs.map(([id, label]) => ({ id, label }));
const POSITION_CHOICES = POSITIONS.map((id) => {
  const name = id === "middle-center" ? "center" : id.replace("middle-", "").replace("-center", "").replace("-", " ");
  return { id, label: name[0].toUpperCase() + name.slice(1) };
});

/** Right-panel controls for every file tool: the action, then its results to download, plus the options of the open tab. */
export function FileToolsOptionsPanel({ ft, latestJob }: { ft: FileToolsState; latestJob?: DownloadJobItem }) {
  const { tool, opts, setOpt, files } = ft;

  const pick = <K extends keyof ToolOptions>(
    title: string,
    key: K,
    options: { id: string; label: string }[],
    columns?: 2 | 3 | 4,
  ) => (
    <OptionPicker
      title={title}
      value={String(opts[key])}
      options={options}
      columns={columns}
      onChange={(id) => setOpt(key, (typeof opts[key] === "number" ? Number(id) : id) as ToolOptions[K])}
    />
  );

  const slider = (title: string, key: "percent" | "opacity" | "size" | "wmSize" | "numberSize" | "margin", min: number, max: number, unit: string, hint?: string) => (
    <Section title={title}>
      <div className="flex items-center gap-3">
        <input
          type="range"
          aria-label={title}
          min={min}
          max={max}
          value={opts[key]}
          onChange={(e) => setOpt(key, Number(e.target.value))}
          className="w-full accent-[var(--accent)]"
        />
        <span className="w-12 shrink-0 text-right text-xs font-bold text-[var(--accent)] tabular-nums">
          {opts[key]}{unit}
        </span>
      </div>
      {hint && <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">{hint}</p>}
    </Section>
  );

  const toggle = (label: string, key: "flatten" | "cleanScan" | "tilt", hint?: string) => (
    <Section>
      <label className="flex cursor-pointer items-start gap-2.5 text-xs font-semibold text-[var(--text-primary)]">
        <input
          type="checkbox"
          checked={opts[key]}
          onChange={(e) => setOpt(key, e.target.checked)}
          className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
        />
        <span>
          {label}
          {hint && <span className="mt-1 block text-[11px] font-medium leading-relaxed text-[var(--text-secondary)]">{hint}</span>}
        </span>
      </label>
    </Section>
  );

  const input = (title: string, key: "splitRanges" | "password" | "wmText" | "fieldLabel" | "fieldOptions", placeholder: string) => (
    <Section title={title}>
      <input
        type={key === "password" ? "password" : "text"}
        aria-label={title}
        autoComplete="off"
        value={opts[key]}
        onChange={(e) => setOpt(key, e.target.value)}
        placeholder={placeholder}
        className={FIELD}
      />
    </Section>
  );

  const number = (title: string, key: "splitEvery" | "numberStart") => (
    <Section title={title}>
      <input
        type="number"
        aria-label={title}
        min={1}
        value={opts[key]}
        onChange={(e) => setOpt(key, Math.max(1, Math.floor(Number(e.target.value)) || 1))}
        className={FIELD}
      />
    </Section>
  );

  const color = (key: "color" | "wmColor") => (
    <Section title="Color">
      <input
        type="color"
        aria-label="Color"
        value={opts[key]}
        onChange={(e) => setOpt(key, e.target.value)}
        className="h-9 w-full cursor-pointer rounded-xl bg-[var(--surface-subtle)] p-1"
      />
    </Section>
  );

  const picture = (
    <Section title="Picture">
      {opts.picture && (
        <img src={opts.picture} alt="Chosen picture" className="mb-2 max-h-24 w-full rounded-xl bg-white object-contain p-1" />
      )}
      <button type="button" onClick={ft.choosePicture} className={SMALL_BUTTON}>
        <ImagePlus className="h-3.5 w-3.5" strokeWidth={2} />
        <span>{opts.picture ? "Change Picture" : "Choose Picture"}</span>
      </button>
    </Section>
  );

  const placed = tool.id === "forms" ? ft.newFields.map((f) => ({ ...f, name: f.label })) : ft.marks.map((m) => ({ ...m, name: m.kind === "text" ? m.text : { image: "Picture", box: "Box", circle: "Circle", highlight: "Highlight", cover: "Hidden area", pen: "Drawing" }[m.kind] }));
  const placedList = placed.length > 0 && tool.id !== "crop" && (
    <Section title={`Added (${placed.length})`}>
      <div className="flex flex-col gap-1.5">
        {placed.map((m) => (
          <div key={m.id} className="flex items-center gap-2 rounded-xl bg-[var(--surface-subtle)] py-1 pl-3 pr-1 text-xs text-[var(--text-primary)]">
            <span className="min-w-0 flex-1 truncate font-semibold">{m.name}</span>
            <span className="shrink-0 text-[10.5px] text-[var(--text-secondary)]">Page {m.page + 1}</span>
            <button
              type="button"
              onClick={() => ft.removeMark(m.id)}
              aria-label={`Remove ${m.name}`}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-red-500/10 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>
        ))}
      </div>
    </Section>
  );

  const markOptions = (kinds: [string, string][]) => (
    <>
      {pick("Add to Page", "markKind", choices(...kinds, ["move", "Move"]), 3)}
      {opts.markKind === "image" && picture}
      {(opts.markKind === "text" || opts.markKind === "move") && (
        <>
          <Section title="Text">
            <textarea
              aria-label="Text"
              rows={2}
              value={opts.text}
              onChange={(e) => setOpt("text", e.target.value)}
              placeholder={tool.id === "sign" ? "Type your name..." : "Type your text..."}
              className={`${FIELD} resize-y`}
            />
          </Section>
          {pick("Font", tool.id === "sign" ? "signFont" : "font", FONTS, 4)}
          {slider("Text Size", "size", 6, 96, " pt")}
        </>
      )}
      {opts.markKind !== "image" && color("color")}
      {placedList}
    </>
  );

  const aiModel = ft.models.length > 0 ? (
    pick("AI Model", "model", ft.models.map((id) => ({ id, label: id })), 2)
  ) : (
    <Section title="AI Model">
      <button type="button" onClick={ft.loadModels} className={SMALL_BUTTON}>
        <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
        <span>Look for Models</span>
      </button>
    </Section>
  );

  const compress = slider("Make Smaller By", "percent", 10, 90, "%", "The file ends up as close to this as its contents allow.");

  const options: Partial<Record<typeof tool.id, ReactNode>> = {
    compress_pdf: (
      <>
        {compress}
        {toggle("Maximum compression", "flatten", "Turns pages into pictures if needed to reach the size. Text can no longer be selected.")}
      </>
    ),
    compress_image: (
      <>
        {compress}
        {pick("Save As", "imageOut", choices(["auto", "Auto"], ["jpg", "JPG"], ["webp", "WEBP"]), 3)}
      </>
    ),
    compress_video: compress,
    from_pdf: (
      <>
        {pick("Convert To", "convertTo", choices(["docx", "Word"], ["pptx", "PowerPoint"], ["xlsx", "Excel"], ["jpg", "JPG"], ["png", "PNG"], ["webp", "WEBP"], ["md", "Markdown"], ["pdfa", "PDF/A"], ["pictures", "Pictures"]), 3)}
        {opts.convertTo === "pdfa" && <StatusNotice layout="compact" message="Pages are stored as pictures so the archive looks the same forever. Text cannot be selected." />}
        {opts.convertTo === "pictures" && <StatusNotice layout="compact" message="Saves the photos inside the PDF, not whole pages." />}
      </>
    ),
    images_to_pdf: (
      <>
        {pick("Page Size", "paper", choices(["a4", "A4"], ["letter", "Letter"], ["fit", "Fit"]), 3)}
        {opts.paper !== "fit" && pick("Orientation", "orientation", choices(["auto", "Auto"], ["portrait", "Portrait"], ["landscape", "Landscape"]), 3)}
        {slider("Margin", "margin", 0, 80, " pt")}
      </>
    ),
    scan_to_pdf: (
      <>
        {toggle("Clean up scans", "cleanScan", "Makes the paper white and the writing darker.")}
        {pick("Page Size", "paper", choices(["a4", "A4"], ["letter", "Letter"], ["fit", "Fit"]), 3)}
      </>
    ),
    split: (
      <>
        {pick("Split By", "splitMode", choices(["each", "Each Page"], ["every", "Every Few"], ["ranges", "Ranges"]), 3)}
        {opts.splitMode === "every" && number("Pages per File", "splitEvery")}
        {opts.splitMode === "ranges" && input("Page Ranges", "splitRanges", "1-3, 5, 8-10")}
      </>
    ),
    rotate: pick("Turn", "angle", choices(["90", "Right"], ["180", "Half"], ["270", "Left"]), 3),
    edit: markOptions([["text", "Text"], ["image", "Picture"], ["pen", "Draw"], ["box", "Box"], ["circle", "Circle"], ["highlight", "Highlight"], ["cover", "Fill"]]),
    sign: markOptions([["pen", "Draw"], ["text", "Type"], ["image", "Picture"]]),
    watermark: (
      <>
        {pick("Watermark", "wmKind", choices(["text", "Text"], ["image", "Picture"]), 2)}
        {opts.wmKind === "text" ? (
          <>
            {input("Text", "wmText", "CONFIDENTIAL")}
            {pick("Font", "font", FONTS, 4)}
            {slider("Text Size", "wmSize", 12, 144, " pt")}
            {color("wmColor")}
          </>
        ) : (
          picture
        )}
        {slider("Opacity", "opacity", 5, 100, "%")}
        {toggle("Diagonal", "tilt")}
        {pick("Position", "wmPosition", POSITION_CHOICES, 3)}
      </>
    ),
    page_numbers: (
      <>
        {pick("Style", "numberStyle", choices(["plain", "1"], ["page", "Page 1"], ["total", "Page 1 of 9"]), 3)}
        {pick("Position", "numberPosition", POSITION_CHOICES.filter((p) => !p.id.startsWith("middle")), 3)}
        {number("Start At", "numberStart")}
        {pick("Font", "font", FONTS, 4)}
        {slider("Text Size", "numberSize", 6, 36, " pt")}
        {color("color")}
      </>
    ),
    crop: (
      <OptionPicker
        title="Apply To"
        value={opts.cropAll ? "all" : "one"}
        options={choices(["all", "All Pages"], ["one", "This Page"])}
        columns={2}
        onChange={(id) => setOpt("cropAll", id === "all")}
      />
    ),
    redact: (
      <>
        <StatusNotice layout="compact" variant="warning" message="Pages with hidden areas are saved as pictures so the details cannot be recovered." />
        {placedList}
      </>
    ),
    forms: (
      <>
        {pick("New Field", "fieldType", choices(["text", "Text"], ["check", "Checkbox"], ["radio", "Choice"], ["dropdown", "Dropdown"], ["list", "List"]), 3)}
        {input("Field Name", "fieldLabel", "Full name")}
        {!["text", "check"].includes(opts.fieldType) && input("Choices", "fieldOptions", "Yes, No")}
        {placedList}
      </>
    ),
    protect: input("Password", "password", "At least 4 characters"),
    unlock: input("Password", "password", "The PDF's current password"),
    ocr: pick("Language in the Scan", "language", choices(["eng", "English"], ["urd", "Urdu"], ["ara", "Arabic"], ["hin", "Hindi"], ["spa", "Spanish"], ["fra", "French"], ["deu", "German"], ["por", "Portuguese"], ["chi_sim", "Chinese"]), 3),
    summarize: (
      <>
        {aiModel}
        {pick("Length", "summary", choices(["short", "Short"], ["medium", "Medium"], ["long", "Long"]), 3)}
      </>
    ),
    translate: (
      <>
        {aiModel}
        {pick("Translate To", "translateTo", ["English", "Urdu", "Arabic", "Hindi", "Spanish", "French", "German", "Portuguese", "Chinese"].map((id) => ({ id, label: id })), 3)}
      </>
    ),
  };

  const needsModel = (tool.id === "summarize" || tool.id === "translate") && !opts.model;

  const { busy, results } = ft;
  const ready = results.length > 0;
  const batch = files.length > 1 && !COMBINED.includes(tool.id);
  const extension = results[0]?.name.split(".").pop()?.toUpperCase();

  // The center explains what to install, so options would only distract.
  if (ft.missingPack) return null;

  return (
    <div className="flex flex-col gap-3">
      {ready ? (
        <>
          <div className="animate-result-celebrate relative overflow-hidden rounded-[18px]">
            <span
              aria-hidden="true"
              className="animate-card-sheen pointer-events-none absolute inset-y-0 left-0 z-10 w-1/2 bg-gradient-to-r from-transparent via-emerald-400/20 to-transparent"
            />
            <Section title="Ready to Download">
              <div className="flex max-h-48 flex-col gap-2 overflow-y-auto">
                {results.map((r) => (
                  <div key={r.source + r.name} className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2">
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]" title={r.name}>{r.name}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--text-secondary)] tabular-nums">
                      {r.before && (
                        <>
                          <span>{formatFileSize(r.before)}</span>
                          <ArrowRight className="h-3 w-3" strokeWidth={2} aria-label="to" />
                        </>
                      )}
                      <span className="font-bold text-[var(--text-primary)]">{formatFileSize(r.size)}</span>
                    </p>
                    {(r.note || r.before) && (
                      <p className="mt-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {r.note ?? `${Math.round((1 - r.size / r.before!) * 100)}% smaller`}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </Section>
          </div>
          <DownloadButton
            key={tool.id}
            label={results.length > 1 ? `Download ${results.length} Files` : `Download ${extension}`}
            onClick={ft.download}
            latestJob={latestJob}
            isSaving={ft.isSaving}
          />
          <div className="flex gap-1.5">
            {ft.savedPath && (
              <button type="button" onClick={ft.showSaved} className={SMALL_BUTTON}>
                <FolderOpen className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Show in Folder</span>
              </button>
            )}
            {tool.id !== "web_to_pdf" && (
              <button type="button" onClick={ft.clearResults} className={SMALL_BUTTON}>
                <Undo2 className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Change Settings</span>
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          {files.length > 0 && tool.id !== "web_to_pdf" && (
            <ActionButton
              key={ft.actionStatus === "failed" ? `fail-${ft.errorPulse}` : "idle"}
              label={batch ? `${tool.action} (${files.length})` : tool.action}
              icon={tool.icon}
              busy={busy && { label: tool.busy, percent: busy.percent }}
              onClick={ft.run}
              disabled={ft.isLoading || needsModel}
              status={ft.actionStatus}
            />
          )}
          {busy && (
            <div className="flex items-center gap-2 px-1">
              <p className="min-w-0 flex-1 truncate text-[11px] font-medium text-[var(--text-secondary)]">{busy.name}</p>
              <button type="button" onClick={ft.stop} className={`${SMALL_BUTTON} !w-auto shrink-0`}>
                <Square className="h-3 w-3 fill-current" />
                <span>Stop</span>
              </button>
            </div>
          )}
          <fieldset disabled={Boolean(busy)} className="flex min-w-0 flex-col gap-3 disabled:opacity-60">
            {options[tool.id]}
          </fieldset>
        </>
      )}
      {ready && tool.id === "summarize" && <TextActions title="Summary" copyLabel="Copy" onCopy={ft.copySummary} onSave={ft.saveSummary} />}
    </div>
  );
}
