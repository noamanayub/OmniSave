use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct InstagramSessionStatus {
    pub logged_in: bool,
    pub user_id: Option<String>,
}

#[derive(Debug, Clone)]
pub struct CookieRecord {
    pub domain: String,
    pub path: String,
    pub name: String,
    pub value: String,
    pub secure: bool,
    pub expires: Option<i64>,
}

/// Returns the local user-data path where OmniSave stores the in-app Instagram session cookies.
/// Stored inside `%LOCALAPPDATA%\OmniSave\sessions` (outside any Git repository).
pub fn instagram_cookie_file_path() -> PathBuf {
    let base = dirs::data_local_dir().unwrap_or_else(std::env::temp_dir);
    base.join("OmniSave")
        .join("sessions")
        .join("instagram_cookies.txt")
}

pub(crate) fn ensure_private_parent(path: &Path) -> Result<(), String> {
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

/// Formats cookies as a standard Netscape HTTP Cookie File compatible with `yt-dlp --cookies`.
pub fn format_netscape_cookies(cookies: &[CookieRecord]) -> String {
    let mut lines = vec![
        "# Netscape HTTP Cookie File".to_string(),
        "# Generated locally by OmniSave for authenticated Instagram requests.".to_string(),
    ];

    for c in cookies {
        let domain = c.domain.trim();
        let name = c.name.trim();
        if domain.is_empty() || name.is_empty() || !domain.to_ascii_lowercase().contains("instagram.com") {
            continue;
        }
        let normalized_domain = if domain.starts_with('.') {
            domain.to_string()
        } else {
            format!(".{domain}")
        };
        let include_subdomains = "TRUE";
        let path = if c.path.trim().is_empty() {
            "/"
        } else {
            c.path.trim()
        };
        let secure_flag = if c.secure { "TRUE" } else { "FALSE" };
        // Default far-future timestamp if session cookie has no explicit expiry
        let expiry = c.expires.unwrap_or(2_147_483_647).max(0);
        let clean_value = c.value.replace(['\r', '\n', '\t'], "");
        lines.push(format!(
            "{normalized_domain}\t{include_subdomains}\t{path}\t{secure_flag}\t{expiry}\t{name}\t{clean_value}"
        ));
    }

    lines.join("\n") + "\n"
}

/// Parses an HTTP `Cookie` header and optional `csrftoken` + `ds_user_id` from a Netscape jar string.
pub fn parse_netscape_jar(content: &str) -> (String, Option<String>, Option<String>, bool) {
    let mut pairs = Vec::new();
    let mut csrf = None;
    let mut user_id = None;
    let mut has_session_id = false;

    for raw_line in content.lines() {
        let line = raw_line.strip_prefix("#HttpOnly_").unwrap_or(raw_line).trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let fields: Vec<&str> = line.split('\t').collect();
        if fields.len() < 7 {
            continue;
        }
        let domain = fields[0].to_ascii_lowercase();
        if !domain.ends_with("instagram.com") {
            continue;
        }
        let name = fields[5].trim();
        let value = fields[6].trim();
        if name.is_empty() || value.is_empty() {
            continue;
        }
        if name == "sessionid" {
            has_session_id = true;
        } else if name == "csrftoken" {
            csrf = Some(value.to_string());
        } else if name == "ds_user_id" {
            user_id = Some(value.to_string());
        }
        pairs.push(format!("{name}={value}"));
    }

    (pairs.join("; "), csrf, user_id, has_session_id)
}

pub fn save_netscape_cookies(cookies: &[CookieRecord]) -> Result<InstagramSessionStatus, String> {
    let content = format_netscape_cookies(cookies);
    let (_, _, user_id, logged_in) = parse_netscape_jar(&content);
    if !logged_in {
        return Ok(InstagramSessionStatus {
            logged_in: false,
            user_id: None,
        });
    }

    let path = instagram_cookie_file_path();
    ensure_private_parent(&path)?;
    std::fs::write(&path, content)
        .map_err(|e| format!("Failed to save Instagram session cookies: {e}"))?;

    Ok(InstagramSessionStatus {
        logged_in: true,
        user_id,
    })
}

pub fn get_session_status() -> InstagramSessionStatus {
    let path = instagram_cookie_file_path();
    let Ok(content) = std::fs::read_to_string(&path) else {
        return InstagramSessionStatus {
            logged_in: false,
            user_id: None,
        };
    };
    let (_, _, user_id, logged_in) = parse_netscape_jar(&content);
    InstagramSessionStatus { logged_in, user_id }
}

pub fn has_saved_session() -> bool {
    get_session_status().logged_in
}

/// Returns `(cookie_header, csrftoken)` if a valid in-app Instagram session exists.
pub fn read_cookie_header_and_csrf() -> Option<(String, Option<String>)> {
    let path = instagram_cookie_file_path();
    let content = std::fs::read_to_string(&path).ok()?;
    let (header, csrf, _, logged_in) = parse_netscape_jar(&content);
    if logged_in && !header.is_empty() {
        Some((header, csrf))
    } else {
        None
    }
}

pub fn clear_session() -> Result<(), String> {
    let path = instagram_cookie_file_path();
    if path.exists() {
        std::fs::remove_file(&path)
            .map_err(|e| format!("Failed to clear Instagram session: {e}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_and_parses_instagram_netscape_cookies() {
        let input = vec![
            CookieRecord {
                domain: "instagram.com".to_string(),
                path: "/".to_string(),
                name: "sessionid".to_string(),
                value: "12345%3Aabc".to_string(),
                secure: true,
                expires: Some(1_900_000_000),
            },
            CookieRecord {
                domain: ".instagram.com".to_string(),
                path: "/".to_string(),
                name: "csrftoken".to_string(),
                value: "csrf_xyz".to_string(),
                secure: true,
                expires: None,
            },
            CookieRecord {
                domain: ".instagram.com".to_string(),
                path: "/".to_string(),
                name: "ds_user_id".to_string(),
                value: "987654321".to_string(),
                secure: true,
                expires: None,
            },
            CookieRecord {
                domain: ".example.com".to_string(),
                path: "/".to_string(),
                name: "other".to_string(),
                value: "ignoreme".to_string(),
                secure: false,
                expires: None,
            },
        ];

        let jar = format_netscape_cookies(&input);
        assert!(jar.starts_with("# Netscape HTTP Cookie File\n"));
        assert!(!jar.contains("example.com"));

        let (header, csrf, uid, logged_in) = parse_netscape_jar(&jar);
        assert!(logged_in);
        assert_eq!(csrf.as_deref(), Some("csrf_xyz"));
        assert_eq!(uid.as_deref(), Some("987654321"));
        assert!(header.contains("sessionid=12345%3Aabc"));
        assert!(header.contains("csrftoken=csrf_xyz"));
    }

    #[test]
    fn rejects_jar_without_sessionid() {
        let jar = "# Netscape HTTP Cookie File\n.instagram.com\tTRUE\t/\tTRUE\t0\tcsrftoken\tabc\n";
        let (_, csrf, uid, logged_in) = parse_netscape_jar(jar);
        assert!(!logged_in);
        assert_eq!(csrf.as_deref(), Some("abc"));
        assert_eq!(uid, None);
    }
}
