import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FolderOpen, X } from "lucide-react";

import { BarcodeOptionsPanel } from "./features/barcodes/BarcodeOptionsPanel";
import { CODE_TOOLS_TABS, CodeToolsView } from "./features/barcodes/CodeToolsView";
import { DYNAMIC_BARCODE_TABS, DynamicBarcodesView } from "./features/barcodes/DynamicBarcodesView";
import { LINEAR_STUDIO_TABS, LinearBarcodesView } from "./features/barcodes/LinearBarcodesView";
import { QR_STUDIO_TABS, QrCodesView } from "./features/barcodes/QrCodesView";
import { useBarcodeStudio } from "./features/barcodes/useBarcodeStudio";
import { FileToolsOptionsPanel } from "./features/file-tools/FileToolsOptionsPanel";
import { FileToolsStudio } from "./features/file-tools/FileToolsStudio";
import { isFilePage, toolTabs } from "./features/file-tools/tools";
import { useFileTools } from "./features/file-tools/useFileTools";
import { InstagramOptionsPanel } from "./features/instagram/InstagramOptionsPanel";
import { INSTAGRAM_TABS, InstagramStudio } from "./features/instagram/InstagramStudio";
import { useInstagramStudio } from "./features/instagram/useInstagramStudio";
import { OfflineModelsView } from "./features/offline-models/OfflineModelsView";
import { PinterestOptionsPanel } from "./features/pinterest/PinterestOptionsPanel";
import { PINTEREST_TABS, PinterestStudio } from "./features/pinterest/PinterestStudio";
import { usePinterestStudio } from "./features/pinterest/usePinterestStudio";
import { TEXT_CRYPTO_TABS, TextCryptoView } from "./features/text/TextCryptoView";
import { TEXT_MARKDOWN_TABS, TextMarkdownView } from "./features/text/TextMarkdownView";
import { TextOptionsPanel } from "./features/text/TextOptionsPanel";
import { TEXT_STYLER_TABS, TextStylerView } from "./features/text/TextStylerView";
import { TEXT_TOOLS_TABS, TextUtilitiesView } from "./features/text/TextUtilitiesView";
import { useTextStudio } from "./features/text/useTextStudio";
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
import { StatusNotice } from "./shared/components/StatusNotice";
import { MissingTool } from "./shared/components/ToolPacks";
import { UrlSearchBar } from "./shared/components/UrlSearchBar";
import { NAV_ITEMS, type NavSection } from "./shared/config/navigation";
import { SECTION_PACK, SECTION_PARTIAL_PACK, packById, type PackId } from "./shared/config/toolPacks";
import { useFeatureStatus } from "./shared/hooks/useFeatureStatus";
import { useHiddenSections } from "./shared/hooks/useHiddenSections";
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
const OWN_PAGE: NavSection[] = [
  "youtube",
  "instagram",
  "pinterest",
  "text_styler",
  "text_tools",
  "text_markdown",
  "text_crypto",
  "barcode_qr",
  "barcode_linear",
  "barcode_dynamic",
  "barcode_tools",
  "downloads",
  "offline_ai",
  "video_generation",
  "settings",
];

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const { hidden, setVisible } = useHiddenSections();
  const [activeSection, setActiveSection] = useState<NavSection>(
    () => NAV_ITEMS.find((i) => !hidden.includes(i.id))!.id,
  );
  const { status: features, isChecking, refresh: refreshFeatures } = useFeatureStatus();
  const [openPack, setOpenPack] = useState<PackId | null>(null);
  const openPackSettings = (pack: PackId) => {
    setOpenPack(pack);
    setActiveSection("settings");
  };
  const missing = (pack?: PackId) => (pack && features && !packById(pack).ready(features) ? pack : null);
  const blockedBy = missing(SECTION_PACK[activeSection]);
  const limitedBy = missing(SECTION_PARTIAL_PACK[activeSection]);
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

  const triggerFeedback = useCallback((type: FeedbackEffect["type"], label?: string) => {
    setFeedbackEffect({ type, id: Date.now(), label });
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

  const ig = useInstagramStudio({
    outputDir: outputDir || toolchain?.defaultDownloadDir || "",
    setJobs,
    showToast,
    onFeedback: triggerFeedback,
  });

  const pin = usePinterestStudio({
    outputDir: outputDir || toolchain?.defaultDownloadDir || "",
    setJobs,
    showToast,
    onFeedback: triggerFeedback,
  });

  const textStudio = useTextStudio({
    activeSection,
    outputDir: outputDir || toolchain?.defaultDownloadDir || "",
    showToast,
    onFeedback: triggerFeedback,
  });

  const barcodeStudio = useBarcodeStudio({
    activeSection,
    outputDir: outputDir || toolchain?.defaultDownloadDir || "",
    showToast,
    onFeedback: triggerFeedback,
    onSelectSection: setActiveSection,
  });

  const fileTools = useFileTools({
    section: activeSection,
    features,
    outputDir: outputDir || toolchain?.defaultDownloadDir || "",
    setJobs,
    showToast,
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
          const studio = activeSection === "pinterest" ? pin : yt;
          studio.setUrlInput(dropped.trim());
          studio.handleInspect(dropped.trim());
        }
      }}
    >
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        activeDownloadsCount={activeDownloadsCount}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        hidden={hidden}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden px-6 py-5">
        <header className="mb-4 flex flex-nowrap items-center justify-between gap-2">
          {activeSection === "youtube" ? (
            <PageTabs tabs={MODE_TABS} active={yt.modeTab} onSelect={yt.setModeTab} />
          ) : activeSection === "instagram" ? (
            <PageTabs tabs={INSTAGRAM_TABS} active={ig.modeTab} onSelect={ig.setModeTab} />
          ) : activeSection === "pinterest" ? (
            <PageTabs tabs={PINTEREST_TABS} active={pin.modeTab} onSelect={pin.setModeTab} />
          ) : activeSection === "text_styler" ? (
            <PageTabs tabs={TEXT_STYLER_TABS} active={textStudio.stylerTab} onSelect={textStudio.setStylerTab} />
          ) : activeSection === "text_tools" ? (
            <PageTabs tabs={TEXT_TOOLS_TABS} active={textStudio.toolsTab} onSelect={textStudio.setToolsTab} />
          ) : activeSection === "text_markdown" ? (
            <PageTabs tabs={TEXT_MARKDOWN_TABS} active={textStudio.markdownTab} onSelect={textStudio.setMarkdownTab} />
          ) : activeSection === "text_crypto" ? (
            <PageTabs tabs={TEXT_CRYPTO_TABS} active={textStudio.cryptoTab} onSelect={textStudio.setCryptoTab} />
          ) : activeSection === "barcode_qr" ? (
            <PageTabs tabs={QR_STUDIO_TABS} active={barcodeStudio.qrTab} onSelect={barcodeStudio.setQrTab} />
          ) : activeSection === "barcode_linear" ? (
            <PageTabs tabs={LINEAR_STUDIO_TABS} active={barcodeStudio.linearTab} onSelect={barcodeStudio.setLinearTab} />
          ) : activeSection === "barcode_dynamic" ? (
            <PageTabs tabs={DYNAMIC_BARCODE_TABS} active={barcodeStudio.dynamicTab} onSelect={barcodeStudio.setDynamicTab} />
          ) : activeSection === "barcode_tools" ? (
            <PageTabs tabs={CODE_TOOLS_TABS} active={barcodeStudio.toolsTab} onSelect={barcodeStudio.setToolsTab} />
          ) : isFilePage(activeSection) ? (
            <PageTabs key={activeSection} tabs={toolTabs(activeSection)} active={fileTools.tool.id} onSelect={fileTools.selectTool} />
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

        {activeSection === "youtube" && !blockedBy && (
          <UrlSearchBar
            value={yt.urlInput}
            onChange={yt.setUrlInput}
            onSubmit={() => yt.handleInspect()}
            onPaste={yt.handlePasteFromClipboard}
            isLoading={yt.isInspecting}
            inputType="url"
            placeholder="Paste a YouTube video, Short, live stream or channel link..."
            pasteAriaLabel="Paste YouTube link from clipboard"
            error={yt.inspectError}
          />
        )}

        {activeSection === "instagram" && (
          <UrlSearchBar
            value={ig.urlInput}
            onChange={ig.setUrlInput}
            onSubmit={() => ig.handleInspect()}
            onPaste={ig.handlePaste}
            isLoading={ig.isInspecting}
            inputType="text"
            placeholder="Paste Instagram Reel, Post, Story link, or @username..."
            pasteAriaLabel="Paste Instagram link from clipboard"
            error={ig.inspectError}
          />
        )}

        {activeSection === "pinterest" && (
          <UrlSearchBar
            value={pin.urlInput}
            onChange={pin.setUrlInput}
            onSubmit={() => pin.handleInspect()}
            onPaste={pin.handlePaste}
            isLoading={pin.isInspecting}
            inputType="text"
            placeholder="Paste Pinterest pin, board or profile link, or @username..."
            pasteAriaLabel="Paste Pinterest link from clipboard"
            error={pin.inspectError}
          />
        )}

        {isFilePage(activeSection) && fileTools.tool.id === "web_to_pdf" && !fileTools.missingPack && (
          <UrlSearchBar
            value={fileTools.webUrl}
            onChange={fileTools.setWebUrl}
            onSubmit={fileTools.loadWebPage}
            onPaste={() => navigator.clipboard.readText().then((t) => fileTools.setWebUrl(t.trim())).catch(() => {})}
            isLoading={fileTools.isLoading}
            inputType="text"
            placeholder="Paste a web page address..."
            pasteAriaLabel="Paste web address from clipboard"
            error={fileTools.error}
          />
        )}

        <div ref={mainScrollRef} className="min-h-0 flex-1 overflow-y-auto py-1 pr-1">
          <div>
            {limitedBy && (
              <StatusNotice
                variant="warning"
                title="Videos can't be downloaded yet"
                message={`Photos work, but videos need ${packById(limitedBy).tools.map((t) => t.name).join(", ")}.`}
                action={{ label: "Open Settings", onClick: () => openPackSettings(limitedBy) }}
                className="mb-4"
              />
            )}

            {blockedBy && <MissingTool pack={blockedBy} status={features} onOpenSettings={openPackSettings} />}

            {activeSection === "youtube" && !blockedBy && <YouTubeStudio yt={yt} />}

            {activeSection === "instagram" && <InstagramStudio ig={ig} />}

            {activeSection === "pinterest" && <PinterestStudio pin={pin} />}

            {activeSection === "text_styler" && <TextStylerView text={textStudio} />}

            {activeSection === "text_tools" && <TextUtilitiesView text={textStudio} />}

            {activeSection === "text_markdown" && <TextMarkdownView text={textStudio} />}

            {activeSection === "text_crypto" && <TextCryptoView text={textStudio} />}

            {activeSection === "barcode_qr" && <QrCodesView studio={barcodeStudio} />}

            {activeSection === "barcode_linear" && <LinearBarcodesView studio={barcodeStudio} />}

            {activeSection === "barcode_dynamic" && <DynamicBarcodesView studio={barcodeStudio} />}

            {activeSection === "barcode_tools" && <CodeToolsView studio={barcodeStudio} />}

            {isFilePage(activeSection) && <FileToolsStudio ft={fileTools} onOpenSettings={openPackSettings} />}

            {!OWN_PAGE.includes(activeSection) && !isFilePage(activeSection) && (
              <ComingSoonView
                section={activeSection}
                item={NAV_ITEMS.find((i) => i.id === activeSection)}
              />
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
              <SettingsView
                outputDir={outputDir}
                onChooseFolder={handleChooseFolder}
                status={features}
                isChecking={isChecking}
                onRefresh={refreshFeatures}
                openPack={openPack}
                onOpenPack={setOpenPack}
                hidden={hidden}
                onSetVisible={setVisible}
                showToast={showToast}
              />
            )}
          </div>
        </div>
      </main>

      <aside ref={rightScrollRef} className="h-full w-[320px] shrink-0 overflow-y-auto bg-[var(--surface-card)]/60 p-4 backdrop-blur-2xl">
        <div className="flex min-h-full flex-col gap-3">
          {activeSection === "youtube" && !blockedBy && (
            <div className="shrink-0">
              <YouTubeOptionsPanel yt={yt} latestJob={jobs[0]} />
            </div>
          )}

          {activeSection === "instagram" && (
            <div className="shrink-0">
              <InstagramOptionsPanel ig={ig} latestJob={jobs[0]} />
            </div>
          )}

          {activeSection === "pinterest" && (
            <div className="shrink-0">
              <PinterestOptionsPanel pin={pin} latestJob={jobs[0]} />
            </div>
          )}

          {isFilePage(activeSection) && (
            <div className="shrink-0">
              <FileToolsOptionsPanel ft={fileTools} latestJob={jobs[0]} />
            </div>
          )}

          {(activeSection === "text_styler" ||
            activeSection === "text_tools" ||
            activeSection === "text_markdown" ||
            activeSection === "text_crypto") && (
            <div className="shrink-0">
              <TextOptionsPanel text={textStudio} />
            </div>
          )}

          {(activeSection === "barcode_qr" ||
            activeSection === "barcode_linear" ||
            activeSection === "barcode_dynamic" ||
            activeSection === "barcode_tools") && (
            <div className="shrink-0">
              <BarcodeOptionsPanel studio={barcodeStudio} />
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
        </div>
      </aside>

      {toast && (
        <div
          role={toast.kind === "error" ? "alert" : "status"}
          className={`animate-notice-reveal fixed bottom-6 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold backdrop-blur-xl ${
            toast.kind === "error"
              ? "bg-[var(--surface-card)]/95 text-[var(--text-primary)] ring-1 ring-red-500/30 shadow-[0_16px_40px_rgba(220,38,38,0.22)] dark:ring-[#FF0000]/40 dark:shadow-[0_18px_44px_rgba(255,0,0,0.24)]"
              : "bg-[#0F0F0F]/92 text-white shadow-[0_16px_38px_rgba(0,0,0,0.28)] dark:bg-white/95 dark:text-[#0F0F0F]"
          }`}
        >
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
              toast.kind === "error"
                ? "bg-red-500/14 text-red-600 dark:bg-[#FF0000]/18 dark:text-[#FF5A5A]"
                : "bg-white/15 text-white dark:bg-[#0F0F0F]/10 dark:text-[#0F0F0F]"
            }`}
          >
            {toast.kind === "error" ? (
              <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2.2} />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.2} />
            )}
          </span>
          <span className="truncate">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className={`ml-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition ${
              toast.kind === "error"
                ? "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
                : "text-white/70 hover:bg-white/15 hover:text-white dark:text-[#0F0F0F]/65 dark:hover:bg-[#0F0F0F]/10 dark:hover:text-[#0F0F0F]"
            }`}
          >
            <X className="h-3 w-3" strokeWidth={2.4} />
          </button>
        </div>
      )}

      <FeedbackOverlay
        effect={feedbackEffect}
        onComplete={() => setFeedbackEffect(null)}
      />
    </div>
  );
}
