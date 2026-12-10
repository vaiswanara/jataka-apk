import { bhavaFromLagna, getFullGrahaAspects } from "./bhavaExplorer";
import { calculateVedha, type PlanetId, type TransitRashiMap } from "./gochara";
import { BIRTH_DOSHA_FILTERS, type BirthDoshaChecks } from "./birthSearchConditions";
import { cityByKey } from "../engine/cities";
import { computePanchang, computeVargaPosition } from "../engine/panchangam";
import {
  computeDivisionalChart,
  computeTransitChart,
  type DetailedPlanetPosition,
  type JatakaCalculationResult,
  type TransitCalculationResult,
} from "./jataka";
import {
  ASHTAKAVARGA_BAV_PLANETS,
  evaluateExtendedConditions,
  EXTENDED_CONDITION_GROUPS,
  findDashaAtDate,
  isPushkaraNavamsha,
  type ExtendedConditionFlags,
} from "./jatakaExtendedConditions";
import {
  DEFAULT_SETTINGS,
  PANCHANGA_OPTIONS,
  formatPlanetName,
  formatRashiName,
  readAppSettings,
  type NamingLanguageMode,
} from "./settings";
import {
  BHAVA_RULE_GROUPS,
  DEBILITATION_SIGNS,
  RASHI_LORDS,
  bhavaRuleLabels,
  compileBhavaRules,
  createBhavaEvaluator,
  formatLordName,
  getHouseLord,
  normalizeBhavaSelections,
  type BhavaRule,
  type BhavaRuleCategory,
  type BhavaSelections,
} from "./sunriseBhavaRules";
import {
  CUSTOM_CHART_OPTIONS,
  CUSTOM_FIELD_GROUPS,
  JATAKA_CLASSICAL_FIELD_GROUPS,
  JATAKA_DASHA_FIELD_GROUP,
  customClauseLabel,
  evaluateCustomRule,
  isCustomRuleList,
  type CustomChartKey,
  type CustomClause,
  type CustomSunriseValues,
  type FinderCustomRule,
} from "./sunriseCustomRules";
import {
  FINDER_OPTIONS,
  resolveFinderConditions,
  type FinderConditionKey,
  type FinderConditionOverrides,
  type FinderConditions,
  type FinderProfile,
} from "./sunriseFinderConditions";
import type { SunriseEvent } from "./sunriseEventRules";
import defaultJatakaAnalyzerBackup from "../data/defaultJatakaAnalyzerBackup.json";

export type JatakaConditionStatus = "pass" | "fail";
export type AnalyzerConditionOverrides = FinderConditionOverrides & ExtendedConditionFlags;

export interface JatakaAnalysisItem {
  id: string;
  category: BhavaRuleCategory | "panchanga" | "special" | "varga" | "strength" | "transit" | "dasha" | "custom";
  categoryLabel: string;
  title: string;
  detail: string;
  status: JatakaConditionStatus;
}

export interface JatakaAnalysisResult {
  items: JatakaAnalysisItem[];
  passedCount: number;
  failedCount: number;
  totalCount: number;
}

export interface JatakaAnalyzerPreset {
  id: string;
  label: string;
  bhavaSelections: BhavaSelections;
}

export interface AnalyzerTopic {
  id: string;
  label: string;
}

const TOPICS_STORAGE_KEY = "ejataka-jataka-analyzer-topics";
const ACTIVE_TOPIC_STORAGE_KEY = "ejataka-jataka-analyzer-active-topic";
const PROFILES_KEY_PREFIX = "ejataka-jataka-analyzer-profiles:";
const ACTIVE_PROFILE_KEY_PREFIX = "ejataka-jataka-analyzer-active-profile:";
const CONDITIONS_KEY_PREFIX = "ejataka-jataka-analyzer-conditions:";
const CUSTOM_STORAGE_KEY = "ejataka-jataka-analyzer-custom-rules";
const PRESET_TOPIC_MIGRATION_KEY = "ejataka-jataka-analyzer-preset-topic-v4";

export const DEFAULT_ANALYZER_TOPICS: AnalyzerTopic[] = [
  { id: "general", label: "General" },
  { id: "preset", label: "Preset" },
];

const JATAKA_PANCHANGA_CONDITIONS: readonly { key: FinderConditionKey; label: string }[] = [
  { key: "tithi", label: "Tithi" },
  { key: "vara", label: "Weekday" },
  { key: "nakshatra", label: "Nakshatra" },
  { key: "yoga", label: "Yoga" },
  { key: "karana", label: "Karana" },
];

export function getJatakaConditionGroups() {
  return [{ title: "Birth Panchanga", conditions: JATAKA_PANCHANGA_CONDITIONS }];
}

const CATEGORY_LABELS: Record<BhavaRuleCategory, string> = {
  placement: "Placement",
  aspect: "Aspect (Drishti)",
  conjunction: "Conjunction (Yuti)",
  rashi: "Rashi Placement",
  avastha: "Dignity & Motion",
  shuddhi: "Bhava Shuddhi",
};

export const JATAKA_CUSTOM_FIELD_GROUPS = [
  ...CUSTOM_FIELD_GROUPS
    .filter(({ title }) => !title.startsWith("Person "))
    .map((group) => ({
      ...group,
      title: group.title === "Panchanga at sunrise"
        ? "Panchanga at Birth Time"
        : group.title.replace("at Muhurtha time", "at Birth Time"),
    })),
  JATAKA_DASHA_FIELD_GROUP,
  ...JATAKA_CLASSICAL_FIELD_GROUPS,
];

export const JATAKA_ANALYZER_PRESETS: JatakaAnalyzerPreset[] = [
  {
    id: "kendra-benefics",
    label: "Kendra Benefics",
    bhavaSelections: normalizeBhavaSelections({
      "placement:Jupiter:require": { enabled: true, houses: [1, 4, 7, 10] },
      "placement:Venus:require": { enabled: true, houses: [1, 4, 7, 10] },
      "lord_placement:1:require": { enabled: true, houses: [1, 4, 5, 7, 9, 10] },
    }),
  },
  {
    id: "trikona-strength",
    label: "Trikona & Lagna",
    bhavaSelections: normalizeBhavaSelections({
      "lord_placement:1:require": { enabled: true, houses: [1, 5, 9] },
      "lord_placement:5:require": { enabled: true, houses: [1, 4, 5, 7, 9, 10] },
      "lord_placement:9:require": { enabled: true, houses: [1, 4, 5, 7, 9, 10] },
      "avastha:lord:neecha": { enabled: true, houses: [1, 5, 9] },
    }),
  },
  {
    id: "dhana-yogas",
    label: "Wealth & 2nd/11th",
    bhavaSelections: normalizeBhavaSelections({
      "lord_placement:2:require": { enabled: true, houses: [1, 2, 5, 9, 10, 11] },
      "lord_placement:11:require": { enabled: true, houses: [1, 2, 5, 9, 10, 11] },
      "aspect:Jupiter:require": { enabled: true, houses: [2, 11] },
    }),
  },
  {
    id: "malefic-check",
    label: "Malefic Affliction Check",
    bhavaSelections: normalizeBhavaSelections({
      "placement:Saturn:exclude": { enabled: true, houses: [1, 4, 7, 8] },
      "placement:Mars:exclude": { enabled: true, houses: [1, 4, 7, 8, 12] },
      "aspect:Saturn:exclude": { enabled: true, houses: [1, 5, 7] },
      "avastha:planet:combust": { enabled: true, houses: [3, 4, 5, 6, 7] },
    }),
  },
];

function starterCustomRules(): FinderCustomRule[] {
  return [
    {
      id: "jataka-starter-kendra-trikona",
      name: "Jupiter or Venus in Kendra (1, 4, 7, 10)",
      events: ["general" as SunriseEvent],
      groups: [
        {
          mode: "any",
          clauses: [
            { field: "bhava:placement:Jupiter:require", value: 1, negate: false },
            { field: "bhava:placement:Jupiter:require", value: 4, negate: false },
            { field: "bhava:placement:Jupiter:require", value: 7, negate: false },
            { field: "bhava:placement:Jupiter:require", value: 10, negate: false },
            { field: "bhava:placement:Venus:require", value: 1, negate: false },
            { field: "bhava:placement:Venus:require", value: 4, negate: false },
            { field: "bhava:placement:Venus:require", value: 7, negate: false },
            { field: "bhava:placement:Venus:require", value: 10, negate: false },
          ],
        },
      ],
    },
  ];
}

// ----------------------------------------------------------------------------
// Topics Persistence
// ----------------------------------------------------------------------------

let didCheckAnalyzerSeed = false;

const LEGACY_PRESET_TOPIC_MAPPINGS = [
  { oldTopicId: "custom-basic-mwvxo5bt", oldProfileId: "default", newProfileId: "default", newLabel: "1. Lagna" },
  { oldTopicId: "custom-basic-mwvxo5bt", oldProfileId: "profile-1795657916167", newProfileId: "preset-birth-time-check", newLabel: "Birth_Time_Check" },
  { oldTopicId: "custom-education-mwx1h5ti", oldProfileId: "default", newProfileId: "preset-vidya", newLabel: "2. Vidya (Education)" },
  { oldTopicId: "custom-career-mwx1hd59", oldProfileId: "default", newProfileId: "preset-career", newLabel: "3. Career" },
  { oldTopicId: "custom-vivaaha-mwx0n59n", oldProfileId: "default", newProfileId: "preset-vivaaha", newLabel: "4. Vivaaha(Marriage)" },
  { oldTopicId: "custom-santhaana-mwx1hrcq", oldProfileId: "default", newProfileId: "preset-santhaana", newLabel: "5. Santhaana(Progeny)" },
] as const;

const LEGACY_PRESET_TOPIC_DEFAULT_PROFILE: Readonly<Record<string, string>> = {
  "custom-basic-mwvxo5bt": "default",
  "custom-education-mwx1h5ti": "preset-vidya",
  "custom-career-mwx1hd59": "preset-career",
  "custom-vivaaha-mwx0n59n": "preset-vivaaha",
  "custom-santhaana-mwx1hrcq": "preset-santhaana",
};

function migrateLegacyPresetTopicsToPreset() {
  const existingTopicsRaw = JSON.parse(localStorage.getItem(TOPICS_STORAGE_KEY) ?? "null");
  if (!Array.isArray(existingTopicsRaw)) return;
  const existingTopics = existingTopicsRaw.filter(
    (t): t is AnalyzerTopic =>
      Boolean(t && typeof t === "object" && typeof t.id === "string" && t.id && typeof t.label === "string" && t.label.trim()),
  );
  if (existingTopics.length === 0) return;

  const hasLegacy = existingTopics.some((t) => t.id in LEGACY_PRESET_TOPIC_DEFAULT_PROFILE);
  const hasPreset = existingTopics.some((t) => t.id === "preset");

  const backup = defaultJatakaAnalyzerBackup as Partial<JatakaAnalyzerBackup>;
  if (hasLegacy || !hasPreset) {
    const filteredTopics = existingTopics.filter((t) => !(t.id in LEGACY_PRESET_TOPIC_DEFAULT_PROFILE));
    if (!filteredTopics.some((t) => t.id === "preset")) {
      const generalIdx = filteredTopics.findIndex((t) => t.id === "general");
      if (generalIdx >= 0) {
        filteredTopics.splice(generalIdx + 1, 0, { id: "preset", label: "Preset" });
      } else {
        filteredTopics.unshift({ id: "preset", label: "Preset" });
      }
    }
    localStorage.setItem(TOPICS_STORAGE_KEY, JSON.stringify(filteredTopics));
  }

  const rawRules = JSON.parse(localStorage.getItem(CUSTOM_STORAGE_KEY) ?? "null");
  const existingRules: FinderCustomRule[] = Array.isArray(rawRules)
    ? rawRules
    : (rawRules && typeof rawRules === "object" && Array.isArray((rawRules as { rules?: unknown }).rules))
      ? (rawRules as { rules: FinderCustomRule[] }).rules
      : [];
  const updatedRules: FinderCustomRule[] = existingRules.map((rule) => {
    if (!rule || typeof rule !== "object" || !Array.isArray(rule.events)) return rule;
    const oldEv = rule.events.find((ev: unknown): ev is string => typeof ev === "string" && ev in LEGACY_PRESET_TOPIC_DEFAULT_PROFILE);
    if (!oldEv) return rule;
    const targetProfileId = LEGACY_PRESET_TOPIC_DEFAULT_PROFILE[oldEv];
    return {
      ...rule,
      events: rule.events.map((ev: string) => (ev in LEGACY_PRESET_TOPIC_DEFAULT_PROFILE ? "preset" : ev)) as SunriseEvent[],
      profileKey: `preset:${targetProfileId}`,
    };
  });
  const existingRuleIds = new Set(updatedRules.map((r) => r?.id).filter(Boolean));
  for (const backupRule of (backup.customRules ?? [])) {
    if (backupRule.profileKey?.startsWith("preset:") && !existingRuleIds.has(backupRule.id)) {
      updatedRules.push(backupRule);
      existingRuleIds.add(backupRule.id);
    }
  }
  writeAnalyzerCustomRules(updatedRules);

  const presetProfiles: FinderProfile[] = [];
  for (const mapping of LEGACY_PRESET_TOPIC_MAPPINGS) {
    presetProfiles.push({ id: mapping.newProfileId, label: mapping.newLabel });
    const oldCondRaw = localStorage.getItem(`${CONDITIONS_KEY_PREFIX}${mapping.oldTopicId}:${mapping.oldProfileId}`);
    const newCondKey = `${CONDITIONS_KEY_PREFIX}preset:${mapping.newProfileId}`;
    const existingNewCondRaw = localStorage.getItem(newCondKey);
    const candidateRaw = oldCondRaw ?? existingNewCondRaw;
    let hasValidConditions = false;
    if (candidateRaw) {
      try {
        const parsedCond = JSON.parse(candidateRaw) as AnalyzerConditionOverrides;
        const hasBhava = Boolean(parsedCond?.bhavaRules && Object.keys(parsedCond.bhavaRules).length > 0);
        const hasMatchingRules = Boolean(
          Array.isArray(parsedCond?.customRuleIds) &&
          parsedCond.customRuleIds.some((id) => existingRuleIds.has(id)),
        );
        hasValidConditions = hasBhava || hasMatchingRules;
      } catch {
        hasValidConditions = false;
      }
    }
    if (hasValidConditions && candidateRaw) {
      localStorage.setItem(newCondKey, candidateRaw);
    } else {
      const fallbackCond = backup.conditionsByTopicProfile?.[`preset:${mapping.newProfileId}`];
      if (fallbackCond) {
        localStorage.setItem(newCondKey, JSON.stringify(fallbackCond));
      }
    }
  }

  localStorage.setItem(`${PROFILES_KEY_PREFIX}preset`, JSON.stringify(presetProfiles));
  if (!localStorage.getItem(`${ACTIVE_PROFILE_KEY_PREFIX}preset`)) {
    localStorage.setItem(`${ACTIVE_PROFILE_KEY_PREFIX}preset`, "default");
  }

  for (const oldTopicId of Object.keys(LEGACY_PRESET_TOPIC_DEFAULT_PROFILE)) {
    localStorage.removeItem(`${PROFILES_KEY_PREFIX}${oldTopicId}`);
    localStorage.removeItem(`${ACTIVE_PROFILE_KEY_PREFIX}${oldTopicId}`);
    localStorage.removeItem(`${CONDITIONS_KEY_PREFIX}${oldTopicId}:default`);
  }
  localStorage.removeItem(`${CONDITIONS_KEY_PREFIX}custom-basic-mwvxo5bt:profile-1795657916167`);
}

function ensureAnalyzerSeeded() {
  if (didCheckAnalyzerSeed) return;
  didCheckAnalyzerSeed = true;
  try {
    const hasTopics = localStorage.getItem(TOPICS_STORAGE_KEY) !== null;
    const hasCustom = localStorage.getItem(CUSTOM_STORAGE_KEY) !== null;
    if (!hasTopics && !hasCustom) {
      restoreJatakaAnalyzerBackup(defaultJatakaAnalyzerBackup);
      localStorage.setItem(PRESET_TOPIC_MIGRATION_KEY, "1");
      return;
    }
    if (localStorage.getItem(PRESET_TOPIC_MIGRATION_KEY) !== "1") {
      migrateLegacyPresetTopicsToPreset();
      localStorage.setItem(PRESET_TOPIC_MIGRATION_KEY, "1");
    }
  } catch { /* ignore storage errors */ }
}

export function readAnalyzerTopics(): AnalyzerTopic[] {
  ensureAnalyzerSeeded();
  try {
    const raw = JSON.parse(localStorage.getItem(TOPICS_STORAGE_KEY) ?? "null");
    if (Array.isArray(raw)) {
      const valid = raw.filter(
        (t): t is AnalyzerTopic =>
          Boolean(t && typeof t === "object" && typeof t.id === "string" && t.id && typeof t.label === "string" && t.label.trim()),
      );
      if (valid.length > 0) return valid;
    }
  } catch { /* ignore storage errors */ }
  return DEFAULT_ANALYZER_TOPICS;
}

export function writeAnalyzerTopics(topics: AnalyzerTopic[]) {
  localStorage.setItem(TOPICS_STORAGE_KEY, JSON.stringify(topics));
}

export function readAnalyzerActiveTopicId(topics: AnalyzerTopic[]): string {
  try {
    const saved = localStorage.getItem(ACTIVE_TOPIC_STORAGE_KEY);
    if (saved && topics.some((t) => t.id === saved)) return saved;
  } catch { /* ignore storage errors */ }
  return topics.find((t) => t.id === "preset")?.id ?? topics[0]?.id ?? "preset";
}

export function writeAnalyzerActiveTopicId(id: string) {
  try {
    localStorage.setItem(ACTIVE_TOPIC_STORAGE_KEY, id);
  } catch { /* ignore storage errors */ }
}

export function addAnalyzerTopic(topics: AnalyzerTopic[], label: string): { topic: AnalyzerTopic; topics: AnalyzerTopic[]; conditions: FinderConditionOverrides } {
  const trimmed = label.trim();
  const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "topic";
  const id = `custom-${slug}-${Date.now().toString(36)}`;
  const topic: AnalyzerTopic = { id, label: trimmed };
  const next = [...topics, topic];
  writeAnalyzerTopics(next);

  const generalConditions = readAnalyzerOverrides("general", "default");
  saveAnalyzerOverrides(id, generalConditions, "default");
  writeAnalyzerProfiles(id, [{ id: "default", label: "Default" }]);
  writeAnalyzerActiveProfileId(id, "default");

  return { topic, topics: next, conditions: generalConditions };
}

// ----------------------------------------------------------------------------
// Profiles Persistence (per Topic)
// ----------------------------------------------------------------------------

function ensureDefaultProfile(profiles: FinderProfile[]): FinderProfile[] {
  return profiles.some((p) => p.id === "default")
    ? profiles
    : [{ id: "default", label: "Default" }, ...profiles];
}

export function readAnalyzerProfiles(topicId: string): FinderProfile[] {
  ensureAnalyzerSeeded();
  try {
    const raw = JSON.parse(localStorage.getItem(`${PROFILES_KEY_PREFIX}${topicId}`) ?? "null");
    if (Array.isArray(raw)) {
      const valid = raw.filter(
        (p): p is FinderProfile =>
          Boolean(p && typeof p === "object" && typeof p.id === "string" && p.id && typeof p.label === "string" && p.label.trim()),
      );
      if (valid.length > 0) {
        const ensured = ensureDefaultProfile(valid);
        if (ensured.length !== valid.length) {
          localStorage.setItem(`${PROFILES_KEY_PREFIX}${topicId}`, JSON.stringify(ensured));
        }
        return ensured;
      }
    }
  } catch { /* ignore storage errors */ }
  return [{ id: "default", label: "Default" }];
}

export function writeAnalyzerProfiles(topicId: string, profiles: FinderProfile[]) {
  localStorage.setItem(`${PROFILES_KEY_PREFIX}${topicId}`, JSON.stringify(ensureDefaultProfile(profiles)));
}

export function readAnalyzerActiveProfileId(topicId: string): string {
  ensureAnalyzerSeeded();
  try {
    return localStorage.getItem(`${ACTIVE_PROFILE_KEY_PREFIX}${topicId}`) || "default";
  } catch {
    return "default";
  }
}

export function writeAnalyzerActiveProfileId(topicId: string, profileId: string) {
  localStorage.setItem(`${ACTIVE_PROFILE_KEY_PREFIX}${topicId}`, profileId);
}

// ----------------------------------------------------------------------------
// Conditions Persistence (per Topic + Profile)
// ----------------------------------------------------------------------------

export {
  ASHTAKAVARGA_BAV_PLANETS,
  BIRTH_DOSHA_FILTERS,
  CUSTOM_CHART_OPTIONS,
  EXTENDED_CONDITION_GROUPS,
  findDashaAtDate,
  type BirthDoshaChecks,
  type ExtendedConditionFlags,
};

function defaultAnalyzerOverrides(): AnalyzerConditionOverrides {
  return {
    tithi: false,
    vara: false,
    nakshatra: false,
    yoga: false,
    karana: false,
    balarishta: false,
    nakshatraPadaDosha: false,
    bhavaRules: JATAKA_ANALYZER_PRESETS[0].bhavaSelections,
  };
}

export function readAnalyzerOverrides(topicId: string, profileId = "default"): AnalyzerConditionOverrides {
  ensureAnalyzerSeeded();
  try {
    const raw = localStorage.getItem(`${CONDITIONS_KEY_PREFIX}${topicId}:${profileId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return {
          ...parsed,
          bhavaRules: parsed.bhavaRules ? normalizeBhavaSelections(parsed.bhavaRules) : {},
        };
      }
    }
  } catch { /* ignore storage errors */ }
  return defaultAnalyzerOverrides();
}

export function saveAnalyzerOverrides(topicId: string, overrides: AnalyzerConditionOverrides, profileId = "default") {
  localStorage.setItem(`${CONDITIONS_KEY_PREFIX}${topicId}:${profileId}`, JSON.stringify(overrides));
}

export function removeAnalyzerProfileOverrides(topicId: string, profileId: string) {
  localStorage.removeItem(`${CONDITIONS_KEY_PREFIX}${topicId}:${profileId}`);
}

export function resolveAnalyzerConditions(
  overrides: FinderConditionOverrides | undefined,
  customRules: FinderCustomRule[],
  topicId: string,
): FinderConditions {
  return resolveFinderConditions(
    DEFAULT_SETTINGS.muhurtha,
    {
      tithi: false,
      vara: false,
      nakshatra: false,
      yoga: false,
      karana: false,
      ...overrides,
      customRules,
    },
    DEFAULT_SETTINGS.panchanga.masa,
    topicId as SunriseEvent,
  );
}

// ----------------------------------------------------------------------------
// Custom Rules Persistence
// ----------------------------------------------------------------------------

function filterValidCustomRules(input: unknown): FinderCustomRule[] | null {
  if (!Array.isArray(input)) return null;
  if (isCustomRuleList(input)) return input;
  const seenIds = new Set<string>();
  const valid: FinderCustomRule[] = [];
  for (const item of input) {
    if (isCustomRuleList([item]) && !seenIds.has(item[0].id)) {
      seenIds.add(item[0].id);
      valid.push(item[0]);
    }
  }
  return valid;
}

export function readAnalyzerCustomRules(): FinderCustomRule[] {
  ensureAnalyzerSeeded();
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(CUSTOM_STORAGE_KEY) ?? "null");
    if (stored && typeof stored === "object" && !Array.isArray(stored)) {
      const valid = filterValidCustomRules((stored as { rules?: unknown }).rules);
      if (valid) return valid;
    }
    const validArray = filterValidCustomRules(stored);
    if (validArray && validArray.length) return validArray;
  } catch { /* ignore storage errors */ }
  return starterCustomRules();
}

export function writeAnalyzerCustomRules(rules: FinderCustomRule[]) {
  localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify({ rules }));
}

// ----------------------------------------------------------------------------
// Evaluation Engine
// ----------------------------------------------------------------------------

function chartPanchangaValues(chart: JatakaCalculationResult, targetDate = new Date()): CustomSunriseValues {
  const { birthPanchanga } = chart;
  const varaOption = PANCHANGA_OPTIONS.vara[birthPanchanga.vara.index % 7];
  const dasha = findDashaAtDate(chart, targetDate);

  const pushkaraPoints: string[] = [];
  if (isPushkaraNavamsha(chart.ascendant.rasiIndex, chart.ascendant.degInRasi)) {
    pushkaraPoints.push("Lagna");
  }
  for (const p of chart.planets) {
    if (isPushkaraNavamsha(p.rasiIndex, p.degInRasi)) {
      pushkaraPoints.push(p.name);
    }
  }

  const bav4PlusPlanets: string[] = [];
  const bav5PlusPlanets: string[] = [];
  for (const b of chart.ashtakavarga.bav) {
    const p = chart.planets.find((row) => row.name === b.name);
    const bindus = p ? (b.bindus[p.rasiIndex] ?? 0) : 0;
    if (p && bindus >= 4) bav4PlusPlanets.push(b.name);
    if (p && bindus >= 5) bav5PlusPlanets.push(b.name);
  }

  const savValues: Record<string, number[]> = {};
  const savBindus = chart.ashtakavarga.sarvashtakavarga.bindus;
  const lagnaRasi = chart.ascendant.rasiIndex;
  const savOfHouse = (h: number) => savBindus[(lagnaRasi + h - 1) % 12] ?? 0;
  for (let h1 = 1; h1 <= 12; h1++) {
    const s1 = savOfHouse(h1);
    const smaller: number[] = [];
    for (let h2 = 1; h2 <= 12; h2++) {
      if (s1 > savOfHouse(h2)) smaller.push(h2);
    }
    savValues[`classical:sav-gt:${h1}`] = smaller;
  }

  return {
    tithi: birthPanchanga.tithi.index,
    vara: varaOption ? varaOption.key : birthPanchanga.vara.index,
    nakshatra: birthPanchanga.nakshatra.index,
    yoga: birthPanchanga.yoga.index,
    karana: birthPanchanga.karana.name,
    "dasha:md": dasha.mahadasha,
    "dasha:ad": dasha.antardasha,
    "dasha:pd": dasha.pratyantardasha,
    "classical:pushkara:planet": pushkaraPoints,
    "classical:bav:4plus": bav4PlusPlanets,
    "classical:bav:5plus": bav5PlusPlanets,
    ...savValues,
  };
}

const EXALTED_OR_OWN_SIGNS: Readonly<Record<string, readonly number[]>> = {
  Sun: [0, 4],          // Mesha, Simha
  Moon: [1, 3],         // Vrishabha, Karkataka
  Mars: [0, 7, 9],      // Mesha, Vrischika, Makara
  Mercury: [2, 5],      // Mithuna, Kanya
  Jupiter: [3, 8, 11],  // Karkataka, Dhanu, Meena
  Venus: [1, 6, 11],    // Vrishabha, Tula, Meena
  Saturn: [6, 9, 10],   // Tula, Makara, Kumbha
};

const OWN_SIGNS_0: Readonly<Record<string, readonly number[]>> = {
  Sun: [4],
  Moon: [3],
  Mars: [0, 7],
  Mercury: [2, 5],
  Jupiter: [8, 11],
  Venus: [1, 6],
  Saturn: [9, 10],
};

const EXALTED_SIGN_0: Readonly<Record<string, number>> = {
  Sun: 0,
  Moon: 1,
  Mars: 9,
  Mercury: 5,
  Jupiter: 3,
  Venus: 11,
  Saturn: 6,
};

const NATURAL_BENEFICS_SET = new Set(["Jupiter", "Venus", "Mercury", "Moon"]);

function resolveChartPositions(
  chart: JatakaCalculationResult,
  chartKey: CustomChartKey,
  transitChart?: TransitCalculationResult | null,
  prashnaChart?: TransitCalculationResult | null,
  useOwnAscendant = false,
) {
  const isTransit = chartKey.startsWith("T");
  const isPrashna = chartKey.startsWith("P");
  const varga = Number(chartKey.slice(1));
  if (!isTransit && !isPrashna) {
    if (varga === 1) {
      return { ascRasi: chart.ascendant.rasiIndex, planets: chart.planets };
    }
    const div = computeDivisionalChart(varga, chart.ascendant, chart.planets);
    return { ascRasi: div.ascendantRasiIndex, planets: Object.values(div.rasiMap).flat() };
  }
  const srcChart = isPrashna ? prashnaChart : transitChart;
  if (!srcChart) return null;
  const refAsc = useOwnAscendant ? srcChart.ascendant : chart.ascendant;
  if (varga === 1) {
    return { ascRasi: refAsc.rasiIndex, planets: srcChart.planets };
  }
  const div = computeDivisionalChart(varga, refAsc, srcChart.planets);
  return { ascRasi: div.ascendantRasiIndex, planets: Object.values(div.rasiMap).flat() };
}

function createChartScopedValueLookup(
  chart: JatakaCalculationResult,
  targetDate: Date,
  transitChart?: TransitCalculationResult | null,
) {
  const dasha = findDashaAtDate(chart, targetDate);
  let cachedPrashna: TransitCalculationResult | null | undefined;
  const getPrashnaChart = () => {
    if (cachedPrashna !== undefined) return cachedPrashna;
    const defaultCity = cityByKey(readAppSettings().defaultCityKey);
    cachedPrashna = computeTransitChart({
      date: new Date(),
      latitude: defaultCity.latitude,
      longitude: defaultCity.longitude,
      ayanamsha: chart.ayanamshaMode,
    });
    return cachedPrashna;
  };
  let cachedTargetPanchang: ReturnType<typeof computePanchang> | undefined;
  const getTargetPanchang = () => {
    if (cachedTargetPanchang) return cachedTargetPanchang;
    const defaultCity = cityByKey(readAppSettings().defaultCityKey);
    cachedTargetPanchang = computePanchang(
      targetDate.getFullYear(),
      targetDate.getMonth() + 1,
      targetDate.getDate(),
      defaultCity.latitude,
      defaultCity.longitude,
      defaultCity.altitude,
      chart.ayanamshaMode,
    );
    return cachedTargetPanchang;
  };
  return (fieldKey: string, chartKey: CustomChartKey): string | number | (string | number)[] | undefined => {
    if (fieldKey.startsWith("classical:transit:")) {
      const parts = fieldKey.split(":");
      const kind = parts[2];
      if (kind === "vedha") {
        const planetId = parts[3] as PlanetId;
        const defaultCity = cityByKey(readAppSettings().defaultCityKey);
        const tChart = transitChart ?? computeTransitChart({
          date: targetDate,
          latitude: defaultCity.latitude,
          longitude: defaultCity.longitude,
          ayanamsha: chart.ayanamshaMode,
        });
        const transitMap: TransitRashiMap = Object.fromEntries(
          tChart.planets.map((p) => [p.name as PlanetId, p.rasiIndex]),
        );
        const tPlanet = tChart.planets.find((p) => p.name === planetId);
        if (!tPlanet) return undefined;
        const houseFromMoon = bhavaFromLagna(tPlanet.rasiIndex, chart.moonPosition.rasiIndex);
        const vedha = calculateVedha(planetId, houseFromMoon, transitMap, chart.moonPosition.rasiIndex);
        return vedha.hasVedha ? (vedha.isVama ? "vama-vedha" : "vedha") : "none";
      }
      if (kind === "tara") {
        const defaultCity = cityByKey(readAppSettings().defaultCityKey);
        const tChart = transitChart ?? computeTransitChart({
          date: targetDate,
          latitude: defaultCity.latitude,
          longitude: defaultCity.longitude,
          ayanamsha: chart.ayanamshaMode,
        });
        const tMoon = tChart.planets.find((p) => p.name === "Moon");
        if (!tMoon) return undefined;
        return ((tMoon.nakshatraIndex - chart.moonPosition.nakshatraIndex + 27) % 9) + 1;
      }
      const pan = getTargetPanchang();
      if (kind === "vara") return pan.vara;
      if (kind === "tithi") return pan.tithi.index;
      if (kind === "nakshatra") return pan.nakshatra.index;
      return undefined;
    }
    const prashna = chartKey.startsWith("P") || fieldKey.startsWith("xchart:") ? getPrashnaChart() : null;
    if (fieldKey.startsWith("xchart:")) {
      const [, leftKey, rightKey, op, subj] = fieldKey.split(":");
      const leftPos = resolveChartPositions(chart, leftKey as CustomChartKey, transitChart, prashna, true);
      const rightPos = resolveChartPositions(chart, rightKey as CustomChartKey, transitChart, prashna, true);
      if (!leftPos || !rightPos) return undefined;

      const resolveSubj = (pos: { ascRasi: number; planets: DetailedPlanetPosition[] }, token: string) => {
        if (/^L\d+$/.test(token)) {
          const lordName = getHouseLord(Number(token.slice(1)), pos.ascRasi);
          return pos.planets.find((p) => p.name === lordName);
        }
        return pos.planets.find((p) => p.name === token);
      };

      const leftPlanet = resolveSubj(leftPos, subj);
      if (!leftPlanet) return undefined;

      if (op === "in-house" || op === "from-lagna") {
        return bhavaFromLagna(leftPlanet.rasiIndex, rightPos.ascRasi);
      }
      if (op === "from-ch") {
        const rightMoon = rightPos.planets.find((p) => p.name === "Moon")?.rasiIndex;
        return rightMoon === undefined ? undefined : bhavaFromLagna(leftPlanet.rasiIndex, rightMoon);
      }
      if (op.startsWith("from-")) {
        const anchor = op.slice("from-".length);
        if (/^H(\d+)$/.test(anchor)) {
          const houseNum = Number(anchor.slice(1));
          if (houseNum >= 1 && houseNum <= 12) {
            const anchorRasi = (rightPos.ascRasi + houseNum - 1) % 12;
            return bhavaFromLagna(leftPlanet.rasiIndex, anchorRasi);
          }
          return undefined;
        }
        const anchorPlanet = resolveSubj(rightPos, anchor);
        return anchorPlanet ? bhavaFromLagna(leftPlanet.rasiIndex, anchorPlanet.rasiIndex) : undefined;
      }
      if (op === "aspects-house") {
        return (getFullGrahaAspects(leftPlanet.name) ?? []).map((off) =>
          bhavaFromLagna((leftPlanet.rasiIndex + off - 1) % 12, rightPos.ascRasi),
        );
      }
      if (op === "conj-house") {
        return bhavaFromLagna(leftPlanet.rasiIndex, rightPos.ascRasi);
      }
      if (op === "aspects-planet") {
        const aspectedRasis = new Set(
          (getFullGrahaAspects(leftPlanet.name) ?? []).map((off) => (leftPlanet.rasiIndex + off - 1) % 12),
        );
        return rightPos.planets.filter((p) => aspectedRasis.has(p.rasiIndex)).map((p) => p.name);
      }
      if (op === "aspects-lord") {
        const aspectedRasis = new Set(
          (getFullGrahaAspects(leftPlanet.name) ?? []).map((off) => (leftPlanet.rasiIndex + off - 1) % 12),
        );
        const lords: number[] = [];
        for (let h = 1; h <= 12; h++) {
          const lordPos = resolveSubj(rightPos, `L${h}`);
          if (lordPos && aspectedRasis.has(lordPos.rasiIndex)) lords.push(h);
        }
        return lords;
      }
      if (op === "conj-planet") {
        return rightPos.planets.filter((p) => p.rasiIndex === leftPlanet.rasiIndex).map((p) => p.name);
      }
      if (op === "conj-lord") {
        const lords: number[] = [];
        for (let h = 1; h <= 12; h++) {
          const lordPos = resolveSubj(rightPos, `L${h}`);
          if (lordPos && lordPos.rasiIndex === leftPlanet.rasiIndex) lords.push(h);
        }
        return lords;
      }
      return undefined;
    }

    const resolved = resolveChartPositions(chart, chartKey, transitChart, prashna);
    if (!resolved) return undefined;
    const { ascRasi, planets } = resolved;

    if (fieldKey.startsWith("dasha:")) {
      const [, period, prop] = fieldKey.split(":");
      const lordName = period === "md"
        ? dasha.mahadasha
        : period === "ad"
          ? dasha.antardasha
          : period === "pd"
            ? dasha.pratyantardasha
            : undefined;
      if (!lordName) return undefined;
      if (prop === "lord") {
        const owned: number[] = [];
        for (let h = 1; h <= 12; h++) {
          if (getHouseLord(h, ascRasi) === lordName) owned.push(h);
        }
        return owned;
      }
      const p = planets.find((row) => row.name === lordName);
      if (!p) return undefined;
      if (prop === "rashi") return p.rasiIndex + 1;
      if (prop === "house") return bhavaFromLagna(p.rasiIndex, ascRasi);
      return undefined;
    }

    if (fieldKey === "classical:dignity:planet") {
      return planets
        .filter((p) => EXALTED_OR_OWN_SIGNS[p.name]?.includes(p.rasiIndex))
        .map((p) => p.name);
    }

    if (fieldKey === "classical:dignity:lord") {
      const strongLords: number[] = [];
      for (let h = 1; h <= 12; h++) {
        const lordName = getHouseLord(h, ascRasi);
        const p = planets.find((row) => row.name === lordName);
        if (p && EXALTED_OR_OWN_SIGNS[lordName]?.includes(p.rasiIndex)) {
          strongLords.push(h);
        }
      }
      return strongLords;
    }

    if (fieldKey.startsWith("classical:lord-conj:")) {
      const h1 = Number(fieldKey.split(":")[2]);
      const lord1 = getHouseLord(h1, ascRasi);
      const p1 = planets.find((row) => row.name === lord1);
      if (!p1) return undefined;
      const conjoinedLords: number[] = [];
      for (let h2 = 1; h2 <= 12; h2++) {
        if (h2 === h1) continue;
        const lord2 = getHouseLord(h2, ascRasi);
        if (lord2 === lord1) continue;
        const p2 = planets.find((row) => row.name === lord2);
        if (p2 && p2.rasiIndex === p1.rasiIndex) conjoinedLords.push(h2);
      }
      return conjoinedLords;
    }

    if (fieldKey.startsWith("classical:lord-aspect:")) {
      const h1 = Number(fieldKey.split(":")[2]);
      const lord1 = getHouseLord(h1, ascRasi);
      const p1 = planets.find((row) => row.name === lord1);
      if (!p1) return undefined;
      const house1 = bhavaFromLagna(p1.rasiIndex, ascRasi);
      const aspectedHouses = new Set(
        (getFullGrahaAspects(lord1) ?? []).map((off) => ((house1 + off - 2) % 12) + 1),
      );
      const aspectedLords: number[] = [];
      for (let h2 = 1; h2 <= 12; h2++) {
        const lord2 = getHouseLord(h2, ascRasi);
        const p2 = planets.find((row) => row.name === lord2);
        if (p2 && aspectedHouses.has(bhavaFromLagna(p2.rasiIndex, ascRasi))) {
          aspectedLords.push(h2);
        }
      }
      return aspectedLords;
    }

    if (fieldKey.startsWith("classical:lord-in-sign:")) {
      const h1 = Number(fieldKey.split(":")[2]);
      const lord1 = getHouseLord(h1, ascRasi);
      const p1 = planets.find((row) => row.name === lord1);
      if (!p1) return undefined;
      const dispositor = RASHI_LORDS[p1.rasiIndex];
      const matched: number[] = [];
      for (let h2 = 1; h2 <= 12; h2++) {
        if (h2 === h1) continue;
        if (getHouseLord(h2, ascRasi) === dispositor) matched.push(h2);
      }
      return matched;
    }

    if (fieldKey.startsWith("classical:planet-in-lord-sign:")) {
      const pName = fieldKey.split(":")[2];
      const p1 = planets.find((row) => row.name === pName);
      if (!p1) return undefined;
      const dispositor = RASHI_LORDS[p1.rasiIndex];
      const matched: number[] = [];
      for (let h2 = 1; h2 <= 12; h2++) {
        if (getHouseLord(h2, ascRasi) === dispositor) matched.push(h2);
      }
      return matched;
    }

    if (fieldKey.startsWith("classical:lord-in-planet-sign:")) {
      const h1 = Number(fieldKey.split(":")[2]);
      const lord1 = getHouseLord(h1, ascRasi);
      const p1 = planets.find((row) => row.name === lord1);
      if (!p1) return undefined;
      const dispositor = RASHI_LORDS[p1.rasiIndex];
      return dispositor !== lord1 ? [dispositor] : [];
    }

    if (fieldKey.startsWith("classical:lord-owns-rashi:")) {
      const h1 = Number(fieldKey.split(":")[2]);
      const lord1 = getHouseLord(h1, ascRasi);
      const owned: number[] = [];
      for (let r = 1; r <= 12; r++) {
        if (RASHI_LORDS[r - 1] === lord1) owned.push(r);
      }
      return owned;
    }

    if (fieldKey.startsWith("classical:planet-owns-rashi:")) {
      const pName = fieldKey.split(":")[2];
      const owned: number[] = [];
      for (let r = 1; r <= 12; r++) {
        if (RASHI_LORDS[r - 1] === pName) owned.push(r);
      }
      return owned;
    }

    if (fieldKey.startsWith("classical:lord-owns-house:")) {
      const h1 = Number(fieldKey.split(":")[2]);
      const lord1 = getHouseLord(h1, ascRasi);
      const owned: number[] = [];
      for (let h = 1; h <= 12; h++) {
        if (getHouseLord(h, ascRasi) === lord1) owned.push(h);
      }
      return owned;
    }

    if (fieldKey.startsWith("classical:planet-owns-house:")) {
      const pName = fieldKey.split(":")[2];
      const owned: number[] = [];
      for (let h = 1; h <= 12; h++) {
        if (getHouseLord(h, ascRasi) === pName) owned.push(h);
      }
      return owned;
    }

    if (fieldKey.startsWith("classical:lord-is-planet:")) {
      const h1 = Number(fieldKey.split(":")[2]);
      return getHouseLord(h1, ascRasi);
    }

    if (fieldKey.startsWith("classical:parivartana:")) {
      const h1 = Number(fieldKey.split(":")[2]);
      const lord1 = getHouseLord(h1, ascRasi);
      const p1 = planets.find((row) => row.name === lord1);
      if (!p1) return undefined;
      const exchanged: number[] = [];
      for (let h2 = 1; h2 <= 12; h2++) {
        if (h2 === h1) continue;
        const lord2 = getHouseLord(h2, ascRasi);
        if (lord2 === lord1) continue;
        const p2 = planets.find((row) => row.name === lord2);
        if (!p2) continue;
        if (RASHI_LORDS[p1.rasiIndex] === lord2 && RASHI_LORDS[p2.rasiIndex] === lord1) {
          exchanged.push(h2);
        }
      }
      return exchanged;
    }

    if (fieldKey.startsWith("classical:chandra:") || fieldKey.startsWith("classical:from-")) {
      const parts = fieldKey.split(":");
      const anchor = fieldKey.startsWith("classical:chandra:") ? "jr" : parts[1].replace("from-", "");
      const planetName = parts[2];
      const p = planets.find((row) => row.name === planetName);
      if (!p) return undefined;
      const isTransit = chartKey.startsWith("T");
      const varga = Number(chartKey.slice(1));

      const resolveAnchorFromSource = (
        srcAsc: DetailedPlanetPosition,
        srcPlanets: DetailedPlanetPosition[],
        wantMoon: boolean,
      ): number | undefined => {
        if (varga === 1) {
          return wantMoon
            ? srcPlanets.find((row) => row.name === "Moon")?.rasiIndex
            : srcAsc.rasiIndex;
        }
        const div = computeDivisionalChart(varga, srcAsc, srcPlanets);
        if (!wantMoon) return div.ascendantRasiIndex;
        return Object.values(div.rasiMap).flat().find((row) => row.name === "Moon")?.rasiIndex;
      };

      let anchorRasi: number | undefined;
      if (anchor === "jr" || anchor === "jl") {
        anchorRasi = resolveAnchorFromSource(chart.ascendant, chart.planets, anchor === "jr");
      } else if (anchor === "tr" || anchor === "tl") {
        const defaultCity = cityByKey(readAppSettings().defaultCityKey);
        const tChart = transitChart ?? computeTransitChart({
          date: targetDate,
          latitude: defaultCity.latitude,
          longitude: defaultCity.longitude,
          ayanamsha: chart.ayanamshaMode,
        });
        anchorRasi = resolveAnchorFromSource(tChart.ascendant, tChart.planets, anchor === "tr");
      } else if (anchor === "pr" || anchor === "pl") {
        const defaultCity = cityByKey(readAppSettings().defaultCityKey);
        const pChart = computeTransitChart({
          date: new Date(),
          latitude: defaultCity.latitude,
          longitude: defaultCity.longitude,
          ayanamsha: chart.ayanamshaMode,
        });
        anchorRasi = resolveAnchorFromSource(pChart.ascendant, pChart.planets, anchor === "pr");
      }

      if (anchorRasi === undefined) return undefined;
      return bhavaFromLagna(p.rasiIndex, anchorRasi);
    }

    // Helper predicates for classical strength, dignity, and associations
    const isOwn = (p: DetailedPlanetPosition) => Boolean(OWN_SIGNS_0[p.name]?.includes(p.rasiIndex));
    const isExalt = (p: DetailedPlanetPosition) => EXALTED_SIGN_0[p.name] === p.rasiIndex;
    const isDebil = (p: DetailedPlanetPosition) => DEBILITATION_SIGNS[p.name] === p.rasiIndex + 1;
    const NATURAL_MAITRI: Readonly<Record<string, { friends: readonly string[]; enemies: readonly string[] }>> = {
      Sun: { friends: ["Moon", "Mars", "Jupiter"], enemies: ["Venus", "Saturn"] },
      Moon: { friends: ["Sun", "Mercury"], enemies: [] },
      Mars: { friends: ["Sun", "Moon", "Jupiter"], enemies: ["Mercury"] },
      Mercury: { friends: ["Sun", "Venus"], enemies: ["Moon"] },
      Jupiter: { friends: ["Sun", "Moon", "Mars"], enemies: ["Mercury", "Venus"] },
      Venus: { friends: ["Mercury", "Saturn"], enemies: ["Sun", "Moon"] },
      Saturn: { friends: ["Mercury", "Venus"], enemies: ["Sun", "Moon", "Mars"] },
    };
    const getNaturalRelation = (p: DetailedPlanetPosition): -1 | 0 | 1 | null => {
      const rel = NATURAL_MAITRI[p.name];
      if (!rel) return null;
      const signLord = RASHI_LORDS[p.rasiIndex];
      if (signLord === p.name) return null; // Own sign
      if (rel.friends.includes(signLord)) return 1;
      if (rel.enemies.includes(signLord)) return -1;
      return 0;
    };
    const getPanchadhaRelation = (p: DetailedPlanetPosition): -2 | -1 | 0 | 1 | 2 | null => {
      const permanent = getNaturalRelation(p);
      if (permanent === null) return null;
      const signLord = RASHI_LORDS[p.rasiIndex];
      const lordPos = planets.find((row) => row.name === signLord);
      if (!lordPos) return null;
      const houseDiff = ((lordPos.rasiIndex - p.rasiIndex + 12) % 12) + 1;
      const temporary: -1 | 1 = [2, 3, 4, 10, 11, 12].includes(houseDiff) ? 1 : -1;
      return (permanent + temporary) as -2 | -1 | 0 | 1 | 2;
    };
    const matchesMaitriKey = (p: DetailedPlanetPosition, suffix: string): boolean => {
      if (suffix === "nat-friend") return getNaturalRelation(p) === 1;
      if (suffix === "nat-neutral") return getNaturalRelation(p) === 0;
      if (suffix === "nat-enemy") return getNaturalRelation(p) === -1;
      const pm = getPanchadhaRelation(p);
      if (pm === null) return false;
      if (suffix === "pm-friendly") return pm >= 1;
      if (suffix === "pm-gf") return pm === 2;
      if (suffix === "pm-friend") return pm === 1;
      if (suffix === "pm-neutral") return pm === 0;
      if (suffix === "pm-enemy") return pm === -1;
      if (suffix === "pm-ge") return pm === -2;
      return false;
    };
    const shadbalaRatio = (name: string) => chart.shadbala.find((r) => r.name === name)?.ratio;
    if (fieldKey.startsWith("classical:shadbala-lord-gt:")) {
      const h1 = Number(fieldKey.split(":")[2]);
      const lord1 = getHouseLord(h1, ascRasi);
      const r1 = shadbalaRatio(lord1);
      if (r1 === undefined) return undefined;
      const weaker: number[] = [];
      for (let h2 = 1; h2 <= 12; h2++) {
        if (h2 === h1) continue;
        const lord2 = getHouseLord(h2, ascRasi);
        if (lord2 === lord1) continue;
        const r2 = shadbalaRatio(lord2);
        if (r2 !== undefined && r1 > r2) weaker.push(h2);
      }
      return weaker;
    }
    const isStrongPlanet = (p: DetailedPlanetPosition) => {
      if (isDebil(p) || p.isCombust) return false;
      const r = shadbalaRatio(p.name);
      if (r !== undefined) return r >= 1 || isOwn(p) || isExalt(p);
      return isOwn(p) || isExalt(p) || [1, 4, 5, 7, 9, 10, 11].includes(bhavaFromLagna(p.rasiIndex, ascRasi));
    };
    const isWeakPlanet = (p: DetailedPlanetPosition) => {
      if (isDebil(p) || p.isCombust) return true;
      const r = shadbalaRatio(p.name);
      if (r !== undefined && r < 1 && !isOwn(p) && !isExalt(p)) return true;
      return [6, 8, 12].includes(bhavaFromLagna(p.rasiIndex, ascRasi)) && !isOwn(p) && !isExalt(p);
    };
    const aspectsHouseNum = (p: DetailedPlanetPosition, targetHouse: number) => {
      const h = bhavaFromLagna(p.rasiIndex, ascRasi);
      return (getFullGrahaAspects(p.name) ?? []).some((off) => ((h + off - 2) % 12) + 1 === targetHouse);
    };
    const arePlanetsAssociated = (a: DetailedPlanetPosition, b: DetailedPlanetPosition) => {
      if (a.name === b.name) return true;
      if (a.rasiIndex === b.rasiIndex) return true;
      const hA = bhavaFromLagna(a.rasiIndex, ascRasi);
      const hB = bhavaFromLagna(b.rasiIndex, ascRasi);
      if (aspectsHouseNum(a, hB) || aspectsHouseNum(b, hA)) return true;
      return RASHI_LORDS[b.rasiIndex] === a.name || RASHI_LORDS[a.rasiIndex] === b.name;
    };
    const isPlanetLinkedToHouse = (p: DetailedPlanetPosition, house: number) => {
      if (bhavaFromLagna(p.rasiIndex, ascRasi) === house || aspectsHouseNum(p, house)) return true;
      const lordName = getHouseLord(house, ascRasi);
      const lordPos = planets.find((row) => row.name === lordName);
      return lordPos ? arePlanetsAssociated(p, lordPos) : false;
    };

    if (fieldKey === "classical:dignity:planet-own") {
      return planets.filter(isOwn).map((p) => p.name);
    }
    if (fieldKey === "classical:dignity:planet-exalted") {
      return planets.filter(isExalt).map((p) => p.name);
    }
    if (fieldKey === "classical:dignity:planet-debilitated") {
      return planets.filter(isDebil).map((p) => p.name);
    }
    if (fieldKey === "classical:dignity:planet-combust") {
      return planets.filter((p) => Boolean(p.isCombust)).map((p) => p.name);
    }
    if (fieldKey === "classical:dignity:planet-retrograde") {
      return planets.filter((p) => Boolean(p.isRetrograde)).map((p) => p.name);
    }
    if (fieldKey.startsWith("classical:dignity:planet-")) {
      const suffix = fieldKey.slice("classical:dignity:planet-".length);
      return planets.filter((p) => matchesMaitriKey(p, suffix)).map((p) => p.name);
    }
    if (fieldKey.startsWith("classical:dignity:lord-")) {
      const suffix = fieldKey.slice("classical:dignity:lord-".length);
      if (["nat-friend", "nat-neutral", "nat-enemy", "pm-friendly", "pm-gf", "pm-friend", "pm-neutral", "pm-enemy", "pm-ge"].includes(suffix)) {
        const matched: number[] = [];
        for (let h = 1; h <= 12; h++) {
          const p = planets.find((row) => row.name === getHouseLord(h, ascRasi));
          if (p && matchesMaitriKey(p, suffix)) matched.push(h);
        }
        return matched;
      }
    }
    if (fieldKey === "classical:strength:planet-strong") {
      return planets.filter(isStrongPlanet).map((p) => p.name);
    }
    if (fieldKey === "classical:strength:planet-weak") {
      return planets.filter(isWeakPlanet).map((p) => p.name);
    }
    if (
      fieldKey === "classical:dignity:lord-own" ||
      fieldKey === "classical:dignity:lord-exalted" ||
      fieldKey === "classical:dignity:lord-debilitated" ||
      fieldKey === "classical:dignity:lord-combust" ||
      fieldKey === "classical:dignity:lord-retrograde" ||
      fieldKey === "classical:strength:lord-strong" ||
      fieldKey === "classical:strength:lord-weak"
    ) {
      const matched: number[] = [];
      for (let h = 1; h <= 12; h++) {
        const p = planets.find((row) => row.name === getHouseLord(h, ascRasi));
        if (!p) continue;
        const ok =
          fieldKey === "classical:dignity:lord-own" ? isOwn(p) :
          fieldKey === "classical:dignity:lord-exalted" ? isExalt(p) :
          fieldKey === "classical:dignity:lord-debilitated" ? isDebil(p) :
          fieldKey === "classical:dignity:lord-combust" ? Boolean(p.isCombust) :
          fieldKey === "classical:dignity:lord-retrograde" ? Boolean(p.isRetrograde) :
          fieldKey === "classical:strength:lord-strong" ? isStrongPlanet(p) :
          isWeakPlanet(p);
        if (ok) matched.push(h);
      }
      return matched;
    }

    if (fieldKey.startsWith("classical:nabhasa:") || fieldKey === "classical:malika:from-house") {
      const SEVEN = new Set(["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"]);
      const sevenPlanets = planets.filter((p) => SEVEN.has(p.name));
      const sevenRasis = new Set(sevenPlanets.map((p) => p.rasiIndex));
      const sevenHouses = sevenPlanets.map((p) => bhavaFromLagna(p.rasiIndex, ascRasi));
      const sevenHouseSet = new Set(sevenHouses);

      if (fieldKey === "classical:nabhasa:occupied-signs") {
        return sevenRasis.size;
      }
      if (fieldKey === "classical:nabhasa:modality") {
        const rasis = [...sevenRasis];
        if (rasis.length > 0 && rasis.every((r) => r % 3 === 0)) return "movable";
        if (rasis.length > 0 && rasis.every((r) => r % 3 === 1)) return "fixed";
        if (rasis.length > 0 && rasis.every((r) => r % 3 === 2)) return "common";
        return undefined;
      }
      if (fieldKey === "classical:malika:from-house") {
        const matched: number[] = [];
        for (let start = 1; start <= 12; start++) {
          const span = new Set(Array.from({ length: 7 }, (_, i) => ((start - 1 + i) % 12) + 1));
          if (sevenHouseSet.size === 7 && [...sevenHouseSet].every((h) => span.has(h))) {
            matched.push(start);
          }
        }
        return matched;
      }
      if (fieldKey === "classical:nabhasa:pattern") {
        const patterns: string[] = [];
        const allIn = (allowed: number[]) => {
          const set = new Set(allowed);
          return sevenHouses.every((h) => set.has(h));
        };
        const exactSet = (allowed: number[]) =>
          sevenHouseSet.size === allowed.length && allowed.every((h) => sevenHouseSet.has(h));
        const span7 = (start: number) => Array.from({ length: 7 }, (_, i) => ((start - 1 + i) % 12) + 1);

        if (allIn([1, 2, 3, 4])) patterns.push("yupa");
        if (allIn([4, 5, 6, 7])) patterns.push("ishu");
        if (allIn([7, 8, 9, 10])) patterns.push("sakti");
        if (allIn([10, 11, 12, 1])) patterns.push("danda");
        if (allIn(span7(1))) patterns.push("nav");
        if (allIn(span7(4))) patterns.push("kuta");
        if (allIn(span7(7))) patterns.push("chhatra");
        if (allIn(span7(10))) patterns.push("chapa");
        if ([2, 3, 5, 6, 8, 9, 11, 12].some((s) => allIn(span7(s)))) patterns.push("ardha-chandra");
        if (allIn([1, 3, 5, 7, 9, 11])) patterns.push("chakra");
        if (allIn([2, 4, 6, 8, 10, 12])) patterns.push("samudra");
        if (exactSet([1, 4]) || exactSet([4, 7]) || exactSet([7, 10]) || exactSet([10, 1])) patterns.push("gada");
        if (exactSet([1, 7])) patterns.push("sakata-nabhasa");
        if (exactSet([4, 10])) patterns.push("vihaga");
        const benefics = sevenPlanets.filter((p) => ["Jupiter", "Venus", "Mercury"].includes(p.name));
        const malefics = sevenPlanets.filter((p) => ["Sun", "Mars", "Saturn"].includes(p.name));
        if (
          benefics.every((p) => [1, 7].includes(bhavaFromLagna(p.rasiIndex, ascRasi))) &&
          malefics.every((p) => [4, 10].includes(bhavaFromLagna(p.rasiIndex, ascRasi)))
        ) {
          patterns.push("vajra");
        }
        if (
          malefics.every((p) => [1, 7].includes(bhavaFromLagna(p.rasiIndex, ascRasi))) &&
          benefics.every((p) => [4, 10].includes(bhavaFromLagna(p.rasiIndex, ascRasi)))
        ) {
          patterns.push("yava");
        }
        if (allIn([1, 5, 9])) patterns.push("sringhataka");
        if (allIn([2, 6, 10]) || allIn([3, 7, 11]) || allIn([4, 8, 12])) patterns.push("hala");
        if (exactSet([1, 4, 7, 10])) patterns.push("kamala");
        if (allIn([2, 5, 8, 11]) || allIn([3, 6, 9, 12])) patterns.push("vapee");
        return patterns;
      }
    }

    if (fieldKey === "classical:birth:day-night") {
      const sun = chart.planets.find((p) => p.name === "Sun");
      if (!sun) return undefined;
      const sunHouse = bhavaFromLagna(sun.rasiIndex, chart.ascendant.rasiIndex);
      return sunHouse >= 7 ? "day" : "night";
    }

    if (fieldKey === "classical:moon:paksha") {
      const sun = chart.planets.find((p) => p.name === "Sun");
      const moon = chart.planets.find((p) => p.name === "Moon");
      if (!sun || !moon) return undefined;
      const diff = ((moon.fullLongitude - sun.fullLongitude) % 360 + 360) % 360;
      const phases: string[] = [diff < 180 ? "waxing" : "waning"];
      if (diff >= 168 && diff <= 192) phases.push("full");
      return phases;
    }

    if (fieldKey === "classical:lagna:rashi") {
      return ascRasi + 1;
    }

    if (fieldKey === "classical:lagna:modality") {
      return ascRasi % 3 === 0 ? "movable" : ascRasi % 3 === 1 ? "fixed" : "common";
    }

    if (fieldKey === "classical:arudha:al-a12-conj") {
      const arudhaSign = (houseNum: number) => {
        const houseSign = (ascRasi + houseNum - 1) % 12;
        const lordName = getHouseLord(houseNum, ascRasi);
        const lordPos = planets.find((p) => p.name === lordName);
        if (!lordPos) return undefined;
        const dist = (lordPos.rasiIndex - houseSign + 12) % 12;
        let pada = (lordPos.rasiIndex + dist) % 12;
        if (pada === houseSign || pada === (houseSign + 6) % 12) {
          pada = (pada + 9) % 12;
        }
        return pada;
      };
      const alSign = arudhaSign(1);
      const a12Sign = arudhaSign(12);
      if (alSign === undefined || a12Sign === undefined) return undefined;
      const alLord = planets.find((p) => p.name === getHouseLord(1, alSign));
      const a12Lord = planets.find((p) => p.name === getHouseLord(1, a12Sign));
      return alLord && a12Lord && alLord.rasiIndex === a12Lord.rasiIndex ? "yes" : undefined;
    }

    if (fieldKey.startsWith("classical:planet-degree:")) {
      const pName = fieldKey.split(":")[2];
      const p = planets.find((row) => row.name === pName);
      if (!p) return undefined;
      return Math.floor(((p.fullLongitude % 30) + 30) % 30);
    }

    if (fieldKey.startsWith("classical:gulika:")) {
      const sun = chart.planets.find((row) => row.name === "Sun");
      if (!sun) return undefined;
      const vara = chart.birthPanchanga.vara.index % 7;
      const sunHouse = bhavaFromLagna(sun.rasiIndex, chart.ascendant.rasiIndex);
      const isDay = sunHouse >= 7;
      const yama = isDay ? [6, 5, 4, 3, 2, 1, 0][vara] : [2, 1, 0, 6, 5, 4, 3][vara];
      const gulikaLong = ((sun.fullLongitude + (isDay ? 0 : 180) + yama * 22.5) % 360 + 360) % 360;
      const gulikaRasi = Math.floor(gulikaLong / 30);
      const sub = fieldKey.split(":")[2];
      if (sub === "house") return bhavaFromLagna(gulikaRasi, ascRasi);
      if (sub === "conj-planet") return planets.filter((row) => row.rasiIndex === gulikaRasi).map((row) => row.name);
      if (sub === "conj-lord") {
        const lords: number[] = [];
        for (let h = 1; h <= 12; h++) {
          const lordPos = planets.find((row) => row.name === getHouseLord(h, ascRasi));
          if (lordPos && lordPos.rasiIndex === gulikaRasi) lords.push(h);
        }
        return lords;
      }
      return undefined;
    }

    if (fieldKey.startsWith("classical:varga-amsa:")) {
      const [, , kind, target] = fieldKey.split(":");
      const targetName = kind === "lord" ? getHouseLord(Number(target), ascRasi) : target;
      const p = planets.find((row) => row.name === targetName);
      if (!p) return undefined;
      const SHODASHAVARGAS = [1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60];
      let count = 0;
      for (const v of SHODASHAVARGAS) {
        const vPos = computeVargaPosition(p.fullLongitude, v);
        if (RASHI_LORDS[vPos.rasiIndex] === p.name || EXALTED_SIGN_0[p.name] === vPos.rasiIndex) {
          count += 1;
        }
      }
      const tiers: string[] = [];
      if (count >= 2) tiers.push("parijatamsa");
      if (count >= 3) tiers.push("uttamamsa");
      if (count >= 4) tiers.push("gopuramsa");
      if (count >= 5) tiers.push("simhasanamsa");
      if (count >= 6) tiers.push("parvatamsa");
      if (count >= 13) tiers.push("vaiseshikamsa");
      return tiers;
    }

    if (fieldKey.startsWith("classical:d60-amsa:")) {
      const [, , kind, target] = fieldKey.split(":");
      const targetName = kind === "lord" ? getHouseLord(Number(target), ascRasi) : target;
      const p = planets.find((row) => row.name === targetName);
      if (!p) return undefined;
      const degInSign = ((p.fullLongitude % 30) + 30) % 30;
      const rawIdx = Math.floor(degInSign * 2); // 0..59
      const isOddSign = p.rasiIndex % 2 === 0; // 0=Aries (1st, odd)
      const amsaIdx = isOddSign ? rawIdx : 59 - rawIdx;
      // Classical BPHS D60 cruel Shashtiamsa indices (0-based in odd signs)
      const CRUEL_D60 = new Set([0, 1, 7, 8, 9, 10, 11, 14, 15, 29, 30, 31, 32, 33, 34, 38, 39, 41, 42, 43, 47, 48, 50, 51, 54, 58]);
      const tags: string[] = [CRUEL_D60.has(amsaIdx) ? "cruel" : "benefic"];
      if (amsaIdx === 18) tags.push("mrudwamsa");
      if (amsaIdx === 47) tags.push("preta-puriha");
      return tags;
    }

    if (fieldKey.startsWith("classical:d9-lord:")) {
      const [, , prop, subj] = fieldKey.split(":");
      const subjName = subj.startsWith("L") ? getHouseLord(Number(subj.slice(1)), ascRasi) : subj;
      const p = planets.find((row) => row.name === subjName);
      if (!p) return undefined;
      const d9Rasi = computeVargaPosition(p.fullLongitude, 9).rasiIndex;
      const d9LordName = getHouseLord(1, d9Rasi);
      const d9Lord = planets.find((row) => row.name === d9LordName);
      if (!d9Lord) return undefined;
      if (prop === "house") return bhavaFromLagna(d9Lord.rasiIndex, ascRasi);
      if (prop === "dignity") {
        const res: string[] = [];
        if (isOwn(d9Lord)) res.push("own");
        if (isExalt(d9Lord)) res.push("exalted");
        if (isDebil(d9Lord)) res.push("debilitated");
        if (getNaturalRelation(d9Lord) === 1) res.push("friendly");
        return res;
      }
      if (prop === "conj-lord") {
        const lords: number[] = [];
        for (let h = 1; h <= 12; h++) {
          const lPos = planets.find((row) => row.name === getHouseLord(h, ascRasi));
          if (lPos && lPos.rasiIndex === d9Lord.rasiIndex) lords.push(h);
        }
        return lords;
      }
      return undefined;
    }

    if (fieldKey.startsWith("classical:papakartari:")) {
      const [, , kind, target] = fieldKey.split(":");
      const targetName = kind === "lord" ? getHouseLord(Number(target), ascRasi) : target;
      const p = planets.find((row) => row.name === targetName);
      if (!p) return undefined;
      const MALEFICS_SET = new Set(["Sun", "Mars", "Saturn", "Rahu", "Ketu"]);
      const prevRasi = (p.rasiIndex + 11) % 12;
      const nextRasi = (p.rasiIndex + 1) % 12;
      const hasPrev = planets.some((row) => MALEFICS_SET.has(row.name) && row.rasiIndex === prevRasi);
      const hasNext = planets.some((row) => MALEFICS_SET.has(row.name) && row.rasiIndex === nextRasi);
      return hasPrev && hasNext ? "yes" : undefined;
    }

    if (fieldKey.startsWith("classical:d9-sign:quality:")) {
      const subj = fieldKey.split(":")[3];
      const subjName = subj.startsWith("L") ? getHouseLord(Number(subj.slice(1)), ascRasi) : subj;
      const p = planets.find((row) => row.name === subjName);
      if (!p) return undefined;
      const d9Rasi = computeVargaPosition(p.fullLongitude, 9).rasiIndex;
      const d9SignLord = RASHI_LORDS[d9Rasi];
      const tags: string[] = [];
      tags.push(["Jupiter", "Venus", "Mercury", "Moon"].includes(d9SignLord) ? "benefic" : "cruel");
      tags.push(d9Rasi % 3 === 0 ? "movable" : d9Rasi % 3 === 1 ? "fixed" : "common");
      if (d9SignLord === p.name || EXALTED_SIGN_0[p.name] === d9Rasi || getNaturalRelation({ ...p, rasiIndex: d9Rasi } as DetailedPlanetPosition) === 1) {
        tags.push("own-exalted-friendly");
      }
      return tags;
    }

    if (fieldKey.startsWith("classical:count:")) {
      const metric = fieldKey.split(":")[2];
      const SEVEN = planets.filter((p) => ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"].includes(p.name));
      let count = 0;
      if (metric === "exalted-or-own-kendra") {
        count = SEVEN.filter((p) => (isOwn(p) || isExalt(p)) && [1, 4, 7, 10].includes(bhavaFromLagna(p.rasiIndex, ascRasi))).length;
      } else if (metric === "exalted") {
        count = SEVEN.filter((p) => isExalt(p)).length;
      } else if (metric === "digbala") {
        const DIGBALA_HOUSE: Record<string, number> = { Jupiter: 1, Mercury: 1, Moon: 4, Venus: 4, Saturn: 7, Sun: 10, Mars: 10 };
        count = SEVEN.filter((p) => DIGBALA_HOUSE[p.name] === bhavaFromLagna(p.rasiIndex, ascRasi)).length;
      }
      return Array.from({ length: count }, (_, i) => i + 1);
    }

    if (fieldKey === "classical:dynamic:debil-exalted-d9") {
      const ok = planets.some((p) => isDebil(p) && EXALTED_SIGN_0[p.name] === computeVargaPosition(p.fullLongitude, 9).rasiIndex);
      return ok ? "yes" : undefined;
    }

    if (fieldKey === "classical:dynamic:debil-retro-or-dispositor-kendra") {
      const moonRasi = planets.find((p) => p.name === "Moon")?.rasiIndex;
      const ok = planets.some((p) => {
        if (!isDebil(p)) return false;
        if (p.isRetrograde) return true;
        const disp = planets.find((row) => row.name === RASHI_LORDS[p.rasiIndex]);
        if (disp && ([1, 4, 7, 10].includes(bhavaFromLagna(disp.rasiIndex, ascRasi)) || (moonRasi !== undefined && [1, 4, 7, 10].includes(bhavaFromLagna(disp.rasiIndex, moonRasi))))) {
          return true;
        }
        return false;
      });
      return ok ? "yes" : undefined;
    }

    if (fieldKey === "classical:dynamic:exalted-d9-lord-kendra-trikona") {
      const l1 = planets.find((row) => row.name === getHouseLord(1, ascRasi));
      if (!l1 || !isStrongPlanet(l1)) return undefined;
      const ok = planets.some((p) => {
        if (!isExalt(p)) return false;
        const d9Lord = planets.find((row) => row.name === RASHI_LORDS[computeVargaPosition(p.fullLongitude, 9).rasiIndex]);
        if (!d9Lord) return false;
        const inKT = [1, 4, 5, 7, 9, 10].includes(bhavaFromLagna(d9Lord.rasiIndex, ascRasi));
        const wellPlaced = isOwn(d9Lord) || isExalt(d9Lord) || getNaturalRelation(d9Lord) === 1;
        return inKT && wellPlaced;
      });
      return ok ? "yes" : undefined;
    }

    if (fieldKey.startsWith("classical:chain:")) {
      const chain = fieldKey.split(":")[2];
      const l1 = planets.find((row) => row.name === getHouseLord(1, ascRasi));
      const l2 = planets.find((row) => row.name === getHouseLord(2, ascRasi));
      const l3 = planets.find((row) => row.name === getHouseLord(3, ascRasi));
      const l4 = planets.find((row) => row.name === getHouseLord(4, ascRasi));
      const l10 = planets.find((row) => row.name === getHouseLord(10, ascRasi));
      const moon = planets.find((row) => row.name === "Moon");

      if (chain === "pushkala" && l1 && moon) {
        const moonLord = planets.find((row) => row.name === RASHI_LORDS[moon.rasiIndex]);
        const lagnaOccupied = planets.some((row) => bhavaFromLagna(row.rasiIndex, ascRasi) === 1 && isStrongPlanet(row));
        if (moonLord && moonLord.rasiIndex === l1.rasiIndex && [1, 4, 7, 10].includes(bhavaFromLagna(moonLord.rasiIndex, ascRasi)) && aspectsHouseNum(moonLord, 1) && lagnaOccupied) {
          return "yes";
        }
        return undefined;
      }
      if (chain === "parijatha" && l1) {
        const disp1 = planets.find((row) => row.name === RASHI_LORDS[l1.rasiIndex]);
        const disp2 = disp1 ? planets.find((row) => row.name === RASHI_LORDS[disp1.rasiIndex]) : undefined;
        const d9Disp = disp1 ? planets.find((row) => row.name === RASHI_LORDS[computeVargaPosition(disp1.fullLongitude, 9).rasiIndex]) : undefined;
        const check = (p?: DetailedPlanetPosition) => p && ([1, 4, 5, 7, 9, 10].includes(bhavaFromLagna(p.rasiIndex, ascRasi)) || isOwn(p) || isExalt(p));
        return check(disp2) || check(d9Disp) ? "yes" : undefined;
      }
      if (chain === "swaveerya-2" && l1 && l2) {
        const d9LordL1 = planets.find((row) => row.name === RASHI_LORDS[computeVargaPosition(l1.fullLongitude, 9).rasiIndex]);
        const signLord = d9LordL1 ? planets.find((row) => row.name === RASHI_LORDS[d9LordL1.rasiIndex]) : undefined;
        if (signLord && isStrongPlanet(signLord) && ([1, 4, 5, 7, 9, 10].includes(bhavaFromLagna(signLord.rasiIndex, l2.rasiIndex)) || isOwn(signLord) || isExalt(signLord))) {
          return "yes";
        }
        return undefined;
      }
      if (chain === "anthya-dhana" && l1 && l2) {
        const hasBenefic = planets.some((row) => NATURAL_BENEFICS_SET.has(row.name) && row.rasiIndex === l1.rasiIndex && row.rasiIndex === l2.rasiIndex);
        const owner = planets.find((row) => row.name === RASHI_LORDS[l1.rasiIndex]);
        return hasBenefic && owner && isStrongPlanet(owner) && bhavaFromLagna(owner.rasiIndex, ascRasi) === 1 ? "yes" : undefined;
      }
      if (chain === "balya-dhana" && l1 && l2 && l10) {
        const d9LordL1 = planets.find((row) => row.name === RASHI_LORDS[computeVargaPosition(l1.fullLongitude, 9).rasiIndex]);
        if (l2.rasiIndex === l10.rasiIndex && [1, 4, 7, 10].includes(bhavaFromLagna(l2.rasiIndex, ascRasi)) && d9LordL1 && aspectsHouseNum(d9LordL1, bhavaFromLagna(l2.rasiIndex, ascRasi))) {
          return "yes";
        }
        return undefined;
      }
      if (chain === "yuddha-praveena" && l3) {
        const d9Lord1 = planets.find((row) => row.name === RASHI_LORDS[computeVargaPosition(l3.fullLongitude, 9).rasiIndex]);
        const d9Lord2 = d9Lord1 ? planets.find((row) => row.name === RASHI_LORDS[computeVargaPosition(d9Lord1.fullLongitude, 9).rasiIndex]) : undefined;
        return d9Lord2 && (isOwn(d9Lord2) || RASHI_LORDS[computeVargaPosition(d9Lord2.fullLongitude, 9).rasiIndex] === d9Lord2.name) ? "yes" : undefined;
      }
      if (chain === "matrunasa-2" && l4) {
        const d9Lord1 = planets.find((row) => row.name === RASHI_LORDS[computeVargaPosition(l4.fullLongitude, 9).rasiIndex]);
        const d9Lord2 = d9Lord1 ? planets.find((row) => row.name === RASHI_LORDS[computeVargaPosition(d9Lord1.fullLongitude, 9).rasiIndex]) : undefined;
        return d9Lord2 && [6, 8, 12].includes(bhavaFromLagna(d9Lord2.rasiIndex, ascRasi)) ? "yes" : undefined;
      }
      if (chain === "vahana-2" && l4 && isExalt(l4)) {
        const exaltLord = planets.find((row) => row.name === RASHI_LORDS[l4.rasiIndex]);
        return exaltLord && [1, 4, 5, 7, 9, 10].includes(bhavaFromLagna(exaltLord.rasiIndex, ascRasi)) ? "yes" : undefined;
      }
      return undefined;
    }

    if (fieldKey === "classical:house-benefic-influence") {
      const houses: number[] = [];
      for (let h = 1; h <= 12; h++) {
        const hasBenefic = planets.some(
          (p) =>
            NATURAL_BENEFICS_SET.has(p.name) &&
            !isDebil(p) &&
            !p.isCombust &&
            (bhavaFromLagna(p.rasiIndex, ascRasi) === h || aspectsHouseNum(p, h)),
        );
        if (hasBenefic) houses.push(h);
      }
      return houses;
    }

    if (fieldKey === "classical:house-malefics-2plus") {
      const NATURAL_MALEFICS_SET = new Set(["Sun", "Mars", "Saturn", "Rahu", "Ketu"]);
      const counts = new Map<number, number>();
      for (const p of planets) {
        if (!NATURAL_MALEFICS_SET.has(p.name)) continue;
        const h = bhavaFromLagna(p.rasiIndex, ascRasi);
        counts.set(h, (counts.get(h) ?? 0) + 1);
      }
      const houses: number[] = [];
      for (let h = 1; h <= 12; h++) {
        if ((counts.get(h) ?? 0) >= 2) houses.push(h);
      }
      return houses;
    }

    if (fieldKey === "classical:house-malefic-aspect") {
      const NATURAL_MALEFICS_SET = new Set(["Sun", "Mars", "Saturn", "Rahu", "Ketu"]);
      const houses: number[] = [];
      for (let h = 1; h <= 12; h++) {
        const hasMaleficAspect = planets.some(
          (p) => NATURAL_MALEFICS_SET.has(p.name) && aspectsHouseNum(p, h),
        );
        if (hasMaleficAspect) houses.push(h);
      }
      return houses;
    }

    if (fieldKey.startsWith("classical:planet-assoc:")) {
      const pName1 = fieldKey.split(":")[2];
      const p1 = planets.find((row) => row.name === pName1);
      if (!p1) return undefined;
      return planets.filter((p2) => p2.name !== pName1 && arePlanetsAssociated(p1, p2)).map((p2) => p2.name);
    }

    if (fieldKey.startsWith("classical:planet-conj:")) {
      const pName1 = fieldKey.split(":")[2];
      const p1 = planets.find((row) => row.name === pName1);
      if (!p1) return undefined;
      return planets.filter((p2) => p2.name !== pName1 && p2.rasiIndex === p1.rasiIndex).map((p2) => p2.name);
    }

    if (fieldKey.startsWith("classical:lord-conj-planet:")) {
      const h1 = Number(fieldKey.split(":")[2]);
      const lord1 = getHouseLord(h1, ascRasi);
      const p1 = planets.find((row) => row.name === lord1);
      if (!p1) return undefined;
      return planets.filter((p2) => p2.name !== lord1 && p2.rasiIndex === p1.rasiIndex).map((p2) => p2.name);
    }

    if (fieldKey.startsWith("classical:planet-conj-lord:")) {
      const pName1 = fieldKey.split(":")[2];
      const p1 = planets.find((row) => row.name === pName1);
      if (!p1) return undefined;
      const conjoinedLords: number[] = [];
      for (let h2 = 1; h2 <= 12; h2++) {
        const lord2 = getHouseLord(h2, ascRasi);
        const p2 = planets.find((row) => row.name === lord2);
        if (p2 && p2.name !== pName1 && p2.rasiIndex === p1.rasiIndex) conjoinedLords.push(h2);
      }
      return conjoinedLords;
    }

    if (fieldKey.startsWith("classical:planet-aspect:")) {
      const pName1 = fieldKey.split(":")[2];
      const p1 = planets.find((row) => row.name === pName1);
      if (!p1) return undefined;
      return planets
        .filter((p2) => p2.name !== pName1 && aspectsHouseNum(p1, bhavaFromLagna(p2.rasiIndex, ascRasi)))
        .map((p2) => p2.name);
    }

    if (fieldKey.startsWith("classical:planet-aspect-rashi:")) {
      const pName = fieldKey.split(":")[2];
      const p1 = planets.find((row) => row.name === pName);
      if (!p1) return undefined;
      return (getFullGrahaAspects(p1.name) ?? []).map((off) => ((p1.rasiIndex + off - 1) % 12) + 1);
    }

    if (fieldKey.startsWith("classical:lord-aspect-rashi:")) {
      const house1 = Number(fieldKey.split(":")[2]);
      const lord1 = getHouseLord(house1, ascRasi);
      const p1 = planets.find((row) => row.name === lord1);
      if (!p1) return undefined;
      return (getFullGrahaAspects(p1.name) ?? []).map((off) => ((p1.rasiIndex + off - 1) % 12) + 1);
    }

    if (fieldKey.startsWith("classical:planet-aspect-lord:")) {
      const pName1 = fieldKey.split(":")[2];
      const p1 = planets.find((row) => row.name === pName1);
      if (!p1) return undefined;
      const aspectedLords: number[] = [];
      for (let h2 = 1; h2 <= 12; h2++) {
        const lord2 = getHouseLord(h2, ascRasi);
        const p2 = planets.find((row) => row.name === lord2);
        if (p2 && p2.name !== pName1 && aspectsHouseNum(p1, bhavaFromLagna(p2.rasiIndex, ascRasi))) {
          aspectedLords.push(h2);
        }
      }
      return aspectedLords;
    }

    if (fieldKey.startsWith("classical:lord-aspect-planet:")) {
      const h1 = Number(fieldKey.split(":")[2]);
      const p1 = planets.find((row) => row.name === getHouseLord(h1, ascRasi));
      if (!p1) return undefined;
      return planets
        .filter((p2) => p2.name !== p1.name && aspectsHouseNum(p1, bhavaFromLagna(p2.rasiIndex, ascRasi)))
        .map((p2) => p2.name);
    }

    if (fieldKey.startsWith("classical:planet-house-assoc:")) {
      const pName1 = fieldKey.split(":")[2];
      const p1 = planets.find((row) => row.name === pName1);
      if (!p1) return undefined;
      const houses: number[] = [];
      for (let h = 1; h <= 12; h++) {
        if (isPlanetLinkedToHouse(p1, h)) houses.push(h);
      }
      return houses;
    }

    if (fieldKey.startsWith("classical:lord-house-assoc:")) {
      const h1 = Number(fieldKey.split(":")[2]);
      const p1 = planets.find((row) => row.name === getHouseLord(h1, ascRasi));
      if (!p1) return undefined;
      const houses: number[] = [];
      for (let h2 = 1; h2 <= 12; h2++) {
        if (isPlanetLinkedToHouse(p1, h2)) houses.push(h2);
      }
      return houses;
    }

    if (fieldKey.startsWith("classical:lord-fav-assoc:") || fieldKey.startsWith("classical:lord-adv-assoc:")) {
      const isFav = fieldKey.startsWith("classical:lord-fav-assoc:");
      const h1 = Number(fieldKey.split(":")[2]);
      const p1 = planets.find((row) => row.name === getHouseLord(h1, ascRasi));
      if (!p1) return undefined;
      const matched: number[] = [];
      for (let h2 = 1; h2 <= 12; h2++) {
        if (h2 === h1) continue;
        const p2 = planets.find((row) => row.name === getHouseLord(h2, ascRasi));
        if (!p2) continue;
        const assoc = arePlanetsAssociated(p1, p2);
        if (isFav) {
          if (assoc && !isDebil(p1) && !isDebil(p2) && !p1.isCombust && !p2.isCombust) matched.push(h2);
        } else {
          const dusthanaSwap = bhavaFromLagna(p1.rasiIndex, ascRasi) === h2 || bhavaFromLagna(p2.rasiIndex, ascRasi) === h1;
          const afflicted = isWeakPlanet(p1) || isWeakPlanet(p2) || [6, 8, 12].includes(h1) || [6, 8, 12].includes(h2);
          if ((assoc || dusthanaSwap) && afflicted) matched.push(h2);
        }
      }
      return matched;
    }

    return undefined;
  };
}

function toBhavaPlanets(planets: DetailedPlanetPosition[], isDivisional = false) {
  return planets.map((p) => ({
    name: p.name,
    longitude: isDivisional ? p.rasiIndex * 30 + p.degInRasi : p.fullLongitude,
    isRetrograde: isDivisional ? false : p.isRetrograde,
    isCombust: isDivisional ? false : p.isCombust,
    dignity: p.dignity,
  }));
}

function createChartEvaluatorLookup(
  chart: JatakaCalculationResult,
  transitChart?: TransitCalculationResult | null,
) {
  const cache = new Map<CustomChartKey, ReturnType<typeof createBhavaEvaluator> | undefined>();
  return (chartKey: CustomChartKey) => {
    if (cache.has(chartKey)) return cache.get(chartKey);
    const isTransit = chartKey.startsWith("T");
    const varga = Number(chartKey.slice(1));
    let evaluator: ReturnType<typeof createBhavaEvaluator> | undefined;

    if (!isTransit) {
      if (varga === 1) {
        evaluator = createBhavaEvaluator(toBhavaPlanets(chart.planets), chart.ascendant.rasiIndex);
      } else {
        const div = computeDivisionalChart(varga, chart.ascendant, chart.planets);
        const divPlanets = Object.values(div.rasiMap).flat();
        evaluator = createBhavaEvaluator(toBhavaPlanets(divPlanets, true), div.ascendantRasiIndex);
      }
    } else if (transitChart) {
      if (varga === 1) {
        evaluator = createBhavaEvaluator(toBhavaPlanets(transitChart.planets), chart.ascendant.rasiIndex);
      } else {
        const div = computeDivisionalChart(varga, chart.ascendant, transitChart.planets);
        const divPlanets = Object.values(div.rasiMap).flat();
        evaluator = createBhavaEvaluator(toBhavaPlanets(divPlanets, true), div.ascendantRasiIndex);
      }
    }

    cache.set(chartKey, evaluator);
    return evaluator;
  };
}

function describeBhavaActual(
  rule: BhavaRule,
  chart: JatakaCalculationResult,
  lagnaRashiIndex: number,
  issues: string[],
  planetNaming?: NamingLanguageMode,
  rashiNaming?: NamingLanguageMode,
): string {
  const planetByName = new Map(chart.planets.map((p) => [p.name, p]));
  const houseOf = (rasiIdx: number) => bhavaFromLagna(rasiIdx, lagnaRashiIndex);
  const rashiNameOf = (rasiIdx: number) => formatRashiName(rasiIdx, rashiNaming);
  const pName = (name: string) => formatPlanetName(name, planetNaming);

  if (rule.kind === "placement" || rule.kind === "rashi") {
    if (rule.target === "Benefics" || rule.target === "Malefics") {
      const names = rule.target === "Benefics" ? ["Jupiter", "Venus"] : ["Sun", "Mars", "Saturn", "Rahu", "Ketu"];
      const summary = names
        .map((n) => {
          const p = planetByName.get(n);
          return p ? `${pName(n)}: H${houseOf(p.rasiIndex)}` : null;
        })
        .filter(Boolean)
        .join(", ");
      return issues.length === 0 ? `Chart placements: ${summary}.` : `${issues.join("; ")} (${summary}).`;
    }
    const p = rule.target ? planetByName.get(rule.target) : undefined;
    if (p) {
      const actual = `${pName(p.name)} is in House ${houseOf(p.rasiIndex)} (${rashiNameOf(p.rasiIndex)}).`;
      return issues.length === 0 ? actual : `${actual} ${issues.join("; ")}`;
    }
  }

  if (rule.kind === "lord_placement" || rule.kind === "lord_rashi") {
    const lordNum = Number(rule.target);
    const lordName = getHouseLord(lordNum, lagnaRashiIndex);
    const p = planetByName.get(lordName);
    if (p) {
      const actual = `${formatLordName(lordNum)} (${pName(lordName)}) is in House ${houseOf(p.rasiIndex)} (${rashiNameOf(p.rasiIndex)}).`;
      return issues.length === 0 ? actual : `${actual} ${issues.join("; ")}`;
    }
  }

  if (rule.kind === "aspect") {
    const p = rule.target && rule.target !== "Benefics" && rule.target !== "Malefics"
      ? planetByName.get(rule.target)
      : undefined;
    if (p) {
      const h = houseOf(p.rasiIndex);
      const aspects = (getFullGrahaAspects(p.name) ?? []).map((offset) => ((h + offset - 2) % 12) + 1);
      const actual = `${pName(p.name)} (House ${h}) aspects Houses ${aspects.join(", ")}.`;
      return issues.length === 0 ? actual : `${actual} ${issues.join("; ")}`;
    }
  }

  if (rule.kind === "lord_aspect") {
    const lordNum = Number(rule.target);
    if (!Number.isNaN(lordNum)) {
      const lordName = getHouseLord(lordNum, lagnaRashiIndex);
      const p = planetByName.get(lordName);
      if (p) {
        const h = houseOf(p.rasiIndex);
        const aspects = (getFullGrahaAspects(p.name) ?? []).map((offset) => ((h + offset - 2) % 12) + 1);
        const actual = `${formatLordName(lordNum)} ${pName(lordName)} (House ${h}) aspects Houses ${aspects.join(", ")}.`;
        return issues.length === 0 ? actual : `${actual} ${issues.join("; ")}`;
      }
    }
  }

  if (rule.kind === "conjunction" || rule.kind === "lord_conjunction") {
    const planetName = rule.kind === "lord_conjunction"
      ? getHouseLord(Number(rule.target), lagnaRashiIndex)
      : rule.target;
    const p = planetName ? planetByName.get(planetName) : undefined;
    if (p) {
      const withPlanets = chart.planets
        .filter((other) => other.name !== p.name && other.rasiIndex === p.rasiIndex)
        .map((o) => pName(o.name));
      const actual = withPlanets.length > 0
        ? `${pName(p.name)} is in ${rashiNameOf(p.rasiIndex)} with ${withPlanets.join(", ")}.`
        : `${pName(p.name)} is alone in ${rashiNameOf(p.rasiIndex)}.`;
      return issues.length === 0 ? actual : `${actual} ${issues.join("; ")}`;
    }
  }

  return issues.length === 0 ? "Condition satisfied in chart." : issues.join("; ");
}

export function evaluateJatakaConditions(
  chart: JatakaCalculationResult,
  conditions: FinderConditions,
  customRules: FinderCustomRule[],
  topicId: string,
  naming?: { planetNaming?: NamingLanguageMode; rashiNaming?: NamingLanguageMode },
  extendedFlags?: ExtendedConditionFlags,
  transitChart?: TransitCalculationResult | null,
  targetDate?: Date,
): JatakaAnalysisResult {
  const items: JatakaAnalysisItem[] = [];
  const effectiveDate = targetDate ?? new Date();
  const panchangaValues = chartPanchangaValues(chart, effectiveDate);
  const lagnaRashiIndex = chart.ascendant.rasiIndex;

  // 0. Extended Conditions (Special Yogas/Doshas, D9, Shadbala, Ashtakavarga, Transit, Dasha)
  if (extendedFlags) {
    items.push(
      ...evaluateExtendedConditions({
        chart,
        transitChart,
        targetDate: targetDate ?? new Date(),
        flags: extendedFlags,
        planetNaming: naming?.planetNaming,
        rashiNaming: naming?.rashiNaming,
      }),
    );
  }

  // 1. Birth Panchanga Conditions
  for (const { key, label } of JATAKA_PANCHANGA_CONDITIONS) {
    if (!conditions[key]) continue;
    const allowed = conditions.options[key as keyof typeof FINDER_OPTIONS] ?? [];
    const allowedLabels = allowed
      .map((val) => FINDER_OPTIONS[key as keyof typeof FINDER_OPTIONS]?.find((o) => o.key === val)?.label ?? String(val));
    const allowedSummary = allowedLabels.length > 4
      ? `${allowedLabels.slice(0, 4).join(", ")} (+${allowedLabels.length - 4} more)`
      : allowedLabels.join(", ");
    const actualValue = panchangaValues[key];
    const actualOption = FINDER_OPTIONS[key as keyof typeof FINDER_OPTIONS]?.find((o) => o.key === actualValue);
    const actualLabel = actualOption?.label ?? String(actualValue);
    const passed = allowed.includes(actualValue as never);

    items.push({
      id: `panchanga-${key}`,
      category: "panchanga",
      categoryLabel: "Birth Panchanga",
      title: `${label}: ${allowedSummary || "None selected"}`,
      detail: passed
        ? `Birth ${label} is ${actualLabel} (matched).`
        : `Birth ${label} is ${actualLabel} (not in allowed list).`,
      status: passed ? "pass" : "fail",
    });
  }

  // 2. Bhava Rules
  const planetsForBhava = toBhavaPlanets(chart.planets);

  for (const group of BHAVA_RULE_GROUPS) {
    for (const rule of group.rules) {
      const selection = conditions.bhavaRules[rule.key];
      if (!selection?.enabled || !selection.houses.length) continue;

      const evaluator = compileBhavaRules({ [rule.key]: selection });
      const issues = evaluator(planetsForBhava, lagnaRashiIndex);
      const passed = issues.length === 0;
      const fullTitle = bhavaRuleLabels({ [rule.key]: selection })[0] ?? rule.label;

      items.push({
        id: `bhava-${rule.key}`,
        category: group.category,
        categoryLabel: CATEGORY_LABELS[group.category],
        title: fullTitle,
        detail: describeBhavaActual(rule, chart, lagnaRashiIndex, issues, naming?.planetNaming, naming?.rashiNaming),
        status: passed ? "pass" : "fail",
      });
    }
  }

  // 3. Custom Rules for this Topic (or rules with no specific topic filter)
  const getChartEvaluator = createChartEvaluatorLookup(chart, transitChart);
  const getScopedValue = createChartScopedValueLookup(chart, effectiveDate, transitChart);
  const bhavaEvaluator = getChartEvaluator("D1");
  const topicCustomRules = customRules.filter(
    (r) =>
      (r.events.length === 0 || r.events.includes(topicId as SunriseEvent)) &&
      (extendedFlags?.customRuleIds === undefined || extendedFlags.customRuleIds.includes(r.id)),
  );

  const getVedhaNoteForRule = (rule: FinderCustomRule): string | null => {
    const tChart = transitChart ?? computeTransitChart({
      date: effectiveDate,
      latitude: cityByKey(readAppSettings().defaultCityKey).latitude,
      longitude: cityByKey(readAppSettings().defaultCityKey).longitude,
      ayanamsha: chart.ayanamshaMode,
    });
    const transitMap: TransitRashiMap = Object.fromEntries(
      tChart.planets.map((p) => [p.name as PlanetId, p.rasiIndex]),
    );
    for (const group of rule.groups) {
      for (const clause of group.clauses) {
        if (clause.field.startsWith("xchart:T1:D1:from-ch:") && !clause.negate) {
          const planetId = clause.field.slice("xchart:T1:D1:from-ch:".length) as PlanetId;
          const tPlanet = tChart.planets.find((p) => p.name === planetId);
          if (!tPlanet) continue;
          const houseFromMoon = bhavaFromLagna(tPlanet.rasiIndex, chart.moonPosition.rasiIndex);
          const vedha = calculateVedha(planetId, houseFromMoon, transitMap, chart.moonPosition.rasiIndex);
          if (vedha.hasVedha && !vedha.isVama) {
            return `Vedha by ${vedha.obstructingPlanets.join(", ")} (Auspicious result obstructed)`;
          }
          if (vedha.hasVedha && vedha.isVama) {
            return `Vama Vedha (Vipareeta Vedha) by ${vedha.obstructingPlanets.join(", ")} (Inauspicious result neutralized)`;
          }
          return "No Vedha";
        }
        if (clause.field.startsWith("classical:transit:vedha:") && !clause.negate) {
          const planetId = clause.field.slice("classical:transit:vedha:".length) as PlanetId;
          const tPlanet = tChart.planets.find((p) => p.name === planetId);
          if (!tPlanet) continue;
          const houseFromMoon = bhavaFromLagna(tPlanet.rasiIndex, chart.moonPosition.rasiIndex);
          const vedha = calculateVedha(planetId, houseFromMoon, transitMap, chart.moonPosition.rasiIndex);
          if (vedha.hasVedha) {
            return `${vedha.text} (Transit H${houseFromMoon} from Chandra)`;
          }
        }
      }
    }
    return null;
  };

  for (const rule of topicCustomRules) {
    const result = evaluateCustomRule(rule, panchangaValues, bhavaEvaluator, getChartEvaluator, getScopedValue);
    const passed = result.status === true;
    const matchedClauses = rule.groups.flatMap((group, gIndex) =>
      group.clauses
        .filter((_, cIndex) => result.groups[gIndex]?.results[cIndex]?.status === true)
        .map((clause) => customClauseLabel(clause)),
    );
    const failedClauses = rule.groups.flatMap((group, gIndex) =>
      group.clauses
        .filter((_, cIndex) => result.groups[gIndex]?.results[cIndex]?.status !== true)
        .map((clause) => customClauseLabel(clause)),
    );

    const vedhaNote = passed ? getVedhaNoteForRule(rule) : null;
    const baseDetail = passed
      ? matchedClauses.length > 0
        ? `Matched: ${matchedClauses.slice(0, 2).join(", ")}${matchedClauses.length > 2 ? ` (+${matchedClauses.length - 2} more)` : ""}`
        : "All custom rule groups satisfied."
      : failedClauses.length > 0
        ? `Not met: ${failedClauses.slice(0, 2).join(", ")}${failedClauses.length > 2 ? ` (+${failedClauses.length - 2} more)` : ""}`
        : "Custom condition not satisfied.";

    const detailWithVedha = vedhaNote ? `${baseDetail} · ${vedhaNote}` : baseDetail;

    items.push({
      id: `custom-${rule.id}`,
      category: "custom",
      categoryLabel: "Custom Condition",
      title: rule.name,
      detail: rule.note ? `${detailWithVedha} [Ref: ${rule.note}]` : detailWithVedha,
      status: passed ? "pass" : "fail",
    });
  }

  const passedCount = items.filter((item) => item.status === "pass").length;
  const totalCount = items.length;
  return {
    items,
    passedCount,
    failedCount: totalCount - passedCount,
    totalCount,
  };
}

export function previewJatakaCustomRule(
  rule: FinderCustomRule,
  chart: JatakaCalculationResult,
  transitChart?: TransitCalculationResult | null,
  targetDate = new Date(),
) {
  const getChartEvaluator = createChartEvaluatorLookup(chart, transitChart);
  const getScopedValue = createChartScopedValueLookup(chart, targetDate, transitChart);
  return evaluateCustomRule(
    rule,
    chartPanchangaValues(chart, targetDate),
    getChartEvaluator("D1"),
    getChartEvaluator,
    getScopedValue,
  );
}

// ----------------------------------------------------------------------------
// Backup, Restore & Reset
// ----------------------------------------------------------------------------

export interface JatakaAnalyzerBackup {
  appName: string;
  version: string;
  type: "jataka-analyzer-backup";
  exportedAt: string;
  topics: AnalyzerTopic[];
  profilesByTopic: Record<string, FinderProfile[]>;
  activeProfileByTopic: Record<string, string>;
  conditionsByTopicProfile: Record<string, AnalyzerConditionOverrides>;
  customRules: FinderCustomRule[];
}

export function createJatakaAnalyzerBackup(): JatakaAnalyzerBackup {
  const topics = readAnalyzerTopics();
  const profilesByTopic: Record<string, FinderProfile[]> = {};
  const activeProfileByTopic: Record<string, string> = {};
  const conditionsByTopicProfile: Record<string, AnalyzerConditionOverrides> = {};

  for (const topic of topics) {
    const topicProfiles = readAnalyzerProfiles(topic.id);
    profilesByTopic[topic.id] = topicProfiles;
    activeProfileByTopic[topic.id] = readAnalyzerActiveProfileId(topic.id);
    for (const profile of topicProfiles) {
      conditionsByTopicProfile[`${topic.id}:${profile.id}`] = readAnalyzerOverrides(topic.id, profile.id);
    }
  }

  return {
    appName: "e-Jataka",
    version: "1.0",
    type: "jataka-analyzer-backup",
    exportedAt: new Date().toISOString(),
    topics,
    profilesByTopic,
    activeProfileByTopic,
    conditionsByTopicProfile,
    customRules: readAnalyzerCustomRules(),
  };
}

export function restoreJatakaAnalyzerBackup(input: unknown): { topicsCount: number } {
  const parsed = typeof input === "string" ? JSON.parse(input) : input;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid Jataka Analyzer backup file.");
  }
  const data = parsed as Partial<JatakaAnalyzerBackup>;
  if (!Array.isArray(data.topics) || data.topics.length === 0) {
    throw new Error("Invalid Jataka Analyzer backup: No topics found.");
  }
  const validTopics = data.topics.filter(
    (t): t is AnalyzerTopic =>
      Boolean(t && typeof t === "object" && typeof t.id === "string" && t.id && typeof t.label === "string" && t.label.trim()),
  );
  if (validTopics.length === 0) {
    throw new Error("Invalid Jataka Analyzer backup: Topics list is empty or invalid.");
  }

  writeAnalyzerTopics(validTopics);

  for (const topic of validTopics) {
    const incomingProfiles = data.profilesByTopic?.[topic.id];
    const validProfiles = Array.isArray(incomingProfiles)
      ? incomingProfiles.filter(
        (p): p is FinderProfile =>
          Boolean(p && typeof p === "object" && typeof p.id === "string" && p.id && typeof p.label === "string" && p.label.trim()),
      )
      : [];
    const profiles = ensureDefaultProfile(validProfiles);
    writeAnalyzerProfiles(topic.id, profiles);

    const activeId = data.activeProfileByTopic?.[topic.id];
    if (typeof activeId === "string" && profiles.some((p) => p.id === activeId)) {
      writeAnalyzerActiveProfileId(topic.id, activeId);
    } else {
      writeAnalyzerActiveProfileId(topic.id, profiles[0].id);
    }

    for (const profile of profiles) {
      const cond = data.conditionsByTopicProfile?.[`${topic.id}:${profile.id}`];
      if (cond && typeof cond === "object" && !Array.isArray(cond)) {
        saveAnalyzerOverrides(
          topic.id,
          {
            ...cond,
            bhavaRules: cond.bhavaRules ? normalizeBhavaSelections(cond.bhavaRules) : {},
          },
          profile.id,
        );
      }
    }
  }

  if (isCustomRuleList(data.customRules)) {
    writeAnalyzerCustomRules(data.customRules);
  }

  return { topicsCount: validTopics.length };
}

export function resetJatakaAnalyzerSettings() {
  const existingTopics = readAnalyzerTopics();
  for (const topic of existingTopics) {
    const profiles = readAnalyzerProfiles(topic.id);
    for (const profile of profiles) {
      removeAnalyzerProfileOverrides(topic.id, profile.id);
    }
    localStorage.removeItem(`${PROFILES_KEY_PREFIX}${topic.id}`);
    localStorage.removeItem(`${ACTIVE_PROFILE_KEY_PREFIX}${topic.id}`);
  }
  try {
    restoreJatakaAnalyzerBackup(defaultJatakaAnalyzerBackup);
    return;
  } catch { /* fallback below */ }
  writeAnalyzerTopics(DEFAULT_ANALYZER_TOPICS);
  writeAnalyzerProfiles("general", [{ id: "default", label: "Default" }]);
  writeAnalyzerActiveProfileId("general", "default");
  saveAnalyzerOverrides("general", defaultAnalyzerOverrides(), "default");
  writeAnalyzerCustomRules(starterCustomRules());
}

export const SUTRA_PRESET_TEMPLATES = [
  { label: "Lagna (H1 · Surya)", subject: "Lagna", house: 1, karaka: "Sun" },
  { label: "Dhana (H2 · Guru)", subject: "Dhana", house: 2, karaka: "Jupiter" },
  { label: "Vidya (H4 · Budha)", subject: "Vidya", house: 4, karaka: "Mercury" },
  { label: "Santana (H5 · Guru)", subject: "Santana", house: 5, karaka: "Jupiter" },
  { label: "Kalatra (H7 · Sukra)", subject: "Kalatra", house: 7, karaka: "Venus" },
  { label: "Bhagya (H9 · Guru)", subject: "Bhagya", house: 9, karaka: "Jupiter" },
  { label: "Udyoga (H10 · Shani)", subject: "Udyoga", house: 10, karaka: "Saturn" },
] as const;

const MALEFIC_PLANETS_FOR_SUTRA = ["Saturn", "Mars", "Rahu", "Ketu", "Sun"] as const;
const COMBUST_PLANET_INDEX: Readonly<Record<string, number>> = {
  Mars: 3,
  Mercury: 4,
  Jupiter: 5,
  Venus: 6,
  Saturn: 7,
};

const VARGAS_BY_HOUSE: Readonly<Record<number, "D2" | "D4" | "D7" | "D9" | "D10">> = {
  2: "D2",
  4: "D4",
  5: "D7",
  7: "D9",
  10: "D10",
};

export function filterAnalyzerRulesForProfile(
  allRules: readonly FinderCustomRule[],
  topicId: string,
  profileId: string,
  selectedRuleIds?: readonly string[],
): FinderCustomRule[] {
  const targetKey = `${topicId}:${profileId}`;
  const selectedSet = selectedRuleIds ? new Set(selectedRuleIds) : null;
  return allRules.filter((r) => {
    if (r.profileKey) return r.profileKey === targetKey;
    const matchesTopic = r.events.length === 0 || r.events.includes(topicId as SunriseEvent);
    if (!matchesTopic) return false;
    return !selectedSet || selectedSet.has(r.id);
  });
}

export function mergeAnalyzerRulesForProfile(
  allRules: readonly FinderCustomRule[],
  updatedProfileRules: readonly FinderCustomRule[],
  topicId: string,
  profileId: string,
  selectedRuleIds?: readonly string[],
): FinderCustomRule[] {
  const targetKey = `${topicId}:${profileId}`;
  const visiblePrevIds = new Set(
    filterAnalyzerRulesForProfile(allRules, topicId, profileId, selectedRuleIds).map((r) => r.id),
  );
  const remaining = allRules.filter((r) => !visiblePrevIds.has(r.id));
  const taggedUpdated = updatedProfileRules.map((r) => ({
    ...r,
    profileKey: targetKey,
    events: r.events.length === 0
      ? [topicId as SunriseEvent]
      : r.events.includes(topicId as SunriseEvent)
        ? r.events
        : [...r.events, topicId as SunriseEvent],
  }));
  return [...remaining, ...taggedUpdated];
}

export function generate3PillarSutra(opts: {
  subjectName: string;
  house: number;
  karaka: string;
  topicId: string;
  profileId?: string;
  maitriMode: "panchadha" | "natural";
  includeCombust: boolean;
  includePositiveStrength?: boolean;
  includeBhavatBhavamVarga?: boolean;
  includeDashaGochara?: boolean;
}): {
  rules: FinderCustomRule[];
  headers: { id: string; title: string; level: 1 | 2 | 3 | 4 }[];
  order: string[];
} {
  const subj = opts.subjectName.trim() || `House ${opts.house}`;
  const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const karakaLabel = formatPlanetName(opts.karaka, "sanskrit");
  const lordShort = `L${opts.house}`;
  const ev = opts.topicId as SunriseEvent;
  const profileKey = opts.profileId ? `${opts.topicId}:${opts.profileId}` : undefined;

  const mkRule = (
    idx: number,
    name: string,
    clauses: CustomClause[],
    mode: "all" | "any" = "all",
  ): FinderCustomRule => ({
    id: `sutra-${stamp}-${idx}`,
    name,
    events: [ev],
    ...(profileKey ? { profileKey } : {}),
    groups: [{ mode, clauses }],
  });

  const h1Id = `header:sutra-${stamp}-sthaana`;
  const h2Id = `header:sutra-${stamp}-karaka`;
  const h3Id = `header:sutra-${stamp}-adhipatya`;

  const headers: { id: string; title: string; level: 1 | 2 | 3 | 4 }[] = [
    { id: h1Id, title: `${subj.toUpperCase()} STHAANA BALAM (HOUSE ${opts.house})`, level: 1 },
    { id: h2Id, title: `${subj.toUpperCase()} KARAKA BALAM (${karakaLabel.toUpperCase()})`, level: 1 },
    { id: h3Id, title: `${subj.toUpperCase()} ADHIPATYA BALAM (${lordShort})`, level: 1 },
  ];

  // Pillar 1: Sthaana Balam
  const sthaanaRules: FinderCustomRule[] = [
    mkRule(1, `${subj}: No Malefics in H${opts.house}`, [
      { field: "bhava:placement:Malefics:exclude", value: opts.house, negate: false },
    ]),
    mkRule(2, `${subj}: No Malefic Aspect on H${opts.house}`, [
      { field: "bhava:aspect:Malefics:exclude", value: opts.house, negate: false },
    ]),
    ...(opts.includePositiveStrength
      ? [
          mkRule(101, `${subj}: Benefic Influence on H${opts.house}`, [
            { field: "classical:house-benefic-influence", value: opts.house, negate: false },
          ]),
        ]
      : []),
  ];

  // Pillar 2: Karaka Balam
  const karakaMalefics = MALEFIC_PLANETS_FOR_SUTRA.filter((p) => p !== opts.karaka);
  const karakaRules: FinderCustomRule[] = [
    mkRule(3, `${subj}: ${karakaLabel} Not Debilitated`, [
      { field: "classical:dignity:planet-debilitated", value: opts.karaka, negate: true },
    ]),
    ...(opts.includeCombust && COMBUST_PLANET_INDEX[opts.karaka]
      ? [
          mkRule(4, `${subj}: ${karakaLabel} Not Combust`, [
            { field: "bhava:avastha:planet:combust", value: COMBUST_PLANET_INDEX[opts.karaka], negate: false },
          ]),
        ]
      : []),
    mkRule(5, `${subj}: ${karakaLabel} Not in 6, 8, 12`, [
      { field: `bhava:placement:${opts.karaka}:exclude`, value: 6, negate: false },
      { field: `bhava:placement:${opts.karaka}:exclude`, value: 8, negate: false },
      { field: `bhava:placement:${opts.karaka}:exclude`, value: 12, negate: false },
    ]),
    mkRule(
      6,
      `${subj}: ${karakaLabel} Not with Malefics`,
      karakaMalefics.map((m) => ({ field: `classical:planet-conj:${opts.karaka}`, value: m, negate: true })),
    ),
    mkRule(
      7,
      `${subj}: ${karakaLabel} Not Aspected by Malefics`,
      karakaMalefics.map((m) => ({ field: `classical:planet-aspect:${m}`, value: opts.karaka, negate: true })),
    ),
    mkRule(
      8,
      `${subj}: ${karakaLabel} Not in Enemy Sign`,
      opts.maitriMode === "panchadha"
        ? [
            { field: "classical:dignity:planet-pm-enemy", value: opts.karaka, negate: true },
            { field: "classical:dignity:planet-pm-ge", value: opts.karaka, negate: true },
          ]
        : [{ field: "classical:dignity:planet-nat-enemy", value: opts.karaka, negate: true }],
    ),
    ...(opts.includePositiveStrength
      ? [
          mkRule(
            102,
            `${subj}: ${karakaLabel} in Kendra / Trikona`,
            [1, 4, 5, 7, 9, 10].map((h) => ({ field: `bhava:placement:${opts.karaka}:require`, value: h, negate: false })),
            "any",
          ),
          mkRule(
            103,
            `${subj}: ${karakaLabel} Exalted / Own / Friend`,
            [
              { field: "classical:dignity:planet-exalted", value: opts.karaka, negate: false },
              { field: "classical:dignity:planet-own", value: opts.karaka, negate: false },
              {
                field: opts.maitriMode === "panchadha" ? "classical:dignity:planet-pm-friendly" : "classical:dignity:planet-nat-friend",
                value: opts.karaka,
                negate: false,
              },
            ],
            "any",
          ),
        ]
      : []),
  ];

  // Pillar 3: Adhipatya Balam
  const lordRules: FinderCustomRule[] = [
    mkRule(9, `${subj}: ${lordShort} Not Debilitated`, [
      { field: "classical:dignity:lord-debilitated", value: opts.house, negate: true },
    ]),
    ...(opts.includeCombust
      ? [
          mkRule(10, `${subj}: ${lordShort} Not Combust`, [
            { field: "bhava:avastha:lord:combust", value: opts.house, negate: false },
          ]),
        ]
      : []),
    mkRule(11, `${subj}: ${lordShort} Not in 6, 8, 12`, [
      { field: `bhava:lord_placement:${opts.house}:exclude`, value: 6, negate: false },
      { field: `bhava:lord_placement:${opts.house}:exclude`, value: 8, negate: false },
      { field: `bhava:lord_placement:${opts.house}:exclude`, value: 12, negate: false },
    ]),
    mkRule(
      12,
      `${subj}: ${lordShort} Not with Malefics`,
      MALEFIC_PLANETS_FOR_SUTRA.map((m) => ({
        field: `classical:lord-conj-planet:${opts.house}`,
        value: m,
        negate: true,
      })),
    ),
    mkRule(
      13,
      `${subj}: ${lordShort} Not Aspected by Malefics`,
      MALEFIC_PLANETS_FOR_SUTRA.map((m) => ({
        field: `classical:planet-aspect-lord:${m}`,
        value: opts.house,
        negate: true,
      })),
    ),
    mkRule(
      14,
      `${subj}: ${lordShort} Not in Enemy Sign`,
      opts.maitriMode === "panchadha"
        ? [
            { field: "classical:dignity:lord-pm-enemy", value: opts.house, negate: true },
            { field: "classical:dignity:lord-pm-ge", value: opts.house, negate: true },
          ]
        : [{ field: "classical:dignity:lord-nat-enemy", value: opts.house, negate: true }],
    ),
    ...(opts.includePositiveStrength
      ? [
          mkRule(
            104,
            `${subj}: ${lordShort} in Kendra / Trikona`,
            [1, 4, 5, 7, 9, 10].map((h) => ({ field: `bhava:lord_placement:${opts.house}:require`, value: h, negate: false })),
            "any",
          ),
          mkRule(105, `${subj}: ${lordShort} is Strong`, [
            { field: "classical:strength:lord-strong", value: opts.house, negate: false },
          ]),
          mkRule(
            106,
            `${subj}: ${lordShort} Exalted / Own / Friend`,
            [
              { field: "classical:dignity:lord-exalted", value: opts.house, negate: false },
              { field: "classical:dignity:lord-own", value: opts.house, negate: false },
              {
                field: opts.maitriMode === "panchadha" ? "classical:dignity:lord-pm-friendly" : "classical:dignity:lord-nat-friend",
                value: opts.house,
                negate: false,
              },
            ],
            "any",
          ),
        ]
      : []),
  ];

  // Optional Pillar 4: Bhavat Bhavam + Divisional Varga
  const extraHeaders: { id: string; title: string; level: 1 | 2 | 3 | 4 }[] = [];
  const extraRules: FinderCustomRule[] = [];
  const extraOrder: string[] = [];

  if (opts.includeBhavatBhavamVarga) {
    const bhavatHouse = ((opts.house + opts.house - 2) % 12) + 1;
    const varga = VARGAS_BY_HOUSE[opts.house] ?? "D9";
    const h4Id = `header:sutra-${stamp}-varga`;
    extraHeaders.push({
      id: h4Id,
      title: `${subj.toUpperCase()} BHAVAT BHAVAM (H${bhavatHouse}) & ${varga}`,
      level: 2,
    });
    const vargaRules: FinderCustomRule[] = [
      ...(bhavatHouse !== opts.house
        ? [
            mkRule(201, `${subj}: Bhavat Bhavam L${bhavatHouse} Not Debilitated`, [
              { field: "classical:dignity:lord-debilitated", value: bhavatHouse, negate: true },
            ]),
            mkRule(202, `${subj}: Bhavat Bhavam L${bhavatHouse} Not in 6, 8, 12`, [
              { field: `bhava:lord_placement:${bhavatHouse}:exclude`, value: 6, negate: false },
              { field: `bhava:lord_placement:${bhavatHouse}:exclude`, value: 8, negate: false },
              { field: `bhava:lord_placement:${bhavatHouse}:exclude`, value: 12, negate: false },
            ]),
          ]
        : []),
      mkRule(203, `${subj}: [${varga}] ${karakaLabel} Not Debilitated`, [
        { field: "classical:dignity:planet-debilitated", value: opts.karaka, negate: true, chart: varga },
      ]),
      mkRule(
        204,
        `${subj}: [${varga}] ${karakaLabel} Not in Enemy Sign`,
        opts.maitriMode === "panchadha"
          ? [
              { field: "classical:dignity:planet-pm-enemy", value: opts.karaka, negate: true, chart: varga },
              { field: "classical:dignity:planet-pm-ge", value: opts.karaka, negate: true, chart: varga },
            ]
          : [{ field: "classical:dignity:planet-nat-enemy", value: opts.karaka, negate: true, chart: varga }],
      ),
      mkRule(205, `${subj}: [${varga}] ${lordShort} Not Debilitated`, [
        { field: "classical:dignity:lord-debilitated", value: opts.house, negate: true, chart: varga },
      ]),
    ];
    extraRules.push(...vargaRules);
    extraOrder.push(h4Id, ...vargaRules.map((r) => `custom-${r.id}`));
  }

  // Optional Pillar 5: Dasha & Gochara Timing
  if (opts.includeDashaGochara) {
    const h5Id = `header:sutra-${stamp}-timing`;
    extraHeaders.push({
      id: h5Id,
      title: `${subj.toUpperCase()} DASHA & GOCHARA TIMING`,
      level: 2,
    });
    const timingRules: FinderCustomRule[] = [
      mkRule(
        301,
        `${subj}: MD or AD Lord Owns H${opts.house}`,
        [
          { field: "dasha:md:lord", value: opts.house, negate: false },
          { field: "dasha:ad:lord", value: opts.house, negate: false },
        ],
        "any",
      ),
      mkRule(
        302,
        `${subj}: MD or AD Lord is ${karakaLabel}`,
        [
          { field: "dasha:md", value: opts.karaka, negate: false },
          { field: "dasha:ad", value: opts.karaka, negate: false },
        ],
        "any",
      ),
      mkRule(
        303,
        `${subj}: Transit Guru on H${opts.house}`,
        [
          { field: "bhava:placement:Jupiter:require", value: opts.house, negate: false, chart: "T1" },
          { field: "bhava:aspect:Jupiter:require", value: opts.house, negate: false, chart: "T1" },
        ],
        "any",
      ),
      mkRule(
        304,
        `${subj}: Transit Shani on H${opts.house}`,
        [
          { field: "bhava:placement:Saturn:require", value: opts.house, negate: false, chart: "T1" },
          { field: "bhava:aspect:Saturn:require", value: opts.house, negate: false, chart: "T1" },
        ],
        "any",
      ),
      {
        id: `sutra-${stamp}-305`,
        name: `${subj}: Double Transit (Guru & Shani on H${opts.house})`,
        events: [ev],
        ...(profileKey ? { profileKey } : {}),
        groups: [
          {
            mode: "any",
            clauses: [
              { field: "bhava:placement:Jupiter:require", value: opts.house, negate: false, chart: "T1" },
              { field: "bhava:aspect:Jupiter:require", value: opts.house, negate: false, chart: "T1" },
            ],
          },
          {
            mode: "any",
            clauses: [
              { field: "bhava:placement:Saturn:require", value: opts.house, negate: false, chart: "T1" },
              { field: "bhava:aspect:Saturn:require", value: opts.house, negate: false, chart: "T1" },
            ],
          },
        ],
      },
    ];
    extraRules.push(...timingRules);
    extraOrder.push(h5Id, ...timingRules.map((r) => `custom-${r.id}`));
  }

  const rules = [...sthaanaRules, ...karakaRules, ...lordRules, ...extraRules];
  const order = [
    h1Id,
    ...sthaanaRules.map((r) => `custom-${r.id}`),
    h2Id,
    ...karakaRules.map((r) => `custom-${r.id}`),
    h3Id,
    ...lordRules.map((r) => `custom-${r.id}`),
    ...extraOrder,
  ];

  return { rules, headers: [...headers, ...extraHeaders], order };
}
