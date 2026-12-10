import { Hourglass } from "lucide-react";

export function ComingSoonView({ title }: { title: string }) {
  return (
    <section className="rounded-[20px] bg-[var(--surface-card)] p-5 shadow-[0_12px_30px_rgba(15,15,15,0.05)]">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent)]">
        <Hourglass className="h-3.5 w-3.5" strokeWidth={1.8} />
        <span>Coming Soon</span>
      </span>
      <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">{title} Downloader</h2>
      <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
        {title} support is in progress. YouTube is fully available today.
      </p>
    </section>
  );
}
