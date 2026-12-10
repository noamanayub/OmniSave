# DO NOT DO Rules (Mandatory AI and Engineering Guardrails)

Read this file before writing any code, UI copy, documentation, or design assets in this project. Every rule below is mandatory and non-negotiable.

## 1. Typography and Text Rules

1. Never use em dashes or en dashes anywhere in UI text, labels, tooltips, comments, documentation, or responses. Use commas, colons, periods, or parentheses instead.
2. Never place decorative Unicode circles, dots, bullets, squares, diamonds, stars, or line characters next to text (for example: no bullet dots between metadata items, no colored status dots beside names, no dot indicators under tabs, no decorative dashes or vertical pipes beside labels). Use clean whitespace, padding, and typographic hierarchy instead.
3. Never draw decorative horizontal or vertical lines attached to images, cards, or text (no underlines below images, no divider bars beside/above/below image captions or thumbnails, no decorative accent lines next to headings). Use soft surface elevation, spacing, and rounded card containers to separate sections cleanly.

## 2. Icon and Visual Asset Rules

1. Never use emoji characters as icons, buttons, badges, or status markers anywhere in the desktop app or docs.
2. Always use crisp, uniform vector icons (Lucide React icons with consistent stroke width `1.75` or custom minimal geometric SVGs).
3. Keep the custom app logo iconic, bold, and simple in the tradition of YouTube, Netflix, TikTok, Instagram, and LinkedIn: clean geometry, instant legibility at 16px and 512px, anchored in YouTube brand colors (`#FF0000`, `#FFFFFF`, `#0F0F0F`).

## 3. Media Download Integrity Rules

1. Never deliver an incomplete or silent video file when the user selects a video-with-audio mode (such as MP4 Video or Music Video). Because YouTube serves 1080p, 1440p, 4K, and 8K video and audio as separate DASH streams, the Rust backend must always mux video and audio via FFmpeg into a complete, playable container.
2. Never mix up download modes:
   - **Video + Audio (MP4 / Music Video)**: Must include both video and audio streams, muxed completely.
   - **Audio Only (MP3, M4A, OPUS, WAV, FLAC)**: Must extract clean audio with optional embedded cover art and metadata.
   - **Video Only (No Audio)**: Must strip audio cleanly (`-an` / video-only stream) as explicitly requested.
   - **Live Streams**: Must support active live streams (DVR from start or live capture) and archived live streams.
   - **Thumbnails**: Must allow previewing and downloading in multiple formats (JPG, PNG, WEBP, AVIF).
   - **Channel Assets**: Must allow previewing and downloading YouTube channel profile picture (DP/avatar) and channel banner in full resolution and chosen image format.
3. Never spawn `yt-dlp` or `ffmpeg` through a system shell (`cmd /C` or `sh -c`). Always use direct argument arrays via `tokio::process::Command` with Windows `CREATE_NO_WINDOW` (`0x08000000`) to prevent shell injection and command prompt popups.

## 4. Security, Performance, and Verification Rules

1. Never install deprecated packages, unmaintained crates, or library versions with known high or critical CVEs.
2. Never block the UI thread with synchronous media extraction, image conversion, or future offline AI inference. Run all heavy work asynchronously in Rust via Tokio or `spawn_blocking`.
3. Never claim a build, test, or feature works without running real verification commands (`cargo check`, `cargo clippy`, `cargo test`, `tsc --noEmit`, `vite build`) after the final edit.

## 5. Unified Social Media Platform Studio Architecture (Mandatory)

Every social media platform module in OmniSave (YouTube, Instagram, TikTok, X/Twitter, Facebook, LinkedIn, Reddit, Twitch, Vimeo, Pinterest, Snapchat, Threads, Dailymotion) must follow the exact same layout and interaction standard established by YouTube and Instagram:

1. **Top Header**: Venom liquid-ink animated `PageTabs` for platform modes plus the compact Save Folder button on a single line.
2. **Center Workspace**: Search/link input bar plus pure visual media preview (`VideoPlayer`, `AudioPlayer`, `ImageViewer`, caption/post grid, or interactive empty-state showcase card). Never duplicate download buttons inside the center media player.
3. **Right Sidebar (`<Platform>OptionsPanel.tsx`)**: Profile/media info card at top, a single primary black animated Download button (adapting to the active top filter tab with arrow progress, Success, Failed, party confetti on success, and glitch effect on failure), Venom-animated format/quality/options cards filtered by the active tab, and **Download Activity** underneath.
4. **Public Profile Metadata Extraction**: Whenever a platform exposes public profile data (DP, banner, bio, external links, public emails, public phone numbers, stats), extract and present them cleanly with one-click Copy and Save actions.
5. **No Duplicate Controls on Any Page**: Every action or feature on a page (such as Sign in / Sign out, Download, Copy, Paste, Refresh, or Format selection) must appear exactly once in its single right position (keep account login, primary download, and option controls in the right sidebar). Never repeat the same working button or card in both the center workspace and the right sidebar, or across multiple cards on the same page.
6. **Reuse Shared UI Components & Consistent Top Filters**: Never re-build or duplicate UI patterns that already exist as shared components. Every platform studio must reuse the shared `PageTabs`, `UrlSearchBar`, `VenomOptionGroup`, `VideoPlayer`, `AudioPlayer`, `ImageViewer`, and `DownloadsPanel` components, and every platform's top `PageTabs` must use the same colored Venom liquid-ink pill styling, concise single-line labels, and fixed `UrlSearchBar` placement established by YouTube Studio.
