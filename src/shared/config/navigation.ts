import { Clapperboard, Cpu, Download, Settings, type LucideIcon } from "lucide-react";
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
        ready: false,
      },
      { id: "tiktok", label: "TikTok", ...brand(siTiktok), ready: false },
      { id: "facebook", label: "Facebook", ...brand(siFacebook), ready: false },
      { id: "x_twitter", label: "X (Twitter)", ...brand(siX), ready: false },
      { id: "pinterest", label: "Pinterest", ...brand(siPinterest), ready: false },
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
