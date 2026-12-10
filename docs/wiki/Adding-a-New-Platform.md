# Adding a New Platform

OmniSave is structured so each social media platform lives in its own isolated feature folder.

## Step 1: Add the Rust Extractor
1. Create `src-tauri/src/<platform>/mod.rs` and `extractor.rs` (use `src-tauri/src/youtube/extractor.rs` as a template).
2. Return the shared `MediaInfo` struct (`src-tauri/src/shared/models.rs`) so all existing download modes, players, and image viewers work automatically.
3. Add unit tests for URL validation and classification.

## Step 2: Add the Frontend Feature Module
1. Create `src/features/<platform>/` with its studio view and hook (use `src/features/youtube/` as a reference).
2. Mark the platform as `ready: true` inside `src/shared/config/navigation.ts`.
3. Wire the view in `src/App.tsx`.

## Step 3: Verify and Submit a Pull Request
1. Follow every rule in `docs/DONT_DO.md` (no em/en dashes, no decorative dots/lines, no emoji icons).
2. Run:
   ```powershell
   pnpm run ui:build
   cd src-tauri
   cargo test
   cargo clippy --all-targets -- -D warnings
   ```
3. Open a Pull Request targeting `main`. The automated **PR Security & Rules Bot** and **CI** will review your PR before maintainer approval.
