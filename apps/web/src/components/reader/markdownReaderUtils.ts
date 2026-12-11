// ---------------------------------------------------------------------------
// Independent utilities for the Markdown Book Reader (e-PATA)
// Namespaced separately from DOCX reader, video progress, and lesson bookmarks.
// ---------------------------------------------------------------------------

export type MarkdownTheme = "light" | "sepia" | "dark";
export type MarkdownWidth = "narrow" | "normal" | "wide";
export type MarkdownLineHeight = "compact" | "normal" | "relaxed";
export type MarkdownFontOption = "auto" | "serif" | "sans" | "kannada" | "telugu" | "sanskrit";
export type MarkdownHighlightColor = "red" | "blue" | "green" | "orange" | "purple";
export type MarkdownReadingMode = "scroll" | "page";

export interface MarkdownReaderPrefs {
  theme: MarkdownTheme;
  fontFamily: MarkdownFontOption;
  fontSize: number;
  lineHeight: MarkdownLineHeight;
  pageWidth: MarkdownWidth;
  highlightColor: MarkdownHighlightColor;
  readingMode: MarkdownReadingMode;
}

export interface MarkdownReadingProgress {
  percent: number;
  headingId?: string;
  scrollTop: number;
  updatedAt: number;
}

export interface MarkdownBookmark {
  id: string;
  headingId?: string;
  title: string;
  percent: number;
  createdAt: number;
}

export interface MarkdownFetchResult {
  content: string;
  fromCache: boolean;
  resolvedUrl: string;
}

export const MD_PREFS_STORAGE_KEY = "epata_md_reader_prefs_v1";
export const MD_PROGRESS_STORAGE_KEY = "epata_md_progress_v1";
export const MD_BOOKMARKS_STORAGE_KEY = "epata_md_bookmarks_v1";
export const MD_CACHE_NAME = "epata-markdown-cache-v1";

export const DEFAULT_MD_PREFS: MarkdownReaderPrefs = {
  theme: "light",
  fontFamily: "auto",
  fontSize: 18,
  lineHeight: "normal",
  pageWidth: "normal",
  highlightColor: "red",
  readingMode: "scroll",
};

const APPROVED_PROTOCOLS = new Set(["http:", "https:"]);

/**
 * Validates a Markdown URL or relative path, blocking dangerous schemes.
 */
export function isValidMarkdownUrl(rawUrl?: string): boolean {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return false;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return false;

  // Relative paths like ./notes.md, /notes/KA01.md, or notes/KA01.md
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
    return !trimmed.startsWith("//");
  }

  try {
    const parsed = new URL(trimmed);
    return APPROVED_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Validates a hyperlink or image URL rendered inside Markdown content.
 */
export function isSafeLinkUrl(rawUrl?: string): boolean {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("#")) return true;
  if (/^(javascript|vbscript|data):/i.test(trimmed)) {
    // Allow safe inline raster images if ever present, block data:text/html etc.
    return /^data:image\/(png|jpe?g|gif|webp|avif);base64,/i.test(trimmed);
  }
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
    return !trimmed.startsWith("//");
  }
  try {
    const parsed = new URL(trimmed);
    return APPROVED_PROTOCOLS.has(parsed.protocol) || parsed.protocol === "mailto:";
  } catch {
    return false;
  }
}

/**
 * Resolves a relative image or document link against the Markdown source URL.
 */
export function resolveRelativeResourceUrl(targetUrl: string, baseMarkdownUrl: string): string {
  const trimmed = (targetUrl || "").trim();
  if (!trimmed || trimmed.startsWith("#") || /^(https?:|mailto:|data:image\/)/i.test(trimmed)) {
    return trimmed;
  }
  if (!baseMarkdownUrl) return trimmed;
  try {
    const originFallback =
      typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null"
        ? window.location.origin
        : "https://epata.local";
    const base = new URL(baseMarkdownUrl, originFallback);
    const resolved = new URL(trimmed, base);
    if (baseMarkdownUrl.startsWith("/") && !/^https?:/i.test(baseMarkdownUrl)) {
      return `${resolved.pathname}${resolved.search}${resolved.hash}`;
    }
    return resolved.toString();
  } catch {
    return trimmed;
  }
}

/**
 * Fetches a Markdown document as UTF-8 text with network-first + PWA Cache API offline fallback.
 * Never caches error responses. Supports AbortSignal to cancel stale requests.
 */
export async function fetchMarkdownDocument(
  rawUrl: string,
  signal?: AbortSignal
): Promise<MarkdownFetchResult> {
  if (!isValidMarkdownUrl(rawUrl)) {
    throw new Error("Invalid or unsupported Markdown URL.");
  }

  const originFallback =
    typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null"
      ? window.location.origin
      : "https://epata.local";
  const resolvedUrl = /^https?:/i.test(rawUrl.trim())
    ? rawUrl.trim()
    : new URL(rawUrl.trim(), originFallback).toString();

  const validateText = (text: string, contentType: string | null) => {
    if (!text || !text.trim()) {
      throw new Error("The Markdown document is empty.");
    }
    if (contentType && /text\/html/i.test(contentType) && /^\s*<!doctype\s+html/i.test(text)) {
      throw new Error("Received an HTML page instead of a Markdown document.");
    }
    return text;
  };

  try {
    const response = await fetch(resolvedUrl, {
      method: "GET",
      cache: "no-cache",
      signal,
      headers: {
        Accept: "text/markdown, text/plain;q=0.9, */*;q=0.8",
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to load Markdown document (HTTP ${response.status}).`);
    }

    const buffer = await response.arrayBuffer();
    const decoder = new TextDecoder("utf-8", { fatal: false });
    const content = validateText(decoder.decode(buffer), response.headers.get("content-type"));

    // Cache valid response for offline reading if Cache API is available
    if (typeof caches !== "undefined") {
      try {
        const cache = await caches.open(MD_CACHE_NAME);
        await cache.put(
          resolvedUrl,
          new Response(content, {
            status: 200,
            headers: { "Content-Type": "text/markdown; charset=utf-8" },
          })
        );
      } catch {
        // Ignore cache write errors (e.g. quota exceeded)
      }
    }

    return { content, fromCache: false, resolvedUrl };
  } catch (err: any) {
    if (err?.name === "AbortError" || signal?.aborted) {
      throw err;
    }

    // Attempt offline cache fallback
    if (typeof caches !== "undefined") {
      try {
        const cache = await caches.open(MD_CACHE_NAME);
        const cached = await cache.match(resolvedUrl);
        if (cached && cached.ok) {
          const cachedText = await cached.text();
          if (cachedText && cachedText.trim()) {
            return { content: cachedText, fromCache: true, resolvedUrl };
          }
        }
      } catch {
        // Ignore cache read errors
      }
    }

    if (err instanceof TypeError) {
      throw new Error(
        "Unable to fetch the Markdown document. Please check your network connection or CORS permissions."
      );
    }
    throw err instanceof Error ? err : new Error("Failed to load Markdown document.");
  }
}

/**
 * Safely downloads a remote or local resource using fetch+Blob when CORS permits,
 * falling back to opening in a new tab if CORS blocks the fetch.
 */
export async function downloadResourceSafely(url: string, fallbackFilename = "notes.md"): Promise<boolean> {
  if (!isSafeLinkUrl(url)) return false;
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    const urlName = url.split("?")[0].split("/").pop();
    link.download = urlName || fallbackFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return true;
  } catch {
    // Fallback: open in new tab when CORS restricts fetch
    window.open(url, "_blank", "noopener,noreferrer");
    return false;
  }
}

export function getMarkdownDocKey(markdownUrl: string, lessonId?: string): string {
  const base = lessonId ? `${lessonId}_${markdownUrl}` : markdownUrl;
  return base.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 140) || "default_md";
}

export function readMarkdownPrefs(): MarkdownReaderPrefs {
  try {
    const raw = localStorage.getItem(MD_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MD_PREFS };
    const parsed = JSON.parse(raw);
    return {
      theme: ["light", "sepia", "dark"].includes(parsed.theme) ? parsed.theme : DEFAULT_MD_PREFS.theme,
      fontFamily: ["auto", "serif", "sans", "kannada", "telugu", "sanskrit"].includes(parsed.fontFamily)
        ? parsed.fontFamily
        : DEFAULT_MD_PREFS.fontFamily,
      fontSize:
        typeof parsed.fontSize === "number" && parsed.fontSize >= 14 && parsed.fontSize <= 28
          ? parsed.fontSize
          : DEFAULT_MD_PREFS.fontSize,
      lineHeight: ["compact", "normal", "relaxed"].includes(parsed.lineHeight)
        ? parsed.lineHeight
        : DEFAULT_MD_PREFS.lineHeight,
      pageWidth: ["narrow", "normal", "wide"].includes(parsed.pageWidth)
        ? parsed.pageWidth
        : DEFAULT_MD_PREFS.pageWidth,
      highlightColor: ["red", "blue", "green", "orange", "purple"].includes(parsed.highlightColor)
        ? parsed.highlightColor
        : DEFAULT_MD_PREFS.highlightColor,
      readingMode: ["scroll", "page"].includes(parsed.readingMode)
        ? parsed.readingMode
        : DEFAULT_MD_PREFS.readingMode,
    };
  } catch {
    return { ...DEFAULT_MD_PREFS };
  }
}

export function saveMarkdownPrefs(prefs: MarkdownReaderPrefs): void {
  try {
    localStorage.setItem(MD_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {}
}

export function readMarkdownProgress(docKey: string): MarkdownReadingProgress | null {
  try {
    const raw = localStorage.getItem(MD_PROGRESS_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, MarkdownReadingProgress>;
    return map[docKey] || null;
  } catch {
    return null;
  }
}

export function saveMarkdownProgress(docKey: string, entry: MarkdownReadingProgress): void {
  try {
    const raw = localStorage.getItem(MD_PROGRESS_STORAGE_KEY);
    const map: Record<string, MarkdownReadingProgress> = raw ? JSON.parse(raw) : {};
    map[docKey] = entry;
    localStorage.setItem(MD_PROGRESS_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

export function readMarkdownBookmarks(docKey: string): MarkdownBookmark[] {
  try {
    const raw = localStorage.getItem(MD_BOOKMARKS_STORAGE_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, MarkdownBookmark[]>;
    return Array.isArray(map[docKey]) ? map[docKey] : [];
  } catch {
    return [];
  }
}

export function saveMarkdownBookmarks(docKey: string, list: MarkdownBookmark[]): void {
  try {
    const raw = localStorage.getItem(MD_BOOKMARKS_STORAGE_KEY);
    const map: Record<string, MarkdownBookmark[]> = raw ? JSON.parse(raw) : {};
    map[docKey] = list;
    localStorage.setItem(MD_BOOKMARKS_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

/**
 * Clears temporary search highlights from a DOM container without altering document content.
 */
export function clearSearchHighlights(container: HTMLElement | null): void {
  if (!container) return;
  const marks = container.querySelectorAll("mark.md-search-match");
  marks.forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    parent.replaceChild(document.createTextNode(mark.textContent || ""), mark);
    parent.normalize();
  });
}

/**
 * Highlights search matches inside readable DOM text nodes (supports Unicode: Kannada, Telugu, Sanskrit, English).
 * Returns the total number of matches and the active match element (if any).
 */
export function applySearchHighlights(
  container: HTMLElement | null,
  query: string,
  activeIndex: number
): { total: number; activeElement: HTMLElement | null } {
  clearSearchHighlights(container);
  const trimmed = query.trim();
  if (!container || !trimmed) return { total: 0, activeElement: null };

  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);
  const matchesToReplace: Array<{ node: Text; fragments: Node[] }> = [];
  let count = 0;
  let activeElement: HTMLElement | null = null;

  let currentNode: Node | null;
  while ((currentNode = walker.nextNode())) {
    const textNode = currentNode as Text;
    const parentEl = textNode.parentElement;
    if (parentEl && ["SCRIPT", "STYLE", "BUTTON", "TEXTAREA", "INPUT"].includes(parentEl.tagName)) {
      continue;
    }

    const text = textNode.nodeValue;
    if (!text) continue;

    const regex = new RegExp(escaped, "giu");
    let match: RegExpExecArray | null;
    let lastIdx = 0;
    let hasMatch = false;
    const fragments: Node[] = [];

    while ((match = regex.exec(text)) !== null) {
      hasMatch = true;
      count++;
      const start = match.index;
      const end = start + match[0].length;

      if (start > lastIdx) {
        fragments.push(document.createTextNode(text.slice(lastIdx, start)));
      }

      const mark = document.createElement("mark");
      const isActive = count === activeIndex;
      mark.className = isActive ? "md-search-match md-search-match-active" : "md-search-match";
      mark.textContent = match[0];
      if (isActive) {
        activeElement = mark;
      }
      fragments.push(mark);

      lastIdx = end;
      if (regex.lastIndex === start) {
        regex.lastIndex++;
      }
    }

    if (hasMatch) {
      if (lastIdx < text.length) {
        fragments.push(document.createTextNode(text.slice(lastIdx)));
      }
      matchesToReplace.push({ node: textNode, fragments });
    }
  }

  for (const { node, fragments } of matchesToReplace) {
    const parent = node.parentNode;
    if (!parent) continue;
    for (const frag of fragments) {
      parent.insertBefore(frag, node);
    }
    parent.removeChild(node);
  }

  return { total: count, activeElement };
}
