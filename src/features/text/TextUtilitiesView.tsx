import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Binary,
  CaseSensitive,
  ClipboardPaste,
  Search,
  Sparkles,
} from "lucide-react";

import type { PageTab } from "../../shared/components/PageTabs";
import { StatusNotice } from "../../shared/components/StatusNotice";
import {
  decodeBase64,
  decodeBinary,
  decodeHex,
  decodeHtmlEntities,
  decodeMorse,
  decodeUrl,
  deduplicateLines,
  encodeBase64,
  encodeBinary,
  encodeHex,
  encodeHtmlEntities,
  encodeMorse,
  encodeUrl,
  extractEmails,
  extractUrls,
  findAndReplace,
  formatJson,
  minifyJson,
  numberLines,
  removeEmptyLines,
  reverseLines,
  reverseText,
  reverseWords,
  sortLinesAsc,
  sortLinesByLength,
  sortLinesDesc,
  stripHtmlTags,
  stripInvisibleUnicode,
  toAlternatingCase,
  toCamelCase,
  toConstantCase,
  toKebabCase,
  toLowerCase,
  toPascalCase,
  toSentenceCase,
  toSnakeCase,
  toTitleCase,
  toUpperCase,
  topWordFrequencies,
  trimExtraSpaces,
  type TextToolTab,
} from "./textUtilities";
import type { TextStudioState } from "./useTextStudio";

export const TEXT_TOOLS_TABS: PageTab<TextToolTab>[] = [
  { id: "case", label: "Case & Format", icon: CaseSensitive, color: "#134E5E" },
  { id: "clean", label: "Clean & Sort", icon: Sparkles, color: "#E11D2E" },
  { id: "convert", label: "Encode & Escape", icon: Binary, color: "#1E6BFF" },
  { id: "analyze", label: "Find & Analyze", icon: Search, color: "#111A2E" },
];

interface ActionDef {
  id: string;
  label: string;
  run: (input: string) => string;
}

const CASE_ACTIONS: ActionDef[] = [
  { id: "upper", label: "UPPERCASE", run: toUpperCase },
  { id: "lower", label: "lowercase", run: toLowerCase },
  { id: "title", label: "Title Case", run: toTitleCase },
  { id: "sentence", label: "Sentence case", run: toSentenceCase },
  { id: "camel", label: "camelCase", run: toCamelCase },
  { id: "pascal", label: "PascalCase", run: toPascalCase },
  { id: "snake", label: "snake_case", run: toSnakeCase },
  { id: "kebab", label: "kebab-case", run: toKebabCase },
  { id: "constant", label: "CONSTANT_CASE", run: toConstantCase },
  { id: "alternating", label: "aLtErNaTiNg", run: toAlternatingCase },
  { id: "reverse_chars", label: "Reverse Text", run: reverseText },
  { id: "reverse_words", label: "Reverse Words", run: reverseWords },
];

const CLEAN_ACTIONS: ActionDef[] = [
  { id: "trim_spaces", label: "Trim Spaces", run: trimExtraSpaces },
  { id: "remove_empty", label: "Remove Empty Lines", run: removeEmptyLines },
  { id: "dedupe", label: "Deduplicate Lines", run: deduplicateLines },
  { id: "sort_asc", label: "Sort A to Z", run: sortLinesAsc },
  { id: "sort_desc", label: "Sort Z to A", run: sortLinesDesc },
  { id: "sort_len", label: "Sort by Length", run: sortLinesByLength },
  { id: "rev_lines", label: "Reverse Lines", run: reverseLines },
  { id: "num_lines", label: "Number Lines", run: numberLines },
  { id: "strip_html", label: "Strip HTML Tags", run: stripHtmlTags },
  { id: "extract_urls", label: "Extract URLs", run: extractUrls },
  { id: "extract_emails", label: "Extract Emails", run: extractEmails },
  { id: "strip_invisible", label: "Strip Invisible Marks", run: stripInvisibleUnicode },
];

const CONVERT_ACTIONS: ActionDef[] = [
  { id: "b64_enc", label: "Base64 Encode", run: encodeBase64 },
  { id: "b64_dec", label: "Base64 Decode", run: decodeBase64 },
  { id: "url_enc", label: "URL Encode", run: encodeUrl },
  { id: "url_dec", label: "URL Decode", run: decodeUrl },
  { id: "html_enc", label: "HTML Escape", run: encodeHtmlEntities },
  { id: "html_dec", label: "HTML Unescape", run: decodeHtmlEntities },
  { id: "json_pretty", label: "JSON Pretty", run: formatJson },
  { id: "json_min", label: "JSON Minify", run: minifyJson },
  { id: "bin_enc", label: "To Binary", run: encodeBinary },
  { id: "bin_dec", label: "From Binary", run: decodeBinary },
  { id: "hex_enc", label: "To Hex", run: encodeHex },
  { id: "hex_dec", label: "From Hex", run: decodeHex },
  { id: "morse_enc", label: "To Morse", run: encodeMorse },
  { id: "morse_dec", label: "From Morse", run: decodeMorse },
];

export function TextUtilitiesView({ text }: { text: TextStudioState }) {
  const {
    toolsTab,
    inputText,
    setInputText,
    activeOutput,
    setActiveOutput,
    activeOutputLabel,
    setActiveOutputLabel,
    handlePasteIntoInput,
  } = text;

  const [toolError, setToolError] = useState<string | null>(null);
  const [selectedActionId, setSelectedActionId] = useState<string | null>(null);

  // Find & Replace state
  const [findQuery, setFindQuery] = useState("");
  const [replaceWith, setReplaceWith] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [useRegex, setUseRegex] = useState(false);

  const replaceResult = useMemo(
    () => findAndReplace(inputText, findQuery, replaceWith, { caseSensitive, useRegex }),
    [inputText, findQuery, replaceWith, caseSensitive, useRegex],
  );

  const topWords = useMemo(() => topWordFrequencies(inputText, 8), [inputText]);
  const maxWordCount = topWords[0]?.count ?? 1;

  useEffect(() => {
    setToolError(null);
    if (toolsTab === "analyze" && findQuery) {
      if (replaceResult.error) {
        setToolError(replaceResult.error);
      } else {
        setActiveOutput(replaceResult.output);
        setActiveOutputLabel(`Replaced (${replaceResult.count})`);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toolsTab, findQuery, replaceResult]);

  const runAction = (action: ActionDef) => {
    setToolError(null);
    setSelectedActionId(action.id);
    try {
      const result = action.run(inputText);
      setActiveOutput(result);
      setActiveOutputLabel(action.label);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not transform this text.";
      setToolError(msg);
    }
  };

  const actionList =
    toolsTab === "case"
      ? CASE_ACTIONS
      : toolsTab === "clean"
        ? CLEAN_ACTIONS
        : CONVERT_ACTIONS;

  const inputLines = inputText ? inputText.split(/\r?\n/).length : 0;
  const outputLines = activeOutput ? activeOutput.split(/\r?\n/).length : 0;

  return (
    <div className="flex flex-col gap-4 pb-6">
      {toolsTab !== "analyze" ? (
        <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Transform Actions
            </h3>
            <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[9.5px] font-bold text-[var(--text-secondary)] tabular-nums">
              {actionList.length} tools
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {actionList.map((action) => {
              const active = selectedActionId === action.id;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => runAction(action)}
                  className={`rounded-xl px-3 py-2 text-[11px] font-bold transition active:scale-95 ${
                    active
                      ? "bg-[#0F0F0F] text-white shadow-sm dark:bg-white dark:text-[#0F0F0F]"
                      : "bg-[var(--surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                  }`}
                >
                  {action.label}
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Find & Replace
              </h3>
              {findQuery && !replaceResult.error && (
                <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--accent)] tabular-nums">
                  {replaceResult.count} {replaceResult.count === 1 ? "match" : "matches"}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={findQuery}
                onChange={(e) => setFindQuery(e.target.value)}
                placeholder="Find text or regex..."
                className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
              />
              <input
                type="text"
                value={replaceWith}
                onChange={(e) => setReplaceWith(e.target.value)}
                placeholder="Replace with..."
                className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
              />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={caseSensitive}
                  onChange={(e) => setCaseSensitive(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--accent)]"
                />
                <span>Case sensitive</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={useRegex}
                  onChange={(e) => setUseRegex(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--accent)]"
                />
                <span>Use regex</span>
              </label>
            </div>
          </section>

          <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
            <h3 className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Top Word Frequency
            </h3>
            {topWords.length > 0 ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {topWords.map((item) => (
                  <div
                    key={item.word}
                    className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2"
                  >
                    <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                      <span className="truncate text-[var(--text-primary)]">{item.word}</span>
                      <span className="text-[var(--text-secondary)] tabular-nums">{item.count}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                      <div
                        className="h-full rounded-full bg-[var(--accent)]"
                        style={{ width: `${Math.max(8, (item.count / maxWordCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                Enter text below to inspect word frequency counts.
              </p>
            )}
          </section>
        </div>
      )}

      {toolError && (
        <StatusNotice
          variant="error"
          title="Conversion error"
          message={toolError}
        />
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="flex flex-col rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Input Text
              </h3>
              <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[9.5px] font-bold text-[var(--text-secondary)] tabular-nums">
                {inputText.length} chars, {inputLines} lines
              </span>
            </div>
            <button
              type="button"
              onClick={handlePasteIntoInput}
              className="flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
            >
              <ClipboardPaste className="h-3 w-3" strokeWidth={2} />
              <span>Paste</span>
            </button>
          </div>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            rows={10}
            placeholder="Paste text, lists, HTML, JSON, URLs, or encoded strings..."
            className="min-h-[220px] w-full flex-1 resize-y rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:font-sans placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
          />
        </section>

        <section className="flex flex-col rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                {activeOutputLabel}
              </h3>
              <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[9.5px] font-bold text-[var(--text-secondary)] tabular-nums">
                {activeOutput.length} chars, {outputLines} lines
              </span>
            </div>
            {activeOutput && (
              <button
                type="button"
                onClick={() => setInputText(activeOutput)}
                className="flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
              >
                <ArrowLeftRight className="h-3 w-3" strokeWidth={2} />
                <span>Use as Input</span>
              </button>
            )}
          </div>
          <pre className="min-h-[220px] flex-1 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
            {activeOutput || "Select an action above to see the transformed result here."}
          </pre>
        </section>
      </div>
    </div>
  );
}
