import { useEffect, useRef, useState } from "react";

import {
  cancelDownload,
  compressVideo,
  convertOfficeFile,
  keepVideo,
  listAiModels,
  pickFiles,
  readLocalFile,
  saveTextFile,
  revealDownloadedFile,
  saveToolFile,
  subscribeDownloadProgress,
  subscribeFileDrop,
  webPageToPdf,
} from "../../shared/services/tauriBridge";
import type { DownloadJobItem } from "../../shared/types/media";
import { formatFileSize } from "../../shared/utils/formatters";
import { packById, type FeatureStatus } from "../../shared/config/toolPacks";
import { friendlyError } from "../../shared/utils/friendlyError";
import type { FormField, PagePick, Progress } from "./pdfEngine";
import {
  DEFAULT_OPTIONS,
  TOOL_PACK,
  TOOL_PAGES,
  autoMarks,
  isFilePage,
  splitGroups,
  type FilePage,
  type Mark,
  type NewField,
  type ToolFile,
  type ToolId,
  type ToolOptions,
  type ToolOutput,
  type ToolResult,
} from "./tools";

interface Deps {
  /** The open sidebar section; anything outside File Tools is ignored. */
  section: string;
  outputDir: string;
  /** null until the computer has been checked. */
  features: FeatureStatus | null;
  setJobs: React.Dispatch<React.SetStateAction<DownloadJobItem[]>>;
  showToast: (msg: string, kind?: "info" | "error") => void;
  onFeedback?: (type: "success" | "failed" | "uploaded" | "removed", label?: string) => void;
}

/** Heavy PDF code loads the first time a tool needs it. */
const engine = () => import("./pdfEngine");
const exporter = () => import("./pdfExport");

const extension = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";
const stem = (name: string) => name.replace(/\.[^.]+$/, "");
const FIRST_TOOLS = Object.fromEntries(
  Object.entries(TOOL_PAGES).map(([page, tools]) => [page, tools[0].id]),
) as Record<FilePage, ToolId>;

const COMBINING: ToolId[] = ["merge", "organize", "compare", "images_to_pdf", "scan_to_pdf"];

const toolError = (err: unknown) =>
  /^(Error: )?Please/.test(String(err)) || /ffmpeg|permission|denied/i.test(String(err))
    ? friendlyError(err)
    : (console.error(err), "Please try another file: this one could not be processed.");

export function useFileTools({ section, outputDir, features, setJobs, showToast, onFeedback }: Deps) {
  const page: FilePage = isFilePage(section) ? section : "file_compress";
  const [tools, setTools] = useState(FIRST_TOOLS);
  const tool = TOOL_PAGES[page].find((t) => t.id === tools[page])!;
  const pack = TOOL_PACK[tool.id];
  const missingPack = pack && features && !packById(pack).ready(features) ? pack : null;
  const [filesByTool, setFilesByTool] = useState<Partial<Record<ToolId, ToolFile[]>>>({});
  const files = filesByTool[tool.id] ?? [];
  const first = files[0];

  const [opts, setOpts] = useState<ToolOptions>(DEFAULT_OPTIONS);
  const [marksByTool, setMarksByTool] = useState<Partial<Record<ToolId, Mark[]>>>({});
  const marks = marksByTool[tool.id] ?? [];
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [newFields, setNewFields] = useState<NewField[]>([]);
  const [formFields, setFormFields] = useState<FormField[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [picks, setPicks] = useState<PagePick[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [busy, setBusy] = useState<{ name: string; percent: number; tool: ToolId } | null>(null);
  const [resultsByTool, setResultsByTool] = useState<Partial<Record<ToolId, ToolResult[]>>>({});
  const results = resultsByTool[tool.id] ?? [];
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [comparison, setComparison] = useState<{ previews: string[]; changed: number[] } | null>(null);
  const [summary, setSummary] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [webUrl, setWebUrl] = useState("");
  const [actionStatus, setActionStatus] = useState<"idle" | "failed">("idle");
  const [uploadPulse, setUploadPulse] = useState(0);
  const [errorPulse, setErrorPulse] = useState(0);
  const actionTimerRef = useRef<number | null>(null);
  const stoppedRef = useRef(false);
  const videoJobRef = useRef<string | null>(null);
  const filesRef = useRef(filesByTool);
  const nextId = useRef(1);

  useEffect(() => {
    return () => {
      if (actionTimerRef.current !== null) window.clearTimeout(actionTimerRef.current);
    };
  }, []);

  const triggerErrorGlitch = (markButton = false) => {
    setErrorPulse((n) => n + 1);
    onFeedback?.("failed");
    if (markButton) {
      if (actionTimerRef.current !== null) window.clearTimeout(actionTimerRef.current);
      setActionStatus("failed");
      actionTimerRef.current = window.setTimeout(() => {
        setActionStatus("idle");
        actionTimerRef.current = null;
      }, 2600);
    }
  };

  const triggerUploadAnimation = (added: ToolFile[]) => {
    setUploadPulse((n) => n + 1);
    let label = `${added.length} Files Loaded`;
    if (added.length === 1) {
      const ext = extension(added[0].name);
      if (ext === "pdf") label = "PDF Loaded";
      else if (["mp4", "mkv", "mov", "avi", "webm", "wmv", "m4v", "flv", "ts"].includes(ext)) label = "Video Loaded";
      else if (["jpg", "jpeg", "png", "webp", "avif", "gif", "bmp", "tif", "tiff", "heic", "heif"].includes(ext)) label = "Image Loaded";
      else label = "File Loaded";
    }
    onFeedback?.("uploaded", label);
  };

  /** Any change makes finished results outdated, so the main button goes back to processing. */
  const clearResults = () => {
    setResultsByTool({});
    setSavedPath(null);
  };

  /** Another first file means marks, fields and previews of the previous one no longer apply. */
  const setFiles = (id: ToolId, list: ToolFile[]) => {
    const before = filesRef.current[id] ?? [];
    filesRef.current = { ...filesRef.current, [id]: list };
    setFilesByTool(filesRef.current);
    clearResults();
    if (id === "compare") setComparison(null);
    if (before[0]?.id === list[0]?.id) return;
    setMarksByTool((prev) => ({ ...prev, [id]: [] }));
    setSelectedId(null);
    if (id === "summarize") setSummary("");
    if (id === "forms") {
      setNewFields([]);
      setFormFields([]);
      setFormValues({});
      if (list[0]) {
        engine()
          .then((e) => e.readForm(list[0].bytes!))
          .then((fields) => {
            setFormFields(fields);
            setFormValues(Object.fromEntries(fields.map((f) => [f.name, f.value])));
          })
          .catch((err) => {
            setError(toolError(err));
            triggerErrorGlitch(false);
          });
      }
    }
  };
  const setMarks = (update: (marks: Mark[]) => Mark[]) => {
    clearResults();
    setMarksByTool((prev) => ({ ...prev, [tool.id]: update(prev[tool.id] ?? []) }));
  };

  const selectTool = (id: ToolId) => {
    setTools((prev) => ({ ...prev, [page]: id }));
    setSelectedId(null);
    setError(null);
    setSavedPath(null);
    // Each tab only offers some of the kinds, so start from one it has.
    setOpts((prev) => ({ ...prev, markKind: id === "sign" ? "pen" : "text" }));
  };

  /** Changes an option, and the selected mark with it. */
  const setOpt = <K extends keyof ToolOptions>(key: K, value: ToolOptions[K]) => {
    setOpts((prev) => ({ ...prev, [key]: value }));
    clearResults();
    if (selectedId !== null && ["text", "font", "signFont", "size", "color"].includes(key)) {
      const field = key === "signFont" ? "font" : key;
      setMarks((list) => list.map((m) => (m.id === selectedId ? { ...m, [field]: value } : m)));
    }
  };

  const addPaths = async (paths: string[]) => {
    if (busy) return;
    const wanted = paths.filter((p) => tool.accept.includes(extension(p)));
    if (wanted.length === 0) {
      if (paths.length > 0) {
        setError(`Please choose one of these file types: ${tool.accept.join(", ")}.`);
        triggerErrorGlitch(false);
      }
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      const added: ToolFile[] = [];
      for (const path of tool.multi ? wanted : wanted.slice(0, 1)) {
        const needsBytes = tool.id !== "compress_video" && tool.id !== "office_to_pdf";
        added.push({
          id: `f${nextId.current++}`,
          name: path.split(/[\\/]/).pop()!,
          path,
          bytes: needsBytes ? await readLocalFile(path) : undefined,
        });
      }
      const limit = tool.id === "compare" ? 2 : Infinity;
      setFiles(tool.id, tool.multi ? [...(filesRef.current[tool.id] ?? []), ...added].slice(-limit) : added);
      if (added.length > 0) triggerUploadAnimation(added);
    } catch (err) {
      console.error(err);
      setError("Please choose the file again: it could not be opened.");
      triggerErrorGlitch(false);
    } finally {
      setIsLoading(false);
    }
  };

  const chooseFiles = async () => {
    const paths = await pickFiles(tool.label, tool.accept, Boolean(tool.multi));
    if (paths.length > 0) await addPaths(paths);
  };

  const choosePicture = async () => {
    const accept = TOOL_PAGES.file_compress[1].accept;
    const [path] = await pickFiles("Pictures", accept, false);
    if (!path) return;
    try {
      const { openImage } = await engine();
      const canvas = await openImage({ id: "picture", name: path, path, bytes: await readLocalFile(path) });
      setOpt("picture", canvas.toDataURL("image/png"));
      setUploadPulse((n) => n + 1);
      onFeedback?.("uploaded", "Picture Ready");
    } catch (err) {
      showToast(toolError(err), "error");
      triggerErrorGlitch(false);
    }
  };

  const removeFile = (id: string) => {
    const target = files.find((f) => f.id === id);
    let label = "File Removed";
    if (target) {
      const ext = extension(target.name);
      if (ext === "pdf") label = "PDF Removed";
      else if (["mp4", "mkv", "mov", "avi", "webm", "wmv", "m4v", "flv", "ts"].includes(ext)) label = "Video Removed";
      else if (["jpg", "jpeg", "png", "webp", "avif", "gif", "bmp", "tif", "tiff", "heic", "heif"].includes(ext)) label = "Image Removed";
    }
    setFiles(tool.id, files.filter((f) => f.id !== id));
    onFeedback?.("removed", label);
  };
  const moveFile = (index: number, by: number) => {
    const next = [...files];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setFiles(tool.id, next);
  };

  // Files dropped from Explorer arrive from Tauri, not as browser drop events.
  const dropRef = useRef<(paths: string[]) => void>(() => {});
  dropRef.current = (paths) => {
    if (isFilePage(section) && tool.accept.length > 0 && !missingPack) void addPaths(paths);
  };
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let gone = false;
    subscribeFileDrop((paths) => dropRef.current(paths), setIsDragging)
      .then((fn) => (gone ? fn() : (unlisten = fn)))
      .catch(() => {});
    return () => {
      gone = true;
      unlisten?.();
    };
  }, []);

  // Page pictures for the Organize grid; pages of a newly added file join at the end.
  const organizeFiles = filesByTool.organize;
  const pickedFilesRef = useRef<string[]>([]);
  useEffect(() => {
    let stale = false;
    const list = organizeFiles ?? [];
    const known = pickedFilesRef.current;
    const kept = known.filter((id) => list.some((f) => f.id === id));
    pickedFilesRef.current = kept;
    // Picks refer to files by position, which shifts when one is removed.
    setPicks((prev) =>
      prev
        .map((p) => ({ ...p, file: list.findIndex((f) => f.id === known[p.file]) }))
        .filter((p) => p.file >= 0),
    );
    (async () => {
      const { pageImages } = await engine();
      for (const [index, file] of list.entries()) {
        if (kept.includes(file.id)) continue;
        await pageImages(file.bytes!, 180, (url, n) => {
          if (stale) return;
          setThumbs((prev) => ({ ...prev, [`${file.id}:${n}`]: url }));
          setPicks((prev) =>
            prev.some((p) => p.file === index && p.page === n) ? prev : [...prev, { file: index, page: n, rotate: 0 }],
          );
        }, () => {
          if (stale) throw new Error("stale");
        });
        pickedFilesRef.current = [...pickedFilesRef.current, file.id];
      }
    })().catch((err) => {
      if (!stale) {
        setError(toolError(err));
        triggerErrorGlitch(false);
      }
    });
    return () => {
      stale = true;
    };
  }, [organizeFiles]);

  const needsAi = isFilePage(section) && (tool.id === "summarize" || tool.id === "translate") && !missingPack;
  const loadModels = () => {
    setError(null);
    listAiModels()
      .then((list) => {
        setModels(list);
        setOpts((prev) => ({ ...prev, model: list.includes(prev.model) ? prev.model : list[0] }));
      })
      .catch((err) => {
        setModels([]);
        setError(toolError(err));
        triggerErrorGlitch(false);
      });
  };
  useEffect(() => {
    if (needsAi) loadModels();
  }, [needsAi]);

  const loadWebPage = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const bytes = await webPageToPdf(webUrl);
      const name = webUrl.trim().replace(/^https?:\/\//, "").replace(/[?#].*$/, "").replace(/\/+$/, "").replace(/\//g, " ");
      const id = `f${nextId.current++}`;
      setFiles("web_to_pdf", [{ id, name: `${name}.pdf`, bytes }]);
      // The loaded page already is the finished PDF.
      setResultsByTool({ web_to_pdf: [{ name: `${name}.pdf`, source: id, size: bytes.length, bytes }] });
      setUploadPulse((n) => n + 1);
      onFeedback?.("uploaded", "Web Page Loaded");
    } catch (err) {
      setError(toolError(err));
      triggerErrorGlitch(false);
    } finally {
      setIsLoading(false);
    }
  };

  // FFmpeg reports how far a video is through the same events as downloads.
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let gone = false;
    subscribeDownloadProgress((evt) => {
      if (evt.jobId === videoJobRef.current) setBusy((prev) => prev && { ...prev, percent: evt.percent });
    })
      .then((fn) => (gone ? fn() : (unlisten = fn)))
      .catch(() => {});
    return () => {
      gone = true;
      unlisten?.();
    };
  }, []);

  const stop = () => {
    stoppedRef.current = true;
    // Long steps such as Office or AI finish in the background; their result is dropped.
    setBusy(null);
    if (videoJobRef.current) void cancelDownload(videoJobRef.current).catch(() => {});
  };

  const convertPdf = async (file: ToolFile, progress: Progress): Promise<ToolOutput[]> => {
    const [e, x] = await Promise.all([engine(), exporter()]);
    const name = stem(file.name);
    switch (opts.convertTo) {
      case "docx":
        try {
          return [{ name: `${name}.docx`, bytes: await convertOfficeFile(file.path!) }];
        } catch (err) {
          console.error(err);
          return [{ name: `${name}.docx`, bytes: await x.pdfToSimpleDocx(file, progress), note: "Text only. Install Microsoft Word to keep the layout" }];
        }
      case "pptx":
        return [{ name: `${name}.pptx`, bytes: await x.pdfToPowerPoint(file, progress) }];
      case "xlsx":
        return [{ name: `${name}.xlsx`, bytes: await x.pdfToExcel(file, progress) }];
      case "md":
        return [{ name: `${name}.md`, bytes: await x.pdfToMarkdown(file, progress) }];
      case "pdfa":
        return [{ name: `${name} PDF-A.pdf`, bytes: await e.toPdfA(file, progress) }];
      case "pictures":
        return e.extractImages(file, progress);
      default:
        return e.pdfToImages(file, opts.convertTo as "jpg" | "png" | "webp", progress);
    }
  };

  /** Result for tools that treat every chosen file on its own. */
  const processFile = async (file: ToolFile, progress: Progress): Promise<ToolOutput[]> => {
    const e = await engine();
    const as = (suffix: string, bytes: Uint8Array, note?: string) => [{ name: `${stem(file.name)}${suffix}.pdf`, bytes, note }];
    switch (tool.id) {
      case "compress_pdf":
        return [await e.compressPdf(file, opts.percent, opts.flatten, progress)];
      case "compress_image":
        return [await e.compressImage(file, opts.percent, opts.imageOut)];
      case "from_pdf":
        return convertPdf(file, progress);
      case "office_to_pdf":
        return as("", await convertOfficeFile(file.path!));
      case "split":
        return e.splitPdf(file, (count) => splitGroups(opts, count), progress);
      case "rotate":
        return as(" rotated", await e.rotatePdf(file, opts.angle));
      case "edit":
      case "sign":
        if (marks.length === 0) throw new Error("Please add something to a page first.");
        return as(tool.id === "sign" ? " signed" : " edited", await e.stampPdf(file, (i) => marks.filter((m) => m.page === i), progress));
      case "watermark":
        if (autoMarks(tool.id, opts, 0, 1, 600, 800).length === 0) throw new Error("Please enter a text or choose a picture first.");
        return as(" watermark", await e.stampPdf(file, (i, n, w, h) => autoMarks(tool.id, opts, i, n, w, h), progress));
      case "page_numbers":
        return as(" numbered", await e.stampPdf(file, (i, n, w, h) => autoMarks(tool.id, opts, i, n, w, h), progress));
      case "crop":
        if (marks.length === 0) throw new Error("Please drag over the area you want to keep.");
        return as(" cropped", await e.cropPdf(file, marks[0], opts.cropAll));
      case "redact":
        if (marks.length === 0) throw new Error("Please drag over the details you want to remove.");
        return as(" redacted", await e.redactPdf(file, marks, progress));
      case "forms": {
        const labels = newFields.filter((f) => f.type === "radio");
        const base = labels.length > 0
          ? { ...file, bytes: await e.stampPdf(file, (i, _, w, h) => labels.filter((f) => f.page === i).flatMap((f) => e.radioLabels(f, w, h)), progress) }
          : file;
        return as(" form", await e.writeForm(base, formValues, newFields));
      }
      case "protect":
        if (opts.password.length < 4) throw new Error("Please enter a password with at least 4 characters.");
        return as(" protected", await e.protectPdf(file, opts.password));
      case "unlock":
        return as(" unlocked", await e.unlockPdf(file, opts.password, progress));
      case "repair": {
        const { bytes, note } = await e.repairPdf(file, progress);
        return as(" repaired", bytes, note);
      }
      case "ocr": {
        const { bytes, words } = await e.ocrPdf(file, opts.language, progress);
        return as(" searchable", bytes, `${words} words found`);
      }
      case "summarize": {
        const text = await (await exporter()).summarizePdf(file, opts.model, opts.summary, progress);
        setSummary(text);
        return [{ name: `${stem(file.name)} summary.md`, bytes: new TextEncoder().encode(`${text}\n`) }];
      }
      case "translate":
        return as(` ${opts.translateTo}`, await (await exporter()).translatePdf(file, opts.model, opts.translateTo, progress));
      default:
        throw new Error(`No action for ${tool.id}`);
    }
  };

  /** Tools that turn all chosen files into one result. */
  const combineFiles = async (progress: Progress): Promise<ToolOutput[]> => {
    const e = await engine();
    const one = (suffix: string, bytes: Uint8Array, note?: string) => [{ name: `${stem(first.name)}${suffix}.pdf`, bytes, note }];
    switch (tool.id) {
      case "merge":
        if (files.length < 2) throw new Error("Please add at least two PDFs to merge.");
        return one(" merged", await e.mergePdfs(files, progress));
      case "organize":
        if (picks.length === 0) throw new Error("Please keep at least one page.");
        return one(" organized", await e.buildFromPages(files, picks, progress));
      case "compare": {
        if (files.length < 2) throw new Error("Please add the second PDF to compare.");
        const { bytes, previews, changed } = await e.comparePdfs(files[0], files[1], progress);
        setComparison({ previews, changed });
        return one(" comparison", bytes, changed.length === 0 ? "No visible changes" : `${changed.length} changed ${changed.length === 1 ? "page" : "pages"}`);
      }
      default: {
        const scan = tool.id === "scan_to_pdf";
        return one(scan ? " scan" : "", await e.imagesToPdf(files, { ...opts, scan: scan && opts.cleanScan }, progress));
      }
    }
  };

  /** Does the work and keeps the results; nothing is saved until the user downloads them. */
  const run = async () => {
    if (busy || files.length === 0) return;
    const id = tool.id;
    stoppedRef.current = false;
    setActionStatus("idle");
    if (actionTimerRef.current !== null) {
      window.clearTimeout(actionTimerRef.current);
      actionTimerRef.current = null;
    }
    clearResults();
    setError(null);
    const finished: ToolResult[] = [];
    const problems: string[] = [];
    const queue = COMBINING.includes(id) ? [first] : files;
    const checkStopped = () => {
      if (stoppedRef.current) throw new Error("stopped");
    };

    for (const [i, file] of queue.entries()) {
      if (stoppedRef.current) break;
      setBusy({ name: queue.length > 1 ? `${file.name} (${i + 1} of ${queue.length})` : file.name, percent: 0, tool: id });
      const progress: Progress = (done, total) => {
        checkStopped();
        setBusy((prev) => prev && { ...prev, percent: Math.min(99, (done / total) * 100) });
      };
      try {
        if (id === "compress_video") {
          videoJobRef.current = crypto.randomUUID();
          const { path, before, after } = await compressVideo(videoJobRef.current, file.path!, opts.percent);
          finished.push({ name: `${stem(file.name)} compressed.mp4`, source: file.id, path, before, size: after });
        } else {
          const outputs = COMBINING.includes(id) ? await combineFiles(progress) : await processFile(file, progress);
          const before = id === "compress_pdf" || id === "compress_image" ? file.bytes!.length : undefined;
          finished.push(...outputs.map((o) => ({ ...o, source: file.id, size: o.bytes.length, before })));
        }
      } catch (err) {
        // One bad file should not stop the others.
        if (!stoppedRef.current) problems.push(queue.length > 1 ? `${file.name}: ${toolError(err)}` : toolError(err));
      } finally {
        videoJobRef.current = null;
      }
    }
    if (stoppedRef.current) return;
    setBusy(null);
    if (problems.length > 0) {
      setError(problems.join(" "));
      triggerErrorGlitch(true);
    } else if (finished.length > 0) {
      onFeedback?.("success");
    }
    setResultsByTool((prev) => ({ ...prev, [id]: finished }));
  };

  /** Saves the finished results; each source file is one entry in Download Activity. */
  const download = async () => {
    if (isSaving) return;
    setIsSaving(true);
    for (const source of new Set(results.map((r) => r.source))) {
      const group = results.filter((r) => r.source === source);
      const jobId = crypto.randomUUID();
      const update = (patch: Partial<DownloadJobItem>) =>
        setJobs((prev) => prev.map((j) => (j.jobId === jobId ? { ...j, ...patch } : j)));
      setJobs((prev) => [
        {
          jobId,
          title: group.length > 1 ? (group[0].folder ?? group[0].name) : group[0].name,
          channelName: "File Tools",
          modeLabel: group.length > 1 ? `${group.length} files` : `${extension(group[0].name).toUpperCase()} ${formatFileSize(group[0].size)}`,
          mediaType: tool.id === "compress_video" ? "video" : tool.id === "compress_image" ? "image" : "document",
          status: "downloading", percent: 0, speed: "Saving", eta: "Almost done", createdAt: Date.now(),
        },
        ...prev,
      ]);
      try {
        let filePath = "";
        for (const [i, r] of group.entries()) {
          filePath = r.path ? await keepVideo(r.path, r.name, outputDir) : await saveToolFile(outputDir, { ...r, bytes: r.bytes! });
          update({ percent: ((i + 1) / group.length) * 100 });
        }
        update({ status: "completed", percent: 100, filePath });
        setSavedPath(filePath);
        onFeedback?.("success");
      } catch (err) {
        update({ status: "failed", message: toolError(err) });
        onFeedback?.("failed");
      }
    }
    setIsSaving(false);
  };

  const placeMark = (area: Pick<Mark, "page" | "x" | "y" | "w" | "h" | "points">) => {
    if (busy) return;
    const id = nextId.current++;
    if (tool.id === "forms") {
      const options = opts.fieldOptions.split(",").map((o) => o.trim()).filter(Boolean);
      if (!["text", "check"].includes(opts.fieldType) && options.length === 0) {
        showToast("Please enter the choices first, separated by commas.", "error");
        return;
      }
      clearResults();
      setNewFields((prev) => [...prev, { id, ...area, type: opts.fieldType, label: opts.fieldLabel.trim() || `Field ${id}`, options }]);
      return;
    }
    if (tool.id === "crop" || tool.id === "redact") {
      const mark: Mark = { id, ...area, kind: tool.id === "crop" ? "box" : "cover", color: tool.id === "crop" ? "#1E6BFF" : "#000000", size: 0, text: "" };
      setMarks((list) => (tool.id === "crop" ? [mark] : [...list, mark]));
      return;
    }
    if (opts.markKind === "move") return;
    if (opts.markKind === "text" && !opts.text.trim()) {
      showToast("Please type the text in the right panel first.", "error");
      return;
    }
    if (opts.markKind === "image" && !opts.picture) {
      showToast("Please choose a picture in the right panel first.", "error");
      return;
    }
    const { text, size, color } = opts;
    const font = tool.id === "sign" ? opts.signFont : opts.font;
    setMarks((list) => [...list, { id, ...area, kind: opts.markKind as Mark["kind"], text, size, color, font, src: opts.markKind === "image" ? opts.picture : undefined }]);
  };

  const moveMark = (id: number, x: number, y: number) =>
    setMarks((list) => list.map((m) => (m.id === id ? { ...m, x, y } : m)));

  const selectMark = (id: number | null) => {
    setSelectedId(id);
    const mark = marks.find((m) => m.id === id);
    if (mark) setOpts((prev) => ({ ...prev, text: mark.text || prev.text, size: mark.size, color: mark.color, [tool.id === "sign" ? "signFont" : "font"]: mark.font ?? prev.font }));
  };

  const removeMark = (id: number) => {
    if (tool.id === "forms") {
      clearResults();
      setNewFields((prev) => prev.filter((f) => f.id !== id));
    } else setMarks((list) => list.filter((m) => m.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const copySummary = async () => {
    await navigator.clipboard.writeText(summary);
    showToast("Copied summary");
  };
  const saveSummary = async () => {
    try {
      await saveTextFile(outputDir, `${stem(first?.name ?? "PDF")} summary`, summary);
      showToast("Saved summary");
    } catch (err) {
      showToast(friendlyError(err), "error");
      triggerErrorGlitch(false);
    }
  };

  return {
    page, tool, selectTool, files, first, opts, setOpt, isLoading, busy, stop, error, setError,
    results, clearResults, download, isSaving, savedPath, showSaved: () => savedPath && revealDownloadedFile(savedPath),
    chooseFiles, choosePicture, removeFile, moveFile,
    marks, placeMark, moveMark, selectMark, removeMark, selectedId,
    newFields, formFields, formValues,
    setFormValue: (name: string, value: string) => {
      clearResults();
      setFormValues((prev) => ({ ...prev, [name]: value }));
    },
    picks,
    changePicks: (update: (picks: PagePick[]) => PagePick[]) => {
      clearResults();
      setPicks(update);
    },
    thumbs,
    comparison, summary, copySummary, saveSummary, models, loadModels, missingPack, features, isDragging,
    webUrl, setWebUrl, loadWebPage,
    run,
    actionStatus,
    uploadPulse,
    errorPulse,
    notifyErrorGlitch: () => triggerErrorGlitch(false),
  };
}

export type FileToolsState = ReturnType<typeof useFileTools>;
