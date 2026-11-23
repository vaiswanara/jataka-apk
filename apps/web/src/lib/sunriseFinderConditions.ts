import { FAVORABLE_CHANDRA_POSITIONS, FAVORABLE_TARAS, NAIDHANA_TARA, TARA_NAMES } from "./bala";
import { DEFAULT_SETTINGS, MUHURTHA_CONDITIONS, PANCHANGA_OPTIONS, type MuhurthaConditionKey, type MuhurthaPreferences } from "./settings";
import { getSunriseEventPreset, type SunriseEvent } from "./sunriseEventRules";
import { KENDRAS, MALEFIC_PLACEMENT_EXCLUSION, normalizeBhavaSelections, type BhavaSelections } from "./sunriseBhavaRules";
import { isCustomRuleList, type FinderCustomRule } from "./sunriseCustomRules";

export const FINDER_MASA_LABEL = "Lunar Month (Masa)";

const PANCHANGA_CHECKS = [
  { key: "tithi", label: "Lunar Day (Tithi)" },
  { key: "vara", label: "Weekday" },
  { key: "nakshatra", label: "Nakshatra" },
  { key: "yoga", label: "Yoga" },
  { key: "karana", label: "Karana" },
  { key: "masa", label: FINDER_MASA_LABEL },
] as const;
const BIRTH_CHECKS = [
  { key: "taraBala", label: "Tara Bala" },
  { key: "chandraBala", label: "Chandra Bala" },
  { key: "guruBala", label: "Guru Bala (2, 5, 7, 9, 11 from Janma Rashi)" },
] as const;

type DoshaKey = Exclude<MuhurthaConditionKey, "saptamasthaGraha">;
export const COMMON_TIME_CONDITIONS = [
  { key: "rahuKalam", label: "Rahu Kalam" },
  { key: "yamagandam", label: "Yamagandam" },
  { key: "durmuhurtham", label: "Durmuhurtham" },
  { key: "gulikaKalam", label: "Gulika Kalam" },
  { key: "varjyam", label: "Varjyam" },
  { key: "sankrantiDosha", label: "Sankranti Dosha" },
  { key: "kruraMuhurtha", label: "Krura Muhurtha" },
  { key: "asthangatha", label: "Guru / Shukra Asta (Combustion)" },
] as const;
type CommonTimeKey = typeof COMMON_TIME_CONDITIONS[number]["key"];
export function isCommonTimeCondition(key: string): key is CommonTimeKey {
  return COMMON_TIME_CONDITIONS.some((condition) => condition.key === key);
}
export const ADDITIONAL_DOSHAS = MUHURTHA_CONDITIONS.filter(
  (condition): condition is Extract<typeof condition, { key: Exclude<DoshaKey, CommonTimeKey> }> =>
    condition.key !== "saptamasthaGraha" && !isCommonTimeCondition(condition.key),
);
export type FinderConditionKey = typeof PANCHANGA_CHECKS[number]["key"] | typeof BIRTH_CHECKS[number]["key"]
  | DoshaKey | CommonTimeKey;

const { tithi, vara, nakshatra, yoga, karana, masa } = PANCHANGA_OPTIONS;
export const FINDER_OPTIONS = {
  tithi, vara, nakshatra, yoga, karana, masa,
  taraBala: TARA_NAMES.map((label, index) => ({ key: index + 1, label })),
  chandraBala: Array.from({ length: 12 }, (_, index) => ({ key: index + 1, label: `Position ${index + 1} from birth Chandra` })),
} as const;

export type FinderOptionKey = keyof typeof FINDER_OPTIONS;
type OptionValue = string | number;
type FinderOptions = Record<FinderOptionKey, readonly OptionValue[]>;
export type FinderConditionOverrides = Partial<Record<FinderConditionKey, boolean>> & {
  options?: Partial<FinderOptions>;
  bhavaRules?: BhavaSelections;
  customRules?: FinderCustomRule[];
};
export type FinderConditions = Record<FinderConditionKey, boolean> & {
  options: FinderOptions;
  bhavaRules: BhavaSelections;
  customRules?: FinderCustomRule[];
};
type ConditionGroup = { title: string; conditions: readonly { key: FinderConditionKey; label: string }[] };

export function hasFinderOptions(key: FinderConditionKey): key is FinderOptionKey {
  return Object.hasOwn(FINDER_OPTIONS, key);
}

export function getFinderConditionGroups(): ConditionGroup[] {
  return [
    { title: "Sunrise Panchanga", conditions: PANCHANGA_CHECKS },
    { title: "Birth Bala", conditions: BIRTH_CHECKS },
    { title: "Common Time Exclusions", conditions: COMMON_TIME_CONDITIONS },
    { title: "Lagna Doshas", conditions: ADDITIONAL_DOSHAS.map((condition) =>
      condition.key === "gandantaMoon" ? { ...condition, label: "Gandanta (Chandra)" } : condition) },
  ];
}

export function resolveFinderConditions(
  muhurtha: MuhurthaPreferences, overrides?: FinderConditionOverrides, masa = DEFAULT_SETTINGS.panchanga.masa,
  event: SunriseEvent = "general",
): FinderConditions {
  const { emptyHouses, kendraShuddhi, useSettingsDoshas } = getSunriseEventPreset(event);
  const additionalDoshas = Object.fromEntries(ADDITIONAL_DOSHAS.map(({ key }) => [key, useSettingsDoshas && muhurtha[key]]));
  return {
    tithi: true, vara: true, nakshatra: true, yoga: true, karana: true, masa: true,
    taraBala: true, chandraBala: true, guruBala: event === "upanayana",
    ...muhurtha, ...additionalDoshas, gulikaKalam: true, ...overrides,
    bhavaRules: {
      ...(emptyHouses.length ? { empty: { enabled: true, houses: [...emptyHouses] } } : {}),
      ...(kendraShuddhi ? { [MALEFIC_PLACEMENT_EXCLUSION]: { enabled: true, houses: [...KENDRAS] } } : {}),
      ...overrides?.bhavaRules,
    },
    options: {
      ...DEFAULT_SETTINGS.panchanga, masa,
      taraBala: FAVORABLE_TARAS, chandraBala: FAVORABLE_CHANDRA_POSITIONS,
      ...overrides?.options,
    },
  };
}

function eventStorageKey(event: SunriseEvent) {
  return `ejataka-muhurtha-finder-conditions:${event}`;
}

export function normalizeFinderOverrides(event: SunriseEvent, saved: unknown, bhavaRuleVersion?: unknown): FinderConditionOverrides {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
  const source = saved as Record<string, unknown> & { options?: Partial<FinderOptions> };
  const overrides: FinderConditionOverrides = {};
  if (isCustomRuleList(source.customRules)) overrides.customRules = source.customRules;
  const legacy = !Object.hasOwn(source, "bhavaRules");
  const additionalKeys = new Set<FinderConditionKey>(ADDITIONAL_DOSHAS.map(({ key }) => key));
  const keys = getFinderConditionGroups().flatMap(({ conditions }) => conditions.map(({ key }) => key));
  for (const key of keys) {
    const enabled = source[key];
    if (typeof enabled === "boolean" && !(legacy && event !== "marriage" && additionalKeys.has(key))) overrides[key] = enabled;
    if (!hasFinderOptions(key)) continue;
    const selected = source.options?.[key];
    if (!Array.isArray(selected)) continue;
    overrides.options ??= {};
    overrides.options[key] = FINDER_OPTIONS[key].map(({ key: option }) => option).filter((option) => selected.includes(option));
  }
  if (!legacy) {
    overrides.bhavaRules = normalizeBhavaSelections(source.bhavaRules);
  } else {
    const { emptyHouses } = getSunriseEventPreset(event);
    if (emptyHouses.length && typeof source.houseShuddhi === "boolean") {
      overrides.bhavaRules = { empty: { enabled: source.houseShuddhi, houses: [...emptyHouses] } };
    }
  }
  // Before the placement rule replaced Kendra Shuddhi, both rules could be active independently.
  if ((bhavaRuleVersion ?? source.bhavaRuleVersion) !== 2 && !Object.hasOwn(source, "guruBala")) {
    const preset = getSunriseEventPreset(event).kendraShuddhi;
    const legacyKendra = typeof source.kendraShuddhi === "boolean" && (!legacy || preset) ? source.kendraShuddhi : preset;
    const manual = overrides.bhavaRules?.[MALEFIC_PLACEMENT_EXCLUSION];
    if (legacyKendra) {
      const houses = [...new Set([...KENDRAS, ...(manual?.enabled ? manual.houses : [])])].sort((a, b) => a - b);
      overrides.bhavaRules = { ...overrides.bhavaRules, [MALEFIC_PLACEMENT_EXCLUSION]: { enabled: true, houses } };
    } else if (preset && !manual) {
      overrides.bhavaRules = { ...overrides.bhavaRules, [MALEFIC_PLACEMENT_EXCLUSION]: { enabled: false, houses: [...KENDRAS] } };
    }
  }
  if (typeof source.naidhanaTara === "boolean") {
    const taras = (overrides.options?.taraBala ?? FAVORABLE_TARAS).filter((tara) => tara !== NAIDHANA_TARA);
    overrides.options = { ...overrides.options, taraBala: source.naidhanaTara ? taras : [...taras, NAIDHANA_TARA] };
  }
  return overrides;
}

export function readFinderOverrides(event: SunriseEvent, storage?: Pick<Storage, "getItem">): FinderConditionOverrides {
  try {
    return normalizeFinderOverrides(event, JSON.parse((storage ?? localStorage).getItem(eventStorageKey(event)) ?? "null"));
  } catch {
    return {};
  }
}

export function saveFinderOverrides(event: SunriseEvent, overrides: FinderConditionOverrides, storage?: Pick<Storage, "setItem">) {
  try {
    (storage ?? localStorage).setItem(eventStorageKey(event), JSON.stringify({
      bhavaRules: {}, ...normalizeFinderOverrides(event, { bhavaRules: {}, ...overrides }, 2),
      bhavaRuleVersion: 2,
    }));
    return true;
  } catch {
    return false;
  }
}

export function removeFinderOverrides(event: SunriseEvent) {
  localStorage.removeItem(eventStorageKey(event));
}

