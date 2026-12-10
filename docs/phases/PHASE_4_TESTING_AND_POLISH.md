# Phase 4: Verification, Compliance Audit, and Desktop Build

## Goals
1. **Rust Verification**:
   - `cargo check`
   - `cargo clippy --all-targets`
   - `cargo test`
2. **Frontend Verification**:
   - `pnpm exec tsc --noEmit`
   - `pnpm run build`
   - Dependency security check (`pnpm audit`)
3. **Automated `DONT_DO.md` Compliance Check**:
   - Scan `src/`, `src-tauri/src/`, and `docs/` to verify zero em dashes (`\u2014`), zero en dashes (`\u2013`), zero decorative bullet dots (`\u2022`, `\u00b7`) in UI strings, and zero emoji icons.
4. **Live Runtime Smoke Test**:
   - Verify `yt-dlp` and `ffmpeg` detection from the Rust binary and test live YouTube metadata extraction on a real public YouTube URL.
   - Launch and visually inspect the Tauri v2 desktop build / dev bundle.

## Acceptance Criteria
- All Rust, TypeScript, Vite, and compliance checks pass with zero errors.
- Full evidence logged in final report.
