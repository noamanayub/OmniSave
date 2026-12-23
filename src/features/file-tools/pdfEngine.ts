import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
  decodePDFRawStream,
  degrees,
  type PDFImage,
  type PDFPage,
} from "@cantoo/pdf-lib";
import * as pdfjs from "pdfjs-dist";
import type { PSM } from "tesseract.js";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import { decodeImageFile } from "../../shared/services/tauriBridge";
import { FONTS, type Mark, type NewField, type ToolFile, type ToolOutput } from "./tools";

/** Reports work done; throws when the user cancelled. */
export type Progress = (done: number, total: number) => void;

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

// Character maps, fonts and decoders pdf.js needs for some PDFs, bundled so nothing loads from the internet.
const PDFJS_DATA = import.meta.glob<string>(
  [
    "/node_modules/pdfjs-dist/cmaps/*.bcmap",
    "/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}",
    "/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm",
  ],
  { query: "?url", import: "default" },
);

class BundledDataFactory {
  async fetch({ filename }: { filename: string }) {
    const key = Object.keys(PDFJS_DATA).find((k) => k.endsWith(`/${filename}`));
    if (!key) throw new Error(`Missing PDF data file ${filename}`);
    return new Uint8Array(await (await fetch(await PDFJS_DATA[key]())).arrayBuffer());
  }
}

const LOCKED = "Please unlock this PDF first: open Protect & Repair, then Unlock.";

export async function openPdf(bytes: Uint8Array, password?: string) {
  try {
    // pdf.js takes ownership of the buffer, so hand it a copy.
    return await pdfjs.getDocument({
      data: bytes.slice(),
      password,
      cMapPacked: true,
      BinaryDataFactory: BundledDataFactory,
    }).promise;
  } catch (err) {
    if ((err as Error).name === "PasswordException") throw new Error(LOCKED);
    throw new Error("Please choose another file: this PDF could not be read. The Repair tool may help.");
  }
}

type PdfJsDoc = Awaited<ReturnType<typeof openPdf>>;
export type PdfJsPage = Awaited<ReturnType<PdfJsDoc["getPage"]>>;

async function withPdf<T>(bytes: Uint8Array, work: (doc: PdfJsDoc) => Promise<T>): Promise<T> {
  const doc = await openPdf(bytes);
  try {
    return await work(doc);
  } finally {
    await doc.loadingTask.destroy();
  }
}

/** Visits every page in order, freeing each one afterwards. */
export function eachPage<T>(
  bytes: Uint8Array,
  progress: Progress,
  work: (page: PdfJsPage, index: number) => Promise<T>,
): Promise<T[]> {
  return withPdf(bytes, async (doc) => {
    const results: T[] = [];
    for (let i = 0; i < doc.numPages; i++) {
      progress(i, doc.numPages);
      const page = await doc.getPage(i + 1);
      results.push(await work(page, i));
      page.cleanup();
    }
    return results;
  });
}

const loadPdf = async (bytes: Uint8Array, password?: string) => {
  try {
    return await PDFDocument.load(bytes, { password, updateMetadata: false });
  } catch (err) {
    if (/encrypt|password/i.test(`${(err as Error).name} ${(err as Error).message}`)) throw new Error(LOCKED);
    throw new Error("Please choose another file: this PDF could not be read. The Repair tool may help.");
  }
};

// ---------- canvas helpers ----------

const MAX_SIDE = 6000;

export function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  return { canvas, ctx };
}

export async function canvasBytes(canvas: HTMLCanvasElement, type: string, quality?: number) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  if (!blob) throw new Error("Please try a smaller picture: this one is too large to process.");
  return new Uint8Array(await blob.arrayBuffer());
}

const TEXT_OPS = new Set([
  pdfjs.OPS.showText,
  pdfjs.OPS.showSpacedText,
  pdfjs.OPS.nextLineShowText,
  pdfjs.OPS.nextLineSetSpacingShowText,
]);

export async function renderPage(page: PdfJsPage, scale: number, hideText = false) {
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(scale, MAX_SIDE / Math.max(base.width, base.height)) });
  const { canvas, ctx } = newCanvas(viewport.width, viewport.height);
  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
    background: "#ffffff",
    operationsFilter: hideText
      ? (index: number, list: { fnArray: number[] }) => !TEXT_OPS.has(list.fnArray[index])
      : undefined,
  } as Parameters<PdfJsPage["render"]>[0]).promise;
  return canvas;
}

export async function pageImages(bytes: Uint8Array, width: number, onPage: (url: string, index: number, w: number, h: number) => void, progress: Progress) {
  await eachPage(bytes, progress, async (page, i) => {
    const size = page.getViewport({ scale: 1 });
    const canvas = await renderPage(page, width / size.width);
    onPage(canvas.toDataURL("image/jpeg", 0.8), i, size.width, size.height);
  });
}

const asBlob = (bytes: Uint8Array, type = "") => new Blob([bytes as BlobPart], { type });

async function imageElement(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** Opens any picture: web formats in the web view, the rest (TIFF, HEIC) through FFmpeg. */
export async function openImage(file: ToolFile) {
  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await createImageBitmap(asBlob(file.bytes!));
  } catch {
    if (/\.svg$/i.test(file.name)) {
      const url = URL.createObjectURL(asBlob(file.bytes!, "image/svg+xml"));
      source = await imageElement(url).finally(() => URL.revokeObjectURL(url));
    } else if (file.path) {
      source = await createImageBitmap(asBlob(await decodeImageFile(file.path)));
    } else {
      throw new Error("Please choose another picture: this format could not be read.");
    }
  }
  const { canvas, ctx } = newCanvas(source.width || 1000, source.height || 1000);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const hasTransparency = (canvas: HTMLCanvasElement) => {
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
};

function resized(canvas: HTMLCanvasElement, scale: number, background?: string) {
  const { canvas: out, ctx } = newCanvas(canvas.width * scale, canvas.height * scale);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, out.width, out.height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, out.width, out.height);
  return out;
}

const stem = (name: string) => name.replace(/\.[^.]+$/, "");
const percentSmaller = (before: number, after: number) => Math.round((1 - after / before) * 100);
const ALREADY_SMALL = "Please raise the slider: this file is already as small as that setting allows.";

// ---------- compress ----------

export async function compressImage(file: ToolFile, percent: number, format: string): Promise<ToolOutput> {
  const original = file.bytes!.length;
  const target = original * (1 - percent / 100);
  let canvas = await openImage(file);
  const isJpg = format === "jpg" || (format === "auto" && /\.jpe?g$/i.test(file.name));
  if (isJpg && hasTransparency(canvas)) canvas = resized(canvas, 1, "#ffffff");
  const type = isJpg ? "image/jpeg" : "image/webp";

  let best: Uint8Array | null = null;
  // Lower the quality first, then the dimensions once quality alone would look bad.
  for (let scale = 1; scale > 0.08; scale *= 0.8) {
    const sized = scale === 1 ? canvas : resized(canvas, scale);
    let low = 0.35;
    let high = 0.95;
    let smallest = await canvasBytes(sized, type, low);
    if (smallest.length <= target) {
      for (let i = 0; i < 6; i++) {
        const mid = (low + high) / 2;
        const bytes = await canvasBytes(sized, type, mid);
        if (bytes.length <= target) {
          smallest = bytes;
          low = mid;
        } else high = mid;
      }
      best = smallest;
      break;
    }
    best = smallest;
  }
  if (!best || best.length >= original) throw new Error(ALREADY_SMALL);
  return {
    name: `${stem(file.name)} compressed.${isJpg ? "jpg" : "webp"}`,
    bytes: best,
    note: `${percentSmaller(original, best.length)}% smaller`,
  };
}

interface EmbeddedImage {
  ref: PDFRef;
  stream: PDFRawStream;
  jpeg: boolean;
  width: number;
  height: number;
}

/** Lists the ordinary photos inside a PDF; masks and unusual colour spaces are left alone. */
function embeddedImages(doc: PDFDocument): EmbeddedImage[] {
  const { context } = doc;
  const objects = context.enumerateIndirectObjects();
  const name = (key: string) => PDFName.of(key);
  const masks = new Set<string>();
  for (const [, obj] of objects) {
    if (!(obj instanceof PDFStream)) continue;
    for (const key of ["SMask", "Mask"]) {
      const mask = obj.dict.get(name(key));
      if (mask instanceof PDFRef) masks.add(mask.toString());
    }
  }
  const found: EmbeddedImage[] = [];
  for (const [ref, obj] of objects) {
    if (!(obj instanceof PDFRawStream) || masks.has(ref.toString())) continue;
    const { dict } = obj;
    if (dict.lookup(name("Subtype")) !== name("Image") || dict.has(name("ImageMask")) || dict.has(name("Decode"))) continue;
    if (dict.get(name("Mask")) instanceof PDFArray) continue;
    let filter = dict.lookup(name("Filter"));
    if (filter instanceof PDFArray && filter.size() === 1) filter = filter.lookup(0);
    const jpeg = filter === name("DCTDecode");
    if (!jpeg && filter !== name("FlateDecode")) continue;
    if (channelsOf(dict) === 0) continue;
    const width = dict.lookup(name("Width"));
    const height = dict.lookup(name("Height"));
    if (!(width instanceof PDFNumber) || !(height instanceof PDFNumber)) continue;
    found.push({ ref, stream: obj, jpeg, width: width.asNumber(), height: height.asNumber() });
  }
  return found;
}

/** 1 for gray, 3 for RGB, 0 for anything we should not touch. */
function channelsOf(dict: PDFDict): 0 | 1 | 3 {
  const space = dict.lookup(PDFName.of("ColorSpace"));
  if (space === PDFName.of("DeviceRGB")) return 3;
  if (space === PDFName.of("DeviceGray")) return 1;
  if (space instanceof PDFArray) {
    const kind = space.lookup(0);
    if (kind === PDFName.of("CalRGB")) return 3;
    if (kind === PDFName.of("CalGray")) return 1;
    const profile = space.lookup(1);
    if (kind === PDFName.of("ICCBased") && profile instanceof PDFStream) {
      const n = profile.dict.lookup(PDFName.of("N"));
      const count = n instanceof PDFNumber ? n.asNumber() : 0;
      if (count === 1 || count === 3) return count;
    }
  }
  return 0;
}

/** Reverses PNG row filters, which most PDF writers apply before Flate. */
export function undoPngFilter(data: Uint8Array, rowBytes: number, rows: number, bpp: number) {
  const out = new Uint8Array(rowBytes * rows);
  for (let y = 0; y < rows; y++) {
    const filter = data[y * (rowBytes + 1)];
    for (let x = 0; x < rowBytes; x++) {
      const at = y * rowBytes + x;
      const left = x >= bpp ? out[at - bpp] : 0;
      const up = y > 0 ? out[at - rowBytes] : 0;
      const corner = y > 0 && x >= bpp ? out[at - rowBytes - bpp] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      out[at] = data[y * (rowBytes + 1) + x + 1] + guess;
    }
  }
  return out;
}

async function embeddedToCanvas({ stream, jpeg, width, height }: EmbeddedImage) {
  if (jpeg) {
    const bitmap = await createImageBitmap(asBlob(stream.getContents(), "image/jpeg"), { imageOrientation: "none" });
    const { canvas, ctx } = newCanvas(bitmap.width, bitmap.height);
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return canvas;
  }
  const bits = stream.dict.lookup(PDFName.of("BitsPerComponent"));
  if (!(bits instanceof PDFNumber) || bits.asNumber() !== 8) return null;
  const channels = channelsOf(stream.dict);
  const row = width * channels;
  let data = decodePDFRawStream(stream).decode();
  if (data.length >= (row + 1) * height) data = undoPngFilter(data, row, height, channels);
  else if (data.length < row * height) return null;
  const { canvas, ctx } = newCanvas(width, height);
  const image = ctx.createImageData(width, height);
  for (let i = 0, o = 0; o < image.data.length; o += 4) {
    image.data[o] = data[i];
    image.data[o + 1] = data[channels === 3 ? i + 1 : i];
    image.data[o + 2] = data[channels === 3 ? i + 2 : i];
    image.data[o + 3] = 255;
    i += channels;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Strength 0 keeps pictures crisp, 1 squeezes them hard. */
const shrink = (canvas: HTMLCanvasElement, strength: number) =>
  canvasBytes(resized(canvas, 1 - 0.7 * strength, "#ffffff"), "image/jpeg", 0.94 - 0.69 * strength);

/** Lowest strength whose estimated size fits the target. */
async function findStrength(target: number, sizeAt: (strength: number) => Promise<number>) {
  let low = 0;
  let high = 1;
  if ((await sizeAt(0)) <= target) return 0;
  for (let i = 0; i < 6; i++) {
    const mid = (low + high) / 2;
    if ((await sizeAt(mid)) <= target) high = mid;
    else low = mid;
  }
  return high;
}

export async function compressPdf(
  file: ToolFile,
  percent: number,
  allowFlatten: boolean,
  progress: Progress,
): Promise<ToolOutput> {
  const original = file.bytes!.length;
  const target = original * (1 - percent / 100);
  const doc = await loadPdf(file.bytes!);
  const images = embeddedImages(doc).sort((a, b) => b.stream.getContentsSize() - a.stream.getContentsSize());
  const imageBytes = images.reduce((sum, i) => sum + i.stream.getContentsSize(), 0);

  let best = await doc.save();
  if (best.length > target && images.length > 0) {
    // Measure on the largest pictures, then apply that strength to all of them.
    const sample: HTMLCanvasElement[] = [];
    let sampleBytes = 0;
    for (const image of images.slice(0, 6)) {
      const canvas = await embeddedToCanvas(image).catch(() => null);
      if (!canvas) continue;
      sample.push(canvas);
      sampleBytes += image.stream.getContentsSize();
    }
    if (sample.length > 0) {
      const wanted = Math.max(0, target - (best.length - imageBytes)) * (sampleBytes / imageBytes);
      const strength = await findStrength(wanted, async (s) => {
        let total = 0;
        for (const canvas of sample) total += (await shrink(canvas, s)).length;
        return total;
      });
      let toSave = best.length - target;
      for (const [i, image] of images.entries()) {
        // Pictures are sorted by size, so the small ones stay untouched once the target is met.
        if (toSave <= 0) break;
        progress(i, images.length);
        const canvas = await embeddedToCanvas(image).catch(() => null);
        if (!canvas) continue;
        const jpeg = await shrink(canvas, strength);
        if (jpeg.length >= image.stream.getContentsSize()) continue;
        toSave -= image.stream.getContentsSize() - jpeg.length;
        const dict = image.stream.dict;
        dict.set(PDFName.of("Filter"), PDFName.of("DCTDecode"));
        dict.set(PDFName.of("ColorSpace"), PDFName.of("DeviceRGB"));
        dict.set(PDFName.of("BitsPerComponent"), PDFNumber.of(8));
        dict.set(PDFName.of("Width"), PDFNumber.of(Math.max(1, Math.round(canvas.width * (1 - 0.7 * strength)))));
        dict.set(PDFName.of("Height"), PDFNumber.of(Math.max(1, Math.round(canvas.height * (1 - 0.7 * strength)))));
        dict.delete(PDFName.of("DecodeParms"));
        doc.context.assign(image.ref, PDFRawStream.of(dict, jpeg));
      }
      best = await doc.save();
    }
  }

  if (best.length > target * 1.05 && allowFlatten) {
    const flat = await flattenToSize(file.bytes!, target, progress);
    if (flat.length < best.length) best = flat;
  }
  if (best.length >= original && allowFlatten) throw new Error("Please keep the original: this PDF is already as small as it can be.");
  if (best.length >= original) {
    throw new Error("Please turn on Maximum compression: this PDF has no pictures left to shrink.");
  }
  const reached = percentSmaller(original, best.length);
  return {
    name: `${stem(file.name)} compressed.pdf`,
    bytes: best,
    note:
      reached < percent - 5
        ? `${reached}% smaller, the most possible${allowFlatten ? "" : " while keeping text selectable"}`
        : `${reached}% smaller`,
  };
}

async function flattenToSize(bytes: Uint8Array, target: number, progress: Progress) {
  const pageTarget = (count: number) => (target * 0.95) / count;
  const render = async (page: PdfJsPage, strength: number) =>
    canvasBytes(await renderPage(page, 2 - 1.2 * strength), "image/jpeg", 0.8 - 0.55 * strength);
  const strength = await withPdf(bytes, async (doc) => {
    const picks = [...new Set([1, Math.ceil(doc.numPages / 2), doc.numPages])];
    return findStrength(pageTarget(doc.numPages) * picks.length, async (s) => {
      let total = 0;
      for (const n of picks) total += (await render(await doc.getPage(n), s)).length;
      return total;
    });
  });
  return pagesAsPictures(bytes, progress, (page) => render(page, strength));
}

/** Rebuilds a PDF with one picture per page. */
export async function pagesAsPictures(
  bytes: Uint8Array,
  progress: Progress,
  draw: (page: PdfJsPage, index: number) => Promise<Uint8Array>,
  finish?: (doc: PDFDocument) => void,
) {
  const out = await PDFDocument.create();
  await eachPage(bytes, progress, async (page, i) => {
    const { width, height } = page.getViewport({ scale: 1 });
    const image = await out.embedJpg(await draw(page, i));
    out.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
  });
  finish?.(out);
  return out.save();
}

const pageJpeg = async (page: PdfJsPage) => canvasBytes(await renderPage(page, 2.5), "image/jpeg", 0.9);

// ---------- organize ----------

export interface PagePick {
  file: number;
  page: number;
  rotate: number;
}

export async function buildFromPages(files: ToolFile[], picks: PagePick[], progress: Progress) {
  const sources = new Map<number, PDFDocument>();
  const out = await PDFDocument.create();
  for (const [i, pick] of picks.entries()) {
    progress(i, picks.length);
    if (!sources.has(pick.file)) sources.set(pick.file, await loadPdf(files[pick.file].bytes!));
    const [page] = await out.copyPages(sources.get(pick.file)!, [pick.page]);
    page.setRotation(degrees((((page.getRotation().angle + pick.rotate) % 360) + 360) % 360));
    out.addPage(page);
  }
  return out.save();
}

export async function mergePdfs(files: ToolFile[], progress: Progress) {
  const out = await PDFDocument.create();
  for (const [i, file] of files.entries()) {
    progress(i, files.length);
    const source = await loadPdf(file.bytes!);
    for (const page of await out.copyPages(source, source.getPageIndices())) out.addPage(page);
  }
  return out.save();
}

export async function splitPdf(file: ToolFile, groupsFor: (count: number) => number[][], progress: Progress): Promise<ToolOutput[]> {
  const source = await loadPdf(file.bytes!);
  const groups = groupsFor(source.getPageCount());
  const outputs: ToolOutput[] = [];
  for (const [i, group] of groups.entries()) {
    progress(i, groups.length);
    const out = await PDFDocument.create();
    for (const page of await out.copyPages(source, group.map((n) => n - 1))) out.addPage(page);
    const label = group.length === 1 ? `page ${group[0]}` : `pages ${group[0]}-${group[group.length - 1]}`;
    outputs.push({
      name: `${stem(file.name)} ${label}.pdf`,
      bytes: await out.save(),
      folder: groups.length > 1 ? `${stem(file.name)} split` : undefined,
    });
  }
  return outputs;
}

export async function rotatePdf(file: ToolFile, angle: number) {
  const doc = await loadPdf(file.bytes!);
  for (const page of doc.getPages()) page.setRotation(degrees((page.getRotation().angle + angle + 360) % 360));
  return doc.save();
}

// ---------- marks: text, pictures and shapes placed on pages ----------

/** Page rectangle as readers show it: crop box plus rotation. */
function frameOf(page: PDFPage) {
  const box = page.getCropBox();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;
  const turned = angle === 90 || angle === 270;
  const width = turned ? box.height : box.width;
  const height = turned ? box.width : box.height;
  /** Turns a point measured from the visible top left corner into PDF coordinates. */
  const toPdf = (dx: number, dy: number): [number, number] => {
    if (angle === 90) return [box.x + dy, box.y + dx];
    if (angle === 180) return [box.x + box.width - dx, box.y + dy];
    if (angle === 270) return [box.x + box.width - dy, box.y + box.height - dx];
    return [box.x + dx, box.y + box.height - dy];
  };
  return { width, height, angle, toPdf };
}

function boxInPdf(page: PDFPage, mark: Pick<Mark, "x" | "y" | "w" | "h">) {
  const { width, height, toPdf } = frameOf(page);
  const [x1, y1] = toPdf(mark.x * width, mark.y * height);
  const [x2, y2] = toPdf((mark.x + mark.w) * width, (mark.y + mark.h) * height);
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) };
}

const pictures = new Map<string, Promise<HTMLImageElement>>();

export function wrapText(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/** Draws one mark into a w by h pixel box at the origin. Preview and saved file both use this. */
export async function drawMark(ctx: CanvasRenderingContext2D, mark: Mark, w: number, h: number, pixelsPerPoint: number) {
  ctx.save();
  ctx.globalAlpha = mark.opacity ?? 1;
  ctx.fillStyle = ctx.strokeStyle = mark.color;
  ctx.lineWidth = 2 * pixelsPerPoint;
  if (mark.angle) {
    ctx.translate(w / 2, h / 2);
    ctx.rotate((mark.angle * Math.PI) / 180);
    ctx.translate(-w / 2, -h / 2);
  }
  if (mark.kind === "text") {
    const size = mark.size * pixelsPerPoint;
    ctx.font = `${size}px ${mark.font ?? FONTS[0].id}`;
    ctx.textBaseline = "top";
    ctx.textAlign = mark.align ?? "left";
    // Right-to-left scripts such as Urdu start from the right edge.
    const rtl = /^[^A-Za-z]*[\u0590-\u08ff]/.test(mark.text);
    ctx.direction = rtl ? "rtl" : "ltr";
    if (rtl && !mark.align) ctx.textAlign = "right";
    const x = ctx.textAlign === "center" ? w / 2 : ctx.textAlign === "right" ? w : 0;
    const lines = wrapText(ctx, mark.text, w);
    const top = mark.align === "center" ? (h - lines.length * size * 1.25) / 2 : 0;
    lines.forEach((line, i) => ctx.fillText(line, x, top + i * size * 1.25));
  } else if (mark.kind === "image" && mark.src) {
    if (!pictures.has(mark.src)) pictures.set(mark.src, imageElement(mark.src));
    const img = await pictures.get(mark.src)!;
    const fit = Math.min(w / img.width, h / img.height);
    ctx.drawImage(img, (w - img.width * fit) / 2, (h - img.height * fit) / 2, img.width * fit, img.height * fit);
  } else if (mark.kind === "box") {
    ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
  } else if (mark.kind === "circle") {
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, Math.max(1, (w - ctx.lineWidth) / 2), Math.max(1, (h - ctx.lineWidth) / 2), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (mark.kind === "highlight") {
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, 0, w, h);
  } else if (mark.kind === "cover") {
    ctx.fillRect(0, 0, w, h);
  } else if (mark.kind === "pen" && mark.points) {
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    mark.points.forEach(([px, py], i) => (i ? ctx.lineTo(px * w, py * h) : ctx.moveTo(px * w, py * h)));
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Stamps marks as transparent pictures, so every language and font works and the result matches the preview.
 * shortcut: added text is not selectable, embed fonts through fontkit when that matters.
 */
export async function stampPdf(file: ToolFile, marksFor: (index: number, count: number, w: number, h: number) => Mark[], progress: Progress) {
  const doc = await loadPdf(file.bytes!);
  const pages = doc.getPages();
  const cache = new Map<string, PDFImage>();
  for (const [i, page] of pages.entries()) {
    progress(i, pages.length);
    const { width, height, angle, toPdf } = frameOf(page);
    for (const mark of marksFor(i, pages.length, width, height)) {
      const [w, h] = [mark.w * width, mark.h * height];
      if (w < 1 || h < 1) continue;
      const key = JSON.stringify([w, h, { ...mark, id: 0, page: 0, x: 0, y: 0 }]);
      let image = cache.get(key);
      if (!image) {
        const scale = Math.min(4, MAX_SIDE / Math.max(w, h));
        const { canvas, ctx } = newCanvas(w * scale, h * scale);
        await drawMark(ctx, mark, canvas.width, canvas.height, scale);
        image = await doc.embedPng(await canvasBytes(canvas, "image/png"));
        cache.set(key, image);
      }
      const [x, y] = toPdf(mark.x * width, mark.y * height + h);
      page.drawImage(image, { x, y, width: w, height: h, rotate: degrees(angle) });
    }
  }
  return doc.save();
}

export async function cropPdf(file: ToolFile, area: Mark, everyPage: boolean) {
  const doc = await loadPdf(file.bytes!);
  for (const [i, page] of doc.getPages().entries()) {
    if (!everyPage && i !== area.page) continue;
    const box = boxInPdf(page, area);
    page.setCropBox(box.x, box.y, box.width, box.height);
  }
  return doc.save();
}

/**
 * Pages with blacked out areas become pictures, so the text underneath is really gone.
 * The result is a new document: old pages, metadata, attachments and form values are not carried over.
 */
export async function redactPdf(file: ToolFile, areas: Mark[], progress: Progress) {
  const source = await loadPdf(file.bytes!);
  const hit = new Set(areas.map((a) => a.page));
  const out = await PDFDocument.create();
  const name = (key: string) => PDFName.of(key);

  source.getPages().forEach((page, i) => {
    const { node } = page;
    node.delete(name("AA"));
    node.delete(name("Metadata"));
    node.delete(name("StructParents"));
    node.delete(name("PieceInfo"));
    node.delete(name("Thumb"));
    node.delete(name("B"));
    if (hit.has(i)) {
      // Links elsewhere may still point here and would drag the old page along.
      for (const key of ["Contents", "Resources", "Annots"]) node.delete(name(key));
      return;
    }
    const annots = node.Annots();
    const links = annots?.asArray().filter((ref) => {
      const annot = source.context.lookup(ref);
      return annot instanceof PDFDict && annot.lookup(name("Subtype")) === name("Link");
    });
    if (links?.length) node.set(name("Annots"), source.context.obj(links));
    else node.delete(name("Annots"));
  });

  await eachPage(file.bytes!, progress, async (page, i) => {
    if (!hit.has(i)) {
      const [copy] = await out.copyPages(source, [i]);
      out.addPage(copy);
      return;
    }
    const canvas = await renderPage(page, 2.5);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#000000";
    for (const a of areas.filter((area) => area.page === i)) {
      ctx.fillRect(a.x * canvas.width, a.y * canvas.height, a.w * canvas.width, a.h * canvas.height);
    }
    const { width, height } = page.getViewport({ scale: 1 });
    const image = await out.embedJpg(await canvasBytes(canvas, "image/jpeg", 0.9));
    out.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
  });
  return out.save();
}

// ---------- forms ----------

export interface FormField {
  name: string;
  type: "text" | "check" | "choice";
  value: string;
  options: string[];
}

export async function readForm(bytes: Uint8Array): Promise<FormField[]> {
  const form = (await loadPdf(bytes)).getForm();
  const fields: FormField[] = [];
  for (const { name, kind } of form.getFields().map((f) => ({ name: f.getName(), kind: fieldKind(form, f.getName()) }))) {
    if (kind === "text") fields.push({ name, type: "text", value: form.getTextField(name).getText() ?? "", options: [] });
    else if (kind === "check") fields.push({ name, type: "check", value: form.getCheckBox(name).isChecked() ? "yes" : "", options: [] });
    else if (kind) {
      const field = kind === "radio" ? form.getRadioGroup(name) : kind === "list" ? form.getOptionList(name) : form.getDropdown(name);
      const selected = field.getSelected();
      fields.push({
        name,
        type: "choice",
        value: (Array.isArray(selected) ? selected[0] : selected) ?? "",
        options: field.getOptions(),
      });
    }
  }
  return fields;
}

/** Class names are lost in minified builds, so ask the typed getters instead. */
function fieldKind(form: ReturnType<PDFDocument["getForm"]>, name: string) {
  const tries = {
    text: () => form.getTextField(name),
    check: () => form.getCheckBox(name),
    radio: () => form.getRadioGroup(name),
    dropdown: () => form.getDropdown(name),
    list: () => form.getOptionList(name),
  };
  for (const [kind, get] of Object.entries(tries)) {
    try {
      get();
      return kind as keyof typeof tries;
    } catch {
      // Not this kind of field.
    }
  }
  return null;
}

export async function writeForm(file: ToolFile, values: Record<string, string>, added: NewField[]) {
  const typed = [...Object.values(values), ...added.flatMap((f) => f.options)].join("");
  if (/[^\u0000-\u00ff\u2013-\u2022\u2026\u20ac\u2122]/.test(typed)) {
    throw new Error("Please use English letters in form fields. Other languages work with the Edit tool.");
  }
  const doc = await loadPdf(file.bytes!);
  const form = doc.getForm();
  for (const [name, value] of Object.entries(values)) {
    const kind = fieldKind(form, name);
    if (kind === "text") form.getTextField(name).setText(value);
    else if (kind === "check") form.getCheckBox(name)[value ? "check" : "uncheck"]();
    else if (kind && value) {
      if (kind === "radio") form.getRadioGroup(name).select(value);
      else if (kind === "list") form.getOptionList(name).select(value);
      else form.getDropdown(name).select(value);
    }
  }
  const taken = new Set(form.getFields().map((f) => f.getName()));
  for (const field of added) {
    let name = field.label.replace(/\./g, " ").trim() || "Field";
    for (let n = 2; taken.has(name); n++) name = `${field.label.replace(/\./g, " ").trim() || "Field"} ${n}`;
    taken.add(name);
    const page = doc.getPage(field.page);
    const box = { ...boxInPdf(page, field), rotate: degrees(frameOf(page).angle), borderWidth: 1 };
    if (field.type === "text") form.createTextField(name).addToPage(page, box);
    else if (field.type === "check") form.createCheckBox(name).addToPage(page, box);
    else if (field.type === "list" || field.type === "dropdown") {
      const choice = field.type === "list" ? form.createOptionList(name) : form.createDropdown(name);
      choice.addOptions(field.options);
      choice.addToPage(page, box);
    } else {
      const group = form.createRadioGroup(name);
      const count = field.options.length;
      field.options.forEach((option, i) => {
        const slot = boxInPdf(page, { ...field, y: field.y + (field.h / count) * i, h: (field.h / count) * 0.8 });
        const side = Math.min(slot.width, slot.height);
        group.addOptionToPage(option, page, { ...slot, width: side, height: side, borderWidth: 1 });
      });
    }
  }
  return doc.save();
}

/** Option names shown beside new multiple choice buttons, which PDF itself does not draw. */
export function radioLabels(field: NewField, pageW: number, pageH: number): Mark[] {
  if (field.type !== "radio") return [];
  const row = field.h / field.options.length;
  // Matches the square buttons writeForm draws.
  const side = Math.min(field.w * pageW, row * 0.8 * pageH);
  const size = Math.min(14, Math.max(7, side * 0.6));
  return field.options.map((text, i) => ({
        ...field,
        kind: "text" as const,
        text,
        color: "#0F0F0F",
        size,
        x: field.x + (side + 6) / pageW,
        y: field.y + row * i + (side - size * 1.2) / 2 / pageH,
        w: 0.4,
        h: (size * 1.4) / pageH,
      }));
}

// ---------- protect, unlock, repair, archive ----------

export async function protectPdf(file: ToolFile, password: string) {
  const doc = await loadPdf(file.bytes!);
  doc.encrypt({ userPassword: password, ownerPassword: password });
  return doc.save();
}

export async function unlockPdf(file: ToolFile, password: string, progress: Progress) {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(file.bytes!, { password, updateMetadata: false });
  } catch {
    throw new Error("Please check the password: it does not open this PDF.");
  }
  // Copying into a new document guarantees no encryption settings are left behind.
  const out = await PDFDocument.create();
  const pages = await out.copyPages(doc, doc.getPageIndices());
  pages.forEach((page, i) => {
    progress(i, pages.length);
    out.addPage(page);
  });
  return out.save();
}

/** Removes page tree entries whose page is gone, which otherwise stop readers from opening the file. */
function dropLostPages(node: PDFDict): { pages: number; lost: number } {
  const [kidsKey, countKey] = [PDFName.of("Kids"), PDFName.of("Count")];
  const kids = node.lookupMaybe(kidsKey, PDFArray);
  if (!kids) return { pages: 1, lost: 0 };
  const total = { pages: 0, lost: 0 };
  for (let i = kids.size() - 1; i >= 0; i--) {
    const kid = kids.lookup(i);
    const found = kid instanceof PDFDict ? dropLostPages(kid) : { pages: 0, lost: 1 };
    total.pages += found.pages;
    total.lost += found.lost;
    if (found.pages === 0) kids.remove(i);
  }
  node.set(countKey, PDFNumber.of(total.pages));
  return total;
}

export async function repairPdf(file: ToolFile, progress: Progress) {
  const countDrawing = (bytes: Uint8Array) =>
    eachPage(bytes, progress, async (page) => (await page.getOperatorList().catch(() => null))?.fnArray.length ?? 0);
  const before = await countDrawing(file.bytes!).catch(() => null);
  try {
    const doc = await PDFDocument.load(file.bytes!, { throwOnInvalidObject: false, updateMetadata: false });
    const { lost } = dropLostPages(doc.catalog.Pages());
    const bytes = await doc.save();
    // Trust the rebuilt file only if every page still opens.
    const after = await countDrawing(bytes);
    const complete = before ? after.length === before.length && after.every((n, i) => n >= before[i]) : after.some((n) => n > 0);
    const note = lost > 0 ? `${lost} ${lost === 1 ? "page was" : "pages were"} missing from the file` : undefined;
    if (complete) return { bytes, note };
  } catch {
    // Too damaged to rebuild: fall through and save what can still be displayed.
  }
  if (!before) throw new Error("Please use a backup copy: this PDF is too damaged to recover.");
  return {
    bytes: await pagesAsPictures(file.bytes!, progress, pageJpeg),
    note: "Pages saved as pictures, the text was too damaged",
  };
}

/** Pictures only: that is what makes the archive rules hold for any input, whatever fonts it used. */
export const toPdfA = (file: ToolFile, progress: Progress) =>
  pagesAsPictures(file.bytes!, progress, pageJpeg, (doc) => {
    doc.setTitle(stem(file.name));
    doc.convertToPDFA({ conformance: "2B" });
  });

// ---------- pictures in and out ----------

export async function pdfToImages(file: ToolFile, format: "jpg" | "png" | "webp", progress: Progress): Promise<ToolOutput[]> {
  const type = format === "jpg" ? "image/jpeg" : `image/${format}`;
  const pages = await eachPage(file.bytes!, progress, async (page) =>
    canvasBytes(await renderPage(page, 2.5), type, 0.92),
  );
  return pages.map((bytes, i) => ({
    name: `${stem(file.name)} page ${i + 1}.${format}`,
    bytes,
    folder: pages.length > 1 ? `${stem(file.name)} pages` : undefined,
  }));
}

export async function extractImages(file: ToolFile, progress: Progress): Promise<ToolOutput[]> {
  const images = embeddedImages(await loadPdf(file.bytes!));
  const outputs: ToolOutput[] = [];
  for (const [i, image] of images.entries()) {
    progress(i, images.length);
    const canvas = image.jpeg ? null : await embeddedToCanvas(image);
    const bytes = image.jpeg ? image.stream.getContents() : canvas && (await canvasBytes(canvas, "image/png"));
    if (bytes) {
      outputs.push({
        name: `${stem(file.name)} picture ${outputs.length + 1}.${image.jpeg ? "jpg" : "png"}`,
        bytes,
        folder: `${stem(file.name)} pictures`,
      });
    }
  }
  if (outputs.length === 0) throw new Error("Please try JPG instead: this PDF has no separate pictures inside.");
  return outputs;
}

const PAPER: Record<string, [number, number]> = { a4: [595.28, 841.89], letter: [612, 792] };

export async function imagesToPdf(
  files: ToolFile[],
  layout: { paper: string; orientation: string; margin: number; scan: boolean },
  progress: Progress,
) {
  const out = await PDFDocument.create();
  for (const [i, file] of files.entries()) {
    progress(i, files.length);
    const source = await openImage(file);
    const { canvas, ctx } = newCanvas(source.width, source.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (layout.scan) ctx.filter = "grayscale(1) brightness(1.15) contrast(1.6)";
    ctx.drawImage(source, 0, 0);
    const image = await out.embedJpg(await canvasBytes(canvas, "image/jpeg", 0.92));
    const landscape =
      layout.orientation === "landscape" || (layout.orientation === "auto" && canvas.width > canvas.height);
    // "Fit" uses 96 pixels per inch, the size the picture has on screen.
    let [w, h] = PAPER[layout.paper] ?? [canvas.width * 0.75 + layout.margin * 2, canvas.height * 0.75 + layout.margin * 2];
    if (PAPER[layout.paper] && landscape) [w, h] = [h, w];
    const fit = Math.min((w - layout.margin * 2) / canvas.width, (h - layout.margin * 2) / canvas.height);
    const [iw, ih] = [canvas.width * fit, canvas.height * fit];
    out.addPage([w, h]).drawImage(image, { x: (w - iw) / 2, y: (h - ih) / 2, width: iw, height: ih });
  }
  return out.save();
}

// ---------- compare and OCR ----------

/** Puts both versions side by side and paints changed areas red on the newer one. */
export async function comparePdfs(a: ToolFile, b: ToolFile, progress: Progress) {
  const out = await PDFDocument.create();
  const previews: string[] = [];
  const changed: number[] = [];
  await withPdf(a.bytes!, (left) =>
    withPdf(b.bytes!, async (right) => {
      const count = Math.max(left.numPages, right.numPages);
      for (let i = 0; i < count; i++) {
        progress(i, count);
        const shots = [];
        for (const doc of [left, right]) {
          if (i >= doc.numPages) {
            shots.push(newCanvas(900, 1200).canvas);
            continue;
          }
          const page = await doc.getPage(i + 1);
          shots.push(await renderPage(page, 900 / page.getViewport({ scale: 1 }).width));
        }
        const height = Math.max(shots[0].height, shots[1].height);
        const { canvas, ctx } = newCanvas(1820, height);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, height);
        ctx.drawImage(shots[0], 0, 0);
        ctx.drawImage(shots[1], 920, 0);
        const cells = differingCells(ctx.getImageData(0, 0, 900, height).data, ctx.getImageData(920, 0, 900, height).data, 900, height);
        ctx.fillStyle = "rgba(220, 38, 38, 0.32)";
        for (const [x, y] of cells) ctx.fillRect(920 + x, y, CELL, CELL);
        if (cells.length > 0) changed.push(i + 1);
        const jpeg = await canvasBytes(canvas, "image/jpeg", 0.85);
        previews.push(canvas.toDataURL("image/jpeg", 0.75));
        out.addPage([1820 * 0.6, height * 0.6]).drawImage(await out.embedJpg(jpeg), { x: 0, y: 0, width: 1820 * 0.6, height: height * 0.6 });
      }
    }),
  );
  return { bytes: await out.save(), previews, changed };
}

const CELL = 10;

export function differingCells(a: Uint8ClampedArray, b: Uint8ClampedArray, width: number, height: number) {
  const cells: [number, number][] = [];
  for (let y = 0; y < height; y += CELL) {
    for (let x = 0; x < width; x += CELL) {
      let different = 0;
      for (let dy = 0; dy < CELL && y + dy < height; dy++) {
        for (let dx = 0; dx < CELL && x + dx < width; dx++) {
          const at = ((y + dy) * width + x + dx) * 4;
          if (Math.abs(a[at] - b[at]) + Math.abs(a[at + 1] - b[at + 1]) + Math.abs(a[at + 2] - b[at + 2]) > 120) different++;
        }
      }
      if (different > 3) cells.push([x, y]);
    }
  }
  return cells;
}

/** Each page becomes its picture plus an invisible text layer, made by Tesseract on this computer. */
export async function ocrPdf(file: ToolFile, language: string, progress: Progress) {
  const [tesseract, workerPath, corePath] = await Promise.all([
    import("tesseract.js"),
    import("tesseract.js/dist/worker.min.js?url").then((m) => m.default),
    import("tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url").then((m) => m.default),
  ]);
  // The package is CommonJS: some bundlers only expose its default export.
  const { createWorker } = "createWorker" in tesseract ? tesseract : (tesseract as { default: typeof tesseract }).default;
  const absolute = (path: string) => new URL(path, location.href).href;
  // Only the language data comes from the internet, once; it is cached afterwards.
  const worker = await createWorker(language, 1, {
    workerPath: absolute(workerPath),
    corePath: absolute(corePath),
    workerBlobURL: false,
  }).catch(() => {
    throw new Error("Please connect to the internet once: this language has to be downloaded before its first use.");
  });
  try {
    // Detects headings, columns and tables; the default expects one plain block of text.
    await worker.setParameters({ tessedit_pageseg_mode: "3" as PSM });
    const out = await PDFDocument.create();
    let words = 0;
    await eachPage(file.bytes!, progress, async (page) => {
      const canvas = await renderPage(page, 300 / 72);
      const { data } = await worker.recognize(canvas, {}, { pdf: true, text: true });
      words += data.text.split(/\s+/).filter(Boolean).length;
      const { width, height } = page.getViewport({ scale: 1 });
      const scanned = await PDFDocument.load(new Uint8Array(data.pdf!));
      const [copy] = await out.copyPages(scanned, [0]);
      copy.scale(width / copy.getWidth(), height / copy.getHeight());
      out.addPage(copy);
    });
    return { bytes: await out.save(), words };
  } finally {
    await worker.terminate();
  }
}
