import type { City } from "../engine/cities";
import { NAKSHATRAS, PADAS, type BalaPerson } from "./bala";
import { isFinderEventList, isSunriseEvent, MAX_SUNRISE_SEARCH_DAYS, readFinderEvents, writeFinderEvents,
  type FinderEvent, type SunriseEvent } from "./sunriseEventRules";
import { FINDER_MASA_LABEL, FINDER_OPTIONS, getFinderConditionGroups, normalizeFinderOverrides, readFinderOverrides,
  removeFinderOverrides, resolveFinderConditions, saveFinderOverrides, type FinderConditions } from "./sunriseFinderConditions";
import { DEFAULT_SETTINGS, readAppSettings } from "./settings";
import { isCustomRuleList, readCustomRules, writeCustomRules } from "./sunriseCustomRules";
import type { SunriseResult } from "./sunriseMuhurtha";

export interface FinderReport {
  place: City;
  eventType: SunriseEvent;
  eventLabel?: string;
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
    && (value.pada === "" || PADAS.some((pada) => pada === value.pada));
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
      || group.every(({ key }) => typeof conditions[key] === "boolean" || (key === "guruBala" && conditions[key] === undefined)))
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
  return date.checks.find(({ label }) => label === FINDER_MASA_LABEL)?.value;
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
    return { ...date, checks: [...date.checks, { label: FINDER_MASA_LABEL, value: name, enabled: false, passed: false }] };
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
    const [phase, tithi = ""] = (checks.get("Lunar day (Tithi)") ?? "").split(" · ");
    const paksha = phase === "Waxing" ? "Shukla" : phase === "Waning" ? "Krishna" : phase;
    const row = [
      date.dateKey, checks.get(FINDER_MASA_LABEL) ?? "", paksha, tithi, checks.get("Weekday") ?? "", checks.get("Nakshatra") ?? "",
      checks.get("Yoga") ?? "", checks.get("Karana") ?? "",
      checks.get("Person 1 Tara Bala") ?? checks.get("Tara Bala") ?? "",
      checks.get("Person 1 Chandra Bala") ?? checks.get("Chandra Bala") ?? "",
    ];
    if (secondPerson) row.push(checks.get("Person 2 Tara Bala") ?? "", checks.get("Person 2 Chandra Bala") ?? "");
    rows.push(row);
  }
  return [header.join(","), ...rows.map((row) => row.map(cell).join(","))].join("\r\n");
}

export function createFinderBackup() {
  const events = readFinderEvents();
  return {
    type: "muhurtha-finder", version: 1, bhavaRuleVersion: 2, searches: readSavedFinderSearches(), events, customRules: readCustomRules(),
    conditions: Object.fromEntries([...new Set<SunriseEvent>(["general", ...events.map(({ id }) => id)])]
      .map((id) => [id, readFinderOverrides(id)])),
  };
}

export function restoreFinderBackup(input: unknown) {
  const backup: unknown = typeof input === "string" ? JSON.parse(input.replace(/^\uFEFF/, "")) : input;
  if (!isRecord(backup) || backup.type !== "muhurtha-finder" || backup.version !== 1
    || !Array.isArray(backup.searches) || !backup.searches.every(isSavedSearch) || !isRecord(backup.conditions)
    || (backup.events !== undefined && !isFinderEventList(backup.events))
    || (backup.customRules !== undefined && !isCustomRuleList(backup.customRules))
    || !Object.values(backup.conditions).every(isRecord)) throw new Error("Choose a valid Muhurtha Finder JSON backup.");
  const searches = new Map(readSavedFinderSearches().map((search) => [search.id, search]));
  for (const search of backup.searches) searches.set(search.id, { ...search, report: normalizeReport(search.report) });
  writeSavedFinderSearches([...searches.values()]);
  for (const [event, overrides] of Object.entries(backup.conditions)) {
    if (!isSunriseEvent(event)) continue;
    if (!saveFinderOverrides(event, normalizeFinderOverrides(event, overrides, backup.bhavaRuleVersion))) {
      throw new Error("Saved searches were restored, but browser storage could not restore all event settings.");
    }
  }
  if (backup.events) writeFinderEvents(backup.events);
  if (backup.customRules) writeCustomRules(backup.customRules);
  return backup.searches.length;
}
