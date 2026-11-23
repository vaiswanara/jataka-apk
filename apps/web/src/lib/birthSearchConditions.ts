import type { City } from "../engine/cities";
import { computeHouses, computePlanets, type PlanetRow } from "../engine/panchangam";
import { emptyBalaPerson } from "./bala";
import { toJulianDay } from "./calendarToolMath";
import { AYANAMSHA_MODE, calculateMuhurthaDoshas, calculatePanchaka } from "./doshas";
import type { EclipseEvent } from "./eclipseCatalog";
import { birthUtcOffsetHours, rashiIndex } from "./format";
import { DEFAULT_SETTINGS, type MuhurthaConditionKey } from "./settings";
import { compileBhavaRules, createBhavaEvaluator } from "./sunriseBhavaRules";
import { CUSTOM_FIELD_GROUPS, customRuleNeedsTime, evaluateCustomRule, type FinderCustomRule } from "./sunriseCustomRules";
import { ADDITIONAL_DOSHAS, getFinderConditionGroups, resolveFinderConditions,
  type FinderConditionOverrides, type FinderConditions } from "./sunriseFinderConditions";
import { evaluateSunriseDate } from "./sunriseMuhurtha";
import { getDaytimeExclusions } from "./sunriseTimeExclusions";

export const BIRTH_CONDITIONS_EVENT = "custom-birth-death";
export const DEATH_CONDITIONS_EVENT = "custom-death-time-check";
export type BirthDeathEvent = typeof BIRTH_CONDITIONS_EVENT | typeof DEATH_CONDITIONS_EVENT;
export const BIRTH_DOSHA_FILTERS = [
  { key: "balarishta", label: "Balarishta" },
  { key: "nakshatraPadaDosha", label: "Nakshatra Pada Dosha" },
] as const;
export type BirthDoshaChecks = Record<typeof BIRTH_DOSHA_FILTERS[number]["key"], boolean>;
export type BirthConditionOverrides = FinderConditionOverrides & Partial<BirthDoshaChecks>;
const DOSHA_STORAGE_KEY = "ejataka-birth-death-dosha-checks";

function doshaStorageKey(event: BirthDeathEvent) {
  // Keep the original key for existing Birth settings.
  return event === BIRTH_CONDITIONS_EVENT ? DOSHA_STORAGE_KEY : `${DOSHA_STORAGE_KEY}:${event}`;
}

export function readBirthDoshaChecks(event: BirthDeathEvent, storage?: Pick<Storage, "getItem">): BirthDoshaChecks {
  const enabledByDefault = event === BIRTH_CONDITIONS_EVENT;
  try {
    const saved = JSON.parse((storage ?? localStorage).getItem(doshaStorageKey(event)) ?? "null");
    return {
      balarishta: typeof saved?.balarishta === "boolean" ? saved.balarishta : enabledByDefault,
      nakshatraPadaDosha: typeof saved?.nakshatraPadaDosha === "boolean" ? saved.nakshatraPadaDosha : enabledByDefault,
    };
  } catch {
    return { balarishta: enabledByDefault, nakshatraPadaDosha: enabledByDefault };
  }
}

export function saveBirthDoshaChecks(event: BirthDeathEvent, checks: BirthDoshaChecks, storage?: Pick<Storage, "setItem">) {
  try {
    (storage ?? localStorage).setItem(doshaStorageKey(event), JSON.stringify(checks));
    return true;
  } catch {
    return false;
  }
}

const [panchangaGroup, , timeGroup, lagnaGroup] = getFinderConditionGroups();
export const BIRTH_CONDITION_GROUPS = [panchangaGroup, timeGroup, lagnaGroup];
export const BIRTH_CUSTOM_FIELD_GROUPS = CUSTOM_FIELD_GROUPS
  .filter(({ fields }) => !fields.some(({ key }) => key.includes("Bala:")))
  .map((group) => group.fields[0].bhava ? { ...group, title: group.title.replace("Muhurtha time", "event time") } : group);
const birthFields = new Set(BIRTH_CUSTOM_FIELD_GROUPS.flatMap(({ fields }) => fields.map(({ key }) => key)));

export function supportsBirthRule(rule: FinderCustomRule) {
  return rule.groups.every(({ clauses }) => clauses.every(({ field }) => birthFields.has(field)));
}

function usesSunrise(rule: FinderCustomRule) {
  return rule.groups.some(({ clauses }) => clauses.some(({ field }) => !field.startsWith("bhava:")));
}

export function resolveBirthConditions(overrides?: BirthConditionOverrides, event: BirthDeathEvent = BIRTH_CONDITIONS_EVENT) {
  const disabled = Object.fromEntries(BIRTH_CONDITION_GROUPS.flatMap(({ conditions }) =>
    conditions.map(({ key }) => [key, false])));
  const conditions = resolveFinderConditions(DEFAULT_SETTINGS.muhurtha, {
    ...disabled, ...overrides, taraBala: false, chandraBala: false, guruBala: false,
  }, undefined, event);
  const enabledByDefault = event === BIRTH_CONDITIONS_EVENT;
  return { ...conditions, balarishta: overrides?.balarishta ?? enabledByDefault,
    nakshatraPadaDosha: overrides?.nakshatraPadaDosha ?? enabledByDefault };
}

export function birthLocalTime(date: string, time: string, city: City) {
  const offset = birthUtcOffsetHours(date, time, city.timeZone);
  const clock = time.length === 5 ? `${time}:00` : time;
  return Date.parse(`${date}T${clock}Z`) - offset * 3_600_000;
}

export function previewBirthRule(rule: FinderCustomRule, date: string, time: string, city: City) {
  const civilDate = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(civilDate.valueOf()) || civilDate.toISOString().slice(0, 10) !== date) throw new Error("Enter a valid date.");
  const values = usesSunrise(rule)
    ? evaluateSunriseDate(civilDate, city, emptyBalaPerson(), resolveBirthConditions(), false).values : {};
  if (!customRuleNeedsTime(rule)) return evaluateCustomRule(rule, values);
  const jd = toJulianDay(birthLocalTime(date, time, city));
  const { ascendant } = computeHouses(jd, city.latitude, city.longitude, "W", AYANAMSHA_MODE);
  return evaluateCustomRule(rule, values, createBhavaEvaluator(computePlanets(jd, AYANAMSHA_MODE), rashiIndex(ascendant)));
}

export function prepareBirthChecks(conditions: FinderConditions, event: BirthDeathEvent) {
  const rules = (conditions.customRules ?? []).filter((rule) => rule.events.includes(event) && supportsBirthRule(rule));
  const sunriseRules = rules.filter((rule) => !customRuleNeedsTime(rule));
  const timeRules = rules.filter(customRuleNeedsTime);
  const bhavaPasses = compileBhavaRules(conditions.bhavaRules);
  const needsDaytime = timeGroup.conditions.some(({ key }) => key !== "asthangatha" && conditions[key]);
  const needsSunrise = rules.some(usesSunrise)
    || panchangaGroup.conditions.some(({ key }) => conditions[key])
    || needsDaytime || conditions.dagdhaTithi || conditions.badPanchakam;
  const lagnaDoshas = new Set<MuhurthaConditionKey>(ADDITIONAL_DOSHAS.map(({ key }) => key)
    .filter((key) => key !== "dagdhaTithi" && key !== "badPanchakam" && conditions[key]));

  return (date: string, city: City, eclipses: EclipseEvent[]) => {
    const civilDate = new Date(`${date}T00:00:00Z`);
    const sunrise = needsSunrise
      ? evaluateSunriseDate(civilDate, city, emptyBalaPerson(), conditions, false)
      : undefined;
    const { panchanga, values = {} } = sunrise ?? {};
    if (needsDaytime && panchanga && !(panchanga.sunset > panchanga.sunrise)) {
      throw new Error(`Sunset is unavailable for ${date} at the selected location.`);
    }
    const excluded = needsDaytime && panchanga ? getDaytimeExclusions(date, panchanga, conditions) : [];
    const vara = ["Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"][civilDate.getUTCDay()];
    const hasDagdhaTithi = conditions.dagdhaTithi && panchanga && calculateMuhurthaDoshas(
      panchanga.planets, panchanga.ascendant, date, panchanga.sunrise, panchanga.sunrise, panchanga.sunset,
      [], [], null, null, city.timeZone, city.key, [],
    ).some(({ key }) => key === "dagdhaTithi");

    const passesDate = !hasDagdhaTithi && (!sunrise || sunrise.checks.every(({ enabled, passed }) => !enabled || passed))
      && sunriseRules.every((rule) => evaluateCustomRule(rule, values).status === true);
    return {
      passesDate,
      excluded,
      matches(planets: PlanetRow[], lagna: number, ms: number) {
        if (excluded.some(({ start, end }) => ms >= start && ms < end)) return false;
        if (bhavaPasses(planets, lagna).length) return false;
        if (conditions.asthangatha && planets.some(({ name, isCombust }) => isCombust && (name === "Venus" || name === "Jupiter"))) return false;
        if (conditions.badPanchakam && panchanga && !calculatePanchaka(panchanga.planets, lagna * 30, vara)?.isRahita) return false;
        if (lagnaDoshas.size && calculateMuhurthaDoshas(planets, lagna * 30, date, ms, 0, 0,
          [], [], null, null, city.timeZone, city.key, eclipses).some(({ key }) =>
          lagnaDoshas.has(key))) return false;
        if (!timeRules.length) return true;
        const evaluateBhava = createBhavaEvaluator(planets, lagna);
        return timeRules.every((rule) => evaluateCustomRule(rule, values, evaluateBhava).status === true);
      },
    };
  };
}
