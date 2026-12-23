# OmniSave

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)
[![CI](https://github.com/noamanayub/OmniSave/actions/workflows/ci.yml/badge.svg)](https://github.com/noamanayub/OmniSave/actions/workflows/ci.yml)
[![Rust](https://img.shields.io/badge/Backend-Rust%20%2B%20Tauri%20v2-orange.svg)](src-tauri)
[![React](https://img.shields.io/badge/Frontend-React%2019%20%2B%20TypeScript-blue.svg)](src)

Fast, native desktop media studio built with **Rust**, **Tauri v2**, **React 19**, **TypeScript 7**, **Tailwind CSS v4**, and **Vite 8**. Preview, watch, listen to, and download media from **YouTube** and **Instagram** (videos, Shorts, Reels, live streams, posts, carousels, stories, highlights, high-fidelity audio, silent video, thumbnails, reel covers, profile DPs, banners, and public bio/contact info), with a native Rust backend ready for future offline AI models.

[Public Roadmap](docs/ROADMAP.md) | [Changelog](docs/CHANGELOG.md) | [Releases](https://github.com/noamanayub/OmniSave/releases) | [Contributing](CONTRIBUTING.md) | [Report a Bug](https://github.com/noamanayub/OmniSave/issues/new/choose)

## Supported Platforms

| Platform | Status | Capabilities |
| :--- | :--- | :--- |
| **YouTube** | Ready | 4K MP4 + AAC audio, Shorts, Live DVR, MP3/M4A/OPUS/WAV/FLAC, Video Only, Thumbnails, Channel DP & Banner |
| **Instagram** | Ready | Reels + Cover Image, Single & Carousel Posts, Captions (.txt / copy), Profile DP, Full Bio + Business Links/Emails/Phones, Live Stories, Highlights, In-App Instagram Login (for private accounts you follow) |
| **Pinterest** | Ready | Video Pins (MP4 + audio), Idea Pin pages, Original Images & GIFs, Captions (.txt / copy), Whole Boards, Profile DP, Cover & Bio, In-App Pinterest Login (for secret boards) |
| **File Tools** | Ready | Compress PDF, images & video, convert to and from PDF, merge, split, edit, sign, redact, protect, OCR, compare, summarize & translate. Office conversions use Microsoft Office or LibreOffice, summaries and translations use a local Ollama model |
| **TikTok, X (Twitter), Facebook, Snapchat** | Planned (v1.2) | Open for contributors (see [docs/ROADMAP.md](docs/ROADMAP.md)) |
| **LinkedIn, Reddit, Twitch, Vimeo, Threads, Dailymotion** | Planned (v1.2) | Open for contributors (see [CONTRIBUTING.md](CONTRIBUTING.md)) |
| **Offline Local AI (Whisper, Candle, ONNX)** | Host Ready (v2.0) | Extensible Rust `LocalModelRegistry` ready for local weights |

## Key Features

- **YouTube Studio**: Download long videos, Shorts, and live streams up to 4K in MP4, MKV, or WEBM. FFmpeg automatically combines video with universal 192 kbps AAC audio (`-c:v copy -c:a aac -movflags +faststart`) so every saved MP4 plays with sound across Windows, macOS, mobile, and browsers. Also supports MP3/M4A/OPUS/WAV/FLAC audio extraction, silent video (`-an`), DVR live capture (`--live-from-start`), and full-resolution Thumbnails, Channel DP, and Channel Banners (JPG, PNG, WEBP, AVIF).
- **Instagram Studio**: Preview and download Reels (with full audio and Reel Cover image in JPG/PNG/WEBP/AVIF), single and multi-item Carousel Posts, Captions (copy or save as `.txt`), Profile DP, complete multi-line Bio, business Bio Links (with titles), public emails, phone numbers, and account details.
- **Direct In-App Instagram Login**: Sign in once inside OmniSave's native login window (cookies stored locally in `%LOCALAPPDATA%\OmniSave\sessions` and never committed) to unlock Live Stories, Highlights, and private accounts that your Instagram account follows without relying on locked browser cookie databases.
- **Built-in Media Players**: Watch online previews (with automatic local preview caching when CDNs restrict direct WebView streaming) or play downloaded local files directly inside the app with custom playback controls, waveform audio player, and full-screen image lightbox.
- **Collision-Free Filenames & Real-Time Progress**: Automatic quality/mode tags and numbering (`(2)`, `(3)`) prevent overwrite clashes, paired with live percentage, speed, and calculated ETA updates.
- **Light & Dark Studio Themes**: Crisp Light Mode (blue accent) and Dark Mode (inverted black/white with red accent), Venom liquid-ink filter tabs, Lenis smooth scrolling, and fluid UI animations.
- **Offline AI Ready**: Native Rust `LocalModelRegistry` (`src-tauri/src/offline_models/ai_runtime.rs`) prepared for future local Whisper, Candle, and ONNX Runtime models with zero cloud dependencies.

## Architecture Overview

```text
+-------------------------------------------------------------------+
|  Frontend (React 19 + TypeScript 7 + Tailwind CSS v4 + Vite 8)    |
|  - Three-column desktop studio UI (YouTube & Instagram Studios)   |
|  - Shared PageTabs, UrlSearchBar, Video/Audio/Image Players       |
|  - Lenis smooth scrolling & Live Download Activity via Events     |
+---------------------------------+---------------------------------+
                                  | Tauri v2 IPC (Commands & Events)
+---------------------------------v---------------------------------+
|  Native Rust Backend (src-tauri, Tokio Async Runtime)             |
|  - YouTube & Instagram extractors, Stories/Highlights & Login     |
|  - Mode-strict download orchestrator & FFmpeg AAC muxer           |
|  - Native Rust image converter (JPG, PNG, WEBP, AVIF)             |
|  - Local file & remote preview cache + Offline AI model host      |
+-------------------------------------------------------------------+
```

## Prerequisites (What You Need to Install)

Install the following tools before compiling and running the project on Windows:

1. **Node.js (v20 LTS or newer)** and **pnpm**:
   ```powershell
   winget install --id OpenJS.NodeJS.LTS -e
   npm install -g pnpm
   ```

2. **Rust Toolchain (`rustc` and `cargo`)**:
   - Recommended via Rustup: download and run `rustup-init.exe` from https://rustup.rs/ and select the default stable MSVC toolchain (`x86_64-pc-windows-msvc`).
   - Or via WinGet (standalone MSVC installer):
     ```powershell
     winget install --id Rustlang.Rust.MSVC -e
     ```

3. **Microsoft C++ Build Tools (Windows MSVC Linker)** and **WebView2**:
   - Install Visual Studio Build Tools with the **Desktop development with C++** workload (includes MSVC and Windows SDK).
   - Windows 10/11 includes Microsoft Edge WebView2 Runtime by default.

4. **Media Engine Binaries (`yt-dlp` and `FFmpeg`)**:
   ```powershell
   winget install --id yt-dlp.yt-dlp -e
   winget install --id Gyan.FFmpeg -e
   ```

5. **Verify All Tools in a New PowerShell Window**:
   ```powershell
   node -v
   pnpm -v
   rustc --version
   cargo --version
   yt-dlp --version
   ffmpeg -version
   ```

## Installation and Setup

1. **Clone the Repository**:
   ```powershell
   git clone <your-repo-url>
   cd "YT Video Downloader"
   ```

2. **Install Frontend Dependencies**:
   ```powershell
   pnpm install
   ```
   *(If your network connection is slow, use `pnpm install --fetch-timeout=300000 --network-concurrency=4`.)*

## Compiling Rust and Running Tests

Cargo automatically downloads and compiles all Rust crates on the first build (cached afterward in `src-tauri/target/`).

1. **Compile and Check the Rust Backend**:
   ```powershell
   cd src-tauri
   cargo check
   ```

2. **Run Rust Unit Tests**:
   ```powershell
   cargo test
   ```

3. **Run Rust Linter (Clippy)**:
   ```powershell
   cargo clippy --all-targets
   ```

4. **Type-Check and Build the Frontend**:
   ```powershell
   cd ..
   pnpm run ui:build
   ```

## How to Run the Desktop App

### Development Mode (Native Desktop Window)

Run from the project root:

```powershell
pnpm dev
```

Or use the included Windows launcher script (which automatically ensures Rust, `yt-dlp`, and `ffmpeg` are on `PATH`):

```powershell
.\run-desktop.ps1
```

This compiles the Rust backend (1 to 3 minutes on the very first run, a few seconds on repeat runs) and opens the native **OmniSave** desktop window with hot-reloading UI.

### Build a Standalone Windows App (One-Time Compile)

To build a permanent executable and Windows installer so you can open the app anytime without compiling or running a terminal:

```powershell
pnpm build
```

Output locations:
- **Standalone Executable**: `src-tauri/target/release/tubepulse.exe`
- **Windows Installers (`.msi` / `.exe`)**: `src-tauri/target/release/bundle/`

### UI-Only Browser Preview (Optional)

If you only want to inspect the frontend layout in a browser without running Rust downloads:

```powershell
pnpm run ui:dev
```

Then open `http://localhost:1420`. *(Note: actual link loading, downloads, and local file playback require the native desktop app via `pnpm dev` or `pnpm build`.)*

## Project Structure

```text
docs/                         # Architecture notes, roadmap, changelog, and DONT_DO.md guardrails
public/                       # Static assets and brand SVG/card imagery
src/
  features/youtube/           # YouTube Studio, options panel, hooks, and showcase cards
  features/instagram/         # Instagram Studio, options panel, stories/highlights view, and deck hero
  features/offline-models/    # Offline AI model slot management UI
  shared/components/          # PageTabs, UrlSearchBar, VideoPlayer, AudioPlayer, ImageViewer, Sidebar, DownloadsPanel
  shared/hooks/               # Lenis smooth scroll hook
  shared/services/            # Tauri v2 IPC bridge
  shared/types/               # TypeScript media & download types
  shared/utils/               # Formatters and user-friendly error mapping
src-tauri/
  src/commands.rs             # Tauri IPC commands (media, downloads, Instagram login, preview cache)
  src/youtube/extractor.rs    # YouTube metadata, format matrix, and channel art resolver
  src/instagram/              # Instagram extractor, in-app session manager, stories & highlights engine
  src/shared/downloader.rs    # Async yt-dlp + FFmpeg AAC muxer and live progress parser
  src/shared/image_assets.rs  # Native Rust JPG/PNG/WEBP/AVIF converter
  src/shared/binaries.rs      # Automatic yt-dlp and FFmpeg PATH/WinGet resolver
  src/offline_models/         # Extensible Rust OfflineModelEngine host
```

## Troubleshooting

- **`cargo: program not found`**: Close and reopen PowerShell after installing Rust, or run `.\run-desktop.ps1` which adds `C:\Program Files\Rust stable MSVC 1.100\bin` to `PATH`.
- **SSL / Certificate Errors (`SEC_E_UNTRUSTED_ROOT` or `CERTIFICATE_VERIFY_FAILED`)**: Sync your Windows clock (**Settings > Time & language > Date & time > Sync now**) and check whether a VPN, proxy, or antivirus HTTPS scanner is intercepting certificates.
- **Missing FFmpeg or yt-dlp**: Open the **Settings** tab inside the app to verify both binaries are detected.

## Contributing and Releases

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md), [docs/CODE_OF_CONDUCT.md](docs/CODE_OF_CONDUCT.md), and [docs/DONT_DO.md](docs/DONT_DO.md) before opening a pull request.

- **Automated CI**: Every push and pull request runs TypeScript + Vite build checks and Rust `cargo test` / `cargo clippy` via `.github/workflows/ci.yml`.
- **Automated Releases**: Pushing a version tag (for example `git tag v1.0.0 && git push origin v1.0.0`) automatically builds and publishes Windows desktop installers via `.github/workflows/release.yml`.
- **Security**: To report a vulnerability privately, see [docs/SECURITY.md](docs/SECURITY.md).
- **Changelog**: See [docs/CHANGELOG.md](docs/CHANGELOG.md) for version history.

## License

This project is licensed under the **MIT License**. See [LICENSE](LICENSE) for details.
