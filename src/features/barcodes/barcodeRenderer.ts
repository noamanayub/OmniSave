import { encode } from "uqr";

import type {
  BarcodeDesignConfig,
  BarcodeExportFormat,
  ColorFill,
  LinearBarcodeFormat,
  LogoPresetId,
  QrEyeDotShape,
  QrEyeFrameShape,
  QrModuleShape,
} from "./barcodeTypes";
import { encodeLinearBarcode } from "./linearEncoder";

export interface BarcodeRenderResult {
  svgString: string;
  width: number;
  height: number;
  valid: boolean;
  error?: string;
  matrixSize: number;
  displayValue: string;
}

export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildFillDef(
  id: string,
  fill: ColorFill,
  x: number,
  y: number,
  w: number,
  h: number,
): { defXml: string; paint: string } {
  if (fill.mode === "solid") {
    return { defXml: "", paint: escapeXml(fill.color1) };
  }

  const stops =
    fill.mode === "gradient2"
      ? `<stop offset="0%" stop-color="${escapeXml(fill.color1)}"/><stop offset="100%" stop-color="${escapeXml(fill.color2)}"/>`
      : `<stop offset="0%" stop-color="${escapeXml(fill.color1)}"/><stop offset="50%" stop-color="${escapeXml(fill.color2)}"/><stop offset="100%" stop-color="${escapeXml(fill.color3)}"/>`;

  if (fill.gradientKind === "radial") {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.max(w, h) * 0.56;
    return {
      defXml: `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}">${stops}</radialGradient>`,
      paint: `url(#${id})`,
    };
  }

  const rad = ((fill.angle - 90) * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const span = (Math.abs(w * dx) + Math.abs(h * dy)) / 2 || 1;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const x1 = cx - dx * span;
  const y1 = cy - dy * span;
  const x2 = cx + dx * span;
  const y2 = cy + dy * span;

  return {
    defXml: `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}">${stops}</linearGradient>`,
    paint: `url(#${id})`,
  };
}

function toBase64Ascii(str: string): string {
  if (typeof btoa === "function") {
    return btoa(str);
  }
  return Buffer.from(str, "utf8").toString("base64");
}

const PRESET_LOGO_SVGS: Record<Exclude<LogoPresetId, "none">, string> = {
  omnisave:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0F172A"/><path d="M32 14v24m0 0-10-10m10 10 10-10" stroke="#E11D2E" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><rect x="16" y="45" width="32" height="5" rx="2.5" fill="#FFFFFF"/></svg>',
  youtube:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#FF0000"/><polygon points="25,20 46,32 25,44" fill="#FFFFFF"/></svg>',
  instagram:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="ig" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#FEDA75"/><stop offset="35%" stop-color="#FA7E1E"/><stop offset="65%" stop-color="#D62976"/><stop offset="100%" stop-color="#4F5BD5"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#ig)"/><rect x="16" y="16" width="32" height="32" rx="9" fill="none" stroke="#FFFFFF" stroke-width="4"/><circle cx="32" cy="32" r="7.5" fill="none" stroke="#FFFFFF" stroke-width="4"/><circle cx="42" cy="22" r="2.5" fill="#FFFFFF"/></svg>',
  wifi:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0284C7"/><path d="M14 26c10-9 26-9 36 0M20 34c7-6 17-6 24 0M26 42c3.5-3 8.5-3 12 0" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/><circle cx="32" cy="49" r="3.5" fill="#FFFFFF"/></svg>',
  link:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#134E5E"/><path d="M27 37a8 8 0 0 0 11.3 0l6-6a8 8 0 1 0-11.3-11.3l-3 3M37 27a8 8 0 0 0-11.3 0l-6 6A8 8 0 1 0 31 44.3l3-3" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/></svg>',
  mail:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#2563EB"/><rect x="13" y="20" width="38" height="24" rx="5" fill="none" stroke="#FFFFFF" stroke-width="4"/><path d="M15 22l17 13 17-13" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linejoin="round"/></svg>',
  phone:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#059669"/><path d="M22 15h6l3 9-4 3a20 20 0 0 0 10 10l3-4 9 3v6a4 4 0 0 1-4 4C28 46 18 36 18 19a4 4 0 0 1 4-4z" fill="#FFFFFF"/></svg>',
  pin:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#7C3AED"/><path d="M32 13c-8.3 0-15 6.4-15 14.3 0 10.6 15 23.7 15 23.7s15-13.1 15-23.7C47 19.4 40.3 13 32 13z" fill="#FFFFFF"/><circle cx="32" cy="27" r="5.5" fill="#7C3AED"/></svg>',
};

export function getPresetLogoDataUri(preset: LogoPresetId): string | null {
  if (preset === "none") return null;
  const svg = PRESET_LOGO_SVGS[preset];
  return `data:image/svg+xml;base64,${toBase64Ascii(svg)}`;
}

function roundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
): string {
  return [
    `M${(x + tl).toFixed(3)},${y.toFixed(3)}`,
    `H${(x + w - tr).toFixed(3)}`,
    tr > 0 ? `Q${(x + w).toFixed(3)},${y.toFixed(3)} ${(x + w).toFixed(3)},${(y + tr).toFixed(3)}` : "",
    `V${(y + h - br).toFixed(3)}`,
    br > 0 ? `Q${(x + w).toFixed(3)},${(y + h).toFixed(3)} ${(x + w - br).toFixed(3)},${(y + h).toFixed(3)}` : "",
    `H${(x + bl).toFixed(3)}`,
    bl > 0 ? `Q${x.toFixed(3)},${(y + h).toFixed(3)} ${x.toFixed(3)},${(y + h - bl).toFixed(3)}` : "",
    `V${(y + tl).toFixed(3)}`,
    tl > 0 ? `Q${x.toFixed(3)},${y.toFixed(3)} ${(x + tl).toFixed(3)},${y.toFixed(3)}` : "",
    "Z",
  ]
    .filter(Boolean)
    .join("");
}

function isFinderCell(r: number, c: number, size: number): boolean {
  const tl = r < 7 && c < 7;
  const tr = r < 7 && c >= size - 7;
  const bl = r >= size - 7 && c < 7;
  return tl || tr || bl;
}

function renderEyeOuter(
  x: number,
  y: number,
  cell: number,
  shape: QrEyeFrameShape,
  fill: string,
): string {
  const outer = 7 * cell;
  const inner = 5 * cell;
  const inset = cell;

  if (shape === "circle") {
    const cx = x + outer / 2;
    const cy = y + outer / 2;
    const rO = outer / 2;
    const rI = inner / 2;
    const d = `M${cx - rO},${cy}a${rO},${rO} 0 1,0 ${rO * 2},0a${rO},${rO} 0 1,0 -${rO * 2},0ZM${cx - rI},${cy}a${rI},${rI} 0 1,0 ${rI * 2},0a${rI},${rI} 0 1,0 -${rI * 2},0Z`;
    return `<path d="${d}" fill="${fill}" fill-rule="evenodd"/>`;
  }

  let oR: [number, number, number, number] = [0, 0, 0, 0];
  let iR: [number, number, number, number] = [0, 0, 0, 0];

  if (shape === "rounded") {
    oR = [cell * 1.4, cell * 1.4, cell * 1.4, cell * 1.4];
    iR = [cell * 0.75, cell * 0.75, cell * 0.75, cell * 0.75];
  } else if (shape === "extra_rounded") {
    oR = [cell * 2.4, cell * 2.4, cell * 2.4, cell * 2.4];
    iR = [cell * 1.5, cell * 1.5, cell * 1.5, cell * 1.5];
  } else if (shape === "leaf") {
    oR = [cell * 2.4, cell * 0.35, cell * 2.4, cell * 0.35];
    iR = [cell * 1.5, cell * 0.2, cell * 1.5, cell * 0.2];
  }

  const d =
    roundedRectPath(x, y, outer, outer, oR[0], oR[1], oR[2], oR[3]) +
    roundedRectPath(x + inset, y + inset, inner, inner, iR[0], iR[1], iR[2], iR[3]);
  return `<path d="${d}" fill="${fill}" fill-rule="evenodd"/>`;
}

function renderEyeInner(
  x: number,
  y: number,
  cell: number,
  shape: QrEyeDotShape,
  fill: string,
): string {
  const px = x + 2 * cell;
  const py = y + 2 * cell;
  const s = 3 * cell;
  const cx = px + s / 2;
  const cy = py + s / 2;

  if (shape === "circle") {
    return `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(s / 2).toFixed(2)}" fill="${fill}"/>`;
  }
  if (shape === "diamond") {
    return `<path d="M${cx},${py}L${px + s},${cy}L${cx},${py + s}L${px},${cy}Z" fill="${fill}"/>`;
  }
  if (shape === "rounded") {
    const d = roundedRectPath(px, py, s, s, cell * 0.7, cell * 0.7, cell * 0.7, cell * 0.7);
    return `<path d="${d}" fill="${fill}"/>`;
  }
  if (shape === "leaf") {
    const d = roundedRectPath(px, py, s, s, cell * 1.35, cell * 0.15, cell * 1.35, cell * 0.15);
    return `<path d="${d}" fill="${fill}"/>`;
  }
  return `<rect x="${px.toFixed(2)}" y="${py.toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" fill="${fill}"/>`;
}

function renderDataModule(
  x: number,
  y: number,
  cell: number,
  shape: QrModuleShape,
  neighbors: { t: boolean; r: boolean; b: boolean; l: boolean },
): string {
  const cx = x + cell / 2;
  const cy = y + cell / 2;

  switch (shape) {
    case "square":
      return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(cell + 0.04).toFixed(2)}" height="${(cell + 0.04).toFixed(2)}"/>`;
    case "rounded": {
      const pad = cell * 0.04;
      const w = cell - pad * 2;
      const r = cell * 0.28;
      return `<rect x="${(x + pad).toFixed(2)}" y="${(y + pad).toFixed(2)}" width="${w.toFixed(2)}" height="${w.toFixed(2)}" rx="${r.toFixed(2)}"/>`;
    }
    case "dots":
      return `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(cell * 0.43).toFixed(2)}"/>`;
    case "bubbles": {
      const r = cell * 0.48;
      const tl = !neighbors.t && !neighbors.l ? r : 0;
      const tr = !neighbors.t && !neighbors.r ? r : 0;
      const br = !neighbors.b && !neighbors.r ? r : 0;
      const bl = !neighbors.b && !neighbors.l ? r : 0;
      return `<path d="${roundedRectPath(x, y, cell + 0.04, cell + 0.04, tl, tr, br, bl)}"/>`;
    }
    case "classy": {
      const r = cell * 0.46;
      return `<path d="${roundedRectPath(x, y, cell + 0.02, cell + 0.02, 0, r, 0, r)}"/>`;
    }
    case "diamond": {
      const r = cell * 0.48;
      return `<path d="M${cx.toFixed(2)},${(cy - r).toFixed(2)}L${(cx + r).toFixed(2)},${cy.toFixed(2)}L${cx.toFixed(2)},${(cy + r).toFixed(2)}L${(cx - r).toFixed(2)},${cy.toFixed(2)}Z"/>`;
    }
    case "star": {
      const outer = cell * 0.5;
      const inner = cell * 0.21;
      return `<path d="M${cx.toFixed(2)},${(cy - outer).toFixed(2)}L${(cx + inner).toFixed(2)},${(cy - inner).toFixed(2)}L${(cx + outer).toFixed(2)},${cy.toFixed(2)}L${(cx + inner).toFixed(2)},${(cy + inner).toFixed(2)}L${cx.toFixed(2)},${(cy + outer).toFixed(2)}L${(cx - inner).toFixed(2)},${(cy + inner).toFixed(2)}L${(cx - outer).toFixed(2)},${cy.toFixed(2)}L${(cx - inner).toFixed(2)},${(cy - inner).toFixed(2)}Z"/>`;
    }
    case "bars_vertical":
      return "";
  }
}

function renderLogoOverlay(
  centerX: number,
  centerY: number,
  boxSize: number,
  logoHref: string,
  design: BarcodeDesignConfig,
  clipId: string,
): { defXml: string; bodyXml: string } {
  const pad = Math.max(0, design.logoPadding);
  const innerSize = Math.max(12, boxSize - pad * 2);
  const bx = centerX - boxSize / 2;
  const by = centerY - boxSize / 2;
  const ix = centerX - innerSize / 2;
  const iy = centerY - innerSize / 2;

  let backdropXml = "";
  let clipShape = `<rect x="${ix.toFixed(2)}" y="${iy.toFixed(2)}" width="${innerSize.toFixed(2)}" height="${innerSize.toFixed(2)}"/>`;

  if (design.logoShape === "circle") {
    backdropXml = `<circle cx="${centerX.toFixed(2)}" cy="${centerY.toFixed(2)}" r="${(boxSize / 2).toFixed(2)}" fill="${escapeXml(design.logoBg)}"/>`;
    clipShape = `<circle cx="${centerX.toFixed(2)}" cy="${centerY.toFixed(2)}" r="${(innerSize / 2).toFixed(2)}"/>`;
  } else if (design.logoShape === "rounded") {
    const outerRx = boxSize * 0.22;
    const innerRx = innerSize * 0.2;
    backdropXml = `<rect x="${bx.toFixed(2)}" y="${by.toFixed(2)}" width="${boxSize.toFixed(2)}" height="${boxSize.toFixed(2)}" rx="${outerRx.toFixed(2)}" fill="${escapeXml(design.logoBg)}"/>`;
    clipShape = `<rect x="${ix.toFixed(2)}" y="${iy.toFixed(2)}" width="${innerSize.toFixed(2)}" height="${innerSize.toFixed(2)}" rx="${innerRx.toFixed(2)}"/>`;
  } else if (design.logoShape === "square") {
    backdropXml = `<rect x="${bx.toFixed(2)}" y="${by.toFixed(2)}" width="${boxSize.toFixed(2)}" height="${boxSize.toFixed(2)}" fill="${escapeXml(design.logoBg)}"/>`;
  }

  const defXml = `<clipPath id="${clipId}">${clipShape}</clipPath>`;
  const safeHref = escapeXml(logoHref);
  const bodyXml = `${backdropXml}<image href="${safeHref}" x="${ix.toFixed(2)}" y="${iy.toFixed(2)}" width="${innerSize.toFixed(2)}" height="${innerSize.toFixed(2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`;
  return { defXml, bodyXml };
}

function wrapWithFrame(
  innerW: number,
  innerH: number,
  innerDefs: string,
  innerContent: string,
  design: BarcodeDesignConfig,
  idPrefix: string,
): { svgString: string; width: number; height: number } {
  const frameText = escapeXml((design.frameText || "SCAN ME").trim());
  const frameBg = escapeXml(design.frameBg);
  const frameFg = escapeXml(design.frameTextColor);

  const bgDef = design.bgTransparent
    ? { defXml: "", paint: "none" }
    : buildFillDef(`${idPrefix}-bg`, design.bgFill, 0, 0, innerW, innerH);

  const codeCard = (ox: number, oy: number, radius = 0) => {
    const clip =
      radius > 0
        ? `<clipPath id="${idPrefix}-cardclip"><rect x="0" y="0" width="${innerW}" height="${innerH}" rx="${radius}"/></clipPath>`
        : "";
    const bgRect = design.bgTransparent
      ? ""
      : `<rect x="0" y="0" width="${innerW}" height="${innerH}" rx="${radius}" fill="${bgDef.paint}"/>`;
    const inner =
      radius > 0
        ? `<g clip-path="url(#${idPrefix}-cardclip)">${bgRect}${innerContent}</g>`
        : `${bgRect}${innerContent}`;
    const xml =
      ox !== 0 || oy !== 0
        ? `<g transform="translate(${ox},${oy})">${inner}</g>`
        : inner;
    return { clip, xml };
  };

  if (design.frameStyle === "none") {
    const card = codeCard(0, 0, 0);
    return {
      width: innerW,
      height: innerH,
      svgString: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${innerW} ${innerH}" width="${innerW}" height="${innerH}"><defs>${bgDef.defXml}${innerDefs}${card.clip}</defs>${card.xml}</svg>`,
    };
  }

  const pad = Math.round(Math.max(18, Math.min(28, innerW * 0.055)));

  if (design.frameStyle === "card") {
    const footerH = 52;
    const W = innerW + pad * 2;
    const H = innerH + pad * 2 + footerH;
    const card = codeCard(pad, pad, 18);
    const outerBg = `<rect width="${W}" height="${H}" rx="28" fill="${frameBg}"/>`;
    const label = `<text x="${W / 2}" y="${pad + innerH + pad + 26}" text-anchor="middle" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="21" font-weight="800" letter-spacing="2.4" fill="${frameFg}">${frameText}</text>`;
    return {
      width: W,
      height: H,
      svgString: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${bgDef.defXml}${innerDefs}${card.clip}</defs>${outerBg}${card.xml}${label}</svg>`,
    };
  }

  if (design.frameStyle === "pill_bottom") {
    const pillH = 40;
    const W = innerW + pad * 2;
    const H = innerH + pad * 2 + 54;
    const outerBgDef = design.bgTransparent
      ? { defXml: "", paint: "none" }
      : buildFillDef(`${idPrefix}-obg`, design.bgFill, 0, 0, W, H);
    const card = codeCard(pad, pad, 18);
    const pillW = Math.min(W - pad * 2, Math.max(168, frameText.length * 16 + 56));
    const pillX = (W - pillW) / 2;
    const pillY = pad + innerH + 12;
    const outerBg = design.bgTransparent
      ? ""
      : `<rect width="${W}" height="${H}" rx="26" fill="${outerBgDef.paint}"/>`;
    const pill = `<rect x="${pillX.toFixed(1)}" y="${pillY}" width="${pillW.toFixed(1)}" height="${pillH}" rx="20" fill="${frameBg}"/>`;
    const label = `<text x="${W / 2}" y="${pillY + 26}" text-anchor="middle" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="18" font-weight="800" letter-spacing="2" fill="${frameFg}">${frameText}</text>`;
    return {
      width: W,
      height: H,
      svgString: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${outerBgDef.defXml}${bgDef.defXml}${innerDefs}${card.clip}</defs>${outerBg}${card.xml}${pill}${label}</svg>`,
    };
  }

  if (design.frameStyle === "pill_top") {
    const pillH = 40;
    const W = innerW + pad * 2;
    const H = innerH + pad * 2 + 54;
    const outerBgDef = design.bgTransparent
      ? { defXml: "", paint: "none" }
      : buildFillDef(`${idPrefix}-obg`, design.bgFill, 0, 0, W, H);
    const pillW = Math.min(W - pad * 2, Math.max(168, frameText.length * 16 + 56));
    const pillX = (W - pillW) / 2;
    const pillY = pad;
    const card = codeCard(pad, pad + 52, 18);
    const outerBg = design.bgTransparent
      ? ""
      : `<rect width="${W}" height="${H}" rx="26" fill="${outerBgDef.paint}"/>`;
    const pill = `<rect x="${pillX.toFixed(1)}" y="${pillY}" width="${pillW.toFixed(1)}" height="${pillH}" rx="20" fill="${frameBg}"/>`;
    const label = `<text x="${W / 2}" y="${pillY + 26}" text-anchor="middle" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="18" font-weight="800" letter-spacing="2" fill="${frameFg}">${frameText}</text>`;
    return {
      width: W,
      height: H,
      svgString: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${outerBgDef.defXml}${bgDef.defXml}${innerDefs}${card.clip}</defs>${outerBg}${pill}${label}${card.xml}</svg>`,
    };
  }

  if (design.frameStyle === "ticket") {
    const W = innerW + pad * 2;
    const H = innerH + pad * 2 + 56;
    const card = codeCard(pad, pad, 14);
    const notchY = pad + innerH + 10;
    const outerBg = `<rect width="${W}" height="${H}" rx="24" fill="${frameBg}"/>`;
    const dash = `<line x1="24" y1="${notchY}" x2="${W - 24}" y2="${notchY}" stroke="${frameFg}" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="8 8"/>`;
    const leftNotch = `<circle cx="0" cy="${notchY}" r="14" fill="${design.bgTransparent ? "#FFFFFF" : "#0F172A"}" fill-opacity="${design.bgTransparent ? "0" : "0.18"}"/>`;
    const rightNotch = `<circle cx="${W}" cy="${notchY}" r="14" fill="${design.bgTransparent ? "#FFFFFF" : "#0F172A"}" fill-opacity="${design.bgTransparent ? "0" : "0.18"}"/>`;
    const label = `<text x="${W / 2}" y="${notchY + 34}" text-anchor="middle" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="20" font-weight="800" letter-spacing="2.2" fill="${frameFg}">${frameText}</text>`;
    return {
      width: W,
      height: H,
      svgString: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${bgDef.defXml}${innerDefs}${card.clip}</defs>${outerBg}${card.xml}${dash}${leftNotch}${rightNotch}${label}</svg>`,
    };
  }

  // border_glow
  const strokeW = 8;
  const innerPad = pad + 6;
  const pillH = 38;
  const W = innerW + innerPad * 2;
  const H = innerPad + innerH + 12 + pillH + innerPad;
  const outerBgDef = design.bgTransparent
    ? { defXml: "", paint: "none" }
    : buildFillDef(`${idPrefix}-obg`, design.bgFill, 0, 0, W, H);
  const card = codeCard(innerPad, innerPad, 16);
  const frameRect = `<rect x="${strokeW / 2}" y="${strokeW / 2}" width="${W - strokeW}" height="${H - strokeW}" rx="28" fill="${design.bgTransparent ? "none" : outerBgDef.paint}" stroke="${frameBg}" stroke-width="${strokeW}"/>`;
  const pillW = Math.min(W - innerPad * 2, Math.max(156, frameText.length * 15 + 48));
  const pillX = (W - pillW) / 2;
  const pillY = innerPad + innerH + 12;
  const pill = `<rect x="${pillX.toFixed(1)}" y="${pillY}" width="${pillW.toFixed(1)}" height="${pillH}" rx="19" fill="${frameBg}"/>`;
  const label = `<text x="${W / 2}" y="${pillY + 25}" text-anchor="middle" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="16" font-weight="800" letter-spacing="2" fill="${frameFg}">${frameText}</text>`;
  return {
    width: W,
    height: H,
    svgString: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${outerBgDef.defXml}${bgDef.defXml}${innerDefs}${card.clip}</defs>${frameRect}${card.xml}${pill}${label}</svg>`,
  };
}

export function buildQrSvg(
  payload: string,
  design: BarcodeDesignConfig,
  idPrefix = "qr",
): BarcodeRenderResult {
  const safePayload = payload.trim();
  if (!safePayload) {
    return {
      svgString: "",
      width: 400,
      height: 400,
      valid: false,
      error: "Enter content to generate a QR code.",
      matrixSize: 0,
      displayValue: "",
    };
  }

  let encoded;
  try {
    encoded = encode(safePayload, { ecc: design.ecc, border: 0 });
  } catch (err) {
    return {
      svgString: "",
      width: 400,
      height: 400,
      valid: false,
      error: err instanceof Error ? err.message : "Could not encode this payload into a QR code.",
      matrixSize: 0,
      displayValue: safePayload,
    };
  }

  const matrix = encoded.data;
  const size = matrix.length;
  const quiet = Math.max(0, Math.min(8, design.quietZone));
  const totalModules = size + quiet * 2;
  const cell = 10;
  const innerSize = totalModules * cell;
  const codeOrigin = quiet * cell;
  const codeSpan = size * cell;

  const logoHref = design.logoDataUrl || getPresetLogoDataUri(design.logoPreset);
  const logoBoxPx = logoHref ? Math.round((codeSpan * Math.min(30, Math.max(12, design.logoSizePct))) / 100) : 0;
  const logoHalfModules = logoHref && design.logoExcavate ? (logoBoxPx / cell) / 2 + 0.35 : 0;
  const centerModule = size / 2;

  const isInLogoHole = (r: number, c: number): boolean => {
    if (!logoHalfModules) return false;
    const mx = c + 0.5;
    const my = r + 0.5;
    return (
      Math.abs(mx - centerModule) < logoHalfModules &&
      Math.abs(my - centerModule) < logoHalfModules
    );
  };

  const isDataDark = (r: number, c: number): boolean => {
    if (r < 0 || c < 0 || r >= size || c >= size) return false;
    if (isFinderCell(r, c, size)) return false;
    if (isInLogoHole(r, c)) return false;
    return matrix[r][c];
  };

  const bodyDef = buildFillDef(`${idPrefix}-body`, design.bodyFill, codeOrigin, codeOrigin, codeSpan, codeSpan);
  const eyeOuterDef = buildFillDef(`${idPrefix}-eo`, design.eyeOuterFill, codeOrigin, codeOrigin, codeSpan, codeSpan);
  const eyeInnerDef = buildFillDef(`${idPrefix}-ei`, design.eyeInnerFill, codeOrigin, codeOrigin, codeSpan, codeSpan);

  const moduleShapes: string[] = [];

  if (design.moduleShape === "bars_vertical") {
    for (let c = 0; c < size; c += 1) {
      let r = 0;
      while (r < size) {
        if (!isDataDark(r, c)) {
          r += 1;
          continue;
        }
        const start = r;
        while (r < size && isDataDark(r, c)) {
          r += 1;
        }
        const runH = (r - start) * cell;
        const x = codeOrigin + c * cell + cell * 0.08;
        const y = codeOrigin + start * cell;
        const w = cell * 0.84;
        moduleShapes.push(
          `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${runH.toFixed(2)}" rx="${(w / 2).toFixed(2)}"/>`,
        );
      }
    }
  } else {
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!isDataDark(r, c)) continue;
        const x = codeOrigin + c * cell;
        const y = codeOrigin + r * cell;
        moduleShapes.push(
          renderDataModule(x, y, cell, design.moduleShape, {
            t: isDataDark(r - 1, c),
            r: isDataDark(r, c + 1),
            b: isDataDark(r + 1, c),
            l: isDataDark(r, c - 1),
          }),
        );
      }
    }
  }

  const eyePositions = [
    { x: codeOrigin, y: codeOrigin, color: design.cornerColors.topLeft },
    { x: codeOrigin + (size - 7) * cell, y: codeOrigin, color: design.cornerColors.topRight },
    { x: codeOrigin, y: codeOrigin + (size - 7) * cell, color: design.cornerColors.bottomLeft },
  ];

  const eyesXml = eyePositions
    .map((pos) => {
      const outerPaint = design.splitThreeCorners ? escapeXml(pos.color) : eyeOuterDef.paint;
      const innerPaint = design.splitThreeCorners ? escapeXml(pos.color) : eyeInnerDef.paint;
      return (
        renderEyeOuter(pos.x, pos.y, cell, design.eyeFrameShape, outerPaint) +
        renderEyeInner(pos.x, pos.y, cell, design.eyeDotShape, innerPaint)
      );
    })
    .join("");

  let logoDef = "";
  let logoXml = "";
  if (logoHref && logoBoxPx > 0) {
    const built = renderLogoOverlay(
      innerSize / 2,
      innerSize / 2,
      logoBoxPx,
      logoHref,
      design,
      `${idPrefix}-logo`,
    );
    logoDef = built.defXml;
    logoXml = built.bodyXml;
  }

  const defs = `${bodyDef.defXml}${eyeOuterDef.defXml}${eyeInnerDef.defXml}${logoDef}`;
  const content = `<g fill="${bodyDef.paint}">${moduleShapes.join("")}</g>${eyesXml}${logoXml}`;
  const framed = wrapWithFrame(innerSize, innerSize, defs, content, design, idPrefix);

  return {
    svgString: framed.svgString,
    width: framed.width,
    height: framed.height,
    valid: true,
    matrixSize: size,
    displayValue: safePayload,
  };
}

export function buildLinearSvg(
  format: LinearBarcodeFormat,
  value: string,
  design: BarcodeDesignConfig,
  idPrefix = "bar",
): BarcodeRenderResult {
  const encoded = encodeLinearBarcode(format, value);
  if (!encoded.valid) {
    return {
      svgString: "",
      width: 520,
      height: 180,
      valid: false,
      error: encoded.error,
      matrixSize: 0,
      displayValue: encoded.displayText,
    };
  }

  const moduleW = 3;
  const quiet = Math.max(2, Math.min(12, design.quietZone * 2));
  const totalMods = encoded.modules.length + quiet * 2;
  const innerW = Math.max(280, totalMods * moduleW);
  const codeSpanW = encoded.modules.length * moduleW;
  const codeOriginX = Math.round((innerW - codeSpanW) / 2);

  const logoHref = design.logoDataUrl || getPresetLogoDataUri(design.logoPreset);
  const logoBadgeH = logoHref ? Math.round(Math.max(32, Math.min(54, design.logoSizePct * 2))) : 0;
  const logoAreaH = logoBadgeH > 0 ? logoBadgeH + 14 : 0;

  const barHeight = Math.max(48, Math.min(180, design.linearHeight));
  const textAreaH = design.linearShowText ? 30 : 0;
  const padTop = 18 + logoAreaH + (design.linearShowText && design.linearTextPos === "top" ? textAreaH : 0);
  const padBottom = 18 + (design.linearShowText && design.linearTextPos === "bottom" ? textAreaH : 0);
  const innerH = padTop + barHeight + padBottom;

  const bodyDef = buildFillDef(`${idPrefix}-body`, design.bodyFill, codeOriginX, padTop, codeSpanW, barHeight);
  const guardDef = buildFillDef(`${idPrefix}-guard`, design.eyeOuterFill, codeOriginX, padTop, codeSpanW, barHeight);

  // Merge contiguous dark runs with matching guard status
  const runs: Array<{ x: number; w: number; guard: boolean; idx: number }> = [];
  let i = 0;
  while (i < encoded.modules.length) {
    if (!encoded.modules[i].dark) {
      i += 1;
      continue;
    }
    const guard = encoded.modules[i].guard;
    const start = i;
    while (i < encoded.modules.length && encoded.modules[i].dark && encoded.modules[i].guard === guard) {
      i += 1;
    }
    runs.push({
      x: codeOriginX + start * moduleW,
      w: (i - start) * moduleW,
      guard,
      idx: start,
    });
  }

  const normalShapes: string[] = [];
  const guardShapes: string[] = [];

  for (const run of runs) {
    const target = design.linearGuardAccent && run.guard ? guardShapes : normalShapes;
    const extraGuard = design.linearShowText && run.guard ? 10 : 0;
    const h = barHeight + extraGuard;
    const y = design.linearTextPos === "top" ? padTop - extraGuard : padTop;

    if (design.linearBarShape === "sharp") {
      target.push(`<rect x="${run.x}" y="${y}" width="${run.w}" height="${h}"/>`);
    } else if (design.linearBarShape === "rounded") {
      const rx = Math.min(run.w * 0.44, 4);
      target.push(`<rect x="${run.x}" y="${y}" width="${run.w}" height="${h}" rx="${rx.toFixed(2)}"/>`);
    } else if (design.linearBarShape === "pill") {
      const rx = run.w / 2;
      target.push(`<rect x="${run.x}" y="${y}" width="${run.w}" height="${h}" rx="${rx.toFixed(2)}"/>`);
    } else if (design.linearBarShape === "bubbles") {
      const step = Math.max(run.w + 1.4, 5.2);
      const r = Math.max(1.2, run.w * 0.48);
      const cx = run.x + run.w / 2;
      for (let cy = y + r; cy <= y + h - r; cy += step) {
        target.push(`<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}"/>`);
      }
    } else {
      // wave contour preserving exact horizontal positions
      const waveAmp = Math.min(12, barHeight * 0.14);
      const wave = Math.sin((run.idx / Math.max(1, encoded.modules.length)) * Math.PI * 3) * waveAmp;
      const topShift = Math.max(0, wave);
      const botShift = Math.max(0, -wave);
      const wh = Math.max(24, h - topShift - botShift);
      const rx = Math.min(run.w * 0.44, 3);
      target.push(
        `<rect x="${run.x}" y="${(y + topShift).toFixed(2)}" width="${run.w}" height="${wh.toFixed(2)}" rx="${rx.toFixed(2)}"/>`,
      );
    }
  }

  let textXml = "";
  if (design.linearShowText) {
    const textY =
      design.linearTextPos === "top"
        ? 18 + logoAreaH + 20
        : padTop + barHeight + 23;
    const textPaint = design.linearGuardAccent ? guardDef.paint : bodyDef.paint;
    textXml = `<text x="${innerW / 2}" y="${textY}" text-anchor="middle" font-family="ui-monospace,Consolas,monospace" font-size="16" font-weight="700" letter-spacing="2.2" fill="${textPaint}">${escapeXml(encoded.displayText)}</text>`;
  }

  let logoDef = "";
  let logoXml = "";
  if (logoHref && logoBadgeH > 0) {
    const built = renderLogoOverlay(
      innerW / 2,
      14 + logoBadgeH / 2,
      logoBadgeH,
      logoHref,
      design,
      `${idPrefix}-logo`,
    );
    logoDef = built.defXml;
    logoXml = built.bodyXml;
  }

  const defs = `${bodyDef.defXml}${guardDef.defXml}${logoDef}`;
  const content =
    `<g fill="${bodyDef.paint}">${normalShapes.join("")}</g>` +
    (guardShapes.length ? `<g fill="${guardDef.paint}">${guardShapes.join("")}</g>` : "") +
    textXml +
    logoXml;

  const framed = wrapWithFrame(innerW, innerH, defs, content, design, idPrefix);

  return {
    svgString: framed.svgString,
    width: framed.width,
    height: framed.height,
    valid: true,
    matrixSize: encoded.modules.length,
    displayValue: encoded.displayText,
  };
}

export function buildBarcodeSvg(
  kind: "qr" | "linear",
  payload: string,
  format: LinearBarcodeFormat,
  design: BarcodeDesignConfig,
  idPrefix = "omni",
): BarcodeRenderResult {
  if (kind === "qr") {
    return buildQrSvg(payload, design, idPrefix);
  }
  return buildLinearSvg(format, payload, design, idPrefix);
}

export function svgToDataUri(svgString: string): string {
  if (!svgString) return "";
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
}

async function svgToCanvas(
  svgString: string,
  targetSize: number,
  opaqueBg?: string,
): Promise<HTMLCanvasElement> {
  const dataUri = svgToDataUri(svgString);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not rasterize barcode SVG."));
    el.src = dataUri;
  });

  const naturalW = img.naturalWidth || 512;
  const naturalH = img.naturalHeight || 512;
  const maxDim = Math.max(naturalW, naturalH);
  const scale = targetSize / maxDim;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(64, Math.round(naturalW * scale));
  canvas.height = Math.max(64, Math.round(naturalH * scale));

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas rendering context is unavailable.");
  if (opaqueBg) {
    ctx.fillStyle = opaqueBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function renderSvgToPngBlob(
  svgString: string,
  targetSize: number,
): Promise<Blob> {
  const canvas = await svgToCanvas(svgString, targetSize);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Failed to encode PNG image."))),
      "image/png",
      1,
    );
  });
}

export async function renderSvgToBytes(
  svgString: string,
  format: BarcodeExportFormat,
  targetSize: number,
): Promise<Uint8Array> {
  if (format === "svg") {
    return new TextEncoder().encode(svgString);
  }

  const opaqueBg = format === "jpg" ? "#FFFFFF" : undefined;
  const mime =
    format === "jpg" ? "image/jpeg" : format === "webp" ? "image/webp" : "image/png";
  const quality = format === "png" ? 1 : 0.94;
  const canvas = await svgToCanvas(svgString, targetSize, opaqueBg);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error(`Failed to encode ${format.toUpperCase()} image.`))),
      mime,
      quality,
    );
  });
  return new Uint8Array(await blob.arrayBuffer());
}
