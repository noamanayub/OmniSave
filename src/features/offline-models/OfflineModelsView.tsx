import { useState } from "react";
import { AudioLines, Cpu, FileText, SlidersHorizontal, Sparkles } from "lucide-react";

import type { OfflineModelSlot } from "../../shared/types/media";

interface Props {
  slots: OfflineModelSlot[];
}

interface PocketTheme {
  pillBg: string;
  pillText: string;
  cardBg: string;
  bodyBg: string;
  pocketBg: string;
  pocketText: string;
  pocketPosition: "bottom" | "top";
  frameClass: string;
  frameSelectedClass: string;
  tiltClass: string;
  prompt: string;
  outputTitle: string;
  outputLines: string[];
  pocketLabel?: string;
  icon: typeof AudioLines;
}

const POCKET_THEMES: PocketTheme[] = [
  {
    pillBg: "bg-[#E11D2E]",
    pillText: "text-white",
    cardBg: "bg-[#FFF5F5]",
    bodyBg: "bg-[#FFD9D6]",
    pocketBg: "bg-gradient-to-br from-[#FF4B2B] via-[#E11D2E] to-[#991B1B]",
    pocketText: "text-white",
    pocketPosition: "bottom",
    frameClass: "border-[#E11D2E]/55 hover:border-[#E11D2E]",
    frameSelectedClass: "border-[#E11D2E] shadow-[0_18px_36px_rgba(225,29,46,0.25)]",
    tiltClass: "-rotate-3 group-hover:rotate-0 group-hover:-translate-y-2",
    prompt: "Create synced captions for this downloaded video",
    outputTitle: "Auto Subtitles",
    outputLines: ["00:00 Local audio loaded", "00:05 Fast speech recognition", "00:11 Saved as SRT captions"],
    icon: AudioLines,
  },
  {
    pillBg: "bg-[#134E5E]",
    pillText: "text-white",
    cardBg: "bg-[#F3F6F9]",
    bodyBg: "bg-[#D3E3E8]",
    pocketBg: "bg-gradient-to-br from-[#134E5E] via-[#111A2E] to-[#0B0F1A]",
    pocketText: "text-white",
    pocketPosition: "top",
    frameClass: "border-[#111A2E]/55 hover:border-[#111A2E]",
    frameSelectedClass: "border-[#111A2E] shadow-[0_18px_36px_rgba(11,15,26,0.3)]",
    tiltClass: "rotate-3 group-hover:rotate-0 group-hover:-translate-y-2",
    prompt: "Summarize this video into chapters and study notes",
    outputTitle: "Smart Chapters",
    outputLines: ["01 Quick overview", "02 Core concepts", "03 Actionable takeaways"],
    pocketLabel: "Always ready on your PC",
    icon: FileText,
  },
  {
    pillBg: "bg-[#1E6BFF]",
    pillText: "text-white",
    cardBg: "bg-[#F2F7FF]",
    bodyBg: "bg-[#CCE8FF]",
    pocketBg: "bg-gradient-to-br from-[#00D2FF] via-[#1E6BFF] to-[#1536A8]",
    pocketText: "text-white",
    pocketPosition: "bottom",
    frameClass: "border-[#1E6BFF]/55 hover:border-[#1E6BFF]",
    frameSelectedClass: "border-[#1E6BFF] shadow-[0_18px_36px_rgba(30,107,255,0.25)]",
    tiltClass: "rotate-2 group-hover:rotate-0 group-hover:-translate-y-2",
    prompt: "Separate vocals and music from this downloaded song",
    outputTitle: "Audio Stems",
    outputLines: ["Clean vocal stem", "Full instrumental track", "Zero cloud upload"],
    pocketLabel: "Zero cloud needed",
    icon: SlidersHorizontal,
  },
];

export function OfflineModelsView({ slots }: Props) {
  const [selectedId, setSelectedId] = useState<string>(slots[1]?.id ?? slots[0]?.id ?? "");
  const activeSlot = slots.find((s) => s.id === selectedId) ?? slots[1] ?? slots[0];

  return (
    <section className="rounded-[26px] bg-[var(--surface-card)] px-6 pb-7 pt-6 shadow-[0_14px_36px_rgba(15,15,15,0.05)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            Offline AI Studio
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Private Rust-hosted models that run locally on your computer with zero internet required.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent)]">
          <Cpu className="h-3.5 w-3.5" strokeWidth={1.8} />
          <span>Local Rust Host Ready</span>
        </span>
      </div>

      {/* 3 Tactile Pocket Cards matching reference layout */}
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {slots.map((slot, idx) => {
          const theme = POCKET_THEMES[idx % POCKET_THEMES.length];
          const Icon = theme.icon;
          const isSelected = activeSlot?.id === slot.id;

          return (
            <div
              key={slot.id}
              onMouseEnter={() => setSelectedId(slot.id)}
              onClick={() => setSelectedId(slot.id)}
              className={`group relative flex h-[312px] cursor-pointer flex-col justify-between overflow-hidden rounded-[26px] border-[2.5px] bg-[#F4F6FA] p-2.5 transition-all duration-300 dark:bg-[#0B0F1A] ${
                isSelected ? `${theme.frameSelectedClass} dark:border-white` : `${theme.frameClass} dark:border-white/25 dark:hover:border-white/60`
              }`}
            >
              {/* Top stitched pocket */}
              {theme.pocketPosition === "top" ? (
                <div
                  className={`relative z-10 flex h-[86px] items-center justify-center rounded-[18px] ${theme.pocketBg} p-2`}
                >
                  <div className="flex h-full w-full items-center justify-center rounded-[14px] border border-dashed border-white/45 px-3 text-center">
                    <span className={`text-[13px] font-extrabold leading-tight ${theme.pocketText}`}>
                      {theme.pocketLabel}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="relative z-0 h-[56px] rounded-[18px] bg-white/70 p-1.5 dark:bg-white/10">
                  <div className="h-full w-full rounded-[13px] border border-dashed border-[#111A2E]/20 dark:border-white/20" />
                </div>
              )}

              {/* Floating tilted inner AI preview card */}
              <div
                className={`relative z-20 -my-6 mx-0.5 rounded-[18px] ${theme.cardBg} p-2.5 text-[#1A1625] shadow-[0_14px_28px_rgba(24,16,48,0.16)] ring-2 ring-white transition-all duration-300 ease-out ${theme.tiltClass}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${theme.pillBg} ${theme.pillText}`}
                  >
                    <Icon className="h-2.5 w-2.5" strokeWidth={2.2} />
                    <span>{slot.installed ? "Ready" : "Soon"}</span>
                  </span>
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#1A1625]/10 text-[#1A1625]">
                    <Sparkles className="h-3 w-3" strokeWidth={2} />
                  </span>
                </div>

                {/* Mini user prompt bubble */}
                <div className="mt-2 ml-3 rounded-xl bg-white px-2.5 py-1.5 text-[9.5px] font-semibold leading-snug text-[#27203A] shadow-sm">
                  {theme.prompt}
                </div>

                {/* Colored local AI output section */}
                <div className={`mt-2 rounded-xl ${theme.bodyBg} p-2.5`}>
                  <p className="text-[10.5px] font-extrabold text-[#1A1625]">
                    {theme.outputTitle}
                  </p>
                  <div className="mt-1 flex flex-col gap-0.5 text-[9.5px] font-medium text-[#2E2640]">
                    {theme.outputLines.map((line) => (
                      <span key={line} className="truncate">
                        {line}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bottom stitched pocket */}
              {theme.pocketPosition === "bottom" ? (
                <div
                  className={`relative z-30 flex h-[78px] items-center justify-center rounded-[18px] ${theme.pocketBg} p-2 shadow-[0_-6px_18px_rgba(24,16,48,0.12)]`}
                >
                  <div className="flex h-full w-full items-center justify-center rounded-[14px] border border-dashed border-white/45 px-3 text-center">
                    {theme.pocketLabel ? (
                      <span className={`text-[13px] font-extrabold leading-tight ${theme.pocketText}`}>
                        {theme.pocketLabel}
                      </span>
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/25 text-white">
                        <Icon className="h-5 w-5" strokeWidth={2.2} />
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="relative z-30 h-[52px] rounded-[18px] bg-white/85 p-1.5 shadow-[0_-6px_16px_rgba(24,16,48,0.08)] dark:bg-white/10">
                  <div className="h-full w-full rounded-[13px] border border-dashed border-[#111A2E]/20 dark:border-white/20" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom spotlight info bar matching YouTube studio */}
      {activeSlot && (
        <div className="mt-6 flex flex-col gap-1.5 px-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-[#0F0F0F] px-2 py-0.5 text-[10px] font-extrabold uppercase text-white dark:bg-white dark:text-[#0F0F0F]">
              {activeSlot.installed ? "Ready" : "Coming Soon"}
            </span>
            <h2 className="text-base font-extrabold tracking-tight text-[var(--text-primary)]">
              {activeSlot.name}
            </h2>
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {activeSlot.capability}
            </span>
          </div>
          <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)]">
            {activeSlot.description}
          </p>
        </div>
      )}
    </section>
  );
}
