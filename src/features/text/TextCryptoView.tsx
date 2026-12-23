import { useEffect, useState } from "react";
import {
  Copy,
  Eye,
  EyeOff,
  Hash,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Unlock,
} from "lucide-react";

import type { PageTab } from "../../shared/components/PageTabs";
import { StatusNotice } from "../../shared/components/StatusNotice";
import { VenomOptionGroup } from "../../shared/components/VenomOptionGroup";
import {
  atbashCipher,
  caesarCipher,
  computeHashes,
  computeHmac,
  decryptAesGcm,
  encryptAesGcm,
  generateHexKey,
  generateSecurePassword,
  generateUuidV4,
  rot13,
  vigenereCipher,
  xorHexDecrypt,
  xorHexEncrypt,
  type HashResults,
  type TextCryptoTab,
} from "./textCrypto";
import type { TextStudioState } from "./useTextStudio";

export const TEXT_CRYPTO_TABS: PageTab<TextCryptoTab>[] = [
  { id: "aes", label: "AES-256", icon: Lock, color: "#134E5E" },
  { id: "hash", label: "Hashes & HMAC", icon: Hash, color: "#E11D2E" },
  { id: "ciphers", label: "Classic Ciphers", icon: ShieldCheck, color: "#1E6BFF" },
  { id: "keys", label: "Key Generator", icon: KeyRound, color: "#111A2E" },
];

type CipherKind = "caesar" | "rot13" | "atbash" | "vigenere" | "xor";

const CIPHER_OPTIONS: Array<{ id: CipherKind; label: string }> = [
  { id: "caesar", label: "Caesar" },
  { id: "rot13", label: "ROT13" },
  { id: "atbash", label: "Atbash" },
  { id: "vigenere", label: "Vigenere" },
  { id: "xor", label: "XOR Hex" },
];

export function TextCryptoView({ text }: { text: TextStudioState }) {
  const {
    cryptoTab,
    inputText,
    setInputText,
    activeOutput,
    setActiveOutput,
    activeOutputLabel,
    setActiveOutputLabel,
    handleCopy,
  } = text;

  const [cryptoError, setCryptoError] = useState<string | null>(null);

  // AES-256 state
  const [passphrase, setPassphrase] = useState("");
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  // Hash & HMAC state
  const [hashes, setHashes] = useState<HashResults | null>(null);
  const [hmacSecret, setHmacSecret] = useState("");
  const [hmac256, setHmac256] = useState("");
  const [hmac512, setHmac512] = useState("");

  // Classic cipher state
  const [cipherKind, setCipherKind] = useState<CipherKind>("caesar");
  const [cipherShift, setCipherShift] = useState(3);
  const [cipherKey, setCipherKey] = useState("OMNI");
  const [cipherDecrypt, setCipherDecrypt] = useState(false);

  // Key generator state
  const [pwLength, setPwLength] = useState(20);
  const [pwUpper, setPwUpper] = useState(true);
  const [pwLower, setPwLower] = useState(true);
  const [pwNumbers, setPwNumbers] = useState(true);
  const [pwSymbols, setPwSymbols] = useState(true);
  const [password, setPassword] = useState(() =>
    generateSecurePassword({ length: 20, upper: true, lower: true, numbers: true, symbols: true }),
  );
  const [hexKey, setHexKey] = useState(() => generateHexKey(32));
  const [uuid, setUuid] = useState(() => generateUuidV4());

  useEffect(() => {
    setCryptoError(null);
  }, [cryptoTab]);

  // Compute hashes live on hash tab
  useEffect(() => {
    if (cryptoTab !== "hash") return;
    let cancelled = false;
    void computeHashes(inputText)
      .then((res) => {
        if (!cancelled) {
          setHashes(res);
          setActiveOutput(res.sha256);
          setActiveOutputLabel("SHA-256");
        }
      })
      .catch(() => {});

    if (hmacSecret) {
      void Promise.all([
        computeHmac(inputText, hmacSecret, "SHA-256"),
        computeHmac(inputText, hmacSecret, "SHA-512"),
      ])
        .then(([h256, h512]) => {
          if (!cancelled) {
            setHmac256(h256);
            setHmac512(h512);
          }
        })
        .catch(() => {});
    } else {
      setHmac256("");
      setHmac512("");
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cryptoTab, inputText, hmacSecret]);

  // Compute classic cipher output live
  useEffect(() => {
    if (cryptoTab !== "ciphers") return;
    setCryptoError(null);
    try {
      let result = inputText;
      if (cipherKind === "caesar") result = caesarCipher(inputText, cipherShift, cipherDecrypt);
      else if (cipherKind === "rot13") result = rot13(inputText);
      else if (cipherKind === "atbash") result = atbashCipher(inputText);
      else if (cipherKind === "vigenere") result = vigenereCipher(inputText, cipherKey, cipherDecrypt);
      else if (cipherKind === "xor") {
        result = cipherDecrypt
          ? xorHexDecrypt(inputText, cipherKey)
          : xorHexEncrypt(inputText, cipherKey);
      }
      setActiveOutput(result);
      setActiveOutputLabel(
        `${CIPHER_OPTIONS.find((c) => c.id === cipherKind)?.label ?? "Cipher"} Output`,
      );
    } catch (err) {
      setCryptoError(err instanceof Error ? err.message : "Cipher operation failed.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cryptoTab, inputText, cipherKind, cipherShift, cipherKey, cipherDecrypt]);

  const handleEncryptAes = async () => {
    setCryptoError(null);
    setIsBusy(true);
    try {
      const token = await encryptAesGcm(inputText, passphrase);
      setActiveOutput(token);
      setActiveOutputLabel("AES-256 Encrypted Token");
    } catch (err) {
      setCryptoError(err instanceof Error ? err.message : "Encryption failed.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleDecryptAes = async () => {
    setCryptoError(null);
    setIsBusy(true);
    try {
      const plain = await decryptAesGcm(inputText, passphrase);
      setActiveOutput(plain);
      setActiveOutputLabel("AES-256 Decrypted Text");
    } catch (err) {
      setCryptoError(err instanceof Error ? err.message : "Decryption failed.");
    } finally {
      setIsBusy(false);
    }
  };

  const regeneratePassword = () => {
    const next = generateSecurePassword({
      length: pwLength,
      upper: pwUpper,
      lower: pwLower,
      numbers: pwNumbers,
      symbols: pwSymbols,
    });
    setPassword(next);
    setActiveOutput(next);
    setActiveOutputLabel("Generated Password");
  };

  const HashRow = ({ label, value }: { label: string; value: string }) => (
    <div className="rounded-xl bg-[var(--surface-subtle)] p-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
          {label}
        </span>
        <button
          type="button"
          onClick={() => handleCopy(value, label)}
          className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-card)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--text-primary)] transition hover:text-[var(--accent)]"
        >
          <Copy className="h-3 w-3" strokeWidth={2} />
          <span>Copy</span>
        </button>
      </div>
      <p className="break-all font-mono text-[11px] leading-relaxed text-[var(--text-primary)]">
        {value}
      </p>
    </div>
  );

  const algoBadge =
    cryptoTab === "aes"
      ? "AES-256-GCM / PBKDF2 200K"
      : `${CIPHER_OPTIONS.find((c) => c.id === cipherKind)?.label ?? "Cipher"}${cipherDecrypt ? " Decrypt" : " Encrypt"}`;

  return (
    <div className="flex flex-col gap-4 pb-6">
      {(cryptoTab === "aes" || cryptoTab === "ciphers") && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div className="flex flex-col gap-4">
            <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  {cryptoTab === "aes" ? "Plaintext or OMNI1 Token" : "Input Text"}
                </h3>
                <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[9.5px] font-bold text-[var(--text-secondary)] tabular-nums">
                  {inputText.length} chars
                </span>
              </div>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                rows={7}
                placeholder={
                  cryptoTab === "aes"
                    ? "Enter secret text to encrypt, or paste an OMNI1... token to decrypt..."
                    : "Enter text to transform with a classic cipher..."
                }
                className="w-full resize-y rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:font-sans placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
              />
            </section>

            {cryptoTab === "aes" && (
              <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
                <h3 className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  AES-256-GCM Passphrase
                </h3>
                <div className="relative flex items-center">
                  <input
                    type={showPassphrase ? "text" : "password"}
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    placeholder="Enter passphrase (PBKDF2 200,000 rounds)..."
                    className="w-full rounded-xl bg-[var(--surface-subtle)] py-2.5 pl-3 pr-10 text-xs text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassphrase((v) => !v)}
                    aria-label={showPassphrase ? "Hide passphrase" : "Show passphrase"}
                    className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/10"
                  >
                    {showPassphrase ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleEncryptAes}
                    disabled={isBusy}
                    className="flex items-center justify-center gap-2 rounded-full bg-[#0F0F0F] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#242424] active:scale-95 disabled:opacity-60 dark:bg-white dark:text-[#0F0F0F] dark:hover:bg-neutral-200"
                  >
                    <Lock className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Encrypt</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDecryptAes}
                    disabled={isBusy}
                    className="flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 text-xs font-bold text-white shadow-[0_8px_18px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] active:scale-95 disabled:opacity-60"
                  >
                    <Unlock className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Decrypt</span>
                  </button>
                </div>
              </section>
            )}

            {cryptoTab === "ciphers" && (
              <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
                <h3 className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  Cipher Method
                </h3>
                <VenomOptionGroup
                  activeKey={cipherKind}
                  pillRadiusClass="rounded-xl"
                  className="grid grid-cols-2 gap-1.5 sm:grid-cols-5"
                >
                  {(register) =>
                    CIPHER_OPTIONS.map((opt) => {
                      const selected = cipherKind === opt.id;
                      return (
                        <button
                          key={opt.id}
                          ref={register(opt.id)}
                          type="button"
                          onClick={() => setCipherKind(opt.id)}
                          className="rounded-xl bg-[var(--surface-subtle)] py-1.5 text-[11px] font-bold transition-colors duration-300"
                        >
                          <span
                            className={`relative z-20 transition-colors duration-500 ${
                              selected
                                ? "text-white dark:text-[#0F0F0F]"
                                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {opt.label}
                          </span>
                        </button>
                      );
                    })
                  }
                </VenomOptionGroup>

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {cipherKind === "caesar" && (
                    <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                      <span>Shift</span>
                      <input
                        type="number"
                        min={1}
                        max={25}
                        value={cipherShift}
                        onChange={(e) =>
                          setCipherShift(Math.max(1, Math.min(25, Number(e.target.value) || 1)))
                        }
                        className="w-16 rounded-lg bg-[var(--surface-subtle)] px-2.5 py-1 text-center text-xs tabular-nums outline-none"
                      />
                    </label>
                  )}

                  {(cipherKind === "vigenere" || cipherKind === "xor") && (
                    <label className="flex flex-1 items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                      <span>Key</span>
                      <input
                        type="text"
                        value={cipherKey}
                        onChange={(e) => setCipherKey(e.target.value)}
                        className="w-full max-w-[200px] rounded-lg bg-[var(--surface-subtle)] px-2.5 py-1 text-xs outline-none"
                      />
                    </label>
                  )}

                  {(cipherKind === "caesar" || cipherKind === "vigenere" || cipherKind === "xor") && (
                    <button
                      type="button"
                      onClick={() => setCipherDecrypt((d) => !d)}
                      className={`rounded-full px-3.5 py-1 text-[11px] font-bold transition ${
                        cipherDecrypt
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--surface-subtle)] text-[var(--text-primary)]"
                      }`}
                    >
                      {cipherDecrypt ? "Mode: Decrypt" : "Mode: Encrypt"}
                    </button>
                  )}
                </div>
              </section>
            )}
          </div>

          <section className="flex flex-col rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                {activeOutputLabel}
              </h3>
              <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[var(--accent)]">
                {algoBadge}
              </span>
            </div>
            <pre className="min-h-[260px] flex-1 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
              {activeOutput || "Encrypted or transformed output will appear here."}
            </pre>
          </section>
        </div>
      )}

      {cryptoTab === "hash" && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div className="flex flex-col gap-4">
            <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  Input Text
                </h3>
                <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[9.5px] font-bold text-[var(--text-secondary)] tabular-nums">
                  {inputText.length} chars
                </span>
              </div>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                rows={8}
                placeholder="Enter text to compute SHA digests and HMAC signatures..."
                className="w-full resize-y rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:font-sans placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
              />
            </section>

            <section className="rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
              <label className="mb-2 block text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Optional HMAC Secret Key
              </label>
              <input
                type="text"
                value={hmacSecret}
                onChange={(e) => setHmacSecret(e.target.value)}
                placeholder="Enter secret key to compute HMAC-SHA256 & HMAC-SHA512..."
                className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5 text-xs text-[var(--text-primary)] outline-none ring-1 ring-transparent transition placeholder:text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
              />
            </section>
          </div>

          <section className="flex flex-col gap-2.5 rounded-[20px] bg-[var(--surface-card)] p-4 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Digest Output
              </h3>
              <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[var(--accent)]">
                Web Crypto SHA
              </span>
            </div>
            {hashes && (
              <>
                <HashRow label="SHA-256" value={hashes.sha256} />
                <HashRow label="SHA-512" value={hashes.sha512} />
                <HashRow label="SHA-384" value={hashes.sha384} />
                <HashRow label="SHA-1 (Legacy)" value={hashes.sha1} />
              </>
            )}
            {hmac256 && <HashRow label="HMAC-SHA256" value={hmac256} />}
            {hmac512 && <HashRow label="HMAC-SHA512" value={hmac512} />}
          </section>
        </div>
      )}

      {cryptoTab === "keys" && (
        <section className="flex flex-col gap-4 rounded-[20px] bg-[var(--surface-card)] p-5 shadow-[0_10px_24px_rgba(15,15,15,0.05)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Secure Password Generator
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Cryptographically strong values generated via Web Crypto CSPRNG.
              </p>
            </div>
            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-bold text-[var(--accent)] tabular-nums">
              {pwLength} chars
            </span>
          </div>
          <input
            type="range"
            min={12}
            max={64}
            value={pwLength}
            onChange={(e) => setPwLength(Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
          <div className="flex flex-wrap gap-3">
            {[
              ["Uppercase", pwUpper, setPwUpper] as const,
              ["Lowercase", pwLower, setPwLower] as const,
              ["Numbers", pwNumbers, setPwNumbers] as const,
              ["Symbols", pwSymbols, setPwSymbols] as const,
            ].map(([label, checked, setter]) => (
              <label
                key={label}
                className="flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setter(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--accent)]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[var(--surface-subtle)] p-3.5">
            <p className="min-w-0 flex-1 break-all font-mono text-sm font-medium text-[var(--text-primary)]">
              {password}
            </p>
            <button
              type="button"
              onClick={regeneratePassword}
              aria-label="Generate new password"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--text-primary)] shadow-sm transition hover:text-[var(--accent)]"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => handleCopy(password, "Password")}
              className="shrink-0 rounded-full bg-[#0F0F0F] px-3.5 py-1.5 text-[10.5px] font-bold text-white transition hover:bg-[#242424] dark:bg-white dark:text-[#0F0F0F]"
            >
              Copy
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-[var(--surface-subtle)] p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  256-bit Hex Key
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const next = generateHexKey(32);
                      setHexKey(next);
                      setActiveOutput(next);
                      setActiveOutputLabel("256-bit Hex Key");
                    }}
                    aria-label="Generate new hex key"
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--text-primary)] hover:text-[var(--accent)]"
                  >
                    <RefreshCw className="h-3 w-3" strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(hexKey, "Hex Key")}
                    className="rounded-full bg-[var(--surface-card)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--text-primary)] hover:text-[var(--accent)]"
                  >
                    Copy
                  </button>
                </div>
              </div>
              <p className="break-all font-mono text-[11.5px] leading-relaxed text-[var(--text-primary)]">{hexKey}</p>
            </div>

            <div className="rounded-xl bg-[var(--surface-subtle)] p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  UUID v4
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const next = generateUuidV4();
                      setUuid(next);
                      setActiveOutput(next);
                      setActiveOutputLabel("UUID v4");
                    }}
                    aria-label="Generate new UUID"
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--text-primary)] hover:text-[var(--accent)]"
                  >
                    <RefreshCw className="h-3 w-3" strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(uuid, "UUID")}
                    className="rounded-full bg-[var(--surface-card)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--text-primary)] hover:text-[var(--accent)]"
                  >
                    Copy
                  </button>
                </div>
              </div>
              <p className="break-all font-mono text-[11.5px] leading-relaxed text-[var(--text-primary)]">{uuid}</p>
            </div>
          </div>
        </section>
      )}

      {cryptoError && (
        <StatusNotice
          variant="error"
          title="Cryptography error"
          message={cryptoError}
        />
      )}
    </div>
  );
}
