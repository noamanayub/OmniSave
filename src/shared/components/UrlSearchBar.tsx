import { ClipboardPaste, Loader2, Search } from "lucide-react";

import { StatusNotice } from "./StatusNotice";

interface UrlSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onPaste: () => void;
  isLoading: boolean;
  placeholder: string;
  pasteAriaLabel: string;
  inputType?: "url" | "text";
  error?: string | null;
}

/** Shared sticky link/handle search bar reused across all platform studios (YouTube, Instagram, etc.). */
export function UrlSearchBar({
  value,
  onChange,
  onSubmit,
  onPaste,
  isLoading,
  placeholder,
  pasteAriaLabel,
  inputType = "text",
  error,
}: UrlSearchBarProps) {
  return (
    <>
      <div className="mb-4 flex">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          className="flex min-w-[320px] flex-1 items-center gap-2 rounded-full bg-[var(--surface-card)] p-1.5 pl-4 shadow-[0_10px_28px_rgba(15,15,15,0.06)]"
        >
          <Search className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.8} />
          <input
            type={inputType}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]"
          />
          <button
            type="button"
            onClick={onPaste}
            aria-label={pasteAriaLabel}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-secondary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
          >
            <ClipboardPaste className="h-4 w-4" strokeWidth={1.8} />
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="flex shrink-0 items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-white shadow-[0_8px_20px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-95 disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Loading</span>
              </>
            ) : (
              <span>Load Preview</span>
            )}
          </button>
        </form>
      </div>

      {error && (
        <StatusNotice
          variant="error"
          title="Could not load link"
          message={error}
          className="mb-4"
        />
      )}
    </>
  );
}
