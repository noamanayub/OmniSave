export type TextToolTab = "case" | "clean" | "convert" | "analyze";

function splitWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

// Case & Format
export const toUpperCase = (s: string) => s.toUpperCase();
export const toLowerCase = (s: string) => s.toLowerCase();
export const toTitleCase = (s: string) =>
  s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
export const toSentenceCase = (s: string) =>
  s.toLowerCase().replace(/(^\s*[a-z]|[.!?]\s+[a-z])/g, (m) => m.toUpperCase());
export const toCamelCase = (s: string) => {
  const parts = splitWords(s).map((w) => w.toLowerCase());
  return parts
    .map((w, i) => (i === 0 ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join("");
};
export const toPascalCase = (s: string) =>
  splitWords(s)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join("");
export const toSnakeCase = (s: string) =>
  splitWords(s).map((w) => w.toLowerCase()).join("_");
export const toKebabCase = (s: string) =>
  splitWords(s).map((w) => w.toLowerCase()).join("-");
export const toConstantCase = (s: string) =>
  splitWords(s).map((w) => w.toUpperCase()).join("_");
export const toAlternatingCase = (s: string) => {
  let idx = 0;
  return Array.from(s)
    .map((ch) => {
      if (/[a-zA-Z]/.test(ch)) {
        const res = idx % 2 === 0 ? ch.toLowerCase() : ch.toUpperCase();
        idx += 1;
        return res;
      }
      return ch;
    })
    .join("");
};
export const reverseText = (s: string) => Array.from(s).reverse().join("");
export const reverseWords = (s: string) =>
  s
    .split(/\r?\n/)
    .map((line) => line.split(/(\s+)/).reverse().join(""))
    .join("\n");

// Clean & Sort
export const trimExtraSpaces = (s: string) =>
  s
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/[ \t]+/g, " "))
    .join("\n");
export const removeEmptyLines = (s: string) =>
  s
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .join("\n");
export const deduplicateLines = (s: string) => {
  const seen = new Set<string>();
  return s
    .split(/\r?\n/)
    .filter((line) => {
      if (seen.has(line)) return false;
      seen.add(line);
      return true;
    })
    .join("\n");
};
export const sortLinesAsc = (s: string) =>
  s.split(/\r?\n/).sort((a, b) => a.localeCompare(b)).join("\n");
export const sortLinesDesc = (s: string) =>
  s.split(/\r?\n/).sort((a, b) => b.localeCompare(a)).join("\n");
export const sortLinesByLength = (s: string) =>
  s.split(/\r?\n/).sort((a, b) => a.length - b.length).join("\n");
export const reverseLines = (s: string) => s.split(/\r?\n/).reverse().join("\n");
export const numberLines = (s: string) =>
  s
    .split(/\r?\n/)
    .map((line, i) => `${i + 1}. ${line}`)
    .join("\n");
export const stripHtmlTags = (s: string) => s.replace(/<[^>]*>/g, "");
export const extractUrls = (s: string) => {
  const matches = s.match(/https?:\/\/[^\s<>()"']+/gi) ?? [];
  return Array.from(new Set(matches)).join("\n");
};
export const extractEmails = (s: string) => {
  const matches = s.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? [];
  return Array.from(new Set(matches)).join("\n");
};
export const stripInvisibleUnicode = (s: string) =>
  s
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g, "")
    .replace(/[\u00A0\u2009\u202F]/g, " ");

// Encode & Convert (UTF-8 safe)
export function encodeBase64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function decodeBase64(s: string): string {
  const clean = s.replace(/\s+/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export const encodeUrl = (s: string) => encodeURIComponent(s);
export const decodeUrl = (s: string) => decodeURIComponent(s);

export const encodeHtmlEntities = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const decodeHtmlEntities = (s: string) =>
  s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

export const formatJson = (s: string) => JSON.stringify(JSON.parse(s), null, 2);
export const minifyJson = (s: string) => JSON.stringify(JSON.parse(s));

export function encodeBinary(s: string): string {
  const bytes = new TextEncoder().encode(s);
  return Array.from(bytes, (b) => b.toString(2).padStart(8, "0")).join(" ");
}

export function decodeBinary(s: string): string {
  const parts = s.trim().split(/\s+/).filter(Boolean);
  const bytes = new Uint8Array(new ArrayBuffer(parts.length));
  for (let i = 0; i < parts.length; i += 1) {
    if (!/^[01]{1,8}$/.test(parts[i])) {
      throw new Error("Input must contain space-separated 8-bit binary groups.");
    }
    bytes[i] = parseInt(parts[i], 2);
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export function encodeHex(s: string): string {
  const bytes = new TextEncoder().encode(s);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(" ");
}

export function decodeHex(s: string): string {
  const clean = s.replace(/\s+/g, "");
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error("Input must be valid hexadecimal pairs (for example: 48 69).");
  }
  const bytes = new Uint8Array(new ArrayBuffer(clean.length / 2));
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

const MORSE_ENCODE: Record<string, string> = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.",
  H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.",
  O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-",
  V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  "0": "-----", "1": ".----", "2": "..---", "3": "...--", "4": "....-",
  "5": ".....", "6": "-....", "7": "--...", "8": "---..", "9": "----.",
  ".": ".-.-.-", ",": "--..--", "?": "..--..", "!": "-.-.--", "/": "-..-.",
  "@": ".--.-.", "-": "-....-",
};

const MORSE_DECODE: Record<string, string> = Object.fromEntries(
  Object.entries(MORSE_ENCODE).map(([k, v]) => [v, k]),
);

export function encodeMorse(s: string): string {
  return s
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      Array.from(word)
        .map((ch) => MORSE_ENCODE[ch] ?? ch)
        .join(" "),
    )
    .join(" / ");
}

export function decodeMorse(s: string): string {
  return s
    .trim()
    .split(/\s*\/\s*/)
    .map((word) =>
      word
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((sym) => MORSE_DECODE[sym] ?? sym)
        .join(""),
    )
    .join(" ");
}

// Analyze & Find
export function findAndReplace(
  text: string,
  query: string,
  replacement: string,
  options: { caseSensitive: boolean; useRegex: boolean },
): { output: string; count: number; error?: string } {
  if (!query) return { output: text, count: 0 };
  try {
    const flags = options.caseSensitive ? "g" : "gi";
    const pattern = options.useRegex
      ? new RegExp(query, flags)
      : new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), flags);
    let count = 0;
    const output = text.replace(pattern, () => {
      count += 1;
      return replacement;
    });
    return { output, count };
  } catch {
    return { output: text, count: 0, error: "Invalid regular expression pattern." };
  }
}

export function topWordFrequencies(
  text: string,
  limit = 10,
): Array<{ word: string; count: number }> {
  const counts = new Map<string, number>();
  const words = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  for (const w of words) {
    if (w.length < 2) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, limit);
}
