# Changelog

All notable changes to **OmniSave** are documented in this file.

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
