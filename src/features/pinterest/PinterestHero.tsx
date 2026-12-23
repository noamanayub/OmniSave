import type { ReactNode } from "react";
import { Play } from "lucide-react";

import type { PinterestModeTab } from "../../shared/types/media";

const COPY: Record<PinterestModeTab, { lead: string; word: string; body: string }> = {
  videos: { lead: "Save any Pinterest", word: "video", body: "Paste a video or idea pin to watch it here, then keep the best quality MP4 with sound." },
  images: { lead: "Save any Pinterest", word: "image", body: "Get the original picture behind any pin, with its caption. GIF pins stay animated." },
  boards: { lead: "Save a whole", word: "board", body: "Open a board to browse its pins, then keep every picture and video in one click." },
  profile: { lead: "Save any", word: "profile", body: "Enter an @username to keep the picture, cover and bio, and to open its boards." },
};

/** Leaves in pairs up a stem that starts at x, y. */
function Sprig({ x, y, pairs, color, turn = 0, size = 1 }: { x: number; y: number; pairs: number; color: string; turn?: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} fill={color}>
      <path d={`M0 0V${-pairs * 15 - 4}`} stroke={color} strokeWidth="1.4" />
      {Array.from({ length: pairs }, (_, i) => {
        const scale = 1 - i * 0.1;
        return [-1, 1].map((side) => (
          <path key={`${i}${side}`} transform={`translate(0 ${-i * 15 - 8}) scale(${side * scale} ${scale})`} d="M0 0C4-13 15-17 25-15 23-5 13 2 0 0Z" />
        ));
      })}
      <path transform={`translate(0 ${-pairs * 15 - 2})`} d="M0 0C-7-7-5-16 0-22 5-16 7-7 0 0Z" />
    </g>
  );
}

const PRINTS = {
  arches: {
    paper: "#F3E3D0",
    art: (
      <>
        <circle cx="70" cy="34" r="13" fill="#D9853B" />
        {[["#B5523B", 40], ["#F3E3D0", 32], ["#DDA27E", 28], ["#F3E3D0", 20], ["#7A2E2A", 16]].map(([fill, r]) => (
          <path key={r} fill={fill as string} d={`M${50 - +r} 150V${98}A${r} ${r} 0 0 1 ${50 + +r} 98V150Z`} />
        ))}
      </>
    ),
  },
  sprig: { paper: "#C9D2BD", art: <Sprig x={50} y={140} pairs={6} color="#3F5A45" size={1.15} /> },
  vase: {
    paper: "#EBC7B8",
    art: (
      <>
        <circle cx="50" cy="60" r="36" fill="#F6E4D8" />
        <Sprig x={47} y={92} pairs={3} color="#7A2E2A" turn={-16} size={0.8} />
        <Sprig x={53} y={92} pairs={4} color="#B5523B" turn={14} size={0.8} />
        <path d="M0 128H100V150H0Z" fill="#C98B74" />
        <path d="M43 88H57V95C70 101 74 112 70 122 68 130 62 134 50 134S32 130 30 122C26 112 30 101 43 95Z" fill="#FBF3EA" />
        <path d="M57 88V95C70 101 74 112 70 122 68 130 62 134 50 134 64 122 62 104 51 95V88Z" fill="#E6D3C2" />
      </>
    ),
  },
  cutouts: {
    paper: "#F7EFE3",
    art: (
      <>
        <path d="M12 26C30 8 58 14 56 36 55 52 36 48 30 62 22 78 4 60 12 26Z" fill="#23506B" />
        <path d="M58 62C80 50 98 66 90 88 84 106 60 104 52 90 46 78 48 68 58 62Z" fill="#E0A43A" />
        <path d="M14 104C28 88 48 98 48 116 48 134 30 144 18 134 8 126 6 114 14 104Z" fill="#C4472F" />
        <circle cx="78" cy="30" r="10" fill="#C4472F" />
        <Sprig x={74} y={142} pairs={2} color="#23506B" turn={12} size={0.75} />
      </>
    ),
  },
  lamp: {
    paper: "#D8B48C",
    art: (
      <>
        <path d="M0 122H100V150H0Z" fill="#8C5A3C" />
        <path d="M18 122V52C18 26 62 22 66 46" fill="none" stroke="#3B2A24" strokeWidth="1.8" />
        <path d="M52 60A14 14 0 0 1 80 60Z" fill="#3B2A24" />
        <path d="M54 60H78L94 122H38Z" fill="#F8E2B8" opacity="0.45" />
        <path d="M42 86C42 76 86 76 86 86V112H42Z" fill="#4F6B58" />
        <rect x="35" y="96" width="13" height="24" rx="6" fill="#3F5A45" />
        <rect x="80" y="96" width="13" height="24" rx="6" fill="#3F5A45" />
        <rect x="44" y="104" width="40" height="13" rx="5" fill="#66836E" />
        <path d="M43 120V129M85 120V129" stroke="#3B2A24" strokeWidth="2.4" />
      </>
    ),
  },
  coffee: {
    paper: "#6E2230",
    art: (
      <>
        <circle cx="50" cy="78" r="37" fill="#F2DFCF" />
        <circle cx="50" cy="78" r="29" fill="#E3C7B1" />
        <rect x="70" y="73" width="20" height="10" rx="5" fill="#FFF8F0" />
        <circle cx="50" cy="78" r="23" fill="#FFF8F0" />
        <circle cx="50" cy="78" r="19" fill="#9A5B36" />
        <path d="M50 91C38 83 37 71 44 70 48 69 50 73 50 75 50 73 52 69 56 70 63 71 62 83 50 91Z" fill="#F6E3CC" />
      </>
    ),
  },
  dunes: {
    paper: "#F0B487",
    art: (
      <>
        <circle cx="50" cy="56" r="22" fill="#FCEBD3" />
        <path d="M0 84C24 66 46 92 100 70V150H0Z" fill="#D9784F" />
        <path d="M0 104C36 84 62 116 100 94V150H0Z" fill="#B5523B" />
        <path d="M0 126C30 110 66 136 100 118V150H0Z" fill="#7A2E2A" />
      </>
    ),
  },
  portrait: {
    paper: "#E9B9A4",
    art: (
      <>
        <circle cx="50" cy="68" r="38" fill="#F4D9C8" />
        <path d="M27 68C24 36 44 28 56 32 76 36 78 62 74 84 72 100 78 108 70 112H30C24 100 30 90 27 68Z" fill="#4A2523" />
        <path d="M43 84H58V104C78 108 86 122 88 150H12C14 122 24 108 43 104Z" fill="#C98767" />
        <path d="M12 150C14 128 22 114 36 107 42 120 60 120 66 107 80 114 86 128 88 150Z" fill="#3F5A45" />
        <path d="M34 62C34 46 66 46 66 62V74C66 86 58 94 50 94S34 86 34 74Z" fill="#DDA080" />
        <path d="M31 68C32 50 44 44 54 42 60 50 66 54 69 66 74 44 62 36 50 36 36 36 28 48 31 68Z" fill="#4A2523" />
      </>
    ),
  },
} satisfies Record<string, { paper: string; art: ReactNode }>;

type PrintName = keyof typeof PRINTS;

function Print({ name, className }: { name: PrintName; className: string }) {
  const { paper, art } = PRINTS[name];
  return (
    <svg viewBox="0 0 100 150" preserveAspectRatio="xMidYMid slice" className={`block w-full shrink-0 ${className}`} style={{ background: paper }}>
      {art}
    </svg>
  );
}

const PIN = "rounded-[clamp(14px,3cqw,24px)]";
const SIDES: { className: string; pins: [PrintName, string][] }[] = [
  { className: "col-start-1 -mt-[9cqw]", pins: [["sprig", "aspect-[2/3]"], ["coffee", "aspect-square"], ["dunes", "aspect-[2/3]"], ["cutouts", "aspect-[3/4]"]] },
  { className: "col-start-2 mt-[240px]", pins: [["vase", "aspect-[2/3]"], ["arches", "aspect-[3/4]"], ["sprig", "aspect-[2/3]"]] },
  { className: "col-start-4 mt-[240px]", pins: [["lamp", "aspect-[3/4]"], ["cutouts", "aspect-[2/3]"], ["coffee", "aspect-square"]] },
  { className: "col-start-5 -mt-[3cqw]", pins: [["dunes", "aspect-square"], ["arches", "aspect-[2/3]"], ["portrait", "aspect-[3/4]"], ["vase", "aspect-[2/3]"]] },
];

const LIFT = "shadow-[0_24px_50px_rgba(60,20,15,0.28)]";

function FeaturedPin({ tab }: { tab: PinterestModeTab }) {
  if (tab === "profile") return <Print name="portrait" className={`aspect-square rounded-full ring-[6px] ring-[var(--surface-card)] ${LIFT}`} />;
  if (tab === "boards") {
    return (
      <div className={`flex flex-col gap-1 overflow-hidden ${PIN} ${LIFT}`}>
        <Print name="cutouts" className="aspect-[5/4]" />
        <div className="grid grid-cols-2 gap-1">
          <Print name="dunes" className="aspect-square" />
          <Print name="sprig" className="aspect-square" />
        </div>
      </div>
    );
  }
  return (
    <div className="relative">
      <Print name={tab === "videos" ? "dunes" : "sprig"} className={`aspect-[2/3] ${PIN} ${LIFT}`} />
      {tab === "videos" && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E60023] text-white shadow-lg">
            <Play className="ml-1 h-6 w-6 fill-current" />
          </span>
        </span>
      )}
    </div>
  );
}

/** Start screen: a headline for the open tab, framed by a wall of pins. */
export function PinterestHero({ tab }: { tab: PinterestModeTab }) {
  const { lead, word, body } = COPY[tab];
  return (
    <section className="@container relative h-[max(480px,calc(100vh-170px))] overflow-hidden rounded-[28px] bg-[var(--surface-card)] shadow-[0_18px_44px_rgba(15,15,15,0.07)]">
      <div
        aria-hidden="true"
        className="absolute inset-0 grid grid-cols-[1fr_1fr_1.5fr_1fr_1fr] items-start gap-[1.8cqw] px-[1.8cqw] [mask-image:linear-gradient(#000_72%,transparent)]"
      >
        {SIDES.map(({ className, pins }) => (
          <div key={className} className={`row-start-1 flex flex-col gap-[1.8cqw] ${className}`}>
            {pins.map(([name, shape]) => <Print key={name} name={name} className={`${shape} ${PIN}`} />)}
          </div>
        ))}
        <div key={tab} className="animate-hero-reveal col-start-3 row-start-1 mt-[210px] flex flex-col gap-[1.8cqw]">
          <FeaturedPin tab={tab} />
          <Print name="coffee" className={`aspect-[4/5] ${PIN}`} />
        </div>
      </div>

      <div key={tab} className="animate-hero-reveal relative mx-auto flex h-[210px] w-[60%] flex-col items-center justify-center text-center">
        <h2 className="text-[clamp(24px,5.4cqw,44px)] font-extrabold leading-[1.08] tracking-tight text-[var(--text-primary)]">
          {lead} <span className="text-[#E60023] dark:text-[#FF4D63]">{word}</span>
        </h2>
        <p className="mt-3 max-w-[380px] text-[13px] leading-relaxed text-[var(--text-secondary)]">{body}</p>
      </div>
    </section>
  );
}
