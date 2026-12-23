import { Barcode, Clapperboard, Cpu, Download, FileCode2, FileOutput, Files, Lock, Minimize2, PenLine, QrCode, ScanLine, ScanSearch, Settings, ShieldCheck, Sparkles, Type, Wand2, type LucideIcon } from "lucide-react";
import {
  siDailymotion,
  siFacebook,
  siInstagram,
  siPinterest,
  siReddit,
  siSnapchat,
  siThreads,
  siTiktok,
  siTwitch,
  siVimeo,
  siX,
  siYoutube,
} from "simple-icons";

export type NavSection =
  // Platforms (features/<platform>)
  | "youtube"
  | "instagram"
  | "tiktok"
  | "facebook"
  | "x_twitter"
  | "pinterest"
  | "vimeo"
  | "reddit"
  | "snapchat"
  | "linkedin"
  | "threads"
  | "twitch"
  | "dailymotion"
  // Text Tools
  | "text_styler"
  | "text_tools"
  | "text_markdown"
  | "text_crypto"
  // Barcodes
  | "barcode_qr"
  | "barcode_linear"
  | "barcode_dynamic"
  | "barcode_tools"
  // File Tools (features/file-tools)
  | "file_compress"
  | "pdf_convert"
  | "pdf_organize"
  | "pdf_edit"
  | "pdf_protect"
  | "pdf_smart"
  // Tools
  | "offline_ai"
  | "video_generation"
  // Shared
  | "downloads"
  | "settings";

export interface NavItem {
  id: NavSection;
  label: string;
  /** Brand logo (simple-icons SVG path, 24x24) or a lucide icon. */
  brandPath?: string;
  icon?: LucideIcon;
  /** Tile background: brand colour or CSS gradient. Omit for plain (non-brand) items. */
  tile?: string;
  /** false = shown with a "Soon" badge and a coming-soon page. */
  ready: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const brand = (icon: { path: string; hex: string }) => ({ brandPath: icon.path, tile: `#${icon.hex}` });

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Platforms",
    items: [
      { id: "youtube", label: "YouTube", ...brand(siYoutube), ready: true },
      {
        id: "instagram",
        label: "Instagram",
        brandPath: siInstagram.path,
        tile: "linear-gradient(45deg,#FEDA75,#FA7E1E 25%,#D62976 50%,#962FBF 75%,#4F5BD5)",
        ready: true,
      },
      { id: "tiktok", label: "TikTok", ...brand(siTiktok), ready: false },
      { id: "facebook", label: "Facebook", ...brand(siFacebook), ready: false },
      { id: "x_twitter", label: "X (Twitter)", ...brand(siX), ready: false },
      { id: "pinterest", label: "Pinterest", ...brand(siPinterest), ready: true },
      { id: "vimeo", label: "Vimeo", ...brand(siVimeo), ready: false },
      { id: "reddit", label: "Reddit", ...brand(siReddit), ready: false },
      { id: "snapchat", label: "Snapchat", ...brand(siSnapchat), ready: false },
      {
        id: "linkedin",
        label: "LinkedIn",
        brandPath:
          "M4.98 3.5a2.48 2.48 0 1 0 0 4.96 2.48 2.48 0 0 0 0-4.96zM3 9h4v12H3V9zm7 0h3.8v1.64h.05c.53-1 1.82-2.06 3.75-2.06 4.01 0 4.75 2.64 4.75 6.08V21h-4v-5.6c0-1.34-.03-3.06-1.86-3.06-1.87 0-2.15 1.46-2.15 2.96V21h-4V9z",
        tile: "#0A66C2",
        ready: false,
      },
      { id: "threads", label: "Threads", ...brand(siThreads), ready: false },
      { id: "twitch", label: "Twitch", ...brand(siTwitch), ready: false },
      { id: "dailymotion", label: "Dailymotion", ...brand(siDailymotion), ready: false },
    ],
  },
  {
    label: "Text",
    items: [
      {
        id: "text_styler",
        label: "Text Styler",
        icon: Type,
        tile: "linear-gradient(135deg,#2952E3,#4F7BFF)",
        ready: true,
      },
      {
        id: "text_tools",
        label: "Text Utilities",
        icon: Wand2,
        tile: "linear-gradient(135deg,#FF5238,#C41227)",
        ready: true,
      },
      {
        id: "text_markdown",
        label: "Markdown",
        icon: FileCode2,
        tile: "linear-gradient(135deg,#134E5E,#0B111E)",
        ready: true,
      },
      {
        id: "text_crypto",
        label: "Cryptography",
        icon: Lock,
        tile: "linear-gradient(135deg,#7C3AED,#4F46E5)",
        ready: true,
      },
    ],
  },
  {
    label: "Barcodes",
    items: [
      {
        id: "barcode_qr",
        label: "QR Codes",
        icon: QrCode,
        tile: "linear-gradient(135deg,#0F172A,#2563EB)",
        ready: true,
      },
      {
        id: "barcode_linear",
        label: "1D Barcodes",
        icon: Barcode,
        tile: "linear-gradient(135deg,#059669,#0D9488)",
        ready: true,
      },
      {
        id: "barcode_dynamic",
        label: "Dynamic Codes",
        icon: ScanLine,
        tile: "linear-gradient(135deg,#E11D2E,#FF5238)",
        ready: true,
      },
      {
        id: "barcode_tools",
        label: "Code Tools",
        icon: ScanSearch,
        tile: "linear-gradient(135deg,#7C3AED,#DB2777)",
        ready: true,
      },
    ],
  },
  {
    label: "File Tools",
    items: [
      { id: "file_compress", label: "Compressor", icon: Minimize2, tile: "linear-gradient(135deg,#1E6BFF,#0B3FB0)", ready: true },
      { id: "pdf_convert", label: "PDF Converter", icon: FileOutput, tile: "linear-gradient(135deg,#E11D2E,#8F0F1B)", ready: true },
      { id: "pdf_organize", label: "Organize PDF", icon: Files, tile: "linear-gradient(135deg,#134E5E,#2A7F93)", ready: true },
      { id: "pdf_edit", label: "Edit PDF", icon: PenLine, tile: "linear-gradient(135deg,#D9680B,#F59E4C)", ready: true },
      { id: "pdf_protect", label: "Protect & Repair", icon: ShieldCheck, tile: "linear-gradient(135deg,#059669,#065F46)", ready: true },
      { id: "pdf_smart", label: "Smart PDF", icon: Sparkles, tile: "linear-gradient(135deg,#7C3AED,#4F46E5)", ready: true },
    ],
  },
  {
    label: "AI Tools",
    items: [
      { id: "offline_ai", label: "Offline Models", icon: Cpu, ready: false },
      { id: "video_generation", label: "Video Generation", icon: Clapperboard, ready: false },
    ],
  },
  {
    label: "Library",
    items: [
      { id: "downloads", label: "Downloads", icon: Download, ready: true },
      { id: "settings", label: "Settings", icon: Settings, ready: true },
    ],
  },
];

export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
