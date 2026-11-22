import type { City } from "../engine/cities";
import { computeSunrise } from "../engine/panchangam";
import { birthUtcOffsetHours, utcOffsetHours } from "./format";

export const SECONDS_PER_PHALA = 24;
export const PHALAS_PER_GHATI = 60;
export const SECONDS_PER_GHATI = SECONDS_PER_PHALA * PHALAS_PER_GHATI;
export const VIPHALAS_PER_PHALA = 60;
const MILLISECONDS_PER_VIPHALA = SECONDS_PER_PHALA * 1000 / VIPHALAS_PER_PHALA;

const displayNumber = new Intl.NumberFormat("en-IN");
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export interface GhatiPhala {
  ghati: number;
  phala: number;
  viphala: number;
}

export function formatElapsedTime(elapsedSeconds: number) {
  const wholeMinutes = Math.floor(elapsedSeconds / 60);
  const hours = Math.floor(wholeMinutes / 60);
  const time = `${hours ? `${displayNumber.format(hours)} h ` : ""}${wholeMinutes % 60} min`;
  const remainingSeconds = Math.round(elapsedSeconds * 1000) % 60_000 / 1000;
  return { time, seconds: remainingSeconds ? `(${displayNumber.format(remainingSeconds)} s)` : "" };
}

export function formatGhatiClock(clock: number, timeZone?: string) {
  const offset = timeZone ? utcOffsetHours(timeZone, new Date(clock)) : 0;
  const date = new Date(clock + Math.round(offset * HOUR_MS));
  const remainingSeconds = date.getUTCSeconds() + date.getUTCMilliseconds() / 1000;
  const time = new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC", day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit", hour12: true,
  }).format(date);
  return { time, seconds: remainingSeconds ? `(${displayNumber.format(remainingSeconds)} s)` : "" };
}

function readClock(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value) || value.startsWith("0000-")) {
    throw new Error("Enter a valid date and time.");
  }
  const withSeconds = value.length === 16 ? `${value}:00` : value;
  // Use a fixed offset for wall-clock arithmetic so the device time zone cannot shift the answer.
  const timestamp = Date.parse(`${withSeconds}Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 19) !== withSeconds) {
    throw new Error("Enter a valid date and time.");
  }
  return timestamp;
}

export function calculateGhatiSunrise(date: string, city: City): number {
  const requestedDay = readClock(`${date}T00:00`);
  // The engine searches from UTC midnight. A city's sunrise can fall on an adjacent UTC date.
  for (const utcDay of [requestedDay, requestedDay - DAY_MS, requestedDay + DAY_MS]) {
    const day = new Date(utcDay);
    const rise = computeSunrise(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(),
      city.latitude, city.longitude, city.altitude);
    if (!Number.isFinite(rise)) continue;
    // The engine returns exactly 06:00 UTC on polar rise failures.
    if (Math.abs(city.latitude) >= 65 && rise === utcDay + 6 * HOUR_MS) continue;
    const localRise = new Date(rise + Math.round(utcOffsetHours(city.timeZone, new Date(rise)) * HOUR_MS));
    if (localRise.toISOString().slice(0, 10) === date) return Math.round(rise / 1000) * 1000;
  }
  throw new Error("Sunrise is unavailable for this date and place. You can enter a known time manually.");
}

export function resolveGhatiSunrise(date: string, source: City | string, clockTime?: string) {
  const manual = typeof source === "string";
  const sunriseOn = (day: string) => manual ? readClock(`${day}T${source}`) : calculateGhatiSunrise(day, source);
  const sunrise = sunriseOn(date);
  const previousDay = Boolean(clockTime && readLocalClock(`${date}T${clockTime}`, manual ? undefined : source.timeZone) < sunrise);
  if (!previousDay) return { epoch: sunrise, previousDay, selectedDateSunrise: sunrise };

  const previousDate = new Date(readClock(`${date}T00:00`) - DAY_MS).toISOString().slice(0, 10);
  return { epoch: sunriseOn(previousDate), previousDay, selectedDateSunrise: sunrise };
}

export function ghatiPhalaToClock(sunrise: string | number, { ghati, phala, viphala }: GhatiPhala) {
  const sunriseTime = typeof sunrise === "number" ? sunrise : readClock(sunrise);
  if (!Number.isSafeInteger(ghati) || ghati < 0) throw new Error("Ghati must be a non-negative whole number.");
  if (!Number.isSafeInteger(phala) || phala < 0 || phala >= PHALAS_PER_GHATI) {
    throw new Error("Enter Phala from 0 to 59.");
  }
  if (!Number.isSafeInteger(viphala * 2) || viphala < 0 || viphala >= VIPHALAS_PER_PHALA) {
    throw new Error("Enter Viphala from 0 to 59.5 in steps of 0.5.");
  }
  const elapsedMilliseconds = (ghati * SECONDS_PER_GHATI + phala * SECONDS_PER_PHALA) * 1000
    + viphala * MILLISECONDS_PER_VIPHALA;
  const clock = sunriseTime + elapsedMilliseconds;
  if (!Number.isSafeInteger(clock) || clock > Date.UTC(9999, 11, 31, 23, 59, 59, 999)) {
    throw new Error("The result is outside the supported calendar range.");
  }
  return { clock, elapsedSeconds: elapsedMilliseconds / 1000 };
}

function readLocalClock(value: string, timeZone?: string): number {
  const wallTime = readClock(value);
  if (!timeZone) return wallTime;

  const [date, time] = value.split("T");
  try {
    return wallTime - Math.round(birthUtcOffsetHours(date, time, timeZone) * HOUR_MS);
  } catch {
    throw new Error("This clock time is skipped or repeated in the city's time zone. Choose an unambiguous local time.");
  }
}

export function clockToGhatiPhala(sunrise: string | number, target: string, timeZone?: string): GhatiPhala & { elapsedSeconds: number } {
  const elapsedSeconds = (readLocalClock(target, timeZone) - (typeof sunrise === "number" ? sunrise : readClock(sunrise))) / 1000;
  if (elapsedSeconds < 0) throw new Error("The target is before sunrise. Check the dates and select the sunrise you are counting from.");
  const afterGhati = elapsedSeconds % SECONDS_PER_GHATI;
  return {
    elapsedSeconds,
    ghati: Math.floor(elapsedSeconds / SECONDS_PER_GHATI),
    phala: Math.floor(afterGhati / SECONDS_PER_PHALA),
    viphala: (afterGhati % SECONDS_PER_PHALA) * 1000 / MILLISECONDS_PER_VIPHALA,
  };
}
