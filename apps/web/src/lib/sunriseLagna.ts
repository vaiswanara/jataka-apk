import type { City } from "../engine/cities";
import { computeHouses, computePlanets, type PanchangSnapshot } from "../engine/panchangam";
import {
  AYANAMSHA_MODE, beneficCombustionDetail, calculateMuhurthaDoshas, calculatePanchaka,
} from "./doshas";
import type { EclipseEvent } from "./eclipseCatalog";
import { formatClock, rashiIndex } from "./format";
import { formatRashiName } from "./settings";
import { CANDIDATE_STEP_MINUTES } from "./sunriseEventRules";
import { ADDITIONAL_DOSHAS, COMMON_TIME_CONDITIONS, isCommonTimeCondition, type FinderConditions } from "./sunriseFinderConditions";
import { getDaytimeExclusions } from "./sunriseTimeExclusions";
import { bhavaRuleLabels, compileBhavaRules, createBhavaEvaluator } from "./sunriseBhavaRules";
import { evaluateCustomRule, type CustomSunriseValues, type FinderCustomRule } from "./sunriseCustomRules";

export interface LagnaCandidate {
  time: number;
  lagna: string;
  issues: string[];
}

export function getTimeConditions(preferences: FinderConditions, timeRules: FinderCustomRule[] = []) {
  const houseRules = [...bhavaRuleLabels(preferences.bhavaRules), ...timeRules.map(({ name }) => `Custom · ${name}`)];
  const doshaChecks: string[] = [...COMMON_TIME_CONDITIONS, ...ADDITIONAL_DOSHAS]
    .filter(({ key }) => preferences[key]).map(({ label }) => label);
  return { houseRules, doshaChecks };
}

export function scanDaytimeLagnas(
  place: City, date: string, panchanga: PanchangSnapshot,
  preferences: FinderConditions, eclipses: EclipseEvent[],
  exclusions = getDaytimeExclusions(date, panchanga, preferences),
  timeRules: FinderCustomRule[] = [], sunriseValues: CustomSunriseValues = {},
): LagnaCandidate[] {
  const { sunrise, sunset } = panchanga;
  if (!(sunset > sunrise)) throw new Error(`Sunset is unavailable for ${date} at the selected location.`);

  const checkBhavas = compileBhavaRules(preferences.bhavaRules);
  const scanDoshas = ADDITIONAL_DOSHAS.some(({ key }) => key !== "dagdhaTithi" && key !== "badPanchakam" && preferences[key]);
  const asJulianDay = (time: number) => time / 86_400_000 + 2440587.5;
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const vara = ["Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"][weekday];
  const eclipseCatalog = preferences.grahanam || preferences.grahanaUtpataDosha ? eclipses : [];
  const sunriseDagdha = preferences.dagdhaTithi
    ? calculateMuhurthaDoshas(
      panchanga.planets, panchanga.ascendant, date, sunrise, sunrise, sunset,
      [], [], null, null, place.timeZone, place.key, [],
    ).find(({ key }) => key === "dagdhaTithi")
    : undefined;

  const step = CANDIDATE_STEP_MINUTES * 60_000;
  const candidates: LagnaCandidate[] = [];
  for (let time = Math.ceil(sunrise / step) * step; time < sunset; time += step) {
    const jd = asJulianDay(time);
    const planets = computePlanets(jd, AYANAMSHA_MODE);
    const { ascendant } = computeHouses(jd, place.latitude, place.longitude, "P", AYANAMSHA_MODE);
    const lagna = rashiIndex(ascendant);
    const issues = checkBhavas(planets, lagna);
    if (timeRules.length) {
      const evaluateBhava = createBhavaEvaluator(planets, lagna);
      for (const rule of timeRules) {
        const { status } = evaluateCustomRule(rule, sunriseValues, evaluateBhava);
        if (status !== true) issues.push(`Custom · ${rule.name}: ${status === null ? "Birth details unavailable" : "Rule did not match"}`);
      }
    }
    if (preferences.asthangatha) {
      const combustion = beneficCombustionDetail(planets);
      if (combustion) issues.push(`Guru / Shukra Asta: ${combustion}`);
    }
    for (const { name, start, end } of exclusions) {
      if (time >= start && time < end) {
        issues.push(`${name}: ${formatClock(start, place.timeZone)} to ${formatClock(end, place.timeZone)}`);
      }
    }
    if (scanDoshas) {
      const defects = calculateMuhurthaDoshas(
        planets, ascendant, date, time, sunrise, sunset, [], [], null, null,
        place.timeZone, place.key, eclipseCatalog,
      );
      for (const { key, name, detail } of defects) {
        if (key !== "saptamasthaGraha" && key !== "dagdhaTithi" && key !== "badPanchakam"
          && !isCommonTimeCondition(key) && preferences[key]) {
          issues.push(`${name}: ${detail}`);
        }
      }
    }
    if (sunriseDagdha) issues.push(`${sunriseDagdha.name} at sunrise: ${sunriseDagdha.detail}`);
    const panchaka = preferences.badPanchakam && calculatePanchaka(panchanga.planets, ascendant, vara);
    if (panchaka && !panchaka.isRahita) issues.push(`Panchakam: ${panchaka.name}`);
    candidates.push({ time, lagna: formatRashiName(lagna, "sanskrit"), issues });
  }
  return candidates;
}
