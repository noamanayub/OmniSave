import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";

import type {
  DownloadProgressEvent,
  DownloadRequest,
  ImageDownloadRequest,
  ImageDownloadResult,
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

export function toPlayableSource(pathOrUrl: string): string {
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }
  return convertFileSrc(pathOrUrl);
}
