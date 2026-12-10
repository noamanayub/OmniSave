# OmniSave Public Roadmap

This roadmap tracks completed milestones and upcoming features. Contributors are welcome to claim any open item by opening an issue or pull request.

## v1.0 (Released)
- Native Rust + Tauri v2 desktop application architecture.
- Full YouTube Studio: Long videos, Shorts, Live streams (DVR), Audio extraction (MP3, M4A, OPUS, WAV, FLAC), Silent video-only mode, Thumbnails, Channel DP, and Channel Banner downloads (JPG, PNG, WEBP, AVIF).
- Guaranteed FFmpeg AAC audio muxing (`-c:v copy -c:a aac -b:a 192k -movflags +faststart`).
- Built-in Video Player (online preview + local downloaded playback), Audio Player with waveform, and Image Lightbox Viewer.
- Collision-free filenames, real-time progress and calculated ETA, Light/Dark studio themes, and smooth UI animations.
- Automated CI, Windows desktop release builds, and PR Security & Rules Bot.

## v1.1 (Multi-Platform Expansion)
- TikTok video and audio studio (`src/features/tiktok/`, `src-tauri/src/tiktok/`).
- Instagram Reels, posts, and profile art downloader (`src/features/instagram/`).
- X / Twitter video and media downloader (`src/features/x-twitter/`).
- Playlist and batch queue downloading with pause/resume support.

## v1.2 (More Platforms & Cross-Platform Builds)
- LinkedIn, Reddit, Twitch clips/VODs, Vimeo, Facebook, and Pinterest integrations.
- macOS (`.dmg`) and Linux (`.AppImage` / `.deb`) automated GitHub Release builds.
- Built-in `yt-dlp` one-click updater inside Settings.

## v2.0 (Offline Local AI Studio)
- **Whisper Offline Subtitles** (`whisper-rs`): Generate local `.srt` / `.vtt` captions and transcripts with zero cloud calls.
- **Candle Local Summarizer** (pure Rust): Generate chapters, key takeaways, and study notes from downloaded videos locally.
- **ONNX Vocal & Music Separator** (`ort` crate): Separate vocals and instrumentals directly on GPU/CPU.
