# OmniSave

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)
[![CI](https://github.com/noamanayub/OmniSave/actions/workflows/ci.yml/badge.svg)](https://github.com/noamanayub/OmniSave/actions/workflows/ci.yml)
[![Rust](https://img.shields.io/badge/Backend-Rust%20%2B%20Tauri%20v2-orange.svg)](src-tauri)
[![React](https://img.shields.io/badge/Frontend-React%2019%20%2B%20TypeScript-blue.svg)](src)

Fast, native desktop media studio built with **Rust**, **Tauri v2**, **React 19**, **TypeScript**, and **Tailwind CSS v4**. Preview, watch, listen to, and download videos, Shorts, live streams, high-fidelity audio, silent video, thumbnails, and channel artwork, with a native Rust backend ready for future offline AI models.

[Wiki & Guides](docs/wiki/Home.md) | [Public Roadmap](docs/ROADMAP.md) | [Releases](https://github.com/noamanayub/OmniSave/releases) | [Contributing](CONTRIBUTING.md) | [Report a Bug](https://github.com/noamanayub/OmniSave/issues/new/choose)

## Supported Platforms

| Platform | Status | Capabilities |
| :--- | :--- | :--- |
| **YouTube** | Ready | 4K MP4 + AAC audio, Shorts, Live DVR, MP3/M4A/OPUS/WAV/FLAC, Video Only, Thumbnails, Channel DP & Banner |
| **TikTok, Instagram, X/Twitter** | Planned (v1.1) | Open for contributors (see [docs/ROADMAP.md](docs/ROADMAP.md)) |
| **LinkedIn, Reddit, Twitch, Vimeo, Facebook, Pinterest** | Planned (v1.2) | Open for contributors (see [docs/wiki/Adding-a-New-Platform.md](docs/wiki/Adding-a-New-Platform.md)) |
| **Offline Local AI (Whisper, Candle, ONNX)** | Host Ready (v2.0) | Extensible Rust `LocalModelRegistry` ready for local weights |

## Key Features

- **Complete Video + Audio Downloads**: Download long videos, Shorts, and live streams up to 4K in MP4, MKV, or WEBM. FFmpeg automatically combines video with universal 192 kbps AAC audio (`-c:v copy -c:a aac -movflags +faststart`) so every saved MP4 plays with sound across Windows, macOS, mobile, and browsers.
- **Music & Audio Extraction**: Export clean audio in MP3, M4A, OPUS, WAV, or FLAC with optional embedded cover artwork and track metadata.
- **Silent Video (Video Only)**: Download video-only streams with audio stripped cleanly (`-an`).
- **Live Stream Recording**: Capture live streams directly from the Video + Audio tab with optional DVR recording from the beginning (`--live-from-start`) and instant stop control.
- **Thumbnails, Channel DP & Banner Viewer**: Inspect and zoom full-resolution video thumbnails, channel profile pictures (DP), and channel banners, and convert them natively in Rust to JPG, PNG, WEBP, or AVIF.
- **Built-in Media Players**: Watch online previews or play downloaded local files directly inside the app with custom playback controls, waveform audio player, and full-screen image lightbox.
- **Collision-Free Filenames & Real-Time Progress**: Automatic quality/mode tags and numbering (`(2)`, `(3)`) prevent overwrite clashes, paired with live percentage, speed, and calculated ETA updates.
- **Light & Dark Studio Themes**: Crisp Light Mode (blue accent) and Dark Mode (inverted black/white with red accent), smooth inertia scrolling, and fluid UI animations.
- **Offline AI Ready**: Native Rust `LocalModelRegistry` (`src-tauri/src/offline_models/ai_runtime.rs`) prepared for future local Whisper, Candle, and ONNX Runtime models with zero cloud dependencies.

## Architecture Overview

```text
+-------------------------------------------------------------------+
|  Frontend (React 19 + TypeScript + Tailwind CSS v4 + Vite 6)      |
|  - Three-column desktop studio UI (Light & Dark Mode)             |
|  - Built-in Video Player, Audio Player, and Image Viewer          |
|  - Live Download Activity queue via Tauri Events                  |
+---------------------------------+---------------------------------+
                                  | Tauri v2 IPC (Commands & Events)
+---------------------------------v---------------------------------+
|  Native Rust Backend (src-tauri, Tokio Async Runtime)             |
|  - URL classifier & metadata extractor (yt-dlp JSON)              |
|  - Mode-strict download orchestrator & FFmpeg AAC muxer           |
|  - Native Rust image converter (JPG, PNG, WEBP, AVIF)             |
|  - Local file authorization & Offline AI model host               |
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
docs/                         # Planning phases, architecture notes, and DONT_DO.md guardrails
public/                       # Static assets and brand SVG/card imagery
src/
  features/youtube/           # YouTube Studio, options panel, hooks, and showcase cards
  features/offline-models/    # Offline AI model slot management UI
  shared/components/          # VideoPlayer, AudioPlayer, ImageViewer, Sidebar, DownloadsPanel
  shared/hooks/               # Smooth inertia scroll hook
  shared/services/            # Tauri v2 IPC bridge
  shared/types/               # TypeScript media & download types
  shared/utils/               # Formatters and user-friendly error mapping
src-tauri/
  src/commands.rs             # Tauri IPC commands
  src/youtube/extractor.rs    # YouTube metadata, format matrix, and channel art resolver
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
