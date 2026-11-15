import sampleCatalog from "../data/eclipse-events.json";

export interface EclipseEvent {
  id: string;
  dateTimeIst: string;
  type: "solar" | "lunar";
  nakshatra: string;
  visibleCityKeys: string[];
  enabled: boolean;
}

const STORAGE_KEY = "ejataka-eclipse-events";
const sampleEvents = (sampleCatalog as { events: EclipseEvent[] }).events;

function normalizeEvents(value: unknown): EclipseEvent[] {
  if (!Array.isArray(value)) throw new Error("Eclipse JSON must contain an events array.");
  return value.map((item, index) => {
    if (!item || typeof item !== "object") throw new Error(`Eclipse entry ${index + 1} is invalid.`);
    const event = item as Partial<EclipseEvent> & { dateTimeUtc?: string };
    const legacyUtc = typeof event.dateTimeUtc === "string" && Number.isFinite(Date.parse(event.dateTimeUtc))
      ? event.dateTimeUtc
      : undefined;
    const dateTimeIst = event.dateTimeIst ?? (legacyUtc ? new Date(Date.parse(legacyUtc) + 330 * 60_000).toISOString().slice(0, 19) + "+05:30" : undefined);
    if (typeof dateTimeIst !== "string" || !Number.isFinite(Date.parse(dateTimeIst))) {
      throw new Error(`Eclipse entry ${index + 1} needs a valid dateTimeIst value.`);
    }
    if (event.type !== "solar" && event.type !== "lunar") {
      throw new Error(`Eclipse entry ${index + 1} type must be solar or lunar.`);
    }
    if (typeof event.nakshatra !== "string" || typeof event.enabled !== "boolean" || (event.visibleCityKeys !== undefined && (!Array.isArray(event.visibleCityKeys) || !event.visibleCityKeys.every((key) => typeof key === "string")))) {
      throw new Error(`Eclipse entry ${index + 1} needs nakshatra and enabled values.`);
    }
    return {
      id: typeof event.id === "string" && event.id ? event.id : `eclipse-${index + 1}-${dateTimeIst}`,
      dateTimeIst,
      type: event.type,
      nakshatra: event.nakshatra,
      visibleCityKeys: event.visibleCityKeys ?? [],
      enabled: event.enabled,
    };
  });
}

export function readEclipseEvents(): EclipseEvent[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeEvents(JSON.parse(saved));
  } catch {
    // Fall back to the bundled sample catalog if stored data is damaged.
  }
  return normalizeEvents(sampleEvents);
}

export function saveEclipseEvents(events: EclipseEvent[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
}

export function parseEclipseCatalog(json: string): EclipseEvent[] {
  const parsed = JSON.parse(json) as { events?: unknown };
  return normalizeEvents(parsed.events);
}

export function downloadEclipseCatalog(events: EclipseEvent[]) {
  const payload = {
    _instructions: "dateTimeIst is ISO 8601 with the +05:30 offset; type is solar or lunar; nakshatra is the eclipse Moon's sidereal nakshatra; visibleCityKeys lists places from the app's city list where this eclipse is visible.",
    events,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "eclipse-events.json";
  anchor.click();
  URL.revokeObjectURL(url);
}
