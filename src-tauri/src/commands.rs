use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager, State, Url, WebviewUrl, WebviewWindowBuilder};

use crate::instagram::extractor::{inspect_instagram_url, save_text_asset, InstagramInfo, InstagramPostItem};
use crate::instagram::session::{
    clear_session, get_session_status, save_netscape_cookies, CookieRecord, InstagramSessionStatus,
};
use crate::instagram::stories::InstagramStories;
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
pub async fn inspect_instagram(
    url: String,
    browser_cookies: Option<String>,
) -> Result<InstagramInfo, String> {
    inspect_instagram_url(&url, browser_cookies.as_deref()).await
}

#[tauri::command]
pub async fn inspect_instagram_stories(
    username: String,
    browser_cookies: Option<String>,
) -> Result<InstagramStories, String> {
    crate::instagram::stories::inspect_instagram_stories(&username, browser_cookies.as_deref()).await
}

#[tauri::command]
pub async fn inspect_instagram_highlight(
    highlight_id: String,
    browser_cookies: Option<String>,
) -> Result<Vec<InstagramPostItem>, String> {
    crate::instagram::stories::inspect_instagram_highlight(&highlight_id, browser_cookies.as_deref()).await
}

#[tauri::command]
pub async fn save_text_file(
    output_dir: String,
    file_stem: String,
    content: String,
) -> Result<String, String> {
    save_text_asset(&output_dir, &file_stem, &content)
}

fn recover_existing_file_by_id(path: &Path) -> Option<PathBuf> {
    let parent = path.parent()?;
    let name = path.file_name()?.to_str()?;
    let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("");
    let start = name.rfind('[')?;
    let rest = &name[start + 1..];
    let end = rest.find(']')?;
    let token = format!("[{}]", &rest[..end]);

    let entries = std::fs::read_dir(parent).ok()?;
    for entry in entries.flatten() {
        let candidate = entry.path();
        if !candidate.is_file() {
            continue;
        }
        let cand_name = candidate.file_name().and_then(|n| n.to_str()).unwrap_or("");
        let cand_ext = candidate.extension().and_then(|e| e.to_str()).unwrap_or("");
        if cand_name.contains(&token) && (ext.is_empty() || cand_ext.eq_ignore_ascii_case(ext)) {
            return Some(candidate);
        }
    }
    None
}

#[tauri::command]
pub async fn prepare_local_playback(
    app: AppHandle,
    file_path: String,
) -> Result<String, String> {
    let cleaned = file_path.trim().trim_matches('"');
    let mut path = PathBuf::from(cleaned);
    if !path.is_file() {
        if let Some(recovered) = recover_existing_file_by_id(&path) {
            path = recovered;
        } else {
            return Err("This downloaded file was not found. It may have been moved or deleted.".to_string());
        }
    }
    app.asset_protocol_scope()
        .allow_file(&path)
        .map_err(|e| format!("Could not authorize local playback for this file: {e}"))?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn prepare_remote_video_preview(
    app: AppHandle,
    url: String,
) -> Result<String, String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err("Invalid remote preview URL.".to_string());
    }

    let preview_dir = std::env::temp_dir().join("OmniSave").join("previews");
    std::fs::create_dir_all(&preview_dir)
        .map_err(|e| format!("Could not create preview cache folder: {e}"))?;

    let mut hasher = DefaultHasher::new();
    trimmed.hash(&mut hasher);
    let cache_path = preview_dir.join(format!("preview_{:016x}.mp4", hasher.finish()));

    if !cache_path.is_file() || std::fs::metadata(&cache_path).map(|m| m.len()).unwrap_or(0) == 0 {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(30))
            .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
            .build()
            .map_err(|e| format!("Failed to initialize HTTP client: {e}"))?;

        let mut req = client.get(trimmed);
        let lower = trimmed.to_ascii_lowercase();
        if lower.contains("instagram") || lower.contains("fbcdn.net") || lower.contains("cdninstagram") {
            req = req.header("Referer", "https://www.instagram.com/");
        }

        let resp = req
            .send()
            .await
            .map_err(|e| format!("Could not fetch video preview: {e}"))?;

        if !resp.status().is_success() {
            return Err(format!("Video preview server returned HTTP {}.", resp.status()));
        }

        let bytes = resp
            .bytes()
            .await
            .map_err(|e| format!("Could not read video preview data: {e}"))?;

        if bytes.is_empty() {
            return Err("Video preview response was empty.".to_string());
        }

        let part_path = cache_path.with_extension("mp4.part");
        std::fs::write(&part_path, &bytes)
            .map_err(|e| format!("Could not write preview cache file: {e}"))?;
        let _ = std::fs::rename(&part_path, &cache_path);
    }

    app.asset_protocol_scope()
        .allow_file(&cache_path)
        .map_err(|e| format!("Could not authorize local video preview: {e}"))?;

    Ok(cache_path.to_string_lossy().to_string())
}

const INSTAGRAM_LOGIN_WINDOW_LABEL: &str = "instagram-login";

fn capture_cookies_from_login_window(app: &AppHandle) -> Result<Option<InstagramSessionStatus>, String> {
    let Some(win) = app.get_webview_window(INSTAGRAM_LOGIN_WINDOW_LABEL) else {
        return Ok(None);
    };
    let ig_url = Url::parse("https://www.instagram.com/")
        .map_err(|e| format!("Invalid Instagram URL: {e}"))?;
    let raw_cookies = win
        .cookies_for_url(ig_url)
        .map_err(|e| format!("Could not read Instagram login cookies: {e}"))?;

    let records: Vec<CookieRecord> = raw_cookies
        .into_iter()
        .map(|c| CookieRecord {
            domain: c.domain().unwrap_or(".instagram.com").to_string(),
            path: c.path().unwrap_or("/").to_string(),
            name: c.name().to_string(),
            value: c.value().to_string(),
            secure: c.secure().unwrap_or(true),
            expires: c.expires_datetime().map(|dt| dt.unix_timestamp()),
        })
        .collect();

    let status = save_netscape_cookies(&records)?;
    if status.logged_in {
        Ok(Some(status))
    } else {
        Ok(None)
    }
}

#[tauri::command]
pub async fn get_instagram_session_status() -> Result<InstagramSessionStatus, String> {
    Ok(get_session_status())
}

#[tauri::command]
pub async fn open_instagram_login(app: AppHandle) -> Result<(), String> {
    if let Some(existing) = app.get_webview_window(INSTAGRAM_LOGIN_WINDOW_LABEL) {
        let _ = existing.unminimize();
        let _ = existing.set_focus();
        return Ok(());
    }

    let login_url = Url::parse("https://www.instagram.com/accounts/login/")
        .map_err(|e| format!("Invalid Instagram login URL: {e}"))?;

    WebviewWindowBuilder::new(&app, INSTAGRAM_LOGIN_WINDOW_LABEL, WebviewUrl::External(login_url))
        .title("Sign in to Instagram")
        .inner_size(480.0, 720.0)
        .center()
        .resizable(true)
        .build()
        .map_err(|e| format!("Could not open Instagram login window: {e}"))?;

    let app_handle = app.clone();
    tokio::spawn(async move {
        // Poll the login window every 1.5s until the user completes sign-in (or closes the window).
        for _ in 0..600 {
            tokio::time::sleep(Duration::from_millis(1500)).await;
            let Some(win) = app_handle.get_webview_window(INSTAGRAM_LOGIN_WINDOW_LABEL) else {
                break;
            };
            if let Ok(Some(status)) = capture_cookies_from_login_window(&app_handle) {
                if status.logged_in {
                    let _ = app_handle.emit("instagram-session-changed", &status);
                    let _ = win.close();
                    break;
                }
            }
        }
    });

    Ok(())
}

#[tauri::command]
pub async fn sync_instagram_session(app: AppHandle) -> Result<InstagramSessionStatus, String> {
    if let Some(status) = capture_cookies_from_login_window(&app)? {
        if status.logged_in {
            let _ = app.emit("instagram-session-changed", &status);
            if let Some(win) = app.get_webview_window(INSTAGRAM_LOGIN_WINDOW_LABEL) {
                let _ = win.close();
            }
            return Ok(status);
        }
    }
    Ok(get_session_status())
}

#[tauri::command]
pub async fn logout_instagram_session(app: AppHandle) -> Result<InstagramSessionStatus, String> {
    if let Some(win) = app.get_webview_window(INSTAGRAM_LOGIN_WINDOW_LABEL) {
        let _ = win.clear_all_browsing_data();
        let _ = win.close();
    }
    clear_session()?;
    let status = InstagramSessionStatus {
        logged_in: false,
        user_id: None,
    };
    let _ = app.emit("instagram-session-changed", &status);
    Ok(status)
}
