// ---------------------------------------------------------------------------
// e-Jataka 1.0 - Profiles Directory & Profile Book Service
// 100% Client-Side, LocalStorage & IndexedDB backed profile storage
// ---------------------------------------------------------------------------

import { birthUtcOffsetHours, normalizeIsoDate } from "./format";
import { cityByKey } from "../engine/cities";
import { computePlanets, julianDay, type PlanetRow } from "../engine/panchangam";
import { formatRashiName, readAppSettings } from "./settings";
import { RASHI_NAMES } from "./jataka";
import { NAKSHATRA_NAMES } from "./ashtakuta";
import { writeMirroredStorage } from "./indexedDbStore";

export type ProfileCategory = string;

export interface ProfileCategoryMeta {
  value: ProfileCategory;
  label: string;
  icon: string;
  color: string;
}

export const PROFILE_CATEGORIES_STORAGE_KEY = "ejataka-profile-categories";
export const PROFILE_CATEGORIES_CHANGE_EVENT = "ejataka-profile-categories-changed";

export interface BirthProfile {
  id: string;
  name: string;
  gender: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm:ss or HH:mm
  cityKey: string;
  manualCoords?: boolean;
  placeName?: string;
  latitude?: number;
  longitude?: number;
  timezoneOffset?: number;
  category?: ProfileCategory;
  notes?: string;
  gotram?: string;
  gotraId?: string;
  createdAt?: number;
  updatedAt?: number;
}

export const BIRTH_PROFILES_STORAGE_KEY = "ejataka-birth-profiles";
export const BIRTH_PROFILE_TOMBSTONES_KEY = "ejataka-birth-profiles-tombstones";
export const PROFILES_CHANGE_EVENT = "ejataka-profiles-changed";

const TOMBSTONE_RETENTION_MS = 180 * 24 * 60 * 60 * 1000; // 180 days

export function readProfileTombstones(): Record<string, number> {
  try {
    const raw = localStorage.getItem(BIRTH_PROFILE_TOMBSTONES_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const cutoff = Date.now() - TOMBSTONE_RETENTION_MS;
    const clean: Record<string, number> = {};
    for (const [id, ts] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof id === "string" && id && typeof ts === "number" && Number.isFinite(ts) && ts >= cutoff) {
        clean[id] = ts;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function writeProfileTombstones(tombstones: Record<string, number>): void {
  try {
    const cutoff = Date.now() - TOMBSTONE_RETENTION_MS;
    const clean: Record<string, number> = {};
    for (const [id, ts] of Object.entries(tombstones)) {
      if (id && typeof ts === "number" && Number.isFinite(ts) && ts >= cutoff) {
        clean[id] = ts;
      }
    }
    writeMirroredStorage(BIRTH_PROFILE_TOMBSTONES_KEY, JSON.stringify(clean));
  } catch { }
}

export const DEFAULT_PROFILE_CATEGORIES: ProfileCategoryMeta[] = [
  { value: "family", label: "Family", icon: "👨‍👩‍👧‍👦", color: "#059669" },
  { value: "marriage", label: "Matchmaking", icon: "💍", color: "#e11d48" },
  { value: "clients", label: "Clients", icon: "💼", color: "#2563eb" },
  { value: "friends", label: "Friends", icon: "🤝", color: "#d97706" },
  { value: "other", label: "Other", icon: "🏷️", color: "#6b7280" },
];

export const CATEGORY_DEFINITIONS: Record<
  string,
  { label: string; icon: string; color: string }
> = DEFAULT_PROFILE_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.value] = { label: item.label, icon: item.icon, color: item.color };
    return acc;
  },
  {} as Record<string, { label: string; icon: string; color: string }>,
);

export function readProfileCategories(): ProfileCategoryMeta[] {
  try {
    const raw = localStorage.getItem(PROFILE_CATEGORIES_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE_CATEGORIES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PROFILE_CATEGORIES;
    const valid = parsed.filter(
      (item): item is ProfileCategoryMeta =>
        item &&
        typeof item.value === "string" &&
        item.value.trim().length > 0 &&
        typeof item.label === "string" &&
        item.label.trim().length > 0,
    );
    if (valid.length === 0) return DEFAULT_PROFILE_CATEGORIES;
    const withRequired = [...valid];
    if (!withRequired.some((item) => item.value === "family")) {
      withRequired.unshift(DEFAULT_PROFILE_CATEGORIES[0]);
    }
    if (!withRequired.some((item) => item.value === "marriage")) {
      withRequired.splice(1, 0, DEFAULT_PROFILE_CATEGORIES[1]);
    }
    if (!withRequired.some((item) => item.value === "other")) {
      withRequired.push(DEFAULT_PROFILE_CATEGORIES[4]);
    }
    return withRequired.map((item) => ({
      ...item,
      icon: item.icon || "🏷️",
      color: item.color || "#6b7280",
    }));
  } catch {
    return DEFAULT_PROFILE_CATEGORIES;
  }
}

export function saveProfileCategories(list: ProfileCategoryMeta[]): void {
  const normalized = list.map((item) => ({
    ...item,
    icon: item.icon || "🏷️",
    color: item.color || "#6b7280",
  }));
  localStorage.setItem(PROFILE_CATEGORIES_STORAGE_KEY, JSON.stringify(normalized));
  window.dispatchEvent(new Event(PROFILE_CATEGORIES_CHANGE_EVENT));
}

export function getProfileCategoryMeta(
  category: string | undefined,
  list?: ProfileCategoryMeta[],
): ProfileCategoryMeta {
  const source = list ?? readProfileCategories();
  const key = category || "family";
  return (
    source.find((c) => c.value === key) ??
    source.find((c) => c.value === "other") ??
    source[0] ??
    DEFAULT_PROFILE_CATEGORIES[0]
  );
}

/**
 * Reads all birth profiles stored in localStorage.
 * Ensures backward compatibility with existing saved profiles.
 */
export function readBirthProfiles(): BirthProfile[] {
  try {
    const raw = localStorage.getItem(BIRTH_PROFILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(
        (p): p is BirthProfile =>
          p &&
          typeof p.id === "string" &&
          typeof p.name === "string" &&
          typeof p.date === "string" &&
          typeof p.time === "string"
      )
      .map((p) => ({
        ...p,
        gender: p.gender || "Male",
        cityKey: p.cityKey || "hyderabad",
        category: p.category || "family",
        createdAt: p.createdAt || Date.now(),
        updatedAt: p.updatedAt || Date.now(),
      }));
  } catch (err) {
    console.error("Failed to read profiles:", err);
    return [];
  }
}

/**
 * Saves a single profile (creates if not existing, updates if id matches).
 * Dispatches an event so all views update reactively.
 */
export function saveBirthProfile(profile: BirthProfile): void {
  const current = readBirthProfiles();
  const existingIndex = current.findIndex((p) => p.id === profile.id);
  const now = Date.now();

  const prepared: BirthProfile = {
    ...profile,
    createdAt: profile.createdAt || (existingIndex >= 0 ? current[existingIndex].createdAt : now),
    updatedAt: now,
    category: profile.category || "family",
  };

  let nextProfiles: BirthProfile[];
  if (existingIndex >= 0) {
    nextProfiles = [...current];
    nextProfiles[existingIndex] = prepared;
  } else {
    nextProfiles = [prepared, ...current];
  }

  writeMirroredStorage(BIRTH_PROFILES_STORAGE_KEY, JSON.stringify(nextProfiles));
  const tombstones = readProfileTombstones();
  if (Object.hasOwn(tombstones, prepared.id)) {
    delete tombstones[prepared.id];
    writeProfileTombstones(tombstones);
  }
  notifyProfilesChanged();
}

/**
 * Deletes a profile by ID, records a sync tombstone, and notifies listeners.
 */
export function deleteBirthProfile(id: string): void {
  const current = readBirthProfiles();
  const filtered = current.filter((p) => p.id !== id);
  writeMirroredStorage(BIRTH_PROFILES_STORAGE_KEY, JSON.stringify(filtered));
  const tombstones = readProfileTombstones();
  tombstones[id] = Date.now();
  writeProfileTombstones(tombstones);
  notifyProfilesChanged();
}

/**
 * Exports all profiles to a formatted JSON string.
 */
export function exportBirthProfilesJson(): string {
  const profiles = readBirthProfiles();
  return JSON.stringify(
    {
      app: "e-Jataka",
      version: "1.0",
      exportDate: new Date().toISOString(),
      profilesCount: profiles.length,
      profiles,
    },
    null,
    2
  );
}

function normalizeGender(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) return "Male";
  const lower = value.trim().toLowerCase();
  if (lower === "male") return "Male";
  if (lower === "female") return "Female";
  return value.trim();
}

function toFiniteNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function normalizeImportedProfile(raw: unknown): BirthProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const name = typeof p.name === "string" ? p.name.trim() : "";
  const rawDate = typeof p.date === "string" ? p.date : typeof p.dob === "string" ? p.dob : "";
  const date = normalizeIsoDate(rawDate) ?? rawDate.trim();
  const time = typeof p.time === "string" ? p.time.trim() : typeof p.tob === "string" ? p.tob.trim() : "";
  if (!name || !date || !time) return null;

  const latitude = toFiniteNumber(p.latitude);
  const longitude = toFiniteNumber(p.longitude);
  const timezoneOffset = toFiniteNumber(p.timezoneOffset ?? p.timezone);
  const hasCoords = latitude !== undefined && longitude !== undefined;
  const placeName = typeof p.placeName === "string" && p.placeName.trim()
    ? p.placeName.trim()
    : typeof p.city === "string" && p.city.trim()
      ? p.city.trim()
      : undefined;

  return {
    ...(p as Partial<BirthProfile>),
    id: typeof p.id === "string" && p.id.trim()
      ? p.id.trim()
      : `profile_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    name,
    gender: normalizeGender(p.gender),
    date,
    time,
    cityKey: typeof p.cityKey === "string" && p.cityKey.trim() ? p.cityKey.trim() : "hyderabad",
    ...(placeName ? { placeName } : {}),
    ...(hasCoords ? { latitude, longitude, manualCoords: typeof p.manualCoords === "boolean" ? p.manualCoords : true } : {}),
    ...(timezoneOffset !== undefined ? { timezoneOffset } : {}),
    category: (p.category as ProfileCategory) || "family",
  };
}

function extractIncomingProfiles(data: unknown): unknown[] | null {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object") return null;
  const obj = data as Record<string, unknown>;
  if (Array.isArray(obj.profiles)) return obj.profiles;
  if (obj.profiles && typeof obj.profiles === "object") {
    return Object.values(obj.profiles as Record<string, unknown>);
  }
  const nested = (obj.data as Record<string, unknown> | undefined)?.birthProfiles;
  if (Array.isArray(nested)) return nested;
  if (typeof nested === "string") {
    const parsed = JSON.parse(nested);
    if (Array.isArray(parsed)) return parsed;
  }
  return null;
}

/**
 * Imports profiles from a JSON string with merge or replace options.
 * Supports e-Jataka arrays/exports as well as e-Jyotisha 2.0 backup objects.
 */
export function importBirthProfilesJson(
  jsonText: string,
  mode: "merge" | "replace" = "merge"
): { success: boolean; count: number; error?: string } {
  try {
    const data: unknown = JSON.parse(jsonText);
    const incoming = extractIncomingProfiles(data);

    if (!incoming) {
      return { success: false, count: 0, error: "Invalid JSON format: no profiles found." };
    }

    const validProfiles = incoming
      .map(normalizeImportedProfile)
      .filter((p): p is BirthProfile => p !== null);

    if (validProfiles.length === 0) {
      return { success: false, count: 0, error: "No valid profiles found in import data." };
    }

    let finalProfiles: BirthProfile[];
    if (mode === "replace") {
      finalProfiles = validProfiles;
    } else {
      // Merge mode
      const current = readBirthProfiles();
      const currentMap = new Map(current.map((p) => [p.id, p]));
      for (const p of validProfiles) {
        currentMap.set(p.id, p);
      }
      finalProfiles = Array.from(currentMap.values());
    }

    localStorage.setItem(BIRTH_PROFILES_STORAGE_KEY, JSON.stringify(finalProfiles));
    notifyProfilesChanged();
    return { success: true, count: validProfiles.length };
  } catch (err) {
    return { success: false, count: 0, error: (err as Error).message || "Parse error" };
  }
}

/**
 * Two-way Last-Write-Wins merge of local and remote birth profiles + tombstones.
 * Ensures edits on any device are preserved and deletes propagate safely.
 */
export function mergeBirthProfilesWithSync(
  remoteProfilesRaw: unknown,
  remoteTombstonesRaw?: unknown
): { changedLocal: boolean; profiles: BirthProfile[]; tombstones: Record<string, number> } {
  const localProfiles = readBirthProfiles();
  const localTombstones = readProfileTombstones();

  const remoteProfiles: BirthProfile[] = Array.isArray(remoteProfilesRaw)
    ? remoteProfilesRaw.map(normalizeImportedProfile).filter((p): p is BirthProfile => p !== null)
    : [];

  const remoteTombstones: Record<string, number> = {};
  if (remoteTombstonesRaw && typeof remoteTombstonesRaw === "object" && !Array.isArray(remoteTombstonesRaw)) {
    for (const [id, ts] of Object.entries(remoteTombstonesRaw as Record<string, unknown>)) {
      if (typeof id === "string" && id && typeof ts === "number" && Number.isFinite(ts)) {
        remoteTombstones[id] = ts;
      }
    }
  }

  const localMap = new Map(localProfiles.map((p) => [p.id, p]));
  const remoteMap = new Map(remoteProfiles.map((p) => [p.id, p]));
  const allIds = new Set<string>([
    ...localMap.keys(),
    ...remoteMap.keys(),
    ...Object.keys(localTombstones),
    ...Object.keys(remoteTombstones),
  ]);

  const mergedProfiles: BirthProfile[] = [];
  const mergedTombstones: Record<string, number> = {};

  for (const id of allIds) {
    const localP = localMap.get(id);
    const remoteP = remoteMap.get(id);
    const localDel = localTombstones[id] ?? 0;
    const remoteDel = remoteTombstones[id] ?? 0;
    const latestDel = Math.max(localDel, remoteDel);

    const localUpd = localP ? (localP.updatedAt ?? localP.createdAt ?? 0) : 0;
    const remoteUpd = remoteP ? (remoteP.updatedAt ?? remoteP.createdAt ?? 0) : 0;
    const latestUpd = Math.max(localUpd, remoteUpd);

    if (latestDel > latestUpd) {
      mergedTombstones[id] = latestDel;
      continue;
    }

    if (localP && remoteP) {
      mergedProfiles.push(remoteUpd > localUpd ? remoteP : localP);
    } else if (remoteP) {
      mergedProfiles.push(remoteP);
    } else if (localP) {
      mergedProfiles.push(localP);
    }
  }

  mergedProfiles.sort((a, b) => (b.updatedAt ?? b.createdAt ?? 0) - (a.updatedAt ?? a.createdAt ?? 0));

  const prevJson = JSON.stringify(localProfiles);
  const nextJson = JSON.stringify(mergedProfiles);
  const prevTombJson = JSON.stringify(localTombstones);
  const nextTombJson = JSON.stringify(mergedTombstones);
  const changedLocal = prevJson !== nextJson || prevTombJson !== nextTombJson;

  if (changedLocal) {
    writeMirroredStorage(BIRTH_PROFILES_STORAGE_KEY, nextJson);
    writeProfileTombstones(mergedTombstones);
    notifyProfilesChanged();
  }

  return { changedLocal, profiles: mergedProfiles, tombstones: mergedTombstones };
}

/**
 * Notifies the application that profiles were added, updated, or removed.
 */
export function notifyProfilesChanged(): void {
  try {
    window.dispatchEvent(new CustomEvent(PROFILES_CHANGE_EVENT));
  } catch { }
}

/**
 * Formats YYYY-MM-DD to DD-MM-YYYY
 */
export function displayBirthDate(date: string): string {
  const [year, month, day] = date.split("-");
  return year && month && day ? `${day}-${month}-${year}` : date;
}

/**
 * Calculates current age in years given a birth date YYYY-MM-DD.
 */
export function calculateAge(date: string): number | null {
  try {
    const [year, month, day] = date.split("-").map(Number);
    if (!year || !month || !day) return null;
    const today = new Date();
    let age = today.getFullYear() - year;
    const m = today.getMonth() + 1 - month;
    if (m < 0 || (m === 0 && today.getDate() < day)) {
      age--;
    }
    return age >= 0 ? age : null;
  } catch {
    return null;
  }
}

export interface ProfileAstroSummary {
  rashiIndex: number;
  rashiName: string;
  rashiTelugu: string;
  nakshatraIndex: number;
  nakshatraName: string;
  pada: number;
}

/**
 * Computes Moon Rashi and Nakshatra summary quickly for a profile.
 */
export function computeProfileAstroSummary(profile: BirthProfile): ProfileAstroSummary | null {
  try {
    const [year, month, day] = profile.date.split("-").map(Number);
    const [hours, minutes, seconds = 0] = profile.time.split(":").map(Number);
    if (!year || !month || !day) return null;

    const city = cityByKey(profile.cityKey);
    const tzOffset = birthUtcOffsetHours(
      profile.date, profile.time, city.timeZone,
      profile.manualCoords || city.key !== profile.cityKey ? profile.timezoneOffset ?? 5.5 : undefined,
    );

    const localDecimal = hours + minutes / 60 + seconds / 3600;
    const utcHours = localDecimal - tzOffset;
    const jd = julianDay(year, month, day, utcHours);

    const settings = readAppSettings();
    const planets: PlanetRow[] = computePlanets(jd, settings.ayanamsha);
    const moon = planets.find((p) => p.name === "Moon");
    if (!moon) return null;

    const lon = (moon.longitude % 360 + 360) % 360;
    const rashiIdx = Math.floor(lon / 30);
    const nakIdx = Math.floor(lon / (360 / 27));
    const pada = Math.floor((lon % (360 / 27)) / (360 / 108)) + 1;

    const rashi = RASHI_NAMES[rashiIdx] || { english: "Unknown", telugu: "తెలియదు" };
    const nakName = NAKSHATRA_NAMES[nakIdx] || "Unknown";

    return {
      rashiIndex: rashiIdx,
      rashiName: formatRashiName(rashiIdx),
      rashiTelugu: rashi.telugu,
      nakshatraIndex: nakIdx,
      nakshatraName: nakName,
      pada,
    };
  } catch {
    return null;
  }
}
