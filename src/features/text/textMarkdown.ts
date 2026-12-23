export type TextMarkdownTab = "to_markdown" | "to_plain" | "preview";

export interface PlainToMdOptions {
  autoHeadings: boolean;
  autoLists: boolean;
  autoLinks: boolean;
  boldKeyValues: boolean;
  quoteParagraphs: boolean;
}

export interface MdToPlainOptions {
  keepLinkUrls: boolean;
  keepListBullets: boolean;
  keepCodeBlocks: boolean;
  collapseBlankLines: boolean;
}

export type InlineSpan =
  | { kind: "text"; value: string }
  | { kind: "bold"; value: string }
  | { kind: "italic"; value: string }
  | { kind: "code"; value: string }
  | { kind: "link"; label: string; href: string };

export type MarkdownBlock =
  | { kind: "heading"; level: number; spans: InlineSpan[] }
  | { kind: "paragraph"; spans: InlineSpan[] }
  | { kind: "code"; language: string; code: string }
  | { kind: "quote"; spans: InlineSpan[] }
  | { kind: "ul"; items: InlineSpan[][] }
  | { kind: "ol"; items: InlineSpan[][] }
  | { kind: "hr" };

export const SAMPLE_PLAIN_TEXT = `ARISE ABILITY BY NOAMAN AYUB

About
Arise Ability is a learning and growth platform led by Noaman Ayub, created to help people build real skills, confidence, and practical digital ability.

Highlights
- Educational videos, tutorials, and practical guides from Arise Ability
- Insights on technology, creativity, and career growth by Noaman Ayub
* Community updates, reels, and daily learning resources

Creator: Noaman Ayub
Brand: Arise Ability
YouTube: https://www.youtube.com/@AriseAbility
LinkedIn: https://www.linkedin.com/in/noamanayub/
Instagram: https://www.instagram.com/ariseabilityofficial/

> Follow Arise Ability and connect with Noaman Ayub across YouTube, LinkedIn, and Instagram.`;

export const SAMPLE_MARKDOWN_TEXT = `# Arise Ability by Noaman Ayub

## About
**Arise Ability** is a learning and growth platform led by *Noaman Ayub*, created to help people build real skills, confidence, and practical \`digital ability\`.

## Highlights
- Educational videos, tutorials, and practical guides from **Arise Ability**
- Insights on technology, creativity, and career growth by **Noaman Ayub**
- Community updates, reels, and daily learning resources

1. Watch tutorials on YouTube
2. Connect professionally on LinkedIn
3. Follow updates on Instagram

**YouTube:** [Arise Ability on YouTube](https://www.youtube.com/@AriseAbility)
**LinkedIn:** [Noaman Ayub on LinkedIn](https://www.linkedin.com/in/noamanayub/)
**Instagram:** [Arise Ability Official](https://www.instagram.com/ariseabilityofficial/)

> Follow Arise Ability and connect with Noaman Ayub across YouTube, LinkedIn, and Instagram.

\`\`\`text
Brand: Arise Ability
Creator: Noaman Ayub
YouTube: https://www.youtube.com/@AriseAbility
LinkedIn: https://www.linkedin.com/in/noamanayub/
Instagram: https://www.instagram.com/ariseabilityofficial/
\`\`\`

---
Learn, build, and grow with Arise Ability.`;

function isSafeUrl(raw: string): boolean {
  const trimmed = raw.trim().toLowerCase();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("mailto:")
  );
}

function formatAutoLinks(line: string): string {
  // Temporarily shield existing Markdown links so we never double-wrap them
  const shielded: string[] = [];
  let work = line.replace(/\[[^\]]+\]\([^)]+\)/g, (match) => {
    const token = `__MDLINK_${shielded.length}__`;
    shielded.push(match);
    return token;
  });

  work = work.replace(/(^|\s)(https?:\/\/[^\s<>()]+)/g, "$1<$2>");
  work = work.replace(
    /(^|\s)([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g,
    "$1[$2](mailto:$2)",
  );

  return work.replace(/__MDLINK_(\d+)__/g, (_, i) => shielded[Number(i)] ?? "");
}

function formatKeyValues(line: string): string {
  if (/^https?:\/\//i.test(line.trim())) return line;
  const match = line.match(/^([A-Za-z][A-Za-z0-9 _/]{1,28}):\s+(.+)$/);
  if (!match) return line;
  const key = match[1].trim();
  const value = match[2];
  if (key.toLowerCase() === "http" || key.toLowerCase() === "https") return line;
  return `**${key}:** ${value}`;
}

export function plainTextToMarkdown(
  input: string,
  options: PlainToMdOptions,
): string {
  const lines = input.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let inFence = false;
  let seenTitle = false;

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (trimmed.startsWith("```")) {
      inFence = !inFence;
      out.push(raw);
      continue;
    }

    if (inFence) {
      out.push(raw);
      continue;
    }

    if (!trimmed) {
      out.push("");
      continue;
    }

    const prevBlank = i === 0 || !lines[i - 1].trim();
    const nextBlank = i === lines.length - 1 || !lines[i + 1].trim();

    // Auto lists
    if (options.autoLists) {
      const unordered = raw.match(/^\s*[-*+]\s+(.+)$/);
      if (unordered) {
        let item = unordered[1].trim();
        if (options.autoLinks) item = formatAutoLinks(item);
        out.push(`- ${item}`);
        continue;
      }
      const ordered = raw.match(/^\s*(\d+)[.)]\s+(.+)$/);
      if (ordered) {
        let item = ordered[2].trim();
        if (options.autoLinks) item = formatAutoLinks(item);
        out.push(`${ordered[1]}. ${item}`);
        continue;
      }
    }

    // Explicit quotes
    if (trimmed.startsWith(">")) {
      const quoted = trimmed.replace(/^>\s*/, "");
      out.push(`> ${options.autoLinks ? formatAutoLinks(quoted) : quoted}`);
      continue;
    }

    // Auto headings
    if (options.autoHeadings) {
      const letters = trimmed.replace(/[^A-Za-z]/g, "");
      const isAllCaps =
        letters.length >= 3 &&
        letters === letters.toUpperCase() &&
        trimmed.length <= 64 &&
        !/[.!?]$/.test(trimmed);

      const isSectionLine =
        prevBlank &&
        !nextBlank &&
        trimmed.length >= 3 &&
        trimmed.length <= 44 &&
        !trimmed.includes(":") &&
        !trimmed.includes("://") &&
        !/[.,;!?]$/.test(trimmed) &&
        /^[A-Z]/.test(trimmed) &&
        trimmed.split(/\s+/).length <= 5;

      if (isAllCaps) {
        const headingText = trimmed
          .toLowerCase()
          .replace(/\b[a-z]/g, (c) => c.toUpperCase());
        out.push(seenTitle ? `## ${headingText}` : `# ${headingText}`);
        seenTitle = true;
        continue;
      }

      if (isSectionLine) {
        out.push(seenTitle ? `## ${trimmed}` : `# ${trimmed}`);
        seenTitle = true;
        continue;
      }
    }

    let line = trimmed;
    if (options.boldKeyValues) {
      line = formatKeyValues(line);
    }
    if (options.autoLinks) {
      line = formatAutoLinks(line);
    }
    if (options.quoteParagraphs) {
      line = `> ${line}`;
    }
    out.push(line);
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function stripInlineMarkdown(line: string, keepLinkUrls: boolean): string {
  let out = line;

  // Images: ![alt](url) -> alt
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt: string) => alt.trim());

  // Links: [label](url)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label: string, url: string) => {
    const cleanUrl = url.trim();
    if (!keepLinkUrls) return label;
    if (cleanUrl.toLowerCase().startsWith("mailto:")) {
      return label === cleanUrl.slice(7) ? label : `${label} (${cleanUrl.slice(7)})`;
    }
    return `${label} (${cleanUrl})`;
  });

  // Autolinks: <https://...>
  out = out.replace(/<(https?:\/\/[^>]+)>/g, "$1");

  // Inline code
  out = out.replace(/`([^`]+)`/g, "$1");

  // Bold + italic / bold / italic / strike
  out = out.replace(/\*\*\*([^*]+)\*\*\*/g, "$1");
  out = out.replace(/___([^_]+)___/g, "$1");
  out = out.replace(/\*\*([^*]+)\*\*/g, "$1");
  out = out.replace(/__([^_]+)__/g, "$1");
  out = out.replace(/\*([^*\n]+)\*/g, "$1");
  out = out.replace(/(^|\s)_([^_\n]+)_(?=\s|$|[.,!?;:])/g, "$1$2");
  out = out.replace(/~~([^~]+)~~/g, "$1");

  // HTML tags
  out = out.replace(/<\/?[a-zA-Z][^>]*>/g, "");

  return out;
}

export function markdownToPlainText(
  input: string,
  options: MdToPlainOptions,
): string {
  const lines = input.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let inCodeBlock = false;

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (/^```|^~~~/.test(trimmed)) {
      inCodeBlock = !inCodeBlock;
      continue;
    }

    if (inCodeBlock) {
      if (options.keepCodeBlocks) out.push(raw);
      continue;
    }

    // Skip Setext heading underline lines
    if (/^={3,}\s*$|^-{3,}\s*$/.test(trimmed)) {
      if (i > 0 && lines[i - 1].trim() && !/^[-*_]{3,}$/.test(lines[i - 1].trim())) {
        continue;
      }
      // Horizontal rule
      out.push("");
      continue;
    }

    if (/^\*{3,}\s*$|^_{3,}\s*$/.test(trimmed)) {
      out.push("");
      continue;
    }

    // GFM table separator row
    if (/^\|?[\s:-]+\|[\s|:-]+\|?$/.test(trimmed)) {
      continue;
    }

    // GFM table row
    if (trimmed.startsWith("|") && trimmed.endsWith("|") && trimmed.includes("|")) {
      const cells = trimmed
        .slice(1, -1)
        .split("|")
        .map((c) => stripInlineMarkdown(c.trim(), options.keepLinkUrls));
      out.push(cells.join(" | "));
      continue;
    }

    // ATX headings
    const heading = trimmed.match(/^#{1,6}\s+(.+?)\s*#*$/);
    if (heading) {
      out.push(stripInlineMarkdown(heading[1], options.keepLinkUrls));
      continue;
    }

    // Blockquotes
    if (trimmed.startsWith(">")) {
      const q = trimmed.replace(/^(>\s*)+/, "");
      out.push(stripInlineMarkdown(q, options.keepLinkUrls));
      continue;
    }

    // Unordered list items
    const ul = raw.match(/^(\s*)[-*+]\s+(.+)$/);
    if (ul) {
      const text = stripInlineMarkdown(ul[2], options.keepLinkUrls);
      out.push(options.keepListBullets ? `${ul[1]}- ${text}` : `${ul[1]}${text}`);
      continue;
    }

    // Ordered list items
    const ol = raw.match(/^(\s*)(\d+)[.)]\s+(.+)$/);
    if (ol) {
      const text = stripInlineMarkdown(ol[3], options.keepLinkUrls);
      out.push(options.keepListBullets ? `${ol[1]}${ol[2]}. ${text}` : `${ol[1]}${text}`);
      continue;
    }

    out.push(stripInlineMarkdown(raw, options.keepLinkUrls));
  }

  let result = out.join("\n");
  if (options.collapseBlankLines) {
    result = result.replace(/\n{3,}/g, "\n\n");
  }
  return result.trim();
}

export function parseInlineSpans(input: string): InlineSpan[] {
  const spans: InlineSpan[] = [];
  const pattern =
    /(\[([^\]]+)\]\(([^)]+)\)|<(https?:\/\/[^>]+)>|`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\n]+)\*|_([^_\n]+)_)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      spans.push({ kind: "text", value: input.slice(lastIndex, match.index) });
    }

    if (match[2] !== undefined && match[3] !== undefined) {
      const href = match[3].trim();
      if (isSafeUrl(href)) {
        spans.push({ kind: "link", label: match[2], href });
      } else {
        spans.push({ kind: "text", value: match[2] });
      }
    } else if (match[4] !== undefined) {
      const href = match[4].trim();
      if (isSafeUrl(href)) {
        spans.push({ kind: "link", label: href, href });
      } else {
        spans.push({ kind: "text", value: href });
      }
    } else if (match[5] !== undefined) {
      spans.push({ kind: "code", value: match[5] });
    } else if (match[6] !== undefined || match[7] !== undefined) {
      spans.push({ kind: "bold", value: match[6] ?? match[7] });
    } else if (match[8] !== undefined || match[9] !== undefined) {
      spans.push({ kind: "italic", value: match[8] ?? match[9] });
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    spans.push({ kind: "text", value: input.slice(lastIndex) });
  }

  return spans.length > 0 ? spans : [{ kind: "text", value: input }];
}

export function parseMarkdownBlocks(md: string): MarkdownBlock[] {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fence = trimmed.match(/^```([\w-]*)\s*$/);
    if (fence) {
      const lang = fence[1] || "code";
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ kind: "code", language: lang, code: codeLines.join("\n") });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ kind: "hr" });
      i += 1;
      continue;
    }

    // Heading
    const heading = trimmed.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (heading) {
      blocks.push({
        kind: "heading",
        level: heading[1].length,
        spans: parseInlineSpans(heading[2]),
      });
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s*/, ""));
        i += 1;
      }
      blocks.push({
        kind: "quote",
        spans: parseInlineSpans(quoteLines.join(" ")),
      });
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(raw)) {
      const items: InlineSpan[][] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const text = lines[i].replace(/^\s*[-*+]\s+/, "").trim();
        items.push(parseInlineSpans(text));
        i += 1;
      }
      blocks.push({ kind: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(raw)) {
      const items: InlineSpan[][] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        const text = lines[i].replace(/^\s*\d+[.)]\s+/, "").trim();
        items.push(parseInlineSpans(text));
        i += 1;
      }
      blocks.push({ kind: "ol", items });
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i].trim()) &&
      !/^#{1,6}\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith(">") &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ kind: "paragraph", spans: parseInlineSpans(paraLines.join(" ")) });
  }

  return blocks;
}
