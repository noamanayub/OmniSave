use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::Url;

use crate::pinterest::session::read_cookie_header;

// shortcut: only this many pins load (profile feeds answer slowly), add a "load more" bookmark when users need older ones.
const MAX_BOARD_PINS: usize = 500;
const MAX_PROFILE_PINS: usize = 200;
const MAX_BOARDS: usize = 250;
const USER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const BAD_LINK: &str = "Please paste a Pinterest pin, board or profile link, or an @username.";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum PinterestKind {
    Pin,
    Board,
    Profile,
}

/// One downloadable file: a pin, or a single page of a multi-page pin.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PinterestItem {
    pub id: String,
    pub is_video: bool,
    pub thumbnail_url: Option<String>,
    pub media_url: String,
    pub caption: String,
    pub width: Option<u64>,
    pub height: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PinterestBoard {
    pub id: String,
    pub name: String,
    pub url: String,
    pub cover_url: Option<String>,
    pub pin_count: Option<u64>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PinterestProfile {
    pub username: String,
    pub full_name: String,
    pub bio: String,
    pub website_url: Option<String>,
    pub dp_url: Option<String>,
    pub cover_url: Option<String>,
    pub followers: Option<u64>,
    pub following: Option<u64>,
    pub pin_count: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PinterestInfo {
    pub kind: PinterestKind,
    pub url: String,
    pub title: String,
    pub caption: String,
    pub profile: PinterestProfile,
    pub items: Vec<PinterestItem>,
    pub boards: Vec<PinterestBoard>,
    pub notice: Option<String>,
}

#[derive(Debug, PartialEq, Eq)]
enum Target {
    Pin(String),
    Board { username: String, slug: String },
    Profile(String),
    Short(Url),
}

/// Matches `pinterest.com`, `www.pinterest.co.uk`, `in.pinterest.com` and similar country sites.
fn is_pinterest_host(host: &str) -> bool {
    let labels: Vec<&str> = host.split('.').collect();
    labels
        .iter()
        .position(|l| *l == "pinterest")
        .is_some_and(|i| i <= 1 && (1..=2).contains(&(labels.len() - i - 1)))
}

/// Board names may use non-Latin letters, which arrive percent-encoded in links.
fn decode_segment(segment: &str) -> String {
    Url::parse(&format!("x:?v={}", segment.replace('+', "%2B")))
        .ok()
        .and_then(|u| u.query_pairs().next().map(|(_, v)| v.into_owned()))
        .unwrap_or_else(|| segment.to_string())
}

fn parse_target(raw: &str) -> Result<Target, String> {
    let input = raw.trim();
    let handle = input.trim_start_matches('@');
    if !handle.is_empty() && handle.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') {
        return Ok(Target::Profile(handle.to_string()));
    }

    let with_scheme = if input.starts_with("http://") || input.starts_with("https://") {
        input.to_string()
    } else {
        format!("https://{input}")
    };
    let url = Url::parse(&with_scheme).map_err(|_| BAD_LINK.to_string())?;
    let host = url.host_str().unwrap_or("");
    let segments: Vec<String> = url
        .path_segments()
        .map(|s| s.filter(|p| !p.is_empty()).map(decode_segment).collect())
        .unwrap_or_default();

    if host == "pin.it" && !segments.is_empty() {
        return Ok(Target::Short(url));
    }
    if !is_pinterest_host(host) {
        return Err(BAD_LINK.to_string());
    }

    match segments.iter().map(String::as_str).collect::<Vec<_>>().as_slice() {
        ["pin", id, ..] => {
            // Links can look like /pin/some-title--123456/
            let id = id.rsplit("--").next().unwrap_or(id);
            if id.is_empty() || !id.chars().all(|c| c.is_ascii_digit()) {
                return Err(BAD_LINK.to_string());
            }
            Ok(Target::Pin(id.to_string()))
        }
        [] | ["pin" | "search" | "ideas" | "today" | "explore" | "business" | "login" | "settings" | "topics" | "_", ..] => {
            Err(BAD_LINK.to_string())
        }
        [username] => Ok(Target::Profile(username.to_string())),
        [username, tab, ..]
            if tab.starts_with('_') || matches!(*tab, "boards" | "pins" | "followers" | "following") =>
        {
            Ok(Target::Profile(username.to_string()))
        }
        // shortcut: a board section link opens its whole board, call BoardSectionPins when sections matter.
        [username, slug, ..] => Ok(Target::Board {
            username: username.to_string(),
            slug: slug.to_string(),
        }),
    }
}

fn text(value: &Value, key: &str) -> Option<String> {
    value
        .get(key)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
}

fn number(value: &Value, key: &str) -> Option<u64> {
    value.get(key).and_then(Value::as_u64)
}

fn area(value: &Value) -> u64 {
    number(value, "width").unwrap_or(0) * number(value, "height").unwrap_or(0)
}

/// Original upload when offered, otherwise the largest size in an `images` map.
fn best_image(images: &Value) -> Option<&Value> {
    ["orig", "originals"]
        .iter()
        .find_map(|k| images.get(k))
        .or_else(|| images.as_object()?.values().max_by_key(|v| area(v)))
        .filter(|v| text(v, "url").is_some())
}

fn preview_image(images: &Value) -> Option<String> {
    ["736x", "474x"]
        .iter()
        .find_map(|k| images.get(k))
        .or_else(|| best_image(images))
        .and_then(|v| text(v, "url"))
}

/// Pinterest serves its best MP4 (up to 1080p) under `/720p/`; HLS is only used when no MP4 exists.
fn best_video(video: &Value) -> Option<&Value> {
    video
        .get("video_list")?
        .as_object()?
        .values()
        .filter(|v| text(v, "url").is_some())
        .max_by_key(|v| {
            let url = text(v, "url").unwrap_or_default();
            let base = url.split('?').next().unwrap_or(&url).to_ascii_lowercase();
            (base.ends_with(".mp4"), url.contains("/720p/"), area(v))
        })
}

fn image_item(id: String, images: &Value) -> Option<PinterestItem> {
    let best = best_image(images)?;
    Some(PinterestItem {
        id,
        is_video: false,
        thumbnail_url: preview_image(images),
        media_url: text(best, "url")?,
        caption: String::new(),
        width: number(best, "width"),
        height: number(best, "height"),
    })
}

fn video_item(id: String, video: &Value, fallback_thumb: Option<String>) -> Option<PinterestItem> {
    let best = best_video(video)?;
    Some(PinterestItem {
        id,
        is_video: true,
        thumbnail_url: text(best, "thumbnail").or(fallback_thumb),
        media_url: text(best, "url")?,
        caption: String::new(),
        width: number(best, "width"),
        height: number(best, "height"),
    })
}

fn caption_of(pin: &Value) -> String {
    let title = text(pin, "title").or_else(|| text(pin, "grid_title"));
    let body = text(pin, "description").or_else(|| text(pin, "closeup_unified_description"));
    match (title, body) {
        (Some(t), Some(b)) if b.starts_with(&t) => b,
        (Some(t), Some(b)) => format!("{t}\n\n{b}"),
        (t, b) => t.or(b).unwrap_or_default(),
    }
}

/// Turns one pin into its files: every page of an idea pin or carousel, or the single video, GIF or image.
fn items_from_pin(pin: &Value) -> Vec<PinterestItem> {
    let Some(id) = text(pin, "id") else {
        return Vec::new();
    };
    let null = Value::Null;
    let images = pin.get("images").unwrap_or(&null);
    let cover = preview_image(images);
    let list = |path: &str| pin.pointer(path).and_then(Value::as_array).cloned().unwrap_or_default();

    let mut items: Vec<PinterestItem> = Vec::new();
    if let Some(item) = pin.get("videos").and_then(|v| video_item(id.clone(), v, cover.clone())) {
        items.push(item);
    }
    if items.is_empty() {
        for (i, page) in list("/story_pin_data/pages").iter().enumerate() {
            let page_id = format!("{id}_{}", i + 1);
            let blocks = page.get("blocks").and_then(Value::as_array).cloned().unwrap_or_default();
            let item = blocks
                .iter()
                .find_map(|b| video_item(page_id.clone(), b.get("video")?, cover.clone()))
                .or_else(|| {
                    blocks
                        .iter()
                        .find_map(|b| image_item(page_id.clone(), b.pointer("/image/images")?))
                })
                .or_else(|| image_item(page_id.clone(), page.pointer("/image/images")?));
            items.extend(item);
        }
    }
    if items.is_empty() {
        for (i, slot) in list("/carousel_data/carousel_slots").iter().enumerate() {
            items.extend(slot.get("images").and_then(|m| image_item(format!("{id}_{}", i + 1), m)));
        }
    }
    if items.is_empty() {
        let embed = pin.get("embed").unwrap_or(&null);
        items.extend(match text(embed, "src") {
            // GIF pins keep the animated file here; anything else is a YouTube or Vimeo player.
            Some(src) => Some(PinterestItem {
                id,
                is_video: text(embed, "type").as_deref() != Some("gif"),
                thumbnail_url: cover,
                media_url: src,
                caption: String::new(),
                width: number(embed, "width"),
                height: number(embed, "height"),
            }),
            None => image_item(id, images),
        });
    }

    let caption = caption_of(pin);
    for item in &mut items {
        item.caption = caption.clone();
    }
    items
}

fn board_from(value: &Value) -> Option<PinterestBoard> {
    let path = text(value, "url")?;
    Some(PinterestBoard {
        id: text(value, "id").unwrap_or_else(|| path.clone()),
        name: text(value, "name").unwrap_or_else(|| "Board".to_string()),
        url: format!("https://www.pinterest.com{path}"),
        cover_url: text(value, "image_cover_hd_url").or_else(|| text(value, "image_cover_url")),
        pin_count: number(value, "pin_count"),
    })
}

fn profile_from(user: &Value) -> PinterestProfile {
    let username = text(user, "username").unwrap_or_default();
    PinterestProfile {
        full_name: text(user, "full_name").unwrap_or_else(|| username.clone()),
        username,
        bio: text(user, "about").unwrap_or_default(),
        website_url: text(user, "website_url"),
        dp_url: ["image_xlarge_url", "image_large_url", "image_medium_url"]
            .iter()
            .find_map(|k| text(user, k)),
        cover_url: user
            .pointer("/profile_cover/images")
            .and_then(best_image)
            .and_then(|v| text(v, "url")),
        followers: number(user, "follower_count"),
        following: number(user, "following_count"),
        pin_count: number(user, "pin_count"),
    }
}

struct Api {
    client: reqwest::Client,
    cookies: Option<String>,
}

impl Api {
    fn new() -> Result<Self, String> {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(30))
            .user_agent(USER_AGENT)
            .build()
            .map_err(|e| format!("Failed to initialize HTTP client: {e}"))?;
        Ok(Self {
            client,
            cookies: read_cookie_header(),
        })
    }

    async fn call(&self, resource: &str, options: &Value) -> Result<Value, String> {
        let data = json!({ "options": options }).to_string();
        let mut req = self
            .client
            .get(format!("https://www.pinterest.com/resource/{resource}Resource/get/"))
            .query(&[("data", data)])
            .header("X-Pinterest-PWS-Handler", "www/[username].js")
            .header("X-Requested-With", "XMLHttpRequest");
        if let Some(cookies) = &self.cookies {
            req = req.header("Cookie", cookies);
        }
        let resp = req
            .send()
            .await
            .map_err(|e| format!("Pinterest connection failed: {e}"))?;
        match resp.status().as_u16() {
            200 => {}
            401 | 403 => {
                return Err("Please sign in to Pinterest in the right sidebar to open this link.".to_string())
            }
            404 => {
                return Err("Please check the link: this Pinterest page was not found. If it is private, sign in to Pinterest in the right sidebar.".to_string())
            }
            429 => return Err("Please wait a moment and try again: Pinterest is limiting requests.".to_string()),
            code => return Err(format!("Pinterest returned HTTP {code}")),
        }
        let mut body: Value = resp
            .json()
            .await
            .map_err(|e| format!("Could not read the Pinterest response: {e}"))?;
        Ok(body["resource_response"].take())
    }

    /// Loads one object, such as a pin, board or user.
    async fn object(&self, resource: &str, options: Value) -> Result<Value, String> {
        let data = self.call(resource, &options).await?["data"].take();
        if data.is_object() {
            Ok(data)
        } else {
            Err("Please check the link: Pinterest returned nothing for it.".to_string())
        }
    }

    /// Follows bookmarks until `cap` entries; the bool says whether more were left behind.
    async fn feed(&self, resource: &str, mut options: Value, cap: usize) -> Result<(Vec<Value>, bool), String> {
        let mut entries: Vec<Value> = Vec::new();
        loop {
            let mut resp = self.call(resource, &options).await?;
            let bookmark = text(&resp, "bookmark").filter(|b| b != "-end-");
            let page = match resp["data"].take() {
                Value::Array(page) => page,
                _ => Vec::new(),
            };
            let page_was_empty = page.is_empty();
            entries.extend(page);
            let Some(bookmark) = bookmark.filter(|_| !page_was_empty) else {
                return Ok((entries, false));
            };
            if entries.len() >= cap {
                entries.truncate(cap);
                return Ok((entries, true));
            }
            options["bookmarks"] = json!([bookmark]);
        }
    }

    /// Full profile, or whatever the pin or board already told us when the lookup fails.
    async fn profile_or(&self, partial: &Value) -> PinterestProfile {
        let fallback = profile_from(partial);
        if fallback.username.is_empty() {
            return fallback;
        }
        self.object("User", json!({ "username": fallback.username, "field_set_key": "profile" }))
            .await
            .map(|u| profile_from(&u))
            .unwrap_or(fallback)
    }
}

fn pins_notice(truncated: bool, cap: usize) -> Option<String> {
    truncated.then(|| format!("Showing the first {cap} pins."))
}

pub async fn inspect_pinterest_url(raw: &str) -> Result<PinterestInfo, String> {
    let api = Api::new()?;
    let mut target = parse_target(raw)?;
    if let Target::Short(short) = target {
        let resolved = api
            .client
            .get(short)
            .send()
            .await
            .map_err(|e| format!("Pinterest connection failed: {e}"))?;
        target = parse_target(resolved.url().as_str())
            .map_err(|_| "Please check the link: this pin.it link has expired or is not a pin, board or profile.".to_string())?;
    }

    match target {
        Target::Pin(id) => {
            let pin = api
                .object("Pin", json!({ "id": id, "field_set_key": "unauth_react_main_pin" }))
                .await?;
            let owner = ["native_creator", "closeup_attribution", "pinner"]
                .iter()
                .filter_map(|k| pin.get(k))
                .find(|u| text(u, "username").is_some())
                .unwrap_or(&Value::Null);
            let caption = caption_of(&pin);
            Ok(PinterestInfo {
                kind: PinterestKind::Pin,
                url: format!("https://www.pinterest.com/pin/{id}/"),
                title: caption.lines().next().unwrap_or_default().to_string(),
                caption,
                profile: api.profile_or(owner).await,
                items: items_from_pin(&pin),
                boards: pin.get("board").and_then(board_from).into_iter().collect(),
                notice: None,
            })
        }
        Target::Board { username, slug } => {
            let board = api
                .object("Board", json!({ "username": username, "slug": slug, "field_set_key": "detailed" }))
                .await?;
            let (feed, profile) = tokio::join!(
                api.feed("BoardFeed", json!({ "board_id": board["id"], "page_size": 250 }), MAX_BOARD_PINS),
                api.profile_or(&board["owner"]),
            );
            let (pins, truncated) = feed?;
            Ok(PinterestInfo {
                kind: PinterestKind::Board,
                url: format!("https://www.pinterest.com/{username}/{slug}/"),
                title: text(&board, "name").unwrap_or(slug),
                caption: text(&board, "description").unwrap_or_default(),
                profile,
                items: pins.iter().flat_map(items_from_pin).collect(),
                boards: board_from(&board).into_iter().collect(),
                notice: pins_notice(truncated, MAX_BOARD_PINS),
            })
        }
        Target::Profile(username) => {
            let user = api
                .object("User", json!({ "username": username, "field_set_key": "profile" }))
                .await?;
            let (pins, boards) = tokio::join!(
                api.feed("UserPins", json!({ "username": username, "page_size": 100 }), MAX_PROFILE_PINS),
                api.feed(
                    "Boards",
                    json!({ "username": username, "page_size": 100, "privacy_filter": "all", "field_set_key": "profile_grid_item" }),
                    MAX_BOARDS,
                ),
            );
            let (pins, truncated) = pins?;
            let (boards, _) = boards?;
            let profile = profile_from(&user);
            Ok(PinterestInfo {
                kind: PinterestKind::Profile,
                url: format!("https://www.pinterest.com/{username}/"),
                title: profile.full_name.clone(),
                caption: String::new(),
                profile,
                items: pins.iter().flat_map(items_from_pin).collect(),
                boards: boards.iter().filter_map(board_from).collect(),
                notice: pins_notice(truncated, MAX_PROFILE_PINS),
            })
        }
        Target::Short(_) => Err(BAD_LINK.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn board(username: &str, slug: &str) -> Target {
        Target::Board { username: username.to_string(), slug: slug.to_string() }
    }

    #[test]
    fn parses_pinterest_links() {
        let pin = |id: &str| Target::Pin(id.to_string());
        assert_eq!(parse_target("https://www.pinterest.com/pin/123/").unwrap(), pin("123"));
        assert_eq!(parse_target("in.pinterest.com/pin/nice-nails--456/?x=1").unwrap(), pin("456"));
        assert_eq!(parse_target("https://www.pinterest.co.uk/amy/cool-diys/").unwrap(), board("amy", "cool-diys"));
        assert_eq!(parse_target("https://pinterest.com/amy/caf%C3%A9/").unwrap(), board("amy", "caf\u{e9}"));
        for profile in ["@amy", "amy", "https://pinterest.com/amy/", "https://pinterest.com/amy/_saved/"] {
            assert_eq!(parse_target(profile).unwrap(), Target::Profile("amy".to_string()));
        }
        assert!(matches!(parse_target("https://pin.it/4T5dVXq").unwrap(), Target::Short(_)));
        for bad in ["", "https://youtube.com/amy", "https://notpinterest.com/amy", "https://pinterest.com/search/pins/?q=a", "https://pinterest.com/pin/abc/"] {
            assert!(parse_target(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn picks_best_mp4_over_hls() {
        let items = items_from_pin(&json!({
            "id": "1", "title": "Origami", "description": "Fold it",
            "images": { "orig": { "url": "o.jpg", "width": 10, "height": 20 } },
            "videos": { "video_list": {
                "V_HLSV4": { "url": "https://v1.pinimg.com/videos/mc/hls/a.m3u8", "width": 1080, "height": 1920 },
                "V_EXP4": { "url": "https://v1.pinimg.com/videos/mc/expMp4/a_t2.mp4", "width": 1080, "height": 1920 },
                "V_720P": { "url": "https://v1.pinimg.com/videos/mc/720p/a.mp4", "width": 1080, "height": 1920 }
            } }
        }));
        assert_eq!(items.len(), 1);
        assert!(items[0].is_video);
        assert!(items[0].media_url.ends_with("/720p/a.mp4"));
        assert_eq!(items[0].caption, "Origami\n\nFold it");
    }

    #[test]
    fn expands_idea_pin_pages_and_gifs() {
        let items = items_from_pin(&json!({
            "id": "7",
            "images": { "orig": { "url": "cover.jpg" } },
            "story_pin_data": { "pages": [
                { "blocks": [{ "video": { "video_list": { "V_EXP7": { "url": "https://x/720p/v.mp4" } } } }] },
                { "blocks": [{ "image": { "images": { "originals": { "url": "p2.jpg" } } } }] }
            ] }
        }));
        let summary: Vec<_> = items.iter().map(|i| (i.id.as_str(), i.is_video)).collect();
        assert_eq!(summary, [("7_1", true), ("7_2", false)]);

        let gif = items_from_pin(&json!({
            "id": "8", "images": { "orig": { "url": "still.jpg" } },
            "embed": { "src": "https://i.pinimg.com/originals/a.gif", "type": "gif" }
        }));
        assert!(!gif[0].is_video);
        assert!(gif[0].media_url.ends_with(".gif"));
    }

    /// Live check against Pinterest: `cargo test pinterest_live -- --ignored --nocapture`
    #[tokio::test]
    #[ignore = "needs internet"]
    async fn pinterest_live() {
        let (pin, idea, embed, board, profile, missing) = tokio::join!(
            inspect_pinterest_url("https://www.pinterest.com/pin/664281013778109217/"),
            inspect_pinterest_url("https://www.pinterest.com/pin/1084663891475263837/"),
            inspect_pinterest_url("https://www.pinterest.ca/pin/441282463481903715/"),
            inspect_pinterest_url("https://www.pinterest.com/pinterest/official-news/"),
            inspect_pinterest_url("@pinterest"),
            inspect_pinterest_url("https://www.pinterest.com/pin/1/"),
        );
        for info in [&pin, &idea, &embed, &board, &profile] {
            let info = info.as_ref().unwrap();
            let videos = info.items.iter().filter(|i| i.is_video).count();
            println!(
                "{:?} {:?} by {} items={} videos={} boards={} notice={:?} first={}",
                info.kind, info.title, info.profile.username, info.items.len(), videos,
                info.boards.len(), info.notice, info.items[0].media_url
            );
        }
        assert!(pin.unwrap().items[0].is_video);
        assert!(idea.unwrap().items[0].is_video);
        assert!(board.unwrap().items.len() > 20);
        assert!(!profile.unwrap().boards.is_empty());
        assert!(missing.unwrap_err().starts_with("Please"));
    }
}
