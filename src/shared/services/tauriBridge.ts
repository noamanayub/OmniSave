import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";

import type { FeatureStatus } from "../config/toolPacks";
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
  PinterestInfo,
  PinterestSessionStatus,
  ToolchainStatus,
  YouTubeSessionStatus,
} from "../types/media";

export async function getToolchainStatus(): Promise<ToolchainStatus> {
  return invoke<ToolchainStatus>("get_toolchain_status");
}

export async function getFeatureStatus(): Promise<FeatureStatus> {
  return invoke<FeatureStatus>("get_feature_status");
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

export async function getYouTubeSessionStatus(): Promise<YouTubeSessionStatus> {
  return invoke<YouTubeSessionStatus>("get_youtube_session_status");
}

export async function openYouTubeLogin(): Promise<void> {
  return invoke<void>("open_youtube_login");
}

export async function logoutYouTubeSession(): Promise<YouTubeSessionStatus> {
  return invoke<YouTubeSessionStatus>("logout_youtube_session");
}

export async function subscribeYouTubeSession(
  handler: (status: YouTubeSessionStatus) => void,
): Promise<UnlistenFn> {
  return listen<YouTubeSessionStatus>("youtube-session-changed", (evt) => {
    handler(evt.payload);
  });
}

export async function inspectPinterestUrl(url: string): Promise<PinterestInfo> {
  return invoke<PinterestInfo>("inspect_pinterest", { url });
}

export async function getPinterestSessionStatus(): Promise<PinterestSessionStatus> {
  return invoke<PinterestSessionStatus>("get_pinterest_session_status");
}

export async function openPinterestLogin(): Promise<void> {
  return invoke<void>("open_pinterest_login");
}

export async function logoutPinterestSession(): Promise<PinterestSessionStatus> {
  return invoke<PinterestSessionStatus>("logout_pinterest_session");
}

export async function subscribePinterestSession(
  handler: (status: PinterestSessionStatus) => void,
): Promise<UnlistenFn> {
  return listen<PinterestSessionStatus>("pinterest-session-changed", (evt) => {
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

export async function pickFiles(title: string, extensions: string[], multiple: boolean): Promise<string[]> {
  const selected = await openDialog({ multiple, filters: [{ name: title, extensions }], title: "Choose files" });
  return selected === null ? [] : ([] as string[]).concat(selected);
}

export async function subscribeFileDrop(
  handler: (paths: string[]) => void,
  onHover: (hovering: boolean) => void,
): Promise<UnlistenFn> {
  return getCurrentWebview().onDragDropEvent((evt) => {
    onHover(evt.payload.type === "enter" || evt.payload.type === "over");
    if (evt.payload.type === "drop") handler(evt.payload.paths);
  });
}

export async function readLocalFile(path: string): Promise<Uint8Array> {
  const response = await fetch(convertFileSrc(path));
  if (!response.ok) throw new Error(`Could not read file: ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

export async function saveToolFile(
  dir: string,
  file: { name: string; folder?: string; bytes: Uint8Array },
): Promise<string> {
  // Headers only carry ASCII, so other letters travel as JSON escapes.
  const target = JSON.stringify({ dir, folder: file.folder, name: file.name }).replace(
    /[^ -~]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
  return invoke<string>("save_tool_file", file.bytes, { headers: { "x-target": target } });
}

export async function convertOfficeFile(path: string): Promise<Uint8Array> {
  return new Uint8Array(await invoke<ArrayBuffer>("convert_office_file", { path }));
}

export async function webPageToPdf(url: string): Promise<Uint8Array> {
  return new Uint8Array(await invoke<ArrayBuffer>("web_page_to_pdf", { url }));
}

export async function decodeImageFile(path: string): Promise<Uint8Array> {
  return new Uint8Array(await invoke<ArrayBuffer>("decode_image_file", { path }));
}

export async function compressVideo(
  jobId: string,
  path: string,
  percent: number,
): Promise<{ path: string; before: number; after: number }> {
  return invoke("compress_video", { jobId, path, percent });
}

export async function keepVideo(path: string, name: string, outputDir: string): Promise<string> {
  return invoke<string>("keep_video", { path, name, outputDir });
}

export async function listAiModels(): Promise<string[]> {
  return invoke<string[]>("list_ai_models");
}

export async function askAiModel(model: string, instructions: string, text: string): Promise<string> {
  return invoke<string>("ask_ai_model", { model, instructions, text });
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

export async function prepareRemoteImagePreview(url: string): Promise<string> {
  return invoke<string>("prepare_remote_image_preview", { url });
}

export function toPlayableSource(pathOrUrl: string): string {
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }
  return convertFileSrc(pathOrUrl);
}
