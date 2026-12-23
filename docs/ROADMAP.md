# OmniSave Public Roadmap

This roadmap tracks completed milestones and upcoming features. Contributors are welcome to claim any open item by opening an issue or pull request.

## v1.0 (Released)
- Native Rust + Tauri v2 desktop application architecture.
- Full YouTube Studio: Long videos, Shorts, Live streams (DVR), Audio extraction (MP3, M4A, OPUS, WAV, FLAC), Silent video-only mode, Thumbnails, Channel DP, and Channel Banner downloads (JPG, PNG, WEBP, AVIF).
- Guaranteed FFmpeg AAC audio muxing (`-c:v copy -c:a aac -b:a 192k -movflags +faststart`).
- Built-in Video Player (online preview + local downloaded playback), Audio Player with waveform, and Image Lightbox Viewer.
- Collision-free filenames, real-time progress and calculated ETA, Light/Dark studio themes, and smooth UI animations.
- Automated CI, Windows desktop release builds, and PR Security & Rules Bot.

## v1.1 (Instagram Studio & Core Upgrades, Released)
- Full **Instagram Studio** (`src/features/instagram/`, `src-tauri/src/instagram/`): Reels + Reel Cover downloads, single and carousel Posts, Captions (copy / `.txt`), Profile DP, complete multi-line Bio, business Bio Links, public emails/phones, Live Stories, and Highlights.
- Direct **in-app Instagram Login** with local session cookies for accessing Stories, Highlights, and private accounts you follow.
- Shared `UrlSearchBar` and colored Venom `PageTabs` consistency across platforms, automatic local preview caching in `VideoPlayer`, UTF-8 `yt-dlp` playback recovery, and **Lenis** smooth scrolling.

## v1.2 (Multi-Platform Expansion & Cross-Platform Builds)
- **Pinterest Studio** (done): video and idea pins, images, GIFs, captions, boards, profiles and in-app login (`src/features/pinterest/`, `src-tauri/src/pinterest/`).
- **File Tools** (done): compressor, PDF converter, organizer, editor, protection and smart PDF tools (`src/features/file-tools/`, `src-tauri/src/file_tools.rs`).
- TikTok video and audio studio (`src/features/tiktok/`, `src-tauri/src/tiktok/`).
- X (Twitter), Facebook, Snapchat, LinkedIn, Reddit, Twitch, Vimeo, Threads, and Dailymotion studios.
- Playlist and batch queue downloading with pause/resume support.
- macOS (`.dmg`) and Linux (`.AppImage` / `.deb`) automated GitHub Release builds.
- Built-in `yt-dlp` one-click updater inside Settings.

## v2.0 (Offline Local AI Studio)
- **Whisper Offline Subtitles** (`whisper-rs`): Generate local `.srt` / `.vtt` captions and transcripts with zero cloud calls.
- **Candle Local Summarizer** (pure Rust): Generate chapters, key takeaways, and study notes from downloaded videos locally.
- **ONNX Vocal & Music Separator** (`ort` crate): Separate vocals and instrumentals directly on GPU/CPU.
