# Contributing to OmniSave

Thank you for your interest in contributing to **OmniSave**. Contributions of all kinds are welcome, including bug fixes, new platform downloaders, UI refinements, documentation improvements, and offline AI model integrations.

## Project Rules (Mandatory)

Before writing code or UI copy, read [docs/DONT_DO.md](docs/DONT_DO.md). Every pull request must follow these rules:

1. **Clean Typography**: Never use em dashes or en dashes in UI copy, docs, or comments. Use standard punctuation (commas, colons, periods, or parentheses).
2. **No Decorative Text Symbols**: Never place Unicode dots, circles, bullets, or decorative lines next to text or attached to images.
3. **Vector Icons Only**: Never use emoji characters as UI icons. Use `lucide-react` outline icons or minimal geometric SVGs.
4. **Media Integrity**: Video + Audio downloads must always produce complete, synchronized playable files (never silent MP4s). Never execute `yt-dlp` or `ffmpeg` through a system shell; always use direct argument arrays in Rust.
5. **Security & Dependencies**: Never add deprecated packages or dependencies with known high/critical vulnerabilities.
6. **One Feature Per Commit and Pull Request**: Every feature, platform addition, or bug fix must be committed separately with a clear, focused commit message and submitted in its own dedicated Pull Request. Do not bundle unrelated features or fixes into a single commit or Pull Request.

## Setting Up Your Development Environment

1. Fork this repository on GitHub and clone your fork:
   ```powershell
   git clone https://github.com/<your-username>/OmniSave.git
   cd OmniSave
   ```
2. Add the upstream remote:
   ```powershell
   git remote add upstream https://github.com/noamanayub/OmniSave.git
   ```
3. Install prerequisites listed in [README.md](README.md) (Node.js 20+, pnpm, Rust stable MSVC, `yt-dlp`, and `FFmpeg`).
4. Install frontend dependencies:
   ```powershell
   pnpm install
   ```
5. Start the native desktop app in dev mode:
   ```powershell
   pnpm dev
   ```

## Adding a New Social Platform

OmniSave uses a modular feature-first architecture:

- Frontend platform modules live in `src/features/<platform>/` (see `src/features/youtube/` as the reference implementation).
- Rust backend extractors live in `src-tauri/src/<platform>/` (see `src-tauri/src/youtube/` as the reference implementation).
- Register new sidebar entries in `src/shared/config/navigation.ts` and wire the view in `src/App.tsx`.

## Pull Request Checklist

Before opening a Pull Request, run all checks locally:

```powershell
# Frontend type-check and production bundle
pnpm run ui:build

# Rust unit tests and linter
cd src-tauri
cargo test
cargo clippy --all-targets
```

- Create a dedicated feature branch from `main` for each single feature or fix (for example: `feat/instagram-downloader` or `fix/audio-muxing`).
- Submit one Pull Request per feature or fix; keep each feature in its own separate commit with a clear, descriptive message.
- Describe what changed, why, and attach screenshots for UI updates.
- Never commit `.env` files, API keys, downloaded media, or large AI model weights.
