# Installation and Setup

## Option 1: Download Prebuilt Installer (End Users)

1. Visit the [Releases page](https://github.com/noamanayub/OmniSave/releases).
2. Download the latest Windows installer (`.msi` or `.exe`) and run it.
3. Ensure `yt-dlp` and `FFmpeg` are installed on your PC:
   ```powershell
   winget install --id yt-dlp.yt-dlp -e
   winget install --id Gyan.FFmpeg -e
   ```
4. Launch **OmniSave** and open **Settings** to confirm both engines are detected.

## Option 2: Build From Source (Developers)

1. Install **Node.js 20+**, **pnpm 11+**, **Rust stable MSVC**, **Visual Studio C++ Build Tools**, **`yt-dlp`**, and **FFmpeg**.
2. Clone and install dependencies:
   ```powershell
   git clone https://github.com/noamanayub/OmniSave.git
   cd OmniSave
   pnpm install
   ```
3. Launch the native desktop app in development mode:
   ```powershell
   pnpm dev
   ```
4. Build a standalone release executable (one-time compile):
   ```powershell
   pnpm build
   ```
   Your standalone executable will be at `src-tauri/target/release/tubepulse.exe`.
