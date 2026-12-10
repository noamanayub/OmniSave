import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ClipboardPaste, FolderOpen, Loader2, Search, X } from "lucide-react";

import { OfflineModelsView } from "./features/offline-models/OfflineModelsView";
import { VideoGenerationView } from "./features/video-generation/VideoGenerationView";
import { MODE_TABS } from "./features/youtube/constants";
import { YouTubeOptionsPanel } from "./features/youtube/YouTubeOptionsPanel";
import { YouTubeStudio } from "./features/youtube/YouTubeStudio";
import { useYouTubeStudio } from "./features/youtube/useYouTubeStudio";
import { ComingSoonView } from "./shared/components/ComingSoonView";
import { DownloadsPanel } from "./shared/components/DownloadsPanel";
import { DOWNLOAD_FILTERS, DownloadsView, type DownloadsFilter } from "./shared/components/DownloadsView";
import { FeedbackOverlay, type FeedbackEffect } from "./shared/components/FeedbackOverlay";
import { PageTabs } from "./shared/components/PageTabs";
import { SettingsView } from "./shared/components/SettingsView";
import { Sidebar } from "./shared/components/Sidebar";
import { NAV_ITEMS, type NavSection } from "./shared/config/navigation";
import { useSmoothScroll } from "./shared/hooks/useSmoothScroll";
import {
  cancelDownload,
  getOfflineModelSlots,
  getToolchainStatus,
  pickDownloadFolder,
  revealDownloadedFile,
  subscribeDownloadProgress,
} from "./shared/services/tauriBridge";
import type { DownloadJobItem, OfflineModelSlot, ToolchainStatus } from "./shared/types/media";
import { friendlyError } from "./shared/utils/friendlyError";

// Sections with their own page; any other not-ready platform shows ComingSoonView.
const OWN_PAGE: NavSection[] = ["youtube", "downloads", "offline_ai", "video_generation", "settings"];

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>("youtube");
  const [downloadsFilter, setDownloadsFilter] = useState<DownloadsFilter>("all");

  const [toolchain, setToolchain] = useState<ToolchainStatus | null>(null);
  const [outputDir, setOutputDir] = useState<string>("");
  const [offlineSlots, setOfflineSlots] = useState<OfflineModelSlot[]>([]);
  const [jobs, setJobs] = useState<DownloadJobItem[]>([]);
  const [toast, setToast] = useState<{ message: string; kind: "info" | "error" } | null>(null);
  const [feedbackEffect, setFeedbackEffect] = useState<FeedbackEffect | null>(null);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const rightScrollRef = useRef<HTMLElement | null>(null);

  useSmoothScroll(mainScrollRef);
  useSmoothScroll(rightScrollRef);

  const triggerFeedback = useCallback((type: "success" | "failed") => {
    setFeedbackEffect({ type, id: Date.now() });
  }, []);

  const showToast = useCallback((message: string, kind: "info" | "error" = "info") => {
    setToast({ message, kind });
    window.setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, kind === "error" ? 4800 : 3600);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  useEffect(() => {
    getToolchainStatus()
      .then((status) => {
        setToolchain(status);
        setOutputDir(status.defaultDownloadDir);
      })
      .catch(() => {});

    getOfflineModelSlots()
      .then(setOfflineSlots)
      .catch(() => {});

    let unlisten: (() => void) | undefined;
    subscribeDownloadProgress((evt) => {
      if (evt.status === "completed") {
        triggerFeedback("success");
      } else if (evt.status === "failed") {
        triggerFeedback("failed");
      }
      setJobs((prev) =>
        prev.map((job) => {
          if (job.jobId !== evt.jobId) return job;
          const nextStatus =
            evt.status === "completed" ||
            evt.status === "failed" ||
            evt.status === "processing" ||
            evt.status === "downloading"
              ? evt.status
              : "starting";
          return {
            ...job,
            status: nextStatus,
            percent: evt.percent,
            speed: evt.speed,
            eta: evt.eta,
            filePath: evt.filePath ?? job.filePath,
            message: evt.message && evt.status === "failed" ? friendlyError(evt.message) : job.message,
          };
        }),
      );
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      unlisten?.();
    };
  }, []);

  const yt = useYouTubeStudio({
    outputDir: outputDir || toolchain?.defaultDownloadDir || "",
    setJobs,
    showToast,
    onShowStudio: () => setActiveSection("youtube"),
    onFeedback: triggerFeedback,
  });

  const handleRemoveJob = useCallback((jobId: string) => {
    setJobs((prev) => prev.filter((j) => j.jobId !== jobId));
  }, []);

  const handleChooseFolder = async () => {
    const picked = await pickDownloadFolder(outputDir);
    if (picked) {
      setOutputDir(picked);
      showToast("Updated download folder");
    }
  };

  const activeDownloadsCount = useMemo(
    () =>
      jobs.filter(
        (j) =>
          j.status === "starting" ||
          j.status === "downloading" ||
          j.status === "processing",
      ).length,
    [jobs],
  );

  return (
    <div
      className="flex h-screen w-screen overflow-hidden bg-[var(--surface-canvas)] text-[var(--text-primary)]"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const dropped =
          e.dataTransfer.getData("text/uri-list") ||
          e.dataTransfer.getData("text/plain");
        if (dropped && dropped.startsWith("http")) {
          yt.setUrlInput(dropped.trim());
          yt.handleInspect(dropped.trim());
        }
      }}
    >
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        activeDownloadsCount={activeDownloadsCount}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden px-6 py-5">
        <header className="mb-4 flex flex-nowrap items-center justify-between gap-2">
          {activeSection === "youtube" ? (
            <PageTabs tabs={MODE_TABS} active={yt.modeTab} onSelect={yt.setModeTab} />
          ) : activeSection === "downloads" ? (
            <PageTabs tabs={DOWNLOAD_FILTERS} active={downloadsFilter} onSelect={setDownloadsFilter} />
          ) : (
            <h1 className="truncate text-base font-bold text-[var(--text-primary)]">
              {NAV_ITEMS.find((i) => i.id === activeSection)?.label}
            </h1>
          )}

          <button
            type="button"
            onClick={handleChooseFolder}
            title={outputDir}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface-card)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] shadow-[0_6px_14px_rgba(15,15,15,0.05)] transition hover:text-[var(--accent)]"
          >
            <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" strokeWidth={1.8} />
            <span className="max-w-[110px] truncate">
              {outputDir ? outputDir.split(/[\\/]/).pop() : "Downloads"}
            </span>
          </button>
        </header>

        {activeSection === "youtube" && (
          <div className="mb-4 flex">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                yt.handleInspect();
              }}
              className="flex min-w-[320px] flex-1 items-center gap-2 rounded-full bg-[var(--surface-card)] p-1.5 pl-4 shadow-[0_10px_28px_rgba(15,15,15,0.06)]"
            >
              <Search className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.8} />
              <input
                type="url"
                value={yt.urlInput}
                onChange={(e) => yt.setUrlInput(e.target.value)}
                placeholder="Paste a YouTube video, Short, live stream or channel link..."
                className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]"
              />
              <button
                type="button"
                onClick={yt.handlePasteFromClipboard}
                aria-label="Paste YouTube link from clipboard"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-secondary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
              >
                <ClipboardPaste className="h-4 w-4" strokeWidth={1.8} />
              </button>
              <button
                type="submit"
                disabled={yt.isInspecting}
                className="flex shrink-0 items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-white shadow-[0_8px_20px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-95 disabled:opacity-60"
              >
                {yt.isInspecting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Loading</span>
                  </>
                ) : (
                  <span>Load Preview</span>
                )}
              </button>
            </form>
          </div>
        )}

        {activeSection === "youtube" && yt.inspectError && (
          <div className="mb-4 rounded-2xl bg-[var(--accent-soft)] px-4 py-3 text-xs font-semibold text-[var(--accent)]">
            {yt.inspectError}
          </div>
        )}

        <div ref={mainScrollRef} className="smooth-scroll-fade min-h-0 flex-1 overflow-y-auto py-1 pr-1">
          {activeSection === "youtube" && <YouTubeStudio yt={yt} />}

          {!OWN_PAGE.includes(activeSection) && (
            <ComingSoonView title={NAV_ITEMS.find((i) => i.id === activeSection)?.label ?? ""} />
          )}

          {activeSection === "downloads" && (
            <DownloadsView
              jobs={downloadsFilter === "all" ? jobs : jobs.filter((j) => j.mediaType === downloadsFilter)}
              outputDir={outputDir}
              onChooseFolder={handleChooseFolder}
              onCancelJob={(id) => cancelDownload(id)}
              onRemoveJob={handleRemoveJob}
              onRevealFile={(p) => revealDownloadedFile(p)}
              onPlayLocalFile={yt.handlePlayLocalFile}
            />
          )}

          {activeSection === "offline_ai" && (
            <OfflineModelsView slots={offlineSlots} />
          )}

          {activeSection === "video_generation" && <VideoGenerationView />}

          {activeSection === "settings" && (
            <SettingsView toolchain={toolchain} outputDir={outputDir} onChooseFolder={handleChooseFolder} />
          )}
        </div>
      </main>

      <aside ref={rightScrollRef} className="smooth-scroll-fade flex h-full w-[320px] shrink-0 flex-col gap-3 overflow-y-auto bg-[var(--surface-card)]/60 p-4 backdrop-blur-2xl">
        {activeSection === "youtube" && (
          <div className="shrink-0">
            <YouTubeOptionsPanel yt={yt} latestJob={jobs[0]} />
          </div>
        )}

        <section className="flex min-h-[220px] flex-1 flex-col rounded-[18px] bg-[var(--surface-card)] p-3.5 shadow-[0_8px_22px_rgba(15,15,15,0.05)]">
          <DownloadsPanel
            jobs={jobs}
            onCancelJob={(id) => cancelDownload(id)}
            onRemoveJob={handleRemoveJob}
            onRevealFile={(p) => revealDownloadedFile(p)}
            onPlayLocalFile={yt.handlePlayLocalFile}
          />
        </section>
      </aside>

      {toast && (
        <div
          role={toast.kind === "error" ? "alert" : "status"}
          className={`fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-semibold shadow-[0_16px_36px_rgba(0,0,0,0.3)] ${
            toast.kind === "error"
              ? "bg-red-600 text-white"
              : "bg-[#0F0F0F] text-white dark:bg-white dark:text-[#0F0F0F]"
          }`}
        >
          {toast.kind === "error" && (
            <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={2.2} />
          )}
          <span>{toast.message}</span>
          {toast.kind === "error" && (
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss error notification"
              className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
            >
              <X className="h-3 w-3" strokeWidth={2.4} />
            </button>
          )}
        </div>
      )}

      <FeedbackOverlay
        effect={feedbackEffect}
        onComplete={() => setFeedbackEffect(null)}
      />
    </div>
  );
}
