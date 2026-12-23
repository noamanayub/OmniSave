import { useEffect, useState } from "react";
import { Download } from "lucide-react";

import {
  DownloadButton,
  ImageFormatPicker,
  LoginCard,
  Section,
  TextActions,
} from "../../shared/components/StudioKit";
import { VenomOptionGroup } from "../../shared/components/VenomOptionGroup";
import type { DownloadJobItem } from "../../shared/types/media";
import { formatCompact } from "../../shared/utils/formatters";
import type { InstagramStudioState } from "./useInstagramStudio";

const COOKIE_BROWSERS = [
  { id: "none", label: "None" },
  { id: "chrome", label: "Chrome" },
  { id: "edge", label: "Edge" },
  { id: "firefox", label: "Firefox" },
];

/** Right-panel controls for Instagram: profile info, animated download button, format & caption actions. */
export function InstagramOptionsPanel({
  ig,
  latestJob,
}: {
  ig: InstagramStudioState;
  latestJob?: DownloadJobItem;
}) {
  const {
    modeTab,
    info,
    imageFormat,
    setImageFormat,
    browserCookies,
    setBrowserCookies,
    isSavingAsset,
    handleCopyText,
    handleSaveCaption,
    handleDownloadDp,
    handleDownloadCover,
    handleDownloadPost,
    handleDownloadAllPosts,
    handleDownloadItems,
    storiesData,
    activeHighlight,
    highlightItems,
    sessionStatus,
    isOpeningLogin,
    handleOpenInstagramLogin,
    handleLogoutInstagram,
  } = ig;

  const [dpFailed, setDpFailed] = useState(false);

  useEffect(() => {
    setDpFailed(false);
  }, [info?.dpUrl, info?.url]);

  const loginCard = (
    <LoginCard
      platform="Instagram"
      hint="Sign in once to download stories, highlights, and private accounts you follow."
      loggedIn={sessionStatus.loggedIn}
      isOpening={isOpeningLogin}
      onLogin={handleOpenInstagramLogin}
      onLogout={handleLogoutInstagram}
    />
  );

  if (!info) {
    return <div className="flex flex-col gap-3">{loginCard}</div>;
  }

  const dpSrc = !dpFailed ? info.dpUrl : null;
  const firstPost = info.posts[0];

  // Stories/Highlights tabs download the live stories or the opened highlight.
  const storyItems =
    modeTab === "stories" ? storiesData?.stories ?? [] : modeTab === "highlights" ? highlightItems : null;

  const bioText = [
    info.bio,
    info.bioLinks.length > 0 ? `Links:\n${info.bioLinks.join("\n")}` : "",
    info.publicEmails.length > 0 ? `Emails:\n${info.publicEmails.join("\n")}` : "",
    info.publicPhones.length > 0 ? `Phones:\n${info.publicPhones.join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const handlePrimaryDownload = () => {
    if (storyItems) {
      handleDownloadItems(storyItems);
      return;
    }
    if (modeTab === "profile") {
      handleDownloadDp();
      return;
    }
    if (modeTab === "posts" && info.posts.length > 1) {
      handleDownloadAllPosts();
      return;
    }
    if (firstPost) {
      handleDownloadPost(firstPost);
      return;
    }
    if (info.dpUrl) {
      handleDownloadDp();
    }
  };

  const idleLabel =
    modeTab === "profile"
      ? `Download DP (${imageFormat.toUpperCase()})`
      : modeTab === "posts" && info.posts.length > 1
        ? `Download All Posts (${info.posts.length})`
        : modeTab === "stories"
          ? `Download All Stories (${storyItems?.length ?? 0})`
          : modeTab === "highlights"
            ? activeHighlight
              ? `Download "${activeHighlight.title}" (${highlightItems.length})`
              : "Pick a Highlight"
          : firstPost?.isVideo
            ? "Download Reel MP4"
            : `Download Post (${imageFormat.toUpperCase()})`;

  return (
    <div className="flex flex-col gap-3">
      {/* Compact Profile Info Card */}
      <Section>
        <div className="flex min-w-0 items-start gap-3">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[var(--surface-subtle)] ring-1 ring-black/5">
            {dpSrc ? (
              <img
                src={dpSrc}
                alt={info.username}
                referrerPolicy="no-referrer"
                onError={() => setDpFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">
                {info.username.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[13px] font-bold leading-snug text-[var(--text-primary)]">
              {info.fullName || info.username}
            </h2>
            <p className="truncate text-[11px] font-semibold text-[var(--accent)]">
              @{info.username}
            </p>
            <div className="mt-1 flex flex-wrap gap-2 text-[10px] font-medium text-[var(--text-secondary)] tabular-nums">
              {info.postCount != null && <span>{formatCompact(info.postCount)} Posts</span>}
              {info.followers != null && <span>{formatCompact(info.followers)} Followers</span>}
              {info.following != null && <span>{formatCompact(info.following)} Following</span>}
            </div>
          </div>
        </div>
      </Section>

      {/* Main Black Animated Download Button (matching YouTube) */}
      <DownloadButton
        key={`${info.dpUrl}|${info.url}`}
        label={idleLabel}
        onClick={handlePrimaryDownload}
        latestJob={latestJob}
        isSaving={isSavingAsset}
        disabled={storyItems?.length === 0}
      />

      {/* Photo, Cover & DP Format Picker */}
      {(modeTab === "profile" || modeTab === "posts" || (modeTab === "reels" && Boolean(info.thumbnailUrl))) && (
        <ImageFormatPicker title="Image & Cover Format" value={imageFormat} onChange={setImageFormat} />
      )}

      {modeTab === "reels" && info.thumbnailUrl && (
        <Section title="Reel Cover">
          <button
            type="button"
            onClick={handleDownloadCover}
            disabled={isSavingAsset}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Download Reel Cover ({imageFormat.toUpperCase()})</span>
          </button>
        </Section>
      )}

      {/* Each tab shows only its own text actions: bio on Profile, caption on Reels/Posts. */}
      {modeTab === "profile" && bioText && (
        <TextActions
          title="Bio & Contacts"
          copyLabel="Copy Bio"
          onCopy={() => handleCopyText(bioText, "Bio & Contact Info")}
          onSave={() => handleSaveCaption(bioText, `${info.username}_bio`)}
        />
      )}

      {(modeTab === "reels" || modeTab === "posts") && info.caption && (
        <TextActions
          title="Caption"
          copyLabel="Copy Caption"
          onCopy={() => handleCopyText(info.caption, "Caption")}
          onSave={() => handleSaveCaption(info.caption, `${info.username}_caption`)}
        />
      )}

      {/* Single In-App Instagram Login Section */}
      {loginCard}

      {/* Optional Browser Cookies Fallback (only shown when not signed in directly) */}
      {!sessionStatus.loggedIn && (modeTab === "stories" || modeTab === "highlights") && (
        <Section title="Browser Cookies (Optional)">
          <VenomOptionGroup
            activeKey={browserCookies}
            pillRadiusClass="rounded-xl"
            className="grid grid-cols-2 gap-1.5"
          >
            {(register) =>
              COOKIE_BROWSERS.map((b) => {
                const selected = browserCookies === b.id;
                return (
                  <button
                    key={b.id}
                    ref={register(b.id)}
                    type="button"
                    onClick={() => setBrowserCookies(b.id)}
                    className="rounded-xl bg-[var(--surface-subtle)] py-1.5 text-[11px] font-bold transition-colors duration-300"
                  >
                    <span
                      className={`relative z-20 transition-colors duration-500 ${
                        selected
                          ? "text-white dark:text-[#0F0F0F]"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {b.label}
                    </span>
                  </button>
                );
              })
            }
          </VenomOptionGroup>
        </Section>
      )}
    </div>
  );
}
