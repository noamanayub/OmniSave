import {
  Copy,
  Download,
  ExternalLink,
  FileText,
  Film,
  Grid3X3,
  History,
  Mail,
  Phone,
  Sparkles,
  UserCircle2,
} from "lucide-react";

import { ImageViewer } from "../../shared/components/ImageViewer";
import type { PageTab } from "../../shared/components/PageTabs";
import { VideoPlayer } from "../../shared/components/VideoPlayer";
import type { ImageAsset, InstagramModeTab } from "../../shared/types/media";
import { InstagramDeckHero } from "./InstagramDeckHero";
import { InstagramStoriesView } from "./InstagramStoriesView";
import type { InstagramStudioState } from "./useInstagramStudio";

// Venom ink colors follow the same rich per-tab pill style as YouTube Studio.
export const INSTAGRAM_TABS: PageTab<InstagramModeTab>[] = [
  { id: "reels", label: "Reels", icon: Film, color: "#134E5E" },
  { id: "posts", label: "Posts", icon: Grid3X3, color: "#E11D2E" },
  { id: "profile", label: "Profile & Bio", icon: UserCircle2, color: "#1E6BFF" },
  { id: "stories", label: "Stories", icon: Sparkles, color: "#D62976" },
  { id: "highlights", label: "Highlights", icon: History, color: "#111A2E" },
];

export function InstagramStudio({ ig }: { ig: InstagramStudioState }) {
  const {
    modeTab,
    setModeTab,
    info,
    handleCopyText,
    handleSaveCaption,
    handleDownloadPost,
  } = ig;

  const dpAssets: ImageAsset[] = info?.dpUrl
    ? [
        {
          kind: "channel_dp",
          label: `@${info.username} Profile DP`,
          url: info.dpUrl,
        },
      ]
    : [];

  const coverAssets: ImageAsset[] = info?.thumbnailUrl
    ? [
        {
          kind: "thumbnail",
          label: `@${info.username} Reel Cover`,
          url: info.thumbnailUrl,
        },
      ]
    : [];

  const postPhotoAssets: ImageAsset[] =
    info?.posts
      .filter((p) => !p.isVideo && (p.mediaUrl || p.thumbnailUrl))
      .map((p, i) => ({
        kind: "thumbnail",
        label: `Post ${i + 1}`,
        url: p.mediaUrl || p.thumbnailUrl!,
      })) ?? [];

  return (
    <div className="flex flex-col gap-4 pb-6">
      {!info ? (
        <InstagramDeckHero onSelectTab={setModeTab} />
      ) : (
        <div className="flex flex-col gap-4">
          {info.notice && (
            <div className="rounded-2xl bg-[var(--accent-soft)] px-4 py-3 text-xs font-semibold text-[var(--accent)]">
              {info.notice}
            </div>
          )}

          {/* Tab-Filtered Main Preview Stage (same clean pattern as YouTubeStudio) */}
          {modeTab === "profile" ? (
            <div className="flex flex-col gap-4">
              <ImageViewer assets={dpAssets} activeIndex={0} title={`@${info.username} Profile DP`} />

              <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
                <h3 className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  Account Details
                </h3>
                <p className="mb-3 text-sm font-bold text-[var(--text-primary)]">
                  {info.fullName} <span className="font-medium text-[var(--text-secondary)]">@{info.username}</span>
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    ["Followers", info.followers],
                    ["Following", info.following],
                    ["Posts", info.postCount],
                  ].map(([label, n]) => (
                    <div key={label} className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-center">
                      <p className="text-sm font-extrabold text-[var(--text-primary)]">
                        {n == null ? "-" : Number(n).toLocaleString()}
                      </p>
                      <p className="text-[10px] font-semibold text-[var(--text-secondary)]">{label}</p>
                    </div>
                  ))}
                </div>
                {info.accountDetails.length > 0 && (
                  <dl className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {info.accountDetails.map((d) => (
                      <div
                        key={d.label}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                      >
                        <dt className="shrink-0 font-semibold text-[var(--text-secondary)]">{d.label}</dt>
                        <dd className="truncate text-right font-bold text-[var(--text-primary)]" title={d.value}>
                          {d.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </section>

              <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                    Complete Bio & Public Info
                  </h3>
                  {info.category && (
                    <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                      {info.category}
                    </span>
                  )}
                </div>

                {info.bio ? (
                  <p className="whitespace-pre-line rounded-xl bg-[var(--surface-subtle)] p-3 text-xs leading-relaxed text-[var(--text-primary)]">
                    {info.bio}
                  </p>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">
                    No public bio text found for @{info.username}.
                  </p>
                )}

                {((info.bioLinkItems && info.bioLinkItems.length > 0) ||
                  info.bioLinks.length > 0 ||
                  info.publicEmails.length > 0 ||
                  info.publicPhones.length > 0) && (
                  <div className="mt-3 flex flex-col gap-2">
                    {(info.bioLinkItems && info.bioLinkItems.length > 0
                      ? info.bioLinkItems
                      : info.bioLinks.map((url) => ({ title: "", url }))
                    ).map((item) => (
                      <div
                        key={item.url}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                          <div className="min-w-0">
                            {item.title && (
                              <p className="truncate font-bold text-[var(--text-primary)]">
                                {item.title}
                              </p>
                            )}
                            <p className="truncate font-medium text-[var(--accent)]">
                              {item.url}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyText(item.url, item.title || "Link")}
                          className="shrink-0 rounded-full bg-[var(--surface-card)] px-2.5 py-1 text-[10px] font-bold text-[var(--text-primary)] hover:text-[var(--accent)]"
                        >
                          Copy
                        </button>
                      </div>
                    ))}

                    {info.publicEmails.map((email) => (
                      <div
                        key={email}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                      >
                        <span className="flex min-w-0 items-center gap-2 font-medium text-[var(--text-primary)]">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                          <span className="truncate">{email}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(email, "Email")}
                          className="shrink-0 rounded-full bg-[var(--surface-card)] px-2.5 py-1 text-[10px] font-bold text-[var(--text-primary)] hover:text-[var(--accent)]"
                        >
                          Copy
                        </button>
                      </div>
                    ))}

                    {info.publicPhones.map((phone) => (
                      <div
                        key={phone}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                      >
                        <span className="flex min-w-0 items-center gap-2 font-medium text-[var(--text-primary)]">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                          <span className="truncate">{phone}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(phone, "Phone number")}
                          className="shrink-0 rounded-full bg-[var(--surface-card)] px-2.5 py-1 text-[10px] font-bold text-[var(--text-primary)] hover:text-[var(--accent)]"
                        >
                          Copy
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : modeTab === "stories" || modeTab === "highlights" ? (
            <InstagramStoriesView ig={ig} />
          ) : (modeTab === "reels" || modeTab === "posts") && info.previewVideoUrl ? (
            <div className="flex flex-col gap-4">
              <VideoPlayer
                src={info.previewVideoUrl}
                poster={info.thumbnailUrl}
                title={`@${info.username}`}
                isShort
                shortLabel="Reel"
              />
              {coverAssets.length > 0 && (
                <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
                  <h3 className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                    Reel Cover Image
                  </h3>
                  <ImageViewer assets={coverAssets} activeIndex={0} title={`@${info.username} Reel Cover`} />
                </section>
              )}
            </div>
          ) : info.posts.length === 1 && !info.posts[0].isVideo && postPhotoAssets.length > 0 ? (
            <ImageViewer assets={postPhotoAssets} activeIndex={0} title={`@${info.username}`} />
          ) : null}

          {/* Post Caption Preview */}
          {info.caption && (modeTab === "reels" || modeTab === "posts") && (
            <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
              <h3 className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Caption
              </h3>
              <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-primary)]">
                {info.caption}
              </p>
            </section>
          )}

          {/* Multi-Post / Carousel Grid */}
          {info.posts.length > 1 && (modeTab === "reels" || modeTab === "posts") && (
            <section className="rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_30px_rgba(15,15,15,0.05)]">
              <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Posts & Media ({info.posts.length})
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {info.posts.map((post) => (
                  <div
                    key={post.id}
                    className="flex flex-col overflow-hidden rounded-[18px] bg-[var(--surface-subtle)] p-2.5"
                  >
                    <div className="relative aspect-square w-full overflow-hidden rounded-[14px] bg-[#141414]">
                      {post.thumbnailUrl ? (
                        <img
                          src={post.thumbnailUrl}
                          alt={post.id}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-white/50">
                          <Film className="h-8 w-8" />
                        </div>
                      )}
                      <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                        {post.isVideo ? "Video" : "Photo"}
                      </span>
                    </div>

                    {post.caption && (
                      <p className="mt-2 line-clamp-2 text-[11px] leading-snug text-[var(--text-secondary)]">
                        {post.caption}
                      </p>
                    )}

                    <div className="mt-auto flex items-center gap-1.5 pt-2.5">
                      <button
                        type="button"
                        onClick={() => handleDownloadPost(post)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0F0F0F] py-1.5 text-[11px] font-bold text-white transition hover:bg-[#262626] active:scale-95 dark:bg-white dark:text-[#0F0F0F]"
                      >
                        <Download className="h-3 w-3" strokeWidth={2.2} />
                        <span>Download</span>
                      </button>

                      {post.caption && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCopyText(post.caption, "Post caption")}
                            aria-label="Copy post caption"
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--text-primary)] transition hover:text-[var(--accent)]"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveCaption(post.caption, `${info.username}_${post.id}_caption`)
                            }
                            aria-label="Save post caption as text"
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--text-primary)] transition hover:text-[var(--accent)]"
                          >
                            <FileText className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
