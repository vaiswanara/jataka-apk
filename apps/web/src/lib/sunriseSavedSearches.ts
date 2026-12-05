import type { City } from "../engine/cities";
import { NAKSHATRAS, PADAS, type BalaPerson } from "./bala";
import { isFinderEventList, isSunriseEvent, MAX_SUNRISE_SEARCH_DAYS, readFinderEvents, writeFinderEvents,
  type FinderEvent, type SunriseEvent } from "./sunriseEventRules";
import { FINDER_MASA_LABEL, FINDER_OPTIONS, getFinderConditionGroups, normalizeFinderOverrides, readActiveProfileId,
  readEventProfiles, readFinderOverrides, removeFinderOverrides, resolveFinderConditions, saveFinderOverrides,
  writeActiveProfileId, writeEventProfiles, type FinderConditions, type FinderConditionOverrides, type FinderProfile } from "./sunriseFinderConditions";
import { DEFAULT_SETTINGS, readAppSettings } from "./settings";
import { isCustomRuleList, readCustomRules, writeCustomRules } from "./sunriseCustomRules";
import type { SunriseResult } from "./sunriseMuhurtha";

export interface FinderReport {
  place: City;
  eventType: SunriseEvent;
  eventLabel?: string;
  profileId?: string;
  profileLabel?: string;
  includeSecondPerson?: boolean;
  from: string;
  to: string;
  fromTime?: string;
  toTime?: string;
  person: BalaPerson;
  secondPerson: BalaPerson;
  conditions: FinderConditions;
  dates: SunriseResult[];
}

export interface SavedFinderSearch {
  id: string;
  name: string;
  report: FinderReport;
}

const STORAGE_KEY = "ejataka-muhurtha-finder-searches";

export function newFinderSearchId() {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function addCustomFinderEvent(events: FinderEvent[], label: string, includeSecondPerson = false) {
  const event: FinderEvent = { id: `custom-${newFinderSearchId()}`, label, includeSecondPerson };
  const settings = readAppSettings();
  const conditions = resolveFinderConditions(settings.muhurtha, readFinderOverrides("general"), settings.panchanga.masa, "general");
  if (!saveFinderOverrides(event.id, conditions)) throw new Error("Could not save the event conditions.");
  const next = [...events, event];
  try {
    writeFinderEvents(next);
  } catch (problem) {
    removeFinderOverrides(event.id);
    throw problem;
  }
  return { event, events: next, conditions };
}

export function getFinderDefaultDates(today = new Date()) {
  const from = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")].join("-");
  return { from, to: getFinderEndDate(from) };
}

export function getFinderEndDate(from: string) {
  const date = new Date(from);
  if (!Number.isFinite(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() + MAX_SUNRISE_SEARCH_DAYS - 1);
  return date.toISOString().slice(0, 10);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isTime(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 8.64e15;
}

function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isBirth(value: unknown) {
  return isRecord(value) && (value.nakshatra === "" || NAKSHATRAS.some((name) => name === value.nakshatra))
    && (value.pada === "" || PADAS.some((pada) => pada === value.pada))
    && (value.lagna === undefined || value.lagna === ""
      || (typeof value.lagna === "number" && Number.isInteger(value.lagna) && value.lagna >= 0 && value.lagna <= 11));
}

function isPlace(value: unknown) {
  if (!isRecord(value) || typeof value.key !== "string" || !value.key || typeof value.name !== "string"
    || typeof value.telugu !== "string" || !isTime(value.latitude) || Math.abs(value.latitude) > 90
    || !isTime(value.longitude) || Math.abs(value.longitude) > 180 || !isTime(value.altitude)
    || typeof value.timeZone !== "string") return false;
  try { new Intl.DateTimeFormat("en-IN", { timeZone: value.timeZone }); return true; }
  catch { return false; }
}

function isTextList(value: unknown) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isResult(value: unknown) {
  return isRecord(value) && isDateKey(value.dateKey) && isTime(value.sunrise)
    && typeof value.passed === "boolean" && typeof value.scanTimes === "boolean"
    && Array.isArray(value.checks) && value.checks.every((check) => isRecord(check)
      && typeof check.label === "string" && typeof check.value === "string"
      && typeof check.passed === "boolean" && typeof check.enabled === "boolean")
    && Array.isArray(value.candidates) && value.candidates.every((row) => isRecord(row)
      && isTime(row.time) && typeof row.lagna === "string" && isTextList(row.issues))
    && Array.isArray(value.exclusions) && value.exclusions.every((row) => isRecord(row) && isTime(row.start) && isTime(row.end))
    && isRecord(value.timeConditions) && isTextList(value.timeConditions.houseRules) && isTextList(value.timeConditions.doshaChecks);
}

function isReport(value: unknown): value is FinderReport {
  if (!isRecord(value) || !isSunriseEvent(value.eventType)
    || (value.eventLabel !== undefined && (typeof value.eventLabel !== "string" || value.eventLabel.length > 80))
    || (value.includeSecondPerson !== undefined && typeof value.includeSecondPerson !== "boolean")
    || !isPlace(value.place) || !isDateKey(value.from) || !isDateKey(value.to) || value.from > value.to
    || (value.fromTime !== undefined && (typeof value.fromTime !== "string" || (value.fromTime !== "" && !/^\d{2}:\d{2}$/.test(value.fromTime))))
    || (value.toTime !== undefined && (typeof value.toTime !== "string" || (value.toTime !== "" && !/^\d{2}:\d{2}$/.test(value.toTime))))
    || !isBirth(value.person) || !isBirth(value.secondPerson) || !Array.isArray(value.dates)
    || !value.dates.length || !value.dates.every(isResult) || !isRecord(value.conditions)) return false;
  const { conditions } = value;
  const options = conditions.options;
  return isRecord(options)
    && (conditions.customRules === undefined || isCustomRuleList(conditions.customRules))
    && getFinderConditionGroups().every(({ title, conditions: group }) =>
      (title === "Lagna Doshas" && !Object.hasOwn(conditions, "bhavaRules") && value.eventType !== "marriage")
      || group.every(({ key }) => typeof conditions[key] === "boolean"
        || ((key === "guruBala" || key === "ashtamaLagnaDoshamu") && conditions[key] === undefined)))
    && Object.entries(FINDER_OPTIONS).every(([key, allowed]) => {
      const selected = options[key];
      return Array.isArray(selected) && selected.every((item) => allowed.some(({ key: option }) => option === item));
    });
}

function normalizeReport(report: FinderReport): FinderReport {
  const hasLegacyTara = Object.hasOwn(report.conditions, "naidhanaTara");
  const normalized = normalizeFinderOverrides(report.eventType, report.conditions);
  return {
    ...report,
    conditions: resolveFinderConditions(DEFAULT_SETTINGS.muhurtha, normalized, undefined, report.eventType),
    dates: hasLegacyTara ? report.dates.map((date) => ({
      ...date,
      checks: date.checks.filter(({ label }) => !label.endsWith("Exclude Naidhana Tara")).map((check) => {
        if (!check.label.endsWith("Tara Bala") || check.value !== "Naidhana") return check;
        const legacy = date.checks.find(({ label }) => label === check.label.replace(/Tara Bala$/, "Exclude Naidhana Tara"));
        return legacy ? { ...check, enabled: legacy.enabled, passed: !legacy.enabled } : check;
      }),
    })) : report.dates,
  };
}

function isSavedSearch(value: unknown): value is SavedFinderSearch {
  return isRecord(value) && typeof value.id === "string" && typeof value.name === "string" && isReport(value.report);
}

export function readSavedFinderSearches(): SavedFinderSearch[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter(isSavedSearch).map((item) => ({ ...item, report: normalizeReport(item.report) })) : [];
  } catch { return []; }
}

export function writeSavedFinderSearches(searches: SavedFinderSearch[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(searches));
}

function getDateMasa(date: SunriseResult) {
  return date.checks.find(({ label }) => label === FINDER_MASA_LABEL || label === "Lunar Month (Masa)" || label === "Maasa")?.value;
}

export function groupFinderDatesByMasa(dates: SunriseResult[]) {
  const groups = new Map<string, SunriseResult[]>();
  for (const date of dates) {
    const masa = getDateMasa(date) || "";
    const group = groups.get(masa);
    if (group) group.push(date);
    else groups.set(masa, [date]);
  }
  return groups;
}

export async function withFinderDateMasa(dates: SunriseResult[], place: City) {
  if (dates.every(getDateMasa)) return dates;
  // Older saved searches omitted the lunar month when its filter was off.
  const [{ computePanchang }, { calculateLunarMasa }] = await Promise.all([
    import("../engine/panchangam"), import("./muhurthaFinder"),
  ]);
  return dates.map((date) => {
    if (getDateMasa(date)) return date;
    const [year, month, day] = date.dateKey.split("-").map(Number);
    const panchanga = computePanchang(year, month, day, place.latitude, place.longitude, place.altitude, DEFAULT_SETTINGS.ayanamsha);
    const { name } = calculateLunarMasa(panchanga);
    return { ...date, checks: [{ label: FINDER_MASA_LABEL, value: name, enabled: false, passed: false }, ...date.checks] };
  });
}

export async function exportFinderDates(dates: SunriseResult[], place: City) {
  const cell = (value: string) => '"' + value.replace(/[\r\n]+/g, " ")
    .replace(/^(\s*[=+@-])/, "'$1").replace(/"/g, '""') + '"';
  const secondPerson = dates.some(({ checks }) => checks.some(({ label }) => label.startsWith("Person 2 ")));
  const header = ["Date", "Masam", "Paksham", "Tithi", "Weekday", "Nakshatra", "Yoga", "Karana", "Tarabala", "Chandrabala"];
  if (secondPerson) header.push("Second Person Tarabala", "Second Person Chandrabala");

  const rows: string[][] = [];
  for (const date of await withFinderDateMasa(dates, place)) {
    const checks = new Map(date.checks.map(({ label, value }) => [label, value]));
    const [phase, tithi = ""] = (checks.get("Tithi") ?? checks.get("Lunar day (Tithi)") ?? "").split(" · ");
    const paksha = phase.startsWith("Shukla") ? "Shukla" : phase.startsWith("Krishna") ? "Krishna" : phase === "Waxing" ? "Shukla" : phase === "Waning" ? "Krishna" : phase;
    const row = [
      date.dateKey, checks.get(FINDER_MASA_LABEL) ?? checks.get("Maasa") ?? checks.get("Lunar Month (Masa)") ?? "", paksha, tithi, checks.get("Weekday") ?? "", checks.get("Nakshatra") ?? "",
      checks.get("Yoga") ?? "", checks.get("Karana") ?? "",
      checks.get("Person 1 Tara Bala") ?? checks.get("Tara Bala") ?? "",
      checks.get("Person 1 Chandra Bala") ?? checks.get("Chandra Bala") ?? "",
    ];
    if (secondPerson) row.push(checks.get("Person 2 Tara Bala") ?? "", checks.get("Person 2 Chandra Bala") ?? "");
    rows.push(row);
  }
  return [header.join(","), ...rows.map((row) => row.map(cell).join(","))].join("\r\n");
}

export function downloadJsonFile(filename: string, content: unknown) {
  if (typeof document === "undefined") return;
  const jsonStr = JSON.stringify(content, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function collectFinderConditions(eventIds: SunriseEvent[]) {
  const conditions = Object.fromEntries(eventIds.map((id) => [id, readFinderOverrides(id, "default")]));
  const profileConditions: Record<string, Record<string, unknown>> = {};
  for (const id of eventIds) {
    const profs = readEventProfiles(id);
    profileConditions[id] = {};
    for (const prof of profs) {
      profileConditions[id][prof.id] = readFinderOverrides(id, prof.id);
    }
  }
  return { conditions, profileConditions };
}

function applyFinderSettings(backup: Record<string, unknown>) {
  if (isRecord(backup.conditions)) {
    for (const [event, overrides] of Object.entries(backup.conditions)) {
      if (!isSunriseEvent(event)) continue;
      if (!saveFinderOverrides(event, normalizeFinderOverrides(event, overrides, backup.bhavaRuleVersion), "default")) {
        throw new Error("Saved searches were restored, but browser storage could not restore all event settings.");
      }
    }
  }
  if (isRecord(backup.eventProfiles)) {
    for (const [event, profs] of Object.entries(backup.eventProfiles)) {
      if (isSunriseEvent(event) && Array.isArray(profs)) {
        writeEventProfiles(event, profs as FinderProfile[]);
      }
    }
  }
  if (isRecord(backup.profileConditions)) {
    for (const [event, profMap] of Object.entries(backup.profileConditions)) {
      if (!isSunriseEvent(event) || !isRecord(profMap)) continue;
      for (const [profId, overrides] of Object.entries(profMap)) {
        if (isRecord(overrides)) {
          saveFinderOverrides(event, normalizeFinderOverrides(event, overrides, backup.bhavaRuleVersion), profId);
        }
      }
    }
  }
  if (backup.events && isFinderEventList(backup.events)) writeFinderEvents(backup.events);
  if (backup.customRules && isCustomRuleList(backup.customRules)) writeCustomRules(backup.customRules);
}

export function createFinderBackup() {
  const events = readFinderEvents();
  const eventIds = [...new Set<SunriseEvent>(["general", ...events.map(({ id }) => id)])];
  const { conditions, profileConditions } = collectFinderConditions(eventIds);
  return {
    type: "muhurtha-finder", version: 1, bhavaRuleVersion: 2, searches: readSavedFinderSearches(), events, customRules: readCustomRules(),
    conditions,
    eventProfiles: Object.fromEntries(eventIds.map((id) => [id, readEventProfiles(id)])),
    profileConditions,
  };
}

export function createFinderDataBackup() {
  return {
    type: "muhurtha-finder-data",
    version: 1,
    searches: readSavedFinderSearches(),
  };
}

export function restoreFinderDataBackup(input: unknown) {
  const backup: unknown = typeof input === "string" ? JSON.parse(input.replace(/^\uFEFF/, "")) : input;
  if (!isRecord(backup) || (backup.type !== "muhurtha-finder-data" && backup.type !== "muhurtha-finder")
    || backup.version !== 1 || !Array.isArray(backup.searches) || !backup.searches.every(isSavedSearch)) {
    throw new Error("Choose a valid Muhurtha Finder Data JSON backup.");
  }
  const searches = new Map(readSavedFinderSearches().map((search) => [search.id, search]));
  for (const search of backup.searches) searches.set(search.id, { ...search, report: normalizeReport(search.report) });
  writeSavedFinderSearches([...searches.values()]);
  return backup.searches.length;
}

export function createFinderSettingsBackup() {
  const events = readFinderEvents();
  const eventIds = [...new Set<SunriseEvent>(["general", ...events.map(({ id }) => id)])];
  const { conditions, profileConditions } = collectFinderConditions(eventIds);
  return {
    type: "muhurtha-finder-settings",
    version: 1,
    bhavaRuleVersion: 2,
    events,
    customRules: readCustomRules(),
    conditions,
    eventProfiles: Object.fromEntries(eventIds.map((id) => [id, readEventProfiles(id)])),
    profileConditions,
  };
}

export function restoreFinderSettingsBackup(input: unknown) {
  const backup: unknown = typeof input === "string" ? JSON.parse(input.replace(/^\uFEFF/, "")) : input;
  if (!isRecord(backup) || (backup.type !== "muhurtha-finder-settings" && backup.type !== "muhurtha-finder")
    || backup.version !== 1 || !isRecord(backup.conditions)
    || (backup.events !== undefined && !isFinderEventList(backup.events))
    || (backup.customRules !== undefined && !isCustomRuleList(backup.customRules))
    || !Object.values(backup.conditions).every(isRecord)) {
    throw new Error("Choose a valid Muhurtha Finder Settings JSON backup.");
  }
  applyFinderSettings(backup);
  return true;
}

export interface SingleProfileBackup {
  type: "muhurtha-single-profile";
  version: 1;
  bhavaRuleVersion: 2;
  event: SunriseEvent;
  eventLabel?: string;
  profile: FinderProfile;
  conditions: FinderConditionOverrides;
}

export function createSingleProfileBackup(
  event: SunriseEvent,
  profile: FinderProfile,
  eventLabel?: string
): SingleProfileBackup {
  const conditions = readFinderOverrides(event, profile.id);
  return {
    type: "muhurtha-single-profile",
    version: 1,
    bhavaRuleVersion: 2,
    event,
    eventLabel,
    profile,
    conditions,
  };
}

export function restoreSingleProfileBackup(
  input: unknown,
  targetEvent?: SunriseEvent
): { event: SunriseEvent; profile: FinderProfile } {
  const backup: unknown = typeof input === "string" ? JSON.parse(input.replace(/^\uFEFF/, "")) : input;
  if (!isRecord(backup) || backup.type !== "muhurtha-single-profile" || backup.version !== 1
    || !isRecord(backup.profile) || typeof backup.profile.label !== "string" || !backup.profile.label.trim()
    || !isRecord(backup.conditions)) {
    throw new Error("Choose a valid Muhurtha Finder Single Profile JSON file.");
  }
  const destEvent: SunriseEvent = targetEvent ?? (isSunriseEvent(backup.event) ? backup.event : "general");
  const existingProfiles = readEventProfiles(destEvent);
  const baseLabel = (backup.profile.label as string).trim();
  let uniqueLabel = baseLabel;
  let counter = 1;
  while (existingProfiles.some((p) => p.label.toLowerCase() === uniqueLabel.toLowerCase())) {
    counter += 1;
    uniqueLabel = `${baseLabel} (${counter})`;
  }
  const newId = `imported-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const newProfile: FinderProfile = {
    id: newId,
    label: uniqueLabel,
  };
  writeEventProfiles(destEvent, [...existingProfiles, newProfile]);
  const normalized = normalizeFinderOverrides(destEvent, backup.conditions, backup.bhavaRuleVersion);
  saveFinderOverrides(destEvent, normalized, newId);
  return { event: destEvent, profile: newProfile };
}

export function restoreFinderBackup(input: unknown): number {
  const backup: unknown = typeof input === "string" ? JSON.parse(input.replace(/^\uFEFF/, "")) : input;
  if (!isRecord(backup) || backup.version !== 1) {
    throw new Error("Choose a valid Muhurtha Finder JSON backup.");
  }
  if (backup.type === "muhurtha-single-profile") {
    restoreSingleProfileBackup(backup);
    return 0;
  }
  if (backup.type === "muhurtha-finder-data") {
    return restoreFinderDataBackup(backup);
  }
  if (backup.type === "muhurtha-finder-settings") {
    restoreFinderSettingsBackup(backup);
    return 0;
  }
  if (backup.type === "muhurtha-finder") {
    if (!Array.isArray(backup.searches) || !backup.searches.every(isSavedSearch) || !isRecord(backup.conditions)
      || (backup.events !== undefined && !isFinderEventList(backup.events))
      || (backup.customRules !== undefined && !isCustomRuleList(backup.customRules))
      || !Object.values(backup.conditions).every(isRecord)) {
      throw new Error("Choose a valid Muhurtha Finder JSON backup.");
    }
    const searches = new Map(readSavedFinderSearches().map((search) => [search.id, search]));
    for (const search of backup.searches) searches.set(search.id, { ...search, report: normalizeReport(search.report) });
    writeSavedFinderSearches([...searches.values()]);
    applyFinderSettings(backup);
    return backup.searches.length;
  }
  throw new Error("Choose a valid Muhurtha Finder JSON backup.");
}
