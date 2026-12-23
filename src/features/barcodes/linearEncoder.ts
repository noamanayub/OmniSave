import type { LinearBarcodeFormat } from "./barcodeTypes";

export interface LinearModule {
  dark: boolean;
  guard: boolean;
}

export interface LinearEncodedResult {
  valid: boolean;
  error?: string;
  format: LinearBarcodeFormat;
  displayText: string;
  modules: LinearModule[];
}

function pushPattern(out: LinearModule[], pattern: string, guard = false): void {
  for (let i = 0; i < pattern.length; i += 1) {
    out.push({ dark: pattern[i] === "1", guard });
  }
}

function pushWidths(out: LinearModule[], widths: string, guard = false): void {
  for (let i = 0; i < widths.length; i += 1) {
    const count = widths.charCodeAt(i) - 48;
    const dark = i % 2 === 0;
    for (let j = 0; j < count; j += 1) {
      out.push({ dark, guard });
    }
  }
}

// Complete Code 128 bar/space width patterns (indices 0..106)
const CODE128_PATTERNS: string[] = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312",
  "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222",
  "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131",
  "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321",
  "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121",
  "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321",
  "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224",
  "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112",
  "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113",
  "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412",
  "211214", "211232", "2331112",
];

function encodeCode128(raw: string): LinearEncodedResult {
  if (!raw.length) {
    return { valid: false, error: "Enter text or numbers to encode as CODE 128.", format: "CODE128", displayText: "", modules: [] };
  }
  const codes: number[] = [104]; // Start B
  let checksum = 104;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw.charCodeAt(i);
    if (ch < 32 || ch > 126) {
      return {
        valid: false,
        error: "CODE 128 (Set B) accepts printable ASCII characters only.",
        format: "CODE128",
        displayText: raw,
        modules: [],
      };
    }
    const val = ch - 32;
    codes.push(val);
    checksum += val * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop

  const modules: LinearModule[] = [];
  for (let i = 0; i < codes.length; i += 1) {
    const isGuard = i === 0 || i === codes.length - 1;
    pushWidths(modules, CODE128_PATTERNS[codes[i]], isGuard);
  }
  return { valid: true, format: "CODE128", displayText: raw, modules };
}

const EAN_L: string[] = [
  "0001101", "0011001", "0010011", "0111101", "0100011",
  "0110001", "0101111", "0111011", "0110111", "0001011",
];
const EAN_G: string[] = [
  "0100111", "0110011", "0011011", "0100001", "0011101",
  "0111001", "0000101", "0010001", "0001001", "0010111",
];
const EAN_R: string[] = [
  "1110010", "1100110", "1101100", "1000010", "1011100",
  "1001110", "1010000", "1000100", "1001000", "1110100",
];
const EAN13_PARITY: string[] = [
  "LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG",
  "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL",
];

function computeEanCheckDigit(digits: string): number {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    const digit = digits.charCodeAt(digits.length - 1 - i) - 48;
    sum += i % 2 === 0 ? digit * 3 : digit;
  }
  return (10 - (sum % 10)) % 10;
}

function encodeEan13(raw: string): LinearEncodedResult {
  const digits = raw.replace(/\s+/g, "");
  if (!/^\d{12,13}$/.test(digits)) {
    return {
      valid: false,
      error: "EAN-13 requires 12 digits (auto checksum) or 13 digits.",
      format: "EAN13",
      displayText: digits,
      modules: [],
    };
  }
  const expected = computeEanCheckDigit(digits.slice(0, 12));
  const full = digits.length === 12 ? `${digits}${expected}` : digits;
  if (Number(full[12]) !== expected) {
    return {
      valid: false,
      error: `Invalid EAN-13 check digit. Expected ${expected} as the 13th digit.`,
      format: "EAN13",
      displayText: full,
      modules: [],
    };
  }

  const parity = EAN13_PARITY[Number(full[0])];
  const modules: LinearModule[] = [];
  pushPattern(modules, "101", true);
  for (let i = 1; i <= 6; i += 1) {
    const d = Number(full[i]);
    pushPattern(modules, parity[i - 1] === "L" ? EAN_L[d] : EAN_G[d], false);
  }
  pushPattern(modules, "01010", true);
  for (let i = 7; i <= 12; i += 1) {
    pushPattern(modules, EAN_R[Number(full[i])], false);
  }
  pushPattern(modules, "101", true);

  return { valid: true, format: "EAN13", displayText: full, modules };
}

function encodeEan8(raw: string): LinearEncodedResult {
  const digits = raw.replace(/\s+/g, "");
  if (!/^\d{7,8}$/.test(digits)) {
    return {
      valid: false,
      error: "EAN-8 requires 7 digits (auto checksum) or 8 digits.",
      format: "EAN8",
      displayText: digits,
      modules: [],
    };
  }
  const expected = computeEanCheckDigit(digits.slice(0, 7));
  const full = digits.length === 7 ? `${digits}${expected}` : digits;
  if (Number(full[7]) !== expected) {
    return {
      valid: false,
      error: `Invalid EAN-8 check digit. Expected ${expected} as the 8th digit.`,
      format: "EAN8",
      displayText: full,
      modules: [],
    };
  }

  const modules: LinearModule[] = [];
  pushPattern(modules, "101", true);
  for (let i = 0; i < 4; i += 1) {
    pushPattern(modules, EAN_L[Number(full[i])], false);
  }
  pushPattern(modules, "01010", true);
  for (let i = 4; i < 8; i += 1) {
    pushPattern(modules, EAN_R[Number(full[i])], false);
  }
  pushPattern(modules, "101", true);

  return { valid: true, format: "EAN8", displayText: full, modules };
}

function encodeUpca(raw: string): LinearEncodedResult {
  const digits = raw.replace(/\s+/g, "");
  if (!/^\d{11,12}$/.test(digits)) {
    return {
      valid: false,
      error: "UPC-A requires 11 digits (auto checksum) or 12 digits.",
      format: "UPCA",
      displayText: digits,
      modules: [],
    };
  }
  const expected = computeEanCheckDigit(digits.slice(0, 11));
  const full = digits.length === 11 ? `${digits}${expected}` : digits;
  if (Number(full[11]) !== expected) {
    return {
      valid: false,
      error: `Invalid UPC-A check digit. Expected ${expected} as the 12th digit.`,
      format: "UPCA",
      displayText: full,
      modules: [],
    };
  }

  const modules: LinearModule[] = [];
  pushPattern(modules, "101", true);
  for (let i = 0; i < 6; i += 1) {
    pushPattern(modules, EAN_L[Number(full[i])], i === 0);
  }
  pushPattern(modules, "01010", true);
  for (let i = 6; i < 12; i += 1) {
    pushPattern(modules, EAN_R[Number(full[i])], i === 11);
  }
  pushPattern(modules, "101", true);

  return { valid: true, format: "UPCA", displayText: full, modules };
}

const CODE39_MAP: Record<string, string> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn", "A": "wnnnnwnnw", "B": "nnwnnwnnw",
  "C": "wnwnnwnnn", "D": "nnnnwwnnw", "E": "wnnnwwnnn", "F": "nnwnwwnnn",
  "G": "nnnnnwwnw", "H": "wnnnnwwnn", "I": "nnwnnwwnn", "J": "nnnnwwwnn",
  "K": "wnnnnnnww", "L": "nnwnnnnww", "M": "wnwnnnnwn", "N": "nnnnwnnww",
  "O": "wnnnwnnwn", "P": "nnwnwnnwn", "Q": "nnnnnnwww", "R": "wnnnnnwwn",
  "S": "nnwnnnwwn", "T": "nnnnwnwwn", "U": "wwnnnnnnw", "V": "nwwnnnnnw",
  "W": "wwwnnnnnn", "X": "nwnnwnnnw", "Y": "wwnnwnnnn", "Z": "nwwnwnnnn",
  "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "$": "nwnwnwnnn",
  "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn", "*": "nwnnwnwnn",
};

function encodeCode39(raw: string): LinearEncodedResult {
  const cleaned = raw.trim().toUpperCase().replace(/^\*|\*$/g, "");
  if (!cleaned) {
    return { valid: false, error: "Enter text to encode as CODE 39.", format: "CODE39", displayText: "", modules: [] };
  }
  for (const ch of cleaned) {
    if (!CODE39_MAP[ch] || ch === "*") {
      return {
        valid: false,
        error: `Unsupported CODE 39 character "${ch}". Use A-Z, 0-9, space, or - . $ / + %.`,
        format: "CODE39",
        displayText: cleaned,
        modules: [],
      };
    }
  }

  const full = `*${cleaned}*`;
  const modules: LinearModule[] = [];
  for (let i = 0; i < full.length; i += 1) {
    const pattern = CODE39_MAP[full[i]];
    const isGuard = i === 0 || i === full.length - 1;
    for (let j = 0; j < pattern.length; j += 1) {
      const dark = j % 2 === 0;
      const width = pattern[j] === "w" ? 3 : 1;
      for (let w = 0; w < width; w += 1) {
        modules.push({ dark, guard: isGuard });
      }
    }
    if (i < full.length - 1) {
      modules.push({ dark: false, guard: false });
    }
  }
  return { valid: true, format: "CODE39", displayText: cleaned, modules };
}

const ITF_MAP: string[] = [
  "nnwwn", "wnnnw", "nwnnw", "wwnnn", "nnwnw",
  "wnwnn", "nwwnn", "nnnww", "wnnwn", "nwnwn",
];

function encodeItf14(raw: string): LinearEncodedResult {
  let digits = raw.replace(/\s+/g, "");
  if (!/^\d+$/.test(digits)) {
    return { valid: false, error: "ITF-14 accepts numeric digits (0-9) only.", format: "ITF14", displayText: digits, modules: [] };
  }
  if (digits.length === 13) {
    digits = `${digits}${computeEanCheckDigit(digits)}`;
  } else if (digits.length === 14) {
    const expected = computeEanCheckDigit(digits.slice(0, 13));
    if (Number(digits[13]) !== expected) {
      return {
        valid: false,
        error: `Invalid ITF-14 check digit. Expected ${expected} as the 14th digit.`,
        format: "ITF14",
        displayText: digits,
        modules: [],
      };
    }
  } else if (digits.length % 2 === 1) {
    digits = `0${digits}`;
  }

  const modules: LinearModule[] = [];
  pushPattern(modules, "1010", true);
  for (let i = 0; i < digits.length; i += 2) {
    const bars = ITF_MAP[Number(digits[i])];
    const spaces = ITF_MAP[Number(digits[i + 1])];
    for (let j = 0; j < 5; j += 1) {
      const bw = bars[j] === "w" ? 3 : 1;
      const sw = spaces[j] === "w" ? 3 : 1;
      for (let b = 0; b < bw; b += 1) modules.push({ dark: true, guard: false });
      for (let s = 0; s < sw; s += 1) modules.push({ dark: false, guard: false });
    }
  }
  pushPattern(modules, "11101", true);
  return { valid: true, format: "ITF14", displayText: digits, modules };
}

const CODABAR_MAP: Record<string, string> = {
  "0": "101010011", "1": "101011001", "2": "101001011", "3": "110010101",
  "4": "101101001", "5": "110101001", "6": "100101011", "7": "100101101",
  "8": "100110101", "9": "110100101", "-": "101001101", "$": "101100101",
  ":": "1101011011", "/": "1101101011", ".": "1101101101", "+": "1011011011",
  "A": "1011001001", "B": "1001001011", "C": "1010010011", "D": "1010011001",
};

function encodeCodabar(raw: string): LinearEncodedResult {
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) {
    return { valid: false, error: "Enter digits or Codabar symbols to encode.", format: "CODABAR", displayText: "", modules: [] };
  }
  const hasStart = /^[A-D]/.test(cleaned);
  const hasStop = /[A-D]$/.test(cleaned);
  const full = `${hasStart ? "" : "A"}${cleaned}${hasStop ? "" : "A"}`;
  for (const ch of full) {
    if (!CODABAR_MAP[ch]) {
      return {
        valid: false,
        error: `Unsupported Codabar character "${ch}". Use 0-9 or - $ : / . +.`,
        format: "CODABAR",
        displayText: cleaned,
        modules: [],
      };
    }
  }

  const modules: LinearModule[] = [];
  for (let i = 0; i < full.length; i += 1) {
    const isGuard = i === 0 || i === full.length - 1;
    pushPattern(modules, CODABAR_MAP[full[i]], isGuard);
    if (i < full.length - 1) {
      modules.push({ dark: false, guard: false });
    }
  }
  return { valid: true, format: "CODABAR", displayText: cleaned, modules };
}

function computeLuhnCheckDigit(digits: string): number {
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

function encodeMsi(raw: string): LinearEncodedResult {
  const digits = raw.replace(/\s+/g, "");
  if (!/^\d+$/.test(digits)) {
    return {
      valid: false,
      error: "MSI Plessey accepts numeric digits (0-9) only.",
      format: "MSI",
      displayText: digits,
      modules: [],
    };
  }
  const check = computeLuhnCheckDigit(digits);
  const full = `${digits}${check}`;
  const modules: LinearModule[] = [];
  pushPattern(modules, "110", true);
  for (let i = 0; i < full.length; i += 1) {
    const bits = Number(full[i]).toString(2).padStart(4, "0");
    for (let b = 0; b < 4; b += 1) {
      pushPattern(modules, bits[b] === "1" ? "110" : "100", false);
    }
  }
  pushPattern(modules, "1001", true);
  return { valid: true, format: "MSI", displayText: full, modules };
}

function encodePharmacode(raw: string): LinearEncodedResult {
  const cleaned = raw.trim();
  if (!/^\d+$/.test(cleaned)) {
    return {
      valid: false,
      error: "Pharmacode requires an integer between 3 and 131070.",
      format: "PHARMACODE",
      displayText: cleaned,
      modules: [],
    };
  }
  let n = Number(cleaned);
  if (!Number.isInteger(n) || n < 3 || n > 131070) {
    return {
      valid: false,
      error: "Pharmacode value must be between 3 and 131070.",
      format: "PHARMACODE",
      displayText: cleaned,
      modules: [],
    };
  }
  const bars: string[] = [];
  while (n > 0) {
    if (n % 2 === 0) {
      bars.push("111");
      n = (n - 2) / 2;
    } else {
      bars.push("1");
      n = (n - 1) / 2;
    }
  }
  bars.reverse();
  const modules: LinearModule[] = [];
  for (let i = 0; i < bars.length; i += 1) {
    pushPattern(modules, bars[i], false);
    if (i < bars.length - 1) {
      pushPattern(modules, "00", false);
    }
  }
  return { valid: true, format: "PHARMACODE", displayText: String(Number(cleaned)), modules };
}

export function encodeLinearBarcode(
  format: LinearBarcodeFormat,
  value: string,
): LinearEncodedResult {
  switch (format) {
    case "CODE128":
      return encodeCode128(value);
    case "EAN13":
      return encodeEan13(value);
    case "EAN8":
      return encodeEan8(value);
    case "UPCA":
      return encodeUpca(value);
    case "CODE39":
      return encodeCode39(value);
    case "ITF14":
      return encodeItf14(value);
    case "CODABAR":
      return encodeCodabar(value);
    case "MSI":
      return encodeMsi(value);
    case "PHARMACODE":
      return encodePharmacode(value);
  }
}
