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
use crate::pinterest::extractor::{inspect_pinterest_url, PinterestInfo};
use crate::pinterest::session::{self as pinterest_session, PinterestSessionStatus};
use crate::shared::binaries::{configure_background_command, inspect_toolchain, resolve_binary};
use crate::shared::downloader::{run_download_job, DownloadManager};
use crate::youtube::extractor::inspect_media_url;
use crate::youtube::session::{
    clear_session as clear_youtube_session,
    fetch_and_cache_account_profile,
    get_session_status as get_youtube_status,
    save_youtube_cookies,
    YouTubeSessionStatus,
};
use crate::shared::image_assets::download_and_convert_image;
use crate::shared::models::{
    DownloadProgressEvent, DownloadRequest, ImageDownloadRequest, ImageDownloadResult, MediaInfo, OfflineModelSlot,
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
        let job_id = request.job_id.clone();
        if let Err(message) = run_download_job(app.clone(), mgr, request).await {
            let _ = app.emit(
                "download-progress",
                DownloadProgressEvent {
                    job_id,
                    status: "failed".to_string(),
                    percent: 0.0,
                    speed: "".to_string(),
                    eta: "".to_string(),
                    file_path: None,
                    message: Some(message),
                },
            );
        }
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

const PREVIEW_BROWSER_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

fn is_hls_url(url: &str) -> bool {
    let before_query = url.split('?').next().unwrap_or(url);
    before_query.to_ascii_lowercase().ends_with(".m3u8")
}

fn is_valid_cached_mp4(path: &Path) -> bool {
    let Ok(meta) = std::fs::metadata(path) else {
        return false;
    };
    if !meta.is_file() || meta.len() <= 1024 {
        return false;
    }
    let Ok(mut file) = std::fs::File::open(path) else {
        return false;
    };
    use std::io::Read;
    let mut head = [0u8; 7];
    !(file.read(&mut head).unwrap_or(0) == 7 && head.eq_ignore_ascii_case(b"#EXTM3U"))
}

async fn remux_hls_to_mp4(url: &str, part_mp4: &Path, cache_path: &Path) -> Result<(), String> {
    if let Some(ffmpeg) = resolve_binary("ffmpeg") {
        let mut cmd = tokio::process::Command::new(ffmpeg);
        cmd.args([
            "-y",
            "-loglevel",
            "error",
            "-user_agent",
            PREVIEW_BROWSER_UA,
            "-i",
            url,
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-movflags",
            "+faststart",
        ])
        .arg(part_mp4);
        configure_background_command(&mut cmd);

        if let Ok(Ok(output)) = tokio::time::timeout(Duration::from_secs(45), cmd.output()).await {
            if output.status.success() && is_valid_cached_mp4(part_mp4) {
                let _ = std::fs::rename(part_mp4, cache_path);
                return Ok(());
            }
        }
        let _ = std::fs::remove_file(part_mp4);
    }

    if let Some(yt_dlp) = resolve_binary("yt-dlp") {
        let mut cmd = tokio::process::Command::new(yt_dlp);
        cmd.args([
            "--no-warnings",
            "--no-playlist",
            "--force-overwrites",
            "-f",
            "best",
            "--merge-output-format",
            "mp4",
            "-o",
        ])
        .arg(part_mp4)
        .arg(url);
        configure_background_command(&mut cmd);

        if let Ok(Ok(output)) = tokio::time::timeout(Duration::from_secs(45), cmd.output()).await {
            if output.status.success() && is_valid_cached_mp4(part_mp4) {
                let _ = std::fs::rename(part_mp4, cache_path);
                return Ok(());
            }
        }
        let _ = std::fs::remove_file(part_mp4);
    }

    Err("Could not prepare HLS video preview.".to_string())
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
    let hash = hasher.finish();
    let cache_path = preview_dir.join(format!("preview_{hash:016x}.mp4"));

    if !is_valid_cached_mp4(&cache_path) {
        let _ = std::fs::remove_file(&cache_path);
        let part_mp4 = preview_dir.join(format!("preview_{hash:016x}.part.mp4"));

        if is_hls_url(trimmed) {
            remux_hls_to_mp4(trimmed, &part_mp4, &cache_path).await?;
        } else {
            let client = reqwest::Client::builder()
                .timeout(Duration::from_secs(30))
                .user_agent(PREVIEW_BROWSER_UA)
                .build()
                .map_err(|e| format!("Failed to initialize HTTP client: {e}"))?;

            let mut req = client.get(trimmed);
            let lower = trimmed.to_ascii_lowercase();
            if lower.contains("instagram") || lower.contains("fbcdn.net") || lower.contains("cdninstagram") {
                req = req.header("Referer", "https://www.instagram.com/");
            } else if lower.contains("pinimg.com") || lower.contains("pinterest") {
                req = req.header("Referer", "https://www.pinterest.com/");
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

            if bytes.starts_with(b"#EXTM3U") {
                remux_hls_to_mp4(trimmed, &part_mp4, &cache_path).await?;
            } else {
                std::fs::write(&part_mp4, &bytes)
                    .map_err(|e| format!("Could not write preview cache file: {e}"))?;
                let _ = std::fs::rename(&part_mp4, &cache_path);
            }
        }
    }

    app.asset_protocol_scope()
        .allow_file(&cache_path)
        .map_err(|e| format!("Could not authorize local video preview: {e}"))?;

    Ok(cache_path.to_string_lossy().to_string())
}

fn image_ext_from_content_type(content_type: Option<&str>) -> &'static str {
    let ct = content_type.unwrap_or("").to_ascii_lowercase();
    if ct.contains("image/png") {
        "png"
    } else if ct.contains("image/webp") {
        "webp"
    } else if ct.contains("image/gif") {
        "gif"
    } else if ct.contains("image/avif") {
        "avif"
    } else {
        "jpg"
    }
}

#[tauri::command]
pub async fn prepare_remote_image_preview(
    app: AppHandle,
    url: String,
) -> Result<String, String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err("Invalid remote image URL.".to_string());
    }

    let preview_dir = std::env::temp_dir().join("OmniSave").join("previews");
    std::fs::create_dir_all(&preview_dir)
        .map_err(|e| format!("Could not create preview cache folder: {e}"))?;

    let mut hasher = DefaultHasher::new();
    trimmed.hash(&mut hasher);
    let hash = hasher.finish();

    let existing = ["jpg", "png", "webp", "gif", "avif"]
        .iter()
        .map(|ext| preview_dir.join(format!("img_{hash:016x}.{ext}")))
        .find(|p| p.is_file() && std::fs::metadata(p).map(|m| m.len()).unwrap_or(0) > 0);

    let cache_path = if let Some(found) = existing {
        found
    } else {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(20))
            .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
            .build()
            .map_err(|e| format!("Failed to initialize HTTP client: {e}"))?;

        let fetch_url = |target: &str| {
            let mut req = client.get(target);
            let lower = target.to_ascii_lowercase();
            if lower.contains("instagram") || lower.contains("fbcdn.net") || lower.contains("cdninstagram") {
                req = req.header("Referer", "https://www.instagram.com/");
            }
            req
        };

        let mut resp = fetch_url(trimmed)
            .send()
            .await
            .map_err(|e| format!("Could not fetch image preview: {e}"))?;

        if !resp.status().is_success() {
            let lower = trimmed.to_ascii_lowercase();
            let is_yt_s0 = (lower.contains("yt3.googleusercontent.com") || lower.contains("yt3.ggpht.com"))
                && trimmed.ends_with("=s0");
            if is_yt_s0 {
                let fallback = trimmed.trim_end_matches("=s0").to_string()
                    + "=w2560-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj";
                resp = fetch_url(&fallback)
                    .send()
                    .await
                    .map_err(|e| format!("Could not fetch fallback image preview: {e}"))?;
            }
        }

        if !resp.status().is_success() {
            return Err(format!("Image preview server returned HTTP {}.", resp.status()));
        }

        let ext = image_ext_from_content_type(
            resp.headers()
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok()),
        );
        let bytes = resp
            .bytes()
            .await
            .map_err(|e| format!("Could not read image preview data: {e}"))?;

        if bytes.is_empty() {
            return Err("Image preview response was empty.".to_string());
        }

        let target = preview_dir.join(format!("img_{hash:016x}.{ext}"));
        let part_path = target.with_extension(format!("{ext}.part"));
        std::fs::write(&part_path, &bytes)
            .map_err(|e| format!("Could not write image cache file: {e}"))?;
        let _ = std::fs::rename(&part_path, &target);
        target
    };

    app.asset_protocol_scope()
        .allow_file(&cache_path)
        .map_err(|e| format!("Could not authorize local image preview: {e}"))?;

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

const YOUTUBE_LOGIN_WINDOW_LABEL: &str = "youtube-login";

fn capture_cookies_from_youtube_window(app: &AppHandle) -> Result<Option<YouTubeSessionStatus>, String> {
    let Some(win) = app.get_webview_window(YOUTUBE_LOGIN_WINDOW_LABEL) else {
        return Ok(None);
    };
    let yt_url = Url::parse("https://www.youtube.com/")
        .map_err(|e| format!("Invalid YouTube URL: {e}"))?;
    let raw_cookies = win
        .cookies_for_url(yt_url)
        .map_err(|e| format!("Could not read YouTube login cookies: {e}"))?;

    let records: Vec<CookieRecord> = raw_cookies
        .into_iter()
        .map(|c| CookieRecord {
            domain: c.domain().unwrap_or(".youtube.com").to_string(),
            path: c.path().unwrap_or("/").to_string(),
            name: c.name().to_string(),
            value: c.value().to_string(),
            secure: c.secure().unwrap_or(true),
            expires: c.expires_datetime().map(|dt| dt.unix_timestamp()),
        })
        .collect();

    let status = save_youtube_cookies(&records)?;
    if status.logged_in {
        Ok(Some(status))
    } else {
        Ok(None)
    }
}

#[tauri::command]
pub async fn get_youtube_session_status() -> Result<YouTubeSessionStatus, String> {
    let mut status = get_youtube_status();
    if status.logged_in && status.account_name.is_none() {
        fetch_and_cache_account_profile().await;
        status = get_youtube_status();
    }
    Ok(status)
}

#[tauri::command]
pub async fn open_youtube_login(app: AppHandle) -> Result<(), String> {
    if let Some(existing) = app.get_webview_window(YOUTUBE_LOGIN_WINDOW_LABEL) {
        let _ = existing.unminimize();
        let _ = existing.set_focus();
        return Ok(());
    }

    let login_url = Url::parse(
        "https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F",
    )
    .map_err(|e| format!("Invalid YouTube login URL: {e}"))?;

    WebviewWindowBuilder::new(&app, YOUTUBE_LOGIN_WINDOW_LABEL, WebviewUrl::External(login_url))
        .title("Sign in to YouTube")
        .inner_size(520.0, 740.0)
        .center()
        .resizable(true)
        .build()
        .map_err(|e| format!("Could not open YouTube login window: {e}"))?;

    let app_handle = app.clone();
    tokio::spawn(async move {
        for _ in 0..600 {
            tokio::time::sleep(Duration::from_millis(1500)).await;
            let Some(win) = app_handle.get_webview_window(YOUTUBE_LOGIN_WINDOW_LABEL) else {
                break;
            };
            if let Ok(Some(status)) = capture_cookies_from_youtube_window(&app_handle) {
                if status.logged_in {
                    fetch_and_cache_account_profile().await;
                    let full_status = get_youtube_status();
                    let _ = app_handle.emit("youtube-session-changed", &full_status);
                    let _ = win.close();
                    break;
                }
            }
        }
    });

    Ok(())
}

#[tauri::command]
pub async fn logout_youtube_session(app: AppHandle) -> Result<YouTubeSessionStatus, String> {
    if let Some(win) = app.get_webview_window(YOUTUBE_LOGIN_WINDOW_LABEL) {
        let _ = win.clear_all_browsing_data();
        let _ = win.close();
    }
    clear_youtube_session()?;
    let status = YouTubeSessionStatus::signed_out();
    let _ = app.emit("youtube-session-changed", &status);
    Ok(status)
}

#[tauri::command]
pub async fn inspect_pinterest(url: String) -> Result<PinterestInfo, String> {
    inspect_pinterest_url(&url).await
}

const PINTEREST_LOGIN_WINDOW_LABEL: &str = "pinterest-login";

fn pinterest_home() -> Result<Url, String> {
    Url::parse("https://www.pinterest.com/").map_err(|e| format!("Invalid Pinterest URL: {e}"))
}

#[tauri::command]
pub async fn get_pinterest_session_status() -> Result<PinterestSessionStatus, String> {
    Ok(pinterest_session::get_session_status())
}

#[tauri::command]
pub async fn open_pinterest_login(app: AppHandle) -> Result<(), String> {
    if let Some(existing) = app.get_webview_window(PINTEREST_LOGIN_WINDOW_LABEL) {
        let _ = existing.unminimize();
        let _ = existing.set_focus();
        return Ok(());
    }

    let home = pinterest_home()?;
    let login_url = home
        .join("login/")
        .map_err(|e| format!("Invalid Pinterest login URL: {e}"))?;

    WebviewWindowBuilder::new(&app, PINTEREST_LOGIN_WINDOW_LABEL, WebviewUrl::External(login_url))
        .title("Sign in to Pinterest")
        .inner_size(520.0, 740.0)
        .center()
        .resizable(true)
        .build()
        .map_err(|e| format!("Could not open Pinterest login window: {e}"))?;

    tokio::spawn(async move {
        for _ in 0..600 {
            tokio::time::sleep(Duration::from_millis(1500)).await;
            let Some(win) = app.get_webview_window(PINTEREST_LOGIN_WINDOW_LABEL) else {
                break;
            };
            let Ok(raw_cookies) = win.cookies_for_url(home.clone()) else {
                continue;
            };
            let cookies: Vec<(String, String)> = raw_cookies
                .iter()
                .map(|c| (c.name().to_string(), c.value().to_string()))
                .collect();
            if let Ok(status) = pinterest_session::save_session(&cookies) {
                if status.logged_in {
                    let _ = app.emit("pinterest-session-changed", &status);
                    let _ = win.close();
                    break;
                }
            }
        }
    });

    Ok(())
}

#[tauri::command]
pub async fn logout_pinterest_session(app: AppHandle) -> Result<PinterestSessionStatus, String> {
    if let Some(win) = app.get_webview_window(PINTEREST_LOGIN_WINDOW_LABEL) {
        let _ = win.close();
    }
    // All windows share one cookie store: remove only Pinterest's, or the next sign-in reuses this account.
    if let Some(main) = app.get_webview_window("main") {
        for cookie in main.cookies_for_url(pinterest_home()?).unwrap_or_default() {
            let _ = main.delete_cookie(cookie);
        }
    }
    pinterest_session::clear_session()?;
    let status = PinterestSessionStatus { logged_in: false };
    let _ = app.emit("pinterest-session-changed", &status);
    Ok(status)
}
