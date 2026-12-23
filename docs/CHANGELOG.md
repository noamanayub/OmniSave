# Changelog

All notable changes to **OmniSave** are documented in this file.

## [Unreleased]

### Added
- **Pinterest Studio** supporting video pins, multi-page idea pins, original images, animated GIFs, captions (copy and `.txt` export), whole boards, click-to-play previews inside boards, profile DP, cover and bio, plus in-app Pinterest Login for secret boards.
- **File Tools** sidebar group with six pages: Compressor (PDF, image, video with a percentage slider), PDF Converter (PDF to Word, PowerPoint, Excel, JPG, PNG, WEBP, Markdown and PDF/A; images, scans, Office files and web pages to PDF), Organize PDF (merge, split, organize, rotate), Edit PDF (edit, sign, watermark, page numbers, crop, redact, forms), Protect & Repair, and Smart PDF (OCR, compare, summarize, translate). Results show their size first and are saved only when you press Download.
- **Tools & AI Models** in Settings: shows which optional tools each feature needs, detects the system and memory, recommends an AI model, and gives an install script for Windows, macOS or Linux. Features whose tools are missing explain what to add instead of failing.
- **Sidebar** settings: checkboxes per category and feature to show or hide them.

### Changed
- The Instagram start screen now shows one panel per tab in Instagram's colors, and clicking a panel opens its tab. Pinterest shows a headline for the open tab, framed by a wall of art-print pins.
- The Instagram download button, login card, image format picker, text actions and media grid are now shared components.

### Fixed
- Downloads that cannot start (for example when `yt-dlp` or FFmpeg is missing) now show as failed instead of staying on "Starting".

## [1.1.0] - 2026-12-10

### Added
- Full **Instagram Studio** supporting Reels (with Reel Cover image preview and JPG/PNG/WEBP/AVIF export), single and carousel Posts, Captions (copy and `.txt` export), Profile DP, complete Bio with labeled business links, public emails, phone numbers, account details, Live Stories, and Highlights.
- Direct **in-app Instagram Login** window with local Netscape session storage (`%LOCALAPPDATA%\OmniSave\sessions`) for downloading Stories, Highlights, and private accounts you follow.
- Shared `UrlSearchBar` component and consistent colored Venom `PageTabs` across YouTube and Instagram studios.
- Automatic local video preview caching (`prepare_remote_video_preview`) and thumbnail overlay in `VideoPlayer`.
- **Lenis** smooth scrolling across the sidebar, main canvas, and right panel.
- Redesigned Offline Models 3-pocket cards and unified Coming Soon hero across upcoming platforms.

### Fixed
- Forced UTF-8 stdio (`PYTHONUTF8=1`) and disk path recovery so downloaded YouTube videos with non-ASCII titles play reliably from Download Activity.
- Selected progressive combined MP4 streams for Instagram Reels when `yt-dlp` returns DASH `requested_formats` without a top-level `url`.
- Prioritized built-in Instagram session cookies over Windows-locked browser cookie databases and surfaced clear browser error guidance.

## [1.0.0] - 2026-12-10

### Added
- Native Rust and Tauri v2 desktop architecture with Tokio async download orchestration.
- YouTube Studio supporting long videos, Shorts, live streams (with DVR capture), audio extraction (MP3, M4A, OPUS, WAV, FLAC), silent video-only downloads, thumbnails, channel DP, and channel banner exports (JPG, PNG, WEBP, AVIF).
- Guaranteed FFmpeg AAC audio muxing (`-c:v copy -c:a aac -b:a 192k -movflags +faststart`) for universal MP4 audio playback.
- Collision-free automatic output filenames (`720p`, `720p (2)`, `NoAudio`, `MP3`, `Live`).
- Real-time download progress streaming (stdout + stderr parsing) with live elapsed-time ETA calculation.
- Built-in Video Player (YouTube preview + local downloaded file playback via Tauri asset protocol), Audio Player with waveform visualizer, and Image Lightbox Viewer.
- Light Mode (blue accent) and Dark Mode (inverted black/white with red accent), Venom liquid-ink option transfers, smooth inertia scrolling, party confetti celebration on download success, and glitch feedback on failure.
- Extensible Rust `LocalModelRegistry` prepared for future offline AI models (Whisper, Candle, ONNX Runtime).
