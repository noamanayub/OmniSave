import { useState } from "react";
import { Camera, Film, Grid3X3, Heart, Sparkles, UserCircle2 } from "lucide-react";

import type { InstagramModeTab } from "../../shared/types/media";

interface DeckCard {
  index: string;
  tab: InstagramModeTab;
  title: string;
  body: string;
  miniNote: string;
  icon: typeof Film;
  /** Per-card palette: light highlight, main, dark shade, soft tint. */
  colors: { light: string; main: string; dark: string; soft: string };
}

const DECK_CARDS: DeckCard[] = [
  {
    index: "01",
    tab: "reels",
    title: "Reels & HD Videos",
    body: "Paste any Instagram Reel link to preview it right here and save crisp MP4 video with full AAC audio.",
    miniNote: "Tap the card to explore DP, bio, posts, captions & stories.",
    icon: Film,
    colors: { light: "#FF6B4A", main: "#E11D2E", dark: "#991B1B", soft: "#FDE2E2" },
  },
  {
    index: "02",
    tab: "profile",
    title: "Profile DP & Bio",
    body: "Enter any @username or profile link to save full-resolution profile DP and copy the full bio in one click.",
    miniNote: "Export DP cleanly in JPG, PNG, WEBP, or AVIF.",
    icon: UserCircle2,
    colors: { light: "#C084FC", main: "#7C3AED", dark: "#5B21B6", soft: "#EDE4FE" },
  },
  {
    index: "03",
    tab: "posts",
    title: "Posts & Captions",
    body: "Download a specific post or grab all public posts at once, plus copy or save every caption as a text file.",
    miniNote: "Supports single photos, videos, carousels & captions.",
    icon: Grid3X3,
    colors: { light: "#38BDF8", main: "#1E6BFF", dark: "#1536A8", soft: "#DCE8FF" },
  },
  {
    index: "04",
    tab: "stories",
    title: "Stories & Highlights",
    body: "Inspect and save Instagram Stories cleanly with optional browser cookie support when Instagram asks for sign-in.",
    miniNote: "Fast native Rust downloads straight to your folder.",
    icon: Sparkles,
    colors: { light: "#FDBA4D", main: "#F97316", dark: "#C2410C", soft: "#FFEAD5" },
  },
];

export function InstagramDeckHero({
  onSelectTab,
}: {
  onSelectTab: (tab: InstagramModeTab) => void;
}) {
  const [cardIdx, setCardIdx] = useState(0);
  const active = DECK_CARDS[cardIdx];
  const Icon = active.icon;
  const c = active.colors;

  const handleNext = () => {
    const next = (cardIdx + 1) % DECK_CARDS.length;
    setCardIdx(next);
    onSelectTab(DECK_CARDS[next].tab);
  };

  return (
    <section className="relative overflow-hidden rounded-[26px] bg-[#141E38] px-6 py-8 text-white shadow-[0_18px_44px_rgba(15,23,42,0.22)] dark:bg-[#111114]">
      {/* Subtle ambient brand glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-20 blur-3xl"
        style={{ background: c.main }}
      />

      <div className="relative z-10 flex flex-col items-center justify-center gap-6 py-3 md:flex-row md:gap-10">
        {/* 3D Hinged Deck Folder matching reference image in OmniSave brand colors */}
        <div
          onClick={handleNext}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleNext();
            }
          }}
          className="group relative flex cursor-pointer items-center select-none"
          style={{ perspective: "1000px" }}
        >
          {/* Left 3D angled brand cover flap */}
          <div
            className="relative z-30 flex h-[242px] w-[116px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-[22px] shadow-[10px_18px_32px_rgba(0,0,0,0.34)] transition-[transform,background-color,border-color] duration-300 group-hover:-translate-x-1"
            style={{
              background: `linear-gradient(155deg, ${c.light} 0%, ${c.main} 62%, ${c.dark} 100%)`,
              transform: "rotateY(24deg) skewY(-4deg)",
              transformOrigin: "right center",
            }}
          >
            {/* Soft organic wave highlight on the cover flap */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-8 top-6 h-36 w-36 rounded-full bg-white/14 blur-md"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-10 right-0 h-28 w-28 rounded-full bg-black/15"
            />
            <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-white/75 text-white">
              <Camera className="h-6 w-6" strokeWidth={2} />
            </div>
          </div>

          {/* Stacked deck cards behind + interactive cream front card */}
          <div className="relative -ml-5 h-[228px] w-[206px]">
            {/* Back stacked cards */}
            <div
              aria-hidden="true"
              className="absolute inset-0 rotate-6 rounded-[22px] opacity-55 transition-[transform,background-color,border-color] duration-300 group-hover:rotate-8"
              style={{ background: c.light }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 -rotate-3 rounded-[22px] opacity-75 transition-[transform,background-color,border-color] duration-300 group-hover:-rotate-5"
              style={{ background: c.main }}
            />

            {/* Front cream card */}
            <div
              className="relative z-20 flex h-full w-full flex-col items-center justify-between rounded-[22px] border-[3px] bg-[#FFFDF8] px-5 py-5 text-center text-[#141E38] shadow-[0_18px_36px_rgba(0,0,0,0.28)] transition-[transform,background-color,border-color] duration-300 group-hover:-translate-y-1.5"
              style={{ borderColor: c.main }}
            >
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ background: c.soft, color: c.main }}
              >
                <Icon className="h-5 w-5" strokeWidth={2} />
              </div>

              <div className="my-auto">
                <h2 className="text-[14px] font-extrabold tracking-tight text-[#141E38]">
                  {active.title}
                </h2>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#475569]">
                  {active.body}
                </p>
              </div>

              <span className="text-sm font-black tracking-wider text-[#141E38] tabular-nums">
                {active.index}
              </span>
            </div>
          </div>
        </div>

        {/* Curved dashed arrow + floating tilted mini note card (matching reference bottom-right) */}
        <div className="relative flex flex-col items-center md:mt-16 md:items-start">
          <svg
            viewBox="0 0 92 58"
            fill="none"
            className="mb-1 hidden h-12 w-20 text-white/75 md:block"
            aria-hidden="true"
          >
            <path
              d="M78 52 C74 28, 52 14, 34 26 C24 33, 35 44, 42 35 C49 26, 36 10, 10 12"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeDasharray="4 4"
              strokeLinecap="round"
            />
            <path
              d="M16 7 L9 12 L15 18"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <button
            type="button"
            onClick={handleNext}
            className="w-[152px] rotate-6 rounded-[18px] bg-[#FFFDF8] p-3.5 text-left text-[#141E38] shadow-[0_14px_28px_rgba(0,0,0,0.28)] transition-[transform,background-color,border-color] duration-300 hover:rotate-2 hover:-translate-y-1 active:scale-95"
          >
            <Heart
              className="h-5 w-5"
              style={{ color: c.main }}
              strokeWidth={2.2}
            />
            <p className="mt-2 text-[10.5px] font-semibold leading-snug text-[#334155]">
              {active.miniNote}
            </p>
          </button>

          {/* Compact 01-04 selector buttons */}
          <div className="mt-4 flex items-center gap-1.5">
            {DECK_CARDS.map((card, i) => (
              <button
                key={card.index}
                type="button"
                onClick={() => {
                  setCardIdx(i);
                  onSelectTab(card.tab);
                }}
                style={i === cardIdx ? { background: card.colors.main } : undefined}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                  i === cardIdx ? "text-white" : "bg-white/12 text-white/75 hover:bg-white/20"
                }`}
              >
                {card.index}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
