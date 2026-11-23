export const SUNRISE_EVENTS = {
  general: { label: "General Date Search", emptyHouses: [], kendraShuddhi: false, useSettingsDoshas: false },
  grihaPravesha: { label: "Griha Pravesha (Housewarming)", emptyHouses: [4], kendraShuddhi: false, useSettingsDoshas: false },
  grihaArambha: { label: "Griha Arambha (Start of Construction)", emptyHouses: [12], kendraShuddhi: false, useSettingsDoshas: false },
  upanayana: { label: "Upanayana", emptyHouses: [8], kendraShuddhi: true, useSettingsDoshas: false },
  marriage: { label: "Marriage", emptyHouses: [7], kendraShuddhi: false, useSettingsDoshas: true },
} as const;

type BuiltInEvent = keyof typeof SUNRISE_EVENTS;
export type SunriseEvent = BuiltInEvent | `custom-${string}`;
export type FinderEvent = { id: SunriseEvent; label: string; includeSecondPerson?: boolean };
const EVENT_STORAGE_KEY = "ejataka-muhurtha-finder-events";

function isBuiltInEvent(id: string): id is BuiltInEvent {
  return Object.hasOwn(SUNRISE_EVENTS, id);
}

export function isSunriseEvent(id: unknown): id is SunriseEvent {
  return typeof id === "string" && (isBuiltInEvent(id) || /^custom-[a-z0-9-]{1,80}$/.test(id));
}

export function getSunriseEventPreset(id: SunriseEvent) {
  return isBuiltInEvent(id) ? SUNRISE_EVENTS[id] : SUNRISE_EVENTS.general;
}

export function isFinderEventList(value: unknown): value is FinderEvent[] {
  if (!Array.isArray(value)) return false;
  const ids = new Set<SunriseEvent>();
  for (const entry of value) {
    if (!entry || !isSunriseEvent(entry.id) || ids.has(entry.id)
      || typeof entry.label !== "string" || !entry.label.trim() || entry.label.length > 80
      || (entry.includeSecondPerson !== undefined && typeof entry.includeSecondPerson !== "boolean")) return false;
    ids.add(entry.id);
  }
  return ids.size > 0;
}

export function finderEventIncludesSecondPerson(id: SunriseEvent, setting?: boolean) {
  return setting ?? (id === "marriage");
}

export function readFinderEvents(): FinderEvent[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(EVENT_STORAGE_KEY) ?? "null");
    if (isFinderEventList(stored)) return stored;
  } catch { /* Use the built-in event list if storage is unavailable. */ }
  return (Object.keys(SUNRISE_EVENTS) as BuiltInEvent[]).map((id) => ({ id, label: SUNRISE_EVENTS[id].label }));
}

export function writeFinderEvents(events: FinderEvent[]) {
  localStorage.setItem(EVENT_STORAGE_KEY, JSON.stringify(events));
}

export function getFinderEventLabel(events: FinderEvent[], id: SunriseEvent, savedLabel?: string) {
  return events.find((event) => event.id === id)?.label
    ?? savedLabel ?? (isBuiltInEvent(id) ? SUNRISE_EVENTS[id].label : "Custom Event");
}

export const CANDIDATE_STEP_MINUTES = 15;
export const MAX_SUNRISE_SEARCH_DAYS = 180;

export function groupMatchingTimes(
  samples: readonly { time: number; lagna: string; issues: readonly string[] }[],
  exclusions: readonly { start: number; end: number }[] = [],
) {
  const ranges: { from: number; to: number; lagna: string }[] = [];
  const step = CANDIDATE_STEP_MINUTES * 60_000;

  for (const { time, lagna, issues } of samples) {
    if (issues.length > 0) continue;

    const previous = ranges.at(-1);
    if (previous && previous.lagna === lagna && time - previous.to === step
      && !exclusions.some(({ start, end }) => start < time && end > previous.to)) {
      previous.to = time;
    } else {
      ranges.push({ from: time, to: time, lagna });
    }
  }
  return ranges;
}
