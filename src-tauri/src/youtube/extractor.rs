use std::collections::BTreeMap;
use std::time::Duration;

use serde_json::Value;
use tokio::process::Command;

use crate::shared::binaries::{configure_background_command, resolve_binary};
use crate::shared::models::{AudioFormatOption, ImageAsset, MediaInfo, MediaKind, VideoFormatOption};

pub fn classify_youtube_url(url: &str) -> MediaKind {
    let lower = url.trim().to_ascii_lowercase();
    if lower.contains("/shorts/") {
        MediaKind::Short
    } else if lower.contains("/live/") {
        MediaKind::LiveStream
    } else if lower.contains("youtube.com/@")
        || lower.contains("youtube.com/channel/")
        || lower.contains("youtube.com/c/")
        || lower.contains("youtube.com/user/")
    {
        MediaKind::Channel
    } else if lower.contains("youtube.com/watch")
        || lower.contains("youtu.be/")
        || lower.contains("music.youtube.com/")
    {
        MediaKind::LongVideo
    } else {
        MediaKind::Unknown
    }
}

pub fn validate_supported_url(url: &str) -> Result<String, String> {
    let trimmed = url.trim();
    if trimmed.is_empty() {
        return Err("Please enter a YouTube link to inspect.".to_string());
    }
    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err("Link must start with http:// or https://".to_string());
    }
    let lower = trimmed.to_ascii_lowercase();
    let is_yt = lower.contains("youtube.com")
        || lower.contains("youtu.be")
        || lower.contains("music.youtube.com");
    if !is_yt {
        return Err("Please provide a valid YouTube video, Shorts, Live, or Channel link.".to_string());
    }
    Ok(trimmed.to_string())
}

fn is_auth_or_bot_error(stderr: &str) -> bool {
    let lower = stderr.to_ascii_lowercase();
    lower.contains("confirm you")
        || lower.contains("not a bot")
        || lower.contains("cookies are no longer valid")
        || lower.contains("sign in to")
        || lower.contains("login required")
}

async fn run_yt_dlp_once(
    yt_dlp: &std::path::Path,
    args: &[&str],
    cookie_path: Option<&std::path::Path>,
    timeout_secs: u64,
) -> Result<Value, String> {
    let mut cmd = Command::new(yt_dlp);
    if let Some(js_rt) = crate::shared::binaries::resolve_js_runtime_arg() {
        cmd.args(["--js-runtimes", &js_rt]);
    }
    if let Some(cp) = cookie_path {
        cmd.arg("--cookies").arg(cp);
    }
    cmd.args(args);
    configure_background_command(&mut cmd);

    let output = tokio::time::timeout(Duration::from_secs(timeout_secs), cmd.output())
        .await
        .map_err(|_| "Timed out while fetching YouTube metadata.".to_string())?
        .map_err(|e| format!("Failed to start yt-dlp: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let first_err = stderr
            .lines()
            .find(|l| !l.trim().is_empty())
            .unwrap_or("Unable to extract media details from this link.");
        return Err(first_err.to_string());
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    serde_json::from_str::<Value>(&stdout)
        .map_err(|e| format!("Failed to parse yt-dlp metadata JSON: {e}"))
}

async fn run_yt_dlp_json(args: &[&str], timeout_secs: u64, use_cookies: bool) -> Result<Value, String> {
    let yt_dlp = resolve_binary("yt-dlp")
        .ok_or_else(|| "yt-dlp was not found on this system. Please install yt-dlp.".to_string())?;

    let temp_cookies = if use_cookies {
        super::session::create_temp_cookie_snapshot()
    } else {
        None
    };

    let result = run_yt_dlp_once(
        &yt_dlp,
        args,
        temp_cookies.as_ref().map(|t| t.path()),
        timeout_secs,
    )
    .await;

    // If cookies went stale or triggered a sign-in rejection, retry once without cookies
    // so public videos still load cleanly.
    if let Err(ref err) = result {
        if temp_cookies.is_some() && is_auth_or_bot_error(err) {
            return run_yt_dlp_once(&yt_dlp, args, None, timeout_secs).await;
        }
    }

    result
}

fn extract_channel_art_from_thumbnails(json: &Value) -> (Option<String>, Option<String>) {
    let mut avatar_url: Option<(u32, String)> = None;
    let mut banner_url: Option<(u32, String)> = None;

    if let Some(thumbs) = json.get("thumbnails").and_then(|v| v.as_array()) {
        for thumb in thumbs {
            let Some(url) = thumb.get("url").and_then(|v| v.as_str()) else {
                continue;
            };
            let id = thumb
                .get("id")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_ascii_lowercase();
            let width = thumb.get("width").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
            let height = thumb.get("height").and_then(|v| v.as_u64()).unwrap_or(0) as u32;

            let is_banner = id.contains("banner")
                || (width > 0 && height > 0 && width >= height.saturating_mul(2));
            let is_avatar = id.contains("avatar")
                || (width > 0 && height > 0 && width == height)
                || (!is_banner
                    && (url.contains("yt3.googleusercontent.com")
                        || url.contains("yt3.ggpht.com")));

            if is_banner {
                let score = if id.contains("uncropped") { 100_000 + width } else { width };
                if banner_url.as_ref().map(|(s, _)| score > *s).unwrap_or(true) {
                    banner_url = Some((score, url.to_string()));
                }
            } else if is_avatar {
                let score = if id.contains("uncropped") { 100_000 + width } else { width };
                if avatar_url.as_ref().map(|(s, _)| score > *s).unwrap_or(true) {
                    avatar_url = Some((score, url.to_string()));
                }
            }
        }
    }

    (avatar_url.map(|(_, u)| u), banner_url.map(|(_, u)| u))
}

async fn fetch_channel_artwork(channel_url: &str) -> (Option<String>, Option<String>) {
    let args = [
        "--dump-single-json",
        "--no-warnings",
        "--playlist-items",
        "0",
        channel_url,
    ];
    match run_yt_dlp_json(&args, 18, false).await {
        Ok(channel_json) => extract_channel_art_from_thumbnails(&channel_json),
        Err(_) => (None, None),
    }
}

pub fn extract_keywords_from_json(json: &Value, description: &str) -> Vec<String> {
    fn push_kw(keywords: &mut Vec<String>, raw: &str) {
        let trimmed = raw.trim();
        if !trimmed.is_empty() && !keywords.iter().any(|k| k.eq_ignore_ascii_case(trimmed)) {
            keywords.push(trimmed.to_string());
        }
    }

    let mut keywords: Vec<String> = Vec::new();
    if let Some(tags) = json.get("tags").and_then(|v| v.as_array()) {
        for tag in tags {
            if let Some(s) = tag.as_str() {
                push_kw(&mut keywords, s);
            }
        }
    }

    // Also include #hashtags from the description if no explicit video tags were returned
    if keywords.is_empty() && !description.is_empty() {
        for word in description.split_whitespace() {
            if let Some(tag) = word.strip_prefix('#') {
                let clean = tag.trim_matches(|c: char| !c.is_alphanumeric() && c != '_');
                if !clean.is_empty() {
                    push_kw(&mut keywords, clean);
                }
            }
        }
    }

    keywords
}

pub async fn inspect_media_url(raw_url: &str) -> Result<MediaInfo, String> {
    let url = validate_supported_url(raw_url)?;
    let initial_kind = classify_youtube_url(&url);

    let json = if initial_kind == MediaKind::Channel {
        run_yt_dlp_json(
            &[
                "--dump-single-json",
                "--no-warnings",
                "--playlist-items",
                "0",
                &url,
            ],
            30,
            true,
        )
        .await?
    } else {
        run_yt_dlp_json(
            &[
                "--dump-single-json",
                "--no-warnings",
                "--no-playlist",
                &url,
            ],
            35,
            true,
        )
        .await?
    };

    let id = json
        .get("id")
        .and_then(|v| v.as_str())
        .unwrap_or("unknown")
        .to_string();
    let title = json
        .get("title")
        .and_then(|v| v.as_str())
        .or_else(|| json.get("channel").and_then(|v| v.as_str()))
        .unwrap_or("Untitled YouTube Media")
        .to_string();
    let description = json
        .get("description")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let keywords = extract_keywords_from_json(&json, &description);
    let channel_name = json
        .get("channel")
        .and_then(|v| v.as_str())
        .or_else(|| json.get("uploader").and_then(|v| v.as_str()))
        .unwrap_or("YouTube Channel")
        .to_string();
    let channel_url = json
        .get("channel_url")
        .and_then(|v| v.as_str())
        .or_else(|| json.get("uploader_url").and_then(|v| v.as_str()))
        .map(|s| s.to_string());

    let duration_seconds = json.get("duration").and_then(|v| v.as_f64());
    let view_count = json.get("view_count").and_then(|v| v.as_u64());
    let upload_date = json
        .get("upload_date")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let is_live = json
        .get("is_live")
        .and_then(|v| v.as_bool())
        .unwrap_or(false)
        || json
            .get("live_status")
            .and_then(|v| v.as_str())
            .map(|s| s == "is_live" || s == "is_upcoming")
            .unwrap_or(false);

    let is_short = initial_kind == MediaKind::Short
        || json
            .get("webpage_url")
            .and_then(|v| v.as_str())
            .map(|u| u.contains("/shorts/"))
            .unwrap_or(false);

    let media_kind = if initial_kind == MediaKind::Channel {
        MediaKind::Channel
    } else if is_live {
        MediaKind::LiveStream
    } else if is_short {
        MediaKind::Short
    } else {
        MediaKind::LongVideo
    };

    let thumbnail_url = json
        .get("thumbnail")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let mut preview_video_url: Option<String> = None;
    let mut preview_video_height: u32 = 0;
    let mut preview_audio_url: Option<String> = None;
    let mut preview_audio_abr: f64 = 0.0;

    let mut by_height: BTreeMap<u32, VideoFormatOption> = BTreeMap::new();
    let mut audio_formats: Vec<AudioFormatOption> = Vec::new();

    if let Some(formats) = json.get("formats").and_then(|v| v.as_array()) {
        for f in formats {
            let format_id = f
                .get("format_id")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let ext = f
                .get("ext")
                .and_then(|v| v.as_str())
                .unwrap_or("mp4")
                .to_string();
            let vcodec = f
                .get("vcodec")
                .and_then(|v| v.as_str())
                .unwrap_or("none")
                .to_string();
            let acodec = f
                .get("acodec")
                .and_then(|v| v.as_str())
                .unwrap_or("none")
                .to_string();
            let height = f.get("height").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
            let width = f.get("width").and_then(|v| v.as_u64()).map(|w| w as u32);
            let fps = f.get("fps").and_then(|v| v.as_f64());
            let abr = f.get("abr").and_then(|v| v.as_f64());
            let filesize_approx = f
                .get("filesize")
                .or_else(|| f.get("filesize_approx"))
                .and_then(|v| v.as_u64());
            let direct_url = f.get("url").and_then(|v| v.as_str());

            let has_video = vcodec != "none";
            let has_audio = acodec != "none";

            // Prefer progressive MP4 (video + audio) for instant HTML5 <video> preview
            if has_video && has_audio && ext == "mp4" {
                if let Some(u) = direct_url {
                    if height >= preview_video_height && height <= 1080 {
                        preview_video_height = height;
                        preview_video_url = Some(u.to_string());
                    }
                }
            }

            // Prefer direct M4A/WEBM audio for instant HTML5 <audio> preview
            if !has_video && has_audio {
                if let Some(u) = direct_url {
                    let bitrate = abr.unwrap_or(64.0);
                    let preferred_ext = ext == "m4a" || ext == "mp4" || ext == "webm";
                    if preferred_ext && bitrate >= preview_audio_abr {
                        preview_audio_abr = bitrate;
                        preview_audio_url = Some(u.to_string());
                    }
                }
                audio_formats.push(AudioFormatOption {
                    format_id: format_id.clone(),
                    label: format!(
                        "{} ({} kbps)",
                        ext.to_uppercase(),
                        abr.map(|b| b.round() as u32).unwrap_or(128)
                    ),
                    ext: ext.clone(),
                    abr,
                    acodec: acodec.clone(),
                    filesize_approx,
                });
            }

            if has_video && height >= 144 {
                let quality_tag = match height {
                    2160.. => format!("{height}p 4K"),
                    1440..=2159 => format!("{height}p QHD"),
                    1080..=1439 => format!("{height}p Full HD"),
                    720..=1079 => format!("{height}p HD"),
                    _ => format!("{height}p"),
                };
                let candidate = VideoFormatOption {
                    format_id,
                    label: quality_tag,
                    height,
                    width,
                    fps,
                    ext: ext.clone(),
                    vcodec: vcodec.clone(),
                    filesize_approx,
                    has_audio,
                };

                let replace = match by_height.get(&height) {
                    None => true,
                    Some(existing) => {
                        let new_is_mp4 = candidate.ext == "mp4";
                        let old_is_mp4 = existing.ext == "mp4";
                        (new_is_mp4 && !old_is_mp4)
                            || (new_is_mp4 == old_is_mp4
                                && candidate.fps.unwrap_or(30.0) > existing.fps.unwrap_or(30.0))
                    }
                };
                if replace {
                    by_height.insert(height, candidate);
                }
            }
        }
    }

    let mut video_formats: Vec<VideoFormatOption> = by_height.into_values().rev().collect();
    if video_formats.is_empty() && media_kind != MediaKind::Channel {
        for (h, label) in [(1080, "1080p Full HD"), (720, "720p HD"), (480, "480p")] {
            video_formats.push(VideoFormatOption {
                format_id: format!("best_{h}"),
                label: label.to_string(),
                height: h,
                width: None,
                fps: Some(30.0),
                ext: "mp4".to_string(),
                vcodec: "h264".to_string(),
                filesize_approx: None,
                has_audio: true,
            });
        }
    }

    audio_formats.sort_by(|a, b| {
        b.abr
            .unwrap_or(0.0)
            .partial_cmp(&a.abr.unwrap_or(0.0))
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    audio_formats.truncate(6);

    // Resolve Channel DP (avatar) & Channel Banner
    let (channel_avatar_url, channel_banner_url) = if media_kind == MediaKind::Channel {
        extract_channel_art_from_thumbnails(&json)
    } else if let Some(ref ch_url) = channel_url {
        fetch_channel_artwork(ch_url).await
    } else {
        (None, None)
    };

    let mut image_assets = Vec::new();
    if let Some(ref thumb) = thumbnail_url {
        if media_kind != MediaKind::Channel {
            image_assets.push(ImageAsset {
                kind: "thumbnail".to_string(),
                label: "Video Thumbnail".to_string(),
                url: thumb.clone(),
                width: Some(1280),
                height: Some(720),
            });
        }
    }
    if let Some(ref avatar) = channel_avatar_url {
        image_assets.push(ImageAsset {
            kind: "channel_dp".to_string(),
            label: "Channel Profile DP".to_string(),
            url: avatar.clone(),
            width: Some(900),
            height: Some(900),
        });
    }
    if let Some(ref banner) = channel_banner_url {
        image_assets.push(ImageAsset {
            kind: "channel_banner".to_string(),
            label: "Channel Banner".to_string(),
            url: banner.clone(),
            width: Some(2560),
            height: Some(1440),
        });
    }

    Ok(MediaInfo {
        id,
        url,
        title,
        description,
        keywords,
        channel_name,
        channel_url,
        duration_seconds,
        view_count,
        upload_date,
        is_live,
        is_short,
        media_kind,
        preview_video_url,
        preview_audio_url,
        thumbnail_url: thumbnail_url.or_else(|| channel_avatar_url.clone()),
        channel_avatar_url,
        channel_banner_url,
        image_assets,
        video_formats,
        audio_formats,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_youtube_urls_accurately() {
        assert_eq!(
            classify_youtube_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
            MediaKind::LongVideo
        );
        assert_eq!(
            classify_youtube_url("https://www.youtube.com/shorts/abc123XYZ"),
            MediaKind::Short
        );
        assert_eq!(
            classify_youtube_url("https://www.youtube.com/live/jfKfPfyJRdk"),
            MediaKind::LiveStream
        );
        assert_eq!(
            classify_youtube_url("https://www.youtube.com/@mkbhd"),
            MediaKind::Channel
        );
    }

    #[test]
    fn rejects_non_youtube_urls() {
        assert!(validate_supported_url("").is_err());
        assert!(validate_supported_url("https://example.com/video").is_err());
        assert!(validate_supported_url("https://youtu.be/dQw4w9WgXcQ").is_ok());
    }

    #[test]
    fn extracts_deduplicated_keywords_and_hashtag_fallback() {
        let with_tags = serde_json::json!({
            "tags": ["Rust", " tauri ", "rust", "", "Desktop App"]
        });
        assert_eq!(
            extract_keywords_from_json(&with_tags, ""),
            vec!["Rust", "tauri", "Desktop App"]
        );

        let no_tags = serde_json::json!({});
        assert_eq!(
            extract_keywords_from_json(&no_tags, "Building #OmniSave with #Rust and #rust!"),
            vec!["OmniSave", "Rust"]
        );
    }
}
