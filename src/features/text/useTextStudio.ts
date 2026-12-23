import { useEffect, useMemo, useState } from "react";

import type { NavSection } from "../../shared/config/navigation";
import { saveTextFile } from "../../shared/services/tauriBridge";
import { friendlyError } from "../../shared/utils/friendlyError";
import { computeTextMetrics, type FontCategory } from "./fontStyles";
import type { TextCryptoTab } from "./textCrypto";
import { SAMPLE_PLAIN_TEXT, type TextMarkdownTab } from "./textMarkdown";
import type { TextToolTab } from "./textUtilities";

type TextSectionKey =
  | "text_styler"
  | "text_tools"
  | "text_markdown"
  | "text_crypto";

const DEFAULT_TEXT_INPUTS: Record<TextSectionKey, string> = {
  text_styler: `Arise Ability by Noaman Ayub
YouTube: https://www.youtube.com/@AriseAbility
LinkedIn: https://www.linkedin.com/in/noamanayub/
Instagram: https://www.instagram.com/ariseabilityofficial/`,
  text_tools: `Arise Ability, founded by Noaman Ayub, shares practical learning, technology tutorials, and creative growth resources for students and builders.

Connect with Arise Ability and Noaman Ayub:
YouTube: https://www.youtube.com/@AriseAbility
LinkedIn: https://www.linkedin.com/in/noamanayub/
Instagram: https://www.instagram.com/ariseabilityofficial/`,
  text_markdown: SAMPLE_PLAIN_TEXT,
  text_crypto: `Arise Ability Official Links by Noaman Ayub
YouTube: https://www.youtube.com/@AriseAbility
LinkedIn: https://www.linkedin.com/in/noamanayub/
Instagram: https://www.instagram.com/ariseabilityofficial/`,
};

function resolveTextSection(section: NavSection): TextSectionKey {
  if (
    section === "text_styler" ||
    section === "text_tools" ||
    section === "text_markdown" ||
    section === "text_crypto"
  ) {
    return section;
  }
  return "text_styler";
}

interface Deps {
  activeSection: NavSection;
  outputDir: string;
  showToast: (msg: string, kind?: "info" | "error") => void;
  onFeedback?: (type: "success" | "failed") => void;
}

export function useTextStudio({
  activeSection,
  outputDir,
  showToast,
  onFeedback,
}: Deps) {
  const [stylerTab, setStylerTab] = useState<FontCategory>("all");
  const [toolsTab, setToolsTab] = useState<TextToolTab>("case");
  const [markdownTab, setMarkdownTab] = useState<TextMarkdownTab>("to_markdown");
  const [cryptoTab, setCryptoTab] = useState<TextCryptoTab>("aes");

  const currentKey = resolveTextSection(activeSection);
  const [inputsBySection, setInputsBySection] =
    useState<Record<TextSectionKey, string>>(DEFAULT_TEXT_INPUTS);
  const [activeOutput, setActiveOutput] = useState("");
  const [activeOutputLabel, setActiveOutputLabel] = useState("Output");
  const [selectedStyleId, setSelectedStyleId] = useState("bold_serif");

  const inputText = inputsBySection[currentKey];

  const setInputText = (next: string) => {
    setInputsBySection((prev) => ({
      ...prev,
      [currentKey]: next,
    }));
  };

  useEffect(() => {
    setActiveOutput("");
    setActiveOutputLabel("Output");
  }, [currentKey]);

  const metrics = useMemo(
    () => computeTextMetrics(activeOutput || inputText),
    [activeOutput, inputText],
  );

  const handleCopy = async (text: string, label = "text") => {
    if (!text) {
      showToast(`No ${label.toLowerCase()} to copy`, "info");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}`);
    } catch {
      showToast(`Could not copy ${label}`, "error");
    }
  };

  const handleSaveTxt = async (content: string, stem: string) => {
    if (!content) {
      showToast("No text available to save", "info");
      return;
    }
    try {
      const savedPath = await saveTextFile(outputDir, stem, content);
      onFeedback?.("success");
      showToast(`Saved ${savedPath.split(/[\\/]/).pop()}`);
    } catch (err) {
      onFeedback?.("failed");
      showToast(friendlyError(err), "error");
    }
  };

  const handlePasteIntoInput = async () => {
    try {
      const pasted = await navigator.clipboard.readText();
      if (pasted) {
        setInputText(pasted);
        showToast("Pasted text from clipboard");
      }
    } catch {
      showToast("Press Ctrl+V inside the text box to paste", "info");
    }
  };

  const handleClear = () => {
    setInputText("");
    setActiveOutput("");
    setActiveOutputLabel("Output");
  };

  return {
    stylerTab,
    setStylerTab,
    toolsTab,
    setToolsTab,
    markdownTab,
    setMarkdownTab,
    cryptoTab,
    setCryptoTab,
    inputText,
    setInputText,
    activeOutput,
    setActiveOutput,
    activeOutputLabel,
    setActiveOutputLabel,
    selectedStyleId,
    setSelectedStyleId,
    metrics,
    handleCopy,
    handleSaveTxt,
    handlePasteIntoInput,
    handleClear,
  };
}

export type TextStudioState = ReturnType<typeof useTextStudio>;
