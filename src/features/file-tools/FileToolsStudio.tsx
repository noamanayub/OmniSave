import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, FileText, FolderOpen, Loader2, Plus, RotateCw, ShieldCheck, Trash2, X } from "lucide-react";

import { ImageViewer } from "../../shared/components/ImageViewer";
import { StatusNotice } from "../../shared/components/StatusNotice";
import { MissingTool } from "../../shared/components/ToolPacks";
import { VideoPlayer } from "../../shared/components/VideoPlayer";
import { toPlayableSource } from "../../shared/services/tauriBridge";
import type { PackId } from "../../shared/config/toolPacks";
import { formatFileSize } from "../../shared/utils/formatters";
import type { PdfJsPage } from "./pdfEngine";
import { autoMarks, toolTabs, type Mark, type ToolFile } from "./tools";
import type { FileToolsState } from "./useFileTools";

const CARD = "rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_30px_rgba(15,15,15,0.05)]";
const CARD_TITLE = "text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]";
const ICON_BUTTON =
  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--text-primary)] transition hover:text-[var(--accent)] disabled:opacity-35";
const PILL =
  "flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent)] hover:text-white";

const DRAW_HINTS: Record<string, string> = {
  edit: "Click or drag on the page to place it. Choose Move to shift something you already added.",
  sign: "Sign on the page with your mouse, or drag a box for a typed or picture signature.",
  crop: "Drag over the area you want to keep.",
  redact: "Drag over everything that should disappear.",
  forms: "Drag on the page to add a new field.",
};

/** What the preview shows: a chosen file, or the finished result. */
type Preview = Pick<ToolFile, "id" | "name" | "path" | "bytes">;

/** One page of the PDF with the marks on top; drag to add or move them. */
function PageStage({ ft, file: first, finished }: { ft: FileToolsState; file: Preview; finished: boolean }) {
  const { tool, opts, marks, newFields } = ft;
  const [doc, setDoc] = useState<{ numPages: number; getPage: (n: number) => Promise<PdfJsPage> } | null>(null);
  const [index, setIndex] = useState(0);
  const [picture, setPicture] = useState<{ url: string; w: number; h: number } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [draft, setDraft] = useState<Pick<Mark, "x" | "y" | "w" | "h" | "points"> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; points: [number, number][]; moving?: Mark } | null>(null);
  const drawable = tool.id in DRAW_HINTS && !finished;

  useEffect(() => {
    let gone = false;
    let close: (() => void) | undefined;
    setDoc(null);
    setPicture(null);
    setFailed(null);
    setIndex(0);
    import("./pdfEngine")
      .then((e) => e.openPdf(first.bytes!))
      .then((opened) => {
        close = () => void opened.loadingTask.destroy();
        if (gone) close();
        else setDoc(opened);
      })
      .catch((err) => {
        if (!gone) {
          setFailed((err as Error).message);
          ft.notifyErrorGlitch();
        }
      });
    return () => {
      gone = true;
      close?.();
    };
  }, [first.id, first.bytes]);

  useEffect(() => {
    if (!doc) return;
    let gone = false;
    (async () => {
      const { renderPage } = await import("./pdfEngine");
      const page = await doc.getPage(index + 1);
      const size = page.getViewport({ scale: 1 });
      const canvas = await renderPage(page, 1200 / size.width);
      if (!gone) setPicture({ url: canvas.toDataURL("image/jpeg", 0.88), w: size.width, h: size.height });
    })().catch((err) => {
      if (!gone) {
        setFailed("Please try another page: this one could not be shown.");
        ft.notifyErrorGlitch();
        console.error(err);
      }
    });
    return () => {
      gone = true;
    };
  }, [doc, index]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !picture || !doc) return;
    let gone = false;
    if (finished) {
      canvas.width = canvas.height = 1;
      return;
    }
    const auto = tool.id === "watermark" || tool.id === "page_numbers";
    const shown: Mark[] = auto
      ? autoMarks(tool.id, opts, index, doc.numPages, picture.w, picture.h)
      : marks.filter((m) => m.page === index || (tool.id === "crop" && opts.cropAll));
    const live: Mark[] = draft
      ? [{ id: -1, page: index, ...draft, color: opts.color, size: 0, text: "", kind: draft.points ? "pen" : "box" }]
      : [];
    (async () => {
      const { drawMark, newCanvas } = await import("./pdfEngine");
      const scale = 1200 / picture.w;
      const sheet = newCanvas(1200, picture.h * scale);
      for (const mark of [...shown, ...live]) {
        sheet.ctx.save();
        sheet.ctx.translate(mark.x * sheet.canvas.width, mark.y * sheet.canvas.height);
        await drawMark(sheet.ctx, mark, mark.w * sheet.canvas.width, mark.h * sheet.canvas.height, scale);
        sheet.ctx.restore();
      }
      if (gone) return;
      canvas.width = sheet.canvas.width;
      canvas.height = sheet.canvas.height;
      canvas.getContext("2d")!.drawImage(sheet.canvas, 0, 0);
    })().catch(console.error);
    return () => {
      gone = true;
    };
  }, [picture, doc, index, marks, draft, opts, tool.id, finished]);

  const pointAt = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    const limit = (n: number) => Math.min(1, Math.max(0, n));
    return { x: limit((e.clientX - box.left) / box.width), y: limit((e.clientY - box.top) / box.height) };
  };
  const placing = tool.id === "edit" || tool.id === "sign";

  const start = (e: React.PointerEvent) => {
    if (!drawable || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = pointAt(e);
    if (placing && opts.markKind === "move") {
      const hit = [...marks].reverse().find((m) => m.page === index && p.x >= m.x && p.x <= m.x + m.w && p.y >= m.y && p.y <= m.y + m.h);
      ft.selectMark(hit?.id ?? null);
      dragRef.current = hit ? { ...p, points: [], moving: hit } : null;
      return;
    }
    ft.selectMark(null);
    dragRef.current = { ...p, points: [[p.x, p.y]] };
  };

  const areaOf = (p: { x: number; y: number }) => {
    const from = dragRef.current!;
    if (placing && opts.markKind === "pen") {
      const xs = from.points.map((q) => q[0]);
      const ys = from.points.map((q) => q[1]);
      // Room for the line's thickness, so strokes at the edge are not cut.
      const [px, py] = [3 / picture!.w, 3 / picture!.h];
      const x = Math.min(...xs) - px;
      const y = Math.min(...ys) - py;
      const w = Math.max(...xs) + px - x;
      const h = Math.max(...ys) + py - y;
      return { x, y, w, h, points: from.points.map(([a, b]) => [(a - x) / w, (b - y) / h] as [number, number]) };
    }
    return { x: Math.min(from.x, p.x), y: Math.min(from.y, p.y), w: Math.abs(p.x - from.x), h: Math.abs(p.y - from.y) };
  };

  const move = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || !picture) return;
    const p = pointAt(e);
    if (drag.moving) {
      ft.moveMark(drag.moving.id, drag.moving.x + p.x - drag.x, drag.moving.y + p.y - drag.y);
      return;
    }
    drag.points.push([p.x, p.y]);
    setDraft(areaOf(p));
  };

  const end = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || !picture) return;
    const area = areaOf(pointAt(e));
    dragRef.current = null;
    setDraft(null);
    if (drag.moving) return;
    const tiny = area.w * picture.w < 8 && area.h * picture.h < 8;
    if (tiny && placing && (opts.markKind === "text" || opts.markKind === "image")) {
      // A plain click places it at a sensible size.
      const lines = opts.text.split("\n");
      const w = opts.markKind === "text" ? Math.max(...lines.map((l) => l.length)) * opts.size * 0.7 + opts.size : 160;
      const h = opts.markKind === "text" ? lines.length * opts.size * 1.4 : 120;
      ft.placeMark({ page: index, x: drag.x, y: drag.y, w: Math.min(1 - drag.x, w / picture.w), h: h / picture.h });
    } else if (!tiny) ft.placeMark({ page: index, ...area });
  };

  if (failed) return <StatusNotice variant="error" layout="centered" title="No preview" message={failed} />;

  return (
    <section className={CARD}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="min-w-0 text-[11px] font-medium text-[var(--text-secondary)]">{finished ? "This is the finished PDF." : (DRAW_HINTS[tool.id] ?? first.name)}</p>
        <div className="flex shrink-0 items-center gap-2 text-xs font-semibold text-[var(--text-primary)] tabular-nums">
          <button type="button" aria-label="Previous page" disabled={index === 0} onClick={() => setIndex(index - 1)} className={ICON_BUTTON}>
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
          <span>{doc ? `${index + 1} of ${doc.numPages}` : ""}</span>
          <button type="button" aria-label="Next page" disabled={!doc || index >= doc.numPages - 1} onClick={() => setIndex(index + 1)} className={ICON_BUTTON}>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      </div>
      <div className="flex justify-center rounded-[16px] bg-[var(--surface-subtle)] p-3">
        {picture ? (
          <div
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={() => {
              dragRef.current = null;
              setDraft(null);
            }}
            className={`relative w-full max-w-[680px] select-none overflow-hidden rounded-lg shadow-[0_10px_28px_rgba(15,15,15,0.14)] ${
              drawable ? (placing && opts.markKind === "move" ? "cursor-move touch-none" : "cursor-crosshair touch-none") : ""
            }`}
          >
            <img src={picture.url} alt={`Page ${index + 1}`} draggable={false} className="block w-full" />
            <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
            {newFields.filter((f) => !finished && tool.id === "forms" && f.page === index).map((f) => (
              <span
                key={f.id}
                className="pointer-events-none absolute overflow-hidden rounded-sm bg-[#1E6BFF]/15 px-1 text-[10px] font-semibold text-[#1E6BFF] ring-1 ring-[#1E6BFF]"
                style={{ left: `${f.x * 100}%`, top: `${f.y * 100}%`, width: `${f.w * 100}%`, height: `${f.h * 100}%` }}
              >
                {f.label}
              </span>
            ))}
          </div>
        ) : (
          <Loader2 className="my-24 h-6 w-6 animate-spin text-[var(--accent)]" />
        )}
      </div>
    </section>
  );
}

function FormFields({ ft }: { ft: FileToolsState }) {
  const { formFields, formValues, setFormValue } = ft;
  if (formFields.length === 0) return null;
  const field = "w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none ring-1 ring-transparent transition focus:ring-[var(--accent)]/40";
  return (
    <section className={CARD}>
      <h3 className={`mb-3 ${CARD_TITLE}`}>Form Fields ({formFields.length})</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {formFields.map((f) => {
          const set = (value: string) => setFormValue(f.name, value);
          const value = formValues[f.name] ?? "";
          return (
            <label key={f.name} className="flex min-w-0 flex-col gap-1 text-[11px] font-semibold text-[var(--text-secondary)]">
              <span className="truncate">{f.name}</span>
              {f.type === "check" ? (
                <input type="checkbox" checked={Boolean(value)} onChange={(e) => set(e.target.checked ? "yes" : "")} className="h-4 w-4 accent-[var(--accent)]" />
              ) : f.type === "choice" ? (
                <select value={value} onChange={(e) => set(e.target.value)} className={field}>
                  <option value="">Not selected</option>
                  {f.options.map((o) => <option key={o}>{o}</option>)}
                </select>
              ) : (
                <input value={value} onChange={(e) => set(e.target.value)} className={field} />
              )}
            </label>
          );
        })}
      </div>
    </section>
  );
}

function OrganizeGrid({ ft }: { ft: FileToolsState }) {
  const { picks, changePicks, thumbs, files } = ft;
  const swap = (i: number, by: number) =>
    changePicks((prev) => {
      const next = [...prev];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });
  return (
    <section className={CARD}>
      <h3 className={`mb-3 ${CARD_TITLE}`}>Pages ({picks.length})</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {picks.map((p, i) => (
          <div key={`${files[p.file]?.id}:${p.page}`} className="flex flex-col gap-2 rounded-[18px] bg-[var(--surface-subtle)] p-2.5">
            <div className="flex aspect-square items-center justify-center overflow-hidden rounded-[14px] bg-[var(--surface-card)] p-2">
              <img
                src={thumbs[`${files[p.file]?.id}:${p.page}`]}
                alt={`Page ${p.page + 1}`}
                className="max-h-full max-w-full shadow-sm transition-transform duration-200"
                style={{ transform: `rotate(${p.rotate}deg)` }}
              />
            </div>
            <div className="flex items-center justify-between">
              <button type="button" aria-label="Move page earlier" disabled={i === 0} onClick={() => swap(i, -1)} className={ICON_BUTTON}>
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
              <button type="button" aria-label="Turn page" onClick={() => changePicks((prev) => prev.map((q, n) => (n === i ? { ...q, rotate: q.rotate + 90 } : q)))} className={ICON_BUTTON}>
                <RotateCw className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
              <button type="button" aria-label="Delete page" onClick={() => changePicks((prev) => prev.filter((_, n) => n !== i))} className={`${ICON_BUTTON} hover:!text-red-600`}>
                <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
              <button type="button" aria-label="Move page later" disabled={i === picks.length - 1} onClick={() => swap(i, 1)} className={ICON_BUTTON}>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function PicturePreview({ file: first }: { file: Preview }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    setUrl(null);
    import("./pdfEngine")
      .then((e) => e.openImage(first))
      .then((canvas) => !gone && setUrl(canvas.toDataURL("image/webp", 0.9)))
      .catch(console.error);
    return () => {
      gone = true;
    };
  }, [first.id, first.bytes]);
  return url && <ImageViewer key={first.id} assets={[{ kind: "thumbnail", label: first.name, url }]} activeIndex={0} title={first.name} />;
}

/** Large empty state: the whole area takes a dropped file or a click. */
function DropZone({ ft }: { ft: FileToolsState }) {
  const { page, tool, isLoading, isDragging } = ft;
  const isWeb = tool.id === "web_to_pdf";
  const color = toolTabs(page).find((t) => t.id === tool.id)!.color!;
  const Icon = tool.icon;
  const shape = `relative flex min-h-[max(440px,calc(100vh-150px))] w-full flex-col items-center justify-center overflow-hidden rounded-[28px] bg-[var(--surface-card)] px-8 py-10 text-center shadow-[0_18px_44px_rgba(15,15,15,0.07)] transition-shadow duration-300`;
  const content = (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${isDragging ? "opacity-100" : "opacity-60"}`}
        style={{ background: `radial-gradient(ellipse at 50% 32%, color-mix(in srgb, ${color} 22%, transparent), transparent 62%)` }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-[20px] border-2 border-dashed transition-colors duration-300"
        style={{ borderColor: isDragging ? color : `color-mix(in srgb, ${color} 26%, transparent)` }}
      />

      <span aria-hidden="true" className="relative mb-9 h-36 w-52">
        {["left-1 -rotate-12 group-hover:-rotate-[18deg] group-hover:-translate-x-2", "right-1 rotate-12 group-hover:rotate-[18deg] group-hover:translate-x-2"].map((side) => (
          <span
            key={side}
            className={`absolute top-3 flex h-[116px] w-[92px] flex-col gap-2 rounded-[18px] bg-[var(--surface-card)] p-3.5 pt-8 shadow-[0_12px_28px_rgba(15,15,15,0.12)] ring-1 ring-black/5 transition-transform duration-300 dark:ring-white/10 ${side}`}
          >
            <span className="h-1.5 w-full rounded-full bg-[var(--surface-subtle)]" />
            <span className="h-1.5 w-4/5 rounded-full bg-[var(--surface-subtle)]" />
            <span className="h-1.5 w-full rounded-full bg-[var(--surface-subtle)]" />
            <span className="h-1.5 w-1/2 rounded-full bg-[var(--surface-subtle)]" />
          </span>
        ))}
        <span
          className={`absolute left-1/2 top-0 flex h-[136px] w-[108px] -translate-x-1/2 items-center justify-center rounded-[22px] text-white transition-transform duration-300 group-hover:-translate-y-2 ${isDragging ? "-translate-y-3 scale-105" : ""}`}
          style={{ background: `linear-gradient(155deg, color-mix(in srgb, ${color} 78%, white), ${color})`, boxShadow: `0 20px 40px color-mix(in srgb, ${color} 38%, transparent)` }}
        >
          {isLoading ? <Loader2 className="h-11 w-11 animate-spin" strokeWidth={1.8} /> : <Icon className="h-11 w-11" strokeWidth={1.6} />}
        </span>
      </span>

      <span className="relative text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
        {isWeb ? "Paste a web address above" : isDragging ? "Let go to add" : `Drop your ${tool.multi ? "files" : "file"} here`}
      </span>
      <span className="relative mt-2 max-w-[440px] text-sm leading-relaxed text-[var(--text-secondary)]">{tool.hint}</span>

      {!isWeb && (
        <>
          <span className="relative mt-7 flex items-center gap-2 rounded-full bg-[#0F0F0F] px-7 py-3.5 text-sm font-bold text-white shadow-[0_12px_28px_rgba(15,15,15,0.28)] transition group-hover:scale-[1.03] dark:bg-white dark:text-[#0F0F0F]">
            <FolderOpen className="h-[18px] w-[18px]" strokeWidth={2.2} />
            {isLoading ? "Opening..." : tool.multi ? "Choose Files" : "Choose File"}
          </span>
          <span className="relative mt-6 flex max-w-[460px] flex-wrap justify-center gap-1.5">
            {tool.accept.slice(0, 8).map((type) => (
              <span key={type} className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-[10.5px] font-bold uppercase text-[var(--text-secondary)]">{type}</span>
            ))}
            {tool.accept.length > 8 && (
              <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--text-secondary)]">{tool.accept.length - 8} more</span>
            )}
          </span>
          <span className="relative mt-6 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />
            Your files stay on this computer
          </span>
        </>
      )}
    </>
  );
  return isWeb ? (
    <div key={ft.error && ft.errorPulse > 0 ? `drop-err-${ft.errorPulse}` : "drop"} className={`${shape} animate-file-enter ${ft.error && ft.errorPulse > 0 ? "animate-btn-glitch" : ""}`}>{content}</div>
  ) : (
    <button key={ft.error && ft.errorPulse > 0 ? `drop-err-${ft.errorPulse}` : "drop"} type="button" onClick={ft.chooseFiles} disabled={isLoading} className={`group cursor-pointer hover:shadow-[0_24px_54px_rgba(15,15,15,0.12)] ${shape} animate-file-enter ${ft.error && ft.errorPulse > 0 ? "animate-btn-glitch" : ""}`}>
      {content}
    </button>
  );
}

/** Center column for every page of the File Tools group. */
export function FileToolsStudio({ ft, onOpenSettings }: { ft: FileToolsState; onOpenSettings: (pack: PackId) => void }) {
  const { tool, files, first, error, isLoading } = ft;
  const [removingIds, setRemovingIds] = useState<string[]>([]);
  const removeTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of removeTimersRef.current) window.clearTimeout(timer);
      removeTimersRef.current = [];
    };
  }, []);

  const handleRemoveWithEffect = (id: string) => {
    if (removingIds.includes(id)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      ft.removeFile(id);
      return;
    }
    setRemovingIds((prev) => [...prev, id]);
    const timer = window.setTimeout(() => {
      ft.removeFile(id);
      setRemovingIds((prev) => prev.filter((item) => item !== id));
      removeTimersRef.current = removeTimersRef.current.filter((t) => t !== timer);
    }, 230);
    removeTimersRef.current.push(timer);
  };

  const result = ft.results.length === 1 ? ft.results[0] : null;
  // A locked PDF cannot be shown without its password.
  const resultPdf = result?.bytes && result.name.endsWith(".pdf") && tool.id !== "protect" ? result : null;
  const shown: Preview = result ? { ...result, id: `${result.source} finished` } : first;
  const isWeb = tool.id === "web_to_pdf";
  const ordered = ["merge", "images_to_pdf", "scan_to_pdf", "compare"].includes(tool.id);
  const isPicture = ["compress_image", "images_to_pdf", "scan_to_pdf"].includes(tool.id);

  if (ft.missingPack) return <MissingTool pack={ft.missingPack} status={ft.features} onOpenSettings={onOpenSettings} />;

  return (
    <div className="flex flex-col gap-4 pb-6">
      {error && !isWeb && (
        <div key={`err-${ft.errorPulse}`} className="animate-btn-glitch">
          <StatusNotice variant="error" title="That did not work" message={error} onDismiss={() => ft.setError(null)} />
        </div>
      )}

      {!first ? (
        <DropZone ft={ft} />
      ) : (
        <>
          <section className={`relative overflow-hidden ${CARD}`}>
            {ft.uploadPulse > 0 && (
              <span
                key={`sheen-${ft.uploadPulse}`}
                aria-hidden="true"
                className="animate-card-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-emerald-400/20 to-transparent"
              />
            )}
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className={CARD_TITLE}>Files ({files.length})</h3>
              {!isWeb && (
                <button type="button" onClick={ft.chooseFiles} disabled={isLoading || Boolean(ft.busy)} className={PILL}>
                  {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" strokeWidth={2} />}
                  <span>{tool.multi ? "Add Files" : "Change File"}</span>
                </button>
              )}
            </div>
            <fieldset disabled={Boolean(ft.busy)} className="flex min-w-0 flex-col gap-1.5">
              {files.map((file, i) => {
                const isRemoving = removingIds.includes(file.id);
                return (
                <div
                  key={file.id}
                  style={isRemoving ? undefined : { animationDelay: `${Math.min(i, 6) * 45}ms` }}
                  className={`flex items-center gap-2 rounded-xl py-1.5 pl-3 pr-1.5 text-xs transition-colors ${
                    isRemoving
                      ? "animate-file-exit bg-red-500/12 ring-1 ring-red-500/25"
                      : "animate-file-enter bg-[var(--surface-subtle)]"
                  }`}
                >
                  <FileText className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.8} />
                  <span className="min-w-0 flex-1 truncate font-semibold text-[var(--text-primary)]">{file.name}</span>
                  {file.bytes && <span className="shrink-0 text-[var(--text-secondary)] tabular-nums">{formatFileSize(file.bytes.length)}</span>}
                  {ordered && files.length > 1 && (
                    <>
                      <button type="button" aria-label={`Move ${file.name} up`} disabled={i === 0 || isRemoving} onClick={() => ft.moveFile(i, -1)} className={ICON_BUTTON}>
                        <ChevronUp className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                      <button type="button" aria-label={`Move ${file.name} down`} disabled={i === files.length - 1 || isRemoving} onClick={() => ft.moveFile(i, 1)} className={ICON_BUTTON}>
                        <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    disabled={isRemoving}
                    onClick={() => handleRemoveWithEffect(file.id)}
                    className={`${ICON_BUTTON} transition-transform duration-200 hover:!text-red-600 ${
                      isRemoving ? "rotate-90 !text-red-600" : ""
                    }`}
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                </div>
                );
              })}
            </fieldset>
          </section>

          {ft.summary && tool.id === "summarize" && (
            <section className={CARD}>
              <h3 className={`mb-3 ${CARD_TITLE}`}>Summary</h3>
              <p dir="auto" className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">{ft.summary}</p>
            </section>
          )}

          {tool.id === "forms" && <FormFields ft={ft} />}

          <div key={shown.id} className="animate-file-enter">
            {tool.id === "compare" && ft.comparison ? (
              <section className={CARD}>
                <h3 className={`mb-3 ${CARD_TITLE}`}>
                  {ft.comparison.changed.length === 0 ? "No visible changes" : `Changes on page ${ft.comparison.changed.join(", ")}`}
                </h3>
                <div className="flex flex-col gap-3">
                  {ft.comparison.previews.map((url, i) => (
                    <img key={i} src={url} alt={`Page ${i + 1}, both versions`} loading="lazy" className="w-full rounded-[14px] bg-white" />
                  ))}
                </div>
              </section>
            ) : resultPdf ? (
              <PageStage ft={ft} file={shown} finished />
            ) : tool.id === "organize" ? (
              <OrganizeGrid ft={ft} />
            ) : tool.id === "compress_video" ? (
              <VideoPlayer key={shown.id} src={toPlayableSource(shown.path!)} title={shown.name} />
            ) : isPicture ? (
              <PicturePreview file={tool.id === "compress_image" ? shown : first} />
            ) : tool.id === "office_to_pdf" || tool.id === "unlock" ? null : (
              <PageStage ft={ft} file={first} finished={false} />
            )}
          </div>
        </>
      )}
    </div>
  );
}
