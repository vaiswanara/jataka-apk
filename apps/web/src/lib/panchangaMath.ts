import { computePlanets, type AyanamshaMode, type PanchangSnapshot } from "../engine/panchangam";

export const TITHI_NAMES = [
  "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami",
  "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
  "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Purnima",
  "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami",
  "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
  "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Amavasya",
];

export const NAKSHATRA_NAMES = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
  "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
  "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
  "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
];

export const YOGA_NAMES = [
  "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana",
  "Atiganda", "Sukarman", "Dhriti", "Shula", "Ganda",
  "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra",
  "Siddhi", "Vyatipata", "Variyana", "Parigha", "Shiva",
  "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma",
  "Indra", "Vaidhriti",
];

export const VARA_NAMES_SHORT = [
  "Bhanu", "Soma", "Mangala", "Budha", "Guru", "Shukra", "Shani"
];

export const VARA_NAMES_FULL = [
  "Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"
];

export const VARJYAM_GHATIS = [
  50, 24, 30, 40, 14, 21, 30, 20, 32, 30, 20, 18, 21, 20, 14, 14, 10, 14, 56, 24, 20, 10, 10, 18, 16, 24, 30
];

export const DURMUHURTHA_SEGMENTS: Record<number, number[]> = {
  0: [14],
  1: [9, 12],
  2: [4],
  3: [8],
  4: [6, 12],
  5: [4, 9],
  6: [1, 2],
};

export const LUNAR_MONTHS_BY_INGRESS = [
  "Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada",
  "Ashwayuja", "Kartika", "Margashira", "Pausha", "Magha", "Phalguna",
];

export function calculateVarjyamWindows(
  jd: number,
  epochMs: number,
  moonLongitude: number,
  ayanamsha: AyanamshaMode = 1
): Array<{ start: number; end: number }> {
  const nakshatraSize = 360 / 27;
  const nakshatraIndex = Math.floor((((moonLongitude % 360) + 360) % 360) / nakshatraSize);
  const startOffsetGhatis = nakshatraIndex === 18 ? [20, 56] : [VARJYAM_GHATIS[nakshatraIndex]];

  const moonAtOffset = (offsetMinutes: number) => {
    const rows = computePlanets(jd + offsetMinutes / 1440, ayanamsha);
    const longitude = rows.find((planet) => planet.name === "Moon")?.longitude ?? moonLongitude;
    const estimated = moonLongitude + (offsetMinutes / 60) * 0.55;
    return longitude + 360 * Math.round((estimated - longitude) / 360);
  };

  const currentTarget = nakshatraIndex * nakshatraSize;
  const startTarget = currentTarget + 360 * Math.round((moonLongitude - currentTarget) / 360);
  const liftedStartTarget = startTarget > moonLongitude ? startTarget - 360 : startTarget;
  const endTarget = liftedStartTarget + nakshatraSize;

  const findBoundary = (target: number, before: boolean) => {
    let low = before ? -2880 : 0;
    let high = before ? 0 : 2880;
    for (let i = 0; i < 32; i++) {
      const middle = (low + high) / 2;
      if (moonAtOffset(middle) < target) low = middle;
      else high = middle;
    }
    return epochMs + ((low + high) / 2) * 60_000;
  };

  const nakshatraStart = findBoundary(liftedStartTarget, true);
  const nakshatraEnd = findBoundary(endTarget, false);
  const duration = nakshatraEnd - nakshatraStart;

  return startOffsetGhatis.map((ghatis) => {
    const start = nakshatraStart + (duration * ghatis) / 60;
    return { start, end: start + (duration * 4) / 60 };
  });
}

export function calculateDurmuhurthaWindows(
  sunrise: number,
  sunset: number,
  weekday: number
): Array<{ start: number; end: number }> {
  const segmentDuration = (sunset - sunrise) / 15;
  return (DURMUHURTHA_SEGMENTS[weekday] ?? []).map((segment) => ({
    start: sunrise + (segment - 1) * segmentDuration,
    end: sunrise + segment * segmentDuration,
  }));
}

export function findNewMoonJd(
  anchorJd: number,
  anchorPhase: number,
  previous: boolean,
  ayanamsha: AyanamshaMode = 1
): number {
  const synodicRate = 360 / 29.530588853;
  const target = previous ? 0 : 360;
  const estimatedOffset = previous ? -anchorPhase / synodicRate : (360 - anchorPhase) / synodicRate;
  const samples = Array.from({ length: 17 }, (_, index) => {
    const offset = estimatedOffset - 2 + index * 0.25;
    const jd = anchorJd + offset;
    const planets = offset === 0 ? null : computePlanets(jd, ayanamsha);
    const rawPhase = planets
      ? ((planets.find((planet) => planet.name === "Moon")!.longitude - planets.find((planet) => planet.name === "Sun")!.longitude) % 360 + 360) % 360
      : anchorPhase;
    const expectedPhase = anchorPhase + offset * synodicRate;
    const unwrappedPhase = rawPhase + 360 * Math.round((expectedPhase - rawPhase) / 360);
    return { jd, phase: unwrappedPhase };
  });
  const bracket = samples.findIndex((sample, index) =>
    index < samples.length - 1 && sample.phase <= target && samples[index + 1].phase >= target,
  );
  if (bracket < 0) throw new Error("Could not locate a new moon around the selected date.");

  let low = samples[bracket].jd;
  let high = samples[bracket + 1].jd;
  for (let iteration = 0; iteration < 26; iteration++) {
    const middle = (low + high) / 2;
    const planets = computePlanets(middle, ayanamsha);
    const moonLongitude = planets.find((planet) => planet.name === "Moon")!.longitude;
    const sunLongitude = planets.find((planet) => planet.name === "Sun")!.longitude;
    const rawPhase = ((moonLongitude - sunLongitude) % 360 + 360) % 360;
    const phase = rawPhase + 360 * Math.round((target - rawPhase) / 360);
    if (phase < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export function calculateLunarMasa(
  panchang: PanchangSnapshot,
  ayanamsha: AyanamshaMode = 1
): { name: string; month: string; isAdhika: boolean } {
  const sunriseJd = panchang.sunrise / 86_400_000 + 2440587.5;
  const sun = panchang.planets.find((planet) => planet.name === "Sun");
  const moon = panchang.planets.find((planet) => planet.name === "Moon");
  if (!sun || !moon) throw new Error("Sun and Moon positions are required to determine Maasa.");
  const phase = ((moon.longitude - sun.longitude) % 360 + 360) % 360;
  const previousNewMoon = findNewMoonJd(sunriseJd, phase, true, ayanamsha);
  const nextNewMoon = findNewMoonJd(sunriseJd, phase, false, ayanamsha);
  const solarSignAt = (jd: number) => {
    const sunPosition = computePlanets(jd, ayanamsha).find((planet) => planet.name === "Sun");
    if (!sunPosition) throw new Error("Sun position unavailable.");
    return Math.floor((((sunPosition.longitude % 360) + 360) % 360) / 30);
  };
  const previousSign = solarSignAt(previousNewMoon);
  const nextSign = solarSignAt(nextNewMoon);
  const isAdhika = previousSign === nextSign;
  const monthIndex = isAdhika ? (nextSign + 1) % 12 : nextSign;
  const month = LUNAR_MONTHS_BY_INGRESS[monthIndex];
  return { name: isAdhika ? `Adhika ${month}` : month, month, isAdhika };
}

/**
 * Format timestamp into hh:mm AM/PM (12-hour format without seconds).
 */
export function formatTime12(ms: number | undefined, timeZone: string): string {
  if (ms === undefined || !Number.isFinite(ms)) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return "—";
  }
}

/**
 * Format end time badge:
 * If ends today: "Ends at: 05:18 PM"
 * If ends on another date: "Ends at: 18-11-2026, 06:05 AM"
 */
export function formatEndDateTime(
  ms: number | undefined,
  targetDateStr: string,
  timeZone: string,
  includePrefix: boolean = false
): string {
  const details = formatEndDetails(ms, targetDateStr, timeZone);
  if (!details) return "—";
  return includePrefix ? `Ends at: ${details.formatted}` : details.formatted;
}

export function formatEndDetails(
  ms: number | undefined,
  targetDateStr: string,
  timeZone: string
): { formatted: string; hasDate: boolean } | null {
  if (ms === undefined || !Number.isFinite(ms)) return null;
  const date = new Date(ms);
  const timePart = formatTime12(ms, timeZone);
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);
  const d = parts.find((p) => p.type === "day")?.value ?? "";
  const m = parts.find((p) => p.type === "month")?.value ?? "";
  const y = parts.find((p) => p.type === "year")?.value ?? "";
  const dateFormatted = `${d}-${m}-${y}`;

  const [tY, tM, tD] = targetDateStr.split("-");
  const targetFormatted = `${tD.padStart(2, "0")}-${tM.padStart(2, "0")}-${tY}`;

  const hasDate = dateFormatted !== targetFormatted;
  const formatted = hasDate ? `${dateFormatted}, ${timePart}` : timePart;
  return { formatted, hasDate };
}

export function getNextTithiName(currentTithiIndex: number): string {
  const nextIdx = (currentTithiIndex % 30) + 1; // 1 to 30
  const nextPaksha = nextIdx <= 15 ? "Shukla" : "Krishna";
  const rawName = TITHI_NAMES[(nextIdx - 1) % 30];
  if (nextIdx === 15) return "Purnima";
  if (nextIdx === 30) return "Amavasya";
  return `${nextPaksha}-${rawName}`;
}

export function getNextNakshatraName(currentNakshatraIndex: number): string {
  const nextIdx = (currentNakshatraIndex % 27) + 1; // 1 to 27
  return NAKSHATRA_NAMES[(nextIdx - 1) % 27];
}

export function getNextYogaName(currentYogaIndex: number): string {
  const nextIdx = (currentYogaIndex % 27) + 1; // 1 to 27
  return YOGA_NAMES[(nextIdx - 1) % 27];
}
