// ---------------------------------------------------------------------------
// e-Jataka 1.0 - e-PATA Learning Portal Helper & Storage Service
// Manages lesson catalog, playback positions, bookmarks, and backups
// ---------------------------------------------------------------------------

import defaultLessonsData from "../data/lessons.json";
import { loadServerConfig, getActiveLessonsFeedUrl } from "./config";

export type LessonResourceType = "markdown" | "docx" | "pdf" | "notebook" | "url";

export interface LessonResource {
  type: LessonResourceType;
  url: string;
  label?: string;
}

export interface Lesson {
  id: string;
  playlist: string;
  title: string;
  videoUrl?: string;
  videoId?: string;
  pdfLink?: string;
  notebookUrl?: string;
  docxUrl?: string;
  markdownUrl?: string;
  url?: string;
  resources?: LessonResource[];
  thumbnail?: string;
  status: "ON" | "OFF";
}

export interface WatchProgressItem {
  lastPosition: number;
  duration: number;
  watched: boolean;
  updatedAt?: number;
}

export type WatchProgressMap = Record<string, WatchProgressItem>;
export type BookmarksMap = Record<string, boolean>;

export const EPATA_LESSONS_CACHE_KEY = "epata_lessons_cache";
export const EPATA_COURSE_PDFS_CACHE_KEY = "epata_course_pdfs_cache";
export const EPATA_PROGRESS_KEY = "epata_progress";

let cachedCoursePdfs: Record<string, string> = {};

function saveCoursePdfsCache(rawMap: unknown): void {
  if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) {
    cachedCoursePdfs = {};
    try { localStorage.removeItem(EPATA_COURSE_PDFS_CACHE_KEY); } catch {}
    return;
  }
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawMap as Record<string, unknown>)) {
    if (typeof v === "string" && v.trim()) {
      clean[k] = v.trim();
    }
  }
  cachedCoursePdfs = clean;
  try {
    localStorage.setItem(EPATA_COURSE_PDFS_CACHE_KEY, JSON.stringify(clean));
  } catch {}
}

export function getCoursePdfUrl(playlist?: string): string {
  if (!playlist) return "";
  if (cachedCoursePdfs[playlist]) return cachedCoursePdfs[playlist];
  try {
    const raw = localStorage.getItem(EPATA_COURSE_PDFS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>;
      cachedCoursePdfs = parsed || {};
      return cachedCoursePdfs[playlist] || "";
    }
  } catch {}
  return "";
}
export const EPATA_BOOKMARKS_KEY = "epata_bookmarks";
export const EPATA_LAST_PLAYLIST_KEY = "epata_last_playlist";
export const EPATA_LAST_LESSON_KEY = "epata_last_lesson_id";

/**
 * Extracts standard 11-char YouTube ID from any format:
 * - Direct ID: QSoXOqu8Z8E
 * - Full Watch URL: https://www.youtube.com/watch?v=QSoXOqu8Z8E
 * - Short URL: https://youtu.be/QSoXOqu8Z8E
 * - Embed URL: https://www.youtube.com/embed/QSoXOqu8Z8E
 */
export function extractYoutubeId(input?: string): string {
  if (!input) return "";
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/
  );
  return match ? match[1] : trimmed;
}

function sanitizeNotebookUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
    parsed.searchParams.delete("authuser");
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

/**
 * Normalizes a lesson ensuring videoId, videoUrl, and thumbnail are properly set.
 */
export function normalizeLesson(raw: Partial<Lesson>): Lesson {
  const vid = extractYoutubeId(raw.videoId || raw.videoUrl || "");
  const videoUrl = raw.videoUrl || (vid ? `https://www.youtube.com/watch?v=${vid}` : "");
  const thumbnail =
    raw.thumbnail || (vid ? `https://img.youtube.com/vi/${vid}/mqdefault.jpg` : "");

  // Normalize optional multi-resource array
  const VALID_TYPES = new Set<LessonResourceType>(["markdown", "docx", "pdf", "notebook", "url"]);
  const rawResources = Array.isArray(raw.resources) ? raw.resources : [];
  const resources: LessonResource[] = rawResources
    .filter((r): r is LessonResource => Boolean(r && typeof r.url === "string" && r.url.trim() && VALID_TYPES.has(r.type)))
    .map((r) => ({
      type: r.type,
      url: r.type === "notebook" ? sanitizeNotebookUrl(r.url) : r.url.trim(),
      ...(r.label && r.label.trim() ? { label: r.label.trim() } : {}),
    }))
    .filter((r) => Boolean(r.url));

  const firstOfType = (t: LessonResourceType) => resources.find((r) => r.type === t)?.url || "";

  const docxUrl = (raw.docxUrl || "").trim() || firstOfType("docx");
  const url = (raw.url || (raw as any).linkUrl || "").trim() || firstOfType("url");

  const markdownUrl = (typeof raw.markdownUrl === "string" ? raw.markdownUrl.trim() : "") || firstOfType("markdown");
  const pdfLink = (raw.pdfLink || "").trim() || firstOfType("pdf");
  const notebookUrl = sanitizeNotebookUrl(raw.notebookUrl) || firstOfType("notebook");

  return {
    id: raw.id || `${raw.playlist || "general"}_${vid}`,
    playlist: raw.playlist || "Vedic Astrology",
    title: raw.title || "Untitled Lesson",
    videoId: vid,
    videoUrl,
    pdfLink,
    notebookUrl,
    docxUrl,
    markdownUrl,
    url,
    ...(resources.length > 0 ? { resources } : {}),
    thumbnail,
    status: raw.status === "OFF" ? "OFF" : "ON",
  };
}

/**
 * Returns the unified, deduplicated list of resources for a lesson,
 * merging legacy single-URL fields and the multi-resource `resources` array.
 */
export function getLessonResources(lesson: Lesson): LessonResource[] {
  const list: LessonResource[] = [];
  const seen = new Set<string>();
  const pushUnique = (type: LessonResourceType, url?: string, label?: string) => {
    const clean = (url || "").trim();
    if (!clean) return;
    const key = `${type}::${clean}`;
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ type, url: clean, ...(label ? { label } : {}) });
  };

  if (Array.isArray(lesson.resources)) {
    for (const r of lesson.resources) {
      pushUnique(r.type, r.url, r.label);
    }
  }
  pushUnique("docx", lesson.docxUrl);
  pushUnique("markdown", lesson.markdownUrl);
  pushUnique("pdf", lesson.pdfLink);
  pushUnique("notebook", lesson.notebookUrl);
  pushUnique("url", lesson.url);

  return list;
}

/**
 * Checks whether a resource URL points to a `.json` file (ignoring query strings or hashes).
 */
export function isJsonResourceUrl(rawUrl?: string): boolean {
  const clean = (rawUrl || "").trim();
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    return parsed.pathname.toLowerCase().endsWith(".json");
  } catch {
    return clean.split(/[?#]/)[0].toLowerCase().endsWith(".json");
  }
}

/**
 * Loads lessons with multi-tier fallback:
 * 1. Remote API / public JSON fetch
 * 2. LocalStorage cache
 * 3. Bundled lessons.json fallback (instant offline support)
 */
export async function loadLessons(): Promise<Lesson[]> {
  const bundled = ((defaultLessonsData as { lessons?: unknown[] })?.lessons || []).map((l) =>
    normalizeLesson(l as Partial<Lesson>)
  );

  // Load server config (config.json) if not loaded yet
  try {
    await loadServerConfig();
  } catch {}

  const targetUrl = getActiveLessonsFeedUrl();

  // Tier 1: Fetch from active lessons feed URL (e.g. from config.json or custom setting)
  try {
    const res = await fetch(targetUrl, { cache: "no-cache" });
    if (res.ok) {
      const data = await res.json();
      const list = Array.isArray(data) ? data : data?.lessons;
      if (Array.isArray(list) && list.length > 0) {
        if (!Array.isArray(data)) saveCoursePdfsCache(data?.coursePdfs);
        const normalized = list.map((l) => normalizeLesson(l as Partial<Lesson>));
        try {
          localStorage.setItem(EPATA_LESSONS_CACHE_KEY, JSON.stringify(normalized));
        } catch {}
        return normalized;
      }
    }
  } catch {
    // If targetUrl failed, attempt fallback to local ./lessons.json
    if (targetUrl !== "./lessons.json" && !targetUrl.endsWith("/lessons.json")) {
      try {
        const fallbackRes = await fetch("./lessons.json", { cache: "no-cache" });
        if (fallbackRes.ok) {
          const fallbackData = await fallbackRes.json();
          const fallbackList = Array.isArray(fallbackData) ? fallbackData : fallbackData?.lessons;
          if (Array.isArray(fallbackList) && fallbackList.length > 0) {
            const normalized = fallbackList.map((l) => normalizeLesson(l as Partial<Lesson>));
            try {
              localStorage.setItem(EPATA_LESSONS_CACHE_KEY, JSON.stringify(normalized));
            } catch {}
            return normalized;
          }
        }
      } catch {}
    }
  }

  try {
    const cached = localStorage.getItem(EPATA_LESSONS_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((l) => normalizeLesson(l as Partial<Lesson>));
      }
    }
  } catch {}

  return bundled;
}

export function readWatchProgress(): WatchProgressMap {
  try {
    const raw = localStorage.getItem(EPATA_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as WatchProgressMap) : {};
  } catch {
    return {};
  }
}

export function saveWatchProgress(progress: WatchProgressMap): void {
  try {
    localStorage.setItem(EPATA_PROGRESS_KEY, JSON.stringify(progress));
  } catch {}
}

export function updateSingleLessonProgress(
  videoId: string,
  time: number,
  duration: number,
  forceWatched?: boolean
): WatchProgressMap {
  if (!videoId) return readWatchProgress();
  const current = readWatchProgress();
  const dur = duration > 0 ? duration : (current[videoId]?.duration || 0);
  const ratio = dur > 0 ? time / dur : 0;
  const isWatched = forceWatched !== undefined ? forceWatched : ratio > 0.9 || !!current[videoId]?.watched;

  const updated: WatchProgressMap = {
    ...current,
    [videoId]: {
      lastPosition: Math.floor(time),
      duration: Math.floor(dur),
      watched: isWatched,
      updatedAt: Date.now(),
    },
  };
  saveWatchProgress(updated);
  return updated;
}

export function readBookmarks(): BookmarksMap {
  try {
    const raw = localStorage.getItem(EPATA_BOOKMARKS_KEY);
    return raw ? (JSON.parse(raw) as BookmarksMap) : {};
  } catch {
    return {};
  }
}

export function saveBookmarks(bookmarks: BookmarksMap): void {
  try {
    localStorage.setItem(EPATA_BOOKMARKS_KEY, JSON.stringify(bookmarks));
  } catch {}
}

export function toggleLessonBookmark(videoId: string): BookmarksMap {
  const current = readBookmarks();
  const updated = { ...current };
  if (updated[videoId]) {
    delete updated[videoId];
  } else {
    updated[videoId] = true;
  }
  saveBookmarks(updated);
  return updated;
}

export function readLastPlaylist(): string {
  try {
    return localStorage.getItem(EPATA_LAST_PLAYLIST_KEY) || "";
  } catch {
    return "";
  }
}

export function saveLastPlaylist(playlist: string): void {
  try {
    localStorage.setItem(EPATA_LAST_PLAYLIST_KEY, playlist);
  } catch {}
}

export function readLastLessonId(): string {
  try {
    return localStorage.getItem(EPATA_LAST_LESSON_KEY) || "";
  } catch {
    return "";
  }
}

export function saveLastLessonId(lessonId: string): void {
  try {
    localStorage.setItem(EPATA_LAST_LESSON_KEY, lessonId);
  } catch {}
}

export function formatTimeSeconds(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds <= 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}:${remMins < 10 ? "0" : ""}${remMins}:${secs < 10 ? "0" : ""}${secs}`;
  }
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}
