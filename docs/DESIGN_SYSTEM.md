# Design System and UI Specification

## 1. Visual Direction (Reference-Inspired + YouTube Brand Identity)

Our desktop UI blends the serene, tactile macOS glassmorphic layout from the user's reference image with the bold, unmistakable energy of **YouTube brand colors**:

- **Reference Layout DNA**:
  - Soft, frosted light-gray outer window canvas (`#F3F5F9` / translucent white `#FFFFFF` with `backdrop-filter: blur(24px)`) and generous `24px` outer corner radius.
  - Three-column desktop architecture:
    1. **Left Navigation Rail** (`216px`): Brand mark at top, clean navigation items with a flush-left rounded active pill (`rounded-r-full`) in YouTube Red (`#FF0000`) with soft crimson glow, and quick settings/theme toggle at bottom.
    2. **Center Studio Canvas** (fluid): Top pill search/URL input bar with instant paste & fetch action, category/mode tabs cleanly spaced without decorative dots, rich **Live Media Preview Stage** (Video Player, Audio Player, or Image Viewer depending on mode), and format/quality selector cards.
    3. **Right Activity & Floating Player Column** (`320px`): Live Download Queue and Recent Downloads list at top (clean rows with circular thumbnails, progress bars, and waveform/status badges without decorative dots), anchored by a **Floating Glassmorphic Now-Playing Card** at the bottom-right with album/video art, live scrubber, playback controls, and quick download button.

## 2. YouTube Brand Color Palette

- **Primary Brand Accent**: YouTube Red `#FF0000`
- **Accent Hover / Pressed**: Deep Red `#D90000` / `#B80000`
- **Accent Soft Tint**: `rgba(255, 0, 0, 0.08)` for subtle active surfaces
- **Light Mode Surfaces**:
  - Window Canvas: `#F4F6F9`
  - Elevated Card Surface: `#FFFFFF`
  - Frosted Glass Panel: `rgba(255, 255, 255, 0.78)` with subtle `1px solid rgba(15, 15, 15, 0.06)`
  - Primary Text: `#0F0F0F`
  - Secondary Text: `#606060`
- **Dark Mode Surfaces** (optional toggle in Themes):
  - Window Canvas: `#0F0F0F`
  - Elevated Card Surface: `#181818`
  - Frosted Glass Panel: `rgba(28, 28, 28, 0.82)`
  - Primary Text: `#F1F1F1`
  - Secondary Text: `#AAAAAA`

## 3. Brand Identity and Custom Logo

- **App Name**: **TubePulse**
- **Logo Concept**: Inspired by the iconic, ultra-memorable geometry of YouTube, Netflix, TikTok, Instagram, and LinkedIn:
  - A rounded squircle badge in signature YouTube Red (`#FF0000` to `#CC0000` subtle depth gradient).
  - Inside: a bold, precision-cut white play-arrow fused with a downward download pulse notch, creating an instant silhouette that reads cleanly as both "play media" and "fast native download" at any size from 16px tray icon to 512px app icon.

## 4. Built-in Media Preview & Playback Systems

1. **Video Watching System (Video Player)**
   - Plays direct resolved preview stream or downloaded local video file.
   - Custom YouTube-red progress scrubber with buffered track indicator, play/pause, skip back/forward 10s, volume slider + mute, playback speed selector (`0.5x` to `2x`), aspect-ratio support (16:9 Long/Live and 9:16 Shorts), Picture-in-Picture, and Fullscreen mode.
2. **Audio Listening System (Audio Player)**
   - Dedicated rich audio player bar and bottom-right floating glassmorphic player card.
   - Real-time canvas/SVG animated waveform visualizer synchronized with audio playback, cover art backdrop with frosted glass controls, scrub bar, skip controls, volume, and instant download trigger.
3. **Image Preview System (Thumbnails, Channel DP & Banner Viewer)**
   - Clean interactive image stage with zoom controls (`100%`, `150%`, `200%`, Fit), full-resolution lightbox view, resolution dimensions badge, format switcher (JPG, PNG, WEBP, AVIF), and one-click download button.
   - Toggle seamlessly between **Video Thumbnail**, **Channel Profile DP**, and **Channel Banner** right from the preview workspace.

## 5. Strict Cleanliness Rules (from DONT_DO.md)

- Zero em dashes or en dashes in any UI label or message.
- Zero dots or circles placed next to text labels, channel names, or active tabs.
- Zero lines under, above, or beside images and text captions.
- Zero emoji icons; 100% Lucide React outline icons + custom geometric SVG logo.
- Smooth GPU-composited transitions (`150ms` to `280ms`, `cubic-bezier(0.22, 1, 0.36, 1)`) with `@media (prefers-reduced-motion: reduce)` support.
