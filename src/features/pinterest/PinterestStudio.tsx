import { useEffect, useRef, useState } from "react";
import { Film, Image as ImageIcon, LayoutGrid, UserCircle2 } from "lucide-react";

import { ImageViewer } from "../../shared/components/ImageViewer";
import type { PageTab } from "../../shared/components/PageTabs";
import { MediaGrid } from "../../shared/components/StudioKit";
import { StatusNotice } from "../../shared/components/StatusNotice";
import { VideoPlayer } from "../../shared/components/VideoPlayer";
import type { ImageAsset, PinterestModeTab } from "../../shared/types/media";
import { PinterestHero } from "./PinterestHero";
import type { PinterestStudioState } from "./usePinterestStudio";

export const PINTEREST_TABS: PageTab<PinterestModeTab>[] = [
  { id: "videos", label: "Videos", icon: Film, color: "#134E5E" },
  { id: "images", label: "Images", icon: ImageIcon, color: "#BD081C" },
  { id: "boards", label: "Boards", icon: LayoutGrid, color: "#111A2E" },
  { id: "profile", label: "Profile & Bio", icon: UserCircle2, color: "#1E6BFF" },
];

const CARD = "rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]";
const CARD_TITLE = "mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]";

export function PinterestStudio({ pin }: { pin: PinterestStudioState }) {
  const { modeTab, info, videos, images } = pin;
  const [openId, setOpenId] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => setOpenId(null), [info, modeTab]);
  useEffect(() => {
    if (openId) previewRef.current?.scrollIntoView({ block: "start" });
  }, [openId]);

  if (!info) {
    return (
      <div className="flex flex-col gap-4 pb-6">
        <PinterestHero tab={modeTab} />
      </div>
    );
  }

  const { profile } = info;
  const title = info.title || "Pinterest pin";
  const status = (message: string) => (
    <StatusNotice variant="info" layout="centered" message={message} />
  );

  const mediaTab = () => {
    const items = modeTab === "videos" ? videos : modeTab === "images" ? images : info.items;
    if (items.length === 0) return status(modeTab === "boards" ? "This board has no pins yet." : `No ${modeTab} found here. Try the other tabs.`);

    // A pin shows its first file right away; boards and profiles wait for a click.
    const active = items.find((i) => i.id === openId) ?? (info.kind === "pin" ? items[0] : undefined);
    const activeTitle = (info.kind === "pin" ? title : active?.caption.split("\n")[0]) || "Pinterest pin";
    const coverUrl = active?.isVideo ? active.thumbnailUrl : active?.mediaUrl;
    const youtubeId = active?.mediaUrl.match(/youtube\.com\/embed\/([\w-]+)/)?.[1];
    // Vimeo embeds can be downloaded but not streamed in our player, so show their cover.
    const playable = active?.isVideo && (youtubeId || active.mediaUrl.includes("pinimg.com/"));
    return (
      <>
        {active && (
          <div ref={previewRef}>
            {playable ? (
              <VideoPlayer
                key={active.id}
                src={youtubeId ? null : active.mediaUrl}
                youtubeId={youtubeId}
                poster={active.thumbnailUrl}
                title={activeTitle}
                isShort={(active.height ?? 0) > (active.width ?? 0)}
                shortLabel="Pin"
                autoPlay={openId === active.id}
              />
            ) : (
              coverUrl && (
                <ImageViewer
                  key={active.id}
                  assets={[{ kind: "thumbnail", label: activeTitle, url: coverUrl }]}
                  activeIndex={0}
                  title={activeTitle}
                />
              )
            )}
          </div>
        )}

        {info.kind === "pin" && info.caption && (
          <section className={CARD}>
            <h3 className={CARD_TITLE}>Caption</h3>
            <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-primary)]">{info.caption}</p>
          </section>
        )}

        {(info.kind !== "pin" || items.length > 1) && (
          <MediaGrid
            title={modeTab === "videos" ? "Videos" : modeTab === "images" ? "Images" : title}
            items={items}
            onOpen={(item) => setOpenId(item.id)}
            onDownload={pin.handleDownloadItem}
            onCopyCaption={(item) => pin.handleCopyText(item.caption, "Pin caption")}
            onSaveCaption={(item) => pin.handleSaveText(item.caption, `pinterest_${item.id}_caption`)}
          />
        )}
      </>
    );
  };

  const boardsTab = () =>
    info.boards.length === 0 ? (
      status("No public boards found here.")
    ) : (
      <section className={CARD}>
        <h3 className={CARD_TITLE}>Boards ({info.boards.length})</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {info.boards.map((board) => (
            <button
              key={board.id}
              type="button"
              onClick={() => pin.handleOpenBoard(board.url)}
              disabled={pin.isInspecting}
              className="flex flex-col overflow-hidden rounded-[18px] bg-[var(--surface-subtle)] p-2.5 text-left transition hover:bg-[var(--accent-soft)] disabled:opacity-60"
            >
              <span className="block aspect-[4/3] w-full overflow-hidden rounded-[14px] bg-[#141414]">
                {board.coverUrl && (
                  <img
                    src={board.coverUrl}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                )}
              </span>
              <span className="mt-2 w-full truncate text-xs font-bold text-[var(--text-primary)]">{board.name}</span>
              {board.pinCount != null && (
                <span className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                  {board.pinCount.toLocaleString()} Pins
                </span>
              )}
            </button>
          ))}
        </div>
      </section>
    );

  const profileTab = () => {
    if (!profile.username) return status("This pin does not show who posted it.");
    const pictures: ImageAsset[] = [
      { kind: "channel_dp", label: `@${profile.username} Profile DP`, url: profile.dpUrl ?? "" },
      { kind: "channel_banner", label: `@${profile.username} Profile Cover`, url: profile.coverUrl ?? "" },
    ].filter((asset) => asset.url);
    return (
      <>
        {pictures.map((asset) => (
          <ImageViewer key={asset.kind} assets={[asset]} activeIndex={0} title={asset.label} />
        ))}

        <section className={CARD}>
          <h3 className={CARD_TITLE}>Account Details</h3>
          <p className="mb-3 text-sm font-bold text-[var(--text-primary)]">
            {profile.fullName}{" "}
            <span className="font-medium text-[var(--text-secondary)]">@{profile.username}</span>
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["Followers", profile.followers],
                ["Following", profile.following],
                ["Pins", profile.pinCount],
              ] as const
            ).map(([label, n]) => (
              <div key={label} className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-center">
                <p className="text-sm font-extrabold text-[var(--text-primary)]">{n == null ? "-" : n.toLocaleString()}</p>
                <p className="text-[10px] font-semibold text-[var(--text-secondary)]">{label}</p>
              </div>
            ))}
          </div>
          {(profile.bio || profile.websiteUrl) && (
            <p className="mt-2 whitespace-pre-line break-words rounded-xl bg-[var(--surface-subtle)] p-3 text-xs leading-relaxed text-[var(--text-primary)]">
              {[profile.bio, profile.websiteUrl].filter(Boolean).join("\n")}
            </p>
          )}
        </section>
      </>
    );
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      {info.notice && modeTab !== "profile" && (
        <StatusNotice
          variant="warning"
          title="Pinterest notice"
          message={info.notice}
        />
      )}
      {modeTab === "boards" && info.kind !== "board" ? boardsTab() : modeTab === "profile" ? profileTab() : mediaTab()}
    </div>
  );
}
