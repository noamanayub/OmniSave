use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum MediaKind {
    LongVideo,
    Short,
    LiveStream,
    Channel,
    Unknown,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum DownloadMode {
    VideoWithAudio,
    AudioOnly,
    VideoOnly,
    LiveStream,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VideoFormatOption {
    pub format_id: String,
    pub label: String,
    pub height: u32,
    pub width: Option<u32>,
    pub fps: Option<f64>,
    pub ext: String,
    pub vcodec: String,
    pub filesize_approx: Option<u64>,
    pub has_audio: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioFormatOption {
    pub format_id: String,
    pub label: String,
    pub ext: String,
    pub abr: Option<f64>,
    pub acodec: String,
    pub filesize_approx: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageAsset {
    pub kind: String,
    pub label: String,
    pub url: String,
    pub width: Option<u32>,
    pub height: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaInfo {
    pub id: String,
    pub url: String,
    pub title: String,
    pub description: String,
    pub keywords: Vec<String>,
    pub channel_name: String,
    pub channel_url: Option<String>,
    pub duration_seconds: Option<f64>,
    pub view_count: Option<u64>,
    pub upload_date: Option<String>,
    pub is_live: bool,
    pub is_short: bool,
    pub media_kind: MediaKind,
    pub preview_video_url: Option<String>,
    pub preview_audio_url: Option<String>,
    pub thumbnail_url: Option<String>,
    pub channel_avatar_url: Option<String>,
    pub channel_banner_url: Option<String>,
    pub image_assets: Vec<ImageAsset>,
    pub video_formats: Vec<VideoFormatOption>,
    pub audio_formats: Vec<AudioFormatOption>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadRequest {
    pub job_id: String,
    pub url: String,
    pub title: String,
    pub mode: DownloadMode,
    pub max_height: Option<u32>,
    pub audio_format: Option<String>,
    pub video_container: Option<String>,
    pub output_dir: String,
    pub live_from_start: bool,
    pub embed_thumbnail: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgressEvent {
    pub job_id: String,
    pub status: String,
    pub percent: f64,
    pub speed: String,
    pub eta: String,
    pub file_path: Option<String>,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageDownloadRequest {
    pub url: String,
    pub file_stem: String,
    pub target_format: String,
    pub output_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageDownloadResult {
    pub file_path: String,
    pub format: String,
    pub width: u32,
    pub height: u32,
    pub bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolchainStatus {
    pub yt_dlp_found: bool,
    pub yt_dlp_path: Option<String>,
    pub yt_dlp_version: Option<String>,
    pub ffmpeg_found: bool,
    pub ffmpeg_path: Option<String>,
    pub ffmpeg_version: Option<String>,
    pub default_download_dir: String,
    pub offline_models_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OfflineModelSlot {
    pub id: String,
    pub name: String,
    pub backend: String,
    pub capability: String,
    pub installed: bool,
    pub description: String,
}
