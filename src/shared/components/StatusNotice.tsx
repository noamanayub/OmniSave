import { AlertTriangle, Info, ShieldAlert, X } from "lucide-react";

export type StatusNoticeVariant = "error" | "warning" | "info";

interface StatusNoticeProps {
  variant?: StatusNoticeVariant;
  title?: string;
  message: string;
  layout?: "banner" | "centered" | "compact";
  onDarkSurface?: boolean;
  onDismiss?: () => void;
  /** Banner only: a button that solves the problem. */
  action?: { label: string; onClick: () => void };
  className?: string;
}

const ICONS: Record<StatusNoticeVariant, typeof Info> = {
  error: AlertTriangle,
  warning: ShieldAlert,
  info: Info,
};

const LIGHT_BANNER_STYLES: Record<StatusNoticeVariant, { card: string; badge: string }> = {
  error: {
    card: "bg-[var(--surface-card)] ring-1 ring-red-500/20 shadow-[0_10px_28px_rgba(220,38,38,0.08)] dark:ring-[#FF0000]/30 dark:shadow-[0_12px_30px_rgba(255,0,0,0.12)]",
    badge: "bg-red-500/12 text-red-600 dark:bg-[#FF0000]/16 dark:text-[#FF5A5A]",
  },
  warning: {
    card: "bg-[var(--surface-card)] ring-1 ring-amber-500/25 shadow-[0_10px_26px_rgba(245,158,11,0.08)] dark:ring-amber-400/25",
    badge: "bg-amber-500/14 text-amber-700 dark:bg-amber-400/16 dark:text-amber-300",
  },
  info: {
    card: "bg-[var(--surface-card)] ring-1 ring-[var(--accent)]/18 shadow-[0_10px_26px_rgba(15,15,15,0.05)]",
    badge: "bg-[var(--accent-soft)] text-[var(--accent)]",
  },
};

const DARK_SURFACE_BADGE: Record<StatusNoticeVariant, string> = {
  error: "bg-red-500/22 text-red-300",
  warning: "bg-amber-400/20 text-amber-300",
  info: "bg-white/15 text-white",
};

const COMPACT_STYLES: Record<StatusNoticeVariant, string> = {
  error: "bg-red-500/10 text-red-700 dark:bg-[#FF0000]/14 dark:text-[#FF6B6B]",
  warning: "bg-amber-500/12 text-amber-800 dark:bg-amber-400/14 dark:text-amber-300",
  info: "bg-[var(--accent-soft)] text-[var(--accent)]",
};

/** Unified theme-matched notice, warning, and error highlight reused across OmniSave. */
export function StatusNotice({
  variant = "info",
  title,
  message,
  layout = "banner",
  onDarkSurface = false,
  onDismiss,
  action,
  className = "",
}: StatusNoticeProps) {
  const Icon = ICONS[variant];
  const role = variant === "error" ? "alert" : "status";

  if (layout === "compact") {
    const tone = onDarkSurface
      ? "bg-white/10 text-white ring-1 ring-white/15 backdrop-blur-md"
      : COMPACT_STYLES[variant];
    return (
      <div
        role={role}
        className={`animate-notice-reveal flex items-start gap-2 rounded-xl px-2.5 py-1.5 text-[10.5px] font-medium leading-snug ${tone} ${className}`}
      >
        <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
        <span className="min-w-0 flex-1 break-words">{message}</span>
      </div>
    );
  }

  if (layout === "centered") {
    const badgeClass = onDarkSurface
      ? DARK_SURFACE_BADGE[variant]
      : LIGHT_BANNER_STYLES[variant].badge;
    const containerClass = onDarkSurface
      ? "text-white"
      : "rounded-2xl bg-[var(--surface-subtle)] px-5 py-7";
    const titleClass = onDarkSurface ? "text-white" : "text-[var(--text-primary)]";
    const msgClass = onDarkSurface ? "text-white/75" : "text-[var(--text-secondary)]";

    return (
      <div
        role={role}
        className={`animate-notice-reveal flex flex-col items-center justify-center gap-2.5 text-center ${containerClass} ${className}`}
      >
        <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${badgeClass}`}>
          <Icon className="h-5 w-5" strokeWidth={2} />
        </span>
        {title && (
          <p className={`text-xs font-bold sm:text-sm ${titleClass}`}>{title}</p>
        )}
        <p className={`max-w-[340px] text-xs font-medium leading-relaxed ${msgClass}`}>
          {message}
        </p>
      </div>
    );
  }

  const cardClass = onDarkSurface
    ? "bg-white/10 text-white ring-1 ring-white/15 backdrop-blur-md"
    : LIGHT_BANNER_STYLES[variant].card;
  const badgeClass = onDarkSurface
    ? DARK_SURFACE_BADGE[variant]
    : LIGHT_BANNER_STYLES[variant].badge;
  const titleClass = onDarkSurface ? "text-white" : "text-[var(--text-primary)]";
  const msgClass = onDarkSurface ? "text-white/80" : "text-[var(--text-secondary)]";

  return (
    <div
      role={role}
      className={`animate-notice-reveal flex items-start gap-3 rounded-[18px] px-4 py-3.5 ${cardClass} ${className}`}
    >
      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${badgeClass}`}>
        <Icon className="h-4 w-4" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        {title && (
          <p className={`text-xs font-bold leading-snug ${titleClass}`}>{title}</p>
        )}
        <p className={`${title ? "mt-0.5" : ""} text-xs font-medium leading-relaxed ${msgClass}`}>
          {message}
        </p>
      </div>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="shrink-0 self-center rounded-full bg-[#0F0F0F] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#222222] active:scale-95 dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200"
        >
          {action.label}
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notice"
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition ${
            onDarkSurface
              ? "text-white/70 hover:bg-white/15 hover:text-white"
              : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
          }`}
        >
          <X className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      )}
    </div>
  );
}
