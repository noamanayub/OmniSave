import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";

import type {
  DownloadProgressEvent,
  DownloadRequest,
  ImageDownloadRequest,
  ImageDownloadResult,
  InstagramInfo,
  InstagramPostItem,
  InstagramSessionStatus,
  InstagramStories,
  MediaInfo,
  OfflineModelSlot,
  ToolchainStatus,
} from "../types/media";

export async function getToolchainStatus(): Promise<ToolchainStatus> {
  return invoke<ToolchainStatus>("get_toolchain_status");
}

export async function inspectMediaUrl(url: string): Promise<MediaInfo> {
  return invoke<MediaInfo>("inspect_url", { url });
}

export async function startDownload(request: DownloadRequest): Promise<void> {
  return invoke<void>("start_download", { request });
}

export async function cancelDownload(jobId: string): Promise<boolean> {
  return invoke<boolean>("cancel_download", { jobId });
}

export async function downloadImageAsset(
  request: ImageDownloadRequest,
): Promise<ImageDownloadResult> {
  return invoke<ImageDownloadResult>("download_image_asset", { request });
}

export async function getOfflineModelSlots(): Promise<OfflineModelSlot[]> {
  return invoke<OfflineModelSlot[]>("get_offline_model_slots");
}

export async function inspectInstagramUrl(
  url: string,
  browserCookies?: string | null,
): Promise<InstagramInfo> {
  return invoke<InstagramInfo>("inspect_instagram", {
    url,
    browserCookies: browserCookies || null,
  });
}

export async function inspectInstagramStories(
  username: string,
  browserCookies?: string | null,
): Promise<InstagramStories> {
  return invoke<InstagramStories>("inspect_instagram_stories", {
    username,
    browserCookies: browserCookies || null,
  });
}

export async function inspectInstagramHighlight(
  highlightId: string,
  browserCookies?: string | null,
): Promise<InstagramPostItem[]> {
  return invoke<InstagramPostItem[]>("inspect_instagram_highlight", {
    highlightId,
    browserCookies: browserCookies || null,
  });
}

export async function getInstagramSessionStatus(): Promise<InstagramSessionStatus> {
  return invoke<InstagramSessionStatus>("get_instagram_session_status");
}

export async function openInstagramLogin(): Promise<void> {
  return invoke<void>("open_instagram_login");
}

export async function syncInstagramSession(): Promise<InstagramSessionStatus> {
  return invoke<InstagramSessionStatus>("sync_instagram_session");
}

export async function logoutInstagramSession(): Promise<InstagramSessionStatus> {
  return invoke<InstagramSessionStatus>("logout_instagram_session");
}

export async function subscribeInstagramSession(
  handler: (status: InstagramSessionStatus) => void,
): Promise<UnlistenFn> {
  return listen<InstagramSessionStatus>("instagram-session-changed", (evt) => {
    handler(evt.payload);
  });
}

export async function saveTextFile(
  outputDir: string,
  fileStem: string,
  content: string,
): Promise<string> {
  return invoke<string>("save_text_file", { outputDir, fileStem, content });
}

export async function subscribeDownloadProgress(
  handler: (event: DownloadProgressEvent) => void,
): Promise<UnlistenFn> {
  return listen<DownloadProgressEvent>("download-progress", (evt) => {
    handler(evt.payload);
  });
}

export async function pickDownloadFolder(defaultPath?: string): Promise<string | null> {
  const selected = await openDialog({
    directory: true,
    multiple: false,
    defaultPath,
    title: "Choose where to save your downloads",
  });
  return typeof selected === "string" ? selected : null;
}

export async function revealDownloadedFile(filePath: string): Promise<void> {
  await revealItemInDir(filePath);
}

export async function prepareLocalPlayback(filePath: string): Promise<string> {
  return invoke<string>("prepare_local_playback", { filePath });
}

export async function prepareRemoteVideoPreview(url: string): Promise<string> {
  return invoke<string>("prepare_remote_video_preview", { url });
}

export function toPlayableSource(pathOrUrl: string): string {
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }
  return convertFileSrc(pathOrUrl);
}
