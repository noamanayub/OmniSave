import { useEffect, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowDown,
  Check,
  Copy,
  Download,
  FileText,
  LogIn,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import { VenomOptionGroup } from "../../shared/components/VenomOptionGroup";
import type { DownloadJobItem } from "../../shared/types/media";
import type { InstagramStudioState } from "./useInstagramStudio";

const IMAGE_FORMATS: Array<"jpg" | "png" | "webp" | "avif"> = ["jpg", "png", "webp", "avif"];
const COOKIE_BROWSERS = [
  { id: "none", label: "None" },
  { id: "chrome", label: "Chrome" },
  { id: "edge", label: "Edge" },
  { id: "firefox", label: "Firefox" },
];

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-[18px] bg-[var(--surface-card)] p-3.5 shadow-[0_8px_22px_rgba(15,15,15,0.05)]">
      {title && (
        <h3 className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
          {title}
        </h3>
      )}
      {children}
    </section>
  );
}

function formatCompact(n?: number | null): string {
  if (n == null) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

type ButtonPhase = "idle" | "downloading" | "success" | "failed";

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
  const [buttonPhase, setButtonPhase] = useState<ButtonPhase>("idle");
  const [trackedJobId, setTrackedJobId] = useState<string | null>(null);

  useEffect(() => {
    setDpFailed(false);
    setButtonPhase("idle");
    setTrackedJobId(null);
  }, [info?.dpUrl, info?.url]);

  useEffect(() => {
    if (!latestJob || !info) return;

    if (
      latestJob.status === "starting" ||
      latestJob.status === "downloading" ||
      latestJob.status === "processing"
    ) {
      setTrackedJobId(latestJob.jobId);
      setButtonPhase("downloading");
      return;
    }

    if (trackedJobId && latestJob.jobId === trackedJobId) {
      if (latestJob.status === "completed") {
        setButtonPhase("success");
        const t = window.setTimeout(() => {
          setButtonPhase("idle");
          setTrackedJobId(null);
        }, 3200);
        return () => window.clearTimeout(t);
      }
      if (latestJob.status === "failed") {
        setButtonPhase("failed");
        const t = window.setTimeout(() => {
          setButtonPhase("idle");
          setTrackedJobId(null);
        }, 3000);
        return () => window.clearTimeout(t);
      }
    }
  }, [latestJob, info, trackedJobId]);

  const loginCard = (
    <Section title="Instagram Login">
      {sessionStatus.loggedIn ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-500/10 px-3 py-2">
          <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span>Connected</span>
          </span>
          <button
            type="button"
            onClick={handleLogoutInstagram}
            className="flex items-center gap-1 rounded-full bg-[var(--surface-card)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--text-primary)] transition hover:text-red-600 dark:hover:text-red-400"
          >
            <LogOut className="h-3 w-3" strokeWidth={2} />
            <span>Sign Out</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
            Sign in once to download stories, highlights, and private accounts you follow.
          </p>
          <button
            type="button"
            onClick={handleOpenInstagramLogin}
            disabled={isOpeningLogin}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F0F0F] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#242424] active:scale-95 disabled:opacity-60 dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200"
          >
            <LogIn className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Sign in to Instagram</span>
          </button>
        </div>
      )}
    </Section>
  );

  if (!info) {
    return <div className="flex flex-col gap-3">{loginCard}</div>;
  }

  const dpSrc = !dpFailed ? info.dpUrl : null;
  const firstPost = info.posts[0];
  const downloadPercent =
    buttonPhase === "downloading" && latestJob ? Math.round(latestJob.percent) : 0;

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
      <button
        type="button"
        onClick={handlePrimaryDownload}
        disabled={buttonPhase === "downloading" || isSavingAsset || storyItems?.length === 0}
        className={`group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-full px-6 py-3 text-sm font-bold transition-all duration-300 active:scale-95 disabled:cursor-wait ${
          buttonPhase === "success"
            ? "bg-emerald-600 text-white shadow-[0_10px_24px_rgba(5,150,105,0.34)]"
            : buttonPhase === "failed"
              ? "animate-btn-glitch bg-red-600 text-white shadow-[0_10px_24px_rgba(220,38,38,0.34)]"
              : "bg-[#0F0F0F] text-white shadow-[0_10px_24px_rgba(15,15,15,0.26)] hover:bg-[#222222] dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200"
        }`}
      >
        {buttonPhase === "downloading" && (
          <span
            className="pointer-events-none absolute inset-y-0 left-0 bg-white/15 transition-all duration-200 dark:bg-black/15"
            style={{ width: `${Math.max(8, downloadPercent)}%` }}
          />
        )}

        <span className="relative z-10 flex items-center gap-2">
          {buttonPhase === "downloading" || isSavingAsset ? (
            <>
              <ArrowDown className="animate-download-arrow h-[18px] w-[18px]" strokeWidth={2.4} />
              <span className="tabular-nums">
                {downloadPercent > 0 ? `Downloading ${downloadPercent}%` : "Downloading..."}
              </span>
            </>
          ) : buttonPhase === "success" ? (
            <>
              <Check className="animate-check-pop h-[18px] w-[18px]" strokeWidth={2.6} />
              <span>Success</span>
            </>
          ) : buttonPhase === "failed" ? (
            <>
              <AlertTriangle className="h-[18px] w-[18px]" strokeWidth={2.2} />
              <span>Failed</span>
            </>
          ) : (
            <>
              <Download
                className="h-[18px] w-[18px] transition-transform duration-200 group-hover:translate-y-0.5"
                strokeWidth={2.2}
              />
              <span>{idleLabel}</span>
            </>
          )}
        </span>
      </button>

      {/* Photo, Cover & DP Format Picker */}
      {(modeTab === "profile" || modeTab === "posts" || (modeTab === "reels" && Boolean(info.thumbnailUrl))) && (
        <Section title="Image & Cover Format">
          <VenomOptionGroup
            activeKey={imageFormat}
            pillRadiusClass="rounded-xl"
            className="grid grid-cols-4 gap-1.5"
          >
            {(register) =>
              IMAGE_FORMATS.map((fmt) => {
                const selected = imageFormat === fmt;
                return (
                  <button
                    key={fmt}
                    ref={register(fmt)}
                    type="button"
                    onClick={() => setImageFormat(fmt)}
                    className="rounded-xl bg-[var(--surface-subtle)] py-1.5 text-[11px] font-bold uppercase transition-colors duration-300"
                  >
                    <span
                      className={`relative z-20 transition-colors duration-500 ${
                        selected
                          ? "text-white dark:text-[#0F0F0F]"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {fmt}
                    </span>
                  </button>
                );
              })
            }
          </VenomOptionGroup>
        </Section>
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
        <Section title="Bio & Contacts">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => handleCopyText(bioText, "Bio & Contact Info")}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
            >
              <Copy className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Copy Bio</span>
            </button>
            <button
              type="button"
              onClick={() => handleSaveCaption(bioText, `${info.username}_bio`)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
            >
              <FileText className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Save .txt</span>
            </button>
          </div>
        </Section>
      )}

      {(modeTab === "reels" || modeTab === "posts") && info.caption && (
        <Section title="Caption">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => handleCopyText(info.caption, "Caption")}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
            >
              <Copy className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Copy Caption</span>
            </button>
            <button
              type="button"
              onClick={() => handleSaveCaption(info.caption, `${info.username}_caption`)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-95"
            >
              <FileText className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Save .txt</span>
            </button>
          </div>
        </Section>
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
