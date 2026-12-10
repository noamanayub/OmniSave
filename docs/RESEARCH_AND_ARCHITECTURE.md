# Research and System Architecture

## 1. Peer-Reviewed Foundations in Adaptive Multimedia Systems

This desktop application is designed around established principles from peer-reviewed multimedia systems research:

1. **HTTP Adaptive Bitrate Streaming (MPEG-DASH, HLS, and CMAF)**
   - Modern video platforms deliver high-resolution media (1080p, 1440p, 4K, 8K) using segmented adaptive formats (MPEG-DASH `.mpd` and HLS `.m3u8`) backed by fragmented MP4 (`fMP4`) and Common Media Application Format (CMAF).
   - Because video and audio tracks are transmitted as independent elementary streams above 720p, reliable client downloaders must explicitly select compatible video+audio pairs and multiplex (mux) them into a synchronized container (MP4/MKV) via FFmpeg to guarantee complete playback without missing audio or A/V drift.
2. **Client-Side Playback and Buffer Management**
   - Control-theoretic streaming research, including *A Control-Theoretic Approach for Dynamic Adaptive Video Streaming over HTTP* (ACM SIGCOMM, Yin et al.) and *From Theory to Practice: Improving Bitrate Adaptation in the DASH Reference Player* (ACM Multimedia, Spiteri et al.), demonstrates that smooth desktop playback depends on separating network I/O, buffer management, and hardware-accelerated decoding from the UI thread.
   - Hardware acceleration (GPU decoding for H.264, VP9, AV1) and non-blocking I/O prevent frame drops and UI jank on desktop systems.

## 2. Production Open-Source Patterns (Tauri v2 + Rust + yt-dlp + FFmpeg)

Industry-proven open-source desktop downloaders built with Rust and Tauri v2 follow the **"Thin UI, Thick Rust Core, External Media Engine"** architecture:

```text
+------------------------------------------------------------------+
|  Frontend UI (React 19 + TypeScript + Tailwind CSS v4 + Vite)    |
|  - Three-column Apple-inspired glassmorphic YouTube-branded UI   |
|  - Built-in Video Player, Audio Player (Waveform), Image Viewer  |
|  - Real-time download queue via Tauri Events                     |
+--------------------------------+---------------------------------+
                                 | Tauri v2 IPC (Commands & Events)
+--------------------------------v---------------------------------+
|  Rust Backend Core (src-tauri, Tokio Async Runtime)              |
|  - URL classifier (Long, Short, Live, Channel)                   |
|  - Format matrix builder & strict mode-to-stream mapper          |
|  - Process orchestrator (yt-dlp + FFmpeg, no shell, no popup)    |
|  - Native Rust image converter (JPG, PNG, WEBP, AVIF via image)  |
|  - Future-ready Offline AI Model Trait (Candle / ONNX / Whisper) |
+---------------+----------------------------------+---------------+
                |                                  |
+---------------v--------------+  +----------------v---------------+
|  yt-dlp Engine               |  |  FFmpeg Muxer & Transcoder     |
|  - Metadata & stream resolve |  |  - Lossless A/V muxing         |
|  - Live DVR & Shorts support |  |  - Audio extraction (MP3/FLAC) |
|  - Channel DP & Banner fetch |  |  - Thumbnail/metadata embed    |
+------------------------------+  +--------------------------------+
```

## 3. Why Rust + Tauri v2 for Future Offline AI Models

The user plans to add offline AI models (such as local transcription, summarization, audio separation, or upscaling) in future versions. Rust + Tauri v2 is the optimal foundation:

1. **Zero-Overhead Native Execution**: Rust compiles to native machine code with deterministic memory safety and no garbage-collection pauses.
2. **Direct Ecosystem Support for Local AI**:
   - **Candle** (Hugging Face pure-Rust ML framework): Runs quantized LLMs, Whisper, and encoders directly in-process with CUDA, Metal, or AVX2 CPU fallback.
   - **ONNX Runtime (`ort` crate)**: High-performance cross-platform inference for vision, audio, and embedding models with DirectML (Windows GPU), CUDA, or CoreML.
   - **whisper-rs**: Native bindings to `whisper.cpp` for fast offline speech-to-text subtitles and transcripts.
3. **Built-in Extensibility Hook**: In Phase 2, we define a clean `src-tauri/src/ai_runtime.rs` trait module (`OfflineModelProvider`, `ModelCapabilities`, `InferenceJob`) and an `app_data_dir/models/` directory layout so future offline models plug straight into the existing async Tokio worker pool without refactoring the app.

## 4. Complete Media Mode Matrix

| User Selected Mode | Target Content | Stream Selection & Processing | Output Guarantee |
| :--- | :--- | :--- | :--- |
| **Video + Audio (MP4)** | Long, Short, Live | Best video (H.264/VP9/AV1) + best audio (M4A/Opus) merged to MP4 via FFmpeg | Complete playable MP4 with synchronized audio |
| **Music / Audio** | Long, Short, Music | Best audio track extracted via FFmpeg into MP3, M4A, OPUS, WAV, or FLAC + cover art | Complete tagged audio file with embedded thumbnail |
| **Video Without Audio** | Long, Short | Video-only stream (`bv*`) remuxed with audio stripped (`-an`) | Clean silent MP4/WEBM video file |
| **Live Stream** | Active or Archived Live | `--live-from-start` (DVR) or live segment capture merged cleanly via FFmpeg | Playable MP4 recording with safe stop support |
| **Thumbnail** | Any Video / Short / Live | Highest resolution thumbnail downloaded and converted via Rust `image` / FFmpeg | Clean JPG, PNG, WEBP, or AVIF image |
| **Channel DP & Banner** | Channel or Video's Channel | Channel avatar (DP) and channel banner extracted from channel metadata | Full-resolution JPG, PNG, WEBP, or AVIF assets |
