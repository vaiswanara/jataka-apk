import type { City } from "../engine/cities";
import { birthUtcOffsetHours } from "./format";

export const DAY_MS = 86_400_000;
export const shiftIsoDate = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
export const toJulianDay = (ms: number) => ms / DAY_MS + 2440587.5;
export const wrapDegrees = (degrees: number) => (degrees % 360 + 360) % 360;
export const signedDegrees = (degrees: number) => wrapDegrees(degrees + 180) - 180;
export const localDate = (ms: number, city: City) => new Intl.DateTimeFormat("sv-SE", {
  timeZone: city.timeZone, year: "numeric", month: "2-digit", day: "2-digit",
}).format(ms);
export const localMidnight = (date: string, city: City) =>
  Date.parse(`${date}T00:00:00Z`) - birthUtcOffsetHours(date, "00:00", city.timeZone) * 3_600_000;

export function bisectTime(start: number, end: number, after: (ms: number) => boolean) {
  while (end - start > 500) {
    const mid = (start + end) / 2;
    if (after(mid)) end = mid;
    else start = mid;
  }
  return end;
}

/** UT to TT for the engine's swe_calc input. Espenak–Meeus polynomials for the supported date range. */
export function toEphemerisDay(ms: number) {
  const jd = toJulianDay(ms);
  const year = 2000 + (jd - 2451545) / 365.2425;
  const t = year - 2000;
  let seconds: number;
  if (year < 2005) seconds = 63.86 + t * (0.3345 + t * (-0.060374 + t * (0.0017275 + t * (0.000651814 + t * 0.00002373599))));
  else if (year < 2050) seconds = 62.92 + t * (0.32217 + t * 0.005589);
  else seconds = -20 + 32 * ((year - 1820) / 100) ** 2 - 0.5628 * (2150 - year);
  return jd + seconds / 86400;
}
