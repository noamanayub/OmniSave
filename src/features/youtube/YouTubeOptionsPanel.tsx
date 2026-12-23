import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowDown, Check, Download, LogOut } from "lucide-react";
import { siYoutube } from "simple-icons";

import { VenomOptionGroup } from "../../shared/components/VenomOptionGroup";
import type { DownloadJobItem } from "../../shared/types/media";
import { formatDuration, formatViews } from "../../shared/utils/formatters";
import { AUDIO_FORMATS, IMAGE_FORMATS, VIDEO_CONTAINERS } from "./constants";
import type { YouTubeStudioState } from "./useYouTubeStudio";

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-[18px] bg-[var(--surface-card)] p-3.5 shadow-[0_8px_22px_rgba(15,15,15,0.05)]">
      {title && (
        <h3 className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
          {title}
        </h3>
      )}
      {children}
    </section>
  );
}

type ButtonPhase = "idle" | "downloading" | "success" | "failed";

/** Right-panel sections for the loaded YouTube video: info, download, format, quality, extras. */
export function YouTubeOptionsPanel({
  yt,
  latestJob,
}: {
  yt: YouTubeStudioState;
  latestJob?: DownloadJobItem;
}) {
  const {
    modeTab, media,
    selectedHeight, setSelectedHeight,
    selectedVideoContainer, setSelectedVideoContainer,
    selectedAudioFormat, setSelectedAudioFormat,
    embedThumbnail, setEmbedThumbnail,
    liveFromStart, setLiveFromStart,
    handleStartMediaDownload,
    selectedImageIndex, setSelectedImageIndex,
    selectedImageFormat, setSelectedImageFormat,
    isSavingImage, handleDownloadImage,
    sessionStatus, isOpeningLogin, handleOpenYouTubeLogin, handleLogoutYouTube,
  } = yt;

  const [avatarFailed, setAvatarFailed] = useState(false);
  const [accountAvatarFailed, setAccountAvatarFailed] = useState(false);
  const [buttonPhase, setButtonPhase] = useState<ButtonPhase>("idle");
  const [trackedJobId, setTrackedJobId] = useState<string | null>(null);

  useEffect(() => {
    setAccountAvatarFailed(false);
  }, [sessionStatus.avatarUrl]);

  useEffect(() => {
    setAvatarFailed(false);
    setButtonPhase("idle");
    setTrackedJobId(null);
  }, [media?.channelAvatarUrl, media?.id]);

  useEffect(() => {
    if (!latestJob || !media) return;
    if (latestJob.mediaType === "image") return;

    if (
      latestJob.status === "starting" ||
      latestJob.status === "downloading" ||
      latestJob.status === "processing"
    ) {
      setTrackedJobId(latestJob.jobId);
      setButtonPhase("downloading");
      return;
    }

    if (trackedJobId && latestJob.jobId === trackedJobId) {
      if (latestJob.status === "completed") {
        setButtonPhase("success");
        const timer = window.setTimeout(() => {
          setButtonPhase("idle");
          setTrackedJobId(null);
        }, 3400);
        return () => window.clearTimeout(timer);
      }
      if (latestJob.status === "failed") {
        setButtonPhase("failed");
        const timer = window.setTimeout(() => {
          setButtonPhase("idle");
          setTrackedJobId(null);
        }, 3200);
        return () => window.clearTimeout(timer);
      }
    }
  }, [latestJob, media, trackedJobId]);

  const accountAvatarSrc = !accountAvatarFailed ? sessionStatus.avatarUrl : null;
  const accountDisplayName = sessionStatus.accountName || "YouTube Account";
  const accountSubLabel = sessionStatus.handle || sessionStatus.email || "Signed in";

  const loginCard = (
    <Section title="YouTube Login">
      {sessionStatus.loggedIn ? (
        <div className="flex items-center justify-between gap-2.5 rounded-xl bg-[var(--surface-subtle)] p-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="relative h-9 w-9 shrink-0">
              {accountAvatarSrc ? (
                <img
                  src={accountAvatarSrc}
                  alt={accountDisplayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAccountAvatarFailed(true)}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF0000] text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                    <path d={siYoutube.path} />
                  </svg>
                </div>
              )}
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#FF0000] text-white ring-2 ring-[var(--surface-subtle)]"
              >
                <svg viewBox="0 0 24 24" className="h-2.5 w-2.5 fill-current">
                  <path d={siYoutube.path} />
                </svg>
              </span>
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold leading-tight text-[var(--text-primary)]">
                {accountDisplayName}
              </p>
              <p className="truncate text-[10.5px] font-medium text-[var(--text-secondary)]">
                {accountSubLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogoutYouTube}
            className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--surface-card)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:text-red-600 dark:hover:text-red-400"
          >
            <LogOut className="h-3 w-3" strokeWidth={2} />
            <span>Sign Out</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
            Sign in once if YouTube asks to verify your session or for age-restricted videos.
          </p>
          <button
            type="button"
            onClick={handleOpenYouTubeLogin}
            disabled={isOpeningLogin}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F0F0F] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#242424] active:scale-95 disabled:opacity-60 dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-[#FF0000]" aria-hidden="true">
              <path d={siYoutube.path} />
            </svg>
            <span>Sign in to YouTube</span>
          </button>
        </div>
      )}
    </Section>
  );

  if (!media) {
    return <div className="flex flex-col gap-3">{loginCard}</div>;
  }

  const avatarSrc = !avatarFailed ? media.channelAvatarUrl : null;
  const currentImage = media.imageAssets[selectedImageIndex] ?? media.imageAssets[0];
  const isVideoMode = modeTab === "video_with_audio" || modeTab === "video_only";
  const downloadPercent =
    buttonPhase === "downloading" && latestJob ? Math.round(latestJob.percent) : 0;

  const idleLabel =
    modeTab === "audio_only"
      ? `Download ${selectedAudioFormat.toUpperCase()}`
      : modeTab === "video_with_audio" && media.isLive
        ? "Start Recording"
        : `Download ${selectedHeight}p ${selectedVideoContainer.toUpperCase()}`;

  return (
    <div className="flex flex-col gap-3">
      <Section>
        <div className="flex min-w-0 items-start gap-3">
          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[var(--surface-subtle)]">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={media.channelName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#0F0F0F]/10 text-xs font-bold text-[#0F0F0F] dark:bg-white/15 dark:text-white">
                {media.channelName.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <h2 className="line-clamp-2 text-[13px] font-bold leading-snug text-[var(--text-primary)]">
              {media.title}
            </h2>
            <p className="mt-1 truncate text-[11px] font-medium text-[var(--text-secondary)]">
              {media.channelName}
            </p>
            <p className="mt-0.5 flex gap-2.5 text-[11px] text-[var(--text-secondary)]">
              {media.durationSeconds != null && (
                <span className="tabular-nums">{formatDuration(media.durationSeconds)}</span>
              )}
              {media.viewCount != null && <span>{formatViews(media.viewCount)}</span>}
            </p>
          </div>
        </div>
      </Section>

      {modeTab !== "images" && (
        <button
          type="button"
          onClick={() => handleStartMediaDownload()}
          disabled={buttonPhase === "downloading"}
          className={`group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-full px-6 py-3 text-sm font-bold transition-all duration-300 active:scale-95 disabled:cursor-wait ${buttonPhase === "success"
            ? "bg-emerald-600 text-white shadow-[0_10px_24px_rgba(5,150,105,0.34)]"
            : buttonPhase === "failed"
              ? "animate-btn-glitch bg-red-600 text-white shadow-[0_10px_24px_rgba(220,38,38,0.34)]"
              : "bg-[#0F0F0F] text-white shadow-[0_10px_24px_rgba(15,15,15,0.26)] hover:bg-[#222222] dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200"
            }`}
        >
          {buttonPhase === "downloading" && (
            <span
              className="pointer-events-none absolute inset-y-0 left-0 bg-white/15 transition-all duration-200 dark:bg-black/15"
              style={{ width: `${Math.max(8, downloadPercent)}%` }}
            />
          )}

          <span className="relative z-10 flex items-center gap-2">
            {buttonPhase === "downloading" ? (
              <>
                <ArrowDown className="animate-download-arrow h-[18px] w-[18px]" strokeWidth={2.4} />
                <span className="tabular-nums">
                  {downloadPercent > 0 ? `Downloading ${downloadPercent}%` : "Downloading..."}
                </span>
              </>
            ) : buttonPhase === "success" ? (
              <>
                <Check className="animate-check-pop h-[18px] w-[18px]" strokeWidth={2.6} />
                <span>Success</span>
              </>
            ) : buttonPhase === "failed" ? (
              <>
                <AlertTriangle className="h-[18px] w-[18px]" strokeWidth={2.2} />
                <span>Failed</span>
              </>
            ) : (
              <>
                <Download
                  className="h-[18px] w-[18px] transition-transform duration-200 group-hover:translate-y-0.5"
                  strokeWidth={2.2}
                />
                <span>{idleLabel}</span>
              </>
            )}
          </span>
        </button>
      )}

      {modeTab === "images" && currentImage && (
        <>
          <button
            type="button"
            onClick={() => handleDownloadImage(currentImage)}
            disabled={isSavingImage}
            className="group flex w-full items-center justify-center gap-2 rounded-full bg-[#0F0F0F] px-6 py-3 text-sm font-bold text-white shadow-[0_10px_24px_rgba(15,15,15,0.26)] transition-all duration-300 hover:bg-[#222222] active:scale-95 disabled:cursor-wait disabled:opacity-70 dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200"
          >
            <Download
              className="h-[18px] w-[18px] transition-transform duration-200 group-hover:translate-y-0.5"
              strokeWidth={2.2}
            />
            <span>{isSavingImage ? "Saving..." : `Download ${selectedImageFormat.toUpperCase()}`}</span>
          </button>

          <Section title="Picture">
            <VenomOptionGroup
              activeKey={String(media.imageAssets.indexOf(currentImage))}
              pillRadiusClass="rounded-xl"
              className="flex flex-col gap-1.5"
            >
              {(register) =>
                media.imageAssets.map((asset, idx) => {
                  const selected = asset === currentImage;
                  return (
                    <button
                      key={`${asset.kind}-${idx}`}
                      ref={register(String(idx))}
                      type="button"
                      onClick={() => setSelectedImageIndex(idx)}
                      className="rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 text-left text-[12px] font-semibold transition-colors duration-300 hover:bg-[#0F0F0F]/10 dark:hover:bg-white/10"
                    >
                      <span
                        className={`relative z-20 transition-colors duration-500 ${selected ? "text-white dark:text-[#0F0F0F]" : "text-[var(--text-primary)]"
                          }`}
                      >
                        {asset.label}
                      </span>
                    </button>
                  );
                })
              }
            </VenomOptionGroup>
          </Section>

          <Section title="File type">
            <VenomOptionGroup
              activeKey={selectedImageFormat}
              pillRadiusClass="rounded-xl"
              className="grid grid-cols-4 gap-1.5"
            >
              {(register) =>
                IMAGE_FORMATS.map((fmt) => {
                  const selected = selectedImageFormat === fmt;
                  return (
                    <button
                      key={fmt}
                      ref={register(fmt)}
                      type="button"
                      onClick={() => setSelectedImageFormat(fmt)}
                      className="rounded-xl bg-[var(--surface-subtle)] py-1.5 text-[11px] font-bold uppercase transition-colors duration-300"
                    >
                      <span
                        className={`relative z-20 transition-colors duration-500 ${selected
                          ? "text-white dark:text-[#0F0F0F]"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                      >
                        {fmt}
                      </span>
                    </button>
                  );
                })
              }
            </VenomOptionGroup>
          </Section>
        </>
      )}

      {isVideoMode && (
        <>
          <Section title={modeTab === "video_only" ? "Quality (no sound)" : "Quality"}>
            <VenomOptionGroup
              activeKey={String(selectedHeight)}
              pillRadiusClass="rounded-xl"
              className="grid grid-cols-3 gap-1.5"
            >
              {(register) =>
                media.videoFormats.map((fmt) => {
                  const selected = selectedHeight === fmt.height;
                  return (
                    <button
                      key={`${fmt.formatId}-${fmt.height}`}
                      ref={register(String(fmt.height))}
                      type="button"
                      onClick={() => setSelectedHeight(fmt.height)}
                      className="rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 text-left transition-colors duration-300 hover:bg-[#0F0F0F]/10 dark:hover:bg-white/10"
                    >
                      <div className="relative z-20">
                        <div
                          className={`text-[13px] font-bold transition-colors duration-500 ${selected ? "text-white dark:text-[#0F0F0F]" : "text-[var(--text-primary)]"
                            }`}
                        >
                          {fmt.height}p
                        </div>
                        <div
                          className={`text-[10px] transition-colors duration-500 ${selected ? "text-white/80 dark:text-[#0F0F0F]/75" : "text-[var(--text-secondary)]"
                            }`}
                        >
                          {fmt.label.replace(`${fmt.height}p`, "").trim() || (fmt.fps ? `${Math.round(fmt.fps)} fps` : " ")}
                        </div>
                      </div>
                    </button>
                  );
                })
              }
            </VenomOptionGroup>
          </Section>

          <Section title="File type">
            <VenomOptionGroup
              activeKey={selectedVideoContainer}
              pillRadiusClass="rounded-full"
              className="flex gap-1.5"
            >
              {(register) =>
                VIDEO_CONTAINERS.map((c) => {
                  const selected = selectedVideoContainer === c.id;
                  return (
                    <button
                      key={c.id}
                      ref={register(c.id)}
                      type="button"
                      onClick={() => setSelectedVideoContainer(c.id)}
                      className="flex-1 rounded-full bg-[var(--surface-subtle)] py-1.5 text-[11px] font-bold transition-colors duration-300"
                    >
                      <span
                        className={`relative z-20 transition-colors duration-500 ${selected
                          ? "text-white dark:text-[#0F0F0F]"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                      >
                        {c.label}
                      </span>
                    </button>
                  );
                })
              }
            </VenomOptionGroup>
          </Section>

          {modeTab === "video_with_audio" && media.isLive && (
            <Section title="Recording">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={liveFromStart}
                  onChange={(e) => setLiveFromStart(e.target.checked)}
                  className="h-4 w-4 accent-[#0F0F0F] dark:accent-white"
                />
                <span>Record from the start when possible</span>
              </label>
            </Section>
          )}
        </>
      )}

      {modeTab === "audio_only" && (
        <>
          <Section title="Audio format">
            <VenomOptionGroup
              activeKey={selectedAudioFormat}
              pillRadiusClass="rounded-xl"
              className="grid grid-cols-2 gap-1.5"
            >
              {(register) =>
                AUDIO_FORMATS.map((fmt) => {
                  const selected = selectedAudioFormat === fmt.id;
                  return (
                    <button
                      key={fmt.id}
                      ref={register(fmt.id)}
                      type="button"
                      onClick={() => setSelectedAudioFormat(fmt.id)}
                      className="rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 text-left transition-colors duration-300 hover:bg-[#0F0F0F]/10 dark:hover:bg-white/10"
                    >
                      <div className="relative z-20">
                        <div
                          className={`text-[13px] font-bold transition-colors duration-500 ${selected ? "text-white dark:text-[#0F0F0F]" : "text-[var(--text-primary)]"
                            }`}
                        >
                          {fmt.label}
                        </div>
                        <div
                          className={`text-[10px] transition-colors duration-500 ${selected ? "text-white/80 dark:text-[#0F0F0F]/75" : "text-[var(--text-secondary)]"
                            }`}
                        >
                          {fmt.detail}
                        </div>
                      </div>
                    </button>
                  );
                })
              }
            </VenomOptionGroup>
          </Section>

          <Section title="Extras">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={embedThumbnail}
                onChange={(e) => setEmbedThumbnail(e.target.checked)}
                className="h-4 w-4 accent-[#2952E3]"
              />
              <span>Add cover picture and song details</span>
            </label>
          </Section>
        </>
      )}

      {loginCard}
    </div>
  );
}
