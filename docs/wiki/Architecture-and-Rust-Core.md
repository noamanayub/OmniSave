# Architecture and Rust Core

OmniSave follows the **"Thin UI, Thick Rust Core, External Media Engine"** pattern:

## Frontend Layer (`src/`)
- **React 19 + TypeScript + Tailwind CSS v4**: Handles layout, theme state (Light Mode blue accent / Dark Mode black-white-red), media preview controls, and real-time download queue rendering.
- **Tauri IPC Bridge (`src/shared/services/tauriBridge.ts`)**: Communicates asynchronously with Rust commands and listens to `download-progress` events.

## Native Rust Core (`src-tauri/src/`)
- **Metadata Extractor (`youtube/extractor.rs`)**: Runs `yt-dlp --dump-single-json` without spawning a shell (using Windows `CREATE_NO_WINDOW`) to extract available MP4 resolutions, audio streams, thumbnails, and channel DP/banner URLs.
- **Download Orchestrator (`shared/downloader.rs`)**:
  - Guarantees synchronized audio in MP4 downloads via FFmpeg (`-c:v copy -c:a aac -b:a 192k -movflags +faststart`).
  - Streams live progress from both `stdout` and `stderr`, computes elapsed-time ETA when `yt-dlp` reports `NA`, and creates collision-free filenames (`720p`, `720p (2)`, `NoAudio`, `MP3`, `Live`).
- **Native Image Converter (`shared/image_assets.rs`)**: Downloads and converts thumbnails, channel DPs, and banners in Rust using the `image` crate (JPG, PNG, WEBP, AVIF).
- **Local File Authorization (`commands.rs`)**: `prepare_local_playback` verifies file existence on disk and authorizes the exact path in Tauri's `asset_protocol_scope()` before playing local files inside the app.
- **Offline AI Host (`offline_models/ai_runtime.rs`)**: Defines the `OfflineModelEngine` trait and `LocalModelRegistry` ready for `whisper-rs`, `candle`, and `ort` (ONNX Runtime) models.
