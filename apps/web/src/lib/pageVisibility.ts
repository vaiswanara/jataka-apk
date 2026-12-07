import { useEffect, useState } from "react";
import defaultGeneralData from "../data/general.json";
import { loadServerConfig } from "./config";
import type { AppPageId } from "../components/Sidebar";

export type PageVisibilityMap = Partial<Record<AppPageId, boolean>>;

export const PAGE_VISIBILITY_CACHE_KEY = "ejataka_page_visibility_cache";
export const PAGE_VISIBILITY_CHANGED_EVENT = "ejataka-page-visibility-changed";

const DEFAULT_PAGES: PageVisibilityMap = (defaultGeneralData as { pages?: PageVisibilityMap })?.pages || {};

export function readPageVisibility(): PageVisibilityMap {
  try {
    const raw = localStorage.getItem(PAGE_VISIBILITY_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return { ...DEFAULT_PAGES, ...parsed };
      }
    }
  } catch {}
  return { ...DEFAULT_PAGES };
}

export function isPageEnabled(pageId: string, map: PageVisibilityMap = readPageVisibility()): boolean {
  if (pageId === "home" || pageId === "whats-new" || pageId === "refresh") {
    return true;
  }
  return map[pageId as AppPageId] !== false;
}

function parseGeneralPayload(data: unknown): PageVisibilityMap | null {
  if (!data || typeof data !== "object") return null;
  const rawPages = (data as { pages?: unknown }).pages;
  if (!rawPages || typeof rawPages !== "object" || Array.isArray(rawPages)) return null;

  const normalized: PageVisibilityMap = {};
  for (const [key, val] of Object.entries(rawPages as Record<string, unknown>)) {
    if (typeof val === "boolean") {
      normalized[key as AppPageId] = val;
    }
  }
  return normalized;
}

let lastFetchAt = 0;

export async function refreshPageVisibility(force = false): Promise<PageVisibilityMap> {
  const now = Date.now();
  if (!force && now - lastFetchAt < 15000) {
    return readPageVisibility();
  }
  lastFetchAt = now;

  let targetUrl = "./general.json";
  try {
    const config = await loadServerConfig();
    if (config.generalFeedUrl) {
      targetUrl = config.generalFeedUrl;
    }
  } catch {}

  const fetchNoCache = async (url: string): Promise<PageVisibilityMap | null> => {
    const sep = url.includes("?") ? "&" : "?";
    const res = await fetch(`${url}${sep}_t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    return parseGeneralPayload(await res.json());
  };

  let nextPages: PageVisibilityMap | null = null;
  try {
    nextPages = await fetchNoCache(targetUrl);
  } catch {}

  if (!nextPages && targetUrl !== "./general.json") {
    try {
      nextPages = await fetchNoCache("./general.json");
    } catch {}
  }

  if (nextPages) {
    const merged = { ...DEFAULT_PAGES, ...nextPages };
    try {
      localStorage.setItem(PAGE_VISIBILITY_CACHE_KEY, JSON.stringify(merged));
    } catch {}
    window.dispatchEvent(new CustomEvent(PAGE_VISIBILITY_CHANGED_EVENT, { detail: merged }));
    return merged;
  }

  return readPageVisibility();
}

export function usePageVisibility(): PageVisibilityMap {
  const [visibility, setVisibility] = useState<PageVisibilityMap>(() => readPageVisibility());

  useEffect(() => {
    const handleUpdate = (event: Event) => {
      const detail = (event as CustomEvent<PageVisibilityMap>)?.detail;
      setVisibility(detail || readPageVisibility());
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refreshPageVisibility();
      }
    };

    const handleFocus = () => {
      void refreshPageVisibility();
    };

    window.addEventListener(PAGE_VISIBILITY_CHANGED_EVENT, handleUpdate);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    void refreshPageVisibility(true);

    return () => {
      window.removeEventListener(PAGE_VISIBILITY_CHANGED_EVENT, handleUpdate);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  return visibility;
}
