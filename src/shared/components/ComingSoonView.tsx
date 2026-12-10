import { Download, Film, Music, Sparkles } from "lucide-react";

import type { NavItem, NavSection } from "../config/navigation";

interface ComingSoonViewProps {
  section?: NavSection;
  item?: NavItem;
  title?: string;
  subtitleLine1?: string;
  subtitleLine2?: string;
}

function BrandGlyph({ item, size = 28 }: { item?: NavItem; size?: number }) {
  if (item?.brandPath) {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="currentColor"
        aria-hidden="true"
      >
        <path d={item.brandPath} />
      </svg>
    );
  }
  if (item?.icon) {
    const Icon = item.icon;
    return <Icon style={{ width: size, height: size }} strokeWidth={2} />;
  }
  return <Sparkles style={{ width: size, height: size }} strokeWidth={2} />;
}

/** Unified Coming Soon hero: bold editorial typography with floating OmniSave brand stickers. */
export function ComingSoonView({
  item,
  title: explicitTitle,
  subtitleLine1 = "Native HD video, clean audio, and media downloads.",
  subtitleLine2 = "Arriving in OmniSave very soon!",
}: ComingSoonViewProps) {
  const title = explicitTitle ?? item?.label ?? "Platform";

  return (
    <section className="flex min-h-[380px] items-center justify-center overflow-hidden rounded-[28px] bg-[var(--surface-card)] px-6 py-10 shadow-[0_16px_40px_rgba(15,15,15,0.06)]">
      <div className="relative mx-auto flex w-full max-w-[560px] flex-col items-center px-4 py-14 text-center sm:px-24">
        {/* Top-right tilted oval sticker badge (Crimson Red) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-14 top-0 flex h-11 w-16 -rotate-12 items-center justify-center rounded-full bg-gradient-to-br from-[#FF5238] to-[#C41227] text-white shadow-[0_10px_20px_rgba(196,18,39,0.28)]"
        >
          <Music className="h-5 w-5" strokeWidth={2.2} />
        </div>

        {/* Bottom-left overlapping twin circular stickers (Platform Emblem + Electric Blue) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-2 hidden items-end sm:flex"
        >
          <div
            className="flex h-14 w-14 -rotate-6 items-center justify-center rounded-full text-white shadow-[0_12px_24px_rgba(15,15,15,0.18)]"
            style={{ background: item?.tile ?? "var(--accent)" }}
          >
            <BrandGlyph item={item} size={24} />
          </div>
          <div className="-ml-3 mb-0.5 flex h-10 w-10 rotate-6 items-center justify-center rounded-full bg-gradient-to-br from-[#1E6BFF] to-[#1542C4] text-white shadow-[0_10px_20px_rgba(30,107,255,0.28)]">
            <Film className="h-4 w-4" strokeWidth={2.2} />
          </div>
        </div>

        {/* Bottom-right round sticker badge (Deep Slate Teal) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 right-4 hidden h-12 w-12 rotate-12 items-center justify-center rounded-full bg-gradient-to-br from-[#134E5E] to-[#0B111E] text-white shadow-[0_12px_22px_rgba(11,17,30,0.24)] sm:flex"
        >
          <Download className="h-5 w-5" strokeWidth={2.2} />
        </div>

        {/* Bold editorial mixed headline */}
        <h2 className="relative z-10 flex flex-wrap items-baseline justify-center gap-x-2.5 text-3xl font-black leading-tight tracking-tight text-[var(--text-primary)] sm:text-[42px]">
          <span>{title},</span>
          <span className="-rotate-3 inline-block font-extrabold italic tracking-tight text-[#FF4D36] dark:text-[#FF3B30]">
            soon!
          </span>
        </h2>

        {/* Clean 2-line centered subtitle with safe clearance from side stickers */}
        <p className="relative z-10 mt-3 max-w-[280px] text-xs font-medium leading-relaxed text-[var(--text-secondary)]">
          {subtitleLine1}
          <br />
          {subtitleLine2}
        </p>
      </div>
    </section>
  );
}
