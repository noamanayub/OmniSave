export type TextCryptoTab = "aes" | "hash" | "ciphers" | "keys";

const AES_PREFIX = "OMNI1.";
const PBKDF2_ITERATIONS = 200_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64.replace(/\s+/g, ""));
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bufferToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy.buffer;
}

async function deriveAesKey(passphrase: string, salt: ArrayBuffer): Promise<CryptoKey> {
  const keyMaterial = await window.crypto.subtle.importKey(
    "raw",
    toArrayBuffer(new TextEncoder().encode(passphrase)),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Encrypts plaintext with AES-256-GCM using a PBKDF2-SHA256 derived key. */
export async function encryptAesGcm(plaintext: string, passphrase: string): Promise<string> {
  if (!passphrase) {
    throw new Error("Enter a passphrase to encrypt this text.");
  }
  const salt = new Uint8Array(new ArrayBuffer(16));
  const iv = new Uint8Array(new ArrayBuffer(12));
  window.crypto.getRandomValues(salt);
  window.crypto.getRandomValues(iv);

  const key = await deriveAesKey(passphrase, salt.buffer);
  const encoded = toArrayBuffer(new TextEncoder().encode(plaintext));
  const ciphertext = new Uint8Array(
    await window.crypto.subtle.encrypt({ name: "AES-GCM", iv: iv.buffer }, key, encoded),
  );

  const packed = new Uint8Array(new ArrayBuffer(salt.length + iv.length + ciphertext.length));
  packed.set(salt, 0);
  packed.set(iv, salt.length);
  packed.set(ciphertext, salt.length + iv.length);
  return AES_PREFIX + bytesToBase64(packed);
}

/** Decrypts an OMNI1 AES-256-GCM token using the original passphrase. */
export async function decryptAesGcm(token: string, passphrase: string): Promise<string> {
  if (!passphrase) {
    throw new Error("Enter the passphrase used to encrypt this text.");
  }
  const trimmed = token.trim();
  if (!trimmed.startsWith(AES_PREFIX)) {
    throw new Error("Invalid encrypted token. Tokens created in OmniSave start with OMNI1.");
  }

  let packed: Uint8Array<ArrayBuffer>;
  try {
    packed = base64ToBytes(trimmed.slice(AES_PREFIX.length));
  } catch {
    throw new Error("Encrypted token is corrupted or not valid Base64.");
  }

  if (packed.length <= 28) {
    throw new Error("Encrypted token is too short or incomplete.");
  }

  const salt = toArrayBuffer(packed.slice(0, 16));
  const iv = toArrayBuffer(packed.slice(16, 28));
  const ciphertext = toArrayBuffer(packed.slice(28));

  try {
    const key = await deriveAesKey(passphrase, salt);
    const plainBuf = await window.crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
    return new TextDecoder("utf-8", { fatal: true }).decode(plainBuf);
  } catch {
    throw new Error("Decryption failed. Check that your passphrase and encrypted token match.");
  }
}

export interface HashResults {
  sha1: string;
  sha256: string;
  sha384: string;
  sha512: string;
}

export async function computeHashes(input: string): Promise<HashResults> {
  const data = toArrayBuffer(new TextEncoder().encode(input));
  const [sha1, sha256, sha384, sha512] = await Promise.all([
    window.crypto.subtle.digest("SHA-1", data),
    window.crypto.subtle.digest("SHA-256", data),
    window.crypto.subtle.digest("SHA-384", data),
    window.crypto.subtle.digest("SHA-512", data),
  ]);
  return {
    sha1: bufferToHex(sha1),
    sha256: bufferToHex(sha256),
    sha384: bufferToHex(sha384),
    sha512: bufferToHex(sha512),
  };
}

export async function computeHmac(
  input: string,
  secret: string,
  algo: "SHA-256" | "SHA-512",
): Promise<string> {
  const key = await window.crypto.subtle.importKey(
    "raw",
    toArrayBuffer(new TextEncoder().encode(secret)),
    { name: "HMAC", hash: algo },
    false,
    ["sign"],
  );
  const sig = await window.crypto.subtle.sign(
    "HMAC",
    key,
    toArrayBuffer(new TextEncoder().encode(input)),
  );
  return bufferToHex(sig);
}

// Classic Ciphers
export function caesarCipher(text: string, shift: number, decrypt = false): string {
  const n = (((decrypt ? -shift : shift) % 26) + 26) % 26;
  return text.replace(/[a-zA-Z]/g, (ch) => {
    const base = ch <= "Z" ? 65 : 97;
    return String.fromCharCode(((ch.charCodeAt(0) - base + n) % 26) + base);
  });
}

export const rot13 = (text: string) => caesarCipher(text, 13, false);

export function atbashCipher(text: string): string {
  return text.replace(/[a-zA-Z]/g, (ch) => {
    const base = ch <= "Z" ? 65 : 97;
    return String.fromCharCode(base + (25 - (ch.charCodeAt(0) - base)));
  });
}

export function vigenereCipher(text: string, key: string, decrypt = false): string {
  const cleanKey = key.replace(/[^a-zA-Z]/g, "").toUpperCase();
  if (!cleanKey) return text;
  let kIdx = 0;
  return text.replace(/[a-zA-Z]/g, (ch) => {
    const base = ch <= "Z" ? 65 : 97;
    const shift = cleanKey.charCodeAt(kIdx % cleanKey.length) - 65;
    kIdx += 1;
    const delta = decrypt ? 26 - shift : shift;
    return String.fromCharCode(((ch.charCodeAt(0) - base + delta) % 26) + base);
  });
}

export function xorHexEncrypt(text: string, key: string): string {
  if (!key) throw new Error("Enter a key for XOR cipher.");
  const data = new TextEncoder().encode(text);
  const keyBytes = new TextEncoder().encode(key);
  const out = new Uint8Array(new ArrayBuffer(data.length));
  for (let i = 0; i < data.length; i += 1) {
    out[i] = data[i] ^ keyBytes[i % keyBytes.length];
  }
  return Array.from(out, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function xorHexDecrypt(hex: string, key: string): string {
  if (!key) throw new Error("Enter a key for XOR cipher.");
  const clean = hex.replace(/\s+/g, "");
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error("Input must be valid hex text.");
  }
  const keyBytes = new TextEncoder().encode(key);
  const out = new Uint8Array(new ArrayBuffer(clean.length / 2));
  for (let i = 0; i < out.length; i += 1) {
    const b = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    out[i] = b ^ keyBytes[i % keyBytes.length];
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(out);
}

// Secure Generators
export function generateSecurePassword(options: {
  length: number;
  upper: boolean;
  lower: boolean;
  numbers: boolean;
  symbols: boolean;
}): string {
  let alphabet = "";
  if (options.upper) alphabet += "ABCDEFGHJKLMNPQRSTUVWXYZ";
  if (options.lower) alphabet += "abcdefghijkmnopqrstuvwxyz";
  if (options.numbers) alphabet += "23456789";
  if (options.symbols) alphabet += "!@#$%^&*-_=+?";
  if (!alphabet) alphabet = "abcdefghijkmnopqrstuvwxyz23456789";

  const random = new Uint32Array(new ArrayBuffer(options.length * 4));
  window.crypto.getRandomValues(random);
  let out = "";
  for (let i = 0; i < options.length; i += 1) {
    out += alphabet[random[i] % alphabet.length];
  }
  return out;
}

export function generateHexKey(bytes = 32): string {
  const arr = new Uint8Array(new ArrayBuffer(bytes));
  window.crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function generateUuidV4(): string {
  return window.crypto.randomUUID();
}
