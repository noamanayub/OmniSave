import { Cpu } from "lucide-react";

import type { OfflineModelSlot } from "../../shared/types/media";

interface Props {
  slots: OfflineModelSlot[];
}

export function OfflineModelsView({ slots }: Props) {
  return (
    <section className="rounded-[20px] bg-[var(--surface-card)] p-5 shadow-[0_12px_30px_rgba(15,15,15,0.05)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent)]">
            <Cpu className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>Works Without Internet</span>
          </span>
          <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
            Offline AI Tools
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            Smart tools that run on your own computer, so your videos never leave it. These tools are coming soon.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
        {slots.map((slot) => (
          <div
            key={slot.id}
            className="rounded-[20px] bg-[var(--surface-subtle)] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--accent)]">
                {slot.capability}
              </span>
              <span className="rounded-full bg-[var(--surface-card)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                {slot.installed ? "Ready" : "Coming Soon"}
              </span>
            </div>
            <h3 className="mt-2 text-sm font-bold text-[var(--text-primary)]">
              {slot.name}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {slot.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
