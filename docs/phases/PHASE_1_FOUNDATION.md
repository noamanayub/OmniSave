# Phase 1: Foundation, Toolchains, and Tauri v2 Scaffold

## Goals
1. Verify and install required native toolchains on Windows:
   - Rust (`rustc`, `cargo` via `winget install Rustlang.Rustup`)
   - FFmpeg (`ffmpeg`, `ffprobe` via `winget install Gyan.FFmpeg`)
   - Confirm existing `node`, `pnpm`, `yt-dlp`, and MSVC Build Tools.
2. Initialize the **TubePulse** Tauri v2 + React 19 + TypeScript + Tailwind CSS v4 + Vite workspace cleanly inside `d:\YT Video Downloader`.
3. Configure Tauri v2 capabilities (`src-tauri/capabilities/default.json`), window styling, and `Cargo.toml` dependencies (`tokio`, `serde`, `serde_json`, `reqwest`, `image`, `uuid`, `dirs`, `tauri-plugin-dialog`, `tauri-plugin-shell`, `tauri-plugin-opener`).
4. Create the custom **TubePulse** geometric SVG logo and app icon assets.

## Acceptance Criteria
- `rustc --version`, `cargo --version`, `ffmpeg -version`, and `yt-dlp --version` all succeed.
- `pnpm install` completes with zero high/critical audit vulnerabilities.
- `cargo check` in `src-tauri` and `pnpm exec tsc --noEmit` both pass cleanly.
