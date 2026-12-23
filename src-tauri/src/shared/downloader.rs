use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime};

use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::Mutex;

use crate::shared::binaries::{configure_background_command, resolve_binary};
use crate::shared::image_assets::sanitize_filename;
use crate::shared::models::{DownloadMode, DownloadProgressEvent, DownloadRequest};

#[derive(Default)]
pub struct DownloadManager {
    pub active_pids: Arc<Mutex<HashMap<String, u32>>>,
}

impl DownloadManager {
    pub async fn register_pid(&self, job_id: &str, pid: u32) {
        let mut guard = self.active_pids.lock().await;
        guard.insert(job_id.to_string(), pid);
    }

    pub async fn unregister_pid(&self, job_id: &str) {
        let mut guard = self.active_pids.lock().await;
        guard.remove(job_id);
    }

    pub async fn cancel_job(&self, job_id: &str) -> Result<bool, String> {
        let pid_opt = {
            let mut guard = self.active_pids.lock().await;
            guard.remove(job_id)
        };

        let Some(pid) = pid_opt else {
            return Ok(false);
        };

        #[cfg(target_os = "windows")]
        {
            let mut cmd = Command::new("taskkill");
            cmd.args(["/PID", &pid.to_string(), "/T", "/F"]);
            configure_background_command(&mut cmd);
            let _ = cmd.output().await;
        }

        #[cfg(not(target_os = "windows"))]
        {
            let mut cmd = Command::new("kill");
            cmd.args(["-TERM", &pid.to_string()]);
            let _ = cmd.output().await;
        }

        Ok(true)
    }
}

fn build_mode_tag(req: &DownloadRequest) -> String {
    match req.mode {
        DownloadMode::VideoWithAudio => req
            .max_height
            .map(|h| format!("{h}p"))
            .unwrap_or_else(|| "Best".to_string()),
        DownloadMode::AudioOnly => req
            .audio_format
            .as_deref()
            .unwrap_or("mp3")
            .to_ascii_uppercase(),
        DownloadMode::VideoOnly => req
            .max_height
            .map(|h| format!("{h}p NoAudio"))
            .unwrap_or_else(|| "NoAudio".to_string()),
        DownloadMode::LiveStream => "Live".to_string(),
    }
}

fn target_extension(req: &DownloadRequest) -> String {
    match req.mode {
        DownloadMode::AudioOnly => req
            .audio_format
            .as_deref()
            .unwrap_or("mp3")
            .to_ascii_lowercase(),
        DownloadMode::LiveStream => "mp4".to_string(),
        DownloadMode::VideoWithAudio | DownloadMode::VideoOnly => req
            .video_container
            .as_deref()
            .unwrap_or("mp4")
            .to_ascii_lowercase(),
    }
}

pub fn build_unique_output_template(req: &DownloadRequest) -> String {
    let tag = build_mode_tag(req);
    let ext = target_extension(req);
    // Pinterest files are direct CDN links whose own title is only a hash, so use the pin title.
    let name = if req.url.contains("pinimg.com/") && !req.title.trim().is_empty() {
        sanitize_filename(&req.title).replace(['%', '$'], "_")
    } else {
        "%(title).95B".to_string()
    };
    let out_dir = PathBuf::from(&req.output_dir);

    let existing_names: Vec<String> = std::fs::read_dir(&out_dir)
        .ok()
        .map(|entries| {
            entries
                .flatten()
                .filter_map(|e| e.file_name().into_string().ok())
                .map(|s| s.to_ascii_lowercase())
                .collect()
        })
        .unwrap_or_default();

    let base_marker = format!(" {tag}.{ext}").to_ascii_lowercase();
    let has_base_conflict = existing_names.iter().any(|name| name.ends_with(&base_marker));

    if !has_base_conflict {
        return format!("{name} [%(id)s] {tag}.%(ext)s");
    }

    for n in 2..=999u32 {
        let numbered_marker = format!(" {tag} ({n}).{ext}").to_ascii_lowercase();
        if !existing_names.iter().any(|name| name.ends_with(&numbered_marker)) {
            return format!("{name} [%(id)s] {tag} ({n}).%(ext)s");
        }
    }

    format!("{name} [%(id)s] {tag} {}.%(ext)s", req.job_id)
}

pub fn build_yt_dlp_args_with_cookies(
    req: &DownloadRequest,
    ffmpeg_location: Option<&str>,
    yt_cookie_file: Option<&Path>,
) -> Vec<String> {
    let output_template = build_unique_output_template(req);
    let mut args = vec![
        "--progress".to_string(),
        "--newline".to_string(),
        "--no-warnings".to_string(),
        "--no-playlist".to_string(),
        "--force-overwrites".to_string(),
        "--progress-template".to_string(),
        "download:TP_PROGRESS|%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(progress.status)s".to_string(),
        "--print".to_string(),
        "after_move:TP_FILEPATH|%(filepath)s".to_string(),
        "-P".to_string(),
        req.output_dir.clone(),
        "-o".to_string(),
        output_template,
    ];

    if let Some(ff) = ffmpeg_location {
        args.push("--ffmpeg-location".to_string());
        args.push(ff.to_string());
    }

    let lower_url = req.url.to_ascii_lowercase();
    let is_youtube_url = lower_url.contains("youtube.com") || lower_url.contains("youtu.be");
    if is_youtube_url {
        if let Some(js_rt) = crate::shared::binaries::resolve_js_runtime_arg() {
            args.push("--js-runtimes".to_string());
            args.push(js_rt);
        }
    }

    if (lower_url.contains("instagram.com") || lower_url.contains("instagr.am"))
        && crate::instagram::session::has_saved_session()
    {
        args.push("--cookies".to_string());
        args.push(
            crate::instagram::session::instagram_cookie_file_path()
                .to_string_lossy()
                .to_string(),
        );
    } else if is_youtube_url {
        if let Some(cp) = yt_cookie_file {
            args.push("--cookies".to_string());
            args.push(cp.to_string_lossy().to_string());
        }
    }

    match req.mode {
        DownloadMode::VideoWithAudio => {
            let container = req
                .video_container
                .as_deref()
                .unwrap_or("mp4")
                .to_ascii_lowercase();
            let selector = match req.max_height {
                Some(h) => format!(
                    "bestvideo[height<={h}][vcodec^=avc1]+bestaudio[ext=m4a]/bestvideo[height<={h}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<={h}]+bestaudio/best[height<={h}]/best"
                ),
                None => "bestvideo[vcodec^=avc1]+bestaudio[ext=m4a]/bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best".to_string(),
            };
            args.push("-f".to_string());
            args.push(selector);
            args.push("--merge-output-format".to_string());
            args.push(container.clone());
            if container == "mp4" {
                // Copy video losslessly and transcode audio to universal AAC so every player has sound
                args.push("--postprocessor-args".to_string());
                args.push("Merger+ffmpeg:-c:v copy -c:a aac -b:a 192k -movflags +faststart".to_string());
            }
            args.push("--add-metadata".to_string());
        }
        DownloadMode::AudioOnly => {
            let fmt = req
                .audio_format
                .as_deref()
                .unwrap_or("mp3")
                .to_ascii_lowercase();
            args.push("-f".to_string());
            args.push("bestaudio/best".to_string());
            args.push("-x".to_string());
            args.push("--audio-format".to_string());
            args.push(fmt.clone());
            args.push("--audio-quality".to_string());
            args.push("0".to_string());
            args.push("--add-metadata".to_string());

            if req.embed_thumbnail && matches!(fmt.as_str(), "mp3" | "m4a" | "opus" | "flac") {
                args.push("--embed-thumbnail".to_string());
            }
        }
        DownloadMode::VideoOnly => {
            let container = req
                .video_container
                .as_deref()
                .unwrap_or("mp4")
                .to_ascii_lowercase();
            let selector = match req.max_height {
                Some(h) => format!(
                    "bestvideo[height<={h}][ext=mp4]/bestvideo[height<={h}]/bestvideo"
                ),
                None => "bestvideo[ext=mp4]/bestvideo".to_string(),
            };
            args.push("-f".to_string());
            args.push(selector);
            args.push("--remux-video".to_string());
            args.push(container);
            args.push("--postprocessor-args".to_string());
            args.push("ffmpeg:-an".to_string());
        }
        DownloadMode::LiveStream => {
            let selector = match req.max_height {
                Some(h) => format!("bestvideo[height<={h}]+bestaudio/best[height<={h}]/best"),
                None => "bestvideo+bestaudio/best".to_string(),
            };
            args.push("-f".to_string());
            args.push(selector);
            if req.live_from_start {
                args.push("--live-from-start".to_string());
            }
            args.push("--merge-output-format".to_string());
            args.push("mp4".to_string());
            args.push("--postprocessor-args".to_string());
            args.push("Merger+ffmpeg:-c:v copy -c:a aac -b:a 192k -movflags +faststart".to_string());
        }
    }

    args.push(req.url.clone());
    args
}

#[cfg(test)]
pub fn build_yt_dlp_args(
    req: &DownloadRequest,
    ffmpeg_location: Option<&str>,
) -> Vec<String> {
    build_yt_dlp_args_with_cookies(req, ffmpeg_location, None)
}

fn is_missing_metric(val: &str) -> bool {
    let lower = val.trim().to_ascii_lowercase();
    lower.is_empty()
        || lower == "na"
        || lower == "n/a"
        || lower == "none"
        || lower == "unknown"
        || lower == "unknown eta"
}

pub fn format_eta_seconds(secs: f64) -> String {
    if !secs.is_finite() || secs < 0.0 {
        return "Calculating...".to_string();
    }
    let total = secs.round() as u64;
    let hrs = total / 3600;
    let mins = (total % 3600) / 60;
    let rem = total % 60;
    if hrs > 0 {
        format!("{hrs}:{mins:02}:{rem:02}")
    } else {
        format!("{mins:02}:{rem:02}")
    }
}

fn resolve_display_eta(raw_eta: &str, mapped_pct: f64, started_at: Instant) -> String {
    if !is_missing_metric(raw_eta) {
        return raw_eta.trim().to_string();
    }
    let elapsed = started_at.elapsed().as_secs_f64();
    if (2.0..99.5).contains(&mapped_pct) && elapsed >= 0.5 {
        let remaining = elapsed * ((100.0 - mapped_pct) / mapped_pct);
        return format_eta_seconds(remaining);
    }
    "Calculating...".to_string()
}

fn resolve_display_speed(raw_speed: &str) -> String {
    if !is_missing_metric(raw_speed) {
        return raw_speed.trim().to_string();
    }
    "Downloading".to_string()
}

pub fn parse_progress_line(line: &str) -> Option<(f64, String, String, String)> {
    let trimmed = line.trim();
    if let Some(payload) = trimmed.strip_prefix("TP_PROGRESS|") {
        let parts: Vec<&str> = payload.split('|').collect();
        if parts.len() < 4 {
            return None;
        }
        let pct_clean = parts[0].trim().trim_end_matches('%').trim();
        let percent = pct_clean.parse::<f64>().unwrap_or(0.0).clamp(0.0, 100.0);
        let speed = parts[1].trim().to_string();
        let eta = parts[2].trim().to_string();
        let status = parts[3].trim().to_string();
        return Some((percent, speed, eta, status));
    }

    // Fallback for standard yt-dlp `[download]  42.5% of ...` lines
    if let Some(rest) = trimmed.strip_prefix("[download]") {
        let pct_token = rest.split_whitespace().find(|tok| tok.ends_with('%'))?;
        let percent = pct_token
            .trim_end_matches('%')
            .parse::<f64>()
            .ok()?
            .clamp(0.0, 100.0);
        return Some((percent, "Downloading".to_string(), "".to_string(), "downloading".to_string()));
    }

    None
}

fn extract_bracket_id(text: &str) -> Option<String> {
    let start = text.rfind('[')?;
    let rest = &text[start + 1..];
    let end = rest.find(']')?;
    let id = rest[..end].trim();
    if id.len() >= 4 && id.len() <= 32 {
        Some(format!("[{id}]"))
    } else {
        None
    }
}

/// Verifies `reported` exists on disk; if yt-dlp printed a mismatched path or postprocessor renamed it,
/// locates the actual newly created file in `out_dir`.
pub fn resolve_existing_downloaded_file(
    out_dir: &Path,
    reported: Option<&str>,
    req: &DownloadRequest,
    started_wall: SystemTime,
) -> Option<String> {
    if let Some(raw) = reported {
        let p = PathBuf::from(raw.trim().trim_matches('"'));
        if p.is_file() {
            return Some(p.to_string_lossy().to_string());
        }
    }

    let expected_ext = target_extension(req);
    let id_token = reported.and_then(extract_bracket_id);
    let cutoff = started_wall.checked_sub(Duration::from_secs(3)).unwrap_or(started_wall);

    let mut best_match: Option<(bool, SystemTime, PathBuf)> = None;
    let entries = std::fs::read_dir(out_dir).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
        if name.ends_with(".part") || name.ends_with(".ytdl") {
            continue;
        }
        let ext_ok = path
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.eq_ignore_ascii_case(&expected_ext))
            .unwrap_or(false);
        let modified = entry
            .metadata()
            .and_then(|m| m.modified())
            .unwrap_or(SystemTime::UNIX_EPOCH);

        let id_match = id_token
            .as_deref()
            .map(|tok| name.contains(tok))
            .unwrap_or(false);

        if id_match || (ext_ok && modified >= cutoff) {
            let candidate = (id_match && ext_ok, modified, path);
            let replace = match &best_match {
                None => true,
                Some((best_strong, best_time, _)) => {
                    (candidate.0, candidate.1) > (*best_strong, *best_time)
                }
            };
            if replace {
                best_match = Some(candidate);
            }
        }
    }

    best_match.map(|(_, _, p)| p.to_string_lossy().to_string())
}

/// Emits progress and completion; the caller reports an `Err` to the UI as the failed event.
pub async fn run_download_job(
    app: AppHandle,
    manager: Arc<DownloadManager>,
    req: DownloadRequest,
) -> Result<(), String> {
    let yt_dlp = resolve_binary("yt-dlp")
        .ok_or_else(|| "yt-dlp binary not found. Please install yt-dlp.".to_string())?;
    let ffmpeg = resolve_binary("ffmpeg");

    if ffmpeg.is_none()
        && matches!(
            req.mode,
            DownloadMode::VideoWithAudio | DownloadMode::AudioOnly | DownloadMode::VideoOnly
        )
    {
        return Err(
            "FFmpeg is required to guarantee complete audio/video muxing and audio conversion. Please install FFmpeg."
                .to_string(),
        );
    }

    let out_dir = PathBuf::from(&req.output_dir);
    std::fs::create_dir_all(&out_dir)
        .map_err(|e| format!("Failed to prepare output directory: {e}"))?;

    let ffmpeg_loc_str = ffmpeg
        .as_ref()
        .and_then(|p| p.parent())
        .map(|d| d.to_string_lossy().to_string());

    let lower_url = req.url.to_ascii_lowercase();
    // Use a disposable snapshot so yt-dlp cannot strip auth cookies from the master jar.
    let _temp_yt_cookies = if lower_url.contains("youtube.com") || lower_url.contains("youtu.be") {
        crate::youtube::session::create_temp_cookie_snapshot()
    } else {
        None
    };

    let args = build_yt_dlp_args_with_cookies(
        &req,
        ffmpeg_loc_str.as_deref(),
        _temp_yt_cookies.as_ref().map(|t| t.path()),
    );

    let _ = app.emit(
        "download-progress",
        DownloadProgressEvent {
            job_id: req.job_id.clone(),
            status: "starting".to_string(),
            percent: 0.0,
            speed: "Preparing".to_string(),
            eta: "".to_string(),
            file_path: None,
            message: Some("Initializing download engine".to_string()),
        },
    );

    let mut cmd = Command::new(yt_dlp);
    cmd.args(&args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    configure_background_command(&mut cmd);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to spawn yt-dlp process: {e}"))?;

    if let Some(pid) = child.id() {
        manager.register_pid(&req.job_id, pid).await;
    }

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "Failed to attach stdout pipe".to_string())?;
    let stderr = child
        .stderr
        .take()
        .ok_or_else(|| "Failed to attach stderr pipe".to_string())?;

    let app_for_stdout = app.clone();
    let job_id_stdout = req.job_id.clone();
    let is_two_stream = matches!(req.mode, DownloadMode::VideoWithAudio);
    let started_at = Instant::now();
    let started_wall = SystemTime::now();
    let stream_state = Arc::new(Mutex::new((0u8, 0.0f64))); // (stream_index, last_raw_pct)
    let stream_state_stdout = Arc::clone(&stream_state);

    let emit_progress = move |app_handle: &AppHandle,
                              job_id: &str,
                              raw_pct: f64,
                              speed: String,
                              eta: String,
                              _status: &str,
                              stream_idx: u8,
                              two_stream: bool| {
        let mapped_pct = if two_stream {
            if stream_idx == 0 {
                (raw_pct * 0.80).clamp(0.0, 80.0)
            } else {
                (80.0 + raw_pct * 0.16).clamp(80.0, 96.0)
            }
        } else {
            raw_pct.clamp(0.0, 98.0)
        };
        let display_speed = resolve_display_speed(&speed);
        let display_eta = resolve_display_eta(&eta, mapped_pct, started_at);
        let _ = app_handle.emit(
            "download-progress",
            DownloadProgressEvent {
                job_id: job_id.to_string(),
                status: "downloading".to_string(),
                percent: mapped_pct,
                speed: display_speed,
                eta: display_eta,
                file_path: None,
                message: None,
            },
        );
    };

    let stdout_task = tokio::spawn(async move {
        let mut reader = BufReader::new(stdout);
        let mut buf = Vec::new();
        let mut final_file: Option<String> = None;

        loop {
            buf.clear();
            match reader.read_until(b'\n', &mut buf).await {
                Ok(0) | Err(_) => break,
                Ok(_) => {}
            }
            let line = String::from_utf8_lossy(&buf);
            if let Some(path) = line.trim().strip_prefix("TP_FILEPATH|") {
                let cleaned = path.trim();
                if !cleaned.is_empty() {
                    final_file = Some(cleaned.to_string());
                }
            } else if let Some((percent, speed, eta, st)) = parse_progress_line(&line) {
                let mut guard = stream_state_stdout.lock().await;
                if is_two_stream && guard.0 == 0 && guard.1 >= 95.0 && percent < 20.0 {
                    guard.0 = 1;
                }
                guard.1 = percent;
                let idx = guard.0;
                drop(guard);
                emit_progress(&app_for_stdout, &job_id_stdout, percent, speed, eta, &st, idx, is_two_stream);
            } else if line.contains("[Merger]") || line.contains("[ExtractAudio]") {
                let _ = app_for_stdout.emit(
                    "download-progress",
                    DownloadProgressEvent {
                        job_id: job_id_stdout.clone(),
                        status: "processing".to_string(),
                        percent: 97.0,
                        speed: "Combining audio & video".to_string(),
                        eta: "Almost done".to_string(),
                        file_path: None,
                        message: Some("Combining audio and video streams".to_string()),
                    },
                );
            }
        }
        final_file
    });

    let app_for_stderr = app.clone();
    let job_id_stderr = req.job_id.clone();
    let stream_state_stderr = Arc::clone(&stream_state);

    let stderr_task = tokio::spawn(async move {
        let mut reader = BufReader::new(stderr);
        let mut buf = Vec::new();
        let mut last_err = String::new();
        loop {
            buf.clear();
            match reader.read_until(b'\n', &mut buf).await {
                Ok(0) | Err(_) => break,
                Ok(_) => {}
            }
            let line = String::from_utf8_lossy(&buf);
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            if let Some((percent, speed, eta, st)) = parse_progress_line(trimmed) {
                let mut guard = stream_state_stderr.lock().await;
                if is_two_stream && guard.0 == 0 && guard.1 >= 95.0 && percent < 20.0 {
                    guard.0 = 1;
                }
                guard.1 = percent;
                let idx = guard.0;
                drop(guard);
                let mapped_pct = if is_two_stream {
                    if idx == 0 {
                        (percent * 0.80).clamp(0.0, 80.0)
                    } else {
                        (80.0 + percent * 0.16).clamp(80.0, 96.0)
                    }
                } else {
                    percent.clamp(0.0, 98.0)
                };
                let display_speed = resolve_display_speed(&speed);
                let display_eta = resolve_display_eta(&eta, mapped_pct, started_at);
                let _ = app_for_stderr.emit(
                    "download-progress",
                    DownloadProgressEvent {
                        job_id: job_id_stderr.clone(),
                        status: "downloading".to_string(),
                        percent: mapped_pct,
                        speed: display_speed,
                        eta: display_eta,
                        file_path: None,
                        message: if st == "finished" && is_two_stream && idx == 0 {
                            Some("Downloading audio track".to_string())
                        } else {
                            None
                        },
                    },
                );
            } else if trimmed.contains("[Merger]") || trimmed.contains("[ExtractAudio]") {
                let _ = app_for_stderr.emit(
                    "download-progress",
                    DownloadProgressEvent {
                        job_id: job_id_stderr.clone(),
                        status: "processing".to_string(),
                        percent: 97.0,
                        speed: "Combining audio & video".to_string(),
                        eta: "Almost done".to_string(),
                        file_path: None,
                        message: Some("Combining audio and video streams".to_string()),
                    },
                );
            } else if !trimmed.starts_with("[download]") && !trimmed.starts_with("[youtube]") {
                last_err = trimmed.to_string();
            }
        }
        last_err
    });

    let status = child
        .wait()
        .await
        .map_err(|e| format!("Failed awaiting yt-dlp exit: {e}"))?;

    manager.unregister_pid(&req.job_id).await;

    let reported_file = stdout_task.await.unwrap_or(None);
    let final_file =
        resolve_existing_downloaded_file(&out_dir, reported_file.as_deref(), &req, started_wall)
            .or(reported_file);
    let last_stderr = stderr_task.await.unwrap_or_default();

    if status.success() {
        let _ = app.emit(
            "download-progress",
            DownloadProgressEvent {
                job_id: req.job_id,
                status: "completed".to_string(),
                percent: 100.0,
                speed: "Complete".to_string(),
                eta: "00:00".to_string(),
                file_path: final_file,
                message: Some("Saved cleanly".to_string()),
            },
        );
        Ok(())
    } else {
        let msg = if last_stderr.is_empty() {
            "Download stopped or interrupted.".to_string()
        } else {
            last_stderr
        };
        Err(msg)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_request(mode: DownloadMode) -> DownloadRequest {
        DownloadRequest {
            job_id: "job-1".to_string(),
            url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ".to_string(),
            title: "Sample".to_string(),
            mode,
            max_height: Some(1080),
            audio_format: Some("mp3".to_string()),
            video_container: Some("mp4".to_string()),
            output_dir: "C:/Downloads/OmniSave".to_string(),
            live_from_start: true,
            embed_thumbnail: true,
        }
    }

    #[test]
    fn video_with_audio_always_merges_audio_and_video() {
        let args = build_yt_dlp_args(&sample_request(DownloadMode::VideoWithAudio), Some("C:/ffmpeg"));
        let joined = args.join(" ");
        assert!(joined.contains("--progress"));
        assert!(joined.contains("bestvideo[height<=1080][vcodec^=avc1]+bestaudio[ext=m4a]"));
        assert!(joined.contains("--merge-output-format mp4"));
        assert!(joined.contains("Merger+ffmpeg:-c:v copy -c:a aac -b:a 192k -movflags +faststart"));
        assert!(joined.contains("--ffmpeg-location C:/ffmpeg"));
    }

    #[test]
    fn audio_only_extracts_selected_format_with_thumbnail() {
        let args = build_yt_dlp_args(&sample_request(DownloadMode::AudioOnly), None);
        let joined = args.join(" ");
        assert!(joined.contains("-x --audio-format mp3"));
        assert!(joined.contains("--embed-thumbnail"));
    }

    #[test]
    fn video_only_strips_audio_track() {
        let args = build_yt_dlp_args(&sample_request(DownloadMode::VideoOnly), None);
        let joined = args.join(" ");
        assert!(joined.contains("bestvideo[height<=1080]"));
        assert!(joined.contains("ffmpeg:-an"));
    }

    #[test]
    fn parses_progress_template_line() {
        let parsed = parse_progress_line("TP_PROGRESS| 42.5%| 5.20MiB/s| 00:12|downloading");
        let (pct, speed, eta, status) = parsed.expect("should parse progress");
        assert!((pct - 42.5).abs() < 0.01);
        assert_eq!(speed, "5.20MiB/s");
        assert_eq!(eta, "00:12");
        assert_eq!(status, "downloading");
    }

    #[test]
    fn pinterest_files_are_named_after_the_pin_title() {
        let mut req = sample_request(DownloadMode::VideoWithAudio);
        req.url = "https://v1.pinimg.com/videos/mc/720p/a.mp4".to_string();
        req.title = "50% off: $HOME ideas".to_string();
        assert!(build_unique_output_template(&req).starts_with("50_ off_ _HOME ideas [%(id)s] "));
    }

    #[test]
    fn unique_output_template_avoids_existing_file_collision() {
        let temp_dir = std::env::temp_dir().join("tubepulse_collision_test");
        let _ = std::fs::remove_dir_all(&temp_dir);
        std::fs::create_dir_all(&temp_dir).unwrap();
        std::fs::write(temp_dir.join("My Video [abc123] 1080p.mp4"), b"dummy").unwrap();

        let mut req = sample_request(DownloadMode::VideoWithAudio);
        req.output_dir = temp_dir.to_string_lossy().to_string();
        let template = build_unique_output_template(&req);
        assert!(template.contains("1080p (2).%(ext)s"));

        let _ = std::fs::remove_dir_all(&temp_dir);
    }
}
