use std::path::{Path, PathBuf};
use tokio::process::Command;

use crate::shared::models::ToolchainStatus;

#[cfg(target_os = "windows")]
pub const CREATE_NO_WINDOW: u32 = 0x0800_0000;

pub fn configure_background_command(cmd: &mut Command) {
    // Force UTF-8 stdio so yt-dlp never mangles Unicode filenames on Windows ANSI code pages.
    cmd.env("PYTHONUTF8", "1").env("PYTHONIOENCODING", "utf-8");
    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
}

pub fn resolve_binary(name: &str) -> Option<PathBuf> {
    let exe_name = if cfg!(target_os = "windows") && !name.ends_with(".exe") {
        format!("{name}.exe")
    } else {
        name.to_string()
    };

    if let Some(paths) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&paths) {
            let candidate = dir.join(&exe_name);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }

    // Apps opened from the desktop do not get the terminal's PATH, where these folders are listed.
    #[cfg(not(target_os = "windows"))]
    {
        let home_bin = dirs::home_dir().map(|h| h.join(".local/bin"));
        let folders = ["/opt/homebrew/bin", "/usr/local/bin"].iter().map(PathBuf::from).chain(home_bin);
        if let Some(found) = folders.map(|dir| dir.join(&exe_name)).find(|p| p.is_file()) {
            return Some(found);
        }
    }

    #[cfg(target_os = "windows")]
    {
        if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
            let winget_link = PathBuf::from(&local_app_data)
                .join("Microsoft")
                .join("WinGet")
                .join("Links")
                .join(&exe_name);
            if winget_link.is_file() {
                return Some(winget_link);
            }

            let winget_packages = PathBuf::from(&local_app_data)
                .join("Microsoft")
                .join("WinGet")
                .join("Packages");
            if let Some(found) = find_in_winget_packages(&winget_packages, &exe_name) {
                return Some(found);
            }
        }
    }

    None
}

#[cfg(target_os = "windows")]
fn find_in_winget_packages(root: &Path, exe_name: &str) -> Option<PathBuf> {
    let entries = std::fs::read_dir(root).ok()?;
    for entry in entries.flatten() {
        let pkg_dir = entry.path();
        if !pkg_dir.is_dir() {
            continue;
        }
        let direct = pkg_dir.join(exe_name);
        if direct.is_file() {
            return Some(direct);
        }
        if let Ok(sub_entries) = std::fs::read_dir(&pkg_dir) {
            for sub in sub_entries.flatten() {
                let sub_path = sub.path();
                if sub_path.is_dir() {
                    let bin_candidate = sub_path.join("bin").join(exe_name);
                    if bin_candidate.is_file() {
                        return Some(bin_candidate);
                    }
                    let nested = sub_path.join(exe_name);
                    if nested.is_file() {
                        return Some(nested);
                    }
                }
            }
        }
    }
    None
}

/// Resolves an installed JavaScript runtime argument for yt-dlp's `--js-runtimes` flag.
pub fn resolve_js_runtime_arg() -> Option<String> {
    if let Some(deno) = resolve_binary("deno") {
        return Some(format!("deno:{}", deno.display()));
    }
    if let Some(node) = resolve_binary("node") {
        return Some(format!("node:{}", node.display()));
    }
    #[cfg(target_os = "windows")]
    {
        let fallback_node = PathBuf::from(r"C:\Program Files\nodejs\node.exe");
        if fallback_node.is_file() {
            return Some(format!("node:{}", fallback_node.display()));
        }
    }
    if let Some(bun) = resolve_binary("bun") {
        return Some(format!("bun:{}", bun.display()));
    }
    None
}

async fn read_version(binary: &Path, flag: &str) -> Option<String> {
    let mut cmd = Command::new(binary);
    cmd.arg(flag);
    configure_background_command(&mut cmd);
    let output = cmd.output().await.ok()?;
    if !output.status.success() {
        return None;
    }
    let stdout = String::from_utf8_lossy(&output.stdout);
    stdout.lines().next().map(|line| line.trim().to_string())
}

pub fn default_download_dir() -> PathBuf {
    dirs::download_dir()
        .or_else(dirs::home_dir)
        .unwrap_or_else(|| PathBuf::from("."))
        .join("OmniSave")
}

pub fn offline_models_dir() -> PathBuf {
    dirs::data_local_dir()
        .or_else(dirs::home_dir)
        .unwrap_or_else(|| PathBuf::from("."))
        .join("OmniSave")
        .join("models")
}

pub async fn inspect_toolchain() -> ToolchainStatus {
    let yt_dlp_path = resolve_binary("yt-dlp");
    let ffmpeg_path = resolve_binary("ffmpeg");

    let yt_dlp_version = match &yt_dlp_path {
        Some(path) => read_version(path, "--version").await,
        None => None,
    };

    let ffmpeg_version = match &ffmpeg_path {
        Some(path) => read_version(path, "-version").await,
        None => None,
    };

    let dl_dir = default_download_dir();
    let _ = std::fs::create_dir_all(&dl_dir);

    let models_dir = offline_models_dir();
    let _ = std::fs::create_dir_all(&models_dir);

    ToolchainStatus {
        yt_dlp_found: yt_dlp_path.is_some(),
        yt_dlp_path: yt_dlp_path.map(|p| p.to_string_lossy().to_string()),
        yt_dlp_version,
        ffmpeg_found: ffmpeg_path.is_some(),
        ffmpeg_path: ffmpeg_path.map(|p| p.to_string_lossy().to_string()),
        ffmpeg_version,
        default_download_dir: dl_dir.to_string_lossy().to_string(),
        offline_models_dir: models_dir.to_string_lossy().to_string(),
    }
}
