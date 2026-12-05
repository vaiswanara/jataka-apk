import type { City } from "../engine/cities";
import { computeHouses, computePanchang, computePlanets } from "../engine/panchangam";
import { calculatePersonBala, FAVORABLE_GURU_POSITIONS, NAKSHATRAS, PADAS, positionFromBirthRashi, TARA_NAMES,
  type BalaPerson } from "./bala";
import { readEclipseEvents } from "./eclipseCatalog";
import { birthUtcOffsetHours, rashiIndex } from "./format";
import { calculateLunarMasa } from "./muhurthaFinder";
import { DEFAULT_SETTINGS, formatRashiName, PANCHANGA_OPTIONS, readAppSettings } from "./settings";
import { finderEventIncludesSecondPerson, MAX_SUNRISE_SEARCH_DAYS, type SunriseEvent } from "./sunriseEventRules";
import { bhavaRuleConflict, createBhavaEvaluator } from "./sunriseBhavaRules";
import { customRuleNeedsTime, evaluateCustomRule, readCustomRules,
  type CustomSunriseValues, type FinderCustomRule } from "./sunriseCustomRules";
import { AYANAMSHA_MODE } from "./doshas";
import {
  FINDER_MASA_LABEL, resolveFinderConditions,
  type FinderConditionKey, type FinderConditionOverrides, type FinderConditions,
} from "./sunriseFinderConditions";
import {
  calculateDaytimeLagnaRanges, getTimeConditions, scanDaytimeLagnas, withMuhurthaLagnaValues, type LagnaCandidate,
} from "./sunriseLagna";
import { getDaytimeExclusions, type TimeWindow } from "./sunriseTimeExclusions";

const DAY_MS = 86_400_000;
const formatWeekday = new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" });

function parseDate(date: string) {
  const timestamp = Date.parse(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(timestamp)
    || new Date(timestamp).toISOString().slice(0, 10) !== date) {
    throw new Error("Enter valid start and end dates.");
  }
  return timestamp;
}

interface SunriseCheck { label: string; value: string; passed: boolean; enabled: boolean }

function birthChecks(
  person: BalaPerson | undefined, prefix: string, nakshatra: number, moonSign: number, guruSign: number,
  conditions: FinderConditions, values: CustomSunriseValues, personNumber: number,
): SunriseCheck[] {
  const bala = person && Number.isFinite(moonSign) && validBirthDetails(person) && calculatePersonBala(person, nakshatra, moonSign);
  if (!bala) return [];
  const tara = (bala.taraNumber - 1) % TARA_NAMES.length + 1;
  values[`taraBala:${personNumber}`] = tara;
  values[`chandraBala:${personNumber}`] = bala.chandraNumber;
  const checks = [
    { label: `${prefix}Tara Bala`, value: bala.taraName, passed: conditions.options.taraBala.includes(tara), enabled: conditions.taraBala },
    { label: `${prefix}Chandra Bala`, value: `${formatRashiName(moonSign, "sanskrit")} · Position ${bala.chandraNumber} from birth Chandra`, passed: conditions.options.chandraBala.includes(bala.chandraNumber), enabled: conditions.chandraBala },
  ];
  if (Number.isFinite(guruSign)) {
    const position = positionFromBirthRashi(guruSign, bala.birthSign);
    values[`guruBala:${personNumber}`] = position;
    checks.push({
      label: `${prefix}Guru Bala`,
      value: `${formatRashiName(guruSign, "sanskrit")} · Position ${position} from Janma Rashi`,
      enabled: conditions.guruBala,
      passed: FAVORABLE_GURU_POSITIONS.includes(position),
    });
  }
  return checks;
}

function validBirthDetails(person: BalaPerson) {
  return NAKSHATRAS.includes(person.nakshatra) && PADAS.some((pada) => pada === person.pada);
}

export function evaluateSunriseDate(
  date: Date, place: City, person: BalaPerson, conditions: FinderConditions, includeSecondPerson: boolean,
  secondPerson?: BalaPerson,
) {
  const weekday = date.getUTCDay();
  const dateKey = date.toISOString().slice(0, 10);
  const panchanga = computePanchang(
    date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(),
    place.latitude, place.longitude, place.altitude, DEFAULT_SETTINGS.ayanamsha,
  );
  if (!Number.isFinite(panchanga.sunrise) || panchanga.sunrise <= 0) {
    throw new Error(`Sunrise is unavailable for ${dateKey} at the selected location.`);
  }

  const moon = panchanga.planets.find((planet) => planet.name === "Moon");
  const moonSign = moon ? rashiIndex(moon.longitude) : NaN;
  const guru = panchanga.planets.find((planet) => planet.name === "Jupiter");
  const guruSign = guru ? rashiIndex(guru.longitude) : NaN;

  const { tithi, nakshatra, yoga, karana } = panchanga;
  const masa = calculateLunarMasa(panchanga);
  const pakshaTithi = ((tithi.index - 1) % 15) + 1;
  const dagdhaTithis: Record<number, number[]> = { 0: [12], 1: [11], 2: [5], 3: [2, 3], 4: [6], 5: [8], 6: [9] };
  const isDagdha = Boolean(dagdhaTithis[weekday]?.includes(pakshaTithi));
  const paksha = tithi.index <= 15 ? "Shukla Paksha" : "Krishna Paksha";
  const dagdhaValue = isDagdha
    ? `${paksha} ${tithi.name} on ${formatWeekday.format(date)}`
    : "None";

  const values: CustomSunriseValues = { tithi: tithi.index, vara: PANCHANGA_OPTIONS.vara[weekday].key,
    nakshatra: nakshatra.index, yoga: yoga.index, karana: karana.name, masa: masa.isAdhika ? "Adhika" : masa.month };
  const rules = conditions.options;
  const panchangaChecks: (Omit<SunriseCheck, "enabled"> & { key: FinderConditionKey })[] = [
    { key: "masa", label: FINDER_MASA_LABEL, value: masa.name, passed: rules.masa.includes(masa.isAdhika ? "Adhika" : masa.month) },
    { key: "tithi", label: "Tithi", value: `${tithi.index <= 15 ? "Shukla Paksha" : "Krishna Paksha"} · ${tithi.name}`, passed: rules.tithi.includes(tithi.index) },
    { key: "vara", label: "Weekday", value: formatWeekday.format(date), passed: rules.vara.includes(PANCHANGA_OPTIONS.vara[weekday].key) },
    { key: "nakshatra", label: "Nakshatra", value: NAKSHATRAS[nakshatra.index - 1] ?? nakshatra.name, passed: rules.nakshatra.includes(nakshatra.index) },
    { key: "yoga", label: "Yoga", value: yoga.name, passed: rules.yoga.includes(yoga.index) },
    { key: "karana", label: "Karana", value: karana.name, passed: rules.karana.includes(karana.name) },
    { key: "dagdhaTithi", label: "Dagdha Tithi", value: dagdhaValue, passed: !isDagdha },
  ];
  const checks = panchangaChecks.map(({ key, ...check }) => ({ ...check, enabled: conditions[key] }));
  checks.push(...birthChecks(person, includeSecondPerson ? "Person 1 " : "", nakshatra.index, moonSign, guruSign, conditions, values, 1));
  if (typeof person?.lagna === "number" && person.lagna >= 0 && person.lagna <= 11) {
    values["janmaLagna:1"] = person.lagna + 1;
  }
  if (includeSecondPerson) {
    checks.push(...birthChecks(secondPerson, "Person 2 ", nakshatra.index, moonSign, guruSign, conditions, values, 2));
    if (typeof secondPerson?.lagna === "number" && secondPerson.lagna >= 0 && secondPerson.lagna <= 11) {
      values["janmaLagna:2"] = secondPerson.lagna + 1;
    }
  }
  return { dateKey, panchanga, checks, values };
}

export function previewFinderCustomRule(
  rule: FinderCustomRule, date: string, time: string, place: City, person: BalaPerson, secondPerson?: BalaPerson,
) {
  const start = parseDate(date);
  const { values, panchanga } = evaluateSunriseDate(new Date(start), place, person, resolveFinderConditions(DEFAULT_SETTINGS.muhurtha),
    Boolean(secondPerson), secondPerson);
  if (!customRuleNeedsTime(rule)) return evaluateCustomRule(rule, values);
  if (!/^\d{2}:\d{2}$/.test(time)) throw new Error("Enter a valid local time.");
  const offset = birthUtcOffsetHours(date, time, place.timeZone);
  const instant = Date.parse(`${date}T${time}:00Z`) - Math.round(offset * 3_600_000);
  if (instant < panchanga.sunrise || instant >= panchanga.sunset) {
    throw new Error("Choose a time from local sunrise up to sunset.");
  }
  const jd = instant / DAY_MS + 2440587.5;
  const planets = computePlanets(jd, AYANAMSHA_MODE);
  const { ascendant } = computeHouses(jd, place.latitude, place.longitude, "P", AYANAMSHA_MODE);
  const lagna = rashiIndex(ascendant);
  return evaluateCustomRule(rule, withMuhurthaLagnaValues(values, lagna), createBhavaEvaluator(planets, lagna));
}

type SunriseChecks = ReturnType<typeof evaluateSunriseDate>["checks"];
export interface SunriseResult {
  dateKey: string;
  sunrise: number;
  checks: SunriseChecks;
  passed: boolean;
  candidates: LagnaCandidate[];
  exclusions: TimeWindow[];
  scanTimes: boolean;
  timeConditions: ReturnType<typeof getTimeConditions>;
  ranges?: { from: number; to: number; lagna: string }[];
}

export async function searchSunriseDates(
  from: string, to: string, place: City, person: BalaPerson,
  onProgress: (completed: number, total: number) => void,
  event: SunriseEvent = "general", secondPerson?: BalaPerson, overrides?: FinderConditionOverrides,
  includeSecondPerson = finderEventIncludesSecondPerson(event),
  fromTime?: string, toTime?: string,
) {
  const start = parseDate(from);
  const end = parseDate(to);
  const days = (end - start) / DAY_MS + 1;
  if (days < 1 || days > MAX_SUNRISE_SEARCH_DAYS) {
    throw new Error(`Choose a date range of 1 to ${MAX_SUNRISE_SEARCH_DAYS} days, with the end date on or after the start date.`);
  }
  if (fromTime && toTime && fromTime >= toTime) {
    throw new Error("The end time must follow the start time.");
  }
  const settings = readAppSettings();
  const conditions = resolveFinderConditions(settings.muhurtha, overrides, settings.panchanga.masa, event);
  const customRules = conditions.customRules ?? readCustomRules().filter(({ events }) => events.includes(event));
  const sunriseRules = customRules.filter((rule) => !customRuleNeedsTime(rule));
  const timeRules = customRules.filter(customRuleNeedsTime);
  const conflict = bhavaRuleConflict(conditions.bhavaRules);
  if (conflict) throw new Error(conflict);

  const isMarriage = event === "marriage";
  const timeConditions = getTimeConditions(conditions, timeRules, isMarriage);
  const scanTimes = timeConditions.houseRules.length > 0 || timeConditions.doshaChecks.length > 0;
  const eclipses = conditions.grahanam || conditions.grahanaUtpataDosha ? readEclipseEvents() : [];
  const results: SunriseResult[] = [];
  for (let offset = 0; offset < days; offset += 1) {
    if (offset % 7 === 0) {
      onProgress(offset, days);
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    const { dateKey, panchanga, checks, values } = evaluateSunriseDate(
      new Date(start + offset * DAY_MS), place, person, conditions, includeSecondPerson, secondPerson,
    );
    for (const rule of sunriseRules) {
      const { status } = evaluateCustomRule(rule, values);
      checks.push({ label: `Custom · ${rule.name}`, value: status === null ? "Birth details unavailable" : "Sunrise rule",
        passed: status === true, enabled: true });
    }
    const passed = checks.every((check) => !check.enabled || check.passed);
    const exclusions = passed && scanTimes ? getDaytimeExclusions(dateKey, panchanga, conditions) : [];
    const candidates = passed && scanTimes
      ? scanDaytimeLagnas(place, dateKey, panchanga, conditions, eclipses, exclusions, timeRules, values, fromTime, toTime, isMarriage) : [];
    const ranges = passed && scanTimes
      ? calculateDaytimeLagnaRanges(place, dateKey, panchanga, conditions, eclipses, exclusions, timeRules, values, fromTime, toTime, isMarriage) : [];
    results.push({
      dateKey, sunrise: panchanga.sunrise, checks, candidates, exclusions, scanTimes, timeConditions, ranges,
      passed: passed && (!scanTimes || ranges.length > 0),
    });
  }
  onProgress(days, days);
  return results;
}

export function applyBalaToSunriseResults(
  dates: SunriseResult[],
  place: City,
  person: BalaPerson,
  balas?: { taraBala: boolean; chandraBala: boolean; guruBala: boolean },
  secondPerson?: BalaPerson,
  includeSecondPerson = false,
  baseConditions?: FinderConditions,
): SunriseResult[] {
  const settings = readAppSettings();
  const conditions: FinderConditions = baseConditions ? {
    ...baseConditions,
    ...(balas ? {
      taraBala: balas.taraBala,
      chandraBala: balas.chandraBala,
      guruBala: balas.guruBala,
    } : {}),
    options: {
      ...baseConditions.options,
    },
  } : resolveFinderConditions(settings.muhurtha, balas ? {
    taraBala: balas.taraBala,
    chandraBala: balas.chandraBala,
    guruBala: balas.guruBala,
  } : {});

  const sunriseRules = (conditions.customRules ?? []).filter((rule) => !customRuleNeedsTime(rule));

  return dates.map((result) => {
    const date = new Date(`${result.dateKey}T00:00:00Z`);
    const { checks, values } = evaluateSunriseDate(
      date, place, person, conditions, includeSecondPerson, secondPerson,
    );
    for (const rule of sunriseRules) {
      const { status } = evaluateCustomRule(rule, values);
      checks.push({
        label: `Custom · ${rule.name}`,
        value: status === null ? "Birth details unavailable" : "Sunrise rule",
        passed: status === true,
        enabled: true,
      });
    }
    const passedSunrise = checks.every((check) => !check.enabled || check.passed);
    const passed = passedSunrise && (!result.scanTimes || (result.ranges ? result.ranges.length > 0 : result.candidates.some(({ issues }) => issues.length === 0)));
    return {
      ...result,
      checks,
      passed,
    };
  });
}

