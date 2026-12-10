// ---------------------------------------------------------------------------
// e-Jataka - Master Backup & Two-Way Sync Merge Service
// Shared by Settings (Manual Master Backup/Restore) and Google Drive Cloud Sync
// ---------------------------------------------------------------------------

import { writeMirroredStorage } from "./indexedDbStore";
import {
  mergeBirthProfilesWithSync,
  readBirthProfiles,
  readProfileTombstones,
} from "./profiles";
import {
  createFinderBackup,
  restoreFinderBackup,
} from "./sunriseSavedSearches";
import {
  createJatakaAnalyzerBackup,
  restoreJatakaAnalyzerBackup,
} from "./jatakaAnalyzer";
import {
  readActiveMatchProfileId,
  readActiveMatchTopicId,
  readMatchProfiles,
  readMatchTopics,
  writeActiveMatchProfileId,
  writeActiveMatchTopicId,
  writeMatchProfiles,
  writeMatchTopics,
  type MatchProfile,
  type MatchTopic,
} from "./matchConditions";
import {
  MATRIMONY_BOOKS_CHANGE_EVENT,
  MATRIMONY_BOOKS_STORAGE_KEY,
  mergeMatrimonyBooksWithSync,
  readMatrimonyBookTombstones,
} from "./matrimonyBook";

const SYNC_DEVICE_ID_KEY = "ejataka-sync-device-id";
const LOCAL_MODIFIED_AT_KEY = "ejataka-local-modified-at";
const MODULE_TIMESTAMPS_KEY = "ejataka-module-timestamps";
const MODULE_HASHES_KEY = "ejataka-module-hashes";

export interface MasterBackupPayload {
  appName: "e-Jataka";
  version: string;
  type: "master-backup";
  exportedAt: string;
  syncMeta?: {
    deviceId: string;
    exportedAtMs: number;
    moduleTimestamps?: Record<string, number>;
  };
  data: {
    settings: string | null;
    birthProfiles: string | null;
    profileTombstones?: Record<string, number>;
    panchangaTables: string | null;
    muhurthaFinder: unknown;
    globalNotes: string | null;
    eclipseEvents: string | null;
    chartOptions: string | null;
    theme: string | null;
    collapsedSections: string | null;
    epataProgress: string | null;
    epataBookmarks: string | null;
    epataLastPlaylist: string | null;
    epataLastLessonId: string | null;
    matchProfiles: string | null;
    activeMatchProfileId: string | null;
    matchFinder: unknown;
    jatakaAnalyzer: unknown;
    matrimonyBooks: string | null;
    matrimonyBookTombstones?: Record<string, number>;
    consultationNotes?: string | null;
    workspacePresets?: string | null;
  };
}

export function getSyncDeviceId(): string {
  try {
    const existing = localStorage.getItem(SYNC_DEVICE_ID_KEY);
    if (existing) return existing;
    const generated = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(SYNC_DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return "dev_unknown";
  }
}

export function markLocalDataModified(timestamp = Date.now()): void {
  try {
    localStorage.setItem(LOCAL_MODIFIED_AT_KEY, String(timestamp));
  } catch { }
}

export function getLocalDataModifiedAt(): number {
  try {
    const raw = localStorage.getItem(LOCAL_MODIFIED_AT_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

export function buildMatchFinderFullBackup() {
  const topics = readMatchTopics();
  const activeTopicId = readActiveMatchTopicId(topics);
  const profilesByTopic: Record<string, MatchProfile[]> = {};
  const activeProfileByTopic: Record<string, string> = {};
  for (const t of topics) {
    const list = readMatchProfiles(t.id);
    profilesByTopic[t.id] = list;
    activeProfileByTopic[t.id] = readActiveMatchProfileId(list, t.id);
  }
  const defaultProfiles = profilesByTopic.both ?? readMatchProfiles();
  return {
    appName: "e-Jataka",
    version: "1.0",
    type: "match-profiles-backup",
    exportedAt: new Date().toISOString(),
    activeTopicId,
    topics,
    profilesByTopic,
    activeProfileByTopic,
    activeProfileId: activeProfileByTopic[activeTopicId] ?? readActiveMatchProfileId(defaultProfiles),
    profiles: defaultProfiles,
  };
}

export function restoreMatchFinderFullBackup(parsed: unknown): { added: number; updated: number; topicsCount: number } {
  const obj = parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : null;

  if (obj && Array.isArray(obj.topics) && obj.profilesByTopic && typeof obj.profilesByTopic === "object") {
    const validTopics = (obj.topics as MatchTopic[]).filter(
      (t) => t && typeof t.id === "string" && t.id && typeof t.label === "string" && t.label.trim(),
    );
    if (validTopics.length > 0) {
      writeMatchTopics(validTopics);
      if (typeof obj.activeTopicId === "string" && validTopics.some((t) => t.id === obj.activeTopicId)) {
        writeActiveMatchTopicId(obj.activeTopicId);
      }
      const byTopic = obj.profilesByTopic as Record<string, MatchProfile[]>;
      const activeByTopic = (obj.activeProfileByTopic ?? {}) as Record<string, string>;
      let added = 0;
      let updated = 0;
      for (const t of validTopics) {
        const incoming = Array.isArray(byTopic[t.id]) ? byTopic[t.id] : [];
        const existing = readMatchProfiles(t.id);
        const merged = [...existing];
        for (const item of incoming) {
          if (!item || !item.id || !item.name) continue;
          const idx = merged.findIndex((p) => p.id === item.id);
          if (idx >= 0) {
            merged[idx] = item;
            updated++;
          } else {
            merged.push(item);
            added++;
          }
        }
        writeMatchProfiles(merged, t.id);
        const actId = activeByTopic[t.id];
        if (typeof actId === "string" && merged.some((p) => p.id === actId)) {
          writeActiveMatchProfileId(actId, t.id);
        }
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("ejataka-match-profiles-changed"));
      }
      return { added, updated, topicsCount: validTopics.length };
    }
  }

  const incomingList: MatchProfile[] | null = Array.isArray(parsed)
    ? (parsed as MatchProfile[])
    : obj && Array.isArray(obj.profiles)
      ? (obj.profiles as MatchProfile[])
      : obj && obj.data && typeof obj.data === "object" && Array.isArray((obj.data as Record<string, unknown>).profiles)
        ? ((obj.data as Record<string, unknown>).profiles as MatchProfile[])
        : null;

  if (!incomingList || incomingList.length === 0) {
    throw new Error("Invalid backup: No match profiles found in JSON file.");
  }

  const existing = readMatchProfiles();
  const merged = [...existing];
  let added = 0;
  let updated = 0;
  for (const item of incomingList) {
    if (!item || !item.id || !item.name) continue;
    const idx = merged.findIndex((p) => p.id === item.id);
    if (idx >= 0) {
      merged[idx] = item;
      updated++;
    } else {
      merged.push(item);
      added++;
    }
  }
  writeMatchProfiles(merged);
  if (obj && typeof obj.activeProfileId === "string" && merged.some((p) => p.id === obj.activeProfileId)) {
    writeActiveMatchProfileId(obj.activeProfileId);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("ejataka-match-profiles-changed"));
  }
  return { added, updated, topicsCount: 1 };
}

function quickHash(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function readJsonMap<T>(key: string): Record<string, T> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function refreshAndGetModuleTimestamps(snapshot: Record<string, string | null>): Record<string, number> {
  const prevHashes = readJsonMap<string>(MODULE_HASHES_KEY);
  const timestamps = readJsonMap<number>(MODULE_TIMESTAMPS_KEY);
  const nextHashes: Record<string, string> = { ...prevHashes };
  const now = Date.now();

  for (const [mod, val] of Object.entries(snapshot)) {
    const h = val !== null ? quickHash(val) : "";
    if (h !== (prevHashes[mod] ?? "")) {
      nextHashes[mod] = h;
      if (val !== null) {
        timestamps[mod] = now;
      }
    }
  }

  try {
    localStorage.setItem(MODULE_HASHES_KEY, JSON.stringify(nextHashes));
    localStorage.setItem(MODULE_TIMESTAMPS_KEY, JSON.stringify(timestamps));
  } catch { }
  return timestamps;
}

export function buildMasterBackupPayload(): MasterBackupPayload {
  const now = Date.now();
  const data: MasterBackupPayload["data"] = {
    settings: localStorage.getItem("ejataka-settings"),
    birthProfiles: JSON.stringify(readBirthProfiles()),
    profileTombstones: readProfileTombstones(),
    panchangaTables: localStorage.getItem("ejataka-panchanga-tables"),
    muhurthaFinder: createFinderBackup(),
    globalNotes: localStorage.getItem("ejataka-global-notes"),
    eclipseEvents: localStorage.getItem("ejataka-eclipse-events"),
    chartOptions: localStorage.getItem("ejataka-chart-options"),
    theme: localStorage.getItem("ejataka-theme"),
    collapsedSections: localStorage.getItem("ejataka-collapsed-sections"),
    epataProgress: localStorage.getItem("epata_progress"),
    epataBookmarks: localStorage.getItem("epata_bookmarks"),
    epataLastPlaylist: localStorage.getItem("epata_last_playlist"),
    epataLastLessonId: localStorage.getItem("epata_last_lesson_id"),
    matchProfiles: localStorage.getItem("ejataka-match-finder-profiles"),
    activeMatchProfileId: localStorage.getItem("ejataka-match-finder-active-profile"),
    matchFinder: buildMatchFinderFullBackup(),
    jatakaAnalyzer: createJatakaAnalyzerBackup(),
    matrimonyBooks: localStorage.getItem(MATRIMONY_BOOKS_STORAGE_KEY),
    matrimonyBookTombstones: readMatrimonyBookTombstones(),
    consultationNotes: localStorage.getItem("ejataka-consultation-notes-v1"),
    workspacePresets: localStorage.getItem("ejataka-workspace-presets-v1"),
  };

  const moduleTimestamps = refreshAndGetModuleTimestamps({
    settings: data.settings,
    panchangaTables: data.panchangaTables,
    muhurthaFinder: JSON.stringify(data.muhurthaFinder ?? null),
    globalNotes: data.globalNotes,
    eclipseEvents: data.eclipseEvents,
    chartOptions: data.chartOptions,
    theme: data.theme,
    collapsedSections: data.collapsedSections,
    epataProgress: data.epataProgress,
    epataBookmarks: data.epataBookmarks,
    epataLastPlaylist: data.epataLastPlaylist,
    epataLastLessonId: data.epataLastLessonId,
    matchFinder: JSON.stringify(data.matchFinder ?? null),
    jatakaAnalyzer: JSON.stringify(data.jatakaAnalyzer ?? null),
    consultationNotes: data.consultationNotes ?? null,
    workspacePresets: data.workspacePresets ?? null,
  });

  return {
    appName: "e-Jataka",
    version: "1.0",
    type: "master-backup",
    exportedAt: new Date(now).toISOString(),
    syncMeta: {
      deviceId: getSyncDeviceId(),
      exportedAtMs: now,
      moduleTimestamps,
    },
    data,
  };
}

function setKeyIfMergeWins(key: string, remoteVal: string | null | undefined, remoteNewer: boolean): boolean {
  if (typeof remoteVal !== "string") return false;
  const localVal = localStorage.getItem(key);
  if (localVal === null || remoteNewer) {
    if (localVal !== remoteVal) {
      localStorage.setItem(key, remoteVal);
      return true;
    }
  }
  return false;
}

export interface ApplyMasterBackupResult {
  changedLocal: boolean;
  profilesCount: number;
}

/**
 * Applies a Master Backup payload.
 * - mode = "replace": full restore (used by Settings -> Master Restore)
 * - mode = "merge": two-way LWW merge (used by Google Drive Cloud Sync)
 */
export function applyMasterBackupPayload(
  parsed: unknown,
  options?: {
    mode?: "replace" | "merge";
    onSettingsApplied?: (rawSettings: string) => void;
    onEclipseEventsApplied?: (rawEclipse: string) => void;
  }
): ApplyMasterBackupResult {
  if (!parsed || typeof parsed !== "object" || !("data" in parsed) || !(parsed as { data: unknown }).data) {
    throw new Error("Invalid master backup format: Missing data container.");
  }

  const mode = options?.mode ?? "replace";
  const payload = parsed as MasterBackupPayload;
  const data = payload.data;
  let changedLocal = false;

  if (mode === "replace") {
    if (Object.hasOwn(data, "muhurthaFinder")) restoreFinderBackup(data.muhurthaFinder);
    if (Object.hasOwn(data, "jatakaAnalyzer")) restoreJatakaAnalyzerBackup(data.jatakaAnalyzer);
    if (typeof data.settings === "string") {
      localStorage.setItem("ejataka-settings", data.settings);
      options?.onSettingsApplied?.(data.settings);
    }
    if (typeof data.birthProfiles === "string") {
      localStorage.setItem("ejataka-birth-profiles", data.birthProfiles);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("ejataka-profiles-changed"));
      }
    }
    if (typeof data.panchangaTables === "string") localStorage.setItem("ejataka-panchanga-tables", data.panchangaTables);
    if (typeof data.globalNotes === "string") localStorage.setItem("ejataka-global-notes", data.globalNotes);
    if (typeof data.eclipseEvents === "string") {
      localStorage.setItem("ejataka-eclipse-events", data.eclipseEvents);
      options?.onEclipseEventsApplied?.(data.eclipseEvents);
    }
    if (typeof data.chartOptions === "string") localStorage.setItem("ejataka-chart-options", data.chartOptions);
    if (typeof data.theme === "string") localStorage.setItem("ejataka-theme", data.theme);
    if (typeof data.collapsedSections === "string") localStorage.setItem("ejataka-collapsed-sections", data.collapsedSections);
    if (typeof data.epataProgress === "string") localStorage.setItem("epata_progress", data.epataProgress);
    if (typeof data.epataBookmarks === "string") localStorage.setItem("epata_bookmarks", data.epataBookmarks);
    if (typeof data.epataLastPlaylist === "string") localStorage.setItem("epata_last_playlist", data.epataLastPlaylist);
    if (typeof data.epataLastLessonId === "string") localStorage.setItem("epata_last_lesson_id", data.epataLastLessonId);
    if (Object.hasOwn(data, "matchFinder") && data.matchFinder) {
      restoreMatchFinderFullBackup(data.matchFinder);
    } else if (typeof data.matchProfiles === "string") {
      localStorage.setItem("ejataka-match-finder-profiles", data.matchProfiles);
      if (typeof data.activeMatchProfileId === "string") {
        localStorage.setItem("ejataka-match-finder-active-profile", data.activeMatchProfileId);
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("ejataka-match-profiles-changed"));
      }
    }
    if (typeof data.matrimonyBooks === "string") {
      localStorage.setItem(MATRIMONY_BOOKS_STORAGE_KEY, data.matrimonyBooks);
      window.dispatchEvent(new CustomEvent(MATRIMONY_BOOKS_CHANGE_EVENT));
    }
    if (typeof data.consultationNotes === "string") {
      writeMirroredStorage("ejataka-consultation-notes-v1", data.consultationNotes);
    }
    if (typeof data.workspacePresets === "string") {
      writeMirroredStorage("ejataka-workspace-presets-v1", data.workspacePresets);
    }
    changedLocal = true;
    return { changedLocal, profilesCount: readBirthProfiles().length };
  }

  // Merge mode (Cloud Sync)
  const remoteExportedMs = payload.syncMeta?.exportedAtMs ?? (Date.parse(payload.exportedAt || "") || 0);
  const remoteModTs = payload.syncMeta?.moduleTimestamps ?? {};
  const localModifiedMs = getLocalDataModifiedAt();
  const isFreshDevice = localModifiedMs === 0 && !localStorage.getItem("ejataka-gdrive-last-synced-at");
  const localModTs = isFreshDevice
    ? {}
    : refreshAndGetModuleTimestamps({
        settings: localStorage.getItem("ejataka-settings"),
        panchangaTables: localStorage.getItem("ejataka-panchanga-tables"),
        muhurthaFinder: JSON.stringify(createFinderBackup() ?? null),
        globalNotes: localStorage.getItem("ejataka-global-notes"),
        eclipseEvents: localStorage.getItem("ejataka-eclipse-events"),
        chartOptions: localStorage.getItem("ejataka-chart-options"),
        theme: localStorage.getItem("ejataka-theme"),
        collapsedSections: localStorage.getItem("ejataka-collapsed-sections"),
        epataProgress: localStorage.getItem("epata_progress"),
        epataBookmarks: localStorage.getItem("epata_bookmarks"),
        epataLastPlaylist: localStorage.getItem("epata_last_playlist"),
        epataLastLessonId: localStorage.getItem("epata_last_lesson_id"),
        matchFinder: JSON.stringify(buildMatchFinderFullBackup() ?? null),
        jatakaAnalyzer: JSON.stringify(createJatakaAnalyzerBackup() ?? null),
      });

  const isRemoteModuleNewer = (modKey: string): boolean => {
    if (isFreshDevice) return true;
    const rTs = typeof remoteModTs[modKey] === "number" ? remoteModTs[modKey] : remoteExportedMs;
    const lTs = typeof localModTs[modKey] === "number" ? localModTs[modKey] : localModifiedMs;
    return rTs > lTs;
  };

  if (typeof data.birthProfiles === "string") {
    try {
      const remoteProfiles = JSON.parse(data.birthProfiles);
      const mergeRes = mergeBirthProfilesWithSync(remoteProfiles, data.profileTombstones);
      if (mergeRes.changedLocal) changedLocal = true;
    } catch { }
  }

  const matrimonyRes = mergeMatrimonyBooksWithSync(
    data.matrimonyBooks,
    data.matrimonyBookTombstones
  );
  if (matrimonyRes.changedLocal) {
    changedLocal = true;
  }

  if (setKeyIfMergeWins("ejataka-settings", data.settings, isRemoteModuleNewer("settings"))) {
    if (data.settings) options?.onSettingsApplied?.(data.settings);
    changedLocal = true;
  }
  if (setKeyIfMergeWins("ejataka-panchanga-tables", data.panchangaTables, isRemoteModuleNewer("panchangaTables"))) changedLocal = true;
  if (setKeyIfMergeWins("ejataka-global-notes", data.globalNotes, isRemoteModuleNewer("globalNotes"))) changedLocal = true;
  if (setKeyIfMergeWins("ejataka-eclipse-events", data.eclipseEvents, isRemoteModuleNewer("eclipseEvents"))) {
    if (data.eclipseEvents) options?.onEclipseEventsApplied?.(data.eclipseEvents);
    changedLocal = true;
  }
  if (setKeyIfMergeWins("ejataka-chart-options", data.chartOptions, isRemoteModuleNewer("chartOptions"))) changedLocal = true;
  if (setKeyIfMergeWins("ejataka-theme", data.theme, isRemoteModuleNewer("theme"))) changedLocal = true;
  if (setKeyIfMergeWins("ejataka-collapsed-sections", data.collapsedSections, isRemoteModuleNewer("collapsedSections"))) changedLocal = true;
  if (setKeyIfMergeWins("epata_progress", data.epataProgress, isRemoteModuleNewer("epataProgress"))) changedLocal = true;
  if (setKeyIfMergeWins("epata_bookmarks", data.epataBookmarks, isRemoteModuleNewer("epataBookmarks"))) changedLocal = true;
  if (setKeyIfMergeWins("epata_last_playlist", data.epataLastPlaylist, isRemoteModuleNewer("epataLastPlaylist"))) changedLocal = true;
  if (setKeyIfMergeWins("epata_last_lesson_id", data.epataLastLessonId, isRemoteModuleNewer("epataLastLessonId"))) changedLocal = true;
  if (setKeyIfMergeWins("ejataka-consultation-notes-v1", data.consultationNotes ?? null, isRemoteModuleNewer("consultationNotes"))) {
    if (typeof data.consultationNotes === "string") {
      writeMirroredStorage("ejataka-consultation-notes-v1", data.consultationNotes);
    }
    changedLocal = true;
  }
  if (setKeyIfMergeWins("ejataka-workspace-presets-v1", data.workspacePresets ?? null, isRemoteModuleNewer("workspacePresets"))) {
    if (typeof data.workspacePresets === "string") {
      writeMirroredStorage("ejataka-workspace-presets-v1", data.workspacePresets);
    }
    changedLocal = true;
  }

  if (isRemoteModuleNewer("muhurthaFinder") && Object.hasOwn(data, "muhurthaFinder") && data.muhurthaFinder) {
    try {
      restoreFinderBackup(data.muhurthaFinder);
      changedLocal = true;
    } catch { }
  }
  if (isRemoteModuleNewer("jatakaAnalyzer") && Object.hasOwn(data, "jatakaAnalyzer") && data.jatakaAnalyzer) {
    try {
      restoreJatakaAnalyzerBackup(data.jatakaAnalyzer);
      changedLocal = true;
    } catch { }
  }
  if (isRemoteModuleNewer("matchFinder") && Object.hasOwn(data, "matchFinder") && data.matchFinder) {
    try {
      restoreMatchFinderFullBackup(data.matchFinder);
      changedLocal = true;
    } catch { }
  }

  return { changedLocal, profilesCount: readBirthProfiles().length };
}
