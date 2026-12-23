import {
  DEFAULT_BARCODE_DESIGN,
  DESIGN_PRESETS,
  type BarcodeDesignConfig,
} from "./barcodeTypes";

export interface DynamicUtmParams {
  source: string;
  medium: string;
  campaign: string;
  term: string;
  content: string;
}

export interface DynamicCodeRecord {
  id: string;
  name: string;
  kind: "qr" | "linear";
  baseUrl: string;
  slug: string;
  destinationUrl: string;
  fallbackUrl: string;
  status: "active" | "paused";
  utm: DynamicUtmParams;
  expiresAt: string;
  testScans: number;
  createdAt: string;
  updatedAt: string;
  design: BarcodeDesignConfig;
}

const STORAGE_KEY = "omnisave.dynamic_barcodes.v1";

export function generateShortSlug(length = 6): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const out: string[] = [];
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const buf = new Uint8Array(length);
    crypto.getRandomValues(buf);
    for (let i = 0; i < length; i += 1) {
      out.push(chars[buf[i] % chars.length]);
    }
  } else {
    for (let i = 0; i < length; i += 1) {
      out.push(chars[Math.floor(Math.random() * chars.length)]);
    }
  }
  return out.join("");
}

function cloneDesign(overrides?: Partial<BarcodeDesignConfig>): BarcodeDesignConfig {
  const merged = { ...DEFAULT_BARCODE_DESIGN, ...overrides };
  return {
    ...merged,
    bodyFill: { ...merged.bodyFill },
    eyeOuterFill: { ...merged.eyeOuterFill },
    eyeInnerFill: { ...merged.eyeInnerFill },
    cornerColors: { ...merged.cornerColors },
    bgFill: { ...merged.bgFill },
  };
}

export function createDynamicRecord(kind: "qr" | "linear", idx = 1): DynamicCodeRecord {
  const now = new Date().toISOString();
  const slug = generateShortSlug(6);
  const preset = kind === "qr" ? DESIGN_PRESETS[1].patch : DESIGN_PRESETS[2].patch;
  return {
    id: `dyn_${Date.now()}_${slug}`,
    name: kind === "qr" ? `Dynamic QR ${idx}` : `Dynamic Barcode ${idx}`,
    kind,
    baseUrl: "https://go.example.com",
    slug,
    destinationUrl: "https://github.com/noamanayub/OmniSave",
    fallbackUrl: "",
    status: "active",
    utm: {
      source: kind === "qr" ? "qr_code" : "barcode",
      medium: "print",
      campaign: "",
      term: "",
      content: "",
    },
    expiresAt: "",
    testScans: 0,
    createdAt: now,
    updatedAt: now,
    design: cloneDesign(preset),
  };
}

function createStarterRecords(): DynamicCodeRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: "dyn_starter_qr",
      name: "OmniSave Landing QR",
      kind: "qr",
      baseUrl: "https://go.example.com",
      slug: "omni26",
      destinationUrl: "https://github.com/noamanayub/OmniSave",
      fallbackUrl: "https://github.com/noamanayub",
      status: "active",
      utm: {
        source: "qr_print",
        medium: "poster",
        campaign: "launch_2026",
        term: "",
        content: "",
      },
      expiresAt: "",
      testScans: 4,
      createdAt: now,
      updatedAt: now,
      design: cloneDesign(DESIGN_PRESETS[1].patch),
    },
    {
      id: "dyn_starter_bar",
      name: "Studio Package Code",
      kind: "linear",
      baseUrl: "https://go.example.com",
      slug: "box101",
      destinationUrl: "https://github.com/noamanayub/OmniSave/releases",
      fallbackUrl: "",
      status: "active",
      utm: {
        source: "packaging",
        medium: "barcode",
        campaign: "release_v1",
        term: "",
        content: "",
      },
      expiresAt: "",
      testScans: 2,
      createdAt: now,
      updatedAt: now,
      design: cloneDesign(DESIGN_PRESETS[2].patch),
    },
  ];
}

export function loadDynamicRecords(): DynamicCodeRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createStarterRecords();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return createStarterRecords();
    return parsed as DynamicCodeRecord[];
  } catch {
    return createStarterRecords();
  }
}

export function saveDynamicRecords(records: DynamicCodeRecord[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "")
    .slice(0, 32);
}

export function buildShortLink(record: DynamicCodeRecord): string {
  const base = record.baseUrl.trim().replace(/\/+$/, "") || "https://go.example.com";
  const slug = sanitizeSlug(record.slug) || "code";
  return `${base}/${slug}`;
}

export function buildLinearDynamicValue(record: DynamicCodeRecord): string {
  const slug = (sanitizeSlug(record.slug) || "CODE").toUpperCase().slice(0, 12);
  return `OS-${slug}`;
}

function isSafeHttpUrl(raw: string): boolean {
  const lower = raw.trim().toLowerCase();
  return lower.startsWith("https://") || lower.startsWith("http://");
}

export function buildTargetUrlWithUtm(record: DynamicCodeRecord): string {
  const raw = record.destinationUrl.trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (record.utm.source.trim()) parsed.searchParams.set("utm_source", record.utm.source.trim());
    if (record.utm.medium.trim()) parsed.searchParams.set("utm_medium", record.utm.medium.trim());
    if (record.utm.campaign.trim()) parsed.searchParams.set("utm_campaign", record.utm.campaign.trim());
    if (record.utm.term.trim()) parsed.searchParams.set("utm_term", record.utm.term.trim());
    if (record.utm.content.trim()) parsed.searchParams.set("utm_content", record.utm.content.trim());
    return parsed.toString();
  } catch {
    return raw;
  }
}

function effectiveTarget(record: DynamicCodeRecord): string {
  const expired = record.expiresAt ? Date.now() > new Date(`${record.expiresAt}T23:59:59Z`).getTime() : false;
  if (record.status === "paused" || expired) {
    return isSafeHttpUrl(record.fallbackUrl) ? record.fallbackUrl.trim() : "";
  }
  const full = buildTargetUrlWithUtm(record);
  return isSafeHttpUrl(full) ? full : "";
}

export function buildNetlifyRedirects(records: DynamicCodeRecord[]): string {
  const lines = ["# OmniSave Dynamic Barcode Redirects (Netlify / Cloudflare Pages)"];
  for (const rec of records) {
    const slug = sanitizeSlug(rec.slug);
    const dest = effectiveTarget(rec);
    if (!slug || !dest) continue;
    lines.push(`/${slug}  ${dest}  302!`);
  }
  return `${lines.join("\n")}\n`;
}

export function buildVercelRedirects(records: DynamicCodeRecord[]): string {
  const redirects = records
    .map((rec) => {
      const slug = sanitizeSlug(rec.slug);
      const dest = effectiveTarget(rec);
      if (!slug || !dest) return null;
      return { source: `/${slug}`, destination: dest, permanent: false };
    })
    .filter((entry): entry is { source: string; destination: string; permanent: boolean } => entry !== null);

  return `${JSON.stringify({ redirects }, null, 2)}\n`;
}

export function buildJsonRedirects(records: DynamicCodeRecord[]): string {
  const entries = records.map((rec) => ({
    id: rec.id,
    name: rec.name,
    kind: rec.kind,
    slug: sanitizeSlug(rec.slug),
    shortUrl: buildShortLink(rec),
    targetUrl: effectiveTarget(rec) || null,
    status: rec.status,
    expiresAt: rec.expiresAt || null,
    updatedAt: rec.updatedAt,
  }));
  return `${JSON.stringify({ generatedAt: new Date().toISOString(), codes: entries }, null, 2)}\n`;
}

export function buildHtmlRedirector(records: DynamicCodeRecord[]): string {
  const routeMap: Record<string, string> = {};
  for (const rec of records) {
    const slug = sanitizeSlug(rec.slug);
    const dest = effectiveTarget(rec);
    if (slug && dest) {
      routeMap[slug] = dest;
    }
  }
  const safeJson = JSON.stringify(routeMap).replace(/<\//g, "<\\/");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>OmniSave Dynamic Redirector</title>
  <style>
    body { font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #0f172a; color: #f8fafc; }
    .card { padding: 28px 32px; border-radius: 18px; background: #1e293b; text-align: center; max-width: 420px; }
    a { color: #60a5fa; }
  </style>
</head>
<body>
  <div class="card">
    <h2>Redirecting...</h2>
    <p id="status">Checking barcode route.</p>
  </div>
  <script>
    const routes = ${safeJson};
    const key = (window.location.pathname.replace(/^\\/+|\\/+$/g, "") || window.location.hash.replace(/^#\\/?/, "")).toLowerCase();
    const target = routes[key];
    if (target && (target.startsWith("https://") || target.startsWith("http://"))) {
      window.location.replace(target);
    } else {
      document.getElementById("status").textContent = "This dynamic barcode link is paused or not found.";
    }
  </script>
</body>
</html>
`;
}
