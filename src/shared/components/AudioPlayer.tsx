import { useEffect, useRef, useState } from "react";
import {
  Download,
  Music2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from "lucide-react";

import { formatDuration } from "../utils/formatters";
import { StatusNotice } from "./StatusNotice";

interface AudioPlayerProps {
  src?: string | null;
  artwork?: string | null;
  title: string;
  artist: string;
  onQuickDownload?: () => void;
  downloadLabel?: string;
  onPlaybackSync?: (state: {
    isPlaying: boolean;
    currentTime: number;
    duration: number;
  }) => void;
}

const WAVEFORM_HEIGHTS = [
  28, 52, 40, 74, 92, 62, 46, 86, 68, 38, 76, 98, 58, 42, 82, 66, 36, 90, 56,
  48, 72, 88, 50, 34, 64, 80, 44, 60, 32, 54,
];

export function AudioPlayer({
  src,
  artwork,
  title,
  artist,
  onQuickDownload,
  downloadLabel = "Download MP3",
  onPlaybackSync,
}: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setLoadError(null);
  }, [src]);

  useEffect(() => {
    onPlaybackSync?.({ isPlaying, currentTime, duration });
  }, [isPlaying, currentTime, duration, onPlaybackSync]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el || !src) return;
    if (el.paused) {
      try {
        await el.play();
        setIsPlaying(true);
        setLoadError(null);
      } catch {
        setIsPlaying(false);
        setLoadError("Audio preview could not play directly. Download the track to listen.");
      }
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const seekBy = (delta: number) => {
    const el = audioRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(el.duration || 0, el.currentTime + delta));
    el.currentTime = next;
    setCurrentTime(next);
  };

  const handleSeek = (val: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = val;
    setCurrentTime(val);
  };

  const progressRatio = duration > 0 ? currentTime / duration : 0;

  return (
    <div className="relative overflow-hidden rounded-[18px] bg-[var(--surface-card)] p-4 shadow-[0_14px_34px_rgba(15,15,15,0.06)]">
      <audio
        ref={audioRef}
        src={src ?? undefined}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration || 0);
          setLoadError(null);
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onError={() => {
          setIsPlaying(false);
          setLoadError("Audio preview could not play directly. Download the track to listen.");
        }}
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[14px] bg-[#181818] shadow-[0_12px_26px_rgba(0,0,0,0.18)]">
          {artwork ? (
            <img
              src={artwork}
              alt={title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--accent)] to-[var(--accent-hover)] text-white">
              <Music2 className="h-8 w-8" strokeWidth={1.75} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                Now Playing
              </p>
              <h3 className="mt-1 truncate text-base font-bold text-[var(--text-primary)]">
                {title}
              </h3>
              <p className="mt-0.5 truncate text-sm text-[var(--text-secondary)]">
                {artist}
              </p>
            </div>

            {onQuickDownload && (
              <button
                type="button"
                onClick={onQuickDownload}
                className="flex shrink-0 items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_20px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-95"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={2} />
                <span>{downloadLabel}</span>
              </button>
            )}
          </div>

          <div className="mt-3 flex h-8 items-center gap-1">
            {WAVEFORM_HEIGHTS.map((height, idx) => {
              const barPos = idx / WAVEFORM_HEIGHTS.length;
              const filled = barPos <= progressRatio;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSeek(barPos * (duration || 100))}
                  aria-label={`Jump to ${Math.round(barPos * 100)} percent`}
                  className="flex h-full flex-1 items-center justify-center"
                >
                  <span
                    className={`w-1.5 rounded-full transition-colors duration-150 ${
                      filled ? "bg-[var(--accent)]" : "bg-[var(--accent-soft)]"
                    } ${isPlaying ? "waveform-bar-active" : ""}`}
                    style={{
                      height: `${height}%`,
                      animationDelay: `${(idx % 7) * 90}ms`,
                    }}
                  />
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => seekBy(-10)}
                aria-label="Rewind 10 seconds"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
              >
                <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                disabled={!src}
                aria-label={isPlaying ? "Pause audio" : "Play audio"}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-[0_8px_20px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-95 disabled:opacity-45"
              >
                {isPlaying ? (
                  <Pause className="h-5 w-5" strokeWidth={1.75} />
                ) : (
                  <Play className="ml-0.5 h-5 w-5 fill-white" strokeWidth={1.75} />
                )}
              </button>
              <button
                type="button"
                onClick={() => seekBy(10)}
                aria-label="Forward 10 seconds"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
              >
                <RotateCw className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <span className="ml-2 text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                {formatDuration(currentTime)} / {formatDuration(duration)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !isMuted;
                  setIsMuted(next);
                  if (audioRef.current) audioRef.current.muted = next;
                }}
                aria-label={isMuted ? "Unmute audio" : "Mute audio"}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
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
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setVolume(val);
                  setIsMuted(val === 0);
                  if (audioRef.current) {
                    audioRef.current.volume = val;
                    audioRef.current.muted = val === 0;
                  }
                }}
                aria-label="Audio volume"
                className="w-20 accent-[var(--accent)]"
              />
            </div>
          </div>

          {loadError && (
            <StatusNotice
              variant="warning"
              layout="compact"
              message={loadError}
              className="mt-3"
            />
          )}
        </div>
      </div>
    </div>
  );
}
