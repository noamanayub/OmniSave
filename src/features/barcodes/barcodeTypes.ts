export type QrStudioTab = "standard" | "templates" | "batch";
export type LinearStudioTab = "single" | "batch";
export type DynamicBarcodeTab = "manage" | "utm" | "deploy";
export type CodeToolsTab = "scan" | "checksum" | "inspect";

export type QrTemplateKind = "event" | "whatsapp" | "gs1" | "sepa";

export interface QrTemplateFields {
  eventTitle: string;
  eventLocation: string;
  eventStart: string;
  eventEnd: string;
  eventNotes: string;
  waPhone: string;
  waMessage: string;
  gs1Domain: string;
  gs1Gtin: string;
  gs1Lot: string;
  gs1Serial: string;
  sepaName: string;
  sepaIban: string;
  sepaBic: string;
  sepaAmount: string;
  sepaReference: string;
}

export const DEFAULT_QR_TEMPLATE_FIELDS: QrTemplateFields = {
  eventTitle: "Arise Ability Live Workshop",
  eventLocation: "Online on YouTube",
  eventStart: "2026-12-28T18:00",
  eventEnd: "2026-12-28T19:30",
  eventNotes: "Hosted by Noaman Ayub",
  waPhone: "15550199",
  waMessage: "Hi Noaman, I scanned your Arise Ability QR code.",
  gs1Domain: "https://id.gs1.org",
  gs1Gtin: "09506000134352",
  gs1Lot: "BATCH26",
  gs1Serial: "OS001",
  sepaName: "Arise Ability Studio",
  sepaIban: "DE89370400440532013000",
  sepaBic: "COBADEFFXXX",
  sepaAmount: "15.00",
  sepaReference: "ARISE-SUPPORT",
};

export type QrPayloadKind =
  | "url"
  | "text"
  | "wifi"
  | "vcard"
  | "email"
  | "phone"
  | "sms"
  | "geo";

export interface QrPayloadFields {
  url: string;
  text: string;
  wifiSsid: string;
  wifiPassword: string;
  wifiEncryption: "WPA" | "WEP" | "nopass";
  wifiHidden: boolean;
  vcardFirst: string;
  vcardLast: string;
  vcardOrg: string;
  vcardTitle: string;
  vcardPhone: string;
  vcardEmail: string;
  vcardWebsite: string;
  emailTo: string;
  emailSubject: string;
  emailBody: string;
  phone: string;
  smsTo: string;
  smsBody: string;
  geoLat: string;
  geoLng: string;
}

export const DEFAULT_QR_FIELDS: QrPayloadFields = {
  url: "https://www.youtube.com/@AriseAbility",
  text: "Arise Ability by Noaman Ayub",
  wifiSsid: "OmniSave_Studio",
  wifiPassword: "",
  wifiEncryption: "WPA",
  wifiHidden: false,
  vcardFirst: "Alex",
  vcardLast: "Morgan",
  vcardOrg: "OmniSave",
  vcardTitle: "Product Designer",
  vcardPhone: "+15550199",
  vcardEmail: "hello@omnisave.app",
  vcardWebsite: "https://github.com/noamanayub/OmniSave",
  emailTo: "hello@omnisave.app",
  emailSubject: "Hello from OmniSave",
  emailBody: "Sent using a custom QR code.",
  phone: "+15550199",
  smsTo: "+15550199",
  smsBody: "Hi, I scanned your QR code.",
  geoLat: "37.7749",
  geoLng: "-122.4194",
};

export type LinearBarcodeFormat =
  | "CODE128"
  | "EAN13"
  | "EAN8"
  | "UPCA"
  | "CODE39"
  | "ITF14"
  | "CODABAR"
  | "MSI"
  | "PHARMACODE";

export interface LinearFormatMeta {
  id: LinearBarcodeFormat;
  label: string;
  sample: string;
  hint: string;
}

export const LINEAR_FORMAT_META: LinearFormatMeta[] = [
  {
    id: "CODE128",
    label: "CODE 128",
    sample: "OMNISAVE-2026",
    hint: "Supports letters, numbers, and printable ASCII symbols.",
  },
  {
    id: "EAN13",
    label: "EAN-13",
    sample: "590123412345",
    hint: "12 digits (auto check digit) or 13 digits with valid checksum.",
  },
  {
    id: "EAN8",
    label: "EAN-8",
    sample: "9638507",
    hint: "7 digits (auto check digit) or 8 digits with valid checksum.",
  },
  {
    id: "UPCA",
    label: "UPC-A",
    sample: "03600029145",
    hint: "11 digits (auto check digit) or 12 digits with valid checksum.",
  },
  {
    id: "CODE39",
    label: "CODE 39",
    sample: "OMNI-39",
    hint: "A-Z, 0-9, space, and - . $ / + % characters.",
  },
  {
    id: "ITF14",
    label: "ITF-14",
    sample: "1001234567890",
    hint: "Even digit pairs (or 13/14 digits for shipping cartons).",
  },
  {
    id: "CODABAR",
    label: "Codabar",
    sample: "123456789",
    hint: "Digits 0-9 and - $ : / . + wrapped in A-D start/stop.",
  },
  {
    id: "MSI",
    label: "MSI Plessey",
    sample: "1234567",
    hint: "Numeric digits 0-9 with automatic Mod-10 Luhn check digit.",
  },
  {
    id: "PHARMACODE",
    label: "Pharmacode",
    sample: "1234",
    hint: "Integer value between 3 and 131070 for pharmaceutical packaging.",
  },
];

export type QrModuleShape =
  | "square"
  | "rounded"
  | "dots"
  | "bubbles"
  | "classy"
  | "diamond"
  | "star"
  | "bars_vertical";

export type QrEyeFrameShape =
  | "square"
  | "rounded"
  | "circle"
  | "leaf"
  | "extra_rounded";

export type QrEyeDotShape =
  | "square"
  | "rounded"
  | "circle"
  | "diamond"
  | "leaf";

export type LinearBarShape = "sharp" | "rounded" | "pill" | "bubbles" | "wave";

export type FillMode = "solid" | "gradient2" | "gradient3";
export type GradientKind = "linear" | "radial";

export interface ColorFill {
  mode: FillMode;
  color1: string;
  color2: string;
  color3: string;
  gradientKind: GradientKind;
  angle: number;
}

export type ColorZoneKey = "body" | "eyeOuter" | "eyeInner" | "background";

export type LogoShape = "none" | "circle" | "rounded" | "square";

export type LogoPresetId =
  | "none"
  | "omnisave"
  | "youtube"
  | "instagram"
  | "wifi"
  | "link"
  | "mail"
  | "phone"
  | "pin";

export type FrameStyle =
  | "none"
  | "card"
  | "pill_bottom"
  | "pill_top"
  | "ticket"
  | "border_glow";

export type QrEccLevel = "L" | "M" | "Q" | "H";
export type BarcodeExportFormat = "png" | "svg" | "jpg" | "webp";
export type BarcodeExportSize = 512 | 1024 | 2048 | 4096;

export interface CornerColors {
  topLeft: string;
  topRight: string;
  bottomLeft: string;
}

export interface BarcodeDesignConfig {
  bodyFill: ColorFill;
  eyeOuterFill: ColorFill;
  eyeInnerFill: ColorFill;
  splitThreeCorners: boolean;
  cornerColors: CornerColors;
  bgFill: ColorFill;
  bgTransparent: boolean;
  moduleShape: QrModuleShape;
  eyeFrameShape: QrEyeFrameShape;
  eyeDotShape: QrEyeDotShape;
  linearBarShape: LinearBarShape;
  linearHeight: number;
  linearShowText: boolean;
  linearTextPos: "bottom" | "top";
  linearGuardAccent: boolean;
  ecc: QrEccLevel;
  quietZone: number;
  logoDataUrl: string | null;
  logoPreset: LogoPresetId;
  logoSizePct: number;
  logoPadding: number;
  logoShape: LogoShape;
  logoBg: string;
  logoExcavate: boolean;
  frameStyle: FrameStyle;
  frameText: string;
  frameBg: string;
  frameTextColor: string;
}

export const DEFAULT_BARCODE_DESIGN: BarcodeDesignConfig = {
  bodyFill: {
    mode: "solid",
    color1: "#0F172A",
    color2: "#2563EB",
    color3: "#E11D2E",
    gradientKind: "linear",
    angle: 135,
  },
  eyeOuterFill: {
    mode: "solid",
    color1: "#0F172A",
    color2: "#E11D2E",
    color3: "#F59E0B",
    gradientKind: "linear",
    angle: 135,
  },
  eyeInnerFill: {
    mode: "solid",
    color1: "#E11D2E",
    color2: "#2563EB",
    color3: "#7C3AED",
    gradientKind: "linear",
    angle: 135,
  },
  splitThreeCorners: false,
  cornerColors: {
    topLeft: "#E11D2E",
    topRight: "#2563EB",
    bottomLeft: "#059669",
  },
  bgFill: {
    mode: "solid",
    color1: "#FFFFFF",
    color2: "#F1F5F9",
    color3: "#E2E8F0",
    gradientKind: "linear",
    angle: 135,
  },
  bgTransparent: false,
  moduleShape: "rounded",
  eyeFrameShape: "rounded",
  eyeDotShape: "circle",
  linearBarShape: "rounded",
  linearHeight: 96,
  linearShowText: true,
  linearTextPos: "bottom",
  linearGuardAccent: true,
  ecc: "M",
  quietZone: 4,
  logoDataUrl: null,
  logoPreset: "none",
  logoSizePct: 22,
  logoPadding: 6,
  logoShape: "rounded",
  logoBg: "#FFFFFF",
  logoExcavate: true,
  frameStyle: "none",
  frameText: "SCAN ME",
  frameBg: "#0F172A",
  frameTextColor: "#FFFFFF",
};

export interface DesignPreset {
  id: string;
  name: string;
  swatch: string;
  patch: Partial<BarcodeDesignConfig>;
}

export const DESIGN_PRESETS: DesignPreset[] = [
  {
    id: "classic_noir",
    name: "Classic Noir",
    swatch: "linear-gradient(135deg,#0F0F0F,#334155)",
    patch: {
      bodyFill: {
        mode: "solid",
        color1: "#0F0F0F",
        color2: "#334155",
        color3: "#64748B",
        gradientKind: "linear",
        angle: 135,
      },
      eyeOuterFill: {
        mode: "solid",
        color1: "#0F0F0F",
        color2: "#334155",
        color3: "#64748B",
        gradientKind: "linear",
        angle: 135,
      },
      eyeInnerFill: {
        mode: "solid",
        color1: "#0F0F0F",
        color2: "#334155",
        color3: "#64748B",
        gradientKind: "linear",
        angle: 135,
      },
      splitThreeCorners: false,
      bgFill: {
        mode: "solid",
        color1: "#FFFFFF",
        color2: "#F8FAFC",
        color3: "#E2E8F0",
        gradientKind: "linear",
        angle: 135,
      },
      bgTransparent: false,
      moduleShape: "square",
      eyeFrameShape: "square",
      eyeDotShape: "square",
      linearBarShape: "sharp",
      frameStyle: "none",
    },
  },
  {
    id: "omnisave_crimson",
    name: "OmniSave Crimson",
    swatch: "linear-gradient(135deg,#0F172A,#E11D2E,#FF5238)",
    patch: {
      bodyFill: {
        mode: "gradient3",
        color1: "#0F172A",
        color2: "#9F1239",
        color3: "#E11D2E",
        gradientKind: "linear",
        angle: 135,
      },
      eyeOuterFill: {
        mode: "solid",
        color1: "#0F172A",
        color2: "#E11D2E",
        color3: "#FF5238",
        gradientKind: "linear",
        angle: 135,
      },
      eyeInnerFill: {
        mode: "solid",
        color1: "#E11D2E",
        color2: "#FF5238",
        color3: "#FB7185",
        gradientKind: "linear",
        angle: 135,
      },
      splitThreeCorners: false,
      bgFill: {
        mode: "solid",
        color1: "#FFFFFF",
        color2: "#FFF1F2",
        color3: "#FFE4E6",
        gradientKind: "linear",
        angle: 135,
      },
      bgTransparent: false,
      moduleShape: "rounded",
      eyeFrameShape: "extra_rounded",
      eyeDotShape: "circle",
      linearBarShape: "rounded",
      frameStyle: "pill_bottom",
      frameBg: "#0F0F0F",
      frameTextColor: "#FFFFFF",
    },
  },
  {
    id: "oceanic_bubbles",
    name: "Oceanic Bubbles",
    swatch: "linear-gradient(135deg,#0369A1,#0891B2,#134E5E)",
    patch: {
      bodyFill: {
        mode: "gradient2",
        color1: "#0369A1",
        color2: "#0F766E",
        color3: "#134E5E",
        gradientKind: "linear",
        angle: 120,
      },
      eyeOuterFill: {
        mode: "solid",
        color1: "#0C4A6E",
        color2: "#0369A1",
        color3: "#0891B2",
        gradientKind: "linear",
        angle: 135,
      },
      eyeInnerFill: {
        mode: "solid",
        color1: "#0891B2",
        color2: "#06B6D4",
        color3: "#2DD4BF",
        gradientKind: "linear",
        angle: 135,
      },
      splitThreeCorners: false,
      bgFill: {
        mode: "solid",
        color1: "#F0F9FF",
        color2: "#ECFEFF",
        color3: "#FFFFFF",
        gradientKind: "linear",
        angle: 135,
      },
      bgTransparent: false,
      moduleShape: "bubbles",
      eyeFrameShape: "circle",
      eyeDotShape: "circle",
      linearBarShape: "bubbles",
      frameStyle: "card",
      frameBg: "#0C4A6E",
      frameTextColor: "#FFFFFF",
    },
  },
  {
    id: "sunset_neon",
    name: "Sunset Neon",
    swatch: "linear-gradient(135deg,#7C3AED,#DB2777,#EA580C)",
    patch: {
      bodyFill: {
        mode: "gradient3",
        color1: "#5B21B6",
        color2: "#BE185D",
        color3: "#C2410C",
        gradientKind: "linear",
        angle: 45,
      },
      eyeOuterFill: {
        mode: "gradient2",
        color1: "#5B21B6",
        color2: "#BE185D",
        color3: "#C2410C",
        gradientKind: "linear",
        angle: 45,
      },
      eyeInnerFill: {
        mode: "solid",
        color1: "#BE185D",
        color2: "#EA580C",
        color3: "#7C3AED",
        gradientKind: "linear",
        angle: 45,
      },
      splitThreeCorners: true,
      cornerColors: {
        topLeft: "#5B21B6",
        topRight: "#BE185D",
        bottomLeft: "#C2410C",
      },
      bgFill: {
        mode: "solid",
        color1: "#FFFFFF",
        color2: "#FDF2F8",
        color3: "#FFF7ED",
        gradientKind: "radial",
        angle: 0,
      },
      bgTransparent: false,
      moduleShape: "classy",
      eyeFrameShape: "leaf",
      eyeDotShape: "diamond",
      linearBarShape: "wave",
      frameStyle: "border_glow",
      frameBg: "#5B21B6",
      frameTextColor: "#FFFFFF",
    },
  },
  {
    id: "emerald_studio",
    name: "Emerald Studio",
    swatch: "linear-gradient(135deg,#064E3B,#047857,#0D9488)",
    patch: {
      bodyFill: {
        mode: "gradient3",
        color1: "#064E3B",
        color2: "#047857",
        color3: "#0F766E",
        gradientKind: "radial",
        angle: 0,
      },
      eyeOuterFill: {
        mode: "solid",
        color1: "#064E3B",
        color2: "#059669",
        color3: "#10B981",
        gradientKind: "linear",
        angle: 135,
      },
      eyeInnerFill: {
        mode: "solid",
        color1: "#047857",
        color2: "#059669",
        color3: "#10B981",
        gradientKind: "linear",
        angle: 135,
      },
      splitThreeCorners: false,
      bgFill: {
        mode: "solid",
        color1: "#FFFFFF",
        color2: "#ECFDF5",
        color3: "#D1FAE5",
        gradientKind: "linear",
        angle: 135,
      },
      bgTransparent: false,
      moduleShape: "dots",
      eyeFrameShape: "rounded",
      eyeDotShape: "leaf",
      linearBarShape: "pill",
      frameStyle: "ticket",
      frameBg: "#064E3B",
      frameTextColor: "#FFFFFF",
    },
  },
  {
    id: "midnight_gold",
    name: "Midnight Gold",
    swatch: "linear-gradient(135deg,#0F172A,#F59E0B,#FDE68A)",
    patch: {
      bodyFill: {
        mode: "gradient2",
        color1: "#FDE68A",
        color2: "#F59E0B",
        color3: "#D97706",
        gradientKind: "linear",
        angle: 135,
      },
      eyeOuterFill: {
        mode: "solid",
        color1: "#FBBF24",
        color2: "#F59E0B",
        color3: "#D97706",
        gradientKind: "linear",
        angle: 135,
      },
      eyeInnerFill: {
        mode: "solid",
        color1: "#FDE68A",
        color2: "#F59E0B",
        color3: "#D97706",
        gradientKind: "linear",
        angle: 135,
      },
      splitThreeCorners: false,
      bgFill: {
        mode: "gradient2",
        color1: "#0B1120",
        color2: "#1E293B",
        color3: "#0F172A",
        gradientKind: "linear",
        angle: 135,
      },
      bgTransparent: false,
      moduleShape: "diamond",
      eyeFrameShape: "extra_rounded",
      eyeDotShape: "diamond",
      linearBarShape: "rounded",
      frameStyle: "pill_top",
      frameBg: "#F59E0B",
      frameTextColor: "#0F172A",
    },
  },
];

function escapeWifiValue(value: string): string {
  return value.replace(/([\\;,:])/g, "\\$1");
}

export function formatQrPayload(kind: QrPayloadKind, f: QrPayloadFields): string {
  switch (kind) {
    case "url":
      return f.url.trim();
    case "text":
      return f.text;
    case "wifi": {
      const enc = f.wifiEncryption;
      const ssid = escapeWifiValue(f.wifiSsid.trim());
      const pass = enc === "nopass" ? "" : escapeWifiValue(f.wifiPassword);
      const hidden = f.wifiHidden ? "H:true;" : "";
      return `WIFI:T:${enc};S:${ssid};P:${pass};${hidden};`;
    }
    case "vcard": {
      const lines = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `N:${f.vcardLast.trim()};${f.vcardFirst.trim()};;;`,
        `FN:${`${f.vcardFirst.trim()} ${f.vcardLast.trim()}`.trim()}`,
      ];
      if (f.vcardOrg.trim()) lines.push(`ORG:${f.vcardOrg.trim()}`);
      if (f.vcardTitle.trim()) lines.push(`TITLE:${f.vcardTitle.trim()}`);
      if (f.vcardPhone.trim()) lines.push(`TEL:${f.vcardPhone.trim()}`);
      if (f.vcardEmail.trim()) lines.push(`EMAIL:${f.vcardEmail.trim()}`);
      if (f.vcardWebsite.trim()) lines.push(`URL:${f.vcardWebsite.trim()}`);
      lines.push("END:VCARD");
      return lines.join("\n");
    }
    case "email": {
      const params = new URLSearchParams();
      if (f.emailSubject.trim()) params.set("subject", f.emailSubject.trim());
      if (f.emailBody.trim()) params.set("body", f.emailBody.trim());
      const query = params.toString();
      return `mailto:${f.emailTo.trim()}${query ? `?${query}` : ""}`;
    }
    case "phone":
      return `tel:${f.phone.trim()}`;
    case "sms": {
      const body = f.smsBody.trim();
      return body ? `SMSTO:${f.smsTo.trim()}:${body}` : `SMSTO:${f.smsTo.trim()}`;
    }
    case "geo":
      return `geo:${f.geoLat.trim() || "0"},${f.geoLng.trim() || "0"}`;
  }
}

function toIcsTimestamp(localIso: string): string {
  const cleaned = localIso.replace(/[-:]/g, "").slice(0, 15);
  if (cleaned.length >= 13) {
    return `${cleaned.padEnd(15, "0")}Z`;
  }
  return "20261228T180000Z";
}

export function formatQrTemplatePayload(
  kind: QrTemplateKind,
  f: QrTemplateFields,
): string {
  switch (kind) {
    case "event": {
      const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "BEGIN:VEVENT",
        `SUMMARY:${f.eventTitle.trim() || "Event"}`,
        `DTSTART:${toIcsTimestamp(f.eventStart)}`,
        `DTEND:${toIcsTimestamp(f.eventEnd)}`,
      ];
      if (f.eventLocation.trim()) lines.push(`LOCATION:${f.eventLocation.trim()}`);
      if (f.eventNotes.trim()) lines.push(`DESCRIPTION:${f.eventNotes.trim()}`);
      lines.push("END:VEVENT", "END:VCALENDAR");
      return lines.join("\n");
    }
    case "whatsapp": {
      const digits = f.waPhone.replace(/[^\d]/g, "");
      const msg = f.waMessage.trim();
      const base = `https://wa.me/${digits || "15550199"}`;
      return msg ? `${base}?text=${encodeURIComponent(msg)}` : base;
    }
    case "gs1": {
      const domain = f.gs1Domain.trim().replace(/\/+$/, "") || "https://id.gs1.org";
      const gtin = f.gs1Gtin.replace(/\D/g, "") || "09506000134352";
      let path = `${domain}/01/${gtin}`;
      if (f.gs1Lot.trim()) path += `/10/${encodeURIComponent(f.gs1Lot.trim())}`;
      if (f.gs1Serial.trim()) path += `/21/${encodeURIComponent(f.gs1Serial.trim())}`;
      return path;
    }
    case "sepa": {
      const amount = Number(f.sepaAmount.replace(/,/g, "."));
      const amountLine = Number.isFinite(amount) && amount > 0 ? `EUR${amount.toFixed(2)}` : "";
      return [
        "BCD",
        "002",
        "1",
        "SCT",
        f.sepaBic.trim().toUpperCase(),
        f.sepaName.trim(),
        f.sepaIban.replace(/\s+/g, "").toUpperCase(),
        amountLine,
        "",
        f.sepaReference.trim(),
        "",
      ].join("\n");
    }
  }
}

export function normalizeHex(hex: string, fallback = "#000000"): string {
  const cleaned = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return `#${cleaned[0]}${cleaned[0]}${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return fallback;
}

function relativeLuminance(hex: string): number {
  const norm = normalizeHex(hex, "#000000").slice(1);
  const channels = [
    parseInt(norm.slice(0, 2), 16) / 255,
    parseInt(norm.slice(2, 4), 16) / 255,
    parseInt(norm.slice(4, 6), 16) / 255,
  ].map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function computeContrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

export interface ScannabilityReport {
  level: "excellent" | "good" | "warning";
  contrastRatio: number;
  label: string;
  warnings: string[];
}

function fillColors(fill: ColorFill): string[] {
  if (fill.mode === "solid") return [fill.color1];
  if (fill.mode === "gradient2") return [fill.color1, fill.color2];
  return [fill.color1, fill.color2, fill.color3];
}

export function evaluateScannability(
  design: BarcodeDesignConfig,
  isQr: boolean,
): ScannabilityReport {
  const fgColors = fillColors(design.bodyFill);
  const bgColors = design.bgTransparent ? ["#FFFFFF"] : fillColors(design.bgFill);

  let minContrast = 21;
  for (const fg of fgColors) {
    for (const bg of bgColors) {
      const ratio = computeContrastRatio(fg, bg);
      if (ratio < minContrast) minContrast = ratio;
    }
  }

  const warnings: string[] = [];
  if (minContrast < 3.0) {
    warnings.push("Low contrast between code and background may fail camera scans.");
  } else if (minContrast < 4.5) {
    warnings.push("Moderate contrast. Test scanning on a real phone camera before printing.");
  }

  const hasLogo = Boolean(design.logoDataUrl) || design.logoPreset !== "none";
  if (isQr && hasLogo && (design.ecc === "L" || design.ecc === "M")) {
    warnings.push("Logo active with low error correction. Level Q or H is recommended.");
  }
  if (isQr && hasLogo && design.logoSizePct > 26 && design.ecc !== "H") {
    warnings.push("Large logo size needs Error Correction H for reliable scanning.");
  }
  if (design.quietZone < 2) {
    warnings.push("Very tight quiet zone margin. Value 3 or 4 scans more reliably.");
  }

  const level: ScannabilityReport["level"] =
    minContrast < 3.0 || (isQr && hasLogo && design.ecc === "L")
      ? "warning"
      : warnings.length > 0
        ? "good"
        : "excellent";

  const label =
    level === "excellent"
      ? "Scan Ready"
      : level === "good"
        ? "Good (Check)"
        : "Low Contrast";

  return {
    level,
    contrastRatio: Number(minContrast.toFixed(1)),
    label,
    warnings,
  };
}
