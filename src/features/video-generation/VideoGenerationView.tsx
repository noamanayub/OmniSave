import { Clapperboard } from "lucide-react";

// Hidden until `video_generation` is enabled in shared/config/navigation.ts.
export function VideoGenerationView() {
  return (
    <section className="rounded-[20px] bg-[var(--surface-card)] p-5 shadow-[0_12px_30px_rgba(15,15,15,0.05)]">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent)]">
        <Clapperboard className="h-3.5 w-3.5" strokeWidth={1.8} />
        <span>Coming Soon</span>
      </span>
      <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">Video Generation</h2>
      <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
        Create videos from prompts and clips using local models.
      </p>
    </section>
  );
}
