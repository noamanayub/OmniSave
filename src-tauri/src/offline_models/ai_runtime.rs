use std::path::PathBuf;

use crate::shared::binaries::offline_models_dir;
use crate::shared::models::OfflineModelSlot;

/// Trait designed for future offline AI inference engines in Rust
/// (such as Candle, ONNX Runtime via `ort`, and `whisper-rs`).
#[allow(dead_code)]
pub trait OfflineModelEngine: Send + Sync {
    fn engine_name(&self) -> &'static str;
    fn models_directory(&self) -> PathBuf;
    fn is_ready(&self) -> bool;
}

pub struct LocalModelRegistry {
    models_root: PathBuf,
}

impl LocalModelRegistry {
    pub fn new() -> Self {
        let root = offline_models_dir();
        let _ = std::fs::create_dir_all(&root);
        Self { models_root: root }
    }

    pub fn list_supported_slots(&self) -> Vec<OfflineModelSlot> {
        vec![
            OfflineModelSlot {
                id: "whisper-local".to_string(),
                name: "Auto Subtitles".to_string(),
                backend: "Offline".to_string(),
                capability: "Subtitles".to_string(),
                installed: self.models_root.join("ggml-base.bin").is_file(),
                description: "Turn speech into subtitles and written transcripts, right on your computer.".to_string(),
            },
            OfflineModelSlot {
                id: "candle-summarizer".to_string(),
                name: "Video Summary".to_string(),
                backend: "Offline".to_string(),
                capability: "Summaries".to_string(),
                installed: self.models_root.join("summarizer.gguf").is_file(),
                description: "Get a short summary, chapters and notes for any video you download.".to_string(),
            },
            OfflineModelSlot {
                id: "onnx-audio-stem".to_string(),
                name: "Vocal & Music Splitter".to_string(),
                backend: "Offline".to_string(),
                capability: "Audio".to_string(),
                installed: self.models_root.join("stem-separator.onnx").is_file(),
                description: "Separate the singer's voice from the music in any song you download.".to_string(),
            },
        ]
    }
}

impl OfflineModelEngine for LocalModelRegistry {
    fn engine_name(&self) -> &'static str {
        "OmniSave Offline AI"
    }

    fn models_directory(&self) -> PathBuf {
        self.models_root.clone()
    }

    fn is_ready(&self) -> bool {
        self.models_root.is_dir()
    }
}
