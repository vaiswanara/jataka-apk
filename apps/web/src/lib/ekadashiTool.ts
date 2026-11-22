import type { City } from "../engine/cities";
import { computePlanets } from "../engine/panchangam";
import { bisectTime, DAY_MS, localDate, localMidnight, signedDegrees, toEphemerisDay, toJulianDay, wrapDegrees } from "./calendarToolMath";
import { calculateGhatiSunrise } from "./ghatiPhala";

type Luminaries = { sun: number; moon: number };
type PositionAt = (ms: number) => Luminaries;
const radians = Math.PI / 180;
const MAHAYUGA_DAYS = 1_577_917_828;
// Julian calendar, 18 February 3102 BCE, Ujjain local mean midnight.
const KALI_EPOCH = 588465.5 - 75.7683 / 360;

function mandaPosition(mean: number, apsis: number, circle: number) {
  const sine = Math.sin((mean - apsis) * radians);
  const radiusRatio = (circle - Math.abs(sine) / 3) / 360;
  const equation = Math.asin(sine * radiusRatio) / radians;
  return { trueLongitude: wrapDegrees(mean - equation), correction: -equation };
}

/** Burgess, chapters I–II and Appendix. Continuous trig approximates the text's sine table. */
export function siddhantaPositions(jd: number) {
  const elapsed = jd - KALI_EPOCH;
  const mean = (revolutions: number) => wrapDegrees((elapsed * revolutions / MAHAYUGA_DAYS % 1) * 360);
  const sunMean = mean(4_320_000);
  const moonMean = mean(57_753_336);
  // The Sun's small apsidal displacement at the epoch follows the elapsed creation years.
  const solarApsis = wrapDegrees(360 * 387 * 1_955_880_000 / 4_320_000 / 1000 + mean(0.387));
  const solar = mandaPosition(sunMean, solarApsis, 14);
  // At the Kali epoch the Moon's apsis starts at 0° Cancer (Burgess I.50–58).
  const lunar = mandaPosition(moonMean, wrapDegrees(mean(488_203) + 90), 32);
  return { sunMean, moonMean, solar, lunar, sun: solar.trueLongitude, moon: lunar.trueLongitude };
}

const drik: PositionAt = (ms) => {
  const planets = computePlanets(toEphemerisDay(ms), 1);
  return { sun: planets[0].longitude, moon: planets[1].longitude };
};
const siddhanta: PositionAt = (ms) => siddhantaPositions(toJulianDay(ms));

const elongation = (position: Luminaries) => wrapDegrees(position.moon - position.sun);
const tithi = (position: Luminaries) => Math.floor(elongation(position) / 12) + 1;

function findCrossing(position: PositionAt, angle: number, start: number, end: number) {
  const after = (ms: number) => signedDegrees(elongation(position(ms)) - angle) >= 0;
  const step = DAY_MS / 2;
  for (let left = start; left < end; left += step) {
    const right = Math.min(end, left + step);
    if (!after(left) && after(right)) return bisectTime(left, right, after);
  }
  throw new Error("Could not resolve this tithi boundary.");
}

function observance(start: number, end: number, dvadashiEnd: number, city: City, position: PositionAt) {
  const startDay = localDate(start, city);
  const calendar = Date.parse(`${startDay}T00:00:00Z`);
  const days = Array.from({ length: 4 }, (_, offset) => {
    const date = new Date(calendar + offset * DAY_MS).toISOString().slice(0, 10);
    const sunrise = calculateGhatiSunrise(date, city);
    const arunodaya = sunrise - 96 * 60_000;
    return { date, sunrise, arunodaya, sunriseTithi: tithi(position(sunrise)), arunodayaTithi: tithi(position(arunodaya)) };
  });
  const candidates = days.filter(({ sunrise }) => start <= sunrise && sunrise < end);
  const smarta = candidates[0];
  const pure = candidates.find(({ arunodaya }) => arunodaya >= start);
  const subsequent = smarta && days.find(({ sunrise }) => end <= sunrise && sunrise < dvadashiEnd);
  const bhagavata = pure ?? subsequent;
  const hariVasaraEnd = end + (dvadashiEnd - end) / 4;
  return { days, smarta, bhagavata, deferred: Boolean(bhagavata && !pure), hariVasaraEnd };
}

export function calculateEkadashi(date: string, city: City) {
  const reference = localMidnight(date, city);
  const previous = reference - 2 * DAY_MS;
  const end = reference + 17 * DAY_MS;
  const candidates = [120, 300].map((angle) => {
    // Each individual Paksha recurs once a lunar month.
    const start = findCrossing(drik, angle, previous, reference + 33 * DAY_MS);
    const finish = findCrossing(drik, angle + 12, start, start + 2 * DAY_MS);
    return { angle, start, finish };
  });
  const next = candidates.filter(({ finish }) => finish > reference).sort((a, b) => a.start - b.start)[0];
  // If yesterday's occurrence ended before midnight, look for the other Paksha.
  if (!next || next.start >= end) throw new Error("Could not find the next Ekadashi.");

  function calculate(position: PositionAt, start: number) {
    const end = findCrossing(position, next.angle + 12, start, start + 2 * DAY_MS);
    const dvadashiEnd = findCrossing(position, next.angle + 24, end, end + 2 * DAY_MS);
    const trace = observance(start, end, dvadashiEnd, city, position);
    const sample = trace.smarta?.sunrise ?? start + (end - start) / 2;
    return { start, end, dvadashiEnd, sample, positions: position(sample), ...trace };
  }
  const traditionalStart = findCrossing(siddhanta, next.angle, next.start - 7 * DAY_MS, next.start + 7 * DAY_MS);
  return { paksha: next.angle === 120 ? "Shukla" : "Krishna", angle: next.angle,
    drik: calculate(drik, next.start), siddhanta: calculate(siddhanta, traditionalStart) };
}
