import jsQR from "jsqr";
import { encode } from "uqr";

import type { LinearBarcodeFormat, QrEccLevel } from "./barcodeTypes";
import { encodeLinearBarcode } from "./linearEncoder";

export interface DecodedBarcodeResult {
  found: boolean;
  format: string;
  payloadType: string;
  value: string;
  engine: "jsqr" | "native" | "none";
  error?: string;
}

function classifyPayload(value: string): string {
  const trimmed = value.trim();
  const upper = trimmed.toUpperCase();
  if (/^HTTPS?:\/\//i.test(trimmed)) return "URL";
  if (upper.startsWith("WIFI:")) return "Wi-Fi";
  if (upper.startsWith("BEGIN:VCARD")) return "vCard";
  if (upper.startsWith("BEGIN:VCALENDAR")) return "Calendar";
  if (/^MAILTO:/i.test(trimmed)) return "Email";
  if (/^TEL:/i.test(trimmed)) return "Phone";
  if (/^(SMSTO|SMS):/i.test(trimmed)) return "SMS";
  if (/^GEO:/i.test(trimmed)) return "Geo";
  if (upper.startsWith("BCD\n002")) return "SEPA Payment";
  return "Text";
}

interface NativeDetectedBarcode {
  rawValue?: string;
  format?: string;
}

interface NativeBarcodeDetector {
  detect(source: ImageBitmapSource): Promise<NativeDetectedBarcode[]>;
}

type NativeBarcodeDetectorCtor = new (opts?: {
  formats?: string[];
}) => NativeBarcodeDetector;

export async function decodeBarcodeImage(file: File): Promise<DecodedBarcodeResult> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read uploaded image."));
    };
    reader.onerror = () => reject(new Error("Could not read uploaded image."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Unsupported or corrupted image file."));
    el.src = dataUrl;
  });

  const maxSide = 1400;
  const natW = img.naturalWidth || img.width || 512;
  const natH = img.naturalHeight || img.height || 512;
  const scale = Math.min(1, maxSide / Math.max(natW, natH));
  const width = Math.max(16, Math.round(natW * scale));
  const height = Math.max(16, Math.round(natH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return {
      found: false,
      format: "",
      payloadType: "",
      value: "",
      engine: "none",
      error: "Canvas context is unavailable in this environment.",
    };
  }
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  const qr = jsQR(imageData.data, width, height, {
    inversionAttempts: "attemptBoth",
  });
  if (qr && qr.data) {
    return {
      found: true,
      format: "QR_CODE",
      payloadType: classifyPayload(qr.data),
      value: qr.data,
      engine: "jsqr",
    };
  }

  // Fallback to native BarcodeDetector when supported (handles 1D barcodes offline)
  const detectorCtor = (
    window as unknown as { BarcodeDetector?: NativeBarcodeDetectorCtor }
  ).BarcodeDetector;
  if (typeof detectorCtor === "function") {
    try {
      const detector = new detectorCtor({
        formats: [
          "qr_code",
          "code_128",
          "ean_13",
          "ean_8",
          "upc_a",
          "code_39",
          "itf",
          "codabar",
        ],
      });
      const results = await detector.detect(canvas);
      const hit = results.find((item) => item.rawValue);
      if (hit && hit.rawValue) {
        return {
          found: true,
          format: (hit.format || "BARCODE").toUpperCase(),
          payloadType: classifyPayload(hit.rawValue),
          value: hit.rawValue,
          engine: "native",
        };
      }
    } catch {
      // Ignore unsupported detector formats cleanly
    }
  }

  return {
    found: false,
    format: "",
    payloadType: "",
    value: "",
    engine: "none",
    error: "No QR code or barcode detected in this image. Try a sharper crop with higher contrast.",
  };
}

export type ChecksumStandard =
  | "EAN13"
  | "EAN8"
  | "UPCA"
  | "GTIN14"
  | "ISBN13"
  | "ISBN10"
  | "ISSN"
  | "LUHN";

export interface ChecksumMeta {
  id: ChecksumStandard;
  label: string;
  bodyLength: number;
  sample: string;
  linearFormat?: LinearBarcodeFormat;
}

export const CHECKSUM_STANDARDS: ChecksumMeta[] = [
  { id: "EAN13", label: "EAN-13", bodyLength: 12, sample: "590123412345", linearFormat: "EAN13" },
  { id: "EAN8", label: "EAN-8", bodyLength: 7, sample: "9638507", linearFormat: "EAN8" },
  { id: "UPCA", label: "UPC-A", bodyLength: 11, sample: "03600029145", linearFormat: "UPCA" },
  { id: "GTIN14", label: "GTIN-14 / ITF-14", bodyLength: 13, sample: "1001234567890", linearFormat: "ITF14" },
  { id: "ISBN13", label: "ISBN-13", bodyLength: 12, sample: "978030640615", linearFormat: "EAN13" },
  { id: "ISBN10", label: "ISBN-10", bodyLength: 9, sample: "030640615" },
  { id: "ISSN", label: "ISSN", bodyLength: 7, sample: "0378595" },
  { id: "LUHN", label: "Luhn (Mod-10)", bodyLength: 0, sample: "7992739871" },
];

export interface ChecksumAnalysis {
  standard: ChecksumStandard;
  validInput: boolean;
  isComplete: boolean;
  isChecksumValid: boolean | null;
  checkDigit: string;
  fullCode: string;
  explanation: string;
  error?: string;
  linearFormat?: LinearBarcodeFormat;
}

function mod10GtinCheck(digits: string): number {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    const d = digits.charCodeAt(digits.length - 1 - i) - 48;
    sum += i % 2 === 0 ? d * 3 : d;
  }
  return (10 - (sum % 10)) % 10;
}

function mod10LuhnCheck(digits: string): number {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    let val = digits.charCodeAt(digits.length - 1 - i) - 48;
    if (i % 2 === 0) {
      val *= 2;
      if (val > 9) val -= 9;
    }
    sum += val;
  }
  return (10 - (sum % 10)) % 10;
}

export function analyzeChecksum(
  standard: ChecksumStandard,
  raw: string,
): ChecksumAnalysis {
  const meta = CHECKSUM_STANDARDS.find((m) => m.id === standard) ?? CHECKSUM_STANDARDS[0];
  const cleaned = raw.replace(/[\s-]+/g, "").toUpperCase();

  if (!cleaned) {
    return {
      standard,
      validInput: false,
      isComplete: false,
      isChecksumValid: null,
      checkDigit: "",
      fullCode: "",
      explanation: "",
      error: `Enter ${meta.bodyLength ? `${meta.bodyLength} or ${meta.bodyLength + 1}` : "numeric"} digits to verify ${meta.label}.`,
      linearFormat: meta.linearFormat,
    };
  }

  if (standard === "ISBN10") {
    if (!/^\d{9}[\dX]?$/.test(cleaned)) {
      return {
        standard,
        validInput: false,
        isComplete: false,
        isChecksumValid: null,
        checkDigit: "",
        fullCode: "",
        explanation: "",
        error: "ISBN-10 requires 9 digits (auto check digit) or 10 characters (last can be X).",
      };
    }
    const body = cleaned.slice(0, 9);
    let sum = 0;
    for (let i = 0; i < 9; i += 1) {
      sum += Number(body[i]) * (10 - i);
    }
    const rem = (11 - (sum % 11)) % 11;
    const check = rem === 10 ? "X" : String(rem);
    const isComplete = cleaned.length === 10;
    return {
      standard,
      validInput: true,
      isComplete,
      isChecksumValid: isComplete ? cleaned[9] === check : null,
      checkDigit: check,
      fullCode: `${body}${check}`,
      explanation: `Weighted sum (weights 10 down to 2) = ${sum}. Check digit = (11 - (${sum} mod 11)) mod 11 = ${check}.`,
    };
  }

  if (standard === "ISSN") {
    if (!/^\d{7}[\dX]?$/.test(cleaned)) {
      return {
        standard,
        validInput: false,
        isComplete: false,
        isChecksumValid: null,
        checkDigit: "",
        fullCode: "",
        explanation: "",
        error: "ISSN requires 7 digits (auto check digit) or 8 characters (last can be X).",
      };
    }
    const body = cleaned.slice(0, 7);
    let sum = 0;
    for (let i = 0; i < 7; i += 1) {
      sum += Number(body[i]) * (8 - i);
    }
    const rem = (11 - (sum % 11)) % 11;
    const check = rem === 10 ? "X" : String(rem);
    const isComplete = cleaned.length === 8;
    return {
      standard,
      validInput: true,
      isComplete,
      isChecksumValid: isComplete ? cleaned[7] === check : null,
      checkDigit: check,
      fullCode: `${body.slice(0, 4)}-${body.slice(4)}${check}`,
      explanation: `Weighted sum (weights 8 down to 2) = ${sum}. Check digit = (11 - (${sum} mod 11)) mod 11 = ${check}.`,
    };
  }

  if (!/^\d+$/.test(cleaned)) {
    return {
      standard,
      validInput: false,
      isComplete: false,
      isChecksumValid: null,
      checkDigit: "",
      fullCode: "",
      explanation: "",
      error: `${meta.label} accepts digits (0-9) only.`,
      linearFormat: meta.linearFormat,
    };
  }

  if (standard === "LUHN") {
    const check = String(mod10LuhnCheck(cleaned));
    const checkIfComplete =
      cleaned.length >= 2
        ? String(mod10LuhnCheck(cleaned.slice(0, -1))) === cleaned[cleaned.length - 1]
        : false;
    return {
      standard,
      validInput: true,
      isComplete: cleaned.length >= 2,
      isChecksumValid: cleaned.length >= 2 ? checkIfComplete : null,
      checkDigit: check,
      fullCode: `${cleaned}${check}`,
      explanation: `Appending Mod-10 Luhn check digit ${check} produces a valid Luhn number. Current input Luhn check: ${checkIfComplete ? "PASS" : "NOT VALID AS COMPLETE NUMBER"}.`,
    };
  }

  if (cleaned.length !== meta.bodyLength && cleaned.length !== meta.bodyLength + 1) {
    return {
      standard,
      validInput: false,
      isComplete: false,
      isChecksumValid: null,
      checkDigit: "",
      fullCode: "",
      explanation: "",
      error: `${meta.label} requires ${meta.bodyLength} digits (auto check digit) or ${meta.bodyLength + 1} digits.`,
      linearFormat: meta.linearFormat,
    };
  }

  const body = cleaned.slice(0, meta.bodyLength);
  const check = String(mod10GtinCheck(body));
  const isComplete = cleaned.length === meta.bodyLength + 1;
  const fullCode = `${body}${check}`;
  return {
    standard,
    validInput: true,
    isComplete,
    isChecksumValid: isComplete ? cleaned[meta.bodyLength] === check : null,
    checkDigit: check,
    fullCode,
    explanation: `GS1 alternating 3x / 1x weighted sum from the right gives check digit ${check}. Complete valid code: ${fullCode}.`,
    linearFormat: meta.linearFormat,
  };
}

export interface QrEccSpec {
  level: QrEccLevel;
  version: number;
  size: number;
  totalModules: number;
  darkModules: number;
  densityPct: number;
}

export interface CodeInspectionResult {
  bytes: number;
  chars: number;
  isAscii: boolean;
  encodingMode: "ASCII (Standard)" | "UTF-8 (Multi-byte)";
  qrSpecs: QrEccSpec[];
  code128Valid: boolean;
  code128Modules: number;
  binaryPreview: boolean[];
}

export function inspectCodePayload(payload: string): CodeInspectionResult {
  const bytes = new TextEncoder().encode(payload).length;
  const chars = Array.from(payload).length;
  const isAscii = /^[\x20-\x7E\r\n\t]*$/.test(payload);
  const encodingMode = isAscii ? "ASCII (Standard)" : "UTF-8 (Multi-byte)";

  const levels: QrEccLevel[] = ["L", "M", "Q", "H"];
  const qrSpecs: QrEccSpec[] = [];
  if (payload.trim()) {
    for (const level of levels) {
      try {
        const res = encode(payload.trim(), { ecc: level, border: 0 });
        const size = res.data.length;
        const version = Math.max(1, Math.round((size - 17) / 4));
        const totalModules = size * size;
        let darkModules = 0;
        for (let r = 0; r < size; r += 1) {
          for (let c = 0; c < size; c += 1) {
            if (res.data[r][c]) darkModules += 1;
          }
        }
        qrSpecs.push({
          level,
          version,
          size,
          totalModules,
          darkModules,
          densityPct: Math.round((darkModules / Math.max(1, totalModules)) * 100),
        });
      } catch {
        // Payload exceeds QR max capacity at this ECC level
      }
    }
  }

  const c128 = encodeLinearBarcode("CODE128", payload.trim());
  const binaryPreview = c128.valid
    ? c128.modules.slice(0, 120).map((m) => m.dark)
    : [];

  return {
    bytes,
    chars,
    isAscii,
    encodingMode,
    qrSpecs,
    code128Valid: c128.valid,
    code128Modules: c128.modules.length,
    binaryPreview,
  };
}
