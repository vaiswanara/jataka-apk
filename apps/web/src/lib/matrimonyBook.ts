// ---------------------------------------------------------------------------
// e-Jataka 3.0 - Matrimony Book Store & Match Summary Service
// Client-side, localStorage backed digital matrimony notebook for families
// and astrologers.
// ---------------------------------------------------------------------------

import { cityByKey } from "../engine/cities";
import { AYANAMSHAS } from "../engine/panchangam";
import {
  calculateAshtakuta,
  type AshtakutaCalculation,
} from "./ashtakuta";
import { birthUtcOffsetHours } from "./format";
import {
  calculateJataka,
  type DetailedPlanetPosition,
  type JatakaCalculationResult,
} from "./jataka";
import { displayBirthDate, type BirthProfile, type ProfileAstroSummary } from "./profiles";
import { writeMirroredStorage } from "./indexedDbStore";
import { formatPlanetName, formatRashiName, readAppSettings } from "./settings";
import {
  evaluateDashaSandhi,
  evaluatePaapaSamyam,
  type DashaSandhiResult,
  type PaapaSamyamResult,
} from "./papaSamyamDashaSandhi";

export type MatchStatus = string;

export interface MatchStatusMeta {
  value: MatchStatus;
  label: string;
  shortLabel: string;
  color: string;
  bgColor: string;
  icon: string;
}

export const MATCH_STATUSES_STORAGE_KEY = "ejataka-matrimony-statuses";
export const MATCH_STATUSES_CHANGE_EVENT = "ejataka-matrimony-statuses-changed";

export const DEFAULT_MATCH_STATUS_LIST: MatchStatusMeta[] = [
  {
    value: "new",
    label: "New",
    shortLabel: "New",
    color: "#2563eb",
    bgColor: "rgba(37, 99, 235, 0.12)",
    icon: "🆕",
  },
  {
    value: "shortlisted",
    label: "Shortlisted",
    shortLabel: "Shortlist",
    color: "#059669",
    bgColor: "rgba(5, 150, 105, 0.14)",
    icon: "⭐",
  },
  {
    value: "astrologer_checked",
    label: "Astrologer Checked",
    shortLabel: "Checked",
    color: "#7c3aed",
    bgColor: "rgba(124, 58, 237, 0.13)",
    icon: "🔮",
  },
  {
    value: "family_spoken",
    label: "Family Spoken",
    shortLabel: "Spoken",
    color: "#0d9488",
    bgColor: "rgba(13, 148, 136, 0.13)",
    icon: "📞",
  },
  {
    value: "on_hold",
    label: "On Hold",
    shortLabel: "Hold",
    color: "#d97706",
    bgColor: "rgba(217, 119, 6, 0.14)",
    icon: "⏸️",
  },
  {
    value: "rejected",
    label: "Not Matched",
    shortLabel: "Rejected",
    color: "#dc2626",
    bgColor: "rgba(220, 38, 38, 0.12)",
    icon: "✖️",
  },
];

export const MATCH_STATUS_LIST: MatchStatusMeta[] = DEFAULT_MATCH_STATUS_LIST;

export const MATCH_STATUS_MAP: Record<string, MatchStatusMeta> =
  DEFAULT_MATCH_STATUS_LIST.reduce(
    (acc, item) => {
      acc[item.value] = item;
      return acc;
    },
    {} as Record<string, MatchStatusMeta>,
  );

export function hexToRgbaBg(hex: string, alpha = 0.13): string {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  return "rgba(37, 99, 235, 0.12)";
}

export function readMatchStatuses(): MatchStatusMeta[] {
  try {
    const raw = localStorage.getItem(MATCH_STATUSES_STORAGE_KEY);
    if (!raw) return DEFAULT_MATCH_STATUS_LIST;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_MATCH_STATUS_LIST;
    const valid = parsed.filter(
      (item): item is MatchStatusMeta =>
        item &&
        typeof item.value === "string" &&
        item.value.trim().length > 0 &&
        typeof item.label === "string" &&
        item.label.trim().length > 0,
    );
    if (valid.length === 0) return DEFAULT_MATCH_STATUS_LIST;
    if (!valid.some((item) => item.value === "new")) {
      return [DEFAULT_MATCH_STATUS_LIST[0], ...valid];
    }
    return valid.map((item) => ({
      ...item,
      shortLabel: item.shortLabel || item.label,
      color: item.color || "#2563eb",
      bgColor: item.bgColor || hexToRgbaBg(item.color || "#2563eb"),
      icon: item.icon || "🏷️",
    }));
  } catch {
    return DEFAULT_MATCH_STATUS_LIST;
  }
}

export function saveMatchStatuses(list: MatchStatusMeta[]): void {
  const normalized = list.map((item) => ({
    ...item,
    shortLabel: item.shortLabel || item.label,
    color: item.color || "#2563eb",
    bgColor: item.bgColor || hexToRgbaBg(item.color || "#2563eb"),
    icon: item.icon || "🏷️",
  }));
  localStorage.setItem(MATCH_STATUSES_STORAGE_KEY, JSON.stringify(normalized));
  window.dispatchEvent(new Event(MATCH_STATUSES_CHANGE_EVENT));
}

export function getMatchStatusMeta(
  status: string,
  list?: MatchStatusMeta[],
): MatchStatusMeta {
  const source = list ?? readMatchStatuses();
  return (
    source.find((s) => s.value === status) ??
    MATCH_STATUS_MAP[status] ??
    source[0] ??
    DEFAULT_MATCH_STATUS_LIST[0]
  );
}

export interface MatrimonyContact {
  phone: string;
  whatsappSameAsPhone?: boolean;
  whatsappNumber?: string;
  contactPerson?: string;
  sourceCenter?: string;
  referenceId?: string;
}

export interface MatrimonyEntry {
  id: string;
  profileId?: string;
  birth: Omit<BirthProfile, "id">;
  gotram?: string;
  gotraId?: string;
  educationOrJob?: string;
  location?: string;
  contact: MatrimonyContact;
  status: MatchStatus;
  parentNotes?: string;
  astrologerRemarks?: string;
  rating?: 1 | 2 | 3 | 4 | 5;
  createdAt: number;
  updatedAt: number;
}

export interface MatrimonyBook {
  id: string;
  title: string;
  primaryProfileId: string;
  primaryGotram?: string;
  primaryGotraId?: string;
  defaultCountryCode: string;
  entries: MatrimonyEntry[];
  createdAt: number;
  updatedAt: number;
}

export interface KujaDoshaQuickStatus {
  hasDosha: boolean;
  fromLagnaHouse: number;
  fromMoonHouse: number;
  label: string;
}

export interface MatrimonyBookMatchSummary {
  ashtakuta: AshtakutaCalculation;
  kujaPrimary: KujaDoshaQuickStatus;
  kujaEntry: KujaDoshaQuickStatus;
  kujaCompatible: boolean;
  paapaSamyam: PaapaSamyamResult;
  dashaSandhi: DashaSandhiResult;
  entryRashi: string;
  entryNakshatra: string;
  entryPada: number;
  entryLagna: string;
  entryCurrentDasha: string;
  primaryRashi: string;
  primaryNakshatra: string;
  primaryPada: number;
  primaryLagna: string;
}

export const MATRIMONY_BOOKS_STORAGE_KEY = "ejataka-matrimony-books";
export const MATRIMONY_BOOK_TOMBSTONES_KEY = "ejataka-matrimony-books-tombstones";
export const MATRIMONY_BOOKS_CHANGE_EVENT = "ejataka-matrimony-books-changed";

const MATRIMONY_TOMBSTONE_RETENTION_MS = 180 * 24 * 60 * 60 * 1000;

export function readMatrimonyBookTombstones(): Record<string, number> {
  try {
    const raw = localStorage.getItem(MATRIMONY_BOOK_TOMBSTONES_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const cutoff = Date.now() - MATRIMONY_TOMBSTONE_RETENTION_MS;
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

export function writeMatrimonyBookTombstones(tombstones: Record<string, number>): void {
  try {
    const cutoff = Date.now() - MATRIMONY_TOMBSTONE_RETENTION_MS;
    const clean: Record<string, number> = {};
    for (const [id, ts] of Object.entries(tombstones)) {
      if (id && typeof ts === "number" && Number.isFinite(ts) && ts >= cutoff) {
        clean[id] = ts;
      }
    }
    writeMirroredStorage(MATRIMONY_BOOK_TOMBSTONES_KEY, JSON.stringify(clean));
  } catch { }
}

export function generateMatrimonyId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function readMatrimonyBooks(): MatrimonyBook[] {
  try {
    const raw = localStorage.getItem(MATRIMONY_BOOKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (b): b is MatrimonyBook =>
        Boolean(b && typeof b.id === "string" && typeof b.title === "string" && Array.isArray(b.entries)),
    );
  } catch {
    return [];
  }
}

export function notifyMatrimonyBooksChanged(): void {
  try {
    window.dispatchEvent(new CustomEvent(MATRIMONY_BOOKS_CHANGE_EVENT));
  } catch {
    // ignore in non-browser contexts
  }
}

export function saveMatrimonyBooks(books: MatrimonyBook[]): void {
  try {
    writeMirroredStorage(MATRIMONY_BOOKS_STORAGE_KEY, JSON.stringify(books));
    notifyMatrimonyBooksChanged();
  } catch {
    // ignore quota errors
  }
}

export function upsertMatrimonyBook(book: MatrimonyBook): MatrimonyBook[] {
  const books = readMatrimonyBooks();
  const idx = books.findIndex((b) => b.id === book.id);
  const next = [...books];
  if (idx >= 0) {
    next[idx] = { ...book, updatedAt: Date.now() };
  } else {
    next.unshift({ ...book, updatedAt: Date.now() });
  }
  const tombstones = readMatrimonyBookTombstones();
  if (Object.hasOwn(tombstones, book.id)) {
    delete tombstones[book.id];
    writeMatrimonyBookTombstones(tombstones);
  }
  saveMatrimonyBooks(next);
  return next;
}

export function deleteMatrimonyBook(bookId: string): MatrimonyBook[] {
  const next = readMatrimonyBooks().filter((b) => b.id !== bookId);
  const tombstones = readMatrimonyBookTombstones();
  tombstones[bookId] = Date.now();
  writeMatrimonyBookTombstones(tombstones);
  saveMatrimonyBooks(next);
  return next;
}

export function mergeMatrimonyBooksWithSync(
  remoteRaw: string | null | undefined,
  remoteTombstonesRaw?: unknown
): { changedLocal: boolean } {
  const localBooks = readMatrimonyBooks();
  const localTombstones = readMatrimonyBookTombstones();

  let remoteBooks: MatrimonyBook[] = [];
  if (typeof remoteRaw === "string" && remoteRaw.trim()) {
    try {
      const parsed = JSON.parse(remoteRaw);
      if (Array.isArray(parsed)) {
        remoteBooks = parsed.filter(
          (b): b is MatrimonyBook =>
            Boolean(b && typeof b.id === "string" && typeof b.title === "string" && Array.isArray(b.entries)),
        );
      }
    } catch { }
  }

  const remoteTombstones: Record<string, number> = {};
  if (remoteTombstonesRaw && typeof remoteTombstonesRaw === "object" && !Array.isArray(remoteTombstonesRaw)) {
    for (const [id, ts] of Object.entries(remoteTombstonesRaw as Record<string, unknown>)) {
      if (typeof id === "string" && id && typeof ts === "number" && Number.isFinite(ts)) {
        remoteTombstones[id] = ts;
      }
    }
  }

  const localMap = new Map(localBooks.map((b) => [b.id, b]));
  const remoteMap = new Map(remoteBooks.map((b) => [b.id, b]));
  const allIds = new Set<string>([
    ...localMap.keys(),
    ...remoteMap.keys(),
    ...Object.keys(localTombstones),
    ...Object.keys(remoteTombstones),
  ]);

  const mergedBooks: MatrimonyBook[] = [];
  const mergedTombstones: Record<string, number> = {};

  for (const id of allIds) {
    const localB = localMap.get(id);
    const remoteB = remoteMap.get(id);
    const localDel = localTombstones[id] ?? 0;
    const remoteDel = remoteTombstones[id] ?? 0;
    const latestDel = Math.max(localDel, remoteDel);

    const localUpd = localB?.updatedAt ?? 0;
    const remoteUpd = remoteB?.updatedAt ?? 0;
    const latestUpd = Math.max(localUpd, remoteUpd);

    if (latestDel > latestUpd) {
      mergedTombstones[id] = latestDel;
      continue;
    }

    if (localB && remoteB) {
      mergedBooks.push(remoteUpd > localUpd ? remoteB : localB);
    } else if (remoteB) {
      mergedBooks.push(remoteB);
    } else if (localB) {
      mergedBooks.push(localB);
    }
  }

  mergedBooks.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));

  const changedLocal =
    JSON.stringify(localBooks) !== JSON.stringify(mergedBooks) ||
    JSON.stringify(localTombstones) !== JSON.stringify(mergedTombstones);

  if (changedLocal) {
    writeMirroredStorage(MATRIMONY_BOOKS_STORAGE_KEY, JSON.stringify(mergedBooks));
    writeMatrimonyBookTombstones(mergedTombstones);
    notifyMatrimonyBooksChanged();
  }

  return { changedLocal };
}

export function exportMatrimonyBookJson(book: MatrimonyBook): string {
  return JSON.stringify(
    {
      format: "ejataka-matrimony-book-v1",
      exportedAt: new Date().toISOString(),
      book,
    },
    null,
    2,
  );
}

export function importMatrimonyBookJson(raw: string): {
  book: MatrimonyBook | null;
  error?: string;
} {
  try {
    const parsed = JSON.parse(raw);
    const candidate = parsed?.book ?? parsed;
    if (
      !candidate ||
      typeof candidate.title !== "string" ||
      !Array.isArray(candidate.entries)
    ) {
      return { book: null, error: "Invalid Matrimony Book JSON format." };
    }

    const now = Date.now();
    const book: MatrimonyBook = {
      id: generateMatrimonyId("mbook"),
      title: `${candidate.title} (Imported)`,
      primaryProfileId:
        typeof candidate.primaryProfileId === "string"
          ? candidate.primaryProfileId
          : "",
      defaultCountryCode:
        typeof candidate.defaultCountryCode === "string" &&
        candidate.defaultCountryCode.trim()
          ? candidate.defaultCountryCode.trim()
          : "91",
      entries: candidate.entries.map((entry: MatrimonyEntry) => ({
        ...entry,
        id: entry.id || generateMatrimonyId("mentry"),
        status:
          typeof entry.status === "string" && entry.status.trim()
            ? entry.status.trim()
            : "new",
        contact: entry.contact || { phone: "" },
        createdAt: entry.createdAt || now,
        updatedAt: entry.updatedAt || now,
      })),
      createdAt: now,
      updatedAt: now,
    };

    return { book };
  } catch {
    return { book: null, error: "Could not parse JSON file." };
  }
}

// ---------------------------------------------------------------------------
// Phone, Call & WhatsApp Helpers
// ---------------------------------------------------------------------------

function stripNonDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function normalizePhoneForTel(
  rawPhone: string,
  defaultCountryCode = "91",
): string {
  const trimmed = rawPhone.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("+")) {
    const digits = stripNonDigits(trimmed);
    return digits ? `+${digits}` : "";
  }
  const digits = stripNonDigits(trimmed);
  if (!digits) return "";
  const cc = stripNonDigits(defaultCountryCode) || "91";
  if (digits.length === 10) {
    return `+${cc}${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return `+${cc}${digits.slice(1)}`;
  }
  return `+${digits}`;
}

export function normalizePhoneForWhatsApp(
  rawPhone: string,
  defaultCountryCode = "91",
): string {
  const trimmed = rawPhone.trim();
  if (!trimmed) return "";
  const digits = stripNonDigits(trimmed);
  if (!digits) return "";
  const cc = stripNonDigits(defaultCountryCode) || "91";
  if (trimmed.startsWith("+")) {
    return digits;
  }
  if (digits.length === 10) {
    return `${cc}${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return `${cc}${digits.slice(1)}`;
  }
  return digits;
}

export function buildWhatsAppUrl(
  rawPhone: string,
  defaultCountryCode = "91",
  message?: string,
): string | null {
  const waNumber = normalizePhoneForWhatsApp(rawPhone, defaultCountryCode);
  if (!waNumber) return null;
  const base = `https://wa.me/${waNumber}`;
  if (message && message.trim()) {
    return `${base}?text=${encodeURIComponent(message.trim())}`;
  }
  return base;
}

export function getEntryWhatsAppPhone(entry: MatrimonyEntry): string {
  if (
    entry.contact.whatsappSameAsPhone === false &&
    entry.contact.whatsappNumber?.trim()
  ) {
    return entry.contact.whatsappNumber.trim();
  }
  return entry.contact.phone.trim();
}

export function buildIntroWhatsAppMessage(entry: MatrimonyEntry): string {
  const sourcePart = entry.contact.sourceCenter?.trim()
    ? ` (${entry.contact.sourceCenter.trim()})`
    : "";
  const refPart = entry.contact.referenceId?.trim()
    ? ` [Ref: ${entry.contact.referenceId.trim()}]`
    : "";
  return `Namaskaram, we received ${entry.birth.name}'s profile${sourcePart}${refPart}. Can we speak at a convenient time?`;
}

export function buildMatchSummaryWhatsAppMessage(
  primaryName: string,
  entry: MatrimonyEntry,
  summary: MatrimonyBookMatchSummary | null,
): string {
  if (!summary) {
    return buildIntroWhatsAppMessage(entry);
  }
  return [
    `Namaskaram, sharing quick Jataka matching summary for ${primaryName} & ${entry.birth.name}:`,
    `• Ashtakoota Score: ${summary.ashtakuta.totalScore} / ${summary.ashtakuta.maxScore}`,
    `• ${entry.birth.name}: ${summary.entryNakshatra} (Pada ${summary.entryPada}), ${summary.entryRashi} Rashi`,
    `• Kuja Dosha: ${summary.kujaCompatible ? "Compatible" : "Needs Astrologer Check"}`,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Astrology Calculation Helpers
// ---------------------------------------------------------------------------

const KUJA_DOSHA_HOUSES = new Set([1, 2, 4, 7, 8, 12]);

export function computeJatakaForBirth(
  birth: Omit<BirthProfile, "id">,
): JatakaCalculationResult | null {
  try {
    const [year, month, day] = birth.date.split("-").map(Number);
    const [hour, minute, second = 0] = birth.time.split(":").map(Number);
    if (!year || !month || !day || Number.isNaN(hour) || Number.isNaN(minute)) {
      return null;
    }

    const city = cityByKey(birth.cityKey);
    const lat =
      birth.manualCoords && typeof birth.latitude === "number"
        ? birth.latitude
        : city.latitude;
    const lon =
      birth.manualCoords && typeof birth.longitude === "number"
        ? birth.longitude
        : city.longitude;
    const tzOffset = birthUtcOffsetHours(
      birth.date,
      birth.time,
      city.timeZone,
      birth.manualCoords || city.key !== birth.cityKey
        ? birth.timezoneOffset ?? 5.5
        : undefined,
    );

    const settings = readAppSettings();
    return calculateJataka({
      year,
      month,
      day,
      hour,
      minute,
      second,
      tzOffsetHours: tzOffset,
      latitude: lat,
      longitude: lon,
      ayanamsha: settings.ayanamsha,
    });
  } catch {
    return null;
  }
}

function evaluateKujaDoshaQuick(
  jataka: JatakaCalculationResult,
): KujaDoshaQuickStatus {
  const mars = jataka.planets.find((p) => p.name === "Mars");
  if (!mars) {
    return {
      hasDosha: false,
      fromLagnaHouse: 0,
      fromMoonHouse: 0,
      label: "Unknown",
    };
  }
  const fromLagnaHouse = ((mars.rasiIndex - jataka.ascendant.rasiIndex + 12) % 12) + 1;
  const fromMoonHouse = ((mars.rasiIndex - jataka.moonPosition.rasiIndex + 12) % 12) + 1;
  const hasDosha =
    KUJA_DOSHA_HOUSES.has(fromLagnaHouse) || KUJA_DOSHA_HOUSES.has(fromMoonHouse);

  return {
    hasDosha,
    fromLagnaHouse,
    fromMoonHouse,
    label: hasDosha
      ? `Kuja (L:${fromLagnaHouse}, M:${fromMoonHouse})`
      : "No Kuja Dosha",
  };
}

export interface PrimaryQuickDetails {
  nakshatra: string;
  pada: number;
  rashi: string;
  kujaLabel: string;
  currentDasha: string;
}

export function computePrimaryQuickDetails(
  primary: BirthProfile | null | undefined,
): PrimaryQuickDetails | null {
  if (!primary) return null;
  const jataka = computeJatakaForBirth(primary);
  if (!jataka) return null;
  const kuja = evaluateKujaDoshaQuick(jataka);
  return {
    nakshatra: jataka.moonPosition.nakshatraName,
    pada: jataka.moonPosition.pada,
    rashi: formatRashiName(jataka.moonPosition.rasiIndex),
    kujaLabel: kuja.label,
    currentDasha: `${formatPlanetName(jataka.currentDasha.mahadasha)} / ${formatPlanetName(jataka.currentDasha.antardasha)}`,
  };
}

export function computeEntryMatchSummary(
  primary: BirthProfile | null | undefined,
  entryBirth: Omit<BirthProfile, "id">,
): MatrimonyBookMatchSummary | null {
  if (!primary) return null;
  const primaryJataka = computeJatakaForBirth(primary);
  const entryJataka = computeJatakaForBirth(entryBirth);
  if (!primaryJataka || !entryJataka) return null;

  const isPrimaryFemale = primary.gender.toLowerCase() === "female";
  const isEntryFemale = entryBirth.gender.toLowerCase() === "female";

  let brideJataka = primaryJataka;
  let groomJataka = entryJataka;
  if (!isPrimaryFemale && isEntryFemale) {
    brideJataka = entryJataka;
    groomJataka = primaryJataka;
  }

  const ashtakuta = calculateAshtakuta(
    brideJataka.moonPosition.nakshatraIndex,
    brideJataka.moonPosition.rasiIndex,
    groomJataka.moonPosition.nakshatraIndex,
    groomJataka.moonPosition.rasiIndex,
    brideJataka.moonPosition.pada,
    groomJataka.moonPosition.pada,
    brideJataka.moonPosition.navamshaRasiIndex,
    groomJataka.moonPosition.navamshaRasiIndex,
    undefined,
    brideJataka.moonPosition.degInRasi,
    groomJataka.moonPosition.degInRasi,
  );

  const kujaPrimary = evaluateKujaDoshaQuick(primaryJataka);
  const kujaEntry = evaluateKujaDoshaQuick(entryJataka);
  const kujaCompatible = kujaPrimary.hasDosha === kujaEntry.hasDosha;
  const paapaSamyam = evaluatePaapaSamyam(
    brideJataka.planets,
    brideJataka.ascendant.rasiIndex,
    groomJataka.planets,
    groomJataka.ascendant.rasiIndex,
  );
  const dashaSandhi = evaluateDashaSandhi(
    brideJataka.mahadashas,
    groomJataka.mahadashas,
  );

  return {
    ashtakuta,
    kujaPrimary,
    kujaEntry,
    kujaCompatible,
    paapaSamyam,
    dashaSandhi,
    entryRashi: formatRashiName(entryJataka.moonPosition.rasiIndex),
    entryNakshatra: entryJataka.moonPosition.nakshatraName,
    entryPada: entryJataka.moonPosition.pada,
    entryLagna: formatRashiName(entryJataka.ascendant.rasiIndex),
    entryCurrentDasha: `${formatPlanetName(entryJataka.currentDasha.mahadasha)} / ${formatPlanetName(entryJataka.currentDasha.antardasha)}`,
    primaryRashi: formatRashiName(primaryJataka.moonPosition.rasiIndex),
    primaryNakshatra: primaryJataka.moonPosition.nakshatraName,
    primaryPada: primaryJataka.moonPosition.pada,
    primaryLagna: formatRashiName(primaryJataka.ascendant.rasiIndex),
  };
}

function getShareBaseUrl(): string {
  try {
    const custom = localStorage.getItem("ejataka-share-base-url")?.trim();
    if (custom && /^https?:\/\//i.test(custom)) {
      return custom;
    }
  } catch {
    // ignore storage errors
  }
  return window.location.href.split("?")[0].split("#")[0];
}

export function buildFullMatchShareUrl(
  primary: BirthProfile,
  entryBirth: Omit<BirthProfile, "id">,
): string {
  const isPrimaryFemale = primary.gender.toLowerCase() === "female";
  const bride = isPrimaryFemale ? primary : entryBirth;
  const groom = isPrimaryFemale ? entryBirth : primary;

  const url = new URL(getShareBaseUrl());
  url.searchParams.set("page", "matching");

  url.searchParams.set("b_name", bride.name);
  url.searchParams.set("b_dob", bride.date);
  url.searchParams.set("b_tob", bride.time);
  url.searchParams.set("b_city", bride.cityKey);
  if (bride.placeName) url.searchParams.set("b_place", bride.placeName);
  if (bride.manualCoords && typeof bride.latitude === "number" && typeof bride.longitude === "number") {
    url.searchParams.set("b_lat", String(bride.latitude));
    url.searchParams.set("b_lon", String(bride.longitude));
    url.searchParams.set("b_tz", String(bride.timezoneOffset ?? 5.5));
  }

  url.searchParams.set("g_name", groom.name);
  url.searchParams.set("g_dob", groom.date);
  url.searchParams.set("g_tob", groom.time);
  url.searchParams.set("g_city", groom.cityKey);
  if (groom.placeName) url.searchParams.set("g_place", groom.placeName);
  if (groom.manualCoords && typeof groom.latitude === "number" && typeof groom.longitude === "number") {
    url.searchParams.set("g_lat", String(groom.latitude));
    url.searchParams.set("g_lon", String(groom.longitude));
    url.searchParams.set("g_tz", String(groom.timezoneOffset ?? 5.5));
  }

  return url.toString();
}

export function buildPrimaryHoroscopeShareUrl(primary: BirthProfile): string {
  const city = cityByKey(primary.cityKey);
  const lat =
    primary.manualCoords && typeof primary.latitude === "number"
      ? primary.latitude
      : city.latitude;
  const lon =
    primary.manualCoords && typeof primary.longitude === "number"
      ? primary.longitude
      : city.longitude;
  const tz = birthUtcOffsetHours(
    primary.date,
    primary.time,
    city.timeZone,
    primary.manualCoords || city.key !== primary.cityKey
      ? primary.timezoneOffset ?? 5.5
      : undefined,
  );
  const placeName = primary.placeName || city.name;

  const url = new URL(getShareBaseUrl());
  url.searchParams.set("page", "jataka");
  if (primary.name) url.searchParams.set("name", primary.name);
  if (primary.gender && primary.gender !== "Male") {
    url.searchParams.set("gender", primary.gender);
  }
  url.searchParams.set("dob", primary.date);
  url.searchParams.set("tob", primary.time);
  url.searchParams.set("place", placeName);
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lon));
  if (!Number.isNaN(tz)) {
    url.searchParams.set("tz", String(tz));
  }
  if (primary.cityKey) {
    url.searchParams.set("city", primary.cityKey);
  }
  return url.toString();
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message.trim())}`;
}

export function buildAstrologerShareMessage(
  primary: BirthProfile,
  entry: MatrimonyEntry,
  summary: MatrimonyBookMatchSummary | null,
  primaryGotram?: string,
): string {
  const link = buildFullMatchShareUrl(primary, entry.birth);
  const isPrimaryFemale = primary.gender.toLowerCase() === "female";
  const brideBirth = isPrimaryFemale ? primary : entry.birth;
  const groomBirth = isPrimaryFemale ? entry.birth : primary;
  const brideGotra = (isPrimaryFemale ? primaryGotram : entry.gotram)?.trim();
  const groomGotra = (isPrimaryFemale ? entry.gotram : primaryGotram)?.trim();

  const formatPersonLine = (
    role: "Bride" | "Groom",
    birth: Omit<BirthProfile, "id">,
    gotra?: string,
  ): string => {
    const place = birth.placeName || cityByKey(birth.cityKey).name;
    const gotraPart = gotra ? ` | Gotram: ${gotra}` : "";
    return `• ${role}: ${birth.name} (DOB: ${displayBirthDate(birth.date)}, Time: ${birth.time}, Place: ${place}${gotraPart})`;
  };

  const lines = [
    "Namaskaram, sharing Jataka matching details for review:",
    formatPersonLine("Bride", brideBirth, brideGotra),
    formatPersonLine("Groom", groomBirth, groomGotra),
  ];

  if (summary) {
    lines.push(
      `• Ashtakoota: ${summary.ashtakuta.totalScore}/${summary.ashtakuta.maxScore} | Kuja Dosha: ${summary.kujaCompatible ? "Compatible" : "Needs Check"}`,
    );
  }

  lines.push("", "Open Full Match (Charts & Dasha):", link);
  return lines.join("\n");
}

export function buildCompatibilityReportWhatsAppMessage(
  primary: BirthProfile,
  entry: MatrimonyEntry,
  summary: MatrimonyBookMatchSummary | null,
): string {
  const link = buildFullMatchShareUrl(primary, entry.birth);
  const scoreLine = summary
    ? `Ashtakoota Score: ${summary.ashtakuta.totalScore}/${summary.ashtakuta.maxScore} | Kuja Dosha: ${summary.kujaCompatible ? "Compatible" : "Needs Check"}`
    : "Compatibility details attached.";
  return [
    `Namaskaram, sharing the Compatibility Report for ${primary.name} & ${entry.birth.name}.`,
    scoreLine,
    "",
    "View / Download Report:",
    link,
  ].join("\n");
}

export function buildPrimaryHoroscopeWhatsAppMessage(
  primary: BirthProfile,
  primaryAstro: ProfileAstroSummary | null,
): string {
  const link = buildPrimaryHoroscopeShareUrl(primary);
  const astroLine = primaryAstro
    ? `Nakshatra: ${primaryAstro.nakshatraName} (Pada ${primaryAstro.pada}) | Rashi: ${primaryAstro.rashiName}`
    : `DOB: ${displayBirthDate(primary.date)}`;
  return [
    `Namaskaram, sharing ${primary.name}'s Horoscope (Jataka) details:`,
    astroLine,
    "",
    "Open Horoscope:",
    link,
  ].join("\n");
}

export interface MatchingPrintPersonData {
  name: string;
  date: string;
  time: string;
  cityName: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
  nakshatraName: string;
  pada: number;
  rashiIndex: number;
  d1RasiMap: Record<number, DetailedPlanetPosition[]>;
  ascendantRasiIndex: number;
  d9NavamshaMap: Record<number, DetailedPlanetPosition[]>;
  ascendantNavamshaRasiIndex: number;
}

export function buildMatchingPrintData(
  primary: BirthProfile,
  entryBirth: Omit<BirthProfile, "id">,
): {
  boy: MatchingPrintPersonData;
  girl: MatchingPrintPersonData;
  ashtakuta: AshtakutaCalculation;
  ayanamshaLabel: string;
} | null {
  const primaryJataka = computeJatakaForBirth(primary);
  const entryJataka = computeJatakaForBirth(entryBirth);
  if (!primaryJataka || !entryJataka) return null;

  const toPersonData = (
    birth: Omit<BirthProfile, "id">,
    jataka: JatakaCalculationResult,
  ): MatchingPrintPersonData => {
    const city = cityByKey(birth.cityKey);
    const latitude =
      birth.manualCoords && typeof birth.latitude === "number"
        ? birth.latitude
        : city.latitude;
    const longitude =
      birth.manualCoords && typeof birth.longitude === "number"
        ? birth.longitude
        : city.longitude;
    const timezoneOffset = birthUtcOffsetHours(
      birth.date,
      birth.time,
      city.timeZone,
      birth.manualCoords || city.key !== birth.cityKey
        ? birth.timezoneOffset ?? 5.5
        : undefined,
    );
    return {
      name: birth.name,
      date: birth.date,
      time: birth.time,
      cityName: birth.placeName || city.name,
      latitude,
      longitude,
      timezoneOffset,
      nakshatraName: jataka.moonPosition.nakshatraName,
      pada: jataka.moonPosition.pada,
      rashiIndex: jataka.moonPosition.rasiIndex,
      d1RasiMap: jataka.d1RasiMap,
      ascendantRasiIndex: jataka.ascendant.rasiIndex,
      d9NavamshaMap: jataka.d9NavamshaMap,
      ascendantNavamshaRasiIndex: jataka.ascendant.navamshaRasiIndex,
    };
  };

  const isPrimaryFemale = primary.gender.toLowerCase() === "female";
  const girlBirth = isPrimaryFemale ? primary : entryBirth;
  const girlJataka = isPrimaryFemale ? primaryJataka : entryJataka;
  const boyBirth = isPrimaryFemale ? entryBirth : primary;
  const boyJataka = isPrimaryFemale ? entryJataka : primaryJataka;

  const ashtakuta = calculateAshtakuta(
    girlJataka.moonPosition.nakshatraIndex,
    girlJataka.moonPosition.rasiIndex,
    boyJataka.moonPosition.nakshatraIndex,
    boyJataka.moonPosition.rasiIndex,
    girlJataka.moonPosition.pada,
    boyJataka.moonPosition.pada,
    girlJataka.moonPosition.navamshaRasiIndex,
    boyJataka.moonPosition.navamshaRasiIndex,
    undefined,
    girlJataka.moonPosition.degInRasi,
    boyJataka.moonPosition.degInRasi,
  );

  const settings = readAppSettings();
  const ayanamshaLabel =
    AYANAMSHAS.find((a) => a.value === settings.ayanamsha)?.label ?? "Lahiri";

  return {
    boy: toPersonData(boyBirth, boyJataka),
    girl: toPersonData(girlBirth, girlJataka),
    ashtakuta,
    ayanamshaLabel,
  };
}

export function applyFullMatchUrlParams(
  primary: BirthProfile,
  entryBirth: Omit<BirthProfile, "id">,
): void {
  const isPrimaryFemale = primary.gender.toLowerCase() === "female";
  const bride = isPrimaryFemale ? primary : entryBirth;
  const groom = isPrimaryFemale ? entryBirth : primary;

  const url = new URL(window.location.href);
  url.searchParams.set("page", "matching");

  url.searchParams.set("b_name", bride.name);
  url.searchParams.set("b_dob", bride.date);
  url.searchParams.set("b_tob", bride.time);
  url.searchParams.set("b_city", bride.cityKey);
  if (bride.placeName) url.searchParams.set("b_place", bride.placeName);
  else url.searchParams.delete("b_place");
  if (bride.manualCoords && typeof bride.latitude === "number" && typeof bride.longitude === "number") {
    url.searchParams.set("b_lat", String(bride.latitude));
    url.searchParams.set("b_lon", String(bride.longitude));
    url.searchParams.set("b_tz", String(bride.timezoneOffset ?? 5.5));
  } else {
    url.searchParams.delete("b_lat");
    url.searchParams.delete("b_lon");
    url.searchParams.delete("b_tz");
  }

  url.searchParams.set("g_name", groom.name);
  url.searchParams.set("g_dob", groom.date);
  url.searchParams.set("g_tob", groom.time);
  url.searchParams.set("g_city", groom.cityKey);
  if (groom.placeName) url.searchParams.set("g_place", groom.placeName);
  else url.searchParams.delete("g_place");
  if (groom.manualCoords && typeof groom.latitude === "number" && typeof groom.longitude === "number") {
    url.searchParams.set("g_lat", String(groom.latitude));
    url.searchParams.set("g_lon", String(groom.longitude));
    url.searchParams.set("g_tz", String(groom.timezoneOffset ?? 5.5));
  } else {
    url.searchParams.delete("g_lat");
    url.searchParams.delete("g_lon");
    url.searchParams.delete("g_tz");
  }

  window.history.replaceState({}, "", url.toString());
}
