import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Expand, Image as ImageIcon, Loader2, X, ZoomIn, ZoomOut } from "lucide-react";

import { prepareRemoteImagePreview, toPlayableSource } from "../services/tauriBridge";
import type { ImageAsset } from "../types/media";
import { StatusNotice } from "./StatusNotice";

interface ImageViewerProps {
  assets: ImageAsset[];
  title: string;
  activeIndex: number;
}

export function ImageViewer({ assets, title, activeIndex }: ImageViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const safeIndex = activeIndex < assets.length ? activeIndex : 0;
  const currentAsset = assets[safeIndex];
  const assetUrl = currentAsset?.url ?? null;

  const [effectiveSrc, setEffectiveSrc] = useState<string | null>(assetUrl);
  const [isLoadingFallback, setIsLoadingFallback] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const triedFallbackRef = useRef(false);

  useEffect(() => setZoom(1), [activeIndex]);

  useEffect(() => {
    setEffectiveSrc(assetUrl);
    setIsLoadingFallback(false);
    setLoadFailed(false);
    triedFallbackRef.current = false;
  }, [assetUrl]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setLightboxOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  const handleImageError = async () => {
    if (
      assetUrl &&
      !triedFallbackRef.current &&
      (assetUrl.startsWith("http://") || assetUrl.startsWith("https://"))
    ) {
      triedFallbackRef.current = true;
      setIsLoadingFallback(true);
      setLoadFailed(false);
      try {
        const localPath = await prepareRemoteImagePreview(assetUrl);
        setEffectiveSrc(toPlayableSource(localPath));
      } catch {
        setLoadFailed(true);
      } finally {
        setIsLoadingFallback(false);
      }
      return;
    }
    setLoadFailed(true);
  };

  if (!currentAsset) {
    return (
      <div className="flex h-[200px] flex-col items-center justify-center rounded-[18px] bg-[var(--surface-card)] p-5 text-center shadow-[0_12px_30px_rgba(15,15,15,0.05)]">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
          <ImageIcon className="h-6 w-6" strokeWidth={1.75} />
        </div>
        <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
          No pictures yet
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Paste a YouTube video or channel link to see its thumbnail, profile picture and banner.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-[18px] bg-[var(--surface-card)] p-4 shadow-[0_14px_34px_rgba(15,15,15,0.06)]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="truncate text-xs font-semibold text-[var(--text-secondary)]">{currentAsset.label}</p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            aria-label="Zoom out"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
          >
            <ZoomOut className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <span className="min-w-[44px] text-center text-xs font-semibold text-[var(--text-secondary)] tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
            aria-label="Zoom in"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
          >
            <ZoomIn className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            disabled={!effectiveSrc || loadFailed}
            aria-label="Open full image viewer"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] disabled:opacity-50"
          >
            <Expand className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-[18px] bg-[#0F0F0F]">
        {isLoadingFallback ? (
          <div className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading image...</span>
          </div>
        ) : loadFailed || !effectiveSrc ? (
          <StatusNotice
            variant="warning"
            layout="centered"
            onDarkSurface
            title="Image preview unavailable"
            message="This image could not be previewed directly. Click Download to save it in full quality."
            className="px-6"
          />
        ) : (
          <img
            src={effectiveSrc}
            alt={`${title} ${currentAsset.label}`}
            referrerPolicy="no-referrer"
            onError={() => {
              void handleImageError();
            }}
            style={{ transform: `scale(${zoom})` }}
            className={`max-h-full max-w-full object-contain transition-transform duration-200 ${
              currentAsset.kind === "channel_dp" ? "rounded-full shadow-2xl" : ""
            }`}
          />
        )}
      </div>

      {/* Portal to <body> so scroll/blur ancestors can't trap the fixed overlay inside the page column. */}
      {lightboxOpen && effectiveSrc && !loadFailed && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-8 backdrop-blur-md"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close full image viewer"
            className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
          <img
            src={effectiveSrc}
            alt={`${title} ${currentAsset.label}`}
            referrerPolicy="no-referrer"
            onError={() => {
              void handleImageError();
            }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>,
        document.body,
      )}
    </div>
  );
}
