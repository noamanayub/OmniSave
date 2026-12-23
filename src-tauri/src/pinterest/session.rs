use std::path::PathBuf;

use serde::{Deserialize, Serialize};

use crate::instagram::session::ensure_private_parent;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PinterestSessionStatus {
    pub logged_in: bool,
}

/// Stored next to the other platform sessions in `%LOCALAPPDATA%\OmniSave\sessions`.
/// Holds a plain `Cookie` header: media files are public, so yt-dlp never needs a cookie jar here.
fn cookie_file_path() -> PathBuf {
    let base = dirs::data_local_dir().unwrap_or_else(std::env::temp_dir);
    base.join("OmniSave")
        .join("sessions")
        .join("pinterest_cookies.txt")
}

/// Builds the `Cookie` header, or None while signed out (Pinterest sets `_auth=1` only after sign-in).
fn build_cookie_header(cookies: &[(String, String)]) -> Option<String> {
    if !cookies.iter().any(|(name, value)| name == "_auth" && value == "1") {
        return None;
    }
    let pairs: Vec<String> = cookies
        .iter()
        .filter(|(_, value)| !value.chars().any(char::is_control))
        .map(|(name, value)| format!("{name}={value}"))
        .collect();
    Some(pairs.join("; "))
}

pub fn save_session(cookies: &[(String, String)]) -> Result<PinterestSessionStatus, String> {
    let Some(header) = build_cookie_header(cookies) else {
        return Ok(PinterestSessionStatus { logged_in: false });
    };
    let path = cookie_file_path();
    ensure_private_parent(&path)?;
    std::fs::write(&path, header)
        .map_err(|e| format!("Failed to save Pinterest session cookies: {e}"))?;
    Ok(PinterestSessionStatus { logged_in: true })
}

pub fn read_cookie_header() -> Option<String> {
    std::fs::read_to_string(cookie_file_path())
        .ok()
        .filter(|header| !header.trim().is_empty())
}

pub fn get_session_status() -> PinterestSessionStatus {
    PinterestSessionStatus {
        logged_in: read_cookie_header().is_some(),
    }
}

pub fn clear_session() -> Result<(), String> {
    let path = cookie_file_path();
    if path.exists() {
        std::fs::remove_file(&path)
            .map_err(|e| format!("Failed to clear Pinterest session: {e}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_header_only_after_sign_in() {
        let pair = |n: &str, v: &str| (n.to_string(), v.to_string());
        assert_eq!(build_cookie_header(&[pair("_auth", "0"), pair("csrftoken", "x")]), None);
        assert_eq!(
            build_cookie_header(&[pair("_auth", "1"), pair("_pinterest_sess", "abc="), pair("bad", "a\r\nb")]),
            Some("_auth=1; _pinterest_sess=abc=".to_string())
        );
    }
}
