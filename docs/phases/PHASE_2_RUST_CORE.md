# Phase 2: Rust Media Core, Download Engine, and Offline AI Hook

## Goals
Build the high-performance asynchronous Rust backend inside `src-tauri/src/`:

1. **`models.rs`**: Strongly typed structs for:
   - `MediaInfo` (id, title, channel name, channel URL, duration, is_live, is_short, media_type, direct preview video URL, direct preview audio URL, thumbnail URLs, channel avatar DP URL, channel banner URL, available video+audio formats, audio-only formats, video-only formats).
   - `DownloadRequest` (url, mode, quality/format_id, container/audio_format, image_format, output_dir, live_from_start, embed_thumbnail).
   - `DownloadProgressEvent` (job_id, status, percent, speed, eta, file_path, message).
2. **`binaries.rs`**: Smart resolution for `yt-dlp` and `ffmpeg` (checks app data directory, WinGet links, and system PATH) plus version diagnostics.
3. **`extractor.rs`**:
   - URL classification (YouTube Long, Shorts, Live, Channel).
   - Non-blocking `yt-dlp --dump-single-json` execution with `CREATE_NO_WINDOW` on Windows.
   - Channel metadata fetcher to reliably resolve full-resolution Channel Profile Picture (DP) and Channel Banner URLs even when given a video URL.
4. **`downloader.rs`**:
   - Mode-strict download execution:
     - **Video + Audio (MP4 / Music)**: `-f "bestvideo[height<=H]+bestaudio/best"` with `--merge-output-format mp4` and FFmpeg muxing guaranteed so every downloaded video has complete audio.
     - **Audio Only**: `-x --audio-format <mp3|m4a|opus|wav|flac> --audio-quality 0 --embed-thumbnail --add-metadata`.
     - **Video Without Audio**: `-f "bestvideo[height<=H]/bestvideo"` remuxed with FFmpeg `-an` to guarantee zero audio track.
     - **Live Streams**: Supports `--live-from-start` and graceful cancellation via process handle map.
   - Real-time stdout line parser emitting `download-progress` events to the frontend.
5. **`image_assets.rs`**:
   - Downloads thumbnail, channel DP, or channel banner via `reqwest` and converts natively in Rust (using the `image` crate) into JPG, PNG, WEBP, or AVIF without external dependencies.
6. **`ai_runtime.rs`**:
   - Clean, extensible Rust trait (`OfflineModelEngine`) and `models/` storage manager ready for future `candle`, `ort` (ONNX), or `whisper-rs` offline model integration.

## Acceptance Criteria
- Unit tests in Rust pass (`cargo test`) covering URL classification, format argument generation for every mode, and progress line parsing.
- `cargo clippy --all-targets` reports zero warnings/errors.
