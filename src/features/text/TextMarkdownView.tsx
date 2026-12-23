import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeftRight,
  ClipboardPaste,
  Eye,
  FileCode2,
  FileText,
  Sparkles,
} from "lucide-react";

import type { PageTab } from "../../shared/components/PageTabs";
import {
  markdownToPlainText,
  parseMarkdownBlocks,
  plainTextToMarkdown,
  SAMPLE_MARKDOWN_TEXT,
  SAMPLE_PLAIN_TEXT,
  type InlineSpan,
  type MarkdownBlock,
  type MdToPlainOptions,
  type PlainToMdOptions,
  type TextMarkdownTab,
} from "./textMarkdown";
import type { TextStudioState } from "./useTextStudio";

export const TEXT_MARKDOWN_TABS: PageTab<TextMarkdownTab>[] = [
  { id: "to_markdown", label: "Plain to Markdown", icon: FileCode2, color: "#134E5E" },
  { id: "to_plain", label: "Markdown to Plain", icon: FileText, color: "#E11D2E" },
  { id: "preview", label: "Live Preview", icon: Eye, color: "#1E6BFF" },
];

function renderInlineSpans(spans: InlineSpan[], keyPrefix: string): ReactNode[] {
  return spans.map((span, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (span.kind === "bold") {
      return (
        <strong key={key} className="font-bold text-[var(--text-primary)]">
          {span.value}
        </strong>
      );
    }
    if (span.kind === "italic") {
      return (
        <em key={key} className="italic">
          {span.value}
        </em>
      );
    }
    if (span.kind === "code") {
      return (
        <code
          key={key}
          className="rounded-md bg-[var(--surface-card)] px-1.5 py-0.5 font-mono text-[11.5px] font-medium text-[var(--accent)] ring-1 ring-black/6 dark:ring-white/10"
        >
          {span.value}
        </code>
      );
    }
    if (span.kind === "link") {
      return (
        <a
          key={key}
          href={span.href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[var(--accent)] underline decoration-[var(--accent)]/40 underline-offset-2 transition hover:decoration-[var(--accent)]"
        >
          {span.label}
        </a>
      );
    }
    return <span key={key}>{span.value}</span>;
  });
}

function renderMarkdownBlock(block: MarkdownBlock, idx: number): ReactNode {
  const key = `md-block-${idx}`;
  switch (block.kind) {
    case "heading": {
      const sizeClass =
        block.level === 1
          ? "text-xl font-extrabold tracking-tight"
          : block.level === 2
            ? "text-base font-bold tracking-tight"
            : "text-sm font-bold";
      return (
        <div
          key={key}
          role="heading"
          aria-level={block.level}
          className={`${sizeClass} text-[var(--text-primary)] ${idx === 0 ? "mt-0" : "mt-3"}`}
        >
          {renderInlineSpans(block.spans, key)}
        </div>
      );
    }
    case "paragraph":
      return (
        <p key={key} className="text-[13px] leading-relaxed text-[var(--text-primary)]/90">
          {renderInlineSpans(block.spans, key)}
        </p>
      );
    case "quote":
      return (
        <blockquote
          key={key}
          className="rounded-r-xl border-l-[3px] border-[var(--accent)] bg-[var(--surface-card)] px-3.5 py-2.5 text-[12.5px] italic leading-relaxed text-[var(--text-secondary)]"
        >
          {renderInlineSpans(block.spans, key)}
        </blockquote>
      );
    case "code":
      return (
        <div
          key={key}
          className="overflow-hidden rounded-xl bg-[#0F172A] text-slate-100 ring-1 ring-white/10"
        >
          <div className="bg-white/5 px-3 py-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-slate-400">
            {block.language}
          </div>
          <pre className="overflow-x-auto p-3 font-mono text-[11.5px] leading-relaxed">
            <code>{block.code}</code>
          </pre>
        </div>
      );
    case "ul":
      return (
        <ul key={key} className="list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-[var(--text-primary)]/90">
          {block.items.map((item, itemIdx) => (
            <li key={`${key}-li-${itemIdx}`}>
              {renderInlineSpans(item, `${key}-li-${itemIdx}`)}
            </li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol key={key} className="list-decimal space-y-1 pl-5 text-[13px] leading-relaxed text-[var(--text-primary)]/90">
          {block.items.map((item, itemIdx) => (
            <li key={`${key}-oi-${itemIdx}`}>
              {renderInlineSpans(item, `${key}-oi-${itemIdx}`)}
            </li>
          ))}
        </ol>
      );
    case "hr":
      return <hr key={key} className="my-2 border-black/10 dark:border-white/12" />;
  }
}

function TogglePill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-[10.5px] font-bold transition active:scale-95 ${
        active
          ? "bg-[#0F0F0F] text-white dark:bg-white dark:text-[#0F0F0F]"
          : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
      }`}
    >
      {label}
    </button>
  );
}

function countLines(text: string): number {
  return text ? text.split(/\r?\n/).length : 0;
}

export function TextMarkdownView({ text }: { text: TextStudioState }) {
  const {
    markdownTab,
    inputText,
    setInputText,
    setActiveOutput,
    setActiveOutputLabel,
    handlePasteIntoInput,
  } = text;

  const [plainOpts, setPlainOpts] = useState<PlainToMdOptions>({
    autoHeadings: true,
    autoLists: true,
    autoLinks: true,
    boldKeyValues: true,
    quoteParagraphs: false,
  });

  const [mdOpts, setMdOpts] = useState<MdToPlainOptions>({
    keepLinkUrls: true,
    keepListBullets: false,
    keepCodeBlocks: true,
    collapseBlankLines: true,
  });

  const converted = useMemo(() => {
    if (!inputText.trim()) return "";
    if (markdownTab === "to_markdown") {
      return plainTextToMarkdown(inputText, plainOpts);
    }
    if (markdownTab === "to_plain") {
      return markdownToPlainText(inputText, mdOpts);
    }
    return inputText;
  }, [inputText, markdownTab, plainOpts, mdOpts]);

  const previewBlocks = useMemo(() => {
    if (markdownTab !== "preview" || !inputText.trim()) return [];
    return parseMarkdownBlocks(inputText);
  }, [inputText, markdownTab]);

  useEffect(() => {
    setActiveOutput(converted);
    setActiveOutputLabel(
      markdownTab === "to_markdown"
        ? "Markdown Output"
        : markdownTab === "to_plain"
          ? "Plain Text Output"
          : "Markdown Source",
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [converted, markdownTab]);

  const handleLoadSample = () => {
    setInputText(
      markdownTab === "to_markdown" ? SAMPLE_PLAIN_TEXT : SAMPLE_MARKDOWN_TEXT,
    );
  };

  const handleSwap = () => {
    if (!converted) return;
    setInputText(converted);
  };

  const inputChars = inputText.length;
  const inputLines = countLines(inputText);
  const outputChars = converted.length;
  const outputLines = countLines(converted);

  return (
    <div className="flex flex-col gap-4 pb-6">
      <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              {markdownTab === "to_markdown"
                ? "Plain Text to Markdown Options"
                : markdownTab === "to_plain"
                  ? "Markdown to Plain Text Options"
                  : "Safe Offline Preview"}
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {markdownTab === "to_markdown"
                ? "Detect structure, normalize lists, wrap links, and format metadata offline."
                : markdownTab === "to_plain"
                  ? "Strip headings, emphasis, tables, HTML, and formatting cleanly."
                  : "Renders headings, lists, quotes, code blocks, and safe links directly in JSX."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {markdownTab === "to_markdown" && (
              <>
                <TogglePill
                  label="Auto Headings"
                  active={plainOpts.autoHeadings}
                  onClick={() =>
                    setPlainOpts((o) => ({ ...o, autoHeadings: !o.autoHeadings }))
                  }
                />
                <TogglePill
                  label="Auto Lists"
                  active={plainOpts.autoLists}
                  onClick={() =>
                    setPlainOpts((o) => ({ ...o, autoLists: !o.autoLists }))
                  }
                />
                <TogglePill
                  label="Auto Links"
                  active={plainOpts.autoLinks}
                  onClick={() =>
                    setPlainOpts((o) => ({ ...o, autoLinks: !o.autoLinks }))
                  }
                />
                <TogglePill
                  label="Bold Key-Values"
                  active={plainOpts.boldKeyValues}
                  onClick={() =>
                    setPlainOpts((o) => ({ ...o, boldKeyValues: !o.boldKeyValues }))
                  }
                />
                <TogglePill
                  label="Quote Lines"
                  active={plainOpts.quoteParagraphs}
                  onClick={() =>
                    setPlainOpts((o) => ({
                      ...o,
                      quoteParagraphs: !o.quoteParagraphs,
                    }))
                  }
                />
              </>
            )}

            {markdownTab === "to_plain" && (
              <>
                <TogglePill
                  label="Keep Link URLs"
                  active={mdOpts.keepLinkUrls}
                  onClick={() =>
                    setMdOpts((o) => ({ ...o, keepLinkUrls: !o.keepLinkUrls }))
                  }
                />
                <TogglePill
                  label="Keep Bullets"
                  active={mdOpts.keepListBullets}
                  onClick={() =>
                    setMdOpts((o) => ({
                      ...o,
                      keepListBullets: !o.keepListBullets,
                    }))
                  }
                />
                <TogglePill
                  label="Keep Code Blocks"
                  active={mdOpts.keepCodeBlocks}
                  onClick={() =>
                    setMdOpts((o) => ({ ...o, keepCodeBlocks: !o.keepCodeBlocks }))
                  }
                />
                <TogglePill
                  label="Collapse Blanks"
                  active={mdOpts.collapseBlankLines}
                  onClick={() =>
                    setMdOpts((o) => ({
                      ...o,
                      collapseBlankLines: !o.collapseBlankLines,
                    }))
                  }
                />
              </>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="flex flex-col rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                {markdownTab === "to_markdown" ? "Plain Text Input" : "Markdown Input"}
              </h3>
              <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[9.5px] font-bold text-[var(--text-secondary)] tabular-nums">
                {inputChars} chars, {inputLines} lines
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleLoadSample}
                className="flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
              >
                <Sparkles className="h-3 w-3" strokeWidth={2} />
                <span>Load Sample</span>
              </button>
              <button
                type="button"
                onClick={handlePasteIntoInput}
                className="flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
              >
                <ClipboardPaste className="h-3 w-3" strokeWidth={2} />
                <span>Paste</span>
              </button>
            </div>
          </div>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            rows={14}
            placeholder={
              markdownTab === "to_markdown"
                ? "Paste plain notes, outlines, emails, or release text to convert into Markdown..."
                : "Paste Markdown syntax (# headings, **bold**, lists, links, code blocks)..."
            }
            className="min-h-[300px] w-full flex-1 resize-y rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:font-sans placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
          />
        </section>

        <section className="flex flex-col rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                {markdownTab === "to_markdown"
                  ? "Markdown Output"
                  : markdownTab === "to_plain"
                    ? "Plain Text Output"
                    : "Rendered Preview"}
              </h3>
              {markdownTab !== "preview" && (
                <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[9.5px] font-bold text-[var(--text-secondary)] tabular-nums">
                  {outputChars} chars, {outputLines} lines
                </span>
              )}
            </div>
            {markdownTab !== "preview" && converted && (
              <button
                type="button"
                onClick={handleSwap}
                className="flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
              >
                <ArrowLeftRight className="h-3 w-3" strokeWidth={2} />
                <span>Swap to Input</span>
              </button>
            )}
          </div>

          {markdownTab === "preview" ? (
            <div className="min-h-[300px] flex-1 overflow-y-auto rounded-xl bg-[var(--surface-subtle)] p-4">
              {previewBlocks.length > 0 ? (
                <div className="flex flex-col gap-2.5">
                  {previewBlocks.map((block, idx) => renderMarkdownBlock(block, idx))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-secondary)]">
                  Enter Markdown on the left or click Load Sample to inspect a live formatted preview.
                </p>
              )}
            </div>
          ) : (
            <pre className="min-h-[300px] flex-1 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
              {converted || "Converted output will appear here live as you type."}
            </pre>
          )}
        </section>
      </div>
    </div>
  );
}
