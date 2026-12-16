import type { City } from "../engine/cities";
import { computeSunrise, computeSunset } from "../engine/panchangam";
import { utcOffsetHours } from "./format";

export type TimeFormatMode = "standard" | "vedic";

export const MS_PER_MINUTE = 60_000;
export const MS_PER_HOUR = 3_600_000;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

// Vedic time conversion constants
export const MS_PER_GHATI = 24 * MS_PER_MINUTE; // 1 Ghati = 24 minutes
export const MS_PER_VIGHATI = 24_000; // 1 Vighati = 24 seconds
export const MS_PER_LIPTA = 400; // 1 Lipta = 0.4 seconds (60 Lipta = 1 Vighati)
export const GHATIS_PER_MUHURTA = 2; // 1 Muhurta = 2 Ghati = 48 minutes

export interface SolarDetails {
  sunrise: number | null;
  solarNoon: number | null;
  isSolarNoonApproximate: boolean;
  sunset: number | null;
  prevSunrise: number | null;
  prevSunset: number | null;
  nextSunrise: number | null;
  dinamanaMs: number | null;
  ratrimanaMs: number | null;
}

export type SandhyaId = "pratah" | "madhyahnika" | "sayam";
export type CalculationMethodId = "traditional-ghati";
export type ScripturalStatus = "direct-scripture" | "traditional-convention";

export interface SandhyaPeriod {
  id: SandhyaId;
  start: number | null;
  solarReferenceTime: number | null;
  end: number | null;
  isAvailable: boolean;
  calculationMethod: CalculationMethodId;
  scripturalStatus: ScripturalStatus;
}

export type NityaKarmaId =
  | "brahmaMuhurta"
  | "arunodaya"
  | "pratah"
  | "sangava"
  | "madhyahna"
  | "aparahna"
  | "sayahna"
  | "pradosha"
  | "nishitha";

export interface NityaKarmaKalaItem {
  id: NityaKarmaId;
  start: number | null;
  end: number | null;
  category: "night-pre" | "day" | "night-post";
}

export interface NityaKarmaDayResult {
  dateStr: string;
  solar: SolarDetails;
  sandhyas: SandhyaPeriod[];
  kalas: NityaKarmaKalaItem[];
}

export function shiftIsoDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d + deltaDays);
  return new Date(utc).toISOString().slice(0, 10);
}

function localIsoDate(epochMs: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(epochMs));
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Resolves visual sunrise or sunset for a local calendar date in `city.timeZone`.
 * Searches adjacent UTC dates because the WASM engine starts its search at 00:00 UT (sunrise)
 * or 12:00 UT (sunset). Returns null if unavailable (e.g., polar day/night).
 */
export function resolveLocalSolarEvent(
  dateStr: string,
  city: Pick<City, "latitude" | "longitude" | "altitude" | "timeZone">,
  kind: "sunrise" | "sunset",
): number | null {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return null;
  const baseUtcMidnight = Date.UTC(y, m - 1, d, 0, 0, 0);
  const fallbackHour = kind === "sunrise" ? 6 : 18;
  const computeFn = kind === "sunrise" ? computeSunrise : computeSunset;

  for (const offsetDays of [0, -1, 1]) {
    const candidateMs = baseUtcMidnight + offsetDays * MS_PER_DAY;
    const dt = new Date(candidateMs);
    const eventMs = computeFn(
      dt.getUTCFullYear(),
      dt.getUTCMonth() + 1,
      dt.getUTCDate(),
      city.latitude,
      city.longitude,
      city.altitude,
    );
    if (!Number.isFinite(eventMs)) continue;
    // The engine falls back to 06:00 / 18:00 UTC when polar rise/set fails.
    if (Math.abs(city.latitude) >= 65 && eventMs === candidateMs + fallbackHour * MS_PER_HOUR) {
      continue;
    }
    const localDate = localIsoDate(eventMs, city.timeZone);
    if (localDate === dateStr) {
      return eventMs;
    }
  }
  return null;
}

/**
 * Pure calculation of Solar Details, Trikala Sandhyavandana, and the 9 Nitya Karma Kalas.
 * Independent of UI presentation components.
 */
export function calculateNityaKarmaDay(
  dateStr: string,
  city: Pick<City, "latitude" | "longitude" | "altitude" | "timeZone">,
): NityaKarmaDayResult {
  const prevDateStr = shiftIsoDate(dateStr, -1);
  const nextDateStr = shiftIsoDate(dateStr, 1);

  const sunrise = resolveLocalSolarEvent(dateStr, city, "sunrise");
  const sunset = resolveLocalSolarEvent(dateStr, city, "sunset");
  const prevSunrise = resolveLocalSolarEvent(prevDateStr, city, "sunrise");
  const prevSunset = resolveLocalSolarEvent(prevDateStr, city, "sunset");
  const nextSunrise = resolveLocalSolarEvent(nextDateStr, city, "sunrise");

  const validDay = sunrise !== null && sunset !== null && sunset > sunrise;
  const validPrevNight = sunrise !== null && prevSunset !== null && sunrise > prevSunset;
  const validNextNight = sunset !== null && nextSunrise !== null && nextSunrise > sunset;

  const dinamanaMs = validDay ? sunset - sunrise : null;
  const ratrimanaMs = validNextNight ? nextSunrise - sunset : null;

  // Engine does not expose true solar transit; midpoint (R + S) / 2 is explicitly marked approximate.
  const solarNoon = validDay ? sunrise + (sunset - sunrise) / 2 : null;

  const solar: SolarDetails = {
    sunrise,
    solarNoon,
    isSolarNoonApproximate: true,
    sunset,
    prevSunrise,
    prevSunset,
    nextSunrise,
    dinamanaMs,
    ratrimanaMs,
  };

  // Trikala Sandhyavandana — Selected Traditional Ghati Method
  // Note: These Ghati offsets are a selected traditional calculation convention,
  // not direct numerical prescriptions from the Ashvalayana Grihya Sutra.
  const sandhyas: SandhyaPeriod[] = [
    {
      id: "pratah",
      start: sunrise !== null ? sunrise - 2 * MS_PER_GHATI : null, // Sunrise - 2 Ghatis (48 min)
      solarReferenceTime: sunrise,
      end: sunrise !== null ? sunrise + 1 * MS_PER_GHATI : null, // Sunrise + 1 Ghati (24 min)
      isAvailable: sunrise !== null,
      calculationMethod: "traditional-ghati",
      scripturalStatus: "traditional-convention",
    },
    {
      id: "madhyahnika",
      start: solarNoon !== null ? solarNoon - 1.5 * MS_PER_GHATI : null, // Solar Noon - 1.5 Ghatis (36 min)
      solarReferenceTime: solarNoon,
      end: solarNoon !== null ? solarNoon + 1.5 * MS_PER_GHATI : null, // Solar Noon + 1.5 Ghatis (36 min)
      isAvailable: solarNoon !== null,
      calculationMethod: "traditional-ghati",
      scripturalStatus: "traditional-convention",
    },
    {
      id: "sayam",
      start: sunset !== null ? sunset - 1 * MS_PER_GHATI : null, // Sunset - 1 Ghati (24 min)
      solarReferenceTime: sunset,
      end: sunset !== null ? sunset + 2 * MS_PER_GHATI : null, // Sunset + 2 Ghatis (48 min)
      isAvailable: sunset !== null,
      calculationMethod: "traditional-ghati",
      scripturalStatus: "traditional-convention",
    },
  ];

  // Nitya Karma Kala (9 periods)
  const fifthDay = dinamanaMs !== null ? dinamanaMs / 5 : null;
  const prevNightSpan = validPrevNight ? sunrise! - prevSunset! : null;
  const nextNightSpan = ratrimanaMs;

  const kalas: NityaKarmaKalaItem[] = [
    {
      id: "brahmaMuhurta",
      start: sunrise !== null && prevNightSpan !== null ? sunrise - (2 * prevNightSpan) / 15 : null,
      end: sunrise !== null && prevNightSpan !== null ? sunrise - prevNightSpan / 15 : null,
      category: "night-pre",
    },
    {
      id: "arunodaya",
      start: sunrise !== null ? sunrise - 4 * MS_PER_GHATI : null, // 96 minutes (4 Ghatis) before Sunrise
      end: sunrise,
      category: "night-pre",
    },
    {
      id: "pratah",
      start: validDay ? sunrise : null,
      end: validDay && fifthDay !== null ? sunrise! + fifthDay : null,
      category: "day",
    },
    {
      id: "sangava",
      start: validDay && fifthDay !== null ? sunrise! + fifthDay : null,
      end: validDay && fifthDay !== null ? sunrise! + 2 * fifthDay : null,
      category: "day",
    },
    {
      id: "madhyahna",
      start: validDay && fifthDay !== null ? sunrise! + 2 * fifthDay : null,
      end: validDay && fifthDay !== null ? sunrise! + 3 * fifthDay : null,
      category: "day",
    },
    {
      id: "aparahna",
      start: validDay && fifthDay !== null ? sunrise! + 3 * fifthDay : null,
      end: validDay && fifthDay !== null ? sunrise! + 4 * fifthDay : null,
      category: "day",
    },
    {
      id: "sayahna",
      start: validDay && fifthDay !== null ? sunrise! + 4 * fifthDay : null,
      end: validDay ? sunset : null,
      category: "day",
    },
    {
      id: "pradosha",
      start: validNextNight ? sunset : null,
      end: validNextNight && nextNightSpan !== null ? sunset! + (3 * nextNightSpan) / 15 : null,
      category: "night-post",
    },
    {
      id: "nishitha",
      start: validNextNight && nextNightSpan !== null ? sunset! + (7 * nextNightSpan) / 15 : null,
      end: validNextNight && nextNightSpan !== null ? sunset! + (8 * nextNightSpan) / 15 : null,
      category: "night-post",
    },
  ];

  return { dateStr, solar, sandhyas, kalas };
}

export interface FormattedStandardTime {
  text: string;
  dayOffset: -1 | 0 | 1;
}

export function formatStandardTimestamp(
  ms: number | null | undefined,
  targetDateStr: string,
  timeZone: string,
): FormattedStandardTime {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) {
    return { text: "—", dayOffset: 0 };
  }
  const timeText = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    numberingSystem: "latn",
  }).format(new Date(ms));

  const localDate = localIsoDate(ms, timeZone);
  let dayOffset: -1 | 0 | 1 = 0;
  if (localDate > targetDateStr) dayOffset = 1;
  else if (localDate < targetDateStr) dayOffset = -1;

  return { text: timeText, dayOffset };
}

export interface FormattedVedicTime {
  text: string;
  reference: "sunrise" | "prevSunrise" | "unknown";
  ghati?: number;
  vighati?: number;
  lipta?: number;
}

export function formatVedicTimestamp(
  ms: number | null | undefined,
  sunriseMs: number | null,
  prevSunriseMs: number | null,
): FormattedVedicTime {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || sunriseMs === null) {
    return { text: "—", reference: "unknown" };
  }

  let reference: "sunrise" | "prevSunrise" = "sunrise";
  let elapsedMs = ms - sunriseMs;

  if (elapsedMs < 0) {
    if (prevSunriseMs !== null && ms >= prevSunriseMs) {
      reference = "prevSunrise";
      elapsedMs = ms - prevSunriseMs;
    } else {
      return { text: "—", reference: "unknown" };
    }
  }

  const totalLiptas = Math.round(elapsedMs / MS_PER_LIPTA);
  const totalVighatis = Math.floor(totalLiptas / 60);
  const lipta = totalLiptas % 60;
  const ghati = Math.floor(totalVighatis / 60);
  const vighati = totalVighatis % 60;

  // Round to nearest Vighati for compact display when Lipta >= 30, or show Gh:Vi
  const roundedVighatis = Math.round(elapsedMs / MS_PER_VIGHATI);
  const displayGhati = Math.floor(roundedVighatis / 60);
  const displayVighati = roundedVighatis % 60;

  const text = `${String(displayGhati).padStart(2, "0")}:${String(displayVighati).padStart(2, "0")}`;
  return { text, reference, ghati, vighati, lipta };
}

export function formatDuration(ms: number | null | undefined, mode: TimeFormatMode): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) return "—";
  if (mode === "vedic") {
    const totalVighatis = Math.round(ms / MS_PER_VIGHATI);
    const ghati = Math.floor(totalVighatis / 60);
    const vighati = totalVighatis % 60;
    return `${ghati} Gh ${String(vighati).padStart(2, "0")} Vi`;
  }
  const totalMinutes = Math.round(ms / MS_PER_MINUTE);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

export function getTimezoneOffsetLabel(timeZone: string, dateStr: string): string {
  try {
    const offset = utcOffsetHours(timeZone, new Date(`${dateStr}T12:00:00Z`));
    const sign = offset >= 0 ? "+" : "-";
    const abs = Math.abs(offset);
    const h = Math.floor(abs);
    const m = Math.round((abs - h) * 60);
    return `UTC${sign}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  } catch {
    return timeZone;
  }
}
