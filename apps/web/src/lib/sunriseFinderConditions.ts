import { FAVORABLE_CHANDRA_POSITIONS, FAVORABLE_TARAS, NAIDHANA_TARA, TARA_NAMES } from "./bala";
import { DEFAULT_MUHURTHA_PREFERENCES, DEFAULT_SETTINGS, MUHURTHA_CONDITIONS, PANCHANGA_OPTIONS, type MuhurthaConditionKey, type MuhurthaPreferences } from "./settings";
import { getSunriseEventPreset, type SunriseEvent } from "./sunriseEventRules";
import { BHAVA_RULE_GROUPS, KENDRAS, MALEFIC_PLACEMENT_EXCLUSION, normalizeBhavaSelections, type BhavaSelections } from "./sunriseBhavaRules";
import { isCustomRuleList, type FinderCustomRule } from "./sunriseCustomRules";

export const FINDER_MASA_LABEL = "Maasa";

const PANCHANGA_CHECKS = [
  { key: "masa", label: FINDER_MASA_LABEL },
  { key: "tithi", label: "Tithi" },
  { key: "vara", label: "Weekday" },
  { key: "nakshatra", label: "Nakshatra" },
  { key: "yoga", label: "Yoga" },
  { key: "karana", label: "Karana" },
  { key: "dagdhaTithi", label: "Dagdha Tithi" },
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
    condition.key !== "saptamasthaGraha" && condition.key !== "dagdhaTithi" && !isCommonTimeCondition(condition.key),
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
    {
      title: "Lagna Doshas", conditions: ADDITIONAL_DOSHAS.map((condition) =>
        condition.key === "gandantaMoon" ? { ...condition, label: "Gandanta (Chandra)" } : condition)
    },
  ];
}

export function resolveFinderConditions(
  muhurtha: MuhurthaPreferences, overrides?: FinderConditionOverrides, masa = DEFAULT_SETTINGS.panchanga.masa,
  event: SunriseEvent = "general",
): FinderConditions {
  const { emptyHouses, kendraShuddhi, useSettingsDoshas } = getSunriseEventPreset(event);
  const additionalDoshas = Object.fromEntries(
    ADDITIONAL_DOSHAS.map(({ key }) => [key, useSettingsDoshas && (muhurtha[key] ?? DEFAULT_MUHURTHA_PREFERENCES[key])]),
  );
  return {
    tithi: true, vara: true, nakshatra: true, yoga: true, karana: true, masa: true,
    taraBala: true, chandraBala: true, guruBala: event === "upanayana",
    ...muhurtha, dagdhaTithi: overrides?.dagdhaTithi ?? muhurtha.dagdhaTithi ?? true,
    ...additionalDoshas, gulikaKalam: true, ...overrides,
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

export type FinderProfile = {
  id: string;
  label: string;
  subCategory?: string;
  sourceEvent?: SunriseEvent;
  isBuiltIn?: boolean;
  sourceUrl?: string;
  sourceKind?: "github" | "gdrive" | "shared";
  author?: string;
  description?: string;
  updatedAt?: string;
};

const SUBCATEGORY_EVENT_MAP: Record<string, SunriseEvent> = {
  general: "general",
  marriage: "marriage",
  upanayana: "upanayana",
  upanayanam: "upanayana",
  gruhapravesha: "grihaPravesha",
  gruhapravesham: "grihaPravesha",
  "gruha pravesha": "grihaPravesha",
  grihapravesha: "grihaPravesha",
  gruhaarambha: "grihaArambha",
  gruhaarambham: "grihaArambha",
  "gruha arambha": "grihaArambha",
  grihaarambha: "grihaArambha",
};

export function resolveProfileEvent(eventType: SunriseEvent, profile?: FinderProfile): SunriseEvent {
  if (profile?.sourceEvent) return profile.sourceEvent;
  if (eventType === "preset" && profile?.subCategory) {
    const mapped = SUBCATEGORY_EVENT_MAP[profile.subCategory.trim().toLowerCase()];
    if (mapped) return mapped;
  }
  return eventType;
}

export const DEFAULT_PROFILE: FinderProfile = {
  id: "default",
  label: "Default",
  isBuiltIn: true,
};

export const DEFAULT_FINDER_EVENT_OVERRIDES: Partial<Record<SunriseEvent, FinderConditionOverrides>> = {
  general: {
    dagdhaTithi: false,
    options: { taraBala: [1, 2, 4, 6, 8, 9] },
    chandraBala: false,
    sankrantiDosha: false,
    asthangatha: false,
    bhavaRules: {},
  },
  marriage: {
    dagdhaTithi: false,
    options: { taraBala: [1, 2, 4, 6, 8, 9] },
    chandraBala: false,
    ashtamaLagnaDoshamu: false,
    bhavaRules: {},
  },
  upanayana: {
    dagdhaTithi: false,
    chandraBala: false,
    sankrantiDosha: false,
    bhavaRules: {},
  },
  grihaPravesha: {
    dagdhaTithi: false,
    options: { taraBala: [1, 2, 4, 6, 8, 9] },
    chandraBala: false,
    sankrantiDosha: false,
    bhavaRules: {},
  },
  grihaArambha: {
    dagdhaTithi: false,
    chandraBala: false,
    sankrantiDosha: false,
    bhavaRules: {},
  },
};

export function readDefaultFinderOverrides(event: SunriseEvent, profileId = "default"): FinderConditionOverrides {
  const saved = readFinderOverrides(event, profileId);
  if (Object.keys(saved).length > 0 || profileId !== "default") return saved;
  return DEFAULT_FINDER_EVENT_OVERRIDES[event] ?? {};
}

export const CLASSICAL_SUGGESTED_PROFILES = [
  "Muhurtha Chintamani",
  "BPHS (Parashara)",
  "Brihad Jataka (Varahamihira)",
  "Kalamrita",
] as const;

export interface ClassicalShlokaPreset {
  id: string;
  label: string;
  source: string;
  englishSummary: string;
  defaultConditions: Partial<MuhurthaPreferences>;
  bhavaRules?: BhavaSelections;
}

export const CLASSICAL_SHLOKA_PRESETS: readonly ClassicalShlokaPreset[] = [
  {
    id: "muhurtha-chintamani-vivaha",
    label: "Muhurtha Chintamani: Vivaha Shuddhi",
    source: "Muhurtha Chintamani (Vivaha Prakarana)",
    englishSummary: "Benefics in Kendras & Trikonas, Malefics in 3, 6, 11 (Upachaya), 7th & 8th houses clean, no Papa Kartari of Lagna or Moon.",
    defaultConditions: {
      saptamasthaGraha: true,
      lagnaPapaKartari: true,
      chandraPapaKartari: true,
      ashtamasthaKuja: true,
      chandraIn6812: true,
      ashtamaLagnaDoshamu: true,
    },
    bhavaRules: {
      empty: { enabled: true, houses: [7, 8] },
      "placement:Benefics:require": { enabled: true, houses: [1, 4, 5, 7, 9, 10] },
      "placement:Malefics:require": { enabled: true, houses: [3, 6, 11] },
      "lord_aspect:Functional Malefics:exclude": { enabled: true, houses: [1, 7] },
    },
  },
  {
    id: "kalaprakasika-griharambha",
    label: "Kalaprakasika: Griharambha Chakra",
    source: "Kalaprakasika (Vastu / Griharambha Adhyaya)",
    englishSummary: "Fixed or Dual Lagna, Jupiter/Venus in Kendras, 8th house completely empty, strong Lagna Lord, free from combustion.",
    defaultConditions: {
      asthangatha: true,
      bhriguShatka: true,
      lagnaSandhi: true,
      lagnaPapaKartari: true,
    },
    bhavaRules: {
      empty: { enabled: true, houses: [8] },
      "avastha:lord:combust": { enabled: true, houses: [1] },
    },
  },
  {
    id: "muhurtha-ganapati-upanayana",
    label: "Muhurtha Ganapati: Upanayana Samskara",
    source: "Muhurtha Ganapati (Samskara Adhyaya)",
    englishSummary: "Guru or Sukra in Kendra/Trikona, 8th house clean, Sun strong, Chandra Bala verified, Lagna Lord aspecting Lagna.",
    defaultConditions: {
      chandraIn6812: true,
      lagnaGandanta: true,
      vargottamaLagna: true,
    },
    bhavaRules: {
      empty: { enabled: true, houses: [8] },
      "placement:Jupiter:require": { enabled: true, houses: [1, 4, 5, 9, 10] },
      "lord_aspect:1:require": { enabled: true, houses: [1] },
    },
  },
];

function eventStorageKey(event: SunriseEvent) {
  return `ejataka-muhurtha-finder-conditions:${event}`;
}

function eventProfilesStorageKey(event: SunriseEvent) {
  return `ejataka-muhurtha-finder-profiles:${event}`;
}

function activeProfileStorageKey(event: SunriseEvent) {
  return `ejataka-muhurtha-finder-active-profile:${event}`;
}

export function readEventProfiles(event: SunriseEvent, storage?: Pick<Storage, "getItem">): FinderProfile[] {
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : undefined);
    const raw = store?.getItem(eventProfilesStorageKey(event));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const valid = parsed.filter((p): p is FinderProfile => Boolean(p && typeof p.id === "string" && typeof p.label === "string" && p.label.trim()));
        if (valid.length > 0) return valid;
      }
    }
  } catch { /* use default */ }
  return [DEFAULT_PROFILE];
}

export function writeEventProfiles(event: SunriseEvent, profiles: FinderProfile[], storage?: Pick<Storage, "setItem">) {
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : undefined);
    store?.setItem(eventProfilesStorageKey(event), JSON.stringify(profiles));
  } catch { /* storage full */ }
}

export function readActiveProfileId(event: SunriseEvent, storage?: Pick<Storage, "getItem">): string {
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : undefined);
    const stored = store?.getItem(activeProfileStorageKey(event));
    if (stored) return stored;
  } catch { /* fallback */ }
  return "default";
}

export function writeActiveProfileId(event: SunriseEvent, profileId: string, storage?: Pick<Storage, "setItem">) {
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : undefined);
    store?.setItem(activeProfileStorageKey(event), profileId);
  } catch { /* fallback */ }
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

export function readFinderOverrides(
  event: SunriseEvent,
  profileOrStorage?: string | Pick<Storage, "getItem">,
  maybeStorage?: Pick<Storage, "getItem">
): FinderConditionOverrides {
  const profileId = typeof profileOrStorage === "string" ? profileOrStorage : "default";
  const storage = typeof profileOrStorage === "object" && profileOrStorage !== null ? profileOrStorage : maybeStorage;
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : undefined);
    if (!store) return {};
    if (profileId !== "default") {
      const profileRaw = store.getItem(`ejataka-muhurtha-finder-conditions:${event}:${profileId}`);
      if (profileRaw) return normalizeFinderOverrides(event, JSON.parse(profileRaw));
    }
    const defaultRaw = store.getItem(`ejataka-muhurtha-finder-conditions:${event}:default`)
      ?? store.getItem(eventStorageKey(event));
    return normalizeFinderOverrides(event, JSON.parse(defaultRaw ?? "null"));
  } catch {
    return {};
  }
}

export function saveFinderOverrides(
  event: SunriseEvent,
  overrides: FinderConditionOverrides,
  profileOrStorage?: string | Pick<Storage, "setItem">,
  maybeStorage?: Pick<Storage, "setItem">
) {
  const profileId = typeof profileOrStorage === "string" ? profileOrStorage : "default";
  const storage = typeof profileOrStorage === "object" && profileOrStorage !== null ? profileOrStorage : maybeStorage;
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : undefined);
    if (!store) return false;
    const payload = JSON.stringify({
      bhavaRules: {}, ...normalizeFinderOverrides(event, { bhavaRules: {}, ...overrides }, 2),
      bhavaRuleVersion: 2,
    });
    if (profileId === "default") {
      store.setItem(eventStorageKey(event), payload);
      store.setItem(`ejataka-muhurtha-finder-conditions:${event}:default`, payload);
    } else {
      store.setItem(`ejataka-muhurtha-finder-conditions:${event}:${profileId}`, payload);
    }
    return true;
  } catch {
    return false;
  }
}

export function removeFinderProfileOverrides(
  event: SunriseEvent,
  profileId: string,
  storage?: Pick<Storage, "removeItem">
) {
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : undefined);
    store?.removeItem(`ejataka-muhurtha-finder-conditions:${event}:${profileId}`);
  } catch { /* ignore */ }
}

export function removeFinderOverrides(event: SunriseEvent, storage?: Pick<Storage, "removeItem">) {
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : undefined);
    store?.removeItem(eventStorageKey(event));
    store?.removeItem(`ejataka-muhurtha-finder-conditions:${event}:default`);
    store?.removeItem(eventProfilesStorageKey(event));
    store?.removeItem(activeProfileStorageKey(event));
  } catch { /* ignore */ }
}

export type ConditionDiffItem =
  | { kind: "added" | "removed"; label: string; target: "condition"; key: FinderConditionKey }
  | { kind: "modified"; label: string; target: "options"; key: FinderOptionKey }
  | { kind: "added" | "removed" | "modified"; label: string; target: "bhava"; key: string }
  | { kind: "added" | "removed"; label: string; target: "custom"; id: string };

export function summarizeConditionDiff(base: FinderConditions, current: FinderConditions): ConditionDiffItem[] {
  const items: ConditionDiffItem[] = [];

  for (const group of getFinderConditionGroups()) {
    for (const { key, label } of group.conditions) {
      const was = Boolean(base[key]);
      const now = Boolean(current[key]);
      if (!was && now) {
        items.push({ kind: "added", label, target: "condition", key });
      } else if (was && !now) {
        items.push({ kind: "removed", label, target: "condition", key });
      } else if (was && now && hasFinderOptions(key)) {
        const baseOpts = [...(base.options[key] ?? [])].map(String).sort();
        const curOpts = [...(current.options[key] ?? [])].map(String).sort();
        if (baseOpts.length !== curOpts.length || baseOpts.some((val, idx) => val !== curOpts[idx])) {
          items.push({ kind: "modified", label: `${label} options`, target: "options", key });
        }
      }
    }
  }

  const bhavaLabelMap = new Map<string, string>();
  for (const group of BHAVA_RULE_GROUPS) {
    for (const rule of group.rules) {
      bhavaLabelMap.set(rule.key, rule.label);
    }
  }
  const allBhavaKeys = new Set([...Object.keys(base.bhavaRules ?? {}), ...Object.keys(current.bhavaRules ?? {})]);
  for (const key of allBhavaKeys) {
    const label = bhavaLabelMap.get(key) ?? key;
    const baseSel = base.bhavaRules?.[key];
    const curSel = current.bhavaRules?.[key];
    const was = Boolean(baseSel?.enabled);
    const now = Boolean(curSel?.enabled);
    if (!was && now) {
      items.push({ kind: "added", label, target: "bhava", key });
    } else if (was && !now) {
      items.push({ kind: "removed", label, target: "bhava", key });
    } else if (was && now) {
      const baseHouses = [...(baseSel?.houses ?? [])].sort((a, b) => a - b);
      const curHouses = [...(curSel?.houses ?? [])].sort((a, b) => a - b);
      if (baseHouses.length !== curHouses.length || baseHouses.some((h, idx) => h !== curHouses[idx])) {
        items.push({ kind: "modified", label: `${label} houses`, target: "bhava", key });
      }
    }
  }

  const baseCustomIds = new Set((base.customRules ?? []).map((rule) => rule.id));
  const curCustomIds = new Set((current.customRules ?? []).map((rule) => rule.id));
  for (const rule of current.customRules ?? []) {
    if (!baseCustomIds.has(rule.id)) {
      items.push({ kind: "added", label: `Custom: ${rule.name}`, target: "custom", id: rule.id });
    }
  }
  for (const rule of base.customRules ?? []) {
    if (!curCustomIds.has(rule.id)) {
      items.push({ kind: "removed", label: `Custom: ${rule.name}`, target: "custom", id: rule.id });
    }
  }

  return items;
}

export function revertConditionDiffItem(
  base: FinderConditions,
  current: FinderConditions,
  item: ConditionDiffItem,
): FinderConditions {
  if (item.target === "condition") {
    return { ...current, [item.key]: base[item.key] };
  }
  if (item.target === "options") {
    return {
      ...current,
      options: { ...current.options, [item.key]: [...(base.options[item.key] ?? [])] },
    };
  }
  if (item.target === "bhava") {
    const nextBhavaRules = { ...current.bhavaRules };
    const baseSel = base.bhavaRules?.[item.key];
    if (baseSel) {
      nextBhavaRules[item.key] = { ...baseSel, houses: [...baseSel.houses] };
    } else {
      delete nextBhavaRules[item.key];
    }
    return { ...current, bhavaRules: nextBhavaRules };
  }
  const existingCustom = current.customRules ?? [];
  if (item.kind === "added") {
    return { ...current, customRules: existingCustom.filter((r) => r.id !== item.id) };
  }
  const baseRule = (base.customRules ?? []).find((r) => r.id === item.id);
  if (!baseRule) return current;
  return {
    ...current,
    customRules: existingCustom.some((r) => r.id === item.id) ? existingCustom : [...existingCustom, { ...baseRule }],
  };
}

