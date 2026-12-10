import { Film, Image as ImageIcon, Music, VolumeX } from "lucide-react";

import type { StudioModeTab } from "../../shared/types/media";

export const AUDIO_FORMATS: Array<{ id: string; label: string; detail: string }> = [
  { id: "mp3", label: "MP3", detail: "Plays everywhere" },
  { id: "m4a", label: "M4A", detail: "Best for Apple devices" },
  { id: "opus", label: "OPUS", detail: "Small file size" },
  { id: "wav", label: "WAV", detail: "Full quality, large file" },
  { id: "flac", label: "FLAC", detail: "Best quality" },
];

export const IMAGE_FORMATS = ["jpg", "png", "webp", "avif"] as const;

export const VIDEO_CONTAINERS: Array<{ id: string; label: string }> = [
  { id: "mp4", label: "MP4" },
  { id: "mkv", label: "MKV" },
  { id: "webm", label: "WEBM" },
];

// Venom ink colors match the YouTube Studio showcase cards.
export const MODE_TABS: Array<{ id: StudioModeTab; label: string; icon: typeof Film; color: string }> = [
  { id: "video_with_audio", label: "Video + Audio", icon: Film, color: "#134E5E" },
  { id: "audio_only", label: "Music & Audio", icon: Music, color: "#E11D2E" },
  { id: "video_only", label: "Video Only", icon: VolumeX, color: "#111A2E" },
  { id: "images", label: "Thumbnails", icon: ImageIcon, color: "#1E6BFF" },
];
