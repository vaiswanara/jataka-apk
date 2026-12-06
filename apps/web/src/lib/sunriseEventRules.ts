export const SUNRISE_EVENTS = {
  general: { label: "1. General", emptyHouses: [], kendraShuddhi: false, useSettingsDoshas: false },
  marriage: { label: "2. Marriage", emptyHouses: [7], kendraShuddhi: false, useSettingsDoshas: true },
  upanayana: { label: "3. Upanayana", emptyHouses: [8], kendraShuddhi: true, useSettingsDoshas: false },
  grihaPravesha: { label: "4. Gruha Pravesha", emptyHouses: [4], kendraShuddhi: false, useSettingsDoshas: false },
  grihaArambha: { label: "5. Gruha Arambha", emptyHouses: [12], kendraShuddhi: false, useSettingsDoshas: false },
} as const;

type BuiltInEvent = keyof typeof SUNRISE_EVENTS;
export type SunriseEvent = BuiltInEvent | "preset" | `custom-${string}`;
export type FinderEvent = { id: SunriseEvent; label: string; includeSecondPerson?: boolean };
const EVENT_STORAGE_KEY = "ejataka-muhurtha-finder-events";

function isBuiltInEvent(id: string): id is BuiltInEvent {
  return Object.hasOwn(SUNRISE_EVENTS, id);
}

export function isSunriseEvent(id: unknown): id is SunriseEvent {
  return typeof id === "string" && (isBuiltInEvent(id) || id === "preset" || /^custom-[a-z0-9-]{1,80}$/.test(id));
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

export function readVisibleFinderEvents(): FinderEvent[] {
  const all = readFinderEvents();
  const visible = all
    .filter((e) => e.id === "general" || e.id === "preset" || e.id.startsWith("custom-"))
    .map((e) => (e.id === "general" && e.label === "1. General" ? { ...e, label: "General" } : e));
  if (!visible.some((e) => e.id === "preset")) {
    const genIdx = visible.findIndex((e) => e.id === "general");
    visible.splice(genIdx >= 0 ? genIdx + 1 : 0, 0, { id: "preset", label: "Preset" });
  }
  return visible;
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
