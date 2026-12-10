//! Live stories and highlights for an Instagram account. Both need the user's logged-in browser cookies.

use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::process::Command;

use super::extractor::InstagramPostItem;
use super::session;
use crate::shared::binaries::{configure_background_command, resolve_binary};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstagramHighlight {
    pub id: String,
    pub title: String,
    pub cover_url: Option<String>,
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstagramStories {
    pub username: String,
    pub stories: Vec<InstagramPostItem>,
    pub highlights: Vec<InstagramHighlight>,
    pub notice: Option<String>,
}

const BROWSER_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

enum CookieSource<'a> {
    Browser(&'a str),
    InAppSession(PathBuf),
}

fn resolve_cookie_source(browser_cookies: Option<&str>) -> Result<CookieSource<'_>, String> {
    // Prefer OmniSave's built-in Instagram session first so Windows Chrome/Edge cookie locks never interfere.
    if session::has_saved_session() {
        return Ok(CookieSource::InAppSession(session::instagram_cookie_file_path()));
    }
    if let Some(browser) = browser_cookies
        .map(str::trim)
        .filter(|b| !b.is_empty() && *b != "none")
    {
        return Ok(CookieSource::Browser(browser));
    }
    Err(
        "Stories and highlights need your Instagram login. Click Sign in to Instagram in the right sidebar."
            .to_string(),
    )
}

/// Runs yt-dlp with either the in-app Instagram session file or browser cookies.
async fn run_yt_dlp(
    url: &str,
    source: &CookieSource<'_>,
    cookie_out: Option<&Path>,
) -> Result<Value, String> {
    let yt_dlp = resolve_binary("yt-dlp")
        .ok_or_else(|| "yt-dlp was not found on this system. Please install yt-dlp.".to_string())?;

    let mut cmd = Command::new(yt_dlp);
    cmd.args([
        "--dump-single-json",
        "--ignore-no-formats-error",
        "--no-warnings",
    ]);
    match source {
        CookieSource::Browser(browser) => {
            cmd.args(["--cookies-from-browser", browser]);
            if let Some(path) = cookie_out {
                cmd.arg("--cookies").arg(path);
            }
        }
        CookieSource::InAppSession(cookie_file) => {
            cmd.arg("--cookies").arg(cookie_file);
        }
    }
    cmd.arg(url);
    // On timeout the future is dropped; kill yt-dlp so it can't write the cookie jar after cleanup.
    cmd.kill_on_drop(true);
    configure_background_command(&mut cmd);

    let output = tokio::time::timeout(Duration::from_secs(45), cmd.output())
        .await
        .map_err(|_| "Timed out while fetching Instagram stories.".to_string())?
        .map_err(|e| format!("Failed to start yt-dlp: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let lower = stderr.to_ascii_lowercase();
        let browser_label = match source {
            CookieSource::Browser(b) => {
                let mut chars = b.chars();
                match chars.next() {
                    Some(first) => format!("{}{}", first.to_ascii_uppercase(), chars.as_str()),
                    None => "That browser".to_string(),
                }
            }
            CookieSource::InAppSession(_) => "Instagram".to_string(),
        };
        if lower.contains("could not find") && lower.contains("cookie") {
            return Err(format!(
                "{browser_label} is not installed or has no saved profile on this PC. Click Sign in to Instagram in the right sidebar instead."
            ));
        }
        if lower.contains("could not copy") && lower.contains("cookie database") {
            return Err(format!(
                "Windows blocked reading cookies from {browser_label} while it is open. Click Sign in to Instagram in the right sidebar instead."
            ));
        }
        if lower.contains("dpapi") || lower.contains("failed to decrypt") {
            return Err(format!(
                "{browser_label} encrypted cookies cannot be read externally on Windows. Click Sign in to Instagram in the right sidebar instead."
            ));
        }
        return Err(stderr
            .lines()
            .find(|l| !l.trim().is_empty())
            .unwrap_or("No active stories found, or Instagram refused the request.")
            .to_string());
    }
    serde_json::from_str(&String::from_utf8_lossy(&output.stdout))
        .map_err(|e| format!("Failed to parse Instagram stories: {e}"))
}

fn best_thumb(obj: &Value) -> Option<String> {
    obj.get("thumbnails")
        .and_then(|v| v.as_array())
        .and_then(|arr| {
            arr.iter()
                .filter_map(|t| {
                    let u = t.get("url").and_then(|v| v.as_str())?;
                    let w = t.get("width").and_then(|v| v.as_u64()).unwrap_or(0);
                    let h = t.get("height").and_then(|v| v.as_u64()).unwrap_or(0);
                    Some((w.saturating_mul(h), u.to_string()))
                })
                .max_by_key(|(area, _)| *area)
                .map(|(_, u)| u)
        })
        .or_else(|| obj.get("thumbnail").and_then(|v| v.as_str()).map(str::to_string))
}

fn is_video(obj: &Value) -> bool {
    obj.get("vcodec").and_then(|v| v.as_str()).is_some_and(|c| c != "none")
        || obj
            .get("formats")
            .and_then(|v| v.as_array())
            .is_some_and(|a| a.iter().any(|f| f.get("vcodec").and_then(|v| v.as_str()).is_some_and(|c| c != "none")))
}

/// Story items from a yt-dlp playlist (or a single story). `mediaUrl` is the direct CDN file,
/// so it downloads without cookies.
fn story_items(json: &Value, fallback_url: &str) -> Vec<InstagramPostItem> {
    let to_item = |entry: &Value, i: usize| {
        let thumb = best_thumb(entry);
        let video = is_video(entry);
        InstagramPostItem {
            id: entry
                .get("id")
                .and_then(|v| v.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| format!("story_{}", i + 1)),
            url: entry
                .get("webpage_url")
                .and_then(|v| v.as_str())
                .unwrap_or(fallback_url)
                .to_string(),
            is_video: video,
            media_url: if video {
                entry.get("url").and_then(|v| v.as_str()).map(str::to_string).or_else(|| thumb.clone())
            } else {
                thumb.clone()
            },
            thumbnail_url: thumb,
            caption: entry
                .get("description")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string(),
            like_count: None,
            timestamp: entry.get("timestamp").and_then(|v| v.as_u64()),
        }
    };
    match json.get("entries").and_then(|v| v.as_array()) {
        Some(entries) => entries.iter().enumerate().map(|(i, e)| to_item(e, i)).collect(),
        None if json.get("id").is_some() => vec![to_item(json, 0)],
        None => Vec::new(),
    }
}

/// Cookie header for instagram.com from a Netscape cookie jar (yt-dlp `--cookies` output).
fn instagram_cookie_header(netscape: &str) -> String {
    netscape
        .lines()
        .filter_map(|line| {
            let line = line.strip_prefix("#HttpOnly_").unwrap_or(line);
            if line.starts_with('#') || line.trim().is_empty() {
                return None;
            }
            let fields: Vec<&str> = line.split('\t').collect();
            if fields.len() < 7 || !fields[0].ends_with("instagram.com") {
                return None;
            }
            Some(format!("{}={}", fields[5], fields[6].trim_end()))
        })
        .collect::<Vec<_>>()
        .join("; ")
}

fn cookie_value<'a>(header: &'a str, name: &str) -> Option<&'a str> {
    header
        .split("; ")
        .find_map(|pair| pair.strip_prefix(name).and_then(|rest| rest.strip_prefix('=')))
}

async fn fetch_highlights_tray(username: &str, cookie_header: &str) -> Result<Vec<InstagramHighlight>, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(18))
        .user_agent(BROWSER_UA)
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {e}"))?;
    let csrf = cookie_value(cookie_header, "csrftoken").unwrap_or("");

    let get_json = |url: String| async {
        client
            .get(url)
            .header("x-ig-app-id", "936619743392459")
            .header("x-csrftoken", csrf)
            .header("Cookie", cookie_header)
            .header("Accept", "application/json")
            .header("Referer", format!("https://www.instagram.com/{username}/"))
            .send()
            .await
            .map_err(|e| format!("Could not reach Instagram: {e}"))?
            .error_for_status()
            .map_err(|e| format!("Instagram refused the request: {e}"))?
            .json::<Value>()
            .await
            .map_err(|e| format!("Could not parse Instagram data: {e}"))
    };

    let profile = get_json(format!(
        "https://www.instagram.com/api/v1/users/web_profile_info/?username={username}"
    ))
    .await?;
    let user_id = profile
        .pointer("/data/user/id")
        .and_then(|v| v.as_str())
        .ok_or_else(|| format!("Profile @{username} was not found."))?
        .to_string();

    let tray = get_json(format!(
        "https://www.instagram.com/api/v1/highlights/{user_id}/highlights_tray/"
    ))
    .await?;

    Ok(tray
        .get("tray")
        .and_then(|v| v.as_array())
        .map(|items| {
            items
                .iter()
                .filter_map(|h| {
                    let id = h.get("id").and_then(|v| v.as_str())?.trim_start_matches("highlight:").to_string();
                    Some(InstagramHighlight {
                        url: format!("https://www.instagram.com/stories/highlights/{id}/"),
                        title: h.get("title").and_then(|v| v.as_str()).unwrap_or("Highlight").to_string(),
                        cover_url: h
                            .pointer("/cover_media/cropped_image_version/url")
                            .or_else(|| h.pointer("/cover_media/full_image_version/url"))
                            .and_then(|v| v.as_str())
                            .map(str::to_string),
                        id,
                    })
                })
                .collect()
        })
        .unwrap_or_default())
}

/// New directory only the current user can open (0700 on Unix; Windows temp is already per-user).
fn create_private_dir(path: &Path) -> std::io::Result<()> {
    #[cfg_attr(not(unix), allow(unused_mut))]
    let mut builder = std::fs::DirBuilder::new();
    #[cfg(unix)]
    {
        use std::os::unix::fs::DirBuilderExt;
        builder.mode(0o700);
    }
    builder.create(path)
}

/// The account's live stories plus its highlights tray.
pub async fn inspect_instagram_stories(
    username: &str,
    browser_cookies: Option<&str>,
) -> Result<InstagramStories, String> {
    let source = resolve_cookie_source(browser_cookies)?;
    let username = username.trim().trim_start_matches('@');
    if username.is_empty() || !username.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '_') {
        return Err("Load a post, reel or profile first so the account is known.".to_string());
    }

    let story_url = format!("https://www.instagram.com/stories/{username}/");
    let (stories_res, cookie_header) = match &source {
        CookieSource::InAppSession(_) => {
            let res = run_yt_dlp(&story_url, &source, None).await;
            let header = session::read_cookie_header_and_csrf()
                .map(|(h, _)| h)
                .unwrap_or_default();
            (res, header)
        }
        CookieSource::Browser(_) => {
            let stamp = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            // The jar holds the login session: keep it in an owner-only folder, read it once, then delete it.
            let jar_dir = std::env::temp_dir().join(format!("omnisave_ig_{}_{stamp}", std::process::id()));
            create_private_dir(&jar_dir).map_err(|e| format!("Could not prepare a private temp folder: {e}"))?;
            let cookie_path = jar_dir.join("cookies.txt");
            let res = run_yt_dlp(&story_url, &source, Some(&cookie_path)).await;
            let cookie_text = std::fs::read_to_string(&cookie_path).unwrap_or_default();
            let _ = std::fs::remove_dir_all(&jar_dir);
            (res, instagram_cookie_header(&cookie_text))
        }
    };

    let mut notes = Vec::new();
    let mut browser_cookie_blocked = false;
    let stories = match stories_res {
        Ok(json) => story_items(&json, &story_url),
        Err(e) => {
            if e.contains("Sign in to Instagram in the right sidebar") {
                browser_cookie_blocked = true;
                notes.push(e);
            } else {
                notes.push(format!("Stories: {e}"));
            }
            Vec::new()
        }
    };
    let highlights = if cookie_value(&cookie_header, "sessionid").is_some() {
        fetch_highlights_tray(username, &cookie_header).await.unwrap_or_else(|e| {
            notes.push(format!("Highlights: {e}"));
            Vec::new()
        })
    } else if !browser_cookie_blocked {
        match source {
            CookieSource::Browser(browser) => notes.push(format!(
                "No Instagram session was found in {browser}. Click Sign in to Instagram in the right sidebar instead."
            )),
            CookieSource::InAppSession(_) => notes.push(
                "Your in-app Instagram session expired. Please sign in to Instagram again.".to_string(),
            ),
        }
        Vec::new()
    } else {
        Vec::new()
    };

    Ok(InstagramStories {
        username: username.to_string(),
        stories,
        highlights,
        notice: (!notes.is_empty()).then(|| notes.join(" ")),
    })
}

/// Every story saved in one highlight.
pub async fn inspect_instagram_highlight(
    highlight_id: &str,
    browser_cookies: Option<&str>,
) -> Result<Vec<InstagramPostItem>, String> {
    let source = resolve_cookie_source(browser_cookies)?;
    if highlight_id.is_empty() || !highlight_id.chars().all(|c| c.is_ascii_digit()) {
        return Err("Invalid highlight id.".to_string());
    }
    let url = format!("https://www.instagram.com/stories/highlights/{highlight_id}/");
    let json = run_yt_dlp(&url, &source, None).await?;
    Ok(story_items(&json, &url))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_instagram_cookie_header_from_netscape_jar() {
        let jar = "# Netscape HTTP Cookie File\n\
.instagram.com\tTRUE\t/\tTRUE\t0\tcsrftoken\tabc\n\
#HttpOnly_.instagram.com\tTRUE\t/\tTRUE\t0\tsessionid\tsess%3A1\n\
.youtube.com\tTRUE\t/\tTRUE\t0\tSID\tnope\n";
        let header = instagram_cookie_header(jar);
        assert_eq!(header, "csrftoken=abc; sessionid=sess%3A1");
        assert_eq!(cookie_value(&header, "sessionid"), Some("sess%3A1"));
        assert_eq!(cookie_value(&header, "csrf"), None);
    }

    #[test]
    fn parses_story_playlist_entries() {
        let json = serde_json::json!({
            "entries": [
                {"id": "1", "webpage_url": "https://www.instagram.com/stories/a/1/", "vcodec": "avc1", "url": "https://cdn/v.mp4", "thumbnail": "https://cdn/t.jpg"},
                {"id": "2", "thumbnails": [{"url": "https://cdn/small.jpg", "width": 10, "height": 10}, {"url": "https://cdn/big.jpg", "width": 100, "height": 100}]}
            ]
        });
        let items = story_items(&json, "https://www.instagram.com/stories/a/");
        assert_eq!(items.len(), 2);
        assert!(items[0].is_video);
        assert_eq!(items[0].media_url.as_deref(), Some("https://cdn/v.mp4"));
        assert!(!items[1].is_video);
        assert_eq!(items[1].media_url.as_deref(), Some("https://cdn/big.jpg"));
        assert_eq!(items[1].url, "https://www.instagram.com/stories/a/");
    }
}
