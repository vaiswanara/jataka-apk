// ---------------------------------------------------------------------------
// e-Jataka 1.0 - Runtime App Configuration Service (config.json)
// Allows configuring remote or local feed URLs for broadcast.json & lessons.json
// without requiring rebuild or code modification.
// ---------------------------------------------------------------------------

export interface AppConfig {
  broadcastFeedUrl: string;
  lessonsFeedUrl: string;
  liveClassesFeedUrl?: string;
  generalFeedUrl?: string;
  presetsIndexUrl?: string;
}

export const DEFAULT_CONFIG: AppConfig = {
  broadcastFeedUrl: "https://vaiswanara.github.io/epata-data/broadcast.json",
  lessonsFeedUrl: "https://vaiswanara.github.io/epata-data/lessons.json",
  liveClassesFeedUrl: "https://vaiswanara.github.io/epata-data/live-classes.json",
  generalFeedUrl: "https://vaiswanara.github.io/epata-data/general.json",
  presetsIndexUrl: "https://vaiswanara.github.io/epata-data/presets-index.json",
};

export const LOCAL_FEED_CONFIG: AppConfig = {
  broadcastFeedUrl: "./broadcast.json",
  lessonsFeedUrl: "./lessons.json",
};

export const STORAGE_KEY_CUSTOM_BROADCAST = "ejataka-messages-feed-url";
export const STORAGE_KEY_CUSTOM_LESSONS = "ejataka-lessons-feed-url";
export const CONFIG_CHANGED_EVENT = "ejataka-config-changed";

let cachedServerConfig: AppConfig | null = null;
let fetchPromise: Promise<AppConfig> | null = null;

/**
 * Loads config.json from public/dist directory at runtime.
 */
export async function loadServerConfig(): Promise<AppConfig> {
  if (cachedServerConfig) {
    return cachedServerConfig;
  }
  if (fetchPromise) {
    return fetchPromise;
  }

  fetchPromise = (async () => {
    try {
      const res = await fetch("./config.json", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        cachedServerConfig = {
          broadcastFeedUrl:
            typeof data.broadcastFeedUrl === "string" && data.broadcastFeedUrl.trim()
              ? data.broadcastFeedUrl.trim()
              : DEFAULT_CONFIG.broadcastFeedUrl,
          lessonsFeedUrl:
            typeof data.lessonsFeedUrl === "string" && data.lessonsFeedUrl.trim()
              ? data.lessonsFeedUrl.trim()
              : DEFAULT_CONFIG.lessonsFeedUrl,
          liveClassesFeedUrl: typeof data.liveClassesFeedUrl === "string"
            ? data.liveClassesFeedUrl.trim() || DEFAULT_CONFIG.liveClassesFeedUrl
            : DEFAULT_CONFIG.liveClassesFeedUrl,
          generalFeedUrl: typeof data.generalFeedUrl === "string"
            ? data.generalFeedUrl.trim() || DEFAULT_CONFIG.generalFeedUrl
            : DEFAULT_CONFIG.generalFeedUrl,
        };
        return cachedServerConfig;
      }
    } catch {
      // Offline or network error, fallback to defaults
    }
    cachedServerConfig = { ...DEFAULT_CONFIG };
    return cachedServerConfig;
  })();

  return fetchPromise;
}

/**
 * Normalizes broadcast feed URLs (e.g. converting GitHub Gist web links to raw links).
 */
export function normalizeFeedUrl(url: string, defaultUrl: string): string {
  if (!url) return defaultUrl;
  const trimmed = url.trim();
  if (!trimmed) return defaultUrl;

  // Convert gist.github.com/user/id -> gist.githubusercontent.com/user/id/raw
  const gistMatch = trimmed.match(
    /^https?:\/\/gist\.github\.com\/([^/]+)\/([a-f0-9]+)(?:\/raw)?(?:\/.*)?$/i
  );
  if (gistMatch) {
    return `https://gist.githubusercontent.com/${gistMatch[1]}/${gistMatch[2]}/raw`;
  }

  // Convert github.com/user/repo/blob/... -> raw.githubusercontent.com/user/repo/...
  const ghBlobMatch = trimmed.match(
    /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/i
  );
  if (ghBlobMatch) {
    return `https://raw.githubusercontent.com/${ghBlobMatch[1]}/${ghBlobMatch[2]}/${ghBlobMatch[3]}/${ghBlobMatch[4]}`;
  }

  return trimmed;
}

/**
 * Gets currently active broadcast feed URL (priority: user custom setting -> config.json -> default).
 */
export function getActiveBroadcastFeedUrl(): string {
  try {
    const custom = localStorage.getItem(STORAGE_KEY_CUSTOM_BROADCAST);
    if (custom && custom.trim().length > 0) {
      return normalizeFeedUrl(custom, DEFAULT_CONFIG.broadcastFeedUrl);
    }
  } catch {}
  return cachedServerConfig?.broadcastFeedUrl || DEFAULT_CONFIG.broadcastFeedUrl;
}

/**
 * Gets currently active lessons feed URL (priority: user custom setting -> config.json -> default).
 */
export function getActiveLessonsFeedUrl(): string {
  try {
    const custom = localStorage.getItem(STORAGE_KEY_CUSTOM_LESSONS);
    if (custom && custom.trim().length > 0) {
      return normalizeFeedUrl(custom, DEFAULT_CONFIG.lessonsFeedUrl);
    }
  } catch {}
  return cachedServerConfig?.lessonsFeedUrl || DEFAULT_CONFIG.lessonsFeedUrl;
}

/**
 * Sets a custom broadcast feed URL (or pass empty to reset).
 */
export function setCustomBroadcastFeedUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) {
      localStorage.removeItem(STORAGE_KEY_CUSTOM_BROADCAST);
    } else {
      localStorage.setItem(STORAGE_KEY_CUSTOM_BROADCAST, normalizeFeedUrl(trimmed, DEFAULT_CONFIG.broadcastFeedUrl));
    }
    notifyConfigChanged();
  } catch {}
}

/**
 * Sets a custom lessons feed URL (or pass empty to reset).
 */
export function setCustomLessonsFeedUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) {
      localStorage.removeItem(STORAGE_KEY_CUSTOM_LESSONS);
    } else {
      localStorage.setItem(STORAGE_KEY_CUSTOM_LESSONS, normalizeFeedUrl(trimmed, DEFAULT_CONFIG.lessonsFeedUrl));
    }
    notifyConfigChanged();
  } catch {}
}

/**
 * Resets custom feed URLs to config.json server defaults.
 */
export function resetFeedUrlsToDefaults(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_CUSTOM_BROADCAST);
    localStorage.removeItem(STORAGE_KEY_CUSTOM_LESSONS);
    notifyConfigChanged();
  } catch {}
}

/**
 * Quick switch to local relative files (./broadcast.json & ./lessons.json).
 */
export function setUseLocalFiles(): void {
  try {
    localStorage.setItem(STORAGE_KEY_CUSTOM_BROADCAST, "./broadcast.json");
    localStorage.setItem(STORAGE_KEY_CUSTOM_LESSONS, "./lessons.json");
    notifyConfigChanged();
  } catch {}
}

/**
 * Checks if current configuration is set to use local files.
 */
export function isUsingLocalFiles(): boolean {
  const b = getActiveBroadcastFeedUrl();
  const l = getActiveLessonsFeedUrl();
  return (b === "./broadcast.json" || b.endsWith("/broadcast.json")) &&
         (l === "./lessons.json" || l.endsWith("/lessons.json"));
}

export function notifyConfigChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CONFIG_CHANGED_EVENT));
  }
}
