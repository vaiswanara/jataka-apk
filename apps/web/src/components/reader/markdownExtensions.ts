import { defaultSchema } from "rehype-sanitize";
import type { Lesson } from "../../lib/epata";

export interface TocHeading {
  id: string;
  text: string;
  level: number;
}

export type ObsidianCalloutType = "note" | "shloka" | "commentary" | "warning" | "tip";

const APPROVED_CALLOUTS = new Set<ObsidianCalloutType>([
  "note",
  "shloka",
  "commentary",
  "warning",
  "tip",
]);

const APPROVED_SPAN_CLASSES = [
  "red",
  "blue",
  "green",
  "orange",
  "purple",
  "gray",
  "kannada-serif",
  "kannada-sans",
  "kannada-tunga",
  "telugu-serif",
  "sanskrit-text",
  "md-highlight-text",
  "md-unresolved-link",
  "md-wikilink",
  "md-callout-title",
];

/**
 * Strict HTML sanitization schema for rehype-sanitize.
 * Blocks scripts, iframes, event handlers, arbitrary styles, and unsafe protocols.
 */
export const obsidianSanitizeSchema: typeof defaultSchema = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames || []).filter(
      (tag) => !["script", "iframe", "object", "embed", "style", "form"].includes(tag)
    ),
    "span",
    "mark",
    "del",
    "ins",
    "sup",
    "sub",
    "details",
    "summary",
  ],
  attributes: {
    ...defaultSchema.attributes,
    "*": (defaultSchema.attributes?.["*"] || []).filter(
      (attr) => attr !== "style" && !(typeof attr === "string" && attr.startsWith("on"))
    ),
    span: [["className", ...APPROVED_SPAN_CLASSES]],
    blockquote: ["dataCallout", "dataCalloutTitle", ["className", "md-callout"]],
    a: ["href", "title", "target", "rel", ["className", "md-wikilink"]],
    img: ["src", "alt", "title", "width", "height", "loading"],
    h1: ["id"],
    h2: ["id"],
    h3: ["id"],
    h4: ["id"],
    h5: ["id"],
    h6: ["id"],
    code: [["className", /^language-[\w-]+$/]],
    input: [
      ["type", "checkbox"],
      ["disabled", true],
      "checked",
    ],
  },
  protocols: {
    ...defaultSchema.protocols,
    href: ["http", "https", "mailto"],
    src: ["http", "https"],
  },
};

/**
 * Unicode-safe heading slugifier supporting English, Kannada, Telugu, and Devanagari.
 */
export function slugifyHeading(text: string): string {
  const normalized = text
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized || "section";
}

function getHastText(node: any): string {
  if (!node) return "";
  if (node.type === "text") return node.value || "";
  if (Array.isArray(node.children)) {
    return node.children.map(getHastText).join("");
  }
  return "";
}

/**
 * Rehype plugin that assigns unique, deterministic IDs to H1-H6 headings
 * (handling duplicate heading names and multilingual Unicode text).
 */
export function rehypeUnicodeSlug() {
  return (tree: any) => {
    const counts = new Map<string, number>();

    const visit = (node: any) => {
      if (!node || typeof node !== "object") return;
      if (node.type === "element" && /^h[1-6]$/.test(node.tagName)) {
        const text = getHastText(node).trim();
        const base = slugifyHeading(text);
        const seen = counts.get(base) || 0;
        counts.set(base, seen + 1);
        const uniqueId = seen === 0 ? base : `${base}-${seen}`;
        node.properties = node.properties || {};
        node.properties.id = uniqueId;
      }
      if (Array.isArray(node.children)) {
        for (const child of node.children) {
          visit(child);
        }
      }
    };

    visit(tree);
  };
}

/**
 * Extracts H1-H6 headings from raw Markdown (ignoring fenced code blocks & frontmatter)
 * using the exact same slugification & deduplication logic as rehypeUnicodeSlug.
 */
export function extractTocHeadings(markdown: string): TocHeading[] {
  if (!markdown) return [];
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const counts = new Map<string, number>();
  const headings: TocHeading[] = [];

  let inFence = false;
  let fenceChar = "";
  let i = 0;

  // Skip leading YAML frontmatter
  if (lines[0]?.trim() === "---") {
    i = 1;
    while (i < lines.length && lines[i].trim() !== "---" && lines[i].trim() !== "...") {
      i++;
    }
    i++;
  }

  for (; i < lines.length; i++) {
    const line = lines[i];
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
      } else if (marker === fenceChar) {
        inFence = false;
        fenceChar = "";
      }
      continue;
    }
    if (inFence) continue;

    const headingMatch = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!headingMatch) continue;

    const level = headingMatch[1].length;
    const rawText = headingMatch[2]
      .replace(/==([^=]+)==/g, "$1")
      .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
      .replace(/\[\[([^\]]+)\]\]/g, "$1")
      .replace(/<[^>]+>/g, "")
      .replace(/[*_`~]/g, "")
      .trim();

    if (!rawText) continue;

    const base = slugifyHeading(rawText);
    const seen = counts.get(base) || 0;
    counts.set(base, seen + 1);
    const id = seen === 0 ? base : `${base}-${seen}`;

    headings.push({ id, text: rawText, level });
  }

  return headings;
}

/**
 * Remark plugin: preserves single line breaks inside paragraphs/blockquotes
 * (essential for Sanskrit shlokas and traditional verse).
 */
export function remarkHardBreaks() {
  return (tree: any) => {
    const transformChildren = (node: any) => {
      if (!node || !Array.isArray(node.children)) return;
      if (node.type === "code" || node.type === "inlineCode") return;

      const nextChildren: any[] = [];
      for (const child of node.children) {
        if (child.type === "text" && typeof child.value === "string" && child.value.includes("\n")) {
          const parts = child.value.split("\n");
          parts.forEach((part: string, idx: number) => {
            if (part) {
              nextChildren.push({ type: "text", value: part });
            }
            if (idx < parts.length - 1) {
              nextChildren.push({ type: "break" });
            }
          });
        } else {
          transformChildren(child);
          nextChildren.push(child);
        }
      }
      node.children = nextChildren;
    };

    transformChildren(tree);
  };
}

/**
 * Remark plugin: converts Obsidian `==Important text==` into `<span class="md-highlight-text">`
 * without touching fenced code blocks, inline code, or escaped `\==` sequences.
 */
export function remarkObsidianHighlight() {
  return (tree: any, file?: any) => {
    const rawSource = typeof file?.value === "string" ? file.value : null;

    const visit = (node: any) => {
      if (!node || !Array.isArray(node.children)) return;
      if (node.type === "code" || node.type === "inlineCode") return;

      const nextChildren: any[] = [];
      for (const child of node.children) {
        if (child.type === "text" && typeof child.value === "string" && child.value.includes("==")) {
          let text = child.value;
          if (
            rawSource &&
            typeof child.position?.start?.offset === "number" &&
            typeof child.position?.end?.offset === "number"
          ) {
            const rawSlice = rawSource.slice(child.position.start.offset, child.position.end.offset);
            if (rawSlice.includes("\\==")) {
              text = rawSlice.replace(/\\=/g, "\uE000ESC_EQ\uE001");
            }
          }
          // Protect escaped \== sequences using a private-use placeholder
          const ESCAPED_TOKEN = "\uE000ESC_EQ\uE001";
          const safeText = text.replace(/\\==/g, ESCAPED_TOKEN);
          const regex = /==(?=\S)([\s\S]*?\S)==/g;
          let lastIdx = 0;
          let match: RegExpExecArray | null;
          let replaced = false;

          while ((match = regex.exec(safeText)) !== null) {
            replaced = true;
            if (match.index > lastIdx) {
              nextChildren.push({
                type: "text",
                value: safeText.slice(lastIdx, match.index).replaceAll(ESCAPED_TOKEN, "="),
              });
            }
            nextChildren.push({
              type: "emphasis",
              data: {
                hName: "span",
                hProperties: { className: ["md-highlight-text"] },
              },
              children: [
                {
                  type: "text",
                  value: match[1].replaceAll(ESCAPED_TOKEN, "="),
                },
              ],
            });
            lastIdx = match.index + match[0].length;
          }

          if (replaced) {
            if (lastIdx < safeText.length) {
              nextChildren.push({
                type: "text",
                value: safeText.slice(lastIdx).replaceAll(ESCAPED_TOKEN, "="),
              });
            }
            continue;
          }
          if (text !== child.value) {
            nextChildren.push({
              type: "text",
              value: text.replaceAll(ESCAPED_TOKEN, "="),
            });
            continue;
          }
        }
        visit(child);
        nextChildren.push(child);
      }
      node.children = nextChildren;
    };

    visit(tree);
  };
}

/**
 * Remark plugin: transforms Obsidian callouts (`> [!note]`, `> [!shloka]`, `> [!commentary]`, `> [!warning]`, `> [!tip]`).
 */
export function remarkObsidianCallouts() {
  const defaultTitles: Record<ObsidianCalloutType, string> = {
    note: "Note",
    shloka: "Shloka",
    commentary: "Commentary",
    warning: "Warning",
    tip: "Tip",
  };

  return (tree: any) => {
    const visit = (node: any) => {
      if (!node || !Array.isArray(node.children)) return;

      for (const child of node.children) {
        if (child.type === "blockquote" && Array.isArray(child.children) && child.children.length > 0) {
          const firstPara = child.children[0];
          if (firstPara?.type === "paragraph" && Array.isArray(firstPara.children) && firstPara.children.length > 0) {
            const firstText = firstPara.children[0];
            if (firstText?.type === "text" && typeof firstText.value === "string") {
              const match = firstText.value.match(/^\[!([a-zA-Z]+)\](?:[ \t]+([^\n]*))?(?:\n|$)/);
              if (match) {
                const rawType = match[1].toLowerCase() as ObsidianCalloutType;
                if (APPROVED_CALLOUTS.has(rawType)) {
                  const customTitle = (match[2] || "").trim() || defaultTitles[rawType];
                  child.data = child.data || {};
                  child.data.hProperties = {
                    ...(child.data.hProperties || {}),
                    className: ["md-callout"],
                    dataCallout: rawType,
                    dataCalloutTitle: customTitle,
                  };

                  const remaining = firstText.value.slice(match[0].length);
                  if (remaining) {
                    firstText.value = remaining;
                  } else {
                    firstPara.children.shift();
                    if (firstPara.children[0]?.type === "break") {
                      firstPara.children.shift();
                    }
                    if (firstPara.children.length === 0) {
                      child.children.shift();
                    }
                  }
                }
              }
            }
          }
        }
        visit(child);
      }
    };

    visit(tree);
  };
}

/**
 * Resolves an Obsidian [[Document Name]] target against published lessons in the catalog.
 */
export function resolvePublishedLessonLink(
  targetDoc: string,
  lessons: Lesson[]
): Lesson | undefined {
  const clean = targetDoc.trim().toLowerCase();
  if (!clean || !lessons.length) return undefined;

  const stripExt = (s: string) => s.replace(/\.md$/i, "").trim().toLowerCase();
  const normalizedTarget = stripExt(clean);

  return lessons.find((lesson) => {
    if (lesson.status === "OFF" || !lesson.markdownUrl) return false;
    const titleMatch = stripExt(lesson.title) === normalizedTarget;
    const idMatch = stripExt(lesson.id) === normalizedTarget;
    const fileName = lesson.markdownUrl.split("?")[0].split("/").pop() || "";
    const fileMatch = stripExt(decodeURIComponent(fileName)) === normalizedTarget;
    return titleMatch || idMatch || fileMatch;
  });
}

/**
 * Remark plugin: converts Obsidian `[[Document]]`, `[[Document#Heading]]`, `[[Document|Alias]]`
 * into safe links resolved against published lessons (or graceful fallback spans).
 */
export function remarkObsidianWikiLinks(options?: { lessons?: Lesson[] }) {
  const publishedLessons = options?.lessons || [];

  return (tree: any) => {
    const visit = (node: any) => {
      if (!node || !Array.isArray(node.children)) return;
      if (node.type === "code" || node.type === "inlineCode") return;

      const nextChildren: any[] = [];
      for (const child of node.children) {
        if (child.type === "text" && typeof child.value === "string" && child.value.includes("[[")) {
          const text = child.value;
          const regex = /(!?)\[\[([^\]\n]+)\]\]/g;
          let lastIdx = 0;
          let match: RegExpExecArray | null;
          let replaced = false;

          while ((match = regex.exec(text)) !== null) {
            replaced = true;
            if (match.index > lastIdx) {
              nextChildren.push({ type: "text", value: text.slice(lastIdx, match.index) });
            }

            const isEmbed = match[1] === "!";
            const inner = match[2].trim();
            const [targetPart, aliasPart] = inner.split("|");
            const [docNameRaw, headingRaw] = (targetPart || "").split("#");
            const docName = (docNameRaw || "").trim();
            const heading = (headingRaw || "").trim();
            const displayText = (aliasPart || (docName ? (heading ? `${docName} › ${heading}` : docName) : heading)).trim();

            if (!isEmbed && !docName && heading) {
              // Same-document heading link: [[#Heading]]
              nextChildren.push({
                type: "link",
                url: `#${slugifyHeading(heading)}`,
                data: { hProperties: { className: ["md-wikilink"] } },
                children: [{ type: "text", value: displayText }],
              });
            } else if (!isEmbed && docName) {
              const matchedLesson = resolvePublishedLessonLink(docName, publishedLessons);
              if (matchedLesson?.markdownUrl) {
                const hash = heading ? `#${slugifyHeading(heading)}` : "";
                nextChildren.push({
                  type: "link",
                  url: `${matchedLesson.markdownUrl}${hash}`,
                  data: {
                    hProperties: {
                      className: ["md-wikilink"],
                      title: `Open lesson: ${matchedLesson.title}`,
                    },
                  },
                  children: [{ type: "text", value: displayText }],
                });
              } else {
                nextChildren.push({
                  type: "emphasis",
                  data: {
                    hName: "span",
                    hProperties: {
                      className: ["md-unresolved-link"],
                      title: "Referenced document is not published in this catalog",
                    },
                  },
                  children: [{ type: "text", value: displayText }],
                });
              }
            } else {
              // Optional ![[...]] embed fallback
              nextChildren.push({
                type: "emphasis",
                data: {
                  hName: "span",
                  hProperties: {
                    className: ["md-unresolved-link"],
                    title: "Embedded note preview is unavailable",
                  },
                },
                children: [{ type: "text", value: `[Embedded: ${displayText}]` }],
              });
            }

            lastIdx = match.index + match[0].length;
          }

          if (replaced) {
            if (lastIdx < text.length) {
              nextChildren.push({ type: "text", value: text.slice(lastIdx) });
            }
            continue;
          }
        }
        visit(child);
        nextChildren.push(child);
      }
      node.children = nextChildren;
    };

    visit(tree);
  };
}
