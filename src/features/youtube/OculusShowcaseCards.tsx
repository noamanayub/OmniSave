import { useState } from "react";

import type { StudioModeTab } from "../../shared/types/media";

interface ShowcaseCardData {
  id: StudioModeTab;
  tag: string;
  title: string;
  metric: string;
  cta: string;
  description: string;
  gradStart: string;
  gradMid: string;
  gradEnd: string;
  glowColor: string;
  tilt: "left" | "center" | "right";
}

const CARDS: ShowcaseCardData[] = [
  {
    id: "audio_only",
    tag: "320K",
    title: "Music & Audio",
    metric: "MP3, M4A, FLAC",
    cta: "Audio",
    description:
      "Extract studio-grade audio tracks from any YouTube song, podcast, or video with cover artwork and track details embedded.",
    gradStart: "#FF4B2B",
    gradMid: "#E11D2E",
    gradEnd: "#991B1B",
    glowColor: "rgba(225, 29, 46, 0.32)",
    tilt: "left",
  },
  {
    id: "video_with_audio",
    tag: "4K",
    title: "Videos & Live",
    metric: "MP4 + AAC Sound",
    cta: "Watch",
    description:
      "Watch any YouTube video, Short, or live stream right here, then save complete high-definition MP4 files with synchronized audio.",
    gradStart: "#134E5E",
    gradMid: "#111A2E",
    gradEnd: "#0B0F1A",
    glowColor: "rgba(11, 15, 26, 0.36)",
    tilt: "center",
  },
  {
    id: "images",
    tag: "HD",
    title: "Thumbnails",
    metric: "DP & Banner",
    cta: "Artwork",
    description:
      "Preview and download full-resolution video thumbnails, channel profile pictures, and channel banners in JPG, PNG, WEBP, or AVIF.",
    gradStart: "#00D2FF",
    gradMid: "#1E6BFF",
    gradEnd: "#1536A8",
    glowColor: "rgba(30, 107, 255, 0.32)",
    tilt: "right",
  },
];

/** Exact Oculus-style smooth rounded trapezoid shape (wider at top, tapered inward at bottom). */
function TaperedCardShape({
  id,
  gradStart,
  gradMid,
  gradEnd,
  tilt,
}: {
  id: string;
  gradStart: string;
  gradMid: string;
  gradEnd: string;
  tilt: "left" | "center" | "right";
}) {
  // Distinct interlocking Oculus silhouettes:
  // left flares down-right (Angry Birds), center tapers down-inward (ADR1FT/Vader), right flares down-left (mirrored)
  const path =
    tilt === "left"
      ? "M 48 10 L 166 10 C 194 10 208 24 214 52 L 234 196 C 238 224 222 242 194 242 L 48 242 C 20 242 6 226 6 198 L 6 54 C 6 26 20 10 48 10 Z"
      : tilt === "right"
        ? "M 74 10 L 192 10 C 220 10 234 26 234 54 L 234 198 C 234 226 220 242 192 242 L 46 242 C 18 242 2 224 6 196 L 26 52 C 32 24 46 10 74 10 Z"
        : "M 48 8 L 192 8 C 222 8 236 24 232 54 L 214 198 C 210 226 194 244 166 244 L 74 244 C 46 244 30 226 26 198 L 8 54 C 4 24 18 8 48 8 Z";

  return (
    <svg
      viewBox="0 0 240 250"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`card-grad-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={gradStart} />
          <stop offset="52%" stopColor={gradMid} />
          <stop offset="100%" stopColor={gradEnd} />
        </linearGradient>
        <linearGradient id={`card-sheen-${id}`} x1="0.2" y1="0" x2="0.8" y2="0.7">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path} fill={`url(#card-grad-${id})`} />
      <path d={path} fill={`url(#card-sheen-${id})`} />
    </svg>
  );
}

/** Transparent 3D studio headphones + vinyl disc cutout (zero background). */
function MusicCutout({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 140 140" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="hp-band" x1="20" y1="12" x2="115" y2="95" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B3E47" />
          <stop offset="50%" stopColor="#171920" />
          <stop offset="100%" stopColor="#090A0D" />
        </linearGradient>
        <linearGradient id="hp-metal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
        <radialGradient id="vinyl-disc" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="65%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#020617" />
        </radialGradient>
      </defs>
      {/* Floating vinyl disc behind right side */}
      <circle cx="96" cy="78" r="34" fill="url(#vinyl-disc)" />
      <circle cx="96" cy="78" r="24" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="1.5" />
      <circle cx="96" cy="78" r="15" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="1.5" />
      <circle cx="96" cy="78" r="10" fill="#FF4B2B" />
      <circle cx="96" cy="78" r="3" fill="#FFFFFF" />
      {/* 3D Headphones headband */}
      <path
        d="M24 76 C24 36, 98 36, 98 76"
        stroke="url(#hp-band)"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M28 73 C28 41, 94 41, 94 73"
        stroke="#FFFFFF"
        strokeOpacity="0.22"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Left earcup */}
      <rect x="14" y="66" width="22" height="42" rx="11" fill="url(#hp-band)" />
      <rect x="17" y="72" width="6" height="30" rx="3" fill="url(#hp-metal)" fillOpacity="0.6" />
      <rect x="32" y="70" width="9" height="34" rx="4.5" fill="#272A33" />
      {/* Right earcup */}
      <rect x="86" y="66" width="22" height="42" rx="11" fill="url(#hp-band)" />
      <rect x="99" y="72" width="6" height="30" rx="3" fill="url(#hp-metal)" fillOpacity="0.6" />
      <rect x="81" y="70" width="9" height="34" rx="4.5" fill="#272A33" />
      {/* Floating glossy music note */}
      <path
        d="M66 26 V54 C66 58.4 62.2 62 57.5 62 C52.8 62 49 58.4 49 54 C49 49.6 52.8 46 57.5 46 C59.2 46 60.8 46.5 62 47.3 V31 L82 24 V47 C82 51.4 78.2 55 73.5 55 C68.8 55 65 51.4 65 47"
        fill="#FFFFFF"
        fillOpacity="0.95"
      />
    </svg>
  );
}

/** Transparent 3D cinema display + clapper + glowing play badge cutout (zero background). */
function VideoCutout({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 156 146" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="vid-body" x1="16" y1="22" x2="136" y2="122" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="48%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#090D16" />
        </linearGradient>
        <linearGradient id="vid-play" x1="56" y1="44" x2="104" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF3B30" />
          <stop offset="100%" stopColor="#C8001A" />
        </linearGradient>
        <linearGradient id="vid-clap" x1="18" y1="10" x2="128" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
      </defs>
      {/* Tilted cinema top bar */}
      <g transform="rotate(-11 72 34)">
        <rect x="20" y="18" width="108" height="20" rx="7" fill="url(#vid-clap)" />
        <path d="M36 18 L48 18 L40 38 L28 38 Z" fill="#0F172A" />
        <path d="M62 18 L74 18 L66 38 L54 38 Z" fill="#0F172A" />
        <path d="M88 18 L100 18 L92 38 L80 38 Z" fill="#0F172A" />
      </g>
      {/* Main 3D glass cinema screen */}
      <rect x="18" y="42" width="116" height="80" rx="20" fill="url(#vid-body)" />
      <rect x="22" y="46" width="108" height="72" rx="16" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="2" />
      {/* Glossy red play sphere */}
      <circle cx="76" cy="82" r="24" fill="url(#vid-play)" />
      <path d="M70 71.5 L88 82 L70 92.5 Z" fill="#FFFFFF" />
      {/* Floating 4K lens ring top-right */}
      <circle cx="126" cy="54" r="16" fill="#0F172A" stroke="#38BDF8" strokeWidth="3" />
      <circle cx="126" cy="54" r="8" fill="#38BDF8" fillOpacity="0.45" />
      <circle cx="123" cy="51" r="2.5" fill="#FFFFFF" />
    </svg>
  );
}

/** Transparent 3D layered gallery frames + metallic camera lens cutout (zero background). */
function ArtCutout({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 144 140" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="art-sky" x1="20" y1="20" x2="110" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="50%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id="art-lens" x1="64" y1="62" x2="128" y2="126" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="55%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
      </defs>
      {/* Back tilted photo frame */}
      <g transform="rotate(-12 60 66)">
        <rect x="18" y="22" width="76" height="86" rx="14" fill="#FFFFFF" />
        <rect x="24" y="28" width="64" height="60" rx="10" fill="#38BDF8" />
        <path d="M24 76 L46 56 L64 72 L76 62 L88 78 V88 H24 Z" fill="#0284C7" />
      </g>
      {/* Front photo frame */}
      <g transform="rotate(6 76 64)">
        <rect x="34" y="16" width="78" height="88" rx="15" fill="#FFFFFF" />
        <rect x="40" y="22" width="66" height="62" rx="10" fill="url(#art-sky)" />
        <circle cx="58" cy="40" r="8" fill="#FFFBEB" />
        <path d="M40 74 L60 54 L78 70 L90 58 L106 76 V84 H40 Z" fill="#1E1B4B" fillOpacity="0.82" />
      </g>
      {/* 3D Camera lens floating bottom-right */}
      <circle cx="102" cy="96" r="26" fill="url(#art-lens)" stroke="#FFFFFF" strokeWidth="3" />
      <circle cx="102" cy="96" r="16" fill="#0EA5E9" fillOpacity="0.28" stroke="#38BDF8" strokeWidth="2.5" />
      <circle cx="102" cy="96" r="7" fill="#020617" />
      <circle cx="96" cy="89" r="3.5" fill="#FFFFFF" fillOpacity="0.9" />
    </svg>
  );
}

export function OculusShowcaseCards({
  onSelectMode,
}: {
  onSelectMode: (mode: StudioModeTab) => void;
}) {
  const [featuredId, setFeaturedId] = useState<StudioModeTab>("video_with_audio");
  const featured = CARDS.find((c) => c.id === featuredId) ?? CARDS[1];

  return (
    <section className="rounded-[26px] bg-[var(--surface-card)] px-6 pb-7 pt-6 shadow-[0_14px_36px_rgba(15,15,15,0.05)]">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
          Explore YouTube Studio
        </h1>
        <span className="text-xs font-medium text-[var(--text-secondary)]">
          Paste any link above to start
        </span>
      </div>

      <div className="mt-10 flex items-end justify-center gap-2 pb-2 pt-6">
        {CARDS.map((card) => {
          const isFeatured = card.id === featured.id;

          return (
            <div
              key={card.id}
              onMouseEnter={() => setFeaturedId(card.id)}
              onClick={() => {
                setFeaturedId(card.id);
                onSelectMode(card.id);
              }}
              style={{
                filter: isFeatured
                  ? `drop-shadow(0 24px 28px ${card.glowColor})`
                  : "drop-shadow(0 12px 18px rgba(15, 15, 15, 0.14))",
              }}
              className={`group relative flex cursor-pointer flex-col items-center justify-end text-center text-white transition-all duration-300 ease-out ${isFeatured
                ? "z-20 h-[266px] w-[262px] -translate-y-2 px-9 pb-7 pt-5"
                : "z-10 h-[216px] w-[208px] px-7 pb-6 pt-4 opacity-95 hover:opacity-100"
                }`}
            >
              <TaperedCardShape
                id={card.id}
                gradStart={card.gradStart}
                gradMid={card.gradMid}
                gradEnd={card.gradEnd}
                tilt={card.tilt}
              />

              {/* Large transparent-background 3D cutout filling upper card & popping over top edge */}
              <div
                className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 transition-transform duration-300 ease-out group-hover:-translate-y-2 group-hover:scale-105 ${isFeatured ? "-top-12 h-[160px] w-[170px]" : "-top-10 h-[122px] w-[132px]"
                  }`}
                style={{ filter: "drop-shadow(0 16px 20px rgba(0, 0, 0, 0.34))" }}
              >
                {card.id === "audio_only" ? (
                  <MusicCutout className="h-full w-full" />
                ) : card.id === "video_with_audio" ? (
                  <VideoCutout className="h-full w-full" />
                ) : (
                  <ArtCutout className="h-full w-full" />
                )}
              </div>

              {/* Centered card title + badge */}
              <div className="relative z-10 flex items-center justify-center gap-1.5">
                <h3
                  className={`truncate font-extrabold tracking-tight text-white ${isFeatured ? "text-[16px]" : "text-[13px]"
                    }`}
                >
                  {card.title}
                </h3>
                <span className="shrink-0 rounded-md bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold text-[#0F0F0F]">
                  {card.tag}
                </span>
              </div>

              {/* Centered subtitle */}
              <p className="relative z-10 mt-1 text-[11px] font-medium text-white/80">
                {card.metric}
              </p>

              {/* Centered frosted pill button with comfortable bottom clearance */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFeaturedId(card.id);
                  onSelectMode(card.id);
                }}
                className="relative z-10 mt-3 rounded-full bg-white/20 px-5 py-1.5 text-[11px] font-bold text-white backdrop-blur-md transition hover:bg-white/30 active:scale-95"
              >
                {card.cta}
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom spotlight info bar */}
      <div className="mt-6 flex flex-col gap-1.5 px-1">
        <div className="flex items-center gap-2.5">
          <span className="rounded-md bg-[#0F0F0F] px-2 py-0.5 text-[11px] font-extrabold text-white dark:bg-white dark:text-[#0F0F0F]">
            {featured.tag}
          </span>
          <h2 className="text-base font-extrabold tracking-tight text-[var(--text-primary)]">
            {featured.title}
          </h2>
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            {featured.metric}
          </span>
        </div>
        <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)]">
          {featured.description}
        </p>
      </div>
    </section>
  );
}
