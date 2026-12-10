import { AudioPlayer } from "../../shared/components/AudioPlayer";
import { ImageViewer } from "../../shared/components/ImageViewer";
import { VideoPlayer } from "../../shared/components/VideoPlayer";
import { OculusShowcaseCards } from "./OculusShowcaseCards";
import type { YouTubeStudioState } from "./useYouTubeStudio";

export function YouTubeStudio({ yt }: { yt: YouTubeStudioState }) {
  const {
    modeTab, setModeTab, media, localPlayback,
    selectedImageIndex,
    effectiveVideoSrc, effectiveAudioSrc, effectiveTitle, effectiveArtist, effectiveArtwork,
  } = yt;

  const previewYoutubeId = localPlayback ? null : media?.mediaKind !== "channel" ? media?.id ?? null : null;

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
        </div>
      )}
    </div>
  );
}
