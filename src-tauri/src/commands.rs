use std::path::PathBuf;
use std::sync::Arc;

use tauri::{AppHandle, Manager, State};

use crate::offline_models::ai_runtime::LocalModelRegistry;
use crate::shared::binaries::inspect_toolchain;
use crate::shared::downloader::{run_download_job, DownloadManager};
use crate::youtube::extractor::inspect_media_url;
use crate::shared::image_assets::download_and_convert_image;
use crate::shared::models::{
    DownloadRequest, ImageDownloadRequest, ImageDownloadResult, MediaInfo, OfflineModelSlot,
    ToolchainStatus,
};

#[tauri::command]
pub async fn get_toolchain_status() -> Result<ToolchainStatus, String> {
    Ok(inspect_toolchain().await)
}

#[tauri::command]
pub async fn inspect_url(url: String) -> Result<MediaInfo, String> {
    inspect_media_url(&url).await
}

#[tauri::command]
pub async fn start_download(
    app: AppHandle,
    manager: State<'_, Arc<DownloadManager>>,
    request: DownloadRequest,
) -> Result<(), String> {
    let mgr = Arc::clone(&manager);
    tokio::spawn(async move {
        let _ = run_download_job(app, mgr, request).await;
    });
    Ok(())
}

#[tauri::command]
pub async fn cancel_download(
    manager: State<'_, Arc<DownloadManager>>,
    job_id: String,
) -> Result<bool, String> {
    manager.cancel_job(&job_id).await
}

#[tauri::command]
pub async fn download_image_asset(
    request: ImageDownloadRequest,
) -> Result<ImageDownloadResult, String> {
    download_and_convert_image(request).await
}

#[tauri::command]
pub async fn get_offline_model_slots() -> Result<Vec<OfflineModelSlot>, String> {
    let registry = LocalModelRegistry::new();
    Ok(registry.list_supported_slots())
}

#[tauri::command]
pub async fn prepare_local_playback(
    app: AppHandle,
    file_path: String,
) -> Result<String, String> {
    let path = PathBuf::from(&file_path);
    if !path.is_file() {
        return Err("This downloaded file was not found. It may have been moved or deleted.".to_string());
    }
    app.asset_protocol_scope()
        .allow_file(&path)
        .map_err(|e| format!("Could not authorize local playback for this file: {e}"))?;
    Ok(file_path)
}
