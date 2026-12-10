# Phase 3: Apple-Grade YouTube-Branded Desktop UI and Media Players

## Goals
Build the complete frontend inside `src/` following `docs/DESIGN_SYSTEM.md` and `docs/DONT_DO.md`:

1. **Three-Column Frosted Glass Shell**:
   - Left Navigation Sidebar with TubePulse brand logo, flush-left YouTube Red active pill (`Home / Studio`, `Video & Shorts`, `Audio & Music`, `Thumbnails & Art`, `Downloads`, `Offline AI Ready`, `Settings`), and Light/Dark theme toggle.
   - Center Workspace with pill URL input bar (paste button, instant inspect/load, drag-and-drop URL support), clean mode selector tabs, Media Preview Stage, and Format/Quality Download Cards.
   - Right Panel with Active & Recent Downloads queue (live progress bars, open-in-folder action, play-in-app action) and bottom-right **Floating Glassmorphic Media Player Card**.
2. **Built-in Media Players and Viewers**:
   - **VideoPlayer**: Custom HTML5 video player supporting resolved stream URLs and local downloaded files (`convertFileSrc`), YouTube Red seek bar, play/pause, skip 10s, volume, playback speed, Shorts/Landscape aspect handling, PiP, and Fullscreen.
   - **AudioPlayer**: Dedicated audio playback with animated waveform bars, cover artwork, scrub bar, volume, and seamless sync with the bottom-right floating glass card.
   - **ImagePreviewer**: Interactive viewer for Video Thumbnails, Channel Profile DP, and Channel Banner with zoom controls, lightbox expand, dimensions display, format selector (JPG, PNG, WEBP, AVIF), and one-click Download button.
3. **Mode-Driven Download Controls**:
   - Selecting **Video + Audio (MP4)** shows all available MP4 resolutions (2160p 4K, 1440p, 1080p, 720p, 480p, 360p) with codec/size info and guarantees muxed audio.
   - Selecting **Music / Audio** shows MP3, M4A, OPUS, WAV, FLAC options with bitrate and embedded artwork toggle.
   - Selecting **Video Without Audio** shows silent video resolutions clearly labeled.
   - Selecting **Live Stream** shows Live DVR ("From Start") option and active recording stop control.
   - Selecting **Thumbnails / Channel Art** shows Thumbnail, Channel DP, and Channel Banner cards with instant preview and format download.

## Acceptance Criteria
- Strict adherence to `docs/DONT_DO.md`: zero em dashes, zero decorative dots/circles with text, zero lines attached to images/text, zero emoji icons.
- `pnpm exec tsc --noEmit` and `pnpm run build` succeed cleanly.
