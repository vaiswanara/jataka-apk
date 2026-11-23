import type { City } from "../engine/cities";
import { computeBirthPanchanga, computeHouses, computePlanets, type PlanetRow } from "../engine/panchangam";
import { nakshatraAt } from "./astrologyTools";
import { positionFromBirthRashi } from "./bala";
import { bisectTime, DAY_MS, localMidnight, shiftIsoDate, signedDegrees, toJulianDay, wrapDegrees } from "./calendarToolMath";
import { AYANAMSHA_MODE } from "./doshas";
import { readEclipseEvents, type EclipseEvent } from "./eclipseCatalog";
import { rashiIndex } from "./format";
import { calculateGhatiSunrise } from "./ghatiPhala";
import { collectPlanetDay, type PlacementWindow } from "./planetPlacementSearch";
import { BIRTH_CONDITIONS_EVENT, DEATH_CONDITIONS_EVENT, BIRTH_CONDITION_GROUPS, birthLocalTime,
  prepareBirthChecks, resolveBirthConditions, supportsBirthRule,
  type BirthConditionOverrides, type BirthDoshaChecks } from "./birthSearchConditions";
import { bhavaRuleConflict, bhavaRuleLabels } from "./sunriseBhavaRules";

const FORBIDDEN_BHAVAS = {
  Sun: 5, Moon: 8, Mars: 7, Mercury: 4, Jupiter: 3, Venus: 6, Saturn: 1, Rahu: 9, Ketu: 2,
} as const;

// Ashwini through Revati, in zodiac order. Each row is Pada 1 through 4.
const PADA_DOSHAS: readonly (readonly [string, string, string, string])[] = [
  ["Father", "None", "None", "None"],
  ["None", "None", "None", "Child"],
  ["None", "None", "None", "Mother"],
  ["Father & Maternal Uncle", "Father & Maternal Uncle", "Father & Maternal Uncle", "Father & Maternal Uncle"],
  ["None", "None", "None", "None"],
  ["None", "None", "None", "Mother"],
  ["None", "None", "None", "None"],
  ["None", "Parents", "Parents", "None"],
  ["None", "Child", "Mother", "Father"],
  ["Father", "Father", "None", "None"],
  ["None", "None", "None", "Mother"],
  ["Parents", "None", "None", "None"],
  ["None", "None", "Parents", "None"],
  ["Mother", "Father", "None", "None"],
  ["None", "None", "None", "None"],
  ["None", "None", "None", "Mother"],
  ["None", "None", "None", "None"],
  ["Mother", "Siblings & Maternal Uncle", "Child", "Father"],
  ["Father", "Mother", "Financial Loss", "None"],
  ["None", "None", "Father", "None"],
  ["None", "None", "None", "None"],
  ["None", "None", "None", "None"],
  ["None", "None", "None", "None"],
  ["None", "None", "None", "None"],
  ["None", "None", "None", "Child"],
  ["None", "None", "None", "None"],
  ["None", "None", "None", "Father"],
];

type BirthPlanet = keyof typeof FORBIDDEN_BHAVAS;
const birthPlanets = Object.keys(FORBIDDEN_BHAVAS) as BirthPlanet[];
const LAGNA_STEP_MS = 5 * 60_000;
export const MAX_BIRTH_SEARCH_DAYS = 31;

export interface BirthTimeWindow extends PlacementWindow {
  date: string;
  lagna: number;
  nakshatra: string;
  pada: number;
}

function planet(rows: PlanetRow[], name: BirthPlanet) {
  const row = rows.find((item) => item.name === name);
  if (!row || !Number.isFinite(row.longitude)) throw new Error(`Planetary position unavailable for ${name}.`);
  return row;
}

function moonPada(rows: PlanetRow[]) {
  return nakshatraAt(wrapDegrees(planet(rows, "Moon").longitude) * 3600);
}

export function evaluateBirthRules(planets: PlanetRow[], lagna: number) {
  const { index, name, pada } = moonPada(planets);
  return {
    nakshatra: name,
    pada,
    padaDosha: PADA_DOSHAS[index][pada - 1],
    balarishta: birthPlanets.filter((name) =>
      positionFromBirthRashi(rashiIndex(planet(planets, name).longitude), lagna) === FORBIDDEN_BHAVAS[name]),
  };
}

/** Find consecutive changes when an index cannot return to its starting value within the span. */
function collectChanges(start: number, end: number, indexAt: (ms: number) => number, boundaries: Set<number>) {
  const last = indexAt(end);
  let first = indexAt(start);
  while (first !== last && start < end) {
    start = bisectTime(start, end, (ms) => indexAt(ms) !== first);
    boundaries.add(start);
    first = indexAt(start);
  }
}

function addCombustionBoundaries(start: number, end: number, planetsAt: (ms: number) => PlanetRow[], boundaries: Set<number>) {
  for (const name of ["Jupiter", "Venus"] as const) {
    const at = (ms: number) => planet(planetsAt(ms), name);
    const retrograde = at(end).isRetrograde;
    const station = name === "Venus" && at(start).isRetrograde !== retrograde
      ? bisectTime(start, end, (ms) => at(ms).isRetrograde === retrograde)
      : undefined;
    const spans = station === undefined ? [[start, end]] : [[start, station], [station, end]];
    if (station !== undefined) boundaries.add(station);
    for (const [from, to] of spans) {
      if (from >= to) continue;
      // The engine uses angular distance from the Sun, with a separate Venus retrograde limit.
      const limit = name === "Jupiter" ? 11 : at((from + to) / 2).isRetrograde ? 8 : 10;
      const relative = (ms: number): PlanetRow => {
        const row = at(ms);
        const sun = planet(planetsAt(ms), "Sun");
        return { ...row, longitude: signedDegrees(row.longitude - sun.longitude), speed: row.speed - sun.speed };
      };
      const windows: PlacementWindow[] = [];
      collectPlanetDay(windows, from, to, relative(from), relative(to),
        (ms) => relative(ms).longitude, (separation) => Math.abs(separation) < limit);
      for (const window of windows) {
        boundaries.add(window.start);
        boundaries.add(window.end);
      }
    }
  }
}

function scanDay(date: string, start: number, end: number, city: City,
  checks: ReturnType<ReturnType<typeof prepareBirthChecks>>,
  conditions: BirthDoshaChecks & { asthangatha: boolean }, eclipseChanges: EclipseEvent[],
): BirthTimeWindow[] {
  const samples = new Map<number, PlanetRow[]>();
  const planetsAt = (ms: number) => {
    let rows = samples.get(ms);
    if (!rows) {
      rows = computePlanets(toJulianDay(ms), AYANAMSHA_MODE);
      samples.set(ms, rows);
    }
    return rows;
  };
  const lagnaAt = (ms: number) => {
    const { ascendant } = computeHouses(toJulianDay(ms), city.latitude, city.longitude, "W", AYANAMSHA_MODE);
    if (!Number.isFinite(ascendant)) throw new Error("Lagna is unavailable for this place and time.");
    return rashiIndex(ascendant);
  };
  const boundaries = new Set([start, end]);
  for (let from = start; from < end; from += LAGNA_STEP_MS) {
    collectChanges(from, Math.min(from + LAGNA_STEP_MS, end), lagnaAt, boundaries);
  }
  // Every lunar sign boundary is also a Pada boundary.
  collectChanges(start, end, (ms) => {
    const { index, pada } = moonPada(planetsAt(ms));
    return index * 4 + pada - 1;
  }, boundaries);

  for (const name of birthPlanets) {
    if (name === "Moon") continue;
    const at = (ms: number) => planet(planetsAt(ms), name);
    const first = at(start);
    const startingSign = rashiIndex(first.longitude);
    const windows: PlacementWindow[] = [];
    // The shared search also checks stations for a sign entry followed by a return.
    collectPlanetDay(windows, start, end, first, at(end), (ms) => at(ms).longitude,
      (longitude) => rashiIndex(longitude) === startingSign);
    for (const window of windows) {
      boundaries.add(window.start);
      boundaries.add(window.end);
    }
  }

  if (conditions.asthangatha) addCombustionBoundaries(start, end, planetsAt, boundaries);
  for (const window of checks.excluded) {
    if (window.start > start && window.start < end) boundaries.add(window.start);
    if (window.end > start && window.end < end) boundaries.add(window.end);
  }
  for (const event of eclipseChanges) {
    const instant = Date.parse(event.dateTimeIst);
    if (instant > start && instant < end) boundaries.add(instant);
  }

  const edges = [...boundaries].sort((a, b) => a - b);
  const matches: BirthTimeWindow[] = [];
  for (let i = 1; i < edges.length; i++) {
    // Crossings are upper brackets within 500 ms. Display whole seconds inside the segment.
    const from = Math.ceil(edges[i - 1] / 1000) * 1000;
    const to = Math.floor((edges[i] - (edges[i] === end ? 0 : 500)) / 1000) * 1000;
    if (to <= from) continue;
    const middle = (from + to) / 2;
    const lagna = lagnaAt(middle);
    const planets = planetsAt(middle);
    const { nakshatra, pada, padaDosha, balarishta } = evaluateBirthRules(planets, lagna);
    if ((!conditions.nakshatraPadaDosha || padaDosha === "None")
      && (!conditions.balarishta || !balarishta.length) && checks.matches(planets, lagna, middle)) {
      matches.push({ date, start: from, end: to, lagna, nakshatra, pada });
    }
  }
  return matches;
}

interface BirthTimeRequest {
  from: string;
  to: string;
  city: City;
  earliest?: string;
  latest?: string;
  conditions?: BirthConditionOverrides;
}

export async function searchBirthTimes(
  { from, to, city, earliest, latest, conditions: overrides }: BirthTimeRequest,
  onProgress?: (completed: number, total: number) => void,
) {
  const first = Date.parse(`${from}T00:00:00Z`);
  const last = Date.parse(`${to}T00:00:00Z`);
  const days = (last - first) / DAY_MS + 1;
  if (!(days >= 1 && days <= MAX_BIRTH_SEARCH_DAYS) || shiftIsoDate(from, 0) !== from || shiftIsoDate(to, 0) !== to) {
    throw new Error(`Choose a date range of 1 to ${MAX_BIRTH_SEARCH_DAYS} days.`);
  }
  if (earliest && latest && earliest >= latest) throw new Error("The end time must follow the start time.");

  const conditions = resolveBirthConditions(overrides, BIRTH_CONDITIONS_EVENT);
  const conflict = bhavaRuleConflict(conditions.bhavaRules);
  if (conflict) throw new Error(conflict);
  const checksForDate = prepareBirthChecks(conditions, BIRTH_CONDITIONS_EVENT);
  const eclipses = conditions.grahanam || conditions.grahanaUtpataDosha
    ? readEclipseEvents().filter((event) => event.enabled && event.visibleCityKeys.includes(city.key)) : [];
  const eclipseChanges = conditions.grahanaUtpataDosha ? eclipses : [];
  const matches: BirthTimeWindow[] = [];
  for (let i = 0; i < days; i++) {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const date = shiftIsoDate(from, i);
    const start = earliest ? birthLocalTime(date, earliest, city) : localMidnight(date, city);
    const end = latest ? birthLocalTime(date, latest, city) : localMidnight(shiftIsoDate(date, 1), city);
    const checks = checksForDate(date, city, eclipses);
    if (end > start && checks.passesDate) {
      matches.push(...scanDay(date, start, end, city, checks, conditions, eclipseChanges));
    }
    onProgress?.(i + 1, days);
  }
  return matches;
}

/** The lunar mansion index is one-based, as returned by the Panchanga engine. */
export function isDhanishtaPanchaka(nakshatraIndex: number, pada: number) {
  return Number.isInteger(pada) && pada >= 1 && pada <= 4
    && ((nakshatraIndex === 23 && pada >= 3)
      || (Number.isInteger(nakshatraIndex) && nakshatraIndex >= 24 && nakshatraIndex <= 27));
}

/** Tripada Nakshatras: 3 quarters in one rasi, 1 quarter in adjacent rasi */
export const TRIPADA_NAKSHATRAS = [3, 7, 12, 16, 21, 25]; // Krittika, Punarvasu, U.Phalguni, Vishakha, U.Ashadha, P.Bhadrapada
export function isTripadaNakshatra(nakshatraIndex: number) {
  return TRIPADA_NAKSHATRAS.includes(nakshatraIndex);
}

/** Dwipada Nakshatras: 2 quarters in one rasi, 2 quarters in adjacent rasi */
export const DWIPADA_NAKSHATRAS = [5, 14, 23]; // Mrigashira, Chitra, Dhanishta
export function isDwipadaNakshatra(nakshatraIndex: number) {
  return DWIPADA_NAKSHATRAS.includes(nakshatraIndex);
}

/** Chatushpada Nakshatras: all 4 quarters wholly within a single rasi */
export function isChatushpadaNakshatra(nakshatraIndex: number) {
  return !isTripadaNakshatra(nakshatraIndex) && !isDwipadaNakshatra(nakshatraIndex);
}

/** Tithi Dosha: Rikta Tithis (4, 9, 14 in both pakshas), Ashtami (8, 23), and Amavasya (30) */
export function isTithiDosha(tithiIndex: number) {
  const mod = ((tithiIndex - 1) % 15) + 1;
  return [4, 8, 9, 14].includes(mod) || tithiIndex === 30;
}

/** Vara Dosha: Sunday (Ravivara), Tuesday (Mangalavara), Saturday (Shanivara) */
export function isVaraDosha(vara: string | null) {
  return vara !== null && ["Sunday", "Tuesday", "Saturday"].includes(vara);
}

/** Krura / Inauspicious Death Nakshatras: Bharani, Krittika, Ardra, Ashlesha, Magha, Pubba, Vishakha, Jyeshtha, Mula, Purvashadha, Shatabhisha, Purvabhadra */
export const KRURA_DEATH_NAKSHATRAS = [2, 3, 6, 9, 10, 11, 16, 18, 19, 20, 24, 25];
export function isNakshatraDosha(nakshatraIndex: number) {
  return KRURA_DEATH_NAKSHATRAS.includes(nakshatraIndex);
}

/** Bhadra Tithis: Dwitiya (2, 17), Saptami (7, 22), Dwadashi (12, 27) */
export function isBhadraTithi(tithiIndex: number) {
  const mod = ((tithiIndex - 1) % 15) + 1;
  return [2, 7, 12].includes(mod);
}

/** Dwi Pushkara Yoga: Sunday/Tuesday/Saturday + Bhadra Tithi (2, 7, 12) + Dwipada Nakshatra (Mrigashira, Chitra, Dhanishta) */
export function isDwiPushkaraYoga(vara: string | null, tithiIndex: number, nakshatraIndex: number) {
  return isVaraDosha(vara) && isBhadraTithi(tithiIndex) && isDwipadaNakshatra(nakshatraIndex);
}

/** Tri Pushkara Yoga: Sunday/Tuesday/Saturday + Bhadra Tithi (2, 7, 12) + Tripada Nakshatra (Krittika, Punarvasu, U.Phalguni, Vishakha, U.Ashadha, P.Bhadrapada) */
export function isTriPushkaraYoga(vara: string | null, tithiIndex: number, nakshatraIndex: number) {
  return isVaraDosha(vara) && isBhadraTithi(tithiIndex) && isTripadaNakshatra(nakshatraIndex);
}

const weekday = new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" });

function sunriseWeekday(date: string, instant: number, city: City) {
  let sunrise: number;
  try {
    sunrise = calculateGhatiSunrise(date, city);
  } catch {
    return null;
  }
  const varaDate = instant < sunrise ? shiftIsoDate(date, -1) : date;
  return weekday.format(Date.parse(`${varaDate}T00:00:00Z`));
}

export function checkDeathTime(date: string, time: string, city: City, overrides?: BirthConditionOverrides) {
  const instant = birthLocalTime(date, time, city);
  const conditions = resolveBirthConditions(overrides, DEATH_CONDITIONS_EVENT);
  const conflict = bhavaRuleConflict(conditions.bhavaRules);
  if (conflict) throw new Error(conflict);
  const jd = toJulianDay(instant);
  const { ascendant } = computeHouses(jd, city.latitude, city.longitude, "W", AYANAMSHA_MODE);
  if (!Number.isFinite(ascendant)) throw new Error("Lagna is unavailable for this place and time.");
  const lagna = rashiIndex(ascendant);
  const planets = computePlanets(jd, AYANAMSHA_MODE);
  const panchanga = computeBirthPanchanga(jd, AYANAMSHA_MODE);
  const { name: nakshatra, index, pada } = panchanga.nakshatra;
  const tithiIndex = panchanga.tithi.index;
  const vara = sunriseWeekday(date, instant, city);

  const dhanishtaPanchaka = isDhanishtaPanchaka(index, pada);
  const tripadaNakshatra = isTripadaNakshatra(index);
  const dwipadaNakshatra = isDwipadaNakshatra(index);
  const chatushpadaNakshatra = isChatushpadaNakshatra(index);
  const tithiDosha = isTithiDosha(tithiIndex);
  const varaDosha = isVaraDosha(vara);
  const nakshatraDosha = isNakshatraDosha(index);
  const dwiPushkara = isDwiPushkaraYoga(vara, tithiIndex, index);
  const triPushkara = isTriPushkaraYoga(vara, tithiIndex, index);

  let panchakaDuration = "";
  if (dhanishtaPanchaka) {
    if (index === 23) panchakaDuration = "6 Months (Dhanishta 3, 4 padas)";
    else if (index === 24) panchakaDuration = "6 Months (Shatabhisha)";
    else if (index === 25) panchakaDuration = "6 Months (Purva Bhadrapada)";
    else if (index === 26) panchakaDuration = "3 to 6 Months (Uttara Bhadrapada)";
    else if (index === 27) panchakaDuration = "3 to 6 Months (Revati)";
  }

  const activeDoshas: string[] = [];
  if (triPushkara) activeDoshas.push("Tri Pushkara Yoga");
  else if (dwiPushkara) activeDoshas.push("Dwi Pushkara Yoga");
  if (dhanishtaPanchaka) activeDoshas.push("Dhanishta Panchaka");
  if (tripadaNakshatra) activeDoshas.push("Tripada Nakshatra");
  if (dwipadaNakshatra) activeDoshas.push("Dwipada Nakshatra");
  if (tithiDosha) activeDoshas.push("Tithi Dosha");
  if (varaDosha) activeDoshas.push("Vara Dosha");
  if (nakshatraDosha) activeDoshas.push("Krura Nakshatra");

  const combinedDosha = {
    totalCount: activeDoshas.length,
    activeDoshas,
    severity: activeDoshas.length >= 3 ? ("High" as const) : activeDoshas.length >= 1 ? ("Moderate" as const) : ("None" as const),
  };

  const result = {
    instant, lagna, nakshatra, pada,
    tithi: panchanga.tithi,
    vara,
    yoga: panchanga.yoga.name,
    karana: panchanga.karana.name,
    dhanishtaPanchaka,
    panchakaDuration,
    tripadaNakshatra,
    dwipadaNakshatra,
    chatushpadaNakshatra,
    tithiDosha,
    varaDosha,
    nakshatraDosha,
    dwiPushkara,
    triPushkara,
    combinedDosha,
  };
  const hasConditions = conditions.balarishta || conditions.nakshatraPadaDosha
    || BIRTH_CONDITION_GROUPS.some(({ conditions: group }) => group.some(({ key }) => conditions[key]))
    || bhavaRuleLabels(conditions.bhavaRules).length > 0
    || conditions.customRules?.some((rule) => rule.events.includes(DEATH_CONDITIONS_EVENT) && supportsBirthRule(rule));
  if (!hasConditions) return { ...result, passed: null };
  const { padaDosha, balarishta } = evaluateBirthRules(planets, lagna);
  const eclipses = conditions.grahanam || conditions.grahanaUtpataDosha ? readEclipseEvents() : [];
  const checks = prepareBirthChecks(conditions, DEATH_CONDITIONS_EVENT)(date, city, eclipses);
  const passed = (!conditions.nakshatraPadaDosha || padaDosha === "None")
    && (!conditions.balarishta || !balarishta.length) && checks.passesDate && checks.matches(planets, lagna, instant);
  return { ...result, passed };
}
