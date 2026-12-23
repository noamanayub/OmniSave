export type FontCategory =
  | "all"
  | "bold_serif"
  | "script_gothic"
  | "mono_tech"
  | "boxed_fun"
  | "text_art";

export interface FontStyleDef {
  id: string;
  name: string;
  category: Exclude<FontCategory, "all">;
  multiline?: boolean;
  transform: (input: string) => string;
}

export interface TextMetrics {
  chars: number;
  charsNoSpaces: number;
  words: number;
  lines: number;
  bytes: number;
  readTimeLabel: string;
}

function mapRange(
  input: string,
  upperStart: number,
  lowerStart: number,
  digitStart?: number,
  exceptions?: Record<string, number>,
): string {
  let out = "";
  for (const ch of input) {
    if (exceptions && exceptions[ch] !== undefined) {
      out += String.fromCodePoint(exceptions[ch]);
      continue;
    }
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 65 && code <= 90) {
      out += String.fromCodePoint(upperStart + (code - 65));
    } else if (code >= 97 && code <= 122) {
      out += String.fromCodePoint(lowerStart + (code - 97));
    } else if (digitStart !== undefined && code >= 48 && code <= 57) {
      out += String.fromCodePoint(digitStart + (code - 48));
    } else {
      out += ch;
    }
  }
  return out;
}

function mapTable(input: string, table: Record<string, number>): string {
  let out = "";
  for (const ch of input) {
    const cp = table[ch] ?? table[ch.toLowerCase()];
    out += cp !== undefined ? String.fromCodePoint(cp) : ch;
  }
  return out;
}

const SMALL_CAPS_MAP: Record<string, number> = {
  a: 0x1d00, b: 0x0299, c: 0x1d04, d: 0x1d05, e: 0x1d07, f: 0xa730,
  g: 0x0262, h: 0x029c, i: 0x026a, j: 0x1d0a, k: 0x1d0b, l: 0x029f,
  m: 0x1d0d, n: 0x0274, o: 0x1d0f, p: 0x1d18, q: 0x01eb, r: 0x0280,
  s: 0xa731, t: 0x1d1b, u: 0x1d1c, v: 0x1d20, w: 0x1d21, x: 0x0078,
  y: 0x028f, z: 0x1d22,
};

const SUPERSCRIPT_MAP: Record<string, number> = {
  a: 0x1d43, b: 0x1d47, c: 0x1d9c, d: 0x1d48, e: 0x1d49, f: 0x1da0,
  g: 0x1d4d, h: 0x02b0, i: 0x2071, j: 0x02b2, k: 0x1d4f, l: 0x02e1,
  m: 0x1d50, n: 0x207f, o: 0x1d52, p: 0x1d56, r: 0x02b3, s: 0x02e2,
  t: 0x1d57, u: 0x1d58, v: 0x1d5b, w: 0x02b7, x: 0x02e3, y: 0x02b8,
  z: 0x1dbb,
  "0": 0x2070, "1": 0x00b9, "2": 0x00b2, "3": 0x00b3, "4": 0x2074,
  "5": 0x2075, "6": 0x2076, "7": 0x2077, "8": 0x2078, "9": 0x2079,
  "+": 0x207a, "-": 0x207b, "=": 0x207c, "(": 0x207d, ")": 0x207e,
};

const SUBSCRIPT_MAP: Record<string, number> = {
  a: 0x2090, e: 0x2091, h: 0x2095, i: 0x1d62, j: 0x2c7c, k: 0x2096,
  l: 0x2097, m: 0x2098, n: 0x2099, o: 0x2092, p: 0x209a, r: 0x1d63,
  s: 0x209b, t: 0x209c, u: 0x1d64, v: 0x1d65, x: 0x2093,
  "0": 0x2080, "1": 0x2081, "2": 0x2082, "3": 0x2083, "4": 0x2084,
  "5": 0x2085, "6": 0x2086, "7": 0x2087, "8": 0x2088, "9": 0x2089,
  "+": 0x208a, "-": 0x208b, "=": 0x208c, "(": 0x208d, ")": 0x208e,
};

const UPSIDE_DOWN_MAP: Record<string, number> = {
  a: 0x0250, b: 0x0071, c: 0x0254, d: 0x0070, e: 0x01dd, f: 0x025f,
  g: 0x0183, h: 0x0265, i: 0x0131, j: 0x027e, k: 0x029e, l: 0x006c,
  m: 0x026f, n: 0x0075, o: 0x006f, p: 0x0064, q: 0x0062, r: 0x0279,
  s: 0x0073, t: 0x0287, u: 0x006e, v: 0x028c, w: 0x028d, x: 0x0078,
  y: 0x028e, z: 0x007a,
  A: 0x2200, C: 0x0186, E: 0x018e, F: 0x2132, G: 0x2141, L: 0x2142,
  M: 0x0057, T: 0x2534, U: 0x2229, V: 0x039b, W: 0x004d, Y: 0x2144,
  "!": 0x00a1, "?": 0x00bf, ".": 0x02d9, ",": 0x0027, "'": 0x002c,
  "(": 0x0029, ")": 0x0028, "[": 0x005d, "]": 0x005b, "{": 0x007d, "}": 0x007b,
};

function toCircled(input: string): string {
  let out = "";
  for (const ch of input) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 65 && code <= 90) out += String.fromCodePoint(0x24b6 + (code - 65));
    else if (code >= 97 && code <= 122) out += String.fromCodePoint(0x24d0 + (code - 97));
    else if (code >= 49 && code <= 57) out += String.fromCodePoint(0x2460 + (code - 49));
    else if (code === 48) out += String.fromCodePoint(0x24ea);
    else out += ch;
  }
  return out;
}

function toNegativeCircled(input: string): string {
  let out = "";
  for (const ch of input) {
    const upper = ch.toUpperCase();
    const code = upper.codePointAt(0) ?? 0;
    if (code >= 65 && code <= 90) out += String.fromCodePoint(0x1f150 + (code - 65));
    else if (code >= 49 && code <= 57) out += String.fromCodePoint(0x2776 + (code - 49));
    else if (code === 48) out += String.fromCodePoint(0x24ff);
    else out += ch;
  }
  return out;
}

function toSquared(input: string): string {
  let out = "";
  for (const ch of input) {
    const code = ch.toUpperCase().codePointAt(0) ?? 0;
    if (code >= 65 && code <= 90) out += String.fromCodePoint(0x1f130 + (code - 65));
    else out += ch;
  }
  return out;
}

function toNegativeSquared(input: string): string {
  let out = "";
  for (const ch of input) {
    const code = ch.toUpperCase().codePointAt(0) ?? 0;
    if (code >= 65 && code <= 90) out += String.fromCodePoint(0x1f170 + (code - 65));
    else out += ch;
  }
  return out;
}

function toFullwidth(input: string): string {
  let out = "";
  for (const ch of input) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 33 && code <= 126) out += String.fromCodePoint(0xff01 + (code - 33));
    else if (code === 32) out += "  ";
    else out += ch;
  }
  return out;
}

function toUpsideDown(input: string): string {
  const chars = Array.from(input);
  let out = "";
  for (let i = chars.length - 1; i >= 0; i -= 1) {
    const ch = chars[i];
    const cp = UPSIDE_DOWN_MAP[ch] ?? UPSIDE_DOWN_MAP[ch.toLowerCase()];
    out += cp !== undefined ? String.fromCodePoint(cp) : ch;
  }
  return out;
}

function toParenthesized(input: string): string {
  let out = "";
  for (const ch of input) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 65 && code <= 90) out += String.fromCodePoint(0x1f110 + (code - 65));
    else if (code >= 97 && code <= 122) out += String.fromCodePoint(0x249c + (code - 97));
    else if (code >= 49 && code <= 57) out += String.fromCodePoint(0x2474 + (code - 49));
    else out += ch;
  }
  return out;
}

function applyCombining(input: string, codePoint: number): string {
  const mark = String.fromCodePoint(codePoint);
  let out = "";
  for (const ch of input) {
    if (/\s/.test(ch)) out += ch;
    else out += ch + mark;
  }
  return out;
}

function toGlitchSoft(input: string): string {
  const marks = [0x0303, 0x0323, 0x0301, 0x0328];
  let out = "";
  let idx = 0;
  for (const ch of input) {
    if (/\s/.test(ch)) {
      out += ch;
    } else {
      out += ch + String.fromCodePoint(marks[idx % marks.length]);
      if (idx % 3 === 0) {
        out += String.fromCodePoint(0x0323);
      }
      idx += 1;
    }
  }
  return out;
}

const LEET_MAP: Record<string, string> = {
  a: "4", A: "4",
  e: "3", E: "3",
  i: "1", I: "1",
  o: "0", O: "0",
  s: "5", S: "5",
  t: "7", T: "7",
  g: "9", G: "9",
  b: "8", B: "8",
};

function toLeet(input: string): string {
  let out = "";
  for (const ch of input) {
    out += LEET_MAP[ch] ?? ch;
  }
  return out;
}

function toBracketed(input: string): string {
  return Array.from(input)
    .map((ch) => (ch === "\n" || ch === "\r" || ch === " " ? ch : `[${ch}]`))
    .join("");
}

function toAngleFramed(input: string): string {
  const left = String.fromCodePoint(0x27e8);
  const right = String.fromCodePoint(0x27e9);
  return input
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `${left} ${line.trim()} ${right}` : ""))
    .join("\n");
}

function toMirrorPair(input: string): string {
  return input
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return "";
      const rev = Array.from(trimmed).reverse().join("");
      return `${trimmed} / ${rev}`;
    })
    .join("\n");
}

const BLOCK_GLYPHS: Record<string, string[]> = {
  A: ["01110", "10001", "11111", "10001", "10001"],
  B: ["11110", "10001", "11110", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "11110", "10000", "11111"],
  F: ["11111", "10000", "11110", "10000", "10000"],
  G: ["01111", "10000", "10111", "10001", "01111"],
  H: ["10001", "10001", "11111", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "11100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001"],
  O: ["01110", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "11110", "10000", "10000"],
  Q: ["01110", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "11110", "10010", "10001"],
  S: ["01111", "10000", "01110", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10101", "11011", "10001"],
  X: ["10001", "01010", "00100", "01010", "10001"],
  Y: ["10001", "01010", "00100", "00100", "00100"],
  Z: ["11111", "00010", "00100", "01000", "11111"],
  "0": ["01110", "10011", "10101", "11001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00110", "01000", "11111"],
  "3": ["11110", "00001", "01110", "00001", "11110"],
  "4": ["10010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "11110"],
  "6": ["01111", "10000", "11110", "10001", "01110"],
  "7": ["11111", "00010", "00100", "01000", "01000"],
  "8": ["01110", "10001", "01110", "10001", "01110"],
  "9": ["01110", "10001", "01111", "00001", "11110"],
  " ": ["000", "000", "000", "000", "000"],
  "-": ["00000", "00000", "11111", "00000", "00000"],
  "!": ["010", "010", "010", "000", "010"],
  ".": ["000", "000", "000", "000", "010"],
  "?": ["01110", "10001", "00110", "00000", "00100"],
};

function toBlockBanner(input: string): string {
  const fill = String.fromCodePoint(0x2588);
  const rawLines = input.split(/\r?\n/).slice(0, 2);
  const renderedBlocks = rawLines.map((raw) => {
    const text = (raw.trim() || "OMNISAVE").slice(0, 18).toUpperCase();
    const rows = ["", "", "", "", ""];
    for (const ch of text) {
      const glyph = BLOCK_GLYPHS[ch] ?? BLOCK_GLYPHS[" "];
      for (let r = 0; r < 5; r += 1) {
        rows[r] += `${glyph[r].replace(/1/g, fill).replace(/0/g, " ")} `;
      }
    }
    return rows.map((row) => row.trimEnd()).join("\n");
  });
  return renderedBlocks.join("\n\n");
}

function buildBoxArt(
  input: string,
  tl: number,
  h: number,
  tr: number,
  v: number,
  bl: number,
  br: number,
  shadowCp?: number,
): string {
  const lines = (input || "OmniSave Studio").split(/\r?\n/);
  const maxLen = Math.max(4, ...lines.map((l) => Array.from(l).length));
  const innerWidth = Math.min(48, maxLen) + 2;
  const H = String.fromCodePoint(h);
  const V = String.fromCodePoint(v);
  const S = shadowCp !== undefined ? String.fromCodePoint(shadowCp) : "";
  const top = `${String.fromCodePoint(tl)}${H.repeat(innerWidth)}${String.fromCodePoint(tr)}`;
  const bot = `${String.fromCodePoint(bl)}${H.repeat(innerWidth)}${String.fromCodePoint(br)}${S}`;
  const body = lines.map((line) => {
    const chars = Array.from(line);
    const sliced = chars.length > 48 ? `${chars.slice(0, 45).join("")}...` : line;
    const pad = " ".repeat(Math.max(0, innerWidth - 2 - Array.from(sliced).length));
    return `${V} ${sliced}${pad} ${V}${S}`;
  });
  const out = [top, ...body, bot];
  if (S) {
    out.push(` ${S.repeat(innerWidth + 2)}`);
  }
  return out.join("\n");
}

function toDeveloperComment(input: string): string {
  const lines = (input || "OmniSave Studio").split(/\r?\n/);
  const maxLen = Math.max(12, Math.min(48, ...lines.map((l) => Array.from(l).length)));
  const rule = "=".repeat(maxLen + 4);
  const body = lines.map((line) => ` *  ${line}`);
  return [`/* ${rule}`, ...body, ` * ${rule} */`].join("\n");
}

function toVerticalStack(input: string): string {
  const cleaned = (input || "OmniSave").replace(/\r?\n/g, " ").trim();
  return Array.from(cleaned).slice(0, 32).join("\n");
}

function toStaircaseArt(input: string): string {
  const words = (input || "OmniSave Studio Design").trim().split(/\s+/).slice(0, 12);
  return words.map((word, idx) => `${"  ".repeat(idx)}${word}`).join("\n");
}

function toWaveArt(input: string): string {
  const tokens = (input || "OmniSave Creative Text Art")
    .trim()
    .split(/\s+/)
    .slice(0, 12);
  const offsets = [0, 3, 6, 8, 6, 3];
  return tokens.map((word, idx) => `${" ".repeat(offsets[idx % offsets.length])}${word}`).join("\n");
}

function spaceChars(input: string): string {
  return input
    .split(/\r?\n/)
    .map((line) => Array.from(line).join(" "))
    .join("\n");
}

function wrapLines(input: string, leftCp: number, rightCp: number): string {
  const left = String.fromCodePoint(leftCp);
  const right = String.fromCodePoint(rightCp);
  return input
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `${left} ${line.trim()} ${right}` : ""))
    .join("\n");
}

function toCurlyBraced(input: string): string {
  return Array.from(input)
    .map((ch) => (ch === "\n" || ch === "\r" || ch === " " ? ch : `{${ch}}`))
    .join("");
}

function toGlitchHeavy(input: string): string {
  const above = [0x0300, 0x0301, 0x0302, 0x0303, 0x0308, 0x030c];
  const below = [0x0316, 0x0317, 0x0323, 0x0324, 0x0329, 0x032d];
  let out = "";
  let idx = 0;
  for (const ch of input) {
    if (/\s/.test(ch)) {
      out += ch;
    } else {
      out +=
        ch +
        String.fromCodePoint(above[idx % above.length]) +
        String.fromCodePoint(above[(idx * 3 + 1) % above.length]) +
        String.fromCodePoint(below[(idx * 2) % below.length]);
      idx += 1;
    }
  }
  return out;
}

function toRegionalBlocks(input: string): string {
  const parts: string[] = [];
  for (const ch of input) {
    if (ch === "\n") {
      parts.push("\n");
      continue;
    }
    const upper = ch.toUpperCase();
    const code = upper.codePointAt(0) ?? 0;
    if (code >= 65 && code <= 90) {
      parts.push(String.fromCodePoint(0x1f1e6 + (code - 65)));
    } else if (ch === " ") {
      parts.push(" ");
    } else {
      parts.push(ch);
    }
  }
  return parts.join(" ").replace(/ \n /g, "\n");
}

function toZigzagCase(input: string): string {
  let out = "";
  let idx = 0;
  for (const ch of input) {
    const code = ch.codePointAt(0) ?? 0;
    if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) {
      if (idx % 2 === 0) {
        out += mapRange(ch.toUpperCase(), 0x1d5d4, 0x1d5ee, 0x1d7ec);
      } else {
        out += mapRange(ch.toLowerCase(), 0x1d608, 0x1d622);
      }
      idx += 1;
    } else {
      out += ch;
    }
  }
  return out;
}

const RUNIC_MAP: Record<string, number> = {
  a: 0x16a8, b: 0x16d2, c: 0x16b2, d: 0x16de, e: 0x16d6, f: 0x16a0,
  g: 0x16b7, h: 0x16ba, i: 0x16c1, j: 0x16c3, k: 0x16b2, l: 0x16da,
  m: 0x16d7, n: 0x16be, o: 0x16df, p: 0x16c8, q: 0x16b3, r: 0x16b1,
  s: 0x16cb, t: 0x16cf, u: 0x16a2, v: 0x16a3, w: 0x16b9, x: 0x16c9,
  y: 0x16c7, z: 0x16c9,
};

const GREEK_FAUX_MAP: Record<string, number> = {
  a: 0x03b1, b: 0x03b2, c: 0x03f2, d: 0x03b4, e: 0x03b5, f: 0x03dd,
  g: 0x03f9, h: 0x03b7, i: 0x03b9, j: 0x03f3, k: 0x03ba, l: 0x03bb,
  m: 0x03bc, n: 0x03b7, o: 0x03bf, p: 0x03c1, q: 0x03d8, r: 0x03b3,
  s: 0x03c2, t: 0x03c4, u: 0x03c5, v: 0x03bd, w: 0x03c9, x: 0x03c7,
  y: 0x03b3, z: 0x03b6,
  A: 0x0391, B: 0x0392, C: 0x03f9, D: 0x0394, E: 0x0395, F: 0x03dc,
  G: 0x0393, H: 0x0397, I: 0x0399, K: 0x039a, L: 0x039b, M: 0x039c,
  N: 0x039d, O: 0x039f, P: 0x03a1, R: 0x03a0, S: 0x03a3, T: 0x03a4,
  U: 0x03a5, W: 0x03a9, X: 0x03a7, Y: 0x03a5, Z: 0x0396,
};

const CYRILLIC_FAUX_MAP: Record<string, number> = {
  a: 0x0430, b: 0x044c, c: 0x0441, d: 0x0501, e: 0x0435, f: 0x0493,
  g: 0x0434, h: 0x04bb, i: 0x0456, j: 0x0458, k: 0x043a, l: 0x04cf,
  m: 0x043c, n: 0x043f, o: 0x043e, p: 0x0440, q: 0x051b, r: 0x0433,
  s: 0x0455, t: 0x0442, u: 0x0446, v: 0x0475, w: 0x0448, x: 0x0445,
  y: 0x0443, z: 0x0437,
  A: 0x0410, B: 0x0412, C: 0x0421, E: 0x0415, H: 0x041d, I: 0x0406,
  J: 0x0408, K: 0x041a, M: 0x041c, N: 0x0418, O: 0x041e, P: 0x0420,
  R: 0x042f, S: 0x0405, T: 0x0422, W: 0x0428, X: 0x0425, Y: 0x0423,
  Z: 0x0417,
};

const CHEROKEE_FAUX_MAP: Record<string, number> = {
  a: 0x13aa, b: 0x13f4, c: 0x13df, d: 0x13a0, e: 0x13ac, f: 0x13b0,
  g: 0x13b6, h: 0x13bb, i: 0x13a5, j: 0x13ab, k: 0x13e6, l: 0x13de,
  m: 0x13b7, n: 0x13be, o: 0x13a4, p: 0x13e2, q: 0x13eb, r: 0x13d2,
  s: 0x13da, t: 0x13a2, u: 0x13c9, v: 0x13d9, w: 0x13b3, x: 0x13ef,
  y: 0x13bd, z: 0x13c3,
};

const CANADIAN_FAUX_MAP: Record<string, number> = {
  a: 0x15e9, b: 0x15f7, c: 0x1455, d: 0x15de, e: 0x14f0, f: 0x15b4,
  g: 0x146d, h: 0x157c, i: 0x1426, j: 0x148d, k: 0x146f, l: 0x14aa,
  m: 0x15f0, n: 0x144e, o: 0x1405, p: 0x146e, q: 0x14bf, r: 0x1587,
  s: 0x1456, t: 0x144c, u: 0x1449, v: 0x142f, w: 0x15e1, x: 0x166d,
  y: 0x148c, z: 0x165e,
};

function toGlyphBlockBanner(input: string, fillCp: number): string {
  const fill = String.fromCodePoint(fillCp);
  const rawLines = input.split(/\r?\n/).slice(0, 2);
  const renderedBlocks = rawLines.map((raw) => {
    const text = (raw.trim() || "ARISE").slice(0, 18).toUpperCase();
    const rows = ["", "", "", "", ""];
    for (const ch of text) {
      const glyph = BLOCK_GLYPHS[ch] ?? BLOCK_GLYPHS[" "];
      for (let r = 0; r < 5; r += 1) {
        rows[r] += `${glyph[r].replace(/1/g, fill).replace(/0/g, " ")} `;
      }
    }
    return rows.map((row) => row.trimEnd()).join("\n");
  });
  return renderedBlocks.join("\n\n");
}

function toTerminalWindowArt(input: string): string {
  const lines = (input || "Arise Ability").split(/\r?\n/);
  const maxLen = Math.max(18, Math.min(46, ...lines.map((l) => Array.from(l).length + 2)));
  const H = String.fromCodePoint(0x2500);
  const V = String.fromCodePoint(0x2502);
  const top = `${String.fromCodePoint(0x256d)}${H.repeat(maxLen + 2)}${String.fromCodePoint(0x256e)}`;
  const titleText = "terminal";
  const titlePad = " ".repeat(Math.max(0, maxLen - titleText.length));
  const titleRow = `${V} ${titleText}${titlePad} ${V}`;
  const sep = `${String.fromCodePoint(0x251c)}${H.repeat(maxLen + 2)}${String.fromCodePoint(0x2524)}`;
  const bot = `${String.fromCodePoint(0x2570)}${H.repeat(maxLen + 2)}${String.fromCodePoint(0x256f)}`;
  const body = lines.map((line) => {
    const entry = `$ ${line}`;
    const chars = Array.from(entry);
    const sliced = chars.length > maxLen ? `${chars.slice(0, maxLen - 3).join("")}...` : entry;
    const pad = " ".repeat(Math.max(0, maxLen - Array.from(sliced).length));
    return `${V} ${sliced}${pad} ${V}`;
  });
  return [top, titleRow, sep, ...body, bot].join("\n");
}

function toRibbonBannerArt(input: string): string {
  const rail = String.fromCodePoint(0x2550);
  const lines = (input || "Arise Ability").split(/\r?\n/);
  const styledLines = lines.map((line) =>
    mapRange(line.trim(), 0x1d5d4, 0x1d5ee, 0x1d7ec),
  );
  const maxLen = Math.max(12, Math.min(48, ...lines.map((l) => Array.from(l.trim()).length)));
  const bar = rail.repeat(maxLen + 4);
  const body = styledLines.map((line) => `  ${line}`);
  return [bar, ...body, bar].join("\n");
}

function toPyramidArt(input: string): string {
  const word = (input || "AriseAbility").replace(/\s+/g, "").slice(0, 16);
  const chars = Array.from(word);
  const out: string[] = [];
  for (let i = 1; i <= chars.length; i += 1) {
    out.push(chars.slice(0, i).join(" "));
  }
  return out.join("\n");
}

function applyCombiningPair(input: string, cp1: number, cp2: number): string {
  const marks = String.fromCodePoint(cp1) + String.fromCodePoint(cp2);
  let out = "";
  for (const ch of input) {
    if (/\s/.test(ch)) out += ch;
    else out += ch + marks;
  }
  return out;
}

const ANCIENT_LATIN_MAP: Record<string, number> = {
  a: 0x0251, b: 0x0253, c: 0x0188, d: 0x0257, e: 0x025b, f: 0x0192,
  g: 0x0260, h: 0x0266, i: 0x0269, j: 0x029d, k: 0x0199, l: 0x026d,
  m: 0x0271, n: 0x0272, o: 0x0254, p: 0x01a5, q: 0x02a0, r: 0x027e,
  s: 0x0282, t: 0x01ab, u: 0x028a, v: 0x028b, w: 0x026f, x: 0x03c7,
  y: 0x01b4, z: 0x0290,
};

const COPTIC_FAUX_MAP: Record<string, number> = {
  a: 0x2c81, b: 0x2c83, c: 0x2ca5, d: 0x2c87, e: 0x2c89, f: 0x2c97,
  g: 0x2c85, h: 0x2c8f, i: 0x2c93, j: 0x2ca1, k: 0x2c95, l: 0x2c97,
  m: 0x2c99, n: 0x2c9b, o: 0x2c9f, p: 0x2ca3, q: 0x2ca9, r: 0x2ca7,
  s: 0x2ca5, t: 0x2ca7, u: 0x2ca9, v: 0x2cab, w: 0x2cb1, x: 0x2cad,
  y: 0x2ca9, z: 0x2c8d,
};

const LISU_FAUX_MAP: Record<string, number> = {
  a: 0xa4ee, b: 0xa4d0, c: 0xa4dc, d: 0xa4d3, e: 0xa4f0, f: 0xa4dd,
  g: 0xa4d6, h: 0xa4e7, i: 0xa4f2, j: 0xa4d9, k: 0xa4d7, l: 0xa4e1,
  m: 0xa4df, n: 0xa4e0, o: 0xa4f3, p: 0xa4d1, q: 0xa4f3, r: 0xa4e3,
  s: 0xa4e2, t: 0xa4d4, u: 0xa4f4, v: 0xa4e6, w: 0xa4ea, x: 0xa4eb,
  y: 0xa4ec, z: 0xa4dc,
};

const TAI_LE_FAUX_MAP: Record<string, number> = {
  a: 0x1950, b: 0x1951, c: 0x1952, d: 0x1953, e: 0x1954, f: 0x1955,
  g: 0x1956, h: 0x1957, i: 0x1958, j: 0x1959, k: 0x195a, l: 0x195b,
  m: 0x195c, n: 0x195d, o: 0x195e, p: 0x195f, q: 0x1960, r: 0x1961,
  s: 0x1962, t: 0x1963, u: 0x1964, v: 0x1965, w: 0x1966, x: 0x1967,
  y: 0x1968, z: 0x1969,
};

const ACCENTED_ROYAL_MAP: Record<string, number> = {
  a: 0x00e5, b: 0x0180, c: 0x00e7, d: 0x0111, e: 0x00eb, f: 0x0192,
  g: 0x011f, h: 0x0125, i: 0x00ef, j: 0x0135, k: 0x0137, l: 0x0142,
  m: 0x006d, n: 0x00f1, o: 0x00f6, p: 0x0070, q: 0x0071, r: 0x0155,
  s: 0x0161, t: 0x0167, u: 0x00fc, v: 0x0076, w: 0x0175, x: 0x0078,
  y: 0x00ff, z: 0x017e,
  A: 0x00c5, C: 0x00c7, D: 0x0110, E: 0x00cb, G: 0x011e, H: 0x0124,
  I: 0x00cf, J: 0x0134, K: 0x0136, L: 0x0141, N: 0x00d1, O: 0x00d6,
  R: 0x0154, S: 0x0160, T: 0x0166, U: 0x00dc, W: 0x0174, Y: 0x0178,
  Z: 0x017d,
};

function toCaseMono(input: string, mode: "camel" | "snake" | "kebab"): string {
  return input
    .split(/\r?\n/)
    .map((line) => {
      const words = line
        .trim()
        .split(/[^a-zA-Z0-9]+/)
        .filter(Boolean);
      if (!words.length) return "";
      let converted = "";
      if (mode === "camel") {
        converted = words
          .map((w, i) =>
            i === 0
              ? w.toLowerCase()
              : w[0].toUpperCase() + w.slice(1).toLowerCase(),
          )
          .join("");
      } else {
        converted = words.map((w) => w.toLowerCase()).join(mode === "snake" ? "_" : "-");
      }
      return mapRange(converted, 0x1d670, 0x1d68a, 0x1d7f6);
    })
    .join("\n");
}

function toDelimitedBoxArt(
  input: string,
  corner: string,
  hChar: string,
  vChar: string,
): string {
  const lines = (input || "Arise Ability").split(/\r?\n/);
  const maxLen = Math.max(8, Math.min(48, ...lines.map((l) => Array.from(l).length)));
  const rule = `${corner}${hChar.repeat(maxLen + 2)}${corner}`;
  const body = lines.map((line) => {
    const chars = Array.from(line);
    const sliced = chars.length > 48 ? `${chars.slice(0, 45).join("")}...` : line;
    const pad = " ".repeat(Math.max(0, maxLen - Array.from(sliced).length));
    return `${vChar} ${sliced}${pad} ${vChar}`;
  });
  return [rule, ...body, rule].join("\n");
}

function toDiagonalMirrorArt(input: string): string {
  const word = (input || "Arise").replace(/\s+/g, "").slice(0, 10);
  const chars = Array.from(word);
  if (!chars.length) return "";
  const up: string[] = [];
  for (let i = 1; i <= chars.length; i += 1) {
    up.push(chars.slice(0, i).join(" "));
  }
  const down = up.slice(0, -1).reverse();
  return [...up, ...down].join("\n");
}

export const FONT_STYLES: FontStyleDef[] = [
  // Bold & Serif
  {
    id: "bold_serif",
    name: "Bold Serif",
    category: "bold_serif",
    transform: (s) => mapRange(s, 0x1d400, 0x1d41a, 0x1d7ce),
  },
  {
    id: "italic_serif",
    name: "Italic Serif",
    category: "bold_serif",
    transform: (s) => mapRange(s, 0x1d434, 0x1d44e, undefined, { h: 0x210e }),
  },
  {
    id: "bold_italic_serif",
    name: "Bold Italic Serif",
    category: "bold_serif",
    transform: (s) => mapRange(s, 0x1d468, 0x1d482),
  },
  {
    id: "bold_sans",
    name: "Bold Sans",
    category: "bold_serif",
    transform: (s) => mapRange(s, 0x1d5d4, 0x1d5ee, 0x1d7ec),
  },
  {
    id: "italic_sans",
    name: "Italic Sans",
    category: "bold_serif",
    transform: (s) => mapRange(s, 0x1d608, 0x1d622),
  },
  {
    id: "bold_italic_sans",
    name: "Bold Italic Sans",
    category: "bold_serif",
    transform: (s) => mapRange(s, 0x1d63c, 0x1d656),
  },
  {
    id: "small_caps",
    name: "Small Caps",
    category: "bold_serif",
    transform: (s) => mapTable(s, SMALL_CAPS_MAP),
  },
  {
    id: "sans_serif",
    name: "Sans-Serif",
    category: "bold_serif",
    transform: (s) => mapRange(s, 0x1d5a0, 0x1d5ba, 0x1d7e2),
  },
  {
    id: "underline",
    name: "Underline",
    category: "bold_serif",
    transform: (s) => applyCombining(s, 0x0332),
  },
  {
    id: "double_underline",
    name: "Double Underline",
    category: "bold_serif",
    transform: (s) => applyCombining(s, 0x0333),
  },
  {
    id: "strikethrough",
    name: "Strikethrough",
    category: "bold_serif",
    transform: (s) => applyCombining(s, 0x0336),
  },
  {
    id: "overline",
    name: "Overline",
    category: "bold_serif",
    transform: (s) => applyCombining(s, 0x0305),
  },
  {
    id: "bold_underlined",
    name: "Bold Underlined",
    category: "bold_serif",
    transform: (s) => applyCombining(mapRange(s, 0x1d400, 0x1d41a, 0x1d7ce), 0x0332),
  },
  {
    id: "bold_double_underlined",
    name: "Bold Double Line",
    category: "bold_serif",
    transform: (s) => applyCombining(mapRange(s, 0x1d5d4, 0x1d5ee, 0x1d7ec), 0x0333),
  },
  {
    id: "bold_strikethrough",
    name: "Bold Strike",
    category: "bold_serif",
    transform: (s) => applyCombining(mapRange(s, 0x1d5d4, 0x1d5ee, 0x1d7ec), 0x0336),
  },
  {
    id: "italic_underlined",
    name: "Italic Underlined",
    category: "bold_serif",
    transform: (s) =>
      applyCombining(mapRange(s, 0x1d434, 0x1d44e, undefined, { h: 0x210e }), 0x0332),
  },
  {
    id: "small_caps_spaced",
    name: "Small Caps Spaced",
    category: "bold_serif",
    transform: (s) => spaceChars(mapTable(s, SMALL_CAPS_MAP)),
  },
  {
    id: "serif_wide",
    name: "Bold Serif Wide",
    category: "bold_serif",
    transform: (s) => spaceChars(mapRange(s, 0x1d400, 0x1d41a, 0x1d7ce)),
  },
  {
    id: "wavy_underline",
    name: "Wavy Underline",
    category: "bold_serif",
    transform: (s) => applyCombining(s, 0x0330),
  },
  {
    id: "dotted_below",
    name: "Dotted Below",
    category: "bold_serif",
    transform: (s) => applyCombining(s, 0x0324),
  },
  {
    id: "bold_sans_wide",
    name: "Bold Sans Wide",
    category: "bold_serif",
    transform: (s) => spaceChars(mapRange(s, 0x1d5d4, 0x1d5ee, 0x1d7ec)),
  },
  {
    id: "italic_sans_wide",
    name: "Italic Sans Wide",
    category: "bold_serif",
    transform: (s) => spaceChars(mapRange(s, 0x1d608, 0x1d622)),
  },
  {
    id: "bold_italic_serif_underlined",
    name: "Bold Italic Line",
    category: "bold_serif",
    transform: (s) => applyCombining(mapRange(s, 0x1d468, 0x1d482), 0x0332),
  },
  {
    id: "bold_italic_sans_underlined",
    name: "Sans Italic Line",
    category: "bold_serif",
    transform: (s) => applyCombining(mapRange(s, 0x1d63c, 0x1d656), 0x0332),
  },
  {
    id: "sans_overlined",
    name: "Sans Overlined",
    category: "bold_serif",
    transform: (s) => applyCombining(mapRange(s, 0x1d5a0, 0x1d5ba, 0x1d7e2), 0x0305),
  },
  {
    id: "serif_strikethrough",
    name: "Serif Strike",
    category: "bold_serif",
    transform: (s) => applyCombining(mapRange(s, 0x1d400, 0x1d41a, 0x1d7ce), 0x0336),
  },
  {
    id: "small_caps_underlined",
    name: "Small Caps Line",
    category: "bold_serif",
    transform: (s) => applyCombining(mapTable(s, SMALL_CAPS_MAP), 0x0332),
  },
  {
    id: "double_over_under",
    name: "Over & Under",
    category: "bold_serif",
    transform: (s) => applyCombiningPair(s, 0x0305, 0x0332),
  },
  {
    id: "arrow_below",
    name: "Arrow Below",
    category: "bold_serif",
    transform: (s) => applyCombining(s, 0x034e),
  },
  {
    id: "seagull_below",
    name: "Seagull Below",
    category: "bold_serif",
    transform: (s) => applyCombining(s, 0x033c),
  },

  // Script & Gothic
  {
    id: "script_cursive",
    name: "Script Cursive",
    category: "script_gothic",
    transform: (s) =>
      mapRange(s, 0x1d49c, 0x1d4b6, undefined, {
        B: 0x212c, E: 0x2130, F: 0x2131, H: 0x210b, I: 0x2110,
        L: 0x2112, M: 0x2133, R: 0x211b, e: 0x212f, g: 0x210a, o: 0x2134,
      }),
  },
  {
    id: "bold_script",
    name: "Bold Script",
    category: "script_gothic",
    transform: (s) => mapRange(s, 0x1d4d0, 0x1d4ea),
  },
  {
    id: "fraktur_gothic",
    name: "Fraktur Gothic",
    category: "script_gothic",
    transform: (s) =>
      mapRange(s, 0x1d504, 0x1d51e, undefined, {
        C: 0x212d, H: 0x210c, I: 0x2111, R: 0x211c, Z: 0x2128,
      }),
  },
  {
    id: "bold_fraktur",
    name: "Bold Fraktur",
    category: "script_gothic",
    transform: (s) => mapRange(s, 0x1d56c, 0x1d586),
  },
  {
    id: "double_struck",
    name: "Double-Struck",
    category: "script_gothic",
    transform: (s) =>
      mapRange(s, 0x1d538, 0x1d552, 0x1d7d8, {
        C: 0x2102, H: 0x210d, N: 0x2115, P: 0x2119, Q: 0x211a, R: 0x211d, Z: 0x2124,
      }),
  },
  {
    id: "medieval_spaced",
    name: "Medieval Spaced",
    category: "script_gothic",
    transform: (s) => spaceChars(mapRange(s, 0x1d56c, 0x1d586)),
  },
  {
    id: "cursive_underlined",
    name: "Cursive Underlined",
    category: "script_gothic",
    transform: (s) => applyCombining(mapRange(s, 0x1d4d0, 0x1d4ea), 0x0332),
  },
  {
    id: "double_struck_spaced",
    name: "Outline Spaced",
    category: "script_gothic",
    transform: (s) =>
      spaceChars(
        mapRange(s, 0x1d538, 0x1d552, 0x1d7d8, {
          C: 0x2102, H: 0x210d, N: 0x2115, P: 0x2119, Q: 0x211a, R: 0x211d, Z: 0x2124,
        }),
      ),
  },
  {
    id: "runic_faux",
    name: "Runic Nordic",
    category: "script_gothic",
    transform: (s) => mapTable(s, RUNIC_MAP),
  },
  {
    id: "greek_faux",
    name: "Greek Styled",
    category: "script_gothic",
    transform: (s) => mapTable(s, GREEK_FAUX_MAP),
  },
  {
    id: "cyrillic_faux",
    name: "Cyrillic Styled",
    category: "script_gothic",
    transform: (s) => mapTable(s, CYRILLIC_FAUX_MAP),
  },
  {
    id: "cherokee_faux",
    name: "Cherokee Curves",
    category: "script_gothic",
    transform: (s) => mapTable(s, CHEROKEE_FAUX_MAP),
  },
  {
    id: "canadian_faux",
    name: "Geometric Tribal",
    category: "script_gothic",
    transform: (s) => mapTable(s, CANADIAN_FAUX_MAP),
  },
  {
    id: "script_spaced",
    name: "Script Spaced",
    category: "script_gothic",
    transform: (s) =>
      spaceChars(
        mapRange(s, 0x1d49c, 0x1d4b6, undefined, {
          B: 0x212c, E: 0x2130, F: 0x2131, H: 0x210b, I: 0x2110,
          L: 0x2112, M: 0x2133, R: 0x211b, e: 0x212f, g: 0x210a, o: 0x2134,
        }),
      ),
  },
  {
    id: "bold_script_spaced",
    name: "Bold Script Wide",
    category: "script_gothic",
    transform: (s) => spaceChars(mapRange(s, 0x1d4d0, 0x1d4ea)),
  },
  {
    id: "fraktur_underlined",
    name: "Fraktur Underlined",
    category: "script_gothic",
    transform: (s) =>
      applyCombining(
        mapRange(s, 0x1d504, 0x1d51e, undefined, {
          C: 0x212d, H: 0x210c, I: 0x2111, R: 0x211c, Z: 0x2128,
        }),
        0x0332,
      ),
  },
  {
    id: "bold_fraktur_overlined",
    name: "Gothic Overlined",
    category: "script_gothic",
    transform: (s) => applyCombining(mapRange(s, 0x1d56c, 0x1d586), 0x0305),
  },
  {
    id: "double_struck_underlined",
    name: "Outline Underlined",
    category: "script_gothic",
    transform: (s) =>
      applyCombining(
        mapRange(s, 0x1d538, 0x1d552, 0x1d7d8, {
          C: 0x2102, H: 0x210d, N: 0x2115, P: 0x2119, Q: 0x211a, R: 0x211d, Z: 0x2124,
        }),
        0x0332,
      ),
  },
  {
    id: "ancient_latin",
    name: "Ancient Latin",
    category: "script_gothic",
    transform: (s) => mapTable(s, ANCIENT_LATIN_MAP),
  },
  {
    id: "coptic_faux",
    name: "Coptic Script",
    category: "script_gothic",
    transform: (s) => mapTable(s, COPTIC_FAUX_MAP),
  },
  {
    id: "lisu_faux",
    name: "Lisu Geometric",
    category: "script_gothic",
    transform: (s) => mapTable(s, LISU_FAUX_MAP),
  },
  {
    id: "tai_le_faux",
    name: "Tai Le Angular",
    category: "script_gothic",
    transform: (s) => mapTable(s, TAI_LE_FAUX_MAP),
  },
  {
    id: "accented_royal",
    name: "Royal Accented",
    category: "script_gothic",
    transform: (s) => mapTable(s, ACCENTED_ROYAL_MAP),
  },

  // Mono & Tech
  {
    id: "monospace",
    name: "Monospace",
    category: "mono_tech",
    transform: (s) => mapRange(s, 0x1d670, 0x1d68a, 0x1d7f6),
  },
  {
    id: "fullwidth",
    name: "Fullwidth",
    category: "mono_tech",
    transform: toFullwidth,
  },
  {
    id: "superscript",
    name: "Superscript",
    category: "mono_tech",
    transform: (s) => mapTable(s, SUPERSCRIPT_MAP),
  },
  {
    id: "subscript",
    name: "Subscript",
    category: "mono_tech",
    transform: (s) => mapTable(s, SUBSCRIPT_MAP),
  },
  {
    id: "upside_down",
    name: "Upside Down",
    category: "mono_tech",
    transform: toUpsideDown,
  },
  {
    id: "slash_through",
    name: "Slash Through",
    category: "mono_tech",
    transform: (s) => applyCombining(s, 0x0338),
  },
  {
    id: "leet_tech",
    name: "Leet Tech",
    category: "mono_tech",
    transform: toLeet,
  },
  {
    id: "glitch_soft",
    name: "Glitch Soft",
    category: "mono_tech",
    transform: toGlitchSoft,
  },
  {
    id: "mono_spaced",
    name: "Monospace Wide",
    category: "mono_tech",
    transform: (s) => spaceChars(mapRange(s, 0x1d670, 0x1d68a, 0x1d7f6)),
  },
  {
    id: "mono_underlined",
    name: "Mono Underlined",
    category: "mono_tech",
    transform: (s) => applyCombining(mapRange(s, 0x1d670, 0x1d68a, 0x1d7f6), 0x0332),
  },
  {
    id: "vaporwave_caps",
    name: "Vaporwave Caps",
    category: "mono_tech",
    transform: (s) => toFullwidth(s.toUpperCase()),
  },
  {
    id: "glitch_heavy",
    name: "Glitch Heavy",
    category: "mono_tech",
    transform: toGlitchHeavy,
  },
  {
    id: "bridge_above",
    name: "Bridge Above",
    category: "mono_tech",
    transform: (s) => applyCombining(s, 0x0346),
  },
  {
    id: "x_overlay",
    name: "X Overlay",
    category: "mono_tech",
    transform: (s) => applyCombining(s, 0x033d),
  },
  {
    id: "hacker_code",
    name: "Inline Code",
    category: "mono_tech",
    transform: (s) =>
      s
        .split(/\r?\n/)
        .map((line) => (line.trim() ? `\`${mapRange(line, 0x1d670, 0x1d68a, 0x1d7f6)}\`` : ""))
        .join("\n"),
  },
  {
    id: "mono_strikethrough",
    name: "Mono Strike",
    category: "mono_tech",
    transform: (s) => applyCombining(mapRange(s, 0x1d670, 0x1d68a, 0x1d7f6), 0x0336),
  },
  {
    id: "mono_overlined",
    name: "Mono Overlined",
    category: "mono_tech",
    transform: (s) => applyCombining(mapRange(s, 0x1d670, 0x1d68a, 0x1d7f6), 0x0305),
  },
  {
    id: "fullwidth_spaced",
    name: "Fullwidth Spaced",
    category: "mono_tech",
    transform: (s) => spaceChars(toFullwidth(s)),
  },
  {
    id: "xml_tags",
    name: "XML Tag Lines",
    category: "mono_tech",
    transform: (s) =>
      s
        .split(/\r?\n/)
        .map((line) => (line.trim() ? `<${line.trim()} />` : ""))
        .join("\n"),
  },
  {
    id: "camel_mono",
    name: "Mono camelCase",
    category: "mono_tech",
    transform: (s) => toCaseMono(s, "camel"),
  },
  {
    id: "snake_mono",
    name: "Mono snake_case",
    category: "mono_tech",
    transform: (s) => toCaseMono(s, "snake"),
  },
  {
    id: "kebab_mono",
    name: "Mono kebab-case",
    category: "mono_tech",
    transform: (s) => toCaseMono(s, "kebab"),
  },
  {
    id: "asterisk_above",
    name: "Asterisk Above",
    category: "mono_tech",
    transform: (s) => applyCombining(s, 0x20f0),
  },
  {
    id: "lightning_above",
    name: "Zigzag Above",
    category: "mono_tech",
    transform: (s) => applyCombining(s, 0x035b),
  },
  {
    id: "macron_boxed",
    name: "Macron Frame",
    category: "mono_tech",
    transform: (s) => applyCombiningPair(s, 0x0304, 0x0331),
  },

  // Boxed & Fun
  {
    id: "circled",
    name: "Circled",
    category: "boxed_fun",
    transform: toCircled,
  },
  {
    id: "negative_circled",
    name: "Negative Circled",
    category: "boxed_fun",
    transform: toNegativeCircled,
  },
  {
    id: "squared",
    name: "Squared",
    category: "boxed_fun",
    transform: toSquared,
  },
  {
    id: "negative_squared",
    name: "Negative Squared",
    category: "boxed_fun",
    transform: toNegativeSquared,
  },
  {
    id: "spaced_aesthetic",
    name: "Spaced Aesthetic",
    category: "boxed_fun",
    transform: (s) => Array.from(s).join(" "),
  },
  {
    id: "reversed",
    name: "Reversed",
    category: "boxed_fun",
    transform: (s) => Array.from(s).reverse().join(""),
  },
  {
    id: "parenthesized",
    name: "Parenthesized",
    category: "boxed_fun",
    transform: toParenthesized,
  },
  {
    id: "bracketed",
    name: "Bracketed",
    category: "boxed_fun",
    transform: toBracketed,
  },
  {
    id: "angle_framed",
    name: "Angle Framed",
    category: "boxed_fun",
    transform: toAngleFramed,
  },
  {
    id: "mirror_pair",
    name: "Mirror Pair",
    category: "boxed_fun",
    transform: toMirrorPair,
  },
  {
    id: "curly_braced",
    name: "Curly Braced",
    category: "boxed_fun",
    transform: toCurlyBraced,
  },
  {
    id: "corner_bracketed",
    name: "Corner Brackets",
    category: "boxed_fun",
    transform: (s) => wrapLines(s, 0x300c, 0x300d),
  },
  {
    id: "lenticular_framed",
    name: "Lenticular Frame",
    category: "boxed_fun",
    transform: (s) => wrapLines(s, 0x3010, 0x3011),
  },
  {
    id: "guillemet_framed",
    name: "Guillemet Quotes",
    category: "boxed_fun",
    transform: (s) => wrapLines(s, 0x00ab, 0x00bb),
  },
  {
    id: "bubble_spaced",
    name: "Bubble Spaced",
    category: "boxed_fun",
    transform: (s) => spaceChars(toCircled(s)),
  },
  {
    id: "regional_blocks",
    name: "Regional Blocks",
    category: "boxed_fun",
    transform: toRegionalBlocks,
  },
  {
    id: "zigzag_case",
    name: "Zigzag Styled",
    category: "boxed_fun",
    transform: toZigzagCase,
  },
  {
    id: "double_bracketed",
    name: "Double Brackets",
    category: "boxed_fun",
    transform: (s) => wrapLines(s, 0x301a, 0x301b),
  },
  {
    id: "tortoise_framed",
    name: "Tortoise Shell",
    category: "boxed_fun",
    transform: (s) => wrapLines(s, 0x3014, 0x3015),
  },
  {
    id: "white_lenticular",
    name: "White Lenticular",
    category: "boxed_fun",
    transform: (s) => wrapLines(s, 0x3016, 0x3017),
  },
  {
    id: "double_angle_cjk",
    name: "Book Title Frame",
    category: "boxed_fun",
    transform: (s) => wrapLines(s, 0x300a, 0x300b),
  },
  {
    id: "white_corner_bracket",
    name: "Hollow Corners",
    category: "boxed_fun",
    transform: (s) => wrapLines(s, 0x300e, 0x300f),
  },
  {
    id: "circled_words",
    name: "Dark Bubble Wide",
    category: "boxed_fun",
    transform: (s) => spaceChars(toNegativeCircled(s)),
  },
  {
    id: "squared_spaced",
    name: "Squared Spaced",
    category: "boxed_fun",
    transform: (s) => spaceChars(toSquared(s)),
  },
  {
    id: "neg_squared_spaced",
    name: "Filled Box Wide",
    category: "boxed_fun",
    transform: (s) => spaceChars(toNegativeSquared(s)),
  },
  {
    id: "slash_spaced",
    name: "Slash Separated",
    category: "boxed_fun",
    transform: (s) =>
      s
        .split(/\r?\n/)
        .map((line) => Array.from(line.trim()).join("/"))
        .join("\n"),
  },
  {
    id: "tilde_wrapped",
    name: "Tilde Banner",
    category: "boxed_fun",
    transform: (s) =>
      s
        .split(/\r?\n/)
        .map((line) => (line.trim() ? `~~~ ${line.trim()} ~~~` : ""))
        .join("\n"),
  },

  // Text Art (Multi-line)
  {
    id: "big_block_banner",
    name: "Big Block Banner",
    category: "text_art",
    multiline: true,
    transform: toBlockBanner,
  },
  {
    id: "rounded_box_art",
    name: "Rounded Box Art",
    category: "text_art",
    multiline: true,
    transform: (s) => buildBoxArt(s, 0x256d, 0x2500, 0x256e, 0x2502, 0x2570, 0x256f),
  },
  {
    id: "double_frame_art",
    name: "Double Frame Art",
    category: "text_art",
    multiline: true,
    transform: (s) => buildBoxArt(s, 0x2554, 0x2550, 0x2557, 0x2551, 0x255a, 0x255d),
  },
  {
    id: "heavy_frame_art",
    name: "Heavy Frame Art",
    category: "text_art",
    multiline: true,
    transform: (s) => buildBoxArt(s, 0x250f, 0x2501, 0x2513, 0x2503, 0x2517, 0x251b),
  },
  {
    id: "shadow_box_art",
    name: "Shadow Box Art",
    category: "text_art",
    multiline: true,
    transform: (s) => buildBoxArt(s, 0x250c, 0x2500, 0x2510, 0x2502, 0x2514, 0x2518, 0x2592),
  },
  {
    id: "developer_comment",
    name: "Developer Comment",
    category: "text_art",
    multiline: true,
    transform: toDeveloperComment,
  },
  {
    id: "vertical_stack",
    name: "Vertical Stack",
    category: "text_art",
    multiline: true,
    transform: toVerticalStack,
  },
  {
    id: "staircase_art",
    name: "Staircase Art",
    category: "text_art",
    multiline: true,
    transform: toStaircaseArt,
  },
  {
    id: "wave_art",
    name: "Wave Art",
    category: "text_art",
    multiline: true,
    transform: toWaveArt,
  },
  {
    id: "shade_block_banner",
    name: "Shade Block Banner",
    category: "text_art",
    multiline: true,
    transform: (s) => toGlyphBlockBanner(s, 0x2593),
  },
  {
    id: "hollow_block_banner",
    name: "Hollow Block Banner",
    category: "text_art",
    multiline: true,
    transform: (s) => toGlyphBlockBanner(s, 0x25a1),
  },
  {
    id: "dashed_box_art",
    name: "Dashed Box Art",
    category: "text_art",
    multiline: true,
    transform: (s) => buildBoxArt(s, 0x250c, 0x2504, 0x2510, 0x2506, 0x2514, 0x2518),
  },
  {
    id: "terminal_window_art",
    name: "Terminal Window Art",
    category: "text_art",
    multiline: true,
    transform: toTerminalWindowArt,
  },
  {
    id: "ribbon_banner_art",
    name: "Ribbon Banner Art",
    category: "text_art",
    multiline: true,
    transform: toRibbonBannerArt,
  },
  {
    id: "pyramid_art",
    name: "Pyramid Art",
    category: "text_art",
    multiline: true,
    transform: toPyramidArt,
  },
  {
    id: "medium_shade_banner",
    name: "Medium Shade Banner",
    category: "text_art",
    multiline: true,
    transform: (s) => toGlyphBlockBanner(s, 0x2592),
  },
  {
    id: "light_shade_banner",
    name: "Light Shade Banner",
    category: "text_art",
    multiline: true,
    transform: (s) => toGlyphBlockBanner(s, 0x2591),
  },
  {
    id: "hash_ascii_banner",
    name: "Hash ASCII Banner",
    category: "text_art",
    multiline: true,
    transform: (s) => toGlyphBlockBanner(s, 0x0023),
  },
  {
    id: "star_ascii_banner",
    name: "Star ASCII Banner",
    category: "text_art",
    multiline: true,
    transform: (s) => toGlyphBlockBanner(s, 0x002a),
  },
  {
    id: "plus_border_art",
    name: "ASCII Plus Frame",
    category: "text_art",
    multiline: true,
    transform: (s) => toDelimitedBoxArt(s, "+", "-", "|"),
  },
  {
    id: "star_border_art",
    name: "Star Plaque Art",
    category: "text_art",
    multiline: true,
    transform: (s) => toDelimitedBoxArt(s, "*", "*", "*"),
  },
  {
    id: "double_shadow_box",
    name: "Double Shadow Box",
    category: "text_art",
    multiline: true,
    transform: (s) => buildBoxArt(s, 0x2554, 0x2550, 0x2557, 0x2551, 0x255a, 0x255d, 0x2593),
  },
  {
    id: "markdown_quote_art",
    name: "Bold Quote Block",
    category: "text_art",
    multiline: true,
    transform: (s) =>
      (s || "Arise Ability")
        .split(/\r?\n/)
        .map((line) => `> ${mapRange(line, 0x1d400, 0x1d41a, 0x1d7ce)}`)
        .join("\n"),
  },
  {
    id: "code_fence_art",
    name: "Fenced Code Block",
    category: "text_art",
    multiline: true,
    transform: (s) =>
      `\`\`\`text\n${mapRange(s || "Arise Ability", 0x1d670, 0x1d68a, 0x1d7f6)}\n\`\`\``,
  },
  {
    id: "diagonal_mirror_art",
    name: "Diamond Echo Art",
    category: "text_art",
    multiline: true,
    transform: toDiagonalMirrorArt,
  },
];

export function computeTextMetrics(text: string): TextMetrics {
  const chars = Array.from(text).length;
  const charsNoSpaces = Array.from(text.replace(/\s/g, "")).length;
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const lines = text ? text.split(/\r?\n/).length : 0;
  const bytes = new TextEncoder().encode(text).length;
  const seconds = Math.ceil((words / 200) * 60);
  const readTimeLabel =
    words === 0
      ? "0 sec"
      : seconds < 60
        ? `${seconds} sec`
        : `${Math.ceil(seconds / 60)} min`;

  return { chars, charsNoSpaces, words, lines, bytes, readTimeLabel };
}
