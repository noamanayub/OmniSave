import { useEffect, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowDown,
  Check,
  Copy,
  Download,
  FileText,
  Film,
  Loader2,
  LogIn,
  LogOut,
  Play,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import type { DownloadJobItem, ImageFormat } from "../types/media";
import { VenomOptionGroup } from "./VenomOptionGroup";

/** Building blocks shared by the platform studios: right-panel cards and the media grid. */

const IMAGE_FORMATS: ImageFormat[] = ["jpg", "png", "webp", "avif"];

export function Section({ title, children }: { title?: string; children: ReactNode }) {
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

type ButtonPhase = "idle" | "downloading" | "success" | "failed";

/** Main black animated download button. Give it a `key` per loaded link so its phase resets. */
export function DownloadButton({
  label,
  onClick,
  latestJob,
  isSaving,
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  latestJob?: DownloadJobItem;
  isSaving: boolean;
  disabled?: boolean;
}) {
  const [buttonPhase, setButtonPhase] = useState<ButtonPhase>("idle");
  const [trackedJobId, setTrackedJobId] = useState<string | null>(null);

  useEffect(() => {
    if (!latestJob) return;

    if (
      latestJob.status === "starting" ||
      latestJob.status === "downloading" ||
      latestJob.status === "processing"
    ) {
      setTrackedJobId(latestJob.jobId);
      setButtonPhase("downloading");
      return;
    }

    if (trackedJobId && latestJob.jobId === trackedJobId) {
      if (latestJob.status === "completed") {
        setButtonPhase("success");
        const t = window.setTimeout(() => {
          setButtonPhase("idle");
          setTrackedJobId(null);
        }, 3200);
        return () => window.clearTimeout(t);
      }
      if (latestJob.status === "failed") {
        setButtonPhase("failed");
        const t = window.setTimeout(() => {
          setButtonPhase("idle");
          setTrackedJobId(null);
        }, 3000);
        return () => window.clearTimeout(t);
      }
    } else if (trackedJobId) {
      // A newer finished job replaced the tracked one, whose own reset timer was just cleared.
      setButtonPhase("idle");
      setTrackedJobId(null);
    }
  }, [latestJob, trackedJobId]);

  const downloadPercent =
    buttonPhase === "downloading" && latestJob ? Math.round(latestJob.percent) : 0;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={buttonPhase === "downloading" || isSaving || disabled}
      className={`group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-full px-6 py-3 text-sm font-bold transition-all duration-300 active:scale-95 disabled:cursor-wait ${
        buttonPhase === "success"
          ? "bg-emerald-600 text-white shadow-[0_10px_24px_rgba(5,150,105,0.34)]"
          : buttonPhase === "failed"
            ? "animate-btn-glitch bg-red-600 text-white shadow-[0_10px_24px_rgba(220,38,38,0.34)]"
            : "bg-[#0F0F0F] text-white shadow-[0_10px_24px_rgba(15,15,15,0.26)] hover:bg-[#222222] dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200"
      }`}
    >
      {buttonPhase === "downloading" && (
        <span
          className="pointer-events-none absolute inset-y-0 left-0 bg-white/15 transition-all duration-200 dark:bg-black/15"
          style={{ width: `${Math.max(8, downloadPercent)}%` }}
        />
      )}

      <span className="relative z-10 flex items-center gap-2">
        {buttonPhase === "downloading" || isSaving ? (
          <>
            <ArrowDown className="animate-download-arrow h-[18px] w-[18px]" strokeWidth={2.4} />
            <span className="tabular-nums">
              {downloadPercent > 0 ? `Downloading ${downloadPercent}%` : "Downloading..."}
            </span>
          </>
        ) : buttonPhase === "success" ? (
          <>
            <Check className="animate-check-pop h-[18px] w-[18px]" strokeWidth={2.6} />
            <span>Success</span>
          </>
        ) : buttonPhase === "failed" ? (
          <>
            <AlertTriangle className="h-[18px] w-[18px]" strokeWidth={2.2} />
            <span>Failed</span>
          </>
        ) : (
          <>
            <Download
              className="h-[18px] w-[18px] transition-transform duration-200 group-hover:translate-y-0.5"
              strokeWidth={2.2}
            />
            <span>{label}</span>
          </>
        )}
      </span>
    </button>
  );
}

/** Same black button for work that happens before anything can be downloaded. */
export function ActionButton({
  label,
  icon: Icon,
  busy,
  onClick,
  disabled = false,
  status = "idle",
}: {
  label: string;
  icon: LucideIcon;
  /** Set while working: what is happening and how far along it is. */
  busy?: { label: string; percent: number } | null;
  onClick: () => void;
  disabled?: boolean;
  status?: "idle" | "failed";
}) {
  const isFailed = status === "failed" && !busy;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || Boolean(busy)}
      className={`relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-full px-6 py-3 text-sm font-bold transition-all duration-300 active:scale-95 ${
        isFailed
          ? "animate-btn-glitch bg-red-600 text-white shadow-[0_10px_24px_rgba(220,38,38,0.34)]"
          : "bg-[#0F0F0F] text-white shadow-[0_10px_24px_rgba(15,15,15,0.26)] hover:bg-[#222222] dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200"
      } ${busy ? "cursor-wait" : "disabled:cursor-not-allowed disabled:opacity-50"}`}
    >
      {busy && (
        <span
          className="pointer-events-none absolute inset-y-0 left-0 bg-white/15 transition-all duration-200 dark:bg-black/15"
          style={{ width: `${Math.max(8, busy.percent)}%` }}
        />
      )}
      <span className="relative z-10 flex items-center gap-2">
        {busy ? (
          <Loader2 className="h-[18px] w-[18px] animate-spin" strokeWidth={2.2} />
        ) : isFailed ? (
          <AlertTriangle className="h-[18px] w-[18px]" strokeWidth={2.2} />
        ) : (
          <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
        )}
        <span className="tabular-nums">
          {busy
            ? busy.percent > 0
              ? `${busy.label} ${Math.round(busy.percent)}%`
              : `${busy.label}...`
            : isFailed
              ? "Failed"
              : label}
        </span>
      </span>
    </button>
  );
}

const COLUMNS = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" };

/** Titled card of option buttons with the shared ink effect. */
export function OptionPicker<T extends string>({
  title,
  value,
  options,
  onChange,
  columns = 3,
}: {
  title: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
  columns?: 2 | 3 | 4;
}) {
  return (
    <Section title={title}>
      <VenomOptionGroup
        activeKey={value}
        pillRadiusClass="rounded-xl"
        className={`grid ${COLUMNS[columns]} gap-1.5`}
      >
        {(register) =>
          options.map(({ id, label }) => {
            const selected = value === id;
            return (
              <button
                key={id}
                ref={register(id)}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange(id)}
                className="min-w-0 rounded-xl bg-[var(--surface-subtle)] px-1.5 py-1.5 text-[11px] font-bold transition-colors duration-300"
              >
                <span
                  className={`relative z-20 block truncate transition-colors duration-500 ${
                    selected
                      ? "text-white dark:text-[#0F0F0F]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })
        }
      </VenomOptionGroup>
    </Section>
  );
}

export function ImageFormatPicker(props: {
  title: string;
  value: ImageFormat;
  onChange: (format: ImageFormat) => void;
}) {
  return <OptionPicker {...props} columns={4} options={IMAGE_FORMATS.map((id) => ({ id, label: id.toUpperCase() }))} />;
}

export function LoginCard({
  platform,
  hint,
  loggedIn,
  isOpening,
  onLogin,
  onLogout,
}: {
  platform: string;
  hint: string;
  loggedIn: boolean;
  isOpening: boolean;
  onLogin: () => void;
  onLogout: () => void;
}) {
  return (
    <Section title={`${platform} Login`}>
      {loggedIn ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-500/10 px-3 py-2">
          <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span>Connected</span>
          </span>
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1 rounded-full bg-[var(--surface-card)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:text-red-600 dark:hover:text-red-400"
          >
            <LogOut className="h-3 w-3" strokeWidth={2} />
            <span>Sign Out</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
            {hint}
          </p>
          <button
            type="button"
            onClick={onLogin}
            disabled={isOpening}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F0F0F] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#242424] active:scale-95 disabled:opacity-60 dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200"
          >
            <LogIn className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Sign in to {platform}</span>
          </button>
        </div>
      )}
    </Section>
  );
}

/** Copy and Save .txt pair for captions and bios. */
export function TextActions({
  title,
  copyLabel,
  onCopy,
  onSave,
}: {
  title: string;
  copyLabel: string;
  onCopy: () => void;
  onSave: () => void;
}) {
  return (
    <Section title={title}>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onCopy}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
        >
          <Copy className="h-3.5 w-3.5" strokeWidth={2} />
          <span>{copyLabel}</span>
        </button>
        <button
          type="button"
          onClick={onSave}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
        >
          <FileText className="h-3.5 w-3.5" strokeWidth={2} />
          <span>Save .txt</span>
        </button>
      </div>
    </Section>
  );
}

interface GridItem {
  id: string;
  isVideo: boolean;
  thumbnailUrl?: string | null;
  caption: string;
}

export function MediaGrid<T extends GridItem>({
  title,
  items,
  onOpen,
  onDownload,
  onCopyCaption,
  onSaveCaption,
}: {
  title: string;
  items: T[];
  /** Makes each picture clickable to preview it. */
  onOpen?: (item: T) => void;
  onDownload: (item: T) => void;
  onCopyCaption: (item: T) => void;
  onSaveCaption: (item: T) => void;
}) {
  return (
    <section className="rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_30px_rgba(15,15,15,0.05)]">
      <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
        {title} ({items.length})
      </h3>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((post) => (
          <div
            key={post.id}
            className="flex flex-col overflow-hidden rounded-[18px] bg-[var(--surface-subtle)] p-2.5"
          >
            <div className="relative aspect-square w-full overflow-hidden rounded-[14px] bg-[#141414]">
              {post.thumbnailUrl ? (
                <img
                  src={post.thumbnailUrl}
                  alt={post.caption || post.id}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-white/50">
                  <Film className="h-8 w-8" />
                </div>
              )}
              <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                {post.isVideo ? "Video" : "Photo"}
              </span>
              {onOpen && (
                <button
                  type="button"
                  onClick={() => onOpen(post)}
                  aria-label={`${post.isVideo ? "Play" : "View"} ${post.caption.slice(0, 60) || "pin"}`}
                  className="group absolute inset-0 flex items-center justify-center rounded-[14px] transition hover:bg-black/20"
                >
                  {post.isVideo && (
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-[0_12px_30px_var(--accent-glow)] transition-transform duration-200 group-hover:scale-105">
                      <Play className="ml-0.5 h-5 w-5 fill-white" strokeWidth={1.75} />
                    </span>
                  )}
                </button>
              )}
            </div>

            {post.caption && (
              <p className="mt-2 line-clamp-2 text-[11px] leading-snug text-[var(--text-secondary)]">
                {post.caption}
              </p>
            )}

            <div className="mt-auto flex items-center gap-1.5 pt-2.5">
              <button
                type="button"
                onClick={() => onDownload(post)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0F0F0F] py-1.5 text-[11px] font-bold text-white transition hover:bg-[#262626] active:scale-95 dark:bg-white dark:text-[#0F0F0F]"
              >
                <Download className="h-3 w-3" strokeWidth={2.2} />
                <span>Download</span>
              </button>

              {post.caption && (
                <>
                  <button
                    type="button"
                    onClick={() => onCopyCaption(post)}
                    aria-label="Copy post caption"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--text-primary)] transition hover:text-[var(--accent)]"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSaveCaption(post)}
                    aria-label="Save post caption as text"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--text-primary)] transition hover:text-[var(--accent)]"
                  >
                    <FileText className="h-3 w-3" />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
