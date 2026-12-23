import { useEffect, useRef, useState } from "react";

import {
  downloadImageAsset,
  getPinterestSessionStatus,
  inspectPinterestUrl,
  logoutPinterestSession,
  openPinterestLogin,
  saveTextFile,
  startDownload,
  subscribeDownloadProgress,
  subscribePinterestSession,
} from "../../shared/services/tauriBridge";
import type {
  DownloadJobItem,
  ImageFormat,
  PinterestInfo,
  PinterestItem,
  PinterestModeTab,
} from "../../shared/types/media";
import { friendlyError } from "../../shared/utils/friendlyError";

interface Deps {
  outputDir: string;
  setJobs: React.Dispatch<React.SetStateAction<DownloadJobItem[]>>;
  showToast: (msg: string, kind?: "info" | "error") => void;
  onFeedback?: (type: "success" | "failed") => void;
}

export function usePinterestStudio({ outputDir, setJobs, showToast, onFeedback }: Deps) {
  const [modeTab, setModeTab] = useState<PinterestModeTab>("videos");
  const [urlInput, setUrlInput] = useState("");
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [info, setInfo] = useState<PinterestInfo | null>(null);
  const [imageFormat, setImageFormat] = useState<ImageFormat>("jpg");
  const [isSaving, setIsSaving] = useState(false);
  const [isBatching, setIsBatching] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [isOpeningLogin, setIsOpeningLogin] = useState(false);
  const loadedUrlRef = useRef<string | null>(null);
  const stopBatchRef = useRef(false);
  const inspectIdRef = useRef(0);

  const videos = info?.items.filter((i) => i.isVideo) ?? [];
  let images = info?.items.filter((i) => !i.isVideo) ?? [];
  // A video pin has no picture of its own, so its Images tab offers the cover.
  if (info?.kind === "pin" && images.length === 0 && videos[0]?.thumbnailUrl) {
    const cover = videos[0].thumbnailUrl;
    images = [{ ...videos[0], id: `${videos[0].id}_cover`, isVideo: false, mediaUrl: cover }];
  }

  const handleInspect = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? urlInput).trim();
    if (!target) {
      setInspectError("Paste a Pinterest pin, board or profile link, or an @username first.");
      return;
    }

    const inspectId = ++inspectIdRef.current;
    setInspectError(null);
    setIsInspecting(true);
    try {
      const data = await inspectPinterestUrl(target);
      if (inspectId !== inspectIdRef.current) return;
      setInfo(data);
      loadedUrlRef.current = data.url;
      if (data.kind === "profile") setModeTab("profile");
      else if (data.kind === "board") setModeTab("boards");
      else setModeTab(data.items[0]?.isVideo ? "videos" : "images");
      showToast(`Loaded ${data.title || "Pinterest pin"}`);
    } catch (err) {
      if (inspectId === inspectIdRef.current) setInspectError(friendlyError(err));
    } finally {
      if (inspectId === inspectIdRef.current) setIsInspecting(false);
    }
  };

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    getPinterestSessionStatus()
      .then((status) => setLoggedIn(status.loggedIn))
      .catch(() => {});

    subscribePinterestSession((status) => {
      setLoggedIn(status.loggedIn);
      if (status.loggedIn) {
        showToast("Signed in to Pinterest inside OmniSave");
        if (loadedUrlRef.current) handleInspect(loadedUrlRef.current);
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

  const handleOpenLogin = async () => {
    setIsOpeningLogin(true);
    try {
      await openPinterestLogin();
      showToast("Sign in inside the Pinterest window. OmniSave will connect automatically.");
    } catch (err) {
      showToast(friendlyError(err), "error");
    } finally {
      setIsOpeningLogin(false);
    }
  };

  const handleLogout = async () => {
    try {
      const status = await logoutPinterestSession();
      setLoggedIn(status.loggedIn);
      showToast("Signed out of Pinterest");
    } catch (err) {
      showToast(friendlyError(err), "error");
    }
  };

  const handlePaste = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) {
        setUrlInput(text);
        handleInspect(text);
      }
    } catch {
      showToast("Press Ctrl+V in the Pinterest box to paste", "info");
    }
  };

  const handleOpenBoard = (url: string) => {
    setUrlInput(url);
    handleInspect(url);
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}`);
    } catch {
      showToast(`Could not copy ${label}`, "error");
    }
  };

  const handleSaveText = async (text: string, stem: string) => {
    try {
      const savedPath = await saveTextFile(outputDir, stem, text);
      onFeedback?.("success");
      showToast(`Saved ${savedPath.split(/[\\/]/).pop()}`);
    } catch (err) {
      onFeedback?.("failed");
      showToast(friendlyError(err), "error");
    }
  };

  const channelName = info?.profile.username ? `@${info.profile.username}` : "Pinterest";

  /** Resolves true when the picture is on disk. */
  const saveImage = async (url: string, stem: string, title: string): Promise<boolean> => {
    setIsSaving(true);
    try {
      const res = await downloadImageAsset({
        url,
        fileStem: stem,
        targetFormat: /\.gif$/i.test(url) ? "gif" : imageFormat,
        outputDir,
      });
      setJobs((prev) => [
        {
          jobId: `pin-img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          channelName,
          thumbnailUrl: url,
          modeLabel: `Pinterest Image (${res.format} ${res.width}x${res.height})`,
          mediaType: "image",
          status: "completed",
          percent: 100,
          speed: "Saved",
          eta: "",
          filePath: res.filePath,
          createdAt: Date.now(),
        },
        ...prev,
      ]);
      return true;
    } catch (err) {
      showToast(friendlyError(err), "error");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const itemTitle = (item: PinterestItem) =>
    [...item.caption.replace(/\s+/g, " ").trim()].slice(0, 60).join("") || `Pinterest ${item.id}`;

  /** Resolves once the download has finished or failed, so batches run one video at a time. */
  const saveVideo = async (item: PinterestItem) => {
    const jobId = `pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const title = itemTitle(item);
    setJobs((prev) => [
      {
        jobId,
        title,
        channelName,
        thumbnailUrl: item.thumbnailUrl,
        modeLabel: "Pinterest MP4 + Audio",
        mediaType: "video",
        status: "starting",
        percent: 0,
        speed: "Starting",
        eta: "",
        createdAt: Date.now(),
      },
      ...prev,
    ]);

    let markFinished = () => {};
    const finished = new Promise<void>((resolve) => {
      markFinished = resolve;
    });
    let unlisten: (() => void) | undefined;
    try {
      unlisten = await subscribeDownloadProgress((evt) => {
        if (evt.jobId === jobId && (evt.status === "completed" || evt.status === "failed")) markFinished();
      });
      await startDownload({
        jobId,
        url: item.mediaUrl,
        title,
        mode: "video_with_audio",
        maxHeight: null,
        audioFormat: null,
        videoContainer: "mp4",
        outputDir,
        liveFromStart: false,
        embedThumbnail: false,
      });
      await finished;
    } catch (err) {
      const msg = friendlyError(err);
      setJobs((prev) =>
        prev.map((j) => (j.jobId === jobId ? { ...j, status: "failed", message: msg } : j)),
      );
      onFeedback?.("failed");
      showToast(msg, "error");
    } finally {
      unlisten?.();
    }
  };

  const handleSaveImage = async (url: string, stem: string, title: string) => {
    const saved = await saveImage(url, stem, title);
    onFeedback?.(saved ? "success" : "failed");
    if (saved) showToast(`Saved ${title}`);
  };

  const handleDownloadItem = (item: PinterestItem) =>
    item.isVideo
      ? saveVideo(item)
      : handleSaveImage(item.mediaUrl, `pinterest_${item.id}`, itemTitle(item));

  const handleDownloadItems = async (items: PinterestItem[]) => {
    if (items.length === 1) {
      await handleDownloadItem(items[0]);
      return;
    }
    stopBatchRef.current = false;
    setIsBatching(true);
    showToast(`Starting download for ${items.length} files`);
    let images = 0;
    let savedImages = 0;
    for (const item of items) {
      if (stopBatchRef.current) break;
      if (item.isVideo) {
        await saveVideo(item);
      } else {
        images += 1;
        if (await saveImage(item.mediaUrl, `pinterest_${item.id}`, itemTitle(item))) savedImages += 1;
      }
    }
    setIsBatching(false);
    // Videos report their own result; pictures get one summary instead of one effect each.
    if (images > 0) {
      onFeedback?.(savedImages === images ? "success" : "failed");
      showToast(`Saved ${savedImages} of ${images} images`, savedImages === images ? "info" : "error");
    }
  };

  const handleStopBatch = () => {
    stopBatchRef.current = true;
    showToast("Stopping after the current file");
  };

  return {
    modeTab,
    setModeTab,
    urlInput,
    setUrlInput,
    isInspecting,
    inspectError,
    info,
    videos,
    images,
    imageFormat,
    setImageFormat,
    isSaving,
    isBatching,
    loggedIn,
    isOpeningLogin,
    handleInspect,
    handlePaste,
    handleOpenBoard,
    handleCopyText,
    handleSaveText,
    handleSaveImage,
    handleDownloadItem,
    handleDownloadItems,
    handleStopBatch,
    handleOpenLogin,
    handleLogout,
  };
}

export type PinterestStudioState = ReturnType<typeof usePinterestStudio>;
