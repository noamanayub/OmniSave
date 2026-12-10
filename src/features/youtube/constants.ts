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

export const MODE_TABS: Array<{ id: StudioModeTab; label: string; icon: typeof Film }> = [
  { id: "video_with_audio", label: "Video + Audio", icon: Film },
  { id: "audio_only", label: "Music & Audio", icon: Music },
  { id: "video_only", label: "Video Only", icon: VolumeX },
  { id: "images", label: "Thumbnails", icon: ImageIcon },
];
