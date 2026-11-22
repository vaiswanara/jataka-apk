import { NAKSHATRAS } from "./bala";
import { calculateTarabalam, countNakshatras } from "./dailyStrength";
import { RASHI_NAMES, splitVimshottariYears, VIMSHOTTARI_LORDS } from "./jataka";

const ARCSECONDS_PER_MINUTE = 60;
const ARCSECONDS_PER_DEGREE = 3600;
const RASHI_SPAN = 30 * ARCSECONDS_PER_DEGREE;
const FULL_CIRCLE = RASHI_NAMES.length * RASHI_SPAN;
const NAKSHATRA_SPAN = FULL_CIRCLE / NAKSHATRAS.length;
const PADA_SPAN = NAKSHATRA_SPAN / 4;

export type AngleParts = { degrees: number; minutes: number; seconds: number };

function angleToArcseconds({ degrees, minutes, seconds }: AngleParts): number {
  if (![degrees, minutes, seconds].every(Number.isInteger)
    || degrees < 0 || minutes < 0 || minutes >= 60 || seconds < 0 || seconds >= 60) {
    throw new Error("Enter whole numbers. Minutes and seconds must be 0 to 59.");
  }
  return degrees * ARCSECONDS_PER_DEGREE + minutes * ARCSECONDS_PER_MINUTE + seconds;
}

export function formatAngle(arcseconds: number): string {
  const degrees = Math.floor(arcseconds / ARCSECONDS_PER_DEGREE);
  const minutes = Math.floor(arcseconds / ARCSECONDS_PER_MINUTE) % 60;
  return `${degrees}° ${minutes}′ ${arcseconds % ARCSECONDS_PER_MINUTE}″`;
}

export function rashiToLongitude(rashi: number, angle: AngleParts): number {
  if (!Number.isInteger(rashi) || rashi < 0 || rashi >= RASHI_NAMES.length) throw new Error("Select a Rashi.");
  const withinRashi = angleToArcseconds(angle);
  if (withinRashi >= RASHI_SPAN) throw new Error("Enter a position below 30° within the Rashi.");
  return rashi * RASHI_SPAN + withinRashi;
}

export function longitudeToRashi(angle: AngleParts) {
  const entered = angleToArcseconds(angle);
  if (entered > FULL_CIRCLE) throw new Error("Enter a longitude from 0° to 360°.");
  const longitude = entered % FULL_CIRCLE;
  const rashi = Math.floor(longitude / RASHI_SPAN);
  return { rashi, longitude, entered, withinRashi: longitude % RASHI_SPAN };
}

export function nakshatraAt(longitude: number) {
  // Arcseconds keep exact Pada boundaries on the correct side of a division.
  const index = Math.floor(longitude / NAKSHATRA_SPAN);
  const elapsed = longitude % NAKSHATRA_SPAN;
  const pada = Math.floor(elapsed / PADA_SPAN) + 1;
  const start = index * NAKSHATRA_SPAN;
  const padaStart = start + (pada - 1) * PADA_SPAN;
  return {
    index, name: NAKSHATRAS[index], pada, start, end: start + NAKSHATRA_SPAN,
    padaStart, padaEnd: padaStart + PADA_SPAN, elapsed, remaining: NAKSHATRA_SPAN - elapsed,
  };
}

export function calculateToolTara(birthIndex: number, dayIndex: number) {
  if (![birthIndex, dayIndex].every((index) => Number.isInteger(index) && index >= 0 && index < NAKSHATRAS.length)) {
    throw new Error("Select both Nakshatras.");
  }
  const count = countNakshatras(birthIndex, dayIndex);
  const tara = calculateTarabalam(birthIndex, dayIndex);
  if (!tara) throw new Error("Could not calculate Tara Bala.");
  return { ...tara, count, group: Math.floor((count - 1) / 9) + 1, position: (count - 1) % 9 + 1 };
}

export function vimshottariBalanceAt(longitude: number) {
  const nakshatra = nakshatraAt(longitude);
  const lord = VIMSHOTTARI_LORDS[nakshatra.index % VIMSHOTTARI_LORDS.length];
  const remainingFraction = nakshatra.remaining / NAKSHATRA_SPAN;
  const remainingYears = lord.years * remainingFraction;
  return { nakshatra, lord, remainingFraction, remainingYears, ...splitVimshottariYears(remainingYears) };
}
