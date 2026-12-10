use std::path::PathBuf;
use std::time::Duration;

use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::process::Command;

use super::session;
use crate::shared::binaries::{configure_background_command, resolve_binary};
use crate::shared::image_assets::sanitize_filename;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum InstagramKind {
    Reel,
    Post,
    Story,
    Profile,
    Unknown,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstagramPostItem {
    pub id: String,
    pub url: String,
    pub is_video: bool,
    pub thumbnail_url: Option<String>,
    pub media_url: Option<String>,
    pub caption: String,
    pub like_count: Option<u64>,
    pub timestamp: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstagramDetail {
    pub label: String,
    pub value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct InstagramBioLink {
    pub title: String,
    pub url: String,
}

/// Public account facts from Instagram's web_profile_info `user` object.
fn account_details_from_user(user: &Value) -> Vec<InstagramDetail> {
    let flag = |key: &str| user.get(key).and_then(|v| v.as_bool()).unwrap_or(false);
    let text = |key: &str| {
        user.get(key)
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
    };
    let mut out = Vec::new();
    let mut add = |label: &str, value: String| out.push(InstagramDetail { label: label.to_string(), value });

    add(
        "Account type",
        if flag("is_business_account") {
            "Business".to_string()
        } else if flag("is_professional_account") {
            "Creator".to_string()
        } else {
            "Personal".to_string()
        },
    );
    add("Verified", if flag("is_verified") { "Yes" } else { "No" }.to_string());
    add("Privacy", if flag("is_private") { "Private" } else { "Public" }.to_string());
    if let Some(cat) = text("business_category_name").filter(|c| Some(c) != text("category_name").as_ref()) {
        add("Business category", cat);
    }
    if let Some(pronouns) = user.get("pronouns").and_then(|v| v.as_array()).filter(|a| !a.is_empty()) {
        add(
            "Pronouns",
            pronouns.iter().filter_map(|p| p.as_str()).collect::<Vec<_>>().join("/"),
        );
    }
    if let Some(n) = user.get("highlight_reel_count").and_then(|v| v.as_u64()) {
        add("Highlights", n.to_string());
    }
    if let Some(n) = user.pointer("/edge_felix_video_timeline/count").and_then(|v| v.as_u64()).filter(|n| *n > 0) {
        add("IGTV videos", n.to_string());
    }
    // business_address_json is a JSON string, e.g. {"street_address":"..","city_name":"..","zip_code":".."}
    if let Some(addr) = text("business_address_json").and_then(|raw| serde_json::from_str::<Value>(&raw).ok()) {
        let parts: Vec<&str> = ["street_address", "city_name", "zip_code"]
            .iter()
            .filter_map(|k| addr.get(k).and_then(|v| v.as_str()).map(str::trim).filter(|s| !s.is_empty()))
            .collect();
        if !parts.is_empty() {
            add("Address", parts.join(", "));
        }
    }
    if let Some(method) = text("business_contact_method").filter(|m| m != "UNKNOWN") {
        add("Contact method", method.to_lowercase());
    }
    if flag("is_joined_recently") {
        add("Joined", "Recently".to_string());
    }
    if let Some(id) = text("id") {
        add("User ID", id);
    }
    out
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstagramInfo {
    pub kind: InstagramKind,
    pub url: String,
    pub username: String,
    pub full_name: String,
    pub bio: String,
    pub bio_links: Vec<String>,
    pub bio_link_items: Vec<InstagramBioLink>,
    pub public_emails: Vec<String>,
    pub public_phones: Vec<String>,
    pub category: Option<String>,
    /// Extra public account facts (type, verified, pronouns, address...) shown in the Profile tab.
    pub account_details: Vec<InstagramDetail>,
    pub dp_url: Option<String>,
    pub followers: Option<u64>,
    pub following: Option<u64>,
    pub post_count: Option<u64>,
    pub is_private: bool,
    pub caption: String,
    pub preview_video_url: Option<String>,
    pub thumbnail_url: Option<String>,
    pub posts: Vec<InstagramPostItem>,
    pub notice: Option<String>,
}

pub fn normalize_instagram_input(raw: &str) -> Result<(String, InstagramKind), String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Please enter an Instagram link or @username.".to_string());
    }

    if let Some(handle) = trimmed.strip_prefix('@') {
        let clean = handle.trim().trim_matches('/');
        if clean.is_empty() || clean.contains(' ') {
            return Err("Please enter a valid Instagram username.".to_string());
        }
        return Ok((
            format!("https://www.instagram.com/{clean}/"),
            InstagramKind::Profile,
        ));
    }

    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        if !trimmed.contains(' ') && !trimmed.contains('/') {
            return Ok((
                format!("https://www.instagram.com/{trimmed}/"),
                InstagramKind::Profile,
            ));
        }
        return Err("Link must start with http:// or https://, or enter @username.".to_string());
    }

    let lower = trimmed.to_ascii_lowercase();
    if !lower.contains("instagram.com") && !lower.contains("instagr.am") {
        return Err("Please provide a valid Instagram reel, post, story, or profile link.".to_string());
    }

    let kind = classify_instagram_url(trimmed);
    Ok((trimmed.to_string(), kind))
}

pub fn classify_instagram_url(url: &str) -> InstagramKind {
    let lower = url.trim().to_ascii_lowercase();
    if lower.contains("/reel/") || lower.contains("/reels/") || lower.contains("/tv/") {
        InstagramKind::Reel
    } else if lower.contains("/p/") {
        InstagramKind::Post
    } else if lower.contains("/stories/") {
        InstagramKind::Story
    } else if lower.contains("instagram.com/") {
        InstagramKind::Profile
    } else {
        InstagramKind::Unknown
    }
}

pub fn extract_username_from_url(url: &str) -> Option<String> {
    let without_query = url.split('?').next().unwrap_or(url);
    let after_host = without_query
        .split("instagram.com/")
        .nth(1)
        .unwrap_or("")
        .trim_matches('/');
    let parts: Vec<&str> = after_host.split('/').filter(|s| !s.is_empty()).collect();
    if parts.is_empty() {
        return None;
    }
    if parts[0].eq_ignore_ascii_case("stories") {
        return parts.get(1).map(|s| s.to_string());
    }
    let reserved = ["p", "reel", "reels", "tv", "explore", "accounts", "direct"];
    if reserved.iter().any(|r| parts[0].eq_ignore_ascii_case(r)) {
        return None;
    }
    Some(parts[0].to_string())
}

fn decode_html_entities(input: &str) -> String {
    let basic = input
        .replace("&amp;", "&")
        .replace("&#064;", "@")
        .replace("&#x27;", "'")
        .replace("&#39;", "'")
        .replace("&quot;", "\"")
        .replace("&lt;", "<")
        .replace("&gt;", ">");

    // Decode hex numeric entities (&#x1f30d;) and decimal entities (&#128640;)
    let re_hex = Regex::new(r"&#x([0-9a-fA-F]+);").unwrap();
    let after_hex = re_hex.replace_all(&basic, |caps: &regex::Captures| {
        u32::from_str_radix(&caps[1], 16)
            .ok()
            .and_then(char::from_u32)
            .map(|c| c.to_string())
            .unwrap_or_else(|| caps[0].to_string())
    });

    let re_dec = Regex::new(r"&#([0-9]+);").unwrap();
    re_dec
        .replace_all(&after_hex, |caps: &regex::Captures| {
            caps[1]
                .parse::<u32>()
                .ok()
                .and_then(char::from_u32)
                .map(|c| c.to_string())
                .unwrap_or_else(|| caps[0].to_string())
        })
        .into_owned()
}

fn push_unique(list: &mut Vec<String>, val: &str) {
    let trimmed = val.trim().trim_end_matches(&['.', ',', ';', ')', ']', '"', '\''][..]);
    if !trimmed.is_empty() && !list.iter().any(|existing| existing.eq_ignore_ascii_case(trimmed)) {
        list.push(trimmed.to_string());
    }
}

fn push_unique_bio_link(
    items: &mut Vec<InstagramBioLink>,
    urls: &mut Vec<String>,
    title: &str,
    raw_url: &str,
) {
    let trimmed_url = raw_url
        .trim()
        .trim_end_matches(&['.', ',', ';', ')', ']', '"', '\''][..]);
    if trimmed_url.is_empty() {
        return;
    }
    let normalized_url = if trimmed_url.starts_with("http://") || trimmed_url.starts_with("https://") {
        trimmed_url.to_string()
    } else {
        format!("https://{trimmed_url}")
    };
    push_unique(urls, &normalized_url);

    let clean_title = title.trim();
    if let Some(existing) = items
        .iter_mut()
        .find(|i| i.url.eq_ignore_ascii_case(&normalized_url))
    {
        if existing.title.is_empty() && !clean_title.is_empty() {
            existing.title = clean_title.to_string();
        }
        return;
    }
    items.push(InstagramBioLink {
        title: clean_title.to_string(),
        url: normalized_url,
    });
}

fn decode_lynx_redirect(lynx_url: &str) -> Option<String> {
    let parsed = tauri::Url::parse(lynx_url).ok()?;
    parsed
        .query_pairs()
        .find(|(k, _)| k == "u")
        .map(|(_, v)| v.into_owned())
        .filter(|s| !s.trim().is_empty())
}

fn extract_bio_links_from_user_value(
    user: &Value,
    bio_link_items: &mut Vec<InstagramBioLink>,
    bio_links: &mut Vec<String>,
) {
    if let Some(links_arr) = user.get("bio_links").and_then(|v| v.as_array()) {
        for item in links_arr {
            let title = item.get("title").and_then(|v| v.as_str()).unwrap_or("");
            let direct = item
                .get("url")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(str::to_string)
                .or_else(|| {
                    item.get("lynx_url")
                        .and_then(|v| v.as_str())
                        .and_then(decode_lynx_redirect)
                });
            if let Some(u) = direct {
                push_unique_bio_link(bio_link_items, bio_links, title, &u);
            }
        }
    }
    if let Some(ext_url) = user
        .get("external_url")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        push_unique_bio_link(bio_link_items, bio_links, "", ext_url);
    }
}

fn extract_business_contacts_from_user_value(
    user: &Value,
    public_emails: &mut Vec<String>,
    public_phones: &mut Vec<String>,
) {
    for key in ["business_email", "public_email"] {
        if let Some(email) = user.get(key).and_then(|v| v.as_str()) {
            push_unique(public_emails, email);
        }
    }

    let country_code = user
        .get("public_phone_country_code")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .unwrap_or("");

    for key in [
        "business_phone_number",
        "public_phone_number",
        "contact_phone_number",
        "whatsapp_number",
    ] {
        if let Some(raw_phone) = user
            .get(key)
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            if key == "public_phone_number" && !country_code.is_empty() && !raw_phone.starts_with('+') {
                let cc = country_code.trim_start_matches('+');
                push_unique(public_phones, &format!("+{cc} {raw_phone}"));
            } else {
                push_unique(public_phones, raw_phone);
            }
        }
    }
}

pub fn extract_public_contacts(
    text: &str,
    links: &mut Vec<String>,
    emails: &mut Vec<String>,
    phones: &mut Vec<String>,
) {
    if let Ok(re_url) = Regex::new(r"(?i)\b(?:https?://|www\.)[^\s<>()]+") {
        for m in re_url.find_iter(text) {
            let raw = m.as_str();
            if raw.to_ascii_lowercase().starts_with("www.") {
                push_unique(links, &format!("https://{raw}"));
            } else {
                push_unique(links, raw);
            }
        }
    }

    if let Ok(re_email) = Regex::new(r"(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b") {
        for m in re_email.find_iter(text) {
            push_unique(emails, m.as_str());
        }
    }

    if let Ok(re_phone) = Regex::new(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,3}\d{3,4}") {
        for m in re_phone.find_iter(text) {
            let candidate = m.as_str().trim();
            let digit_count = candidate.chars().filter(|c| c.is_ascii_digit()).count();
            if (8..=15).contains(&digit_count) {
                push_unique(phones, candidate);
            }
        }
    }
}

pub fn extract_real_bio_from_meta_description(meta_desc: &str) -> String {
    let decoded = decode_html_entities(meta_desc);
    if let Some(after) = decoded.split("on Instagram:").nth(1) {
        let trimmed = after.trim();
        let unquoted = trimmed
            .strip_prefix('"')
            .unwrap_or(trimmed)
            .strip_suffix('"')
            .unwrap_or(trimmed);
        return unquoted.trim().to_string();
    }
    String::new()
}

fn parse_compact_count(raw: &str) -> Option<u64> {
    let clean = raw.trim().replace(',', "").to_ascii_uppercase();
    if let Some(num) = clean.strip_suffix('M') {
        num.parse::<f64>().ok().map(|v| (v * 1_000_000.0) as u64)
    } else if let Some(num) = clean.strip_suffix('K') {
        num.parse::<f64>().ok().map(|v| (v * 1_000.0) as u64)
    } else {
        clean.parse::<u64>().ok()
    }
}

async fn fetch_public_profile_og(username: &str) -> Result<InstagramInfo, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .user_agent("facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)")
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {e}"))?;

    let profile_url = format!("https://www.instagram.com/{username}/");
    let resp = client
        .get(&profile_url)
        .send()
        .await
        .map_err(|e| format!("Could not reach Instagram profile page: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Instagram profile @{username} returned HTTP {}", resp.status()));
    }

    let html = resp
        .text()
        .await
        .map_err(|e| format!("Failed reading Instagram profile page: {e}"))?;

    let re_img = Regex::new(
        r#"property="og:image"[^>]*content="([^"]+)"|content="([^"]+)"[^>]*property="og:image""#,
    )
    .ok();
    let dp_url = re_img
        .and_then(|re| re.captures(&html))
        .and_then(|caps| caps.get(1).or_else(|| caps.get(2)))
        .map(|m| decode_html_entities(m.as_str()));

    let re_desc = Regex::new(
        r#"property="og:description"[^>]*content="([^"]+)"|content="([^"]+)"[^>]*property="og:description""#,
    )
    .ok();
    let og_desc = re_desc
        .and_then(|re| re.captures(&html))
        .and_then(|caps| caps.get(1).or_else(|| caps.get(2)))
        .map(|m| decode_html_entities(m.as_str()))
        .unwrap_or_default();

    let re_stats = Regex::new(
        r#"([0-9.,]+[KMBkmb]?)\s+Followers,\s+([0-9.,]+[KMBkmb]?)\s+Following,\s+([0-9.,]+[KMBkmb]?)\s+Posts"#,
    )
    .ok();
    let (followers, following, post_count) = re_stats
        .and_then(|re| re.captures(&og_desc))
        .map(|c| {
            (
                parse_compact_count(&c[1]),
                parse_compact_count(&c[2]),
                parse_compact_count(&c[3]),
            )
        })
        .unwrap_or((None, None, None));

    let re_title = Regex::new(
        r#"property="og:title"[^>]*content="([^"]+)"|content="([^"]+)"[^>]*property="og:title""#,
    )
    .ok();
    let full_name = re_title
        .and_then(|re| re.captures(&html))
        .and_then(|caps| caps.get(1).or_else(|| caps.get(2)))
        .map(|m| {
            let raw = decode_html_entities(m.as_str());
            raw.split("(@")
                .next()
                .unwrap_or(&raw)
                .trim()
                .to_string()
        })
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| username.to_string());

    let re_meta_desc = Regex::new(
        r#"(?s)name="description"[^>]*content="([^"]+)"|content="([^"]+)"[^>]*name="description""#,
    )
    .ok();
    let meta_desc_raw = re_meta_desc
        .and_then(|re| re.captures(&html))
        .and_then(|caps| caps.get(1).or_else(|| caps.get(2)))
        .map(|m| m.as_str())
        .unwrap_or("");

    let bio = extract_real_bio_from_meta_description(meta_desc_raw);
    let mut bio_links = Vec::new();
    let mut bio_link_items = Vec::new();
    let mut public_emails = Vec::new();
    let mut public_phones = Vec::new();
    extract_public_contacts(&bio, &mut bio_links, &mut public_emails, &mut public_phones);
    for link in &bio_links {
        bio_link_items.push(InstagramBioLink {
            title: String::new(),
            url: link.clone(),
        });
    }

    if dp_url.is_none() && followers.is_none() && bio.is_empty() {
        return Err(format!("Could not extract public profile info for @{username}."));
    }

    let notice = if !session::has_saved_session() {
        Some(
            "Instagram limited unauthenticated profile data. Sign in to Instagram in the right sidebar to load all business bio links, public email, phone number, and full account details."
                .to_string(),
        )
    } else {
        None
    };

    Ok(InstagramInfo {
        kind: InstagramKind::Profile,
        url: profile_url,
        username: username.to_string(),
        full_name,
        bio,
        bio_links,
        bio_link_items,
        public_emails,
        public_phones,
        category: None,
        account_details: Vec::new(),
        dp_url: dp_url.clone(),
        followers,
        following,
        post_count,
        is_private: false,
        caption: String::new(),
        preview_video_url: None,
        thumbnail_url: dp_url,
        posts: Vec::new(),
        notice,
    })
}

async fn fetch_public_profile_api(username: &str) -> Result<InstagramInfo, String> {
    match fetch_public_profile_json(username).await {
        Ok(info) => Ok(info),
        Err(_) => fetch_public_profile_og(username).await,
    }
}

async fn fetch_public_profile_json(username: &str) -> Result<InstagramInfo, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(18))
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {e}"))?;

    let api_url = format!(
        "https://www.instagram.com/api/v1/users/web_profile_info/?username={username}"
    );

    let mut req_builder = client
        .get(&api_url)
        .header("x-ig-app-id", "936619743392459")
        .header("Accept", "application/json")
        .header("Referer", format!("https://www.instagram.com/{username}/"));

    let session_auth = session::read_cookie_header_and_csrf();
    if let Some((ref cookie_header, ref csrf)) = session_auth {
        req_builder = req_builder.header("Cookie", cookie_header);
        if let Some(token) = csrf {
            req_builder = req_builder.header("x-csrftoken", token);
        }
    }

    let resp = req_builder
        .send()
        .await
        .map_err(|e| format!("Could not reach Instagram profile endpoint: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "Instagram returned status {} for @{username}. Stories and private profiles may require a direct post/reel link.",
            resp.status()
        ));
    }

    let body: Value = resp
        .json()
        .await
        .map_err(|e| format!("Could not parse Instagram profile data: {e}"))?;

    let user = body
        .pointer("/data/user")
        .ok_or_else(|| format!("Profile @{username} was not found or requires login."))?;

    let full_name = user
        .get("full_name")
        .and_then(|v| v.as_str())
        .unwrap_or(username)
        .to_string();
    let bio = user
        .get("biography")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let dp_url = user
        .get("profile_pic_url_hd")
        .or_else(|| user.get("profile_pic_url"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());
    let followers = user
        .pointer("/edge_followed_by/count")
        .and_then(|v| v.as_u64());
    let following = user
        .pointer("/edge_follow/count")
        .and_then(|v| v.as_u64());
    let post_count = user
        .pointer("/edge_owner_to_timeline_media/count")
        .and_then(|v| v.as_u64());
    let is_private = user
        .get("is_private")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    let mut posts = Vec::new();
    if let Some(edges) = user
        .pointer("/edge_owner_to_timeline_media/edges")
        .and_then(|v| v.as_array())
    {
        for edge in edges {
            let Some(node) = edge.get("node") else { continue };
            let shortcode = node
                .get("shortcode")
                .and_then(|v| v.as_str())
                .unwrap_or("");
            if shortcode.is_empty() {
                continue;
            }
            let is_video = node
                .get("is_video")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let post_url = if is_video {
                format!("https://www.instagram.com/reel/{shortcode}/")
            } else {
                format!("https://www.instagram.com/p/{shortcode}/")
            };
            let caption = node
                .pointer("/edge_media_to_caption/edges/0/node/text")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let thumbnail_url = node
                .get("display_url")
                .or_else(|| node.get("thumbnail_src"))
                .and_then(|v| v.as_str())
                .map(|s| s.to_string());
            let media_url = node
                .get("video_url")
                .or_else(|| node.get("display_url"))
                .and_then(|v| v.as_str())
                .map(|s| s.to_string());
            let like_count = node
                .pointer("/edge_liked_by/count")
                .or_else(|| node.pointer("/edge_media_preview_like/count"))
                .and_then(|v| v.as_u64());
            let timestamp = node.get("taken_at_timestamp").and_then(|v| v.as_u64());

            posts.push(InstagramPostItem {
                id: shortcode.to_string(),
                url: post_url,
                is_video,
                thumbnail_url,
                media_url,
                caption,
                like_count,
                timestamp,
            });
        }
    }

    let mut bio_links = Vec::new();
    let mut bio_link_items = Vec::new();
    let mut public_emails = Vec::new();
    let mut public_phones = Vec::new();

    extract_bio_links_from_user_value(user, &mut bio_link_items, &mut bio_links);
    extract_business_contacts_from_user_value(user, &mut public_emails, &mut public_phones);

    let mut account_details = account_details_from_user(user);

    // When signed in, also query /api/v1/users/{id}/info/ to retrieve business email, phone, WhatsApp, and all bio_links.
    if let (Some((cookie_header, csrf)), Some(user_id)) = (
        session_auth.as_ref(),
        user.get("id").and_then(|v| v.as_str()).filter(|s| !s.is_empty()),
    ) {
        let info_url = format!("https://i.instagram.com/api/v1/users/{user_id}/info/");
        let mut info_req = client
            .get(&info_url)
            .header("x-ig-app-id", "936619743392459")
            .header("Accept", "application/json")
            .header("Referer", format!("https://www.instagram.com/{username}/"))
            .header("Cookie", cookie_header);
        if let Some(token) = csrf {
            info_req = info_req.header("x-csrftoken", token);
        }
        if let Ok(info_resp) = info_req.send().await {
            if info_resp.status().is_success() {
                if let Ok(info_body) = info_resp.json::<Value>().await {
                    if let Some(full_user) = info_body.get("user") {
                        extract_bio_links_from_user_value(
                            full_user,
                            &mut bio_link_items,
                            &mut bio_links,
                        );
                        extract_business_contacts_from_user_value(
                            full_user,
                            &mut public_emails,
                            &mut public_phones,
                        );
                        if !account_details.iter().any(|d| d.label == "Address") {
                            let parts: Vec<&str> = ["address_street", "city_name", "zip"]
                                .iter()
                                .filter_map(|k| {
                                    full_user
                                        .get(k)
                                        .and_then(|v| v.as_str())
                                        .map(str::trim)
                                        .filter(|s| !s.is_empty())
                                })
                                .collect();
                            if !parts.is_empty() {
                                account_details.push(InstagramDetail {
                                    label: "Address".to_string(),
                                    value: parts.join(", "),
                                });
                            }
                        }
                    }
                }
            }
        }
    }

    extract_public_contacts(&bio, &mut bio_links, &mut public_emails, &mut public_phones);
    for link in &bio_links {
        if !bio_link_items.iter().any(|i| i.url.eq_ignore_ascii_case(link)) {
            bio_link_items.push(InstagramBioLink {
                title: String::new(),
                url: link.clone(),
            });
        }
    }

    let category = user
        .get("category_name")
        .and_then(|v| v.as_str())
        .filter(|s| !s.trim().is_empty())
        .map(|s| s.to_string());

    let notice = if is_private && posts.is_empty() {
        if session::has_saved_session() {
            Some("This Instagram account is private and your signed-in account does not have access to its posts.".to_string())
        } else {
            Some("This Instagram account is private. Sign in to Instagram in the right sidebar to access posts and stories of private accounts you follow.".to_string())
        }
    } else {
        None
    };

    Ok(InstagramInfo {
        kind: InstagramKind::Profile,
        url: format!("https://www.instagram.com/{username}/"),
        username: username.to_string(),
        full_name,
        bio,
        bio_links,
        bio_link_items,
        public_emails,
        public_phones,
        category,
        account_details,
        dp_url: dp_url.clone(),
        followers,
        following,
        post_count,
        is_private,
        caption: String::new(),
        preview_video_url: None,
        thumbnail_url: dp_url,
        posts,
        notice,
    })
}

async fn run_yt_dlp_instagram(url: &str, browser_cookies: Option<&str>) -> Result<Value, String> {
    let yt_dlp = resolve_binary("yt-dlp")
        .ok_or_else(|| "yt-dlp was not found on this system. Please install yt-dlp.".to_string())?;

    let mut args = vec![
        "--dump-single-json".to_string(),
        "--ignore-no-formats-error".to_string(),
        "--no-warnings".to_string(),
    ];
    if session::has_saved_session() {
        args.push("--cookies".to_string());
        args.push(session::instagram_cookie_file_path().to_string_lossy().to_string());
    } else if let Some(browser) = browser_cookies {
        let trimmed = browser.trim();
        if !trimmed.is_empty() && trimmed != "none" {
            args.push("--cookies-from-browser".to_string());
            args.push(trimmed.to_string());
        }
    }
    args.push(url.to_string());

    let mut cmd = Command::new(yt_dlp);
    cmd.args(&args);
    configure_background_command(&mut cmd);

    let output = tokio::time::timeout(Duration::from_secs(35), cmd.output())
        .await
        .map_err(|_| "Timed out while fetching Instagram media.".to_string())?
        .map_err(|e| format!("Failed to start yt-dlp: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let first_err = stderr
            .lines()
            .find(|l| !l.trim().is_empty())
            .unwrap_or("Unable to fetch Instagram media. Stories and some posts require browser cookies.");
        return Err(first_err.to_string());
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    serde_json::from_str::<Value>(&stdout)
        .map_err(|e| format!("Failed to parse Instagram metadata: {e}"))
}

fn is_video_ext(ext: Option<&str>) -> bool {
    matches!(ext.unwrap_or(""), "mp4" | "webm" | "mov")
}

/// Picks the best playable video URL (preferring progressive MP4 with audio so HTML5 `<video>` plays sound).
pub fn best_preview_video_url(obj: &Value) -> Option<String> {
    // 1. Direct top-level URL if it is a playable video
    if let Some(u) = obj
        .get("url")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
    {
        if is_video_ext(obj.get("ext").and_then(|v| v.as_str())) {
            return Some(u.to_string());
        }
    }

    // 2. Progressive combined MP4 from `formats` (Instagram progressive MP4s have vcodec/acodec null or non-"none")
    if let Some(formats) = obj.get("formats").and_then(|v| v.as_array()) {
        let best_progressive = formats
            .iter()
            .enumerate()
            .filter_map(|(idx, f)| {
                let u = f.get("url").and_then(|v| v.as_str()).filter(|s| !s.is_empty())?;
                if !is_video_ext(f.get("ext").and_then(|v| v.as_str())) {
                    return None;
                }
                let vcodec = f.get("vcodec").and_then(|v| v.as_str());
                let acodec = f.get("acodec").and_then(|v| v.as_str());
                if vcodec == Some("none") || acodec == Some("none") {
                    return None;
                }
                let w = f.get("width").and_then(|v| v.as_u64()).unwrap_or(0);
                let h = f.get("height").and_then(|v| v.as_u64()).unwrap_or(0);
                let is_mp4 = f.get("ext").and_then(|v| v.as_str()) == Some("mp4");
                Some((is_mp4, w.saturating_mul(h), idx, u.to_string()))
            })
            .max_by_key(|(is_mp4, area, idx, _)| (*is_mp4, *area, *idx))
            .map(|(_, _, _, u)| u);

        if best_progressive.is_some() {
            return best_progressive;
        }
    }

    // 3. Video stream from `requested_formats` (DASH fallback)
    if let Some(req_formats) = obj.get("requested_formats").and_then(|v| v.as_array()) {
        for f in req_formats {
            let vcodec = f.get("vcodec").and_then(|v| v.as_str());
            if vcodec != Some("none") && is_video_ext(f.get("ext").and_then(|v| v.as_str())) {
                if let Some(u) = f.get("url").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
                    return Some(u.to_string());
                }
            }
        }
    }

    // 4. Any video stream from `formats`
    if let Some(formats) = obj.get("formats").and_then(|v| v.as_array()) {
        return formats
            .iter()
            .filter_map(|f| {
                let u = f.get("url").and_then(|v| v.as_str()).filter(|s| !s.is_empty())?;
                if !is_video_ext(f.get("ext").and_then(|v| v.as_str())) {
                    return None;
                }
                if f.get("vcodec").and_then(|v| v.as_str()) == Some("none") {
                    return None;
                }
                let w = f.get("width").and_then(|v| v.as_u64()).unwrap_or(0);
                let h = f.get("height").and_then(|v| v.as_u64()).unwrap_or(0);
                Some((w.saturating_mul(h), u.to_string()))
            })
            .max_by_key(|(area, _)| *area)
            .map(|(_, u)| u);
    }

    None
}

pub async fn inspect_instagram_url(
    raw: &str,
    browser_cookies: Option<&str>,
) -> Result<InstagramInfo, String> {
    let (url, kind) = normalize_instagram_input(raw)?;

    if kind == InstagramKind::Profile {
        if let Some(username) = extract_username_from_url(&url) {
            return fetch_public_profile_api(&username).await;
        }
    }

    let json = run_yt_dlp_instagram(&url, browser_cookies).await?;

    let username = json
        .get("channel")
        .or_else(|| json.get("uploader_id"))
        .or_else(|| json.get("uploader"))
        .and_then(|v| v.as_str())
        .unwrap_or("instagram")
        .trim_start_matches('@')
        .to_string();

    let full_name = json
        .get("uploader")
        .or_else(|| json.get("channel"))
        .and_then(|v| v.as_str())
        .unwrap_or(&username)
        .to_string();

    let caption = json
        .get("description")
        .or_else(|| json.get("title"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    let best_thumb = |obj: &Value| -> Option<String> {
        let from_list = obj
            .get("thumbnails")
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
            });
        from_list.or_else(|| obj.get("thumbnail").and_then(|v| v.as_str()).map(|s| s.to_string()))
    };

    let thumbnail_url = best_thumb(&json);

    let has_video_stream = |obj: &Value| -> bool {
        best_preview_video_url(obj).is_some()
    };

    let mut preview_video_url = best_preview_video_url(&json);

    let mut posts: Vec<InstagramPostItem> = Vec::new();
    if let Some(entries) = json.get("entries").and_then(|v| v.as_array()) {
        for (i, entry) in entries.iter().enumerate() {
            let entry_url = entry
                .get("webpage_url")
                .or_else(|| entry.get("url"))
                .and_then(|v| v.as_str())
                .unwrap_or(&url)
                .to_string();
            let thumb = best_thumb(entry);
            let entry_video_url = best_preview_video_url(entry);
            let is_video = entry_video_url.is_some();
            let direct = if is_video {
                entry_video_url
            } else {
                thumb.clone()
            };
            if preview_video_url.is_none() && is_video {
                preview_video_url = direct.clone();
            }
            posts.push(InstagramPostItem {
                id: entry
                    .get("id")
                    .and_then(|v| v.as_str())
                    .map(|s| s.to_string())
                    .unwrap_or_else(|| format!("item_{}", i + 1)),
                url: entry_url,
                is_video,
                thumbnail_url: thumb,
                media_url: direct,
                caption: entry
                    .get("description")
                    .and_then(|v| v.as_str())
                    .unwrap_or(&caption)
                    .to_string(),
                like_count: entry.get("like_count").and_then(|v| v.as_u64()),
                timestamp: entry.get("timestamp").and_then(|v| v.as_u64()),
            });
        }
    } else {
        let is_video = has_video_stream(&json);
        posts.push(InstagramPostItem {
            id: json
                .get("id")
                .and_then(|v| v.as_str())
                .unwrap_or("media")
                .to_string(),
            url: url.clone(),
            is_video,
            thumbnail_url: thumbnail_url.clone(),
            media_url: if is_video {
                preview_video_url.clone().or_else(|| thumbnail_url.clone())
            } else {
                thumbnail_url.clone()
            },
            caption: caption.clone(),
            like_count: json.get("like_count").and_then(|v| v.as_u64()),
            timestamp: json.get("timestamp").and_then(|v| v.as_u64()),
        });
    }

    // Best-effort profile enrichment for DP, real Bio, Links, Emails, and Phones
    let (dp_url, bio, mut bio_links, mut bio_link_items, mut public_emails, mut public_phones, category, account_details, followers, following, post_count) =
        if !username.is_empty() && username != "instagram" {
            match fetch_public_profile_api(&username).await {
                Ok(p) => (
                    p.dp_url,
                    p.bio,
                    p.bio_links,
                    p.bio_link_items,
                    p.public_emails,
                    p.public_phones,
                    p.category,
                    p.account_details,
                    p.followers,
                    p.following,
                    p.post_count,
                ),
                Err(_) => (None, String::new(), Vec::new(), Vec::new(), Vec::new(), Vec::new(), None, Vec::new(), None, None, None),
            }
        } else {
            (None, String::new(), Vec::new(), Vec::new(), Vec::new(), Vec::new(), None, Vec::new(), None, None, None)
        };

    // Also harvest any public links, emails, or phone numbers mentioned inside the post caption
    extract_public_contacts(&caption, &mut bio_links, &mut public_emails, &mut public_phones);
    for link in &bio_links {
        if !bio_link_items.iter().any(|i| i.url.eq_ignore_ascii_case(link)) {
            bio_link_items.push(InstagramBioLink {
                title: String::new(),
                url: link.clone(),
            });
        }
    }

    Ok(InstagramInfo {
        kind,
        url,
        username,
        full_name,
        bio,
        bio_links,
        bio_link_items,
        public_emails,
        public_phones,
        category,
        account_details,
        dp_url,
        followers,
        following,
        post_count,
        is_private: false,
        caption,
        preview_video_url,
        thumbnail_url,
        posts,
        notice: None,
    })
}

pub fn save_text_asset(output_dir: &str, file_stem: &str, content: &str) -> Result<String, String> {
    let dir = PathBuf::from(output_dir);
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed to create output folder: {e}"))?;
    let safe_stem = sanitize_filename(file_stem);
    let target = dir.join(format!("{safe_stem}.txt"));
    std::fs::write(&target, content)
        .map_err(|e| format!("Failed to save text file: {e}"))?;
    Ok(target.to_string_lossy().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_instagram_links_and_handles() {
        assert_eq!(
            normalize_instagram_input("@instagram").unwrap(),
            (
                "https://www.instagram.com/instagram/".to_string(),
                InstagramKind::Profile
            )
        );
        assert_eq!(
            classify_instagram_url("https://www.instagram.com/reel/C123456/"),
            InstagramKind::Reel
        );
        assert_eq!(
            classify_instagram_url("https://www.instagram.com/p/C123456/"),
            InstagramKind::Post
        );
        assert_eq!(
            classify_instagram_url("https://www.instagram.com/stories/user/12345/"),
            InstagramKind::Story
        );
    }

    #[test]
    fn builds_account_details_from_profile_user() {
        let user = serde_json::json!({
            "id": "42",
            "is_business_account": true,
            "is_verified": true,
            "is_private": false,
            "category_name": "Artist",
            "business_category_name": "Creators & Celebrities",
            "pronouns": ["she", "her"],
            "business_address_json": "{\"street_address\":\"1 Main St\",\"city_name\":\"Lahore\",\"zip_code\":\"\"}",
            "business_contact_method": "UNKNOWN"
        });
        let got: Vec<(String, String)> = account_details_from_user(&user)
            .into_iter()
            .map(|d| (d.label, d.value))
            .collect();
        let has = |l: &str, v: &str| got.iter().any(|(a, b)| a == l && b == v);
        assert!(has("Account type", "Business"));
        assert!(has("Verified", "Yes"));
        assert!(has("Privacy", "Public"));
        assert!(has("Business category", "Creators & Celebrities"));
        assert!(has("Pronouns", "she/her"));
        assert!(has("Address", "1 Main St, Lahore"));
        assert!(has("User ID", "42"));
        assert!(!got.iter().any(|(a, _)| a == "Contact method"));
    }

    #[test]
    fn extracts_usernames_cleanly() {
        assert_eq!(
            extract_username_from_url("https://www.instagram.com/natgeo/?hl=en"),
            Some("natgeo".to_string())
        );
        assert_eq!(
            extract_username_from_url("https://www.instagram.com/stories/natgeo/999/"),
            Some("natgeo".to_string())
        );
        assert_eq!(
            extract_username_from_url("https://www.instagram.com/reel/ABC123/"),
            None
        );
    }

    #[test]
    fn extracts_real_multiline_bio_and_public_contacts() {
        let meta = "4,160 Followers, 1 Following, 1,294 Posts - Multiomics (&#064;wemultiomics) on Instagram: &quot;Research Hub\nVisit https://multiomics.org\nEmail: team@multiomics.org\nPhone: +92 300 1234567&quot;";
        let bio = extract_real_bio_from_meta_description(meta);
        assert!(bio.contains("Research Hub"));
        assert!(bio.contains("https://multiomics.org"));

        let mut links = Vec::new();
        let mut emails = Vec::new();
        let mut phones = Vec::new();
        extract_public_contacts(&bio, &mut links, &mut emails, &mut phones);
        assert_eq!(links, vec!["https://multiomics.org"]);
        assert_eq!(emails, vec!["team@multiomics.org"]);
        assert_eq!(phones, vec!["+92 300 1234567"]);
    }

    #[test]
    fn extracts_labeled_bio_links_and_business_contacts() {
        let user = serde_json::json!({
            "bio_links": [
                {
                    "title": "Scientific Writing Internship",
                    "url": "https://register.wemultiomics.com/SWIP_Cohort8"
                },
                {
                    "title": "AriseX Mastery Bootcamp",
                    "url": "",
                    "lynx_url": "https://l.instagram.com/?u=https%3A%2F%2Fregister.wemultiomics.com%2FAIAriseXBootcamp2026&e=abc"
                }
            ],
            "public_email": "hello@wemultiomics.com",
            "public_phone_country_code": "92",
            "public_phone_number": "3001234567",
            "whatsapp_number": "+923111234567"
        });

        let mut items = Vec::new();
        let mut urls = Vec::new();
        let mut emails = Vec::new();
        let mut phones = Vec::new();
        extract_bio_links_from_user_value(&user, &mut items, &mut urls);
        extract_business_contacts_from_user_value(&user, &mut emails, &mut phones);

        assert_eq!(items.len(), 2);
        assert_eq!(items[0].title, "Scientific Writing Internship");
        assert_eq!(items[0].url, "https://register.wemultiomics.com/SWIP_Cohort8");
        assert_eq!(items[1].title, "AriseX Mastery Bootcamp");
        assert_eq!(items[1].url, "https://register.wemultiomics.com/AIAriseXBootcamp2026");
        assert_eq!(emails, vec!["hello@wemultiomics.com"]);
        assert_eq!(phones, vec!["+92 3001234567", "+923111234567"]);
    }

    #[test]
    fn picks_progressive_mp4_when_dash_reel_has_no_top_level_url() {
        let reel = serde_json::json!({
            "id": "Dc23Ey9sdQC",
            "ext": "mp4",
            "formats": [
                { "format_id": "dash_audio", "ext": "m4a", "vcodec": "none", "acodec": "mp4a", "url": "https://cdn/audio.m4a" },
                { "format_id": "1", "ext": "mp4", "vcodec": null, "acodec": null, "url": "https://cdn/prog1.mp4" },
                { "format_id": "2", "ext": "mp4", "vcodec": null, "acodec": null, "url": "https://cdn/prog2.mp4" },
                { "format_id": "dash_vid", "ext": "mp4", "vcodec": "avc1", "acodec": "none", "width": 1080, "height": 1920, "url": "https://cdn/video_only.mp4" }
            ],
            "requested_formats": [
                { "format_id": "dash_vid", "ext": "mp4", "vcodec": "avc1", "acodec": "none", "url": "https://cdn/video_only.mp4" },
                { "format_id": "dash_audio", "ext": "m4a", "vcodec": "none", "acodec": "mp4a", "url": "https://cdn/audio.m4a" }
            ]
        });

        assert_eq!(
            best_preview_video_url(&reel).as_deref(),
            Some("https://cdn/prog2.mp4")
        );
    }
}
