export type MediaKind = "long_video" | "short" | "live_stream" | "channel" | "unknown";

export type DownloadMode = "video_with_audio" | "audio_only" | "video_only" | "live_stream";

export type StudioModeTab = "video_with_audio" | "audio_only" | "video_only" | "images";

export interface VideoFormatOption {
  formatId: string;
  label: string;
  height: number;
  width?: number | null;
  fps?: number | null;
  ext: string;
  vcodec: string;
  filesizeApprox?: number | null;
  hasAudio: boolean;
}

export interface AudioFormatOption {
  formatId: string;
  label: string;
  ext: string;
  abr?: number | null;
  acodec: string;
  filesizeApprox?: number | null;
}

export interface ImageAsset {
  kind: "thumbnail" | "channel_dp" | "channel_banner" | string;
  label: string;
  url: string;
  width?: number | null;
  height?: number | null;
}

export interface MediaInfo {
  id: string;
  url: string;
  title: string;
  description: string;
  keywords: string[];
  channelName: string;
  channelUrl?: string | null;
  durationSeconds?: number | null;
  viewCount?: number | null;
  uploadDate?: string | null;
  isLive: boolean;
  isShort: boolean;
  mediaKind: MediaKind;
  previewVideoUrl?: string | null;
  previewAudioUrl?: string | null;
  thumbnailUrl?: string | null;
  channelAvatarUrl?: string | null;
  channelBannerUrl?: string | null;
  imageAssets: ImageAsset[];
  videoFormats: VideoFormatOption[];
  audioFormats: AudioFormatOption[];
}

export interface DownloadRequest {
  jobId: string;
  url: string;
  title: string;
  mode: DownloadMode;
  maxHeight?: number | null;
  audioFormat?: string | null;
  videoContainer?: string | null;
  outputDir: string;
  liveFromStart: boolean;
  embedThumbnail: boolean;
}

export interface DownloadProgressEvent {
  jobId: string;
  status: "starting" | "downloading" | "processing" | "completed" | "failed" | string;
  percent: number;
  speed: string;
  eta: string;
  filePath?: string | null;
  message?: string | null;
}

export interface DownloadJobItem {
  jobId: string;
  title: string;
  channelName: string;
  thumbnailUrl?: string | null;
  modeLabel: string;
  mediaType: "video" | "audio" | "image" | "document";
  status: "starting" | "downloading" | "processing" | "completed" | "failed";
  percent: number;
  speed: string;
  eta: string;
  filePath?: string | null;
  message?: string | null;
  createdAt: number;
}

export type ImageFormat = "jpg" | "png" | "webp" | "avif";

export interface ImageDownloadRequest {
  url: string;
  fileStem: string;
  /** "gif" keeps an animated file unchanged. */
  targetFormat: ImageFormat | "gif";
  outputDir: string;
}

export interface ImageDownloadResult {
  filePath: string;
  format: string;
  width: number;
  height: number;
  bytes: number;
}

export interface ToolchainStatus {
  ytDlpFound: boolean;
  ytDlpPath?: string | null;
  ytDlpVersion?: string | null;
  ffmpegFound: boolean;
  ffmpegPath?: string | null;
  ffmpegVersion?: string | null;
  defaultDownloadDir: string;
  offlineModelsDir: string;
}

export interface OfflineModelSlot {
  id: string;
  name: string;
  backend: string;
  capability: string;
  installed: boolean;
  description: string;
}

export type InstagramModeTab = "reels" | "posts" | "profile" | "stories" | "highlights";

export type InstagramKind = "reel" | "post" | "story" | "profile" | "unknown";

export interface InstagramPostItem {
  id: string;
  url: string;
  isVideo: boolean;
  thumbnailUrl?: string | null;
  mediaUrl?: string | null;
  caption: string;
  likeCount?: number | null;
  timestamp?: number | null;
}

export interface InstagramHighlight {
  id: string;
  title: string;
  coverUrl?: string | null;
  url: string;
}

export interface YouTubeSessionStatus {
  loggedIn: boolean;
  accountName?: string | null;
  handle?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
}

export interface InstagramSessionStatus {
  loggedIn: boolean;
  userId?: string | null;
}

export interface InstagramStories {
  username: string;
  stories: InstagramPostItem[];
  highlights: InstagramHighlight[];
  notice?: string | null;
}

export interface InstagramBioLink {
  title: string;
  url: string;
}

export interface InstagramDetail {
  label: string;
  value: string;
}

export interface InstagramInfo {
  kind: InstagramKind;
  url: string;
  username: string;
  fullName: string;
  bio: string;
  bioLinks: string[];
  bioLinkItems?: InstagramBioLink[];
  publicEmails: string[];
  publicPhones: string[];
  category?: string | null;
  dpUrl?: string | null;
  followers?: number | null;
  following?: number | null;
  postCount?: number | null;
  isPrivate: boolean;
  accountDetails: InstagramDetail[];
  caption: string;
  previewVideoUrl?: string | null;
  thumbnailUrl?: string | null;
  posts: InstagramPostItem[];
  notice?: string | null;
}

export type PinterestModeTab = "videos" | "images" | "boards" | "profile";

export interface PinterestItem {
  id: string;
  isVideo: boolean;
  thumbnailUrl?: string | null;
  mediaUrl: string;
  caption: string;
  width?: number | null;
  height?: number | null;
}

export interface PinterestBoard {
  id: string;
  name: string;
  url: string;
  coverUrl?: string | null;
  pinCount?: number | null;
}

export interface PinterestProfile {
  username: string;
  fullName: string;
  bio: string;
  websiteUrl?: string | null;
  dpUrl?: string | null;
  coverUrl?: string | null;
  followers?: number | null;
  following?: number | null;
  pinCount?: number | null;
}

export interface PinterestInfo {
  kind: "pin" | "board" | "profile";
  url: string;
  title: string;
  caption: string;
  profile: PinterestProfile;
  items: PinterestItem[];
  boards: PinterestBoard[];
  notice?: string | null;
}

export interface PinterestSessionStatus {
  loggedIn: boolean;
}
