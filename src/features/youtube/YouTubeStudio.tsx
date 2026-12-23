import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Copy, FileText, Tag } from "lucide-react";

import { AudioPlayer } from "../../shared/components/AudioPlayer";
import { ImageViewer } from "../../shared/components/ImageViewer";
import { VideoPlayer } from "../../shared/components/VideoPlayer";
import { OculusShowcaseCards } from "./OculusShowcaseCards";
import type { YouTubeStudioState } from "./useYouTubeStudio";

export function YouTubeStudio({ yt }: { yt: YouTubeStudioState }) {
  const {
    modeTab, setModeTab, media, localPlayback,
    selectedImageIndex,
    handleCopyText, handleSaveText,
    effectiveVideoSrc, effectiveAudioSrc, effectiveTitle, effectiveArtist, effectiveArtwork,
  } = yt;

  const [descExpanded, setDescExpanded] = useState(false);

  useEffect(() => {
    setDescExpanded(false);
  }, [media?.id]);

  const previewYoutubeId = localPlayback ? null : media?.mediaKind !== "channel" ? media?.id ?? null : null;
  const description = media?.description?.trim() ?? "";
  const keywords = media?.keywords ?? [];
  const isLongDescription = description.length > 260 || description.split("\n").length > 5;

  return (
    <div className="flex flex-col gap-4 pb-6">
      {!media && !localPlayback ? (
        <OculusShowcaseCards onSelectMode={setModeTab} />
      ) : (
        <div className="flex flex-col gap-4">
          {modeTab === "audio_only" ? (
            <AudioPlayer
              src={effectiveAudioSrc}
              artwork={effectiveArtwork}
              title={effectiveTitle}
              artist={effectiveArtist}
            />
          ) : modeTab === "images" ? (
            <ImageViewer
              assets={media?.imageAssets ?? []}
              title={effectiveTitle}
              activeIndex={selectedImageIndex}
            />
          ) : (
            <VideoPlayer
              src={effectiveVideoSrc}
              youtubeId={previewYoutubeId}
              poster={effectiveArtwork}
              title={effectiveTitle}
              isShort={media?.isShort}
              isLive={media?.isLive}
              autoPlay={Boolean(localPlayback)}
            />
          )}

          {/* Video Keywords / Tags */}
          {!localPlayback && media && keywords.length > 0 && (
            <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  <Tag className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={2} />
                  <span>Keywords ({keywords.length})</span>
                </h3>
                <button
                  type="button"
                  onClick={() => handleCopyText(keywords.join(", "), "Keywords")}
                  className="flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
                >
                  <Copy className="h-3 w-3" strokeWidth={2} />
                  <span>Copy All</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {keywords.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => handleCopyText(kw, `Keyword "${kw}"`)}
                    title="Click to copy keyword"
                    className="rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Video Description */}
          {!localPlayback && media && description && (
            <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  Description
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyText(description, "Description")}
                    className="flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
                  >
                    <Copy className="h-3 w-3" strokeWidth={2} />
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveText(description, `${media.title}_description`, "Description")}
                    className="flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
                  >
                    <FileText className="h-3 w-3" strokeWidth={2} />
                    <span>Save .txt</span>
                  </button>
                </div>
              </div>

              <p
                className={`whitespace-pre-line break-words rounded-xl bg-[var(--surface-subtle)] p-3 text-xs leading-relaxed text-[var(--text-primary)] ${
                  !descExpanded && isLongDescription ? "line-clamp-5" : ""
                }`}
              >
                {description}
              </p>

              {isLongDescription && (
                <button
                  type="button"
                  onClick={() => setDescExpanded((prev) => !prev)}
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent)] transition hover:underline"
                >
                  {descExpanded ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" strokeWidth={2.2} />
                      <span>Show less</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.2} />
                      <span>Show full description</span>
                    </>
                  )}
                </button>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
