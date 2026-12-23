import { FileText, Film, Image as ImageIcon, LayoutGrid, Music } from "lucide-react";

import { DownloadsPanel } from "./DownloadsPanel";
import type { PageTab } from "./PageTabs";
import type { DownloadJobItem } from "../types/media";

export type DownloadsFilter = "all" | DownloadJobItem["mediaType"];

export const DOWNLOAD_FILTERS: PageTab<DownloadsFilter>[] = [
  // Ink colors from the YouTube Studio showcase cards.
  { id: "all", label: "All", icon: LayoutGrid, color: "#111A2E" },
  { id: "video", label: "Videos", icon: Film, color: "#134E5E" },
  { id: "audio", label: "Music", icon: Music, color: "#E11D2E" },
  { id: "image", label: "Images", icon: ImageIcon, color: "#1E6BFF" },
  { id: "document", label: "Documents", icon: FileText, color: "#D9680B" },
];

interface Props {
  jobs: DownloadJobItem[];
  outputDir: string;
  onChooseFolder: () => void;
  onCancelJob: (jobId: string) => void;
  onRemoveJob: (jobId: string) => void;
  onRevealFile: (path: string) => void;
  onPlayLocalFile: (job: DownloadJobItem) => void;
}

export function DownloadsView({ jobs, outputDir, onChooseFolder, onCancelJob, onRemoveJob, onRevealFile, onPlayLocalFile }: Props) {
  return (
    <section className="rounded-[20px] bg-[var(--surface-card)] p-5 shadow-[0_12px_30px_rgba(15,15,15,0.05)]">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            My Downloads
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Saved in: {outputDir || "Downloads"}
          </p>
        </div>
        <button
          type="button"
          onClick={onChooseFolder}
          className="rounded-full bg-[var(--surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent)] hover:text-white"
        >
          Change Folder
        </button>
      </div>
      <DownloadsPanel
        jobs={jobs}
        onCancelJob={onCancelJob}
        onRemoveJob={onRemoveJob}
        onRevealFile={onRevealFile}
        onPlayLocalFile={onPlayLocalFile}
      />
    </section>
  );
}
