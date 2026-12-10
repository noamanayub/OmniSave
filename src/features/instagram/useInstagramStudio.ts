import { useEffect, useRef, useState } from "react";

import {
  downloadImageAsset,
  getInstagramSessionStatus,
  inspectInstagramHighlight,
  inspectInstagramStories,
  inspectInstagramUrl,
  logoutInstagramSession,
  openInstagramLogin,
  saveTextFile,
  startDownload,
  subscribeInstagramSession,
  syncInstagramSession,
} from "../../shared/services/tauriBridge";
import type {
  DownloadJobItem,
  InstagramHighlight,
  InstagramInfo,
  InstagramModeTab,
  InstagramPostItem,
  InstagramSessionStatus,
  InstagramStories,
} from "../../shared/types/media";
import { friendlyError } from "../../shared/utils/friendlyError";

interface Deps {
  outputDir: string;
  setJobs: React.Dispatch<React.SetStateAction<DownloadJobItem[]>>;
  showToast: (msg: string, kind?: "info" | "error") => void;
  onFeedback?: (type: "success" | "failed") => void;
}

export function useInstagramStudio({ outputDir, setJobs, showToast, onFeedback }: Deps) {
  const [modeTab, setModeTab] = useState<InstagramModeTab>("reels");
  const [urlInput, setUrlInput] = useState("");
  const [browserCookies, setBrowserCookies] = useState<string>("none");
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [info, setInfo] = useState<InstagramInfo | null>(null);
  const [imageFormat, setImageFormat] = useState<"jpg" | "png" | "webp" | "avif">("jpg");
  const [isSavingAsset, setIsSavingAsset] = useState(false);
  const [storiesData, setStoriesData] = useState<InstagramStories | null>(null);
  const [isLoadingStories, setIsLoadingStories] = useState(false);
  const [storiesError, setStoriesError] = useState<string | null>(null);
  const [activeHighlight, setActiveHighlight] = useState<InstagramHighlight | null>(null);
  const [highlightItems, setHighlightItems] = useState<InstagramPostItem[]>([]);
  const [isLoadingHighlight, setIsLoadingHighlight] = useState(false);
  const [sessionStatus, setSessionStatus] = useState<InstagramSessionStatus>({
    loggedIn: false,
    userId: null,
  });
  const [isOpeningLogin, setIsOpeningLogin] = useState(false);
  const loadedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    loadedUrlRef.current = info?.url ?? null;
  }, [info?.url]);

  const cookieBrowser = browserCookies === "none" ? null : browserCookies;
  const hasAuth = sessionStatus.loggedIn || Boolean(cookieBrowser);
  const username = info?.username && info.username !== "instagram" ? info.username : null;

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    getInstagramSessionStatus()
      .then((status) => setSessionStatus(status))
      .catch(() => {});

    subscribeInstagramSession((status) => {
      setSessionStatus(status);
      if (status.loggedIn) {
        setBrowserCookies("none");
        showToast("Signed in to Instagram inside OmniSave");
        if (loadedUrlRef.current) {
          handleInspect(loadedUrlRef.current);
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

  const handleOpenInstagramLogin = async () => {
    setIsOpeningLogin(true);
    try {
      await openInstagramLogin();
      showToast("Sign in inside the Instagram window. OmniSave will connect automatically.");
    } catch (err) {
      showToast(friendlyError(err), "error");
    } finally {
      setIsOpeningLogin(false);
    }
  };

  const handleSyncInstagramSession = async () => {
    try {
      const status = await syncInstagramSession();
      setSessionStatus(status);
      if (status.loggedIn) {
        showToast("Instagram session connected");
      } else {
        showToast("No active Instagram sign-in detected yet", "info");
      }
    } catch (err) {
      showToast(friendlyError(err), "error");
    }
  };

  const handleLogoutInstagram = async () => {
    try {
      const status = await logoutInstagramSession();
      setSessionStatus(status);
      showToast("Signed out of Instagram");
    } catch (err) {
      showToast(friendlyError(err), "error");
    }
  };

  const loadStories = async () => {
    if (!username) return;
    setStoriesError(null);
    setStoriesData(null);
    setActiveHighlight(null);
    setHighlightItems([]);
    if (!hasAuth) {
      setStoriesError("Stories and highlights need your Instagram login. Sign in to Instagram in the right sidebar or pick Browser Cookies.");
      return;
    }
    setIsLoadingStories(true);
    try {
      setStoriesData(await inspectInstagramStories(username, cookieBrowser));
    } catch (err) {
      setStoriesError(friendlyError(err));
    } finally {
      setIsLoadingStories(false);
    }
  };

  // Fetch live stories + highlights for the loaded account when either tab opens (or auth changes).
  const wantsStories = modeTab === "stories" || modeTab === "highlights";
  useEffect(() => {
    if (wantsStories && username) loadStories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsStories, username, cookieBrowser, sessionStatus.loggedIn]);

  const loadHighlight = async (highlight: InstagramHighlight) => {
    if (!hasAuth) return;
    setActiveHighlight(highlight);
    setHighlightItems([]);
    setIsLoadingHighlight(true);
    try {
      setHighlightItems(await inspectInstagramHighlight(highlight.id, cookieBrowser));
    } catch (err) {
      showToast(friendlyError(err), "error");
    } finally {
      setIsLoadingHighlight(false);
    }
  };

  const handleInspect = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? urlInput).trim();
    if (!target) {
      setInspectError("Paste an Instagram Reel, Post, Story link, or @username first.");
      return;
    }

    setInspectError(null);
    setIsInspecting(true);
    try {
      const data = await inspectInstagramUrl(target, browserCookies === "none" ? null : browserCookies);
      setInfo(data);
      if (data.kind === "profile") setModeTab("profile");
      else if (data.kind === "story") setModeTab("stories");
      else if (data.kind === "post") setModeTab("posts");
      else setModeTab("reels");
      showToast(`Loaded @${data.username}`);
    } catch (err) {
      setInspectError(friendlyError(err));
    } finally {
      setIsInspecting(false);
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrlInput(text.trim());
        handleInspect(text.trim());
      }
    } catch {
      showToast("Press Ctrl+V in the Instagram box to paste", "info");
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

  const handleSaveCaption = async (caption: string, stem: string) => {
    if (!caption.trim()) {
      showToast("No caption available to save", "info");
      return;
    }
    try {
      const savedPath = await saveTextFile(outputDir, stem, caption);
      onFeedback?.("success");
      showToast(`Saved caption to ${savedPath.split(/[\\/]/).pop()}`);
    } catch (err) {
      onFeedback?.("failed");
      showToast(friendlyError(err), "error");
    }
  };

  const handleDownloadDp = async () => {
    if (!info?.dpUrl) {
      showToast("No profile DP found for this link", "error");
      return;
    }
    setIsSavingAsset(true);
    const jobId = `ig-dp-${Date.now()}`;
    try {
      const res = await downloadImageAsset({
        url: info.dpUrl,
        fileStem: `${info.username}_instagram_dp`,
        targetFormat: imageFormat,
        outputDir,
      });
      setJobs((prev) => [
        {
          jobId,
          title: `@${info.username} Profile DP`,
          channelName: info.fullName || info.username,
          thumbnailUrl: info.dpUrl,
          modeLabel: `Instagram DP (${res.format} ${res.width}x${res.height})`,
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
      onFeedback?.("success");
      showToast(`Saved @${info.username} DP as ${res.format}`);
    } catch (err) {
      onFeedback?.("failed");
      showToast(friendlyError(err), "error");
    } finally {
      setIsSavingAsset(false);
    }
  };

  const handleDownloadCover = async () => {
    if (!info?.thumbnailUrl) {
      showToast("No cover image found for this link", "error");
      return;
    }
    setIsSavingAsset(true);
    const jobId = `ig-cover-${Date.now()}`;
    try {
      const res = await downloadImageAsset({
        url: info.thumbnailUrl,
        fileStem: `${info.username}_instagram_cover`,
        targetFormat: imageFormat,
        outputDir,
      });
      setJobs((prev) => [
        {
          jobId,
          title: `@${info.username} Reel Cover`,
          channelName: info.fullName || info.username,
          thumbnailUrl: info.thumbnailUrl,
          modeLabel: `Instagram Cover (${res.format} ${res.width}x${res.height})`,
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
      onFeedback?.("success");
      showToast(`Saved @${info.username} cover image as ${res.format}`);
    } catch (err) {
      onFeedback?.("failed");
      showToast(friendlyError(err), "error");
    } finally {
      setIsSavingAsset(false);
    }
  };

  const handleDownloadPost = async (post: InstagramPostItem) => {
    const jobId = `ig-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const username = info?.username ?? "instagram";

    if (!post.isVideo && (post.mediaUrl || post.thumbnailUrl)) {
      setIsSavingAsset(true);
      try {
        const res = await downloadImageAsset({
          url: post.mediaUrl || post.thumbnailUrl!,
          fileStem: `${username}_post_${post.id}`,
          targetFormat: imageFormat,
          outputDir,
        });
        setJobs((prev) => [
          {
            jobId,
            title: post.caption.slice(0, 60) || `@${username} Post ${post.id}`,
            channelName: `@${username}`,
            thumbnailUrl: post.thumbnailUrl,
            modeLabel: `Instagram Photo (${res.format})`,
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
        onFeedback?.("success");
        showToast("Saved Instagram photo");
      } catch (err) {
        onFeedback?.("failed");
        showToast(friendlyError(err), "error");
      } finally {
        setIsSavingAsset(false);
      }
      return;
    }

    const newJob: DownloadJobItem = {
      jobId,
      title: post.caption.slice(0, 60) || `@${username} Reel ${post.id}`,
      channelName: `@${username}`,
      thumbnailUrl: post.thumbnailUrl,
      modeLabel: "Instagram MP4 + Audio",
      mediaType: "video",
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
        url: post.url.includes("/stories/") && post.mediaUrl ? post.mediaUrl : post.url,
        title: newJob.title,
        mode: "video_with_audio",
        maxHeight: 1080,
        audioFormat: null,
        videoContainer: "mp4",
        outputDir,
        liveFromStart: false,
        embedThumbnail: true,
      });
      showToast("Started Instagram video download");
    } catch (err) {
      const msg = friendlyError(err);
      setJobs((prev) =>
        prev.map((j) => (j.jobId === jobId ? { ...j, status: "failed", message: msg } : j)),
      );
      onFeedback?.("failed");
      showToast(msg, "error");
    }
  };

  const handleDownloadItems = async (items: InstagramPostItem[]) => {
    if (items.length === 0) return;
    showToast(`Starting download for ${items.length} items`);
    for (const item of items) {
      await handleDownloadPost(item);
    }
  };

  const handleDownloadAllPosts = async () => {
    if (!info || info.posts.length === 0) return;
    showToast(`Starting download for ${info.posts.length} posts`);
    for (const post of info.posts) {
      await handleDownloadPost(post);
    }
  };

  return {
    modeTab,
    setModeTab,
    urlInput,
    setUrlInput,
    browserCookies,
    setBrowserCookies,
    isInspecting,
    inspectError,
    info,
    imageFormat,
    setImageFormat,
    isSavingAsset,
    handleInspect,
    handlePaste,
    handleCopyText,
    handleSaveCaption,
    handleDownloadDp,
    handleDownloadCover,
    handleDownloadPost,
    handleDownloadAllPosts,
    handleDownloadItems,
    storiesData,
    isLoadingStories,
    storiesError,
    loadStories,
    activeHighlight,
    highlightItems,
    isLoadingHighlight,
    loadHighlight,
    sessionStatus,
    isOpeningLogin,
    handleOpenInstagramLogin,
    handleSyncInstagramSession,
    handleLogoutInstagram,
  };
}

export type InstagramStudioState = ReturnType<typeof useInstagramStudio>;
