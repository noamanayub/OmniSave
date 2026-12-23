import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import {
  Download,
  Loader2,
  Maximize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from "lucide-react";

import { prepareRemoteVideoPreview, toPlayableSource } from "../services/tauriBridge";
import { formatDuration } from "../utils/formatters";
import { StatusNotice } from "./StatusNotice";

interface VideoPlayerProps {
  src?: string | null;
  youtubeId?: string | null;
  poster?: string | null;
  title: string;
  isShort?: boolean;
  shortLabel?: string;
  isLive?: boolean;
  autoPlay?: boolean;
  onQuickDownload?: () => void;
  downloadLabel?: string;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

function isHlsUrl(url?: string | null): boolean {
  return Boolean(url && /\.m3u8(\?|$)/i.test(url));
}

export function VideoPlayer({
  src,
  youtubeId,
  poster,
  title,
  isShort = false,
  shortLabel = "Shorts",
  isLive = false,
  autoPlay = false,
  onQuickDownload,
  downloadLabel = "Download MP4",
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const [embedActive, setEmbedActive] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(2);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [effectiveSrc, setEffectiveSrc] = useState<string | null>(src ?? null);
  const [isCachingPreview, setIsCachingPreview] = useState(false);
  const [hasStartedPlayback, setHasStartedPlayback] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const triedLocalCacheRef = useRef(false);
  const playWhenReadyRef = useRef(false);
  const hlsRef = useRef<Hls | null>(null);

  useEffect(() => {
    setIsPlaying(false);
    setEmbedActive(false);
    setCurrentTime(0);
    setDuration(0);
    setLoadError(null);
    setEffectiveSrc(src ?? null);
    setIsCachingPreview(false);
    setHasStartedPlayback(false);
    setPosterFailed(false);
    triedLocalCacheRef.current = false;
    playWhenReadyRef.current = false;

    if (autoPlay && !youtubeId && src && !isHlsUrl(src) && videoRef.current) {
      videoRef.current.load();
      videoRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    }
  }, [src, youtubeId, autoPlay]);

  const useEmbedPlayer = Boolean(youtubeId);

  // Attach hls.js for .m3u8 streams (e.g. Pinterest HLS pins) with seamless Rust fallback.
  useEffect(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const el = videoRef.current;
    if (useEmbedPlayer || !effectiveSrc || !isHlsUrl(effectiveSrc) || !el) return;

    if (el.canPlayType("application/vnd.apple.mpegurl")) {
      el.src = effectiveSrc;
      if (autoPlay || playWhenReadyRef.current) {
        playWhenReadyRef.current = false;
        el.play()
          .then(() => {
            setIsPlaying(true);
            setHasStartedPlayback(true);
          })
          .catch(() => {});
      }
      return;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: false });
      hlsRef.current = hls;
      hls.loadSource(effectiveSrc);
      hls.attachMedia(el);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (autoPlay || playWhenReadyRef.current) {
          playWhenReadyRef.current = false;
          el.play()
            .then(() => {
              setIsPlaying(true);
              setHasStartedPlayback(true);
            })
            .catch(() => {});
        }
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal) {
          hls.destroy();
          if (hlsRef.current === hls) hlsRef.current = null;
          void tryLocalPreviewFallback(playWhenReadyRef.current);
        }
      });
    } else {
      void tryLocalPreviewFallback(autoPlay || playWhenReadyRef.current);
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveSrc, useEmbedPlayer]);

  const tryLocalPreviewFallback = async (autoStart = false) => {
    if (
      !src ||
      triedLocalCacheRef.current ||
      !(src.startsWith("http://") || src.startsWith("https://"))
    ) {
      setLoadError("Preview isn't available for this video. Download it to watch.");
      return;
    }

    triedLocalCacheRef.current = true;
    playWhenReadyRef.current = autoStart;
    setIsCachingPreview(true);
    setLoadError(null);
    try {
      const localPath = await prepareRemoteVideoPreview(src);
      setEffectiveSrc(toPlayableSource(localPath));
    } catch {
      playWhenReadyRef.current = false;
      setLoadError("Preview isn't available for this video. Download it to watch.");
    } finally {
      setIsCachingPreview(false);
    }
  };

  const togglePlay = async () => {
    if (useEmbedPlayer) {
      setEmbedActive(true);
      setIsPlaying(true);
      return;
    }
    const el = videoRef.current;
    if (!el || !effectiveSrc || isCachingPreview) return;
    try {
      if (el.paused) {
        await el.play();
        setIsPlaying(true);
      } else {
        el.pause();
        setIsPlaying(false);
      }
    } catch {
      await tryLocalPreviewFallback(true);
    }
  };

  const seekBy = (delta: number) => {
    const el = videoRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(el.duration || 0, el.currentTime + delta));
    el.currentTime = next;
    setCurrentTime(next);
  };

  const handleSeek = (value: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = value;
    setCurrentTime(value);
  };

  const handleVolume = (value: number) => {
    const el = videoRef.current;
    setVolume(value);
    setIsMuted(value === 0);
    if (el) {
      el.volume = value;
      el.muted = value === 0;
    }
  };

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    el.muted = nextMuted;
  };

  const cycleSpeed = () => {
    const nextIndex = (speedIndex + 1) % SPEED_OPTIONS.length;
    setSpeedIndex(nextIndex);
    if (videoRef.current) {
      videoRef.current.playbackRate = SPEED_OPTIONS[nextIndex];
    }
  };

  const togglePiP = async () => {
    const el = videoRef.current;
    if (!el || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await el.requestPictureInPicture();
      }
    } catch {
      // Ignore PiP unsupported state
    }
  };

  const toggleFullscreen = async () => {
    const box = containerRef.current;
    if (!box) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await box.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden bg-[#0F0F0F] ${
        isFullscreen
          ? "flex h-full w-full flex-col"
          : "rounded-[18px] shadow-[0_12px_28px_rgba(15,15,15,0.14)]"
      }`}
    >
      {/* In fullscreen the media area takes all height left above the controls. */}
      <div
        className={`relative flex w-full items-center justify-center bg-black ${
          isFullscreen ? "min-h-0 flex-1" : isShort ? "h-[320px]" : "aspect-video"
        }`}
      >
        {useEmbedPlayer && embedActive && youtubeId ? (
          <iframe
            src={`https://www.youtube.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            className="h-full w-full border-0"
          />
        ) : !useEmbedPlayer && effectiveSrc ? (
          <>
            <video
              ref={videoRef}
              src={isHlsUrl(effectiveSrc) ? undefined : effectiveSrc}
              poster={poster ?? undefined}
              playsInline
              onClick={togglePlay}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                setDuration(e.currentTarget.duration || 0);
                setLoadError(null);
                if (playWhenReadyRef.current) {
                  playWhenReadyRef.current = false;
                  e.currentTarget
                    .play()
                    .then(() => {
                      setIsPlaying(true);
                      setHasStartedPlayback(true);
                    })
                    .catch(() => {});
                }
              }}
              onPlay={() => {
                setIsPlaying(true);
                setHasStartedPlayback(true);
              }}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onError={() => {
                void tryLocalPreviewFallback();
              }}
              className={`h-full cursor-pointer object-contain ${
                isFullscreen ? "w-full" : isShort ? "max-w-[220px] rounded-xl" : "w-full"
              }`}
            />

            {/* Always show the video thumbnail cleanly before playback starts */}
            {!hasStartedPlayback && poster && !posterFailed && (
              <div
                onClick={togglePlay}
                className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black"
              >
                <img
                  src={poster}
                  alt={title}
                  referrerPolicy="no-referrer"
                  onError={() => setPosterFailed(true)}
                  className={`h-full object-cover ${
                    isFullscreen ? "w-full object-contain" : isShort ? "max-w-[220px] rounded-xl" : "w-full"
                  }`}
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20" />
              </div>
            )}
          </>
        ) : (
          <div
            onClick={togglePlay}
            className="relative flex h-full w-full cursor-pointer items-center justify-center"
          >
            {poster && (
              <img
                src={poster}
                alt={title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover opacity-90"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          </div>
        )}

        {isCachingPreview && (
          <div className="absolute flex items-center gap-2 rounded-full bg-black/75 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Preparing preview...</span>
          </div>
        )}

        {!isPlaying && !isCachingPreview && !(useEmbedPlayer && embedActive) && (
          <button
            type="button"
            onClick={togglePlay}
            disabled={!useEmbedPlayer && !effectiveSrc}
            aria-label="Play video preview"
            className="absolute flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-[0_12px_30px_var(--accent-glow)] transition-transform duration-200 hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:bg-white/25"
          >
            <Play className="ml-1 h-7 w-7 fill-white" strokeWidth={1.75} />
          </button>
        )}

        {!(useEmbedPlayer && embedActive) && (
          <div className="absolute left-4 top-4 flex items-center gap-2">
            {isLive && (
              <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white shadow-sm">
                Live
              </span>
            )}
            {isShort && (
              <span className="rounded-full bg-black/65 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur-md">
                {shortLabel}
              </span>
            )}
          </div>
        )}

        {onQuickDownload && !(useEmbedPlayer && embedActive) && (
          <button
            type="button"
            onClick={onQuickDownload}
            className="absolute right-4 top-4 flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_20px_var(--accent-glow)] transition-all duration-200 hover:bg-[var(--accent-hover)] active:scale-95"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={2} />
            <span>{downloadLabel}</span>
          </button>
        )}
      </div>

      {!(useEmbedPlayer && embedActive) && (
      <div className="bg-gradient-to-t from-black/95 via-black/85 to-black/70 px-4 pb-3.5 pt-2.5 text-white">
        {loadError && (
          <StatusNotice
            variant="warning"
            layout="banner"
            onDarkSurface
            title="Preview unavailable"
            message={loadError}
            className="mb-2.5"
          />
        )}

        <div className="relative mb-2.5 flex items-center">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.1}
            value={currentTime}
            onChange={(e) => handleSeek(Number(e.target.value))}
            aria-label="Seek video timeline"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause video" : "Play video"}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/12 transition hover:bg-white/20 active:scale-95"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <Play className="ml-0.5 h-4 w-4" strokeWidth={1.75} />
              )}
            </button>
            <button
              type="button"
              onClick={() => seekBy(-10)}
              aria-label="Rewind 10 seconds"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition hover:bg-white/12 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => seekBy(10)}
              aria-label="Forward 10 seconds"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition hover:bg-white/12 hover:text-white"
            >
              <RotateCw className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <span className="ml-1 text-xs font-medium text-white/85 tabular-nums">
              {formatDuration(currentTime)} / {formatDuration(duration)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? "Unmute" : "Mute"}
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition hover:bg-white/12 hover:text-white"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <Volume2 className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={(e) => handleVolume(Number(e.target.value))}
              aria-label="Video volume"
              className="w-16 accent-[var(--accent)]"
            />
            <button
              type="button"
              onClick={cycleSpeed}
              className="rounded-lg bg-white/12 px-2 py-1 text-[11px] font-semibold text-white transition hover:bg-white/20 tabular-nums"
            >
              {SPEED_OPTIONS[speedIndex]}x
            </button>
            <button
              type="button"
              onClick={togglePiP}
              aria-label="Picture in Picture"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition hover:bg-white/12 hover:text-white"
            >
              <PictureInPicture2 className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label="Fullscreen video"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition hover:bg-white/12 hover:text-white"
            >
              <Maximize className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
