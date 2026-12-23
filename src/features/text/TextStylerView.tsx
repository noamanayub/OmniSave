import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ClipboardPaste,
  Code2,
  Copy,
  Feather,
  Frame,
  Grid3X3,
  Sparkles,
  Type,
} from "lucide-react";

import type { PageTab } from "../../shared/components/PageTabs";
import { FONT_STYLES, type FontCategory } from "./fontStyles";
import type { TextStudioState } from "./useTextStudio";

export const TEXT_STYLER_TABS: PageTab<FontCategory>[] = [
  { id: "all", label: "All", icon: Sparkles, color: "#134E5E" },
  { id: "bold_serif", label: "Bold & Serif", icon: Type, color: "#E11D2E" },
  { id: "script_gothic", label: "Script", icon: Feather, color: "#D62976" },
  { id: "mono_tech", label: "Mono", icon: Code2, color: "#1E6BFF" },
  { id: "boxed_fun", label: "Boxed", icon: Grid3X3, color: "#111A2E" },
  { id: "text_art", label: "Text Art", icon: Frame, color: "#0B5ED7" },
];

const QUICK_SAMPLES = ["Arise Ability", "Noaman Ayub", "Arise Ability Studio", "Follow @AriseAbility"];

export function TextStylerView({ text }: { text: TextStudioState }) {
  const {
    stylerTab,
    inputText,
    setInputText,
    selectedStyleId,
    setSelectedStyleId,
    setActiveOutput,
    setActiveOutputLabel,
    handleCopy,
    handlePasteIntoInput,
  } = text;

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const source = inputText || "Arise Ability by Noaman Ayub";
  const isLongSpotlight = source.includes("\n") || source.length > 42;
  const visibleStyles = useMemo(
    () =>
      stylerTab === "all"
        ? FONT_STYLES
        : FONT_STYLES.filter((s) => s.category === stylerTab),
    [stylerTab],
  );

  const spotlightStyle = useMemo(
    () => FONT_STYLES.find((s) => s.id === selectedStyleId) ?? FONT_STYLES[0],
    [selectedStyleId],
  );
  const spotlightOutput = useMemo(
    () => spotlightStyle.transform(source),
    [spotlightStyle, source],
  );

  useEffect(() => {
    setActiveOutput(spotlightOutput);
    setActiveOutputLabel(spotlightStyle.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spotlightOutput, spotlightStyle.name]);

  const handleSelectCard = (styleId: string, name: string, output: string) => {
    setSelectedStyleId(styleId);
    setActiveOutput(output);
    setActiveOutputLabel(name);
    void handleCopy(output, name);
    setCopiedId(styleId);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === styleId ? null : cur));
    }, 1500);
  };

  return (
    <div className="flex flex-col gap-3 px-1 pb-6">
      <button
        type="button"
        onClick={() => handleSelectCard(spotlightStyle.id, spotlightStyle.name, spotlightOutput)}
        className="group relative flex w-full flex-col items-start overflow-hidden rounded-[20px] p-4 text-left text-white shadow-[0_14px_34px_rgba(11,17,30,0.22)] transition active:scale-[0.995]"
        style={{
          background: "linear-gradient(135deg,#0B111E 0%,#134E5E 62%,#1C2A42 100%)",
        }}
      >
        <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-white/14 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/95">
              Spotlight
            </span>
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/75">
              {spotlightStyle.name}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[10.5px] font-bold text-white/90 transition group-hover:bg-white/20">
            {copiedId === spotlightStyle.id ? (
              <>
                <Check className="h-3 w-3 text-emerald-300" strokeWidth={2.5} />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" strokeWidth={2} />
                <span>Click to copy</span>
              </>
            )}
          </span>
        </div>

        {spotlightStyle.multiline ? (
          <pre className="w-full overflow-x-auto whitespace-pre font-mono text-[11px] leading-tight text-white">
            {spotlightOutput}
          </pre>
        ) : (
          <p
            className={`w-full whitespace-pre-wrap break-words font-medium leading-snug tracking-wide text-white ${
              isLongSpotlight ? "text-[13px] sm:text-sm" : "text-xl sm:text-2xl"
            }`}
          >
            {spotlightOutput}
          </p>
        )}
      </button>

      <section className="rounded-[18px] bg-[var(--surface-card)] p-3 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="mr-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Input Text
            </h3>
            {QUICK_SAMPLES.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setInputText(sample)}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition active:scale-95 ${
                  inputText === sample
                    ? "bg-[#0F0F0F] text-white dark:bg-white dark:text-[#0F0F0F]"
                    : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                }`}
              >
                {sample}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[9.5px] font-bold text-[var(--text-secondary)] tabular-nums">
              {FONT_STYLES.length} styles
            </span>
            <button
              type="button"
              onClick={handlePasteIntoInput}
              className="flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
            >
              <ClipboardPaste className="h-3 w-3" strokeWidth={2} />
              <span>Paste</span>
            </button>
          </div>
        </div>
        <textarea
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          rows={3}
          placeholder="Type or paste any text to preview in 130 fonts and text art styles..."
          className="w-full resize-none rounded-xl bg-[var(--surface-subtle)] p-2.5 text-xs leading-relaxed text-[var(--text-primary)] outline-none ring-1 ring-inset ring-transparent transition placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
        />
      </section>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        {visibleStyles.map((style) => {
          const styled = style.transform(source);
          const isSelected = selectedStyleId === style.id;
          const isCopied = copiedId === style.id;
          return (
            <button
              key={style.id}
              type="button"
              onClick={() => handleSelectCard(style.id, style.name, styled)}
              className={`group flex flex-col items-start rounded-[16px] bg-[var(--surface-card)] p-3 text-left shadow-[0_8px_20px_rgba(15,15,15,0.05)] transition active:scale-[0.99] ${
                style.multiline ? "md:col-span-2" : ""
              } ${
                isSelected
                  ? "ring-2 ring-inset ring-[var(--accent)]"
                  : "hover:ring-1 hover:ring-inset hover:ring-[var(--accent)]/35"
              }`}
            >
              <div className="mb-1.5 flex w-full items-center justify-between gap-2">
                <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  {style.name}
                </span>
                <div className="flex items-center gap-1.5">
                  {style.multiline && !isCopied && (
                    <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      Art
                    </span>
                  )}
                  {isCopied && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/14 px-2 py-0.5 text-[9.5px] font-bold text-emerald-700 dark:text-emerald-400">
                      <Check className="h-3 w-3" strokeWidth={2.4} />
                      <span>Copied</span>
                    </span>
                  )}
                </div>
              </div>
              {style.multiline ? (
                <pre className="w-full overflow-x-auto whitespace-pre rounded-xl bg-[var(--surface-subtle)] p-2.5 font-mono text-[11px] leading-tight text-[var(--text-primary)]">
                  {styled}
                </pre>
              ) : (
                <p className="w-full whitespace-pre-wrap break-words text-[12.5px] leading-[1.45] text-[var(--text-primary)]">
                  {styled}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
