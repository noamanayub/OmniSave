import { useEffect, useRef, useState } from "react";

import {
  downloadImageAsset,
  getYouTubeSessionStatus,
  inspectMediaUrl,
  logoutYouTubeSession,
  openYouTubeLogin,
  prepareLocalPlayback,
  saveTextFile,
  startDownload,
  subscribeYouTubeSession,
  toPlayableSource,
} from "../../shared/services/tauriBridge";
import type {
  DownloadJobItem,
  DownloadMode,
  ImageAsset,
  MediaInfo,
  StudioModeTab,
  YouTubeSessionStatus,
} from "../../shared/types/media";
import { friendlyError } from "../../shared/utils/friendlyError";

interface Deps {
  outputDir: string;
  setJobs: React.Dispatch<React.SetStateAction<DownloadJobItem[]>>;
  showToast: (msg: string, kind?: "info" | "error") => void;
  /** Bring the YouTube studio on screen (after loading a link or playing a file). */
  onShowStudio: () => void;
  onFeedback?: (type: "success" | "failed") => void;
}

/** All YouTube studio state and actions; the shell (App) owns jobs, folder and toasts. */
export function useYouTubeStudio({ outputDir, setJobs, showToast, onShowStudio, onFeedback }: Deps) {
  const [modeTab, setModeTab] = useState<StudioModeTab>("video_with_audio");

  const [urlInput, setUrlInput] = useState("");
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [media, setMedia] = useState<MediaInfo | null>(null);

  const [selectedHeight, setSelectedHeight] = useState<number>(1080);
  const [selectedVideoContainer, setSelectedVideoContainer] = useState<string>("mp4");
  const [selectedAudioFormat, setSelectedAudioFormat] = useState<string>("mp3");
  const [embedThumbnail, setEmbedThumbnail] = useState<boolean>(true);
  const [liveFromStart, setLiveFromStart] = useState<boolean>(true);
  const [selectedImageFormat, setSelectedImageFormat] = useState<"jpg" | "png" | "webp" | "avif">("jpg");
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isSavingImage, setIsSavingImage] = useState(false);
  const [sessionStatus, setSessionStatus] = useState<YouTubeSessionStatus>({ loggedIn: false });
  const [isOpeningLogin, setIsOpeningLogin] = useState(false);
  const urlInputRef = useRef("");

  useEffect(() => {
    urlInputRef.current = urlInput;
  }, [urlInput]);

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    getYouTubeSessionStatus()
      .then((status) => setSessionStatus(status))
      .catch(() => {});

    subscribeYouTubeSession((status) => {
      setSessionStatus(status);
      if (status.loggedIn) {
        showToast("Signed in to YouTube inside OmniSave");
        if (urlInputRef.current.trim()) {
          void handleInspect(urlInputRef.current.trim());
        }
      }
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      unlisten?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpenYouTubeLogin = async () => {
    setIsOpeningLogin(true);
    try {
      await openYouTubeLogin();
      showToast("Sign in inside the YouTube window. OmniSave will connect automatically.");
    } catch (err) {
      showToast(friendlyError(err), "error");
    } finally {
      setIsOpeningLogin(false);
    }
  };

  const handleLogoutYouTube = async () => {
    try {
      const status = await logoutYouTubeSession();
      setSessionStatus(status);
      showToast("Signed out of YouTube");
    } catch (err) {
      showToast(friendlyError(err), "error");
    }
  };

  const [localPlayback, setLocalPlayback] = useState<{
    src: string;
    title: string;
    artist: string;
    mediaType: "video" | "audio";
    artwork?: string | null;
  } | null>(null);

  const handleInspect = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? urlInput).trim();
    if (!target) {
      setInspectError("Paste a YouTube video, Shorts, Live, or Channel link first.");
      return;
    }

    setInspectError(null);
    setIsInspecting(true);
    setLocalPlayback(null);

    try {
      const info = await inspectMediaUrl(target);
      setMedia(info);
      setSelectedImageIndex(0);
      onShowStudio();

      if (info.mediaKind === "channel") {
        setModeTab("images");
      } else {
        if (info.isLive) {
          setModeTab("video_with_audio");
        }
        if (info.videoFormats.length > 0) {
          const preferred =
            info.videoFormats.find((f) => f.height === 1080) ?? info.videoFormats[0];
          setSelectedHeight(preferred.height);
        }
      }
      showToast("Loaded preview and formats");
    } catch (err) {
      const message = friendlyError(err);
      setInspectError(message);
    } finally {
      setIsInspecting(false);
    }
  };

  const handleCopyText = async (text: string, label: string) => {
    if (!text.trim()) {
      showToast(`No ${label.toLowerCase()} available to copy`, "info");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}`);
    } catch {
      showToast(`Could not copy ${label}`, "error");
    }
  };

  const handleSaveText = async (content: string, stem: string, label: string) => {
    if (!content.trim()) {
      showToast(`No ${label.toLowerCase()} available to save`, "info");
      return;
    }
    try {
      const savedPath = await saveTextFile(outputDir, stem, content);
      onFeedback?.("success");
      showToast(`Saved ${label.toLowerCase()} to ${savedPath.split(/[\\/]/).pop()}`);
    } catch (err) {
      onFeedback?.("failed");
      showToast(friendlyError(err), "error");
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrlInput(text.trim());
        handleInspect(text.trim());
      }
    } catch {
      showToast("Clipboard access unavailable, press Ctrl+V in the link box");
    }
  };

  const handleStartMediaDownload = async (modeOverride?: DownloadMode) => {
    if (!media) return;
    const mode: DownloadMode =
      modeOverride ??
      (modeTab === "images"
        ? "video_with_audio"
        : modeTab === "video_with_audio" && media.isLive
          ? "live_stream"
          : (modeTab as DownloadMode));

    const targetDir = outputDir;
    const jobId = `tp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const modeLabel =
      mode === "video_with_audio"
        ? `MP4 Video + Audio (${selectedHeight}p)`
        : mode === "audio_only"
          ? `Audio (${selectedAudioFormat.toUpperCase()})`
          : mode === "video_only"
            ? `Silent Video (${selectedHeight}p)`
            : "Live Recording (MP4)";

    const newJob: DownloadJobItem = {
      jobId,
      title: media.title,
      channelName: media.channelName,
      thumbnailUrl: media.thumbnailUrl,
      modeLabel,
      mediaType: mode === "audio_only" ? "audio" : "video",
      status: "starting",
      percent: 0,
      speed: "Starting",
      eta: "",
      createdAt: Date.now(),
    };

    setJobs((prev) => [newJob, ...prev]);

    try {
      await startDownload({
        jobId,
        url: media.url,
        title: media.title,
        mode,
        maxHeight: mode === "audio_only" ? null : selectedHeight,
        audioFormat: mode === "audio_only" ? selectedAudioFormat : null,
        videoContainer: mode === "audio_only" ? null : selectedVideoContainer,
        outputDir: targetDir,
        liveFromStart,
        embedThumbnail,
      });
      showToast(`Started ${modeLabel}`);
    } catch (err) {
      const message = friendlyError(err);
      setJobs((prev) =>
        prev.map((j) =>
          j.jobId === jobId ? { ...j, status: "failed", message } : j,
        ),
      );
      onFeedback?.("failed");
      showToast(message);
    }
  };

  const handleDownloadImage = async (asset: ImageAsset) => {
    if (!media) return;
    const targetDir = outputDir;
    setIsSavingImage(true);
    const jobId = `img-${Date.now()}`;

    try {
      const stem = `${media.title}_${asset.kind}`;
      const result = await downloadImageAsset({
        url: asset.url,
        fileStem: stem,
        targetFormat: selectedImageFormat,
        outputDir: targetDir,
      });

      setJobs((prev) => [
        {
          jobId,
          title: `${media.title} (${asset.label})`,
          channelName: media.channelName,
          thumbnailUrl: asset.url,
          modeLabel: `${asset.label} (${result.format} ${result.width}x${result.height})`,
          mediaType: "image",
          status: "completed",
          percent: 100,
          speed: "Saved",
          eta: "",
          filePath: result.filePath,
          createdAt: Date.now(),
        },
        ...prev,
      ]);
      onFeedback?.("success");
      showToast(`Saved ${asset.label} as ${result.format}`);
    } catch (err) {
      const msg = friendlyError(err);
      onFeedback?.("failed");
      showToast(msg);
    } finally {
      setIsSavingImage(false);
    }
  };

  const handlePlayLocalFile = async (job: DownloadJobItem) => {
    if (!job.filePath) {
      onFeedback?.("failed");
      showToast("This downloaded file was not found on your computer.", "error");
      return;
    }
    try {
      const verifiedPath = await prepareLocalPlayback(job.filePath);
      const playable = toPlayableSource(verifiedPath);
      setLocalPlayback({
        src: playable,
        title: job.title,
        artist: job.channelName,
        mediaType: job.mediaType === "audio" ? "audio" : "video",
        artwork: job.thumbnailUrl,
      });
      onShowStudio();
      setModeTab(job.mediaType === "audio" ? "audio_only" : "video_with_audio");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onFeedback?.("failed");
      showToast(msg, "error");
    }
  };

  const effectiveVideoSrc =
    localPlayback?.mediaType === "video"
      ? localPlayback.src
      : media?.previewVideoUrl ?? null;

  const effectiveAudioSrc =
    localPlayback?.mediaType === "audio"
      ? localPlayback.src
      : media?.previewAudioUrl ?? media?.previewVideoUrl ?? null;

  const effectiveTitle = localPlayback?.title ?? media?.title ?? "OmniSave";
  const effectiveArtist = localPlayback?.artist ?? media?.channelName ?? "Paste any YouTube link";
  const effectiveArtwork = localPlayback?.artwork ?? media?.thumbnailUrl ?? null;

  return {
    modeTab, setModeTab,
    urlInput, setUrlInput, isInspecting, inspectError, media,
    selectedHeight, setSelectedHeight,
    selectedVideoContainer, setSelectedVideoContainer,
    selectedAudioFormat, setSelectedAudioFormat,
    embedThumbnail, setEmbedThumbnail,
    liveFromStart, setLiveFromStart,
    selectedImageFormat, setSelectedImageFormat, isSavingImage,
    selectedImageIndex, setSelectedImageIndex,
    localPlayback,
    handleInspect, handlePasteFromClipboard, handleStartMediaDownload,
    handleDownloadImage, handlePlayLocalFile, handleCopyText, handleSaveText,
    sessionStatus, isOpeningLogin, handleOpenYouTubeLogin, handleLogoutYouTube,
    effectiveVideoSrc, effectiveAudioSrc, effectiveTitle, effectiveArtist, effectiveArtwork,
  };
}

export type YouTubeStudioState = ReturnType<typeof useYouTubeStudio>;
