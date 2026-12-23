import { Download, Film, Loader2, RefreshCw } from "lucide-react";

import { StatusNotice } from "../../shared/components/StatusNotice";
import type { InstagramPostItem } from "../../shared/types/media";
import type { InstagramStudioState } from "./useInstagramStudio";

function StoryGrid({
  items,
  onDownload,
}: {
  items: InstagramPostItem[];
  onDownload: (item: InstagramPostItem) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.id} className="flex flex-col overflow-hidden rounded-[18px] bg-[var(--surface-subtle)] p-2">
          <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[14px] bg-[#141414]">
            {item.isVideo && item.mediaUrl ? (
              <video
                src={item.mediaUrl}
                poster={item.thumbnailUrl ?? undefined}
                controls
                preload="none"
                className="h-full w-full object-cover"
              />
            ) : item.thumbnailUrl ? (
              <img src={item.thumbnailUrl} alt="Story" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-white/50">
                <Film className="h-8 w-8" />
              </div>
            )}
            <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
              {item.isVideo ? "Video" : "Photo"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onDownload(item)}
            className="mt-2 flex items-center justify-center gap-1.5 rounded-full bg-[#0F0F0F] py-1.5 text-[11px] font-bold text-white transition hover:bg-[#262626] active:scale-95 dark:bg-white dark:text-[#0F0F0F]"
          >
            <Download className="h-3 w-3" strokeWidth={2.2} />
            <span>Download</span>
          </button>
        </div>
      ))}
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_30px_rgba(15,15,15,0.05)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Center stage for the Stories and Highlights tabs: the loaded account's live stories or its highlights. */
export function InstagramStoriesView({ ig }: { ig: InstagramStudioState }) {
  const {
    modeTab,
    info,
    storiesData,
    isLoadingStories,
    storiesError,
    loadStories,
    activeHighlight,
    highlightItems,
    isLoadingHighlight,
    loadHighlight,
    handleDownloadPost,
  } = ig;

  const refresh = (
    <button
      type="button"
      onClick={loadStories}
      disabled={isLoadingStories}
      aria-label="Refresh stories and highlights"
      className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-secondary)] transition hover:text-[var(--accent)] disabled:opacity-50"
    >
      <RefreshCw className={`h-3.5 w-3.5 ${isLoadingStories ? "animate-spin" : ""}`} strokeWidth={2} />
    </button>
  );

  const status = (message: string) => (
    <StatusNotice variant="info" layout="centered" message={message} />
  );

  const body = () => {
    if (isLoadingStories) {
      return (
        <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-[var(--text-secondary)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading @{info?.username}'s {modeTab === "stories" ? "live stories" : "highlights"}...</span>
        </div>
      );
    }
    if (storiesError) {
      return (
        <StatusNotice
          variant="error"
          layout="centered"
          title="Could not load stories"
          message={storiesError}
        />
      );
    }
    if (!storiesData) return null;

    if (modeTab === "stories") {
      return storiesData.stories.length > 0
        ? <StoryGrid items={storiesData.stories} onDownload={handleDownloadPost} />
        : status(`@${storiesData.username} has no active stories right now.`);
    }

    if (storiesData.highlights.length === 0) return status(`@${storiesData.username} has no highlights.`);
    return (
      <div className="flex flex-col gap-4">
        <div className="flex gap-4 overflow-x-auto pb-1">
          {storiesData.highlights.map((h) => {
            const isActive = activeHighlight?.id === h.id;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => loadHighlight(h)}
                className="flex w-[72px] shrink-0 flex-col items-center gap-1.5"
              >
                <span
                  className={`h-16 w-16 overflow-hidden rounded-full p-[2.5px] transition ${
                    isActive
                      ? "bg-gradient-to-tr from-[#FEDA75] via-[#D62976] to-[#4F5BD5]"
                      : "bg-[var(--surface-subtle)] hover:bg-[var(--accent-soft)]"
                  }`}
                >
                  {h.coverUrl ? (
                    <img
                      src={h.coverUrl}
                      alt={h.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full rounded-full border-2 border-[var(--surface-card)] object-cover"
                    />
                  ) : (
                    <span className="block h-full w-full rounded-full border-2 border-[var(--surface-card)] bg-[#141414]" />
                  )}
                </span>
                <span className="w-full truncate text-center text-[10.5px] font-semibold text-[var(--text-primary)]">
                  {h.title}
                </span>
              </button>
            );
          })}
        </div>

        {isLoadingHighlight ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-[var(--text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Opening {activeHighlight?.title}...</span>
          </div>
        ) : activeHighlight ? (
          highlightItems.length > 0
            ? <StoryGrid items={highlightItems} onDownload={handleDownloadPost} />
            : status("This highlight has no stories that could be loaded.")
        ) : (
          status("Pick a highlight to see its stories.")
        )}
      </div>
    );
  };

  if (!info) return null;

  return (
    <div className="flex flex-col gap-3">
      {storiesData?.notice && (
        <StatusNotice
          variant="warning"
          title="Stories notice"
          message={storiesData.notice}
        />
      )}
      <Panel
        title={
          modeTab === "stories"
            ? `Live Stories${storiesData ? ` (${storiesData.stories.length})` : ""}`
            : `Highlights${storiesData ? ` (${storiesData.highlights.length})` : ""}`
        }
        action={refresh}
      >
        {body()}
      </Panel>
    </div>
  );
}
