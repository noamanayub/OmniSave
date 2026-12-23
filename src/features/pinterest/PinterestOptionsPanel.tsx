import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

import {
  DownloadButton,
  ImageFormatPicker,
  LoginCard,
  Section,
  TextActions,
} from "../../shared/components/StudioKit";
import type { DownloadJobItem } from "../../shared/types/media";
import { formatCompact } from "../../shared/utils/formatters";
import type { PinterestStudioState } from "./usePinterestStudio";

const SMALL_BUTTON =
  "flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95 disabled:opacity-60";

/** Right-panel controls for Pinterest: profile info, download button, image format, caption and login. */
export function PinterestOptionsPanel({
  pin,
  latestJob,
}: {
  pin: PinterestStudioState;
  latestJob?: DownloadJobItem;
}) {
  const { modeTab, info, videos, images, imageFormat, setImageFormat, isSaving, isBatching } = pin;

  const [dpFailed, setDpFailed] = useState(false);
  useEffect(() => setDpFailed(false), [info?.profile.dpUrl]);

  const loginCard = (
    <LoginCard
      platform="Pinterest"
      hint="Sign in once to open your secret boards and private pins."
      loggedIn={pin.loggedIn}
      isOpening={pin.isOpeningLogin}
      onLogin={pin.handleOpenLogin}
      onLogout={pin.handleLogout}
    />
  );

  if (!info) {
    return <div className="flex flex-col gap-3">{loginCard}</div>;
  }

  const { profile } = info;
  const displayName = profile.fullName || profile.username || "Pinterest";
  const format = imageFormat.toUpperCase();
  const isBoard = info.kind === "board";

  // The Boards tab saves the opened board as a whole.
  const tabItems =
    modeTab === "videos" ? videos : modeTab === "images" ? images : modeTab === "boards" && isBoard ? info.items : [];
  const isGif = tabItems.length === 1 && /\.gif$/i.test(tabItems[0].mediaUrl);

  const label =
    modeTab === "profile"
      ? `Download DP (${format})`
      : modeTab === "boards"
        ? isBoard
          ? `Download Whole Board (${tabItems.length})`
          : "Open a Board First"
        : modeTab === "videos"
          ? tabItems.length === 0
            ? "No Videos Here"
            : tabItems.length === 1
              ? "Download Video MP4"
              : `Download All Videos (${tabItems.length})`
          : tabItems.length === 0
            ? "No Images Here"
            : tabItems.length === 1
              ? `Download Image (${isGif ? "GIF" : format})`
              : `Download All Images (${tabItems.length})`;

  const handlePrimaryDownload = () => {
    if (modeTab !== "profile") {
      pin.handleDownloadItems(tabItems);
    } else if (profile.dpUrl) {
      pin.handleSaveImage(profile.dpUrl, `${profile.username}_pinterest_dp`, `@${profile.username} Profile DP`);
    }
  };

  // One pin has one caption; boards and profiles export every caption of the open tab.
  const captions =
    info.kind === "pin"
      ? info.caption
      : [...new Set(tabItems.map((i) => i.caption).filter(Boolean))].join("\n\n\n");
  const captionStem = info.kind === "pin" ? `pinterest_${info.items[0]?.id ?? "pin"}_caption` : `${info.title}_captions`;
  const bioText = [profile.bio, profile.websiteUrl].filter(Boolean).join("\n\n");

  return (
    <div className="flex flex-col gap-3">
      <Section>
        <div className="flex min-w-0 items-start gap-3">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[var(--surface-subtle)] ring-1 ring-black/5">
            {profile.dpUrl && !dpFailed ? (
              <img
                src={profile.dpUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setDpFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">
                {displayName.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 text-[13px] font-bold leading-snug text-[var(--text-primary)]">
              {info.title || displayName}
            </h2>
            {profile.username && (
              <p className="truncate text-[11px] font-semibold text-[var(--accent)]">@{profile.username}</p>
            )}
            <div className="mt-1 flex flex-wrap gap-2 text-[10px] font-medium text-[var(--text-secondary)] tabular-nums">
              {profile.pinCount != null && <span>{formatCompact(profile.pinCount)} Pins</span>}
              {profile.followers != null && <span>{formatCompact(profile.followers)} Followers</span>}
              {profile.following != null && <span>{formatCompact(profile.following)} Following</span>}
            </div>
          </div>
        </div>
      </Section>

      <DownloadButton
        key={info.url}
        label={label}
        onClick={handlePrimaryDownload}
        latestJob={latestJob}
        isSaving={isSaving || isBatching}
        disabled={modeTab === "profile" ? !profile.dpUrl : tabItems.length === 0}
      />

      {isBatching && (
        <button type="button" onClick={pin.handleStopBatch} className={SMALL_BUTTON}>
          <X className="h-3.5 w-3.5" strokeWidth={2} />
          <span>Stop After This File</span>
        </button>
      )}

      {(modeTab === "profile" || (tabItems.some((i) => !i.isVideo) && !isGif)) && (
        <ImageFormatPicker title="Image Format" value={imageFormat} onChange={setImageFormat} />
      )}

      {modeTab === "profile" && profile.coverUrl && (
        <Section title="Profile Cover">
          <button
            type="button"
            onClick={() =>
              pin.handleSaveImage(
                profile.coverUrl!,
                `${profile.username}_pinterest_cover`,
                `@${profile.username} Profile Cover`,
              )
            }
            disabled={isSaving || isBatching}
            className={SMALL_BUTTON}
          >
            <Download className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Download Cover ({format})</span>
          </button>
        </Section>
      )}

      {modeTab === "profile" && bioText && (
        <TextActions
          title="Bio & Website"
          copyLabel="Copy Bio"
          onCopy={() => pin.handleCopyText(bioText, "Bio")}
          onSave={() => pin.handleSaveText(bioText, `${profile.username}_pinterest_bio`)}
        />
      )}

      {modeTab !== "profile" && captions && (
        <TextActions
          title={info.kind === "pin" ? "Caption" : "All Captions"}
          copyLabel={info.kind === "pin" ? "Copy Caption" : "Copy All"}
          onCopy={() => pin.handleCopyText(captions, info.kind === "pin" ? "Caption" : "Captions")}
          onSave={() => pin.handleSaveText(captions, captionStem)}
        />
      )}

      {loginCard}
    </div>
  );
}
