import type { ReactNode } from "react";
import { Play, type LucideIcon } from "lucide-react";

export type HeroArt = "reel" | "grid" | "profile" | "story" | "highlights";

export interface HeroPanel<T extends string> {
  tab: T;
  title: string;
  body: string;
  icon: LucideIcon;
  art: HeroArt;
  /** Top and bottom of the panel; neighbours continue each other's colour. */
  colors: [string, string];
}

const SCENES = [
  { sky: ["#FFB88A", "#FF6F61"], sun: "#FFF1C9", far: "#C9485B", near: "#7A2748" },
  { sky: ["#8FD3F4", "#4A8FE7"], sun: "#FFFFFF", far: "#2F6DB5", near: "#173F75" },
  { sky: ["#FDE7A9", "#F7A34B"], sun: "#FFFFFF", far: "#C96B32", near: "#6E3323" },
  { sky: ["#C7B8FF", "#7C5CE0"], sun: "#FFE3F1", far: "#5338A8", near: "#2B1B66" },
  { sky: ["#B7F0D8", "#3FB79A"], sun: "#FFFBE0", far: "#23806E", near: "#0E4742" },
  { sky: ["#FFC4DA", "#EE5C93"], sun: "#FFF4E3", far: "#A82F66", near: "#5C1640" },
];

/** A small drawn landscape that stands in for a photo. */
function Scene({ n, className = "" }: { n: number; className?: string }) {
  const s = SCENES[n % SCENES.length];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={`block ${className}`} style={{ background: `linear-gradient(${s.sky[0]}, ${s.sky[1]})` }}>
      <circle cx={n % 2 ? 30 : 68} cy="36" r="11" fill={s.sun} opacity="0.92" />
      <path d={n % 2 ? "M-60 100V72L-20 60 22 44 48 66 76 50 120 74 160 68V100Z" : "M-60 100V66L-20 70 14 62 40 42 70 68 96 54 160 74V100Z"} fill={s.far} />
      <path d={n % 3 ? "M-60 100V84Q10 66 50 82T160 76V100Z" : "M-60 100V78Q20 92 60 76T160 86V100Z"} fill={s.near} />
    </svg>
  );
}

const FRAME = "overflow-hidden rounded-[22px] ring-4 ring-white shadow-[0_24px_48px_rgba(0,0,0,0.32)]";
const line = (width: string) => <span className={`block h-2 rounded-full bg-white/85 ${width}`} />;

const ART: Record<HeroArt, ReactNode> = {
  reel: (
    <div className="relative">
      <Scene n={3} className="absolute -left-12 top-7 h-44 w-28 -rotate-12 rounded-[18px] opacity-70" />
      <Scene n={1} className="absolute -right-12 top-7 h-44 w-28 rotate-12 rounded-[18px] opacity-70" />
      <div className={`relative ${FRAME}`}>
        <Scene n={0} className="h-60 w-36" />
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#0F0F0F] shadow-lg">
            <Play className="ml-1 h-6 w-6 fill-current" />
          </span>
        </span>
        <span className="absolute inset-x-3 bottom-3 h-1.5 overflow-hidden rounded-full bg-white/40">
          <span className="block h-full w-3/5 rounded-full bg-white" />
        </span>
      </div>
    </div>
  ),
  grid: (
    <div className={`grid rotate-3 grid-cols-3 gap-1 bg-white ${FRAME}`}>
      {[1, 0, 4, 5, 2, 3, 4, 1, 0].map((n, i) => <Scene key={i} n={n} className="h-[74px] w-[66px]" />)}
    </div>
  ),
  profile: (
    <div className="flex flex-col items-center gap-4">
      <div className="rounded-full bg-white/30 p-2">
        <Scene n={5} className="h-36 w-36 rounded-full ring-4 ring-white" />
      </div>
      <div className="flex w-44 flex-col items-center gap-2">
        {line("w-28")}
        {line("w-44 opacity-60")}
        {line("w-36 opacity-60")}
      </div>
    </div>
  ),
  story: (
    <div className={`relative -rotate-3 ${FRAME}`}>
      <Scene n={2} className="h-60 w-36" />
      <span className="absolute inset-x-3 top-3 flex gap-1">
        {["bg-white", "bg-white", "bg-white/45", "bg-white/45"].map((tone, i) => <span key={i} className={`h-1 flex-1 rounded-full ${tone}`} />)}
      </span>
      <span className="absolute left-3 top-7 flex items-center gap-2">
        <Scene n={5} className="h-7 w-7 rounded-full ring-2 ring-white" />
        {line("w-14")}
      </span>
    </div>
  ),
  highlights: (
    <div className="grid grid-cols-2 gap-4">
      {[4, 0, 3, 1].map((n) => (
        <span key={n} className="rounded-full bg-white/25 p-1.5">
          <Scene n={n} className="h-24 w-24 rounded-full ring-[3px] ring-white" />
        </span>
      ))}
    </div>
  ),
};

/** Empty state of a platform page: one tall panel per tab, with the open one showing what it saves. */
export function PlatformHero<T extends string>({
  panels,
  active,
  onSelectTab,
}: {
  panels: HeroPanel<T>[];
  active: T;
  onSelectTab: (tab: T) => void;
}) {
  return (
    <section className="flex h-[max(440px,calc(100vh-220px))] gap-2" aria-label="What you can save">
      {panels.map(({ tab, title, body, icon: Icon, art, colors }) => {
        const open = tab === active;
        return (
          <button
            key={tab}
            type="button"
            aria-pressed={open}
            aria-label={title}
            onClick={() => onSelectTab(tab)}
            className={`group relative min-w-0 basis-[52px] overflow-hidden rounded-[26px] text-left text-white transition-[flex-grow,filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              open ? "cursor-default" : "hover:brightness-110"
            }`}
            style={{ flexGrow: open ? 9 : 0.4, background: `linear-gradient(165deg, ${colors[0]}, ${colors[1]})` }}
          >
            {open ? (
              <span className="animate-hero-reveal flex h-full flex-col">
                <span aria-hidden="true" className="flex min-h-0 flex-1 items-center justify-center overflow-hidden pt-4">
                  {ART[art]}
                </span>
                <span className="block bg-gradient-to-t from-black/45 to-transparent px-7 pb-7 pt-8">
                  <span className="block text-2xl font-extrabold leading-tight tracking-tight">{title}</span>
                  <span className="mt-2 block max-w-[420px] text-[13px] leading-relaxed text-white/90">{body}</span>
                </span>
              </span>
            ) : (
              <span className="flex h-full flex-col items-center justify-between py-6">
                <Icon className="h-5 w-5 shrink-0 transition-transform duration-300 group-hover:scale-110" strokeWidth={2} />
                <span className="rotate-180 whitespace-nowrap text-[13px] font-bold [writing-mode:vertical-rl]">{title}</span>
              </span>
            )}
          </button>
        );
      })}
    </section>
  );
}
