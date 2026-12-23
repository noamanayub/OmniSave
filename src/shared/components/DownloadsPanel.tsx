import {
  CheckCircle2,
  FileText,
  FolderOpen,
  Play,
  Square,
  X,
  XCircle,
} from "lucide-react";

import type { DownloadJobItem } from "../types/media";
import { StatusNotice } from "./StatusNotice";

interface DownloadsPanelProps {
  jobs: DownloadJobItem[];
  onCancelJob: (jobId: string) => void;
  onRemoveJob: (jobId: string) => void;
  onRevealFile: (filePath: string) => void;
  onPlayLocalFile: (job: DownloadJobItem) => void;
}

export function DownloadsPanel({
  jobs,
  onCancelJob,
  onRemoveJob,
  onRevealFile,
  onPlayLocalFile,
}: DownloadsPanelProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-3 flex items-baseline justify-between">
        <div>
          <h2 className="text-[15px] font-bold tracking-tight text-[var(--text-primary)]">
            Download Activity
          </h2>
          <p className="text-[11px] font-medium text-[var(--text-secondary)]">
            {jobs.length} {jobs.length === 1 ? "item" : "items"} in session
          </p>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-1">
        {jobs.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-[16px] bg-[var(--surface-card)]/75 p-4 text-center">
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Ready for downloads
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              Your active MP4 videos, audio tracks, images, and documents will appear here.
            </p>
          </div>
        ) : (
          jobs.map((job) => {
            const isActive =
              job.status === "starting" ||
              job.status === "downloading" ||
              job.status === "processing";

            return (
              <div
                key={job.jobId}
                className="rounded-[18px] bg-[var(--surface-card)] p-3 shadow-[0_8px_20px_rgba(15,15,15,0.04)] transition hover:shadow-[0_12px_24px_rgba(15,15,15,0.08)]"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                    {job.thumbnailUrl ? (
                      <img
                        src={job.thumbnailUrl}
                        alt={job.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[var(--accent-soft)] text-[10px] font-bold text-[var(--accent)]">
                        {job.mediaType === "document" ? <FileText className="h-4 w-4" strokeWidth={1.8} /> : "TP"}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {job.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
                      {job.modeLabel}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {isActive && (
                      <button
                        type="button"
                        onClick={() => onCancelJob(job.jobId)}
                        aria-label="Stop download"
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] transition hover:bg-[var(--accent)] hover:text-white"
                      >
                        <Square className="h-3 w-3 fill-current" />
                      </button>
                    )}

                    {job.status === "completed" && (
                      <>
                        {job.filePath && (job.mediaType === "video" || job.mediaType === "audio") && (
                          <button
                            type="button"
                            onClick={() => onPlayLocalFile(job)}
                            aria-label="Play downloaded file"
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0F0F0F] text-white shadow-sm transition hover:bg-[#262626] active:scale-95 dark:bg-white dark:text-[#0F0F0F]"
                          >
                            <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                          </button>
                        )}
                        {job.filePath && (
                          <button
                            type="button"
                            onClick={() => onRevealFile(job.filePath!)}
                            aria-label="Show file in folder"
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-primary)] transition hover:bg-[#0F0F0F]/10 dark:hover:bg-white/15"
                          >
                            <FolderOpen className="h-3.5 w-3.5" strokeWidth={1.8} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveJob(job.jobId)}
                          aria-label="Remove item from list"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-red-500/10 hover:text-red-600"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                      </>
                    )}

                    {job.status === "failed" && (
                      <button
                        type="button"
                        onClick={() => onRemoveJob(job.jobId)}
                        aria-label="Remove failed item"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-red-500 transition hover:bg-red-500/12 hover:text-red-600 active:scale-95"
                      >
                        <XCircle className="h-4 w-4" strokeWidth={1.9} />
                      </button>
                    )}
                  </div>
                </div>

                {isActive && (
                  <div className="mt-2.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-all duration-200"
                        style={{ width: `${Math.max(4, Math.min(100, job.percent))}%` }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-[var(--text-secondary)] tabular-nums">
                      <span>{Math.round(job.percent)}%</span>
                      <span>
                        {!job.speed || /^n\/?a$/i.test(job.speed.trim()) ? "Downloading" : job.speed}
                      </span>
                      <span>
                        {!job.eta || /^n\/?a$/i.test(job.eta.trim()) ? "Calculating..." : job.eta}
                      </span>
                    </div>
                  </div>
                )}

                {job.status === "completed" && (
                  <div className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>{job.message ?? "Saved cleanly"}</span>
                  </div>
                )}

                {job.status === "failed" && job.message && (
                  <StatusNotice
                    variant="error"
                    layout="compact"
                    message={job.message}
                    className="mt-2"
                  />
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
