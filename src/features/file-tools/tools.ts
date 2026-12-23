import {
  Archive, Combine, Crop, Droplets, EyeOff, FileCode2, FileOutput, FileSearch, FileText, Film, FormInput, GitCompare,
  Globe, Hash, Image as ImageIcon, Images, KeyRound, Languages, LayoutGrid, Lock, PenLine, RotateCw, ScanLine,
  Signature, Split, Wrench, type LucideIcon,
} from "lucide-react";

import type { PageTab } from "../../shared/components/PageTabs";
import type { PackId } from "../../shared/config/toolPacks";

export type FilePage = "file_compress" | "pdf_convert" | "pdf_organize" | "pdf_edit" | "pdf_protect" | "pdf_smart";

export type ToolId =
  | "compress_pdf" | "compress_image" | "compress_video"
  | "from_pdf" | "images_to_pdf" | "scan_to_pdf" | "office_to_pdf" | "web_to_pdf"
  | "merge" | "split" | "organize" | "rotate"
  | "edit" | "sign" | "watermark" | "page_numbers" | "crop" | "redact" | "forms"
  | "protect" | "unlock" | "repair"
  | "ocr" | "compare" | "summarize" | "translate";

export interface ToolFile {
  id: string;
  name: string;
  /** Missing for files made inside the app, such as a saved web page. */
  path?: string;
  /** Missing for videos, which FFmpeg reads straight from disk. */
  bytes?: Uint8Array;
}

export interface ToolOutput {
  name: string;
  bytes: Uint8Array;
  folder?: string;
  note?: string;
}

/** Finished work waiting for the user to download it. */
export interface ToolResult {
  name: string;
  /** Outputs of the same source file are saved together. */
  source: string;
  size: number;
  /** Size of the original, for tools that make files smaller. */
  before?: number;
  bytes?: Uint8Array;
  /** Finished videos stay on disk instead of in memory. */
  path?: string;
  folder?: string;
  note?: string;
}

export type MarkKind = "text" | "image" | "box" | "circle" | "highlight" | "cover" | "pen";

/** Something placed on a page. Positions are fractions of the visible page, from its top left corner. */
export interface Mark {
  id: number;
  page: number;
  kind: MarkKind;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  /** Text size in points. */
  size: number;
  text: string;
  font?: string;
  opacity?: number;
  angle?: number;
  align?: "left" | "center" | "right";
  src?: string;
  points?: [number, number][];
}

export interface NewField extends Pick<Mark, "id" | "page" | "x" | "y" | "w" | "h"> {
  label: string;
  type: "text" | "check" | "radio" | "dropdown" | "list";
  options: string[];
}

export interface ToolDef {
  id: ToolId;
  label: string;
  icon: LucideIcon;
  hint: string;
  /** Main button text. */
  action: string;
  /** Main button text while working. */
  busy: string;
  accept: string[];
  multi?: boolean;
}

const PDF = ["pdf"];
const IMAGES = ["jpg", "jpeg", "png", "webp", "avif", "gif", "bmp", "svg", "ico", "tif", "tiff", "heic", "heif"];
const VIDEOS = ["mp4", "mkv", "mov", "webm", "avi", "m4v", "wmv", "flv", "mpg", "mpeg", "3gp", "ts"];
const OFFICE = ["doc", "docx", "rtf", "odt", "txt", "xls", "xlsx", "xlsm", "csv", "ods", "ppt", "pptx", "pps", "ppsx", "odp"];

export const TOOL_PAGES: Record<FilePage, ToolDef[]> = {
  file_compress: [
    { id: "compress_pdf", label: "PDF", icon: FileText, action: "Compress PDF", busy: "Compressing", accept: PDF, multi: true, hint: "Pick how much smaller the PDF should be with one slider." },
    { id: "compress_image", label: "Image", icon: ImageIcon, action: "Compress Images", busy: "Compressing", accept: IMAGES, multi: true, hint: "Shrink photos to the size you want at the best quality that fits." },
    { id: "compress_video", label: "Video", icon: Film, action: "Compress Video", busy: "Compressing", accept: VIDEOS, multi: true, hint: "Make videos smaller for sharing and storage." },
  ],
  pdf_convert: [
    { id: "from_pdf", label: "From PDF", icon: FileOutput, action: "Convert PDF", busy: "Converting", accept: PDF, multi: true, hint: "Turn a PDF into Word, PowerPoint, Excel, pictures, Markdown or PDF/A." },
    { id: "images_to_pdf", label: "Images to PDF", icon: Images, action: "Create PDF", busy: "Creating", accept: IMAGES, multi: true, hint: "Put any pictures into one PDF, in your order, with your margins." },
    { id: "scan_to_pdf", label: "Scan to PDF", icon: ScanLine, action: "Create PDF", busy: "Creating", accept: IMAGES, multi: true, hint: "Clean up photos of paper documents and save them as one PDF." },
    { id: "office_to_pdf", label: "Office to PDF", icon: Archive, action: "Convert to PDF", busy: "Converting", accept: OFFICE, multi: true, hint: "Convert Word, PowerPoint and Excel files to PDF." },
    { id: "web_to_pdf", label: "Web to PDF", icon: Globe, action: "Save PDF", busy: "Saving", accept: [], hint: "Paste a web page address and keep it as a PDF." },
  ],
  pdf_organize: [
    { id: "merge", label: "Merge", icon: Combine, action: "Merge PDFs", busy: "Merging", accept: PDF, multi: true, hint: "Combine PDFs in the order you want." },
    { id: "split", label: "Split", icon: Split, action: "Split PDF", busy: "Splitting", accept: PDF, hint: "Separate single pages or page ranges into new PDFs." },
    { id: "organize", label: "Organize", icon: LayoutGrid, action: "Build PDF", busy: "Building", accept: PDF, multi: true, hint: "Sort, turn and delete pages, or add pages from another PDF." },
    { id: "rotate", label: "Rotate", icon: RotateCw, action: "Rotate PDFs", busy: "Rotating", accept: PDF, multi: true, hint: "Turn every page of one or many PDFs at once." },
  ],
  pdf_edit: [
    { id: "edit", label: "Edit", icon: PenLine, action: "Apply Changes", busy: "Applying", accept: PDF, hint: "Add text, pictures, shapes and drawings to any page." },
    { id: "sign", label: "Sign", icon: Signature, action: "Apply Signature", busy: "Signing", accept: PDF, hint: "Draw, type or insert your signature." },
    { id: "watermark", label: "Watermark", icon: Droplets, action: "Add Watermark", busy: "Adding", accept: PDF, hint: "Stamp a text or picture over every page." },
    { id: "page_numbers", label: "Numbers", icon: Hash, action: "Add Page Numbers", busy: "Adding", accept: PDF, hint: "Number your pages in the place and style you choose." },
    { id: "crop", label: "Crop", icon: Crop, action: "Crop PDF", busy: "Cropping", accept: PDF, hint: "Trim margins on one page or the whole document." },
    { id: "redact", label: "Redact", icon: EyeOff, action: "Redact PDF", busy: "Redacting", accept: PDF, hint: "Black out private details and remove them for good." },
    { id: "forms", label: "Forms", icon: FormInput, action: "Apply to Form", busy: "Applying", accept: PDF, hint: "Fill in a PDF form, or add new fields to a page." },
  ],
  pdf_protect: [
    { id: "protect", label: "Protect", icon: Lock, action: "Protect PDF", busy: "Protecting", accept: PDF, multi: true, hint: "Lock a PDF with a password." },
    { id: "unlock", label: "Unlock", icon: KeyRound, action: "Unlock PDF", busy: "Unlocking", accept: PDF, hint: "Remove the password from a PDF you can open." },
    { id: "repair", label: "Repair", icon: Wrench, action: "Repair PDF", busy: "Repairing", accept: PDF, multi: true, hint: "Rebuild a damaged PDF and recover its pages." },
  ],
  pdf_smart: [
    { id: "ocr", label: "OCR", icon: FileSearch, action: "Read Text", busy: "Reading", accept: PDF, hint: "Make scanned pages searchable and selectable." },
    { id: "compare", label: "Compare", icon: GitCompare, action: "Compare PDFs", busy: "Comparing", accept: PDF, multi: true, hint: "See two versions side by side with changes marked." },
    { id: "summarize", label: "Summarize", icon: FileCode2, action: "Summarize PDF", busy: "Summarizing", accept: PDF, hint: "Get the key points with an AI model on your computer." },
    { id: "translate", label: "Translate", icon: Languages, action: "Translate PDF", busy: "Translating", accept: PDF, hint: "Translate a PDF and keep its layout." },
  ],
};

const COLORS = ["#1E6BFF", "#E11D2E", "#134E5E", "#D9680B"];

export const isFilePage = (section: string): section is FilePage => section in TOOL_PAGES;

export const toolTabs = (page: FilePage): PageTab<ToolId>[] =>
  TOOL_PAGES[page].map(({ id, label, icon }, i) => ({ id, label, icon, color: COLORS[i % COLORS.length] }));

/** Tools that need something installed first. */
export const TOOL_PACK: Partial<Record<ToolId, PackId>> = {
  compress_video: "media",
  office_to_pdf: "office",
  web_to_pdf: "web",
  summarize: "ai",
  translate: "ai",
};

export const FONTS = [
  { id: '"Segoe UI", system-ui, sans-serif', label: "Sans" },
  { id: 'Georgia, "Times New Roman", serif', label: "Serif" },
  { id: 'Consolas, "Courier New", monospace', label: "Mono" },
  { id: '"Segoe Script", "Brush Script MT", cursive', label: "Script" },
];

export const POSITIONS = [
  "top-left", "top-center", "top-right",
  "middle-left", "middle-center", "middle-right",
  "bottom-left", "bottom-center", "bottom-right",
] as const;
export type Position = (typeof POSITIONS)[number];

export const DEFAULT_OPTIONS = {
  percent: 50,
  flatten: false,
  imageOut: "auto",
  convertTo: "docx",
  paper: "a4",
  orientation: "auto",
  margin: 20,
  cleanScan: true,
  splitMode: "each",
  splitEvery: 2,
  splitRanges: "",
  angle: 90,
  markKind: "text" as MarkKind | "move",
  text: "",
  font: FONTS[0].id,
  signFont: FONTS[3].id,
  size: 18,
  color: "#0F0F0F",
  picture: "",
  wmKind: "text" as "text" | "image",
  wmText: "CONFIDENTIAL",
  wmSize: 48,
  wmColor: "#D92626",
  opacity: 30,
  tilt: true,
  wmPosition: "middle-center" as Position,
  numberStyle: "plain",
  numberStart: 1,
  numberSize: 11,
  numberPosition: "bottom-center" as Position,
  cropAll: true,
  fieldType: "text" as NewField["type"],
  fieldLabel: "",
  fieldOptions: "Yes, No",
  password: "",
  language: "eng",
  summary: "medium",
  model: "",
  translateTo: "English",
};
export type ToolOptions = typeof DEFAULT_OPTIONS;

/** Watermark or page number for one page of w by h points. */
export function autoMarks(tool: ToolId, o: ToolOptions, index: number, count: number, w: number, h: number): Mark[] {
  const isNumber = tool === "page_numbers";
  const position = isNumber ? o.numberPosition : o.wmPosition;
  const [row, column] = position.split("-") as ["top" | "middle" | "bottom", "left" | "center" | "right"];
  const margin = 24;
  const n = index + o.numberStart;
  const text = isNumber
    ? { plain: `${n}`, page: `Page ${n}`, total: `Page ${n} of ${count + o.numberStart - 1}` }[o.numberStyle]!
    : o.wmText;
  const isText = isNumber || o.wmKind === "text";
  if (isText ? !text.trim() : !o.picture) return [];

  const size = isNumber ? o.numberSize : o.wmSize;
  const tilted = !isNumber && o.tilt;
  // A tilted mark needs a square box so its corners are not cut off.
  const longest = Math.max(...text.split("\n").map((l) => l.length));
  let boxW = Math.min(w - margin * 2, isNumber ? 200 : isText ? longest * size * 0.75 + size : w * 0.45);
  let boxH = isText ? size * 1.4 * text.split("\n").length : boxW;
  if (tilted) boxW = boxH = Math.min(w, h) - margin * 2 < boxW ? Math.min(w, h) - margin * 2 : boxW;
  const x = column === "left" ? margin : column === "right" ? w - margin - boxW : (w - boxW) / 2;
  const y = row === "top" ? margin : row === "bottom" ? h - margin - boxH : (h - boxH) / 2;
  return [{
    id: 0, page: index, kind: isText ? "text" : "image",
    x: x / w, y: y / h, w: boxW / w, h: boxH / h,
    color: isNumber ? o.color : o.wmColor,
    size, text, font: o.font, src: o.picture || undefined,
    opacity: isNumber ? 1 : o.opacity / 100,
    angle: tilted ? -45 : 0,
    align: tilted ? "center" : column,
  }];
}

/** "1-3, 5" becomes one group per part. */
export function parseRanges(input: string, count: number): number[][] {
  const groups = input.split(",").filter((p) => p.trim()).map((part) => {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    const from = Number(match?.[1]);
    const to = Number(match?.[2] ?? match?.[1]);
    if (!match || from < 1 || to < from || to > count) {
      throw new Error(`Please write ranges like 1-3, 5. This PDF has ${count} pages.`);
    }
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  });
  if (groups.length === 0) throw new Error("Please enter the pages to split, for example 1-3, 5.");
  return groups;
}

export function splitGroups(o: ToolOptions, count: number): number[][] {
  if (o.splitMode === "ranges") return parseRanges(o.splitRanges, count);
  const step = o.splitMode === "each" ? 1 : Math.max(1, o.splitEvery);
  return Array.from({ length: Math.ceil(count / step) }, (_, g) =>
    Array.from({ length: Math.min(step, count - g * step) }, (_, i) => g * step + i + 1),
  );
}

// Self-check: ranges keep their order and the last group may be short.
console.assert(JSON.stringify(parseRanges("1-3, 5", 5)) === "[[1,2,3],[5]]");
console.assert(JSON.stringify(splitGroups({ ...DEFAULT_OPTIONS, splitMode: "every" }, 5)) === "[[1,2],[3,4],[5]]");
