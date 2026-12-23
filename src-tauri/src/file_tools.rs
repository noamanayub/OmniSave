//! Native half of the file tools page: jobs that need FFmpeg, Office, a browser or a local AI model.
//! PDF editing itself runs in the web view (see `src/features/file-tools`).
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::Arc;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager, Emitter, State};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;

use crate::shared::binaries::{configure_background_command, resolve_binary, resolve_js_runtime_arg};
use crate::shared::downloader::{format_eta_seconds, DownloadManager};
use crate::shared::image_assets::sanitize_filename;
use crate::shared::models::DownloadProgressEvent;

const OLLAMA: &str = "http://127.0.0.1:11434";

/// Creates a new file, adding `(2)`, `(3)` when the name is taken, so originals are never overwritten.
fn create_unique(dir: &Path, name: &str) -> Result<(std::fs::File, PathBuf), String> {
    std::fs::create_dir_all(dir).map_err(|e| format!("Failed to create output folder: {e}"))?;
    let (stem, ext) = name.rsplit_once('.').unwrap_or((name, "bin"));
    let (stem, ext) = (sanitize_filename(stem), sanitize_filename(ext));
    for n in 1..1000 {
        let path = if n == 1 {
            dir.join(format!("{stem}.{ext}"))
        } else {
            dir.join(format!("{stem} ({n}).{ext}"))
        };
        match std::fs::OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(file) => return Ok((file, path)),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(format!("Failed to save file: {e}")),
        }
    }
    Err("Please clean up the save folder: too many files share this name.".to_string())
}

#[derive(Deserialize)]
struct SaveTarget {
    dir: String,
    folder: Option<String>,
    name: String,
}

/// Raw bytes in the body, `SaveTarget` as ASCII JSON in the `x-target` header.
#[tauri::command]
pub async fn save_tool_file(request: Request<'_>) -> Result<String, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("Expected raw file bytes".to_string());
    };
    let target: SaveTarget = request
        .headers()
        .get("x-target")
        .and_then(|h| h.to_str().ok())
        .and_then(|s| serde_json::from_str(s).ok())
        .ok_or("Missing save target")?;
    let mut dir = PathBuf::from(target.dir);
    if let Some(folder) = target.folder {
        dir.push(sanitize_filename(&folder));
    }
    let (mut file, path) = create_unique(&dir, &target.name)?;
    if let Err(e) = file.write_all(bytes) {
        drop(file);
        let _ = std::fs::remove_file(&path);
        return Err(format!("Failed to save file: {e}"));
    }
    // Install scripts must be runnable with a double click.
    #[cfg(unix)]
    if matches!(path.extension().and_then(|e| e.to_str()), Some("sh" | "command")) {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o755));
    }
    Ok(path.to_string_lossy().to_string())
}

/// Private temp folder that disappears with its contents.
struct Workspace(PathBuf);

impl Workspace {
    fn new() -> Result<Self, String> {
        let dir = std::env::temp_dir()
            .join("OmniSave")
            .join(uuid::Uuid::new_v4().to_string());
        std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create temp folder: {e}"))?;
        Ok(Self(dir))
    }
}

impl Drop for Workspace {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

async fn run_quiet(mut cmd: Command, seconds: u64) -> Result<Vec<u8>, String> {
    configure_background_command(&mut cmd);
    cmd.stdin(Stdio::null()).kill_on_drop(true);
    let output = tokio::time::timeout(Duration::from_secs(seconds), cmd.output())
        .await
        .map_err(|_| "Please try a smaller file: the conversion took too long.".to_string())?
        .map_err(|e| format!("Failed to spawn converter: {e}"))?;
    if output.status.success() {
        Ok(output.stdout)
    } else {
        Err(String::from_utf8_lossy(&output.stderr).trim().to_string())
    }
}

/// Paths arrive through environment variables, so file names can never become script code.
/// Macros are forced off (AutomationSecurity 3) because the documents may come from anywhere.
#[cfg(target_os = "windows")]
fn office_script(ext: &str) -> Option<&'static str> {
    Some(match ext {
        "doc" | "docx" | "rtf" | "odt" | "txt" => {
            "$ErrorActionPreference='Stop'; $a=New-Object -ComObject Word.Application; try { $a.Visible=$false; $a.DisplayAlerts=0; $a.AutomationSecurity=3; $d=$a.Documents.Open($env:OS_IN,$false,$true,$false,'?'); $d.ExportAsFixedFormat($env:OS_OUT,17); $d.Close(0) } finally { $a.Quit([ref]0) }"
        }
        "pdf" => {
            "$ErrorActionPreference='Stop'; $a=New-Object -ComObject Word.Application; try { $a.Visible=$false; $a.DisplayAlerts=0; $a.AutomationSecurity=3; $d=$a.Documents.Open($env:OS_IN,$false,$true,$false); $d.SaveAs2($env:OS_OUT,16); $d.Close(0) } finally { $a.Quit([ref]0) }"
        }
        "xls" | "xlsx" | "xlsm" | "csv" | "ods" => {
            "$ErrorActionPreference='Stop'; $a=New-Object -ComObject Excel.Application; try { $a.Visible=$false; $a.DisplayAlerts=$false; $a.AutomationSecurity=3; $d=$a.Workbooks.Open($env:OS_IN,0,$true,5,'?'); $d.ExportAsFixedFormat(0,$env:OS_OUT); $d.Close($false) } finally { $a.Quit() }"
        }
        // PowerPoint is a single shared instance: only quit it when the user has nothing open.
        "ppt" | "pptx" | "pps" | "ppsx" | "odp" => {
            "$ErrorActionPreference='Stop'; $a=New-Object -ComObject PowerPoint.Application; $s=$a.AutomationSecurity; try { $a.AutomationSecurity=3; $d=$a.Presentations.Open($env:OS_IN,-1,0,0); $d.SaveAs($env:OS_OUT,32); $d.Close() } finally { $a.AutomationSecurity=$s; if ($a.Presentations.Count -eq 0) { $a.Quit() } }"
        }
        _ => return None,
    })
}

/// Office file to PDF, or PDF to Word, with Microsoft Office first and LibreOffice as the other option.
#[tauri::command]
pub async fn convert_office_file(path: String) -> Result<Response, String> {
    let input = PathBuf::from(&path);
    let ext = input
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    if !input.is_file() {
        return Err("Please choose the file again: it was moved or deleted.".to_string());
    }
    let workspace = Workspace::new()?;
    let out_ext = if ext == "pdf" { "docx" } else { "pdf" };
    let output = workspace.0.join(format!("output.{out_ext}"));
    let mut last_error = String::new();

    #[cfg(target_os = "windows")]
    if let Some(script) = office_script(&ext) {
        let mut cmd = Command::new("powershell.exe");
        cmd.args(["-NoProfile", "-NonInteractive", "-Command", script])
            .env("OS_IN", &input)
            .env("OS_OUT", &output);
        if let Err(e) = run_quiet(cmd, 180).await {
            last_error = e;
        }
    }

    // LibreOffice cannot turn a PDF into an editable Word file, only the other way round.
    if !output.is_file() && ext != "pdf" {
        if let Some(soffice) = find_libreoffice() {
            let mut cmd = Command::new(soffice);
            cmd.args(["--headless", "--convert-to", "pdf", "--outdir"])
                .arg(&workspace.0)
                .arg(&input);
            if let Err(e) = run_quiet(cmd, 180).await {
                last_error = e;
            }
            let made = workspace.0.join(input.file_stem().unwrap_or_default()).with_extension("pdf");
            let _ = std::fs::rename(made, &output);
        }
    }

    std::fs::read(&output).map(Response::new).map_err(|_| {
        eprintln!("Office conversion failed: {last_error}");
        "Please check that the file opens in your Office app without a password. If you have none, add Office Files in Settings.".to_string()
    })
}

fn find_libreoffice() -> Option<PathBuf> {
    resolve_binary("soffice").or_else(|| {
        [
            r"C:\Program Files\LibreOffice\program\soffice.exe",
            "/Applications/LibreOffice.app/Contents/MacOS/soffice",
        ]
        .iter()
        .map(PathBuf::from)
        .find(|p| p.is_file())
    })
}

/// Word, Excel and PowerPoint register themselves with Windows; the converter starts them the same way.
async fn has_microsoft_office() -> bool {
    if !cfg!(target_os = "windows") {
        return false;
    }
    for app in ["Word", "Excel", "PowerPoint"] {
        let mut cmd = Command::new("reg.exe");
        cmd.args(["query", &format!(r"HKCR\{app}.Application\CLSID")]);
        if run_quiet(cmd, 5).await.is_err() {
            return false;
        }
    }
    true
}

fn has_ollama() -> bool {
    resolve_binary("ollama").is_some()
        || Path::new("/Applications/Ollama.app").exists()
        || dirs::data_local_dir().is_some_and(|d| d.join("Programs/Ollama/ollama.exe").is_file())
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FeatureStatus {
    os: &'static str,
    os_name: String,
    memory_gb: u64,
    yt_dlp: bool,
    js_runtime: bool,
    ffmpeg: bool,
    office: bool,
    libre_office: bool,
    browser: bool,
    ollama: bool,
    models: Vec<String>,
}

/// Which optional tools this computer has, and what it can handle.
#[tauri::command]
pub async fn get_feature_status() -> Result<FeatureStatus, String> {
    let mut system = sysinfo::System::new();
    system.refresh_memory();
    let (office, models) = tokio::join!(has_microsoft_office(), list_ai_models());
    let models = models.unwrap_or_default();
    Ok(FeatureStatus {
        os: std::env::consts::OS,
        os_name: sysinfo::System::long_os_version().unwrap_or_else(|| std::env::consts::OS.to_string()),
        // Part of the memory is reserved by hardware, so 16 GB reports as 15.8.
        memory_gb: (system.total_memory() as f64 / 1_073_741_824.0).round() as u64,
        yt_dlp: resolve_binary("yt-dlp").is_some(),
        js_runtime: resolve_js_runtime_arg().is_some(),
        ffmpeg: resolve_binary("ffmpeg").is_some() && resolve_binary("ffprobe").is_some(),
        office,
        libre_office: find_libreoffice().is_some(),
        browser: find_browser().is_some(),
        ollama: !models.is_empty() || has_ollama(),
        models,
    })
}

fn find_browser() -> Option<PathBuf> {
    [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ]
    .iter()
    .map(PathBuf::from)
    .find(|p| p.is_file())
    .or_else(|| ["msedge", "google-chrome", "chromium"].iter().find_map(|n| resolve_binary(n)))
}

fn web_address(raw: &str) -> Result<String, String> {
    let raw = raw.trim();
    let full = if raw.contains("://") { raw.to_string() } else { format!("https://{raw}") };
    tauri::Url::parse(&full)
        .ok()
        .filter(|u| matches!(u.scheme(), "http" | "https") && u.host_str().is_some_and(|h| h.contains('.') || h == "localhost"))
        .map(|u| u.to_string())
        .ok_or_else(|| "Please enter a web page address, for example example.com.".to_string())
}

#[tauri::command]
pub async fn web_page_to_pdf(url: String) -> Result<Response, String> {
    let url = web_address(&url)?;
    let browser = find_browser()
        .ok_or("Please open Settings and add Web Pages first.")?;
    let workspace = Workspace::new()?;
    let output = workspace.0.join("page.pdf");
    let mut cmd = Command::new(browser);
    cmd.args(["--headless=new", "--disable-gpu", "--no-first-run", "--no-pdf-header-footer", "--virtual-time-budget=10000"])
        .arg(format!("--user-data-dir={}", workspace.0.join("profile").display()))
        .arg(format!("--print-to-pdf={}", output.display()))
        .arg(&url);
    run_quiet(cmd, 90).await?;
    std::fs::read(&output)
        .map(Response::new)
        .map_err(|_| "Please check the address: this web page could not be opened.".to_string())
}

/// Reads picture formats the web view cannot open, such as TIFF or HEIC.
#[tauri::command]
pub async fn decode_image_file(path: String) -> Result<Response, String> {
    let ffmpeg = resolve_binary("ffmpeg").ok_or("ffmpeg not found")?;
    let mut cmd = Command::new(ffmpeg);
    cmd.args(["-v", "error", "-i"])
        .arg(&path)
        .args(["-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"]);
    match run_quiet(cmd, 60).await {
        Ok(png) if !png.is_empty() => Ok(Response::new(png)),
        _ => Err("Please choose another picture: this format could not be read.".to_string()),
    }
}

#[derive(Debug, PartialEq)]
struct VideoPlan {
    video_kbps: u64,
    audio_kbps: u64,
    max_height: Option<u64>,
}

/// Turns "make it N percent smaller" into bitrates, lowering the resolution once pixels would starve.
fn plan_video(bytes: u64, seconds: f64, height: u64, has_audio: bool, percent: u64) -> VideoPlan {
    let total = (bytes as f64 * 8.0 / seconds / 1000.0 * (100 - percent.min(95)) as f64 / 100.0) as u64;
    let audio_kbps = if has_audio { (total / 8).clamp(32, 128) } else { 0 };
    let video_kbps = total.saturating_sub(audio_kbps).max(60);
    let fits = match video_kbps {
        0..=250 => 360,
        251..=600 => 480,
        601..=1200 => 720,
        1201..=3500 => 1080,
        _ => u64::MAX,
    };
    VideoPlan { video_kbps, audio_kbps, max_height: (height > fits).then_some(fits) }
}

/// Finished videos wait here, in the app's private cache, until the user downloads them.
fn finished_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let cache = app.path().app_cache_dir().map_err(|e| format!("No cache folder: {e}"))?;
    Ok(cache.join("finished"))
}

/// Removes results nobody downloaded; called when the app starts.
pub fn clear_finished(app: &AppHandle) {
    if let Ok(dir) = finished_dir(app) {
        let _ = std::fs::remove_dir_all(dir);
    }
}

#[derive(Debug, Serialize)]
pub struct CompressedVideo {
    path: String,
    before: u64,
    after: u64,
}

/// Copies a finished video to the download folder.
#[tauri::command]
pub async fn keep_video(app: AppHandle, path: String, name: String, output_dir: String) -> Result<String, String> {
    let gone = || "Please compress the video again: the finished file is no longer there.".to_string();
    let source = Path::new(&path).canonicalize().map_err(|_| gone())?;
    let allowed = finished_dir(&app)?.canonicalize().map_err(|_| gone())?;
    if !source.starts_with(allowed) {
        return Err(gone());
    }
    let (file, target) = create_unique(Path::new(&output_dir), &name)?;
    drop(file);
    if let Err(e) = tokio::fs::copy(&source, &target).await {
        let _ = std::fs::remove_file(&target);
        return Err(format!("Failed to save video: {e}"));
    }
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn compress_video(
    app: AppHandle,
    manager: State<'_, Arc<DownloadManager>>,
    job_id: String,
    path: String,
    percent: u64,
) -> Result<CompressedVideo, String> {
    let dir = finished_dir(&app)?;
    encode_video(&manager, job_id, path, percent, dir, |event| {
        let _ = app.emit("download-progress", event);
    })
    .await
}

async fn encode_video(
    manager: &DownloadManager,
    job_id: String,
    path: String,
    percent: u64,
    output_dir: PathBuf,
    report: impl Fn(DownloadProgressEvent),
) -> Result<CompressedVideo, String> {
    let (ffmpeg, ffprobe) = resolve_binary("ffmpeg")
        .zip(resolve_binary("ffprobe"))
        .ok_or("ffmpeg not found")?;
    let input = PathBuf::from(&path);
    let bytes = std::fs::metadata(&input)
        .map_err(|_| "Please choose the video again: it was moved or deleted.")?
        .len();

    let mut probe = Command::new(ffprobe);
    probe
        .args(["-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height", "-of", "json"])
        .arg(&input);
    let unreadable = || "Please choose another video: this file could not be read.".to_string();
    let info: Value = serde_json::from_slice(&run_quiet(probe, 60).await.map_err(|_| unreadable())?)
        .map_err(|_| unreadable())?;
    let seconds = info["format"]["duration"]
        .as_str()
        .and_then(|s| s.parse::<f64>().ok())
        .filter(|s| *s > 0.0)
        .ok_or_else(unreadable)?;
    let streams = info["streams"].as_array().cloned().unwrap_or_default();
    let video = streams.iter().find(|s| s["codec_type"] == "video").ok_or_else(unreadable)?;
    // The short side decides the quality class, so portrait videos are treated like landscape ones.
    let short_side = video["height"].as_u64().unwrap_or(0).min(video["width"].as_u64().unwrap_or(0));
    let has_audio = streams.iter().any(|s| s["codec_type"] == "audio");
    let plan = plan_video(bytes, seconds, short_side, has_audio, percent);

    let (file, output) = create_unique(&output_dir, "video.mp4")?;
    drop(file);

    let scale = match plan.max_height {
        Some(h) => format!("scale='if(gt(iw,ih),-2,{h})':'if(gt(iw,ih),{h},-2)'"),
        None => "scale=trunc(iw/2)*2:trunc(ih/2)*2".to_string(),
    };
    let mut cmd = Command::new(ffmpeg);
    cmd.args(["-v", "error", "-y", "-progress", "pipe:1", "-i"])
        .arg(&input)
        .args(["-map", "0:v:0", "-map", "0:a:0?", "-vf", &scale, "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "medium"])
        .args(["-b:v", &format!("{}k", plan.video_kbps)])
        .args(["-maxrate", &format!("{}k", plan.video_kbps * 3 / 2)])
        .args(["-bufsize", &format!("{}k", plan.video_kbps * 3)])
        .args(["-c:a", "aac", "-b:a", &format!("{}k", plan.audio_kbps.max(32))])
        .args(["-movflags", "+faststart"])
        .arg(&output)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    configure_background_command(&mut cmd);

    let result = async {
        let mut child = cmd.spawn().map_err(|e| format!("Failed to spawn ffmpeg: {e}"))?;
        if let Some(pid) = child.id() {
            manager.register_pid(&job_id, pid).await;
        }
        let started = std::time::Instant::now();
        let mut lines = BufReader::new(child.stdout.take().ok_or("Failed to read ffmpeg progress")?).lines();
        while let Ok(Some(line)) = lines.next_line().await {
            let Some(done) = line.strip_prefix("out_time_us=").and_then(|v| v.parse::<f64>().ok()) else {
                continue;
            };
            let percent = (done / 1_000_000.0 / seconds * 100.0).clamp(0.0, 99.0);
            let left = started.elapsed().as_secs_f64() * (100.0 - percent) / percent.max(0.5);
            report(DownloadProgressEvent {
                job_id: job_id.clone(),
                status: "processing".to_string(),
                percent,
                speed: "Compressing".to_string(),
                eta: format_eta_seconds(left),
                file_path: None,
                message: None,
            });
        }
        let status = child.wait().await.map_err(|e| format!("ffmpeg stopped: {e}"))?;
        if !status.success() {
            return Err("Please try again: the video compression was stopped or failed.".to_string());
        }
        let size = std::fs::metadata(&output).map(|m| m.len()).unwrap_or(0);
        if size >= bytes {
            return Err("Please raise the slider: this video is already smaller than that setting.".to_string());
        }
        Ok(size)
    }
    .await;
    manager.unregister_pid(&job_id).await;

    match result {
        Ok(after) => Ok(CompressedVideo { path: output.to_string_lossy().to_string(), before: bytes, after }),
        Err(e) => {
            let _ = std::fs::remove_file(&output);
            Err(e)
        }
    }
}

const NO_OLLAMA: &str = "Please start the Ollama app, or open Settings and add Offline AI.";

fn ollama_client(seconds: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .no_proxy()
        .connect_timeout(Duration::from_secs(1))
        .timeout(Duration::from_secs(seconds))
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {e}"))
}

#[tauri::command]
pub async fn list_ai_models() -> Result<Vec<String>, String> {
    let body: Value = ollama_client(5)?
        .get(format!("{OLLAMA}/api/tags"))
        .send()
        .await
        .map_err(|_| NO_OLLAMA)?
        .json()
        .await
        .map_err(|_| NO_OLLAMA)?;
    let models: Vec<String> = body["models"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|m| m["name"].as_str().map(String::from))
        .collect();
    if models.is_empty() {
        Err(NO_OLLAMA.to_string())
    } else {
        Ok(models)
    }
}

#[tauri::command]
pub async fn ask_ai_model(model: String, instructions: String, text: String) -> Result<String, String> {
    let resp = ollama_client(600)?
        .post(format!("{OLLAMA}/api/chat"))
        .json(&json!({
            "model": model,
            "stream": false,
            "options": { "temperature": 0.2, "num_ctx": 8192 },
            "messages": [
                { "role": "system", "content": instructions },
                { "role": "user", "content": text }
            ]
        }))
        .send()
        .await
        .map_err(|_| NO_OLLAMA)?;
    let body: Value = resp.json().await.map_err(|_| NO_OLLAMA)?;
    let answer = body["message"]["content"].as_str().unwrap_or("");
    // Reasoning models put their notes before the answer.
    let answer = answer.rsplit("</think>").next().unwrap_or(answer).trim();
    if answer.is_empty() {
        Err("Please try another AI model: this one gave no answer.".to_string())
    } else {
        Ok(answer.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn never_overwrites_an_existing_file() {
        let workspace = Workspace::new().unwrap();
        let (_, first) = create_unique(&workspace.0, "a.pdf").unwrap();
        let (_, second) = create_unique(&workspace.0, "a.pdf").unwrap();
        let (_, escaped) = create_unique(&workspace.0, "../evil.pdf").unwrap();
        assert_ne!(first, second);
        assert!(second.ends_with("a (2).pdf"));
        assert_eq!(escaped.parent().unwrap(), workspace.0);
    }

    #[test]
    fn plans_video_bitrate_from_percentage() {
        // 100 MB, 100 s, 1080p = 8000 kbps; 75 percent smaller leaves 2000 kbps.
        let plan = plan_video(100_000_000, 100.0, 1080, true, 75);
        assert_eq!(plan, VideoPlan { video_kbps: 1872, audio_kbps: 128, max_height: None });
        assert_eq!(plan_video(100_000_000, 100.0, 1080, true, 90).max_height, Some(720));
        assert_eq!(plan_video(1000, 100.0, 240, false, 95).video_kbps, 60);
    }

    #[test]
    fn accepts_only_web_addresses() {
        assert_eq!(web_address("example.com").unwrap(), "https://example.com/");
        for bad in ["", "file:///C:/secret.txt", "--headless", "javascript:alert(1)"] {
            assert!(web_address(bad).is_err(), "{bad}");
        }
    }

    /// Runs one real conversion: FT_JOB=office|web|image|video|ai, FT_IN and FT_OUT name the files.
    #[tokio::test]
    #[ignore = "prints what is installed on this computer"]
    async fn feature_status_live() {
        println!("{}", serde_json::to_string(&get_feature_status().await.unwrap()).unwrap());
    }

    #[tokio::test]
    #[ignore = "needs Office, a browser, FFmpeg or Ollama"]
    async fn file_tools_live() {
        use tauri::ipc::{InvokeResponseBody, IpcResponse};
        let var = |name| std::env::var(name).unwrap_or_default();
        let (input, output) = (var("FT_IN"), var("FT_OUT"));
        let response = match var("FT_JOB").as_str() {
            "office" => convert_office_file(input).await,
            "web" => web_page_to_pdf(input).await,
            "image" => decode_image_file(input).await,
            "video" => {
                let saved = encode_video(&DownloadManager::default(), "t".into(), input, 60, output.into(), |_| {}).await;
                println!("{:?}", saved.unwrap());
                return;
            }
            _ => {
                let model = list_ai_models().await.unwrap().remove(0);
                println!("{}", ask_ai_model(model, "Translate the text to French. Reply with the translation only.".into(), input).await.unwrap());
                return;
            }
        };
        let InvokeResponseBody::Raw(bytes) = response.unwrap().body().unwrap() else { panic!("not raw") };
        std::fs::write(output, bytes).unwrap();
    }
}
