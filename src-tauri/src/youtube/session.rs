use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::instagram::session::CookieRecord;

const BROWSER_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub struct YouTubeAccountProfile {
    pub account_name: Option<String>,
    pub handle: Option<String>,
    pub email: Option<String>,
    pub avatar_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct YouTubeSessionStatus {
    pub logged_in: bool,
    pub account_name: Option<String>,
    pub handle: Option<String>,
    pub email: Option<String>,
    pub avatar_url: Option<String>,
}

impl YouTubeSessionStatus {
    pub fn signed_out() -> Self {
        Self {
            logged_in: false,
            account_name: None,
            handle: None,
            email: None,
            avatar_url: None,
        }
    }
}

/// Disposable copy of the master YouTube cookie file so yt-dlp never overwrites or strips auth cookies.
pub struct TempCookieFile {
    path: PathBuf,
}

impl TempCookieFile {
    pub fn path(&self) -> &Path {
        &self.path
    }
}

impl Drop for TempCookieFile {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.path);
    }
}

/// Returns the local user-data path where OmniSave stores the in-app YouTube session cookies.
/// Stored inside `%LOCALAPPDATA%\OmniSave\sessions` (outside any Git repository).
pub fn youtube_cookie_file_path() -> PathBuf {
    let base = dirs::data_local_dir().unwrap_or_else(std::env::temp_dir);
    base.join("OmniSave")
        .join("sessions")
        .join("youtube_cookies.txt")
}

/// Returns the local user-data path where OmniSave caches the signed-in YouTube profile summary.
pub fn youtube_account_file_path() -> PathBuf {
    let base = dirs::data_local_dir().unwrap_or_else(std::env::temp_dir);
    base.join("OmniSave")
        .join("sessions")
        .join("youtube_account.json")
}

fn ensure_private_parent(path: &Path) -> Result<(), String> {
    let Some(parent) = path.parent() else {
        return Ok(());
    };
    if parent.exists() {
        return Ok(());
    }
    #[cfg_attr(not(unix), allow(unused_mut))]
    let mut builder = std::fs::DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::DirBuilderExt;
        builder.mode(0o700);
    }
    builder
        .create(parent)
        .map_err(|e| format!("Failed to create session directory: {e}"))
}

fn load_cached_profile() -> YouTubeAccountProfile {
    let path = youtube_account_file_path();
    let Ok(content) = std::fs::read_to_string(&path) else {
        return YouTubeAccountProfile::default();
    };
    serde_json::from_str::<YouTubeAccountProfile>(&content).unwrap_or_default()
}

fn save_cached_profile(profile: &YouTubeAccountProfile) -> Result<(), String> {
    let path = youtube_account_file_path();
    ensure_private_parent(&path)?;
    let content = serde_json::to_string_pretty(profile)
        .map_err(|e| format!("Failed to serialize YouTube account profile: {e}"))?;
    std::fs::write(&path, content)
        .map_err(|e| format!("Failed to cache YouTube account profile: {e}"))
}

fn is_youtube_or_google_domain(domain: &str) -> bool {
    let lower = domain.trim().to_ascii_lowercase();
    lower.ends_with("youtube.com") || lower.ends_with("google.com")
}

fn is_auth_cookie_name(name: &str) -> bool {
    matches!(
        name,
        "SID" | "SAPISID" | "__Secure-3PSID" | "__Secure-1PSID" | "LOGIN_INFO"
    )
}

/// Formats cookies as a standard Netscape HTTP Cookie File compatible with `yt-dlp --cookies`.
pub fn format_youtube_netscape_cookies(cookies: &[CookieRecord]) -> String {
    let mut lines = vec![
        "# Netscape HTTP Cookie File".to_string(),
        "# Generated locally by OmniSave for authenticated YouTube requests.".to_string(),
    ];

    for c in cookies {
        let domain = c.domain.trim();
        let name = c.name.trim();
        if domain.is_empty() || name.is_empty() || !is_youtube_or_google_domain(domain) {
            continue;
        }
        let normalized_domain = if domain.starts_with('.') {
            domain.to_string()
        } else {
            format!(".{domain}")
        };
        let path = if c.path.trim().is_empty() {
            "/"
        } else {
            c.path.trim()
        };
        let secure_flag = if c.secure { "TRUE" } else { "FALSE" };
        let expiry = c.expires.unwrap_or(2_147_483_647).max(0);
        let clean_value = c.value.replace(['\r', '\n', '\t'], "");
        lines.push(format!(
            "{normalized_domain}\tTRUE\t{path}\t{secure_flag}\t{expiry}\t{name}\t{clean_value}"
        ));
    }

    lines.join("\n") + "\n"
}

pub fn has_auth_cookie_in_jar(content: &str) -> bool {
    let mut has_sid = false;
    let mut has_sapisid_or_login = false;

    for raw_line in content.lines() {
        let line = raw_line.strip_prefix("#HttpOnly_").unwrap_or(raw_line).trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let fields: Vec<&str> = line.split('\t').collect();
        if fields.len() < 7 || !is_youtube_or_google_domain(fields[0]) {
            continue;
        }
        let name = fields[5].trim();
        let value = fields[6].trim();
        if value.is_empty() {
            continue;
        }
        if name == "SID" || name == "__Secure-3PSID" || name == "__Secure-1PSID" {
            has_sid = true;
        } else if is_auth_cookie_name(name) {
            has_sapisid_or_login = true;
        }
    }

    has_sid && has_sapisid_or_login
}

/// Reads a `Cookie` header containing `youtube.com` cookies when a valid saved session exists.
pub fn read_cookie_header() -> Option<String> {
    let content = std::fs::read_to_string(youtube_cookie_file_path()).ok()?;
    if !has_auth_cookie_in_jar(&content) {
        return None;
    }

    let mut pairs = Vec::new();
    for raw_line in content.lines() {
        let line = raw_line.strip_prefix("#HttpOnly_").unwrap_or(raw_line).trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let fields: Vec<&str> = line.split('\t').collect();
        if fields.len() < 7 || !fields[0].trim().to_ascii_lowercase().ends_with("youtube.com") {
            continue;
        }
        let name = fields[5].trim();
        let value = fields[6].trim();
        if !name.is_empty() && !value.is_empty() {
            pairs.push(format!("{name}={value}"));
        }
    }

    (!pairs.is_empty()).then(|| pairs.join("; "))
}

fn read_text_field(obj: &Value, key: &str) -> Option<String> {
    let node = obj.get(key)?;
    if let Some(s) = node.get("simpleText").and_then(|v| v.as_str()) {
        let trimmed = s.trim();
        if !trimmed.is_empty() {
            return Some(trimmed.to_string());
        }
    }
    if let Some(s) = node
        .pointer("/runs/0/text")
        .and_then(|v| v.as_str())
    {
        let trimmed = s.trim();
        if !trimmed.is_empty() {
            return Some(trimmed.to_string());
        }
    }
    None
}

fn best_thumbnail_url(node: &Value) -> Option<String> {
    let arr = node.get("thumbnails").and_then(|v| v.as_array())?;
    let best = arr
        .iter()
        .filter_map(|t| {
            let url = t.get("url").and_then(|v| v.as_str())?.trim();
            if url.is_empty() {
                return None;
            }
            let width = t.get("width").and_then(|v| v.as_u64()).unwrap_or(0);
            Some((width, url.to_string()))
        })
        .max_by_key(|(w, _)| *w)
        .map(|(_, u)| u);

    best.or_else(|| {
        arr.last()
            .and_then(|t| t.get("url"))
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
    })
}

fn collect_account_nodes<'a>(
    value: &'a Value,
    items: &mut Vec<&'a Value>,
    headers: &mut Vec<&'a Value>,
) {
    match value {
        Value::Object(map) => {
            if let Some(item) = map.get("accountItem") {
                items.push(item);
            }
            if let Some(header) = map.get("googleAccountHeaderRenderer") {
                headers.push(header);
            }
            for child in map.values() {
                collect_account_nodes(child, items, headers);
            }
        }
        Value::Array(arr) => {
            for child in arr {
                collect_account_nodes(child, items, headers);
            }
        }
        _ => {}
    }
}

/// Parses YouTube's `/getAccountSwitcherEndpoint` JSON (with optional `)]}'` XSSI prefix).
pub fn parse_account_switcher_json(raw: &str) -> Option<YouTubeAccountProfile> {
    let cleaned = raw
        .trim_start()
        .strip_prefix(")]}'")
        .unwrap_or(raw)
        .trim_start();
    let json: Value = serde_json::from_str(cleaned).ok()?;

    let mut account_items = Vec::new();
    let mut header_renderers = Vec::new();
    collect_account_nodes(&json, &mut account_items, &mut header_renderers);

    let selected = account_items
        .iter()
        .copied()
        .find(|item| item.get("isSelected").and_then(|v| v.as_bool()).unwrap_or(false))
        .or_else(|| account_items.first().copied());

    let mut profile = YouTubeAccountProfile::default();

    if let Some(item) = selected {
        profile.account_name = read_text_field(item, "accountName");
        profile.handle = read_text_field(item, "channelHandle");
        profile.avatar_url = item.get("accountPhoto").and_then(best_thumbnail_url);
    }

    if let Some(header) = header_renderers.first().copied() {
        if profile.account_name.is_none() {
            profile.account_name = read_text_field(header, "name");
        }
        profile.email = read_text_field(header, "email");
    }

    let has_any = profile.account_name.is_some()
        || profile.handle.is_some()
        || profile.email.is_some()
        || profile.avatar_url.is_some();
    has_any.then_some(profile)
}

fn extract_topbar_avatar_from_html(html: &str) -> Option<String> {
    let re = Regex::new(
        r#""topbarMenuButtonRenderer"\s*:\s*\{[^{}]*"avatar"\s*:\s*\{\s*"thumbnails"\s*:\s*\[\s*\{\s*"url"\s*:\s*"([^"]+)""#,
    )
    .ok()?;
    let raw = re.captures(html)?.get(1)?.as_str();
    let unescaped = raw.replace("\\u0026", "&").replace("\\/", "/");
    (!unescaped.trim().is_empty()).then_some(unescaped)
}

/// Fetches the signed-in YouTube account name, handle/email, and avatar URL, then caches them locally.
pub async fn fetch_and_cache_account_profile() -> Option<YouTubeAccountProfile> {
    let cookie_header = read_cookie_header()?;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .user_agent(BROWSER_UA)
        .build()
        .ok()?;

    let mut profile = YouTubeAccountProfile::default();

    if let Ok(resp) = client
        .get("https://www.youtube.com/getAccountSwitcherEndpoint")
        .header("Cookie", &cookie_header)
        .header("Referer", "https://www.youtube.com/")
        .header("Accept-Language", "en-US,en;q=0.9")
        .send()
        .await
    {
        if resp.status().is_success() {
            if let Ok(body) = resp.text().await {
                if let Some(parsed) = parse_account_switcher_json(&body) {
                    profile = parsed;
                }
            }
        }
    }

    if profile.avatar_url.is_none() || profile.account_name.is_none() {
        if let Ok(resp) = client
            .get("https://www.youtube.com/")
            .header("Cookie", &cookie_header)
            .header("Accept-Language", "en-US,en;q=0.9")
            .send()
            .await
        {
            if resp.status().is_success() {
                if let Ok(html) = resp.text().await {
                    if profile.avatar_url.is_none() {
                        profile.avatar_url = extract_topbar_avatar_from_html(&html);
                    }
                }
            }
        }
    }

    let has_any = profile.account_name.is_some()
        || profile.handle.is_some()
        || profile.email.is_some()
        || profile.avatar_url.is_some();

    if has_any {
        let _ = save_cached_profile(&profile);
        Some(profile)
    } else {
        None
    }
}

pub fn save_youtube_cookies(cookies: &[CookieRecord]) -> Result<YouTubeSessionStatus, String> {
    let content = format_youtube_netscape_cookies(cookies);
    if !has_auth_cookie_in_jar(&content) {
        return Ok(YouTubeSessionStatus::signed_out());
    }

    let path = youtube_cookie_file_path();
    ensure_private_parent(&path)?;
    std::fs::write(&path, content)
        .map_err(|e| format!("Failed to save YouTube session cookies: {e}"))?;

    let cached = load_cached_profile();
    Ok(YouTubeSessionStatus {
        logged_in: true,
        account_name: cached.account_name,
        handle: cached.handle,
        email: cached.email,
        avatar_url: cached.avatar_url,
    })
}

pub fn get_session_status() -> YouTubeSessionStatus {
    let path = youtube_cookie_file_path();
    let Ok(content) = std::fs::read_to_string(&path) else {
        return YouTubeSessionStatus::signed_out();
    };
    if !has_auth_cookie_in_jar(&content) {
        return YouTubeSessionStatus::signed_out();
    }
    let cached = load_cached_profile();
    YouTubeSessionStatus {
        logged_in: true,
        account_name: cached.account_name,
        handle: cached.handle,
        email: cached.email,
        avatar_url: cached.avatar_url,
    }
}

pub fn has_saved_session() -> bool {
    get_session_status().logged_in
}

/// Creates a disposable copy of the saved YouTube cookie file in `%TEMP%` that is removed on drop.
fn create_temp_cookie_snapshot_from(source: &Path) -> Option<TempCookieFile> {
    let content = std::fs::read_to_string(source).ok()?;
    if !has_auth_cookie_in_jar(&content) {
        return None;
    }
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let temp_path = std::env::temp_dir().join(format!(
        "omnisave_yt_cookies_{}_{stamp}.txt",
        std::process::id()
    ));
    std::fs::write(&temp_path, content).ok()?;
    Some(TempCookieFile { path: temp_path })
}

pub fn create_temp_cookie_snapshot() -> Option<TempCookieFile> {
    if !has_saved_session() {
        return None;
    }
    create_temp_cookie_snapshot_from(&youtube_cookie_file_path())
}

pub fn clear_session() -> Result<(), String> {
    let cookie_path = youtube_cookie_file_path();
    if cookie_path.exists() {
        std::fs::remove_file(&cookie_path)
            .map_err(|e| format!("Failed to clear YouTube session: {e}"))?;
    }
    let account_path = youtube_account_file_path();
    if account_path.exists() {
        std::fs::remove_file(&account_path)
            .map_err(|e| format!("Failed to clear cached YouTube account info: {e}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_and_detects_youtube_auth_cookies() {
        let cookies = vec![
            CookieRecord {
                domain: ".youtube.com".to_string(),
                path: "/".to_string(),
                name: "SID".to_string(),
                value: "sid_val".to_string(),
                secure: true,
                expires: Some(1_900_000_000),
            },
            CookieRecord {
                domain: ".youtube.com".to_string(),
                path: "/".to_string(),
                name: "SAPISID".to_string(),
                value: "sapisid_val".to_string(),
                secure: true,
                expires: None,
            },
        ];

        let jar = format_youtube_netscape_cookies(&cookies);
        assert!(has_auth_cookie_in_jar(&jar));
    }

    #[test]
    fn rejects_unauthenticated_youtube_jar() {
        let jar = "# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t0\tPREF\tf6=400\n";
        assert!(!has_auth_cookie_in_jar(jar));
    }

    #[test]
    fn parses_account_switcher_json_with_xssi_prefix() {
        let sample = r#")]}'
{
  "data": {
    "actions": [
      {
        "getMultiPageMenuAction": {
          "menu": {
            "multiPageMenuRenderer": {
              "header": {
                "googleAccountHeaderRenderer": {
                  "name": { "simpleText": "Header Name" },
                  "email": { "simpleText": "creator@example.com" }
                }
              },
              "sections": [
                {
                  "accountItemSectionRenderer": {
                    "contents": [
                      {
                        "accountItem": {
                          "accountName": { "simpleText": "Secondary Channel" },
                          "channelHandle": { "simpleText": "@secondary" },
                          "isSelected": false,
                          "accountPhoto": {
                            "thumbnails": [
                              { "url": "https://yt3.ggpht.com/sec-88.jpg", "width": 88 }
                            ]
                          }
                        }
                      },
                      {
                        "accountItem": {
                          "accountName": { "simpleText": "OmniSave Creator" },
                          "channelHandle": { "simpleText": "@omnisave" },
                          "isSelected": true,
                          "accountPhoto": {
                            "thumbnails": [
                              { "url": "https://yt3.ggpht.com/main-48.jpg", "width": 48 },
                              { "url": "https://yt3.ggpht.com/main-176.jpg", "width": 176 }
                            ]
                          }
                        }
                      }
                    ]
                  }
                }
              ]
            }
          }
        }
      }
    ]
  }
}"#;

        let parsed = parse_account_switcher_json(sample).expect("should parse account profile");
        assert_eq!(parsed.account_name.as_deref(), Some("OmniSave Creator"));
        assert_eq!(parsed.handle.as_deref(), Some("@omnisave"));
        assert_eq!(parsed.email.as_deref(), Some("creator@example.com"));
        assert_eq!(
            parsed.avatar_url.as_deref(),
            Some("https://yt3.ggpht.com/main-176.jpg")
        );
    }

    #[test]
    fn temp_cookie_snapshot_copies_and_cleans_up_on_drop() {
        let master_path = std::env::temp_dir().join(format!(
            "omnisave_master_yt_test_{}.txt",
            std::process::id()
        ));
        let jar = "# Netscape HTTP Cookie File\n\
.youtube.com\tTRUE\t/\tTRUE\t1900000000\tSID\tsid_val\n\
.youtube.com\tTRUE\t/\tTRUE\t1900000000\tSAPISID\tsapisid_val\n";
        std::fs::write(&master_path, jar).expect("write master jar");

        let snapshot_path = {
            let snap =
                create_temp_cookie_snapshot_from(&master_path).expect("should create snapshot");
            let p = snap.path().to_path_buf();
            assert!(p.is_file());
            assert_ne!(p, master_path);
            // Simulate yt-dlp overwriting the snapshot file
            std::fs::write(&p, "modified by yt-dlp").expect("modify snapshot");
            assert_eq!(std::fs::read_to_string(&master_path).unwrap(), jar);
            p
        };

        assert!(!snapshot_path.exists());
        let _ = std::fs::remove_file(&master_path);
    }
}
