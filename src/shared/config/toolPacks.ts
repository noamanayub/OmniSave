import { Bot, Download, Film, FileText, Globe, type LucideIcon } from "lucide-react";

import type { NavSection } from "./navigation";

export type SystemId = "windows" | "macos" | "linux";
export type PackId = "downloads" | "media" | "office" | "web" | "ai";

/** What the backend found on this computer. */
export interface FeatureStatus {
  os: SystemId;
  osName: string;
  memoryGb: number;
  ytDlp: boolean;
  jsRuntime: boolean;
  ffmpeg: boolean;
  office: boolean;
  libreOffice: boolean;
  browser: boolean;
  ollama: boolean;
  models: string[];
}

export interface ToolPack {
  id: PackId;
  title: string;
  icon: LucideIcon;
  color: string;
  /** One sentence for the box in Settings. */
  purpose: string;
  features: string[];
  tools: { name: string; use: string; found: (s: FeatureStatus) => boolean }[];
  ready: (s: FeatureStatus) => boolean;
  /** Extra line for this computer, for example when nothing needs installing. */
  tip?: (s: FeatureStatus) => string | undefined;
}

export const SYSTEMS: { id: SystemId; label: string; file: string; steps: string }[] = [
  { id: "windows", label: "Windows", file: "cmd", steps: "Open the downloaded file with a double click, or paste the script into Command Prompt." },
  { id: "macos", label: "macOS", file: "command", steps: "Open the downloaded file with a double click, or paste the script into Terminal." },
  { id: "linux", label: "Linux", file: "sh", steps: "Run the downloaded file in a terminal, or paste the script there. It asks for your password to install packages." },
];

export const AI_MODELS = [
  { id: "gemma3:1b", label: "Small", size: "0.8 GB", minMemory: 0 },
  { id: "gemma3:4b", label: "Medium", size: "3.3 GB", minMemory: 8 },
  { id: "gemma3:12b", label: "Large", size: "8.2 GB", minMemory: 32 },
];

/** Largest model that leaves room for the rest of the computer. */
export const recommendedModel = (memoryGb: number) =>
  [...AI_MODELS].reverse().find((m) => memoryGb >= m.minMemory) ?? AI_MODELS[0];

const YT_DLP = { name: "yt-dlp", use: "Loads links and downloads videos", found: (s: FeatureStatus) => s.ytDlp };
const DENO = { name: "Deno", use: "Lets yt-dlp open YouTube videos reliably", found: (s: FeatureStatus) => s.jsRuntime };
const FFMPEG = { name: "FFmpeg", use: "Combines, converts and compresses video and audio", found: (s: FeatureStatus) => s.ffmpeg };

export const TOOL_PACKS: ToolPack[] = [
  {
    id: "downloads", title: "Video Downloads", icon: Download, color: "#E11D2E",
    purpose: "Needed to download videos and music from links.",
    features: ["YouTube", "Instagram videos", "Pinterest videos"],
    tools: [YT_DLP, DENO, FFMPEG],
    ready: (s) => s.ytDlp && s.ffmpeg,
  },
  {
    id: "media", title: "Video Compressor", icon: Film, color: "#134E5E",
    purpose: "Needed to make videos smaller and to open TIFF and HEIC photos.",
    features: ["Compress Video", "TIFF and HEIC photos"],
    tools: [FFMPEG],
    ready: (s) => s.ffmpeg,
  },
  {
    id: "office", title: "Office Files", icon: FileText, color: "#D9680B",
    purpose: "Needed to turn Word, PowerPoint and Excel files into PDF.",
    features: ["Office to PDF"],
    tools: [{ name: "LibreOffice", use: "Opens Office files. Free, no account needed", found: (s) => s.libreOffice || s.office }],
    ready: (s) => s.office || s.libreOffice,
    tip: (s) => (s.office ? "Microsoft Office is installed and does this job, so you do not need LibreOffice." : undefined),
  },
  {
    id: "web", title: "Web Pages", icon: Globe, color: "#1E6BFF",
    purpose: "Needed to save a web page as PDF.",
    features: ["Web to PDF"],
    tools: [{ name: "Edge or Chrome", use: "Opens the page and prints it to PDF", found: (s) => s.browser }],
    ready: (s) => s.browser,
  },
  {
    id: "ai", title: "Offline AI", icon: Bot, color: "#7C3AED",
    purpose: "Needed to summarize and translate documents without sending them anywhere.",
    features: ["Summarize PDF", "Translate PDF"],
    tools: [
      { name: "Ollama", use: "Runs AI models on this computer", found: (s) => s.ollama },
      { name: "Gemma 3", use: "The AI model that reads and writes the text", found: (s) => s.models.length > 0 },
    ],
    ready: (s) => s.models.length > 0,
    tip: (s) =>
      s.ollama && s.models.length === 0
        ? "Ollama is installed but no model answered. Start the Ollama app, or run the script to add a model."
        : undefined,
  },
];

export const packById = (id: PackId) => TOOL_PACKS.find((p) => p.id === id)!;

/** Pages that cannot work at all without a pack. */
export const SECTION_PACK: Partial<Record<NavSection, PackId>> = { youtube: "downloads" };
/** Pages that still show photos and profiles without it. */
export const SECTION_PARTIAL_PACK: Partial<Record<NavSection, PackId>> = { instagram: "downloads", pinterest: "downloads" };

const WINGET: Record<PackId, string[]> = {
  downloads: ["yt-dlp.yt-dlp", "DenoLand.Deno", "Gyan.FFmpeg"],
  media: ["Gyan.FFmpeg"],
  office: ["TheDocumentFoundation.LibreOffice"],
  web: ["Microsoft.Edge"],
  ai: ["Ollama.Ollama"],
};

const BREW: Record<PackId, string> = {
  downloads: "brew install yt-dlp deno ffmpeg",
  media: "brew install ffmpeg",
  office: "brew install --cask libreoffice",
  web: "brew install --cask google-chrome",
  ai: "brew install --cask ollama-app",
};

const LINUX_FFMPEG = `if command -v apt-get >/dev/null; then
  sudo apt-get update && sudo apt-get install -y ffmpeg curl python3 unzip
elif command -v dnf >/dev/null; then
  sudo dnf install -y "https://mirrors.rpmfusion.org/free/fedora/rpmfusion-free-release-$(rpm -E %fedora).noarch.rpm"
  sudo dnf install -y --allowerasing ffmpeg curl python3 unzip
elif command -v pacman >/dev/null; then
  sudo pacman -S --needed --noconfirm ffmpeg curl python unzip
else
  echo "Please install FFmpeg with your package manager."; exit 1
fi`;

const LINUX: Record<Exclude<PackId, "ai">, string> = {
  media: LINUX_FFMPEG,
  // Distribution packages of yt-dlp are often too old for YouTube, so take the official one.
  downloads: `${LINUX_FFMPEG}
mkdir -p "$HOME/.local/bin"
curl -fL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o "$HOME/.local/bin/yt-dlp"
chmod +x "$HOME/.local/bin/yt-dlp"
curl -fsSL https://deno.land/install.sh | sh -s -- -y
ln -sf "$HOME/.deno/bin/deno" "$HOME/.local/bin/deno"`,
  office: `if command -v apt-get >/dev/null; then sudo apt-get update && sudo apt-get install -y libreoffice
elif command -v dnf >/dev/null; then sudo dnf install -y libreoffice
elif command -v pacman >/dev/null; then sudo pacman -S --needed --noconfirm libreoffice-fresh
else echo "Please install LibreOffice with your package manager."; exit 1
fi`,
  web: `if command -v apt-get >/dev/null && [ "$(uname -m)" = "x86_64" ]; then
  FILE="$(mktemp --suffix=.deb)"
  curl -fL https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb -o "$FILE"
  chmod 644 "$FILE"
  sudo apt-get update && sudo apt-get install -y "$FILE"
  rm -f "$FILE"
elif command -v apt-get >/dev/null; then sudo apt-get update && sudo apt-get install -y chromium
elif command -v dnf >/dev/null; then sudo dnf install -y chromium
elif command -v pacman >/dev/null; then sudo pacman -S --needed --noconfirm chromium
else echo "Please install Chrome or Chromium with your package manager."; exit 1
fi`,
};

const DONE = "Finished. Go back to OmniSave and press Check Again.";

/** Complete install script for one pack. Every tool comes from its official source. */
export function installScript(pack: PackId, system: SystemId, model: string): string {
  if (system === "windows") {
    const lines = WINGET[pack].map(
      (id) => `winget install --id ${id} -e --source winget --accept-source-agreements --accept-package-agreements`,
    );
    // A fresh install is not on PATH yet, so call Ollama by its full path.
    if (pack === "ai") lines.push("timeout /t 5 /nobreak", `"%LOCALAPPDATA%\\Programs\\Ollama\\ollama.exe" pull ${model}`);
    return ["@echo off", ...lines, `echo ${DONE}`, "pause", ""].join("\r\n");
  }
  if (system === "macos") {
    return `#!/bin/bash
set -e
if ! command -v brew >/dev/null && [ ! -x /opt/homebrew/bin/brew ] && [ ! -x /usr/local/bin/brew ]; then
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
fi
eval "$(/opt/homebrew/bin/brew shellenv 2>/dev/null || /usr/local/bin/brew shellenv)"
${BREW[pack]}
${pack === "ai" ? `open -a Ollama\nuntil curl -s http://127.0.0.1:11434 >/dev/null; do sleep 2; done\ncurl -f http://127.0.0.1:11434/api/pull -d '{"model":"${model}"}'\n` : ""}echo "${DONE}"
`;
  }
  const body = pack === "ai" ? `curl -fsSL https://ollama.com/install.sh | sh\nollama pull ${model}` : LINUX[pack];
  return `#!/bin/bash\nset -e\n${body}\necho "${DONE}"\n`;
}

// Self-check: the suggestion follows the memory, and every script names its tools.
console.assert(recommendedModel(4).id === "gemma3:1b" && recommendedModel(16).id === "gemma3:4b" && recommendedModel(64).id === "gemma3:12b");
console.assert(TOOL_PACKS.every((p) => SYSTEMS.every((s) => !installScript(p.id, s.id, "m").includes("undefined"))));
