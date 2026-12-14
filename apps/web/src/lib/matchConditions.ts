// ============================================================================
// Match Finder Conditions Engine
// Evaluates comprehensive Vedic marriage compatibility:
// 1. Core Marriage & Ashtakuta Rules (Configurable Kutas, Min Gunas, Kuja, Lagna)
// 2. Classical Preset Profiles (Muhurtha Chintamani, BV Raman, Dvadashakuta)
// 3. Target-Specific Bhava Rules (Bride, Groom, Both)
// ============================================================================

import {
  calculateAshtakuta,
  PLANET_RELATIONS,
  RASHI_LORDS,
  RASHI_NAMES,
  type AshtakutaCalculation,
} from "./ashtakuta";
import {
  BHAVA_RULE_GROUPS,
  CONJUNCTION_OPTIONS,
  formatLordName,
  PLANETS,
  RASHI_NAMES as BHAVA_RASHI_NAMES,
  compileBhavaRules,
  createBhavaEvaluator,
  type BhavaSelections,
} from "./sunriseBhavaRules";
import { formatPlanetName } from "./settings";
import type { DetailedPlanetPosition } from "./jataka";
import {
  evaluateCustomRule,
  type FinderCustomRule,
} from "./sunriseCustomRules";
import type { ResultCardPolarity } from "./jatakaExtendedConditions";

export interface EnabledKutaMap {
  Nadi: boolean;
  Rashi: boolean;
  Gana: boolean;
  Maitri: boolean;
  Yoni: boolean;
  Tara: boolean;
  Vashya: boolean;
  Varna: boolean;
  Rajju: boolean;
  Vedha: boolean;
  Mahendra: boolean;
  StreeDeergha: boolean;
}

export const DEFAULT_ENABLED_KUTAS: EnabledKutaMap = {
  Nadi: true,
  Rashi: true,
  Gana: true,
  Maitri: true,
  Yoni: true,
  Tara: true,
  Vashya: true,
  Varna: true,
  Rajju: false,
  Vedha: false,
  Mahendra: false,
  StreeDeergha: false,
};

export const KUJA_DOSHA_HOUSES = [1, 2, 4, 7, 8, 12] as const;

export interface KujaDoshaConfig {
  enabled: boolean;
  checkLagna: boolean;
  lagnaHouses: number[];
  checkMoon: boolean;
  moonHouses: number[];
  checkVenus: boolean;
  venusHouses: number[];
  allowExceptions: boolean;
}

export const DEFAULT_KUJA_DOSHA_CONFIG: KujaDoshaConfig = {
  enabled: true,
  checkLagna: true,
  lagnaHouses: [2, 4, 7, 8, 12],
  checkMoon: true,
  moonHouses: [2, 4, 7, 8, 12],
  checkVenus: false,
  venusHouses: [2, 4, 7, 8, 12],
  allowExceptions: true,
};

export interface MatchMarriageRules {
  minAshtakutaScore: number;
  enabledKutas: EnabledKutaMap;
  requireNadiPass: boolean;
  allowAmshaNadiException: boolean;
  requireBhakootaPass: boolean;
  allowBhakootaException: boolean;
  requireGanaPass: boolean;
  requireRajjuPass: boolean;
  requireVedhaPass: boolean;
  checkKujaDosha: boolean;
  kujaConfig: KujaDoshaConfig;
  requireKujaDoshaBalance: boolean;
  checkLagnaLordMaitri: boolean;
  checkLagnaRelation: boolean;
  checkSeventhLordDignity: boolean;
}

export const DEFAULT_MARRIAGE_RULES: MatchMarriageRules = {
  minAshtakutaScore: 18,
  enabledKutas: { ...DEFAULT_ENABLED_KUTAS },
  requireNadiPass: true,
  allowAmshaNadiException: true,
  requireBhakootaPass: true,
  allowBhakootaException: true,
  requireGanaPass: true,
  requireRajjuPass: true,
  requireVedhaPass: true,
  checkKujaDosha: true,
  kujaConfig: { ...DEFAULT_KUJA_DOSHA_CONFIG },
  requireKujaDoshaBalance: true,
  checkLagnaLordMaitri: false,
  checkLagnaRelation: false,
  checkSeventhLordDignity: true,
};

export interface MatchTopic {
  id: string;
  label: string;
  scope?: ConditionTargetScope;
}

const MATCH_TOPICS_STORAGE_KEY = "ejataka-match-finder-topics";
const MATCH_ACTIVE_TOPIC_STORAGE_KEY = "ejataka-match-finder-active-topic";

export const DEFAULT_MATCH_TOPICS: MatchTopic[] = [
  { id: "general", label: "General", scope: "both" },
  { id: "preset", label: "Preset", scope: "both" },
];

export function readMatchTopics(): MatchTopic[] {
  try {
    const raw = JSON.parse(localStorage.getItem(MATCH_TOPICS_STORAGE_KEY) ?? "null");
    if (Array.isArray(raw)) {
      const valid = raw.filter(
        (t): t is MatchTopic =>
          Boolean(t && typeof t === "object" && typeof t.id === "string" && t.id && typeof t.label === "string" && t.label.trim()),
      );
      if (valid.length > 0) {
        const hasPreset = valid.some((t) => t.id === "preset");
        return hasPreset ? valid : [...valid, { id: "preset", label: "Preset", scope: "both" }];
      }
    }
  } catch { /* ignore storage errors */ }
  return DEFAULT_MATCH_TOPICS;
}

export function writeMatchTopics(topics: MatchTopic[]) {
  try {
    localStorage.setItem(MATCH_TOPICS_STORAGE_KEY, JSON.stringify(topics));
  } catch { /* ignore storage errors */ }
}

export function addMatchTopic(topics: MatchTopic[], label: string): { topic: MatchTopic; topics: MatchTopic[] } {
  const trimmed = label.trim();
  const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "topic";
  const id = `custom-match-${slug}-${Date.now().toString(36)}`;
  const topic: MatchTopic = { id, label: trimmed, scope: "both" };
  const next = [...topics, topic];
  writeMatchTopics(next);
  return { topic, topics: next };
}

export function readActiveMatchTopicId(topics: MatchTopic[]): string {
  try {
    const saved = localStorage.getItem(MATCH_ACTIVE_TOPIC_STORAGE_KEY);
    if (saved && topics.some((t) => t.id === saved)) return saved;
  } catch { /* ignore storage errors */ }
  return topics.find((t) => t.id === "preset")?.id ?? topics[0]?.id ?? "general";
}

export function writeActiveMatchTopicId(id: string) {
  try {
    localStorage.setItem(MATCH_ACTIVE_TOPIC_STORAGE_KEY, id);
  } catch { /* ignore storage errors */ }
}

export interface MatchProfile {
  id: string;
  name: string;
  subCategory?: string;
  classicalSource?: string;
  description?: string;
  isBuiltIn?: boolean;
  sourceUrl?: string;
  sourceKind?: "github" | "gdrive" | "shared";
  author?: string;
  updatedAt?: string;
  rules: MatchMarriageRules;
  brideBhavaRules?: BhavaSelections;
  groomBhavaRules?: BhavaSelections;
  bothBhavaRules?: BhavaSelections;
  customRules?: FinderCustomRule[];
  rulePolarity?: Record<string, ResultCardPolarity>;
}

export type ClassicalMatchProfile = MatchProfile;

export const DEFAULT_MATCH_PROFILE: MatchProfile = {
  id: "default",
  name: "Default",
  classicalSource: "Standard Classical Benchmark",
  description: "Standard Vedic compatibility: minimum 18 Gunas, Nadi & Bhakoota exceptions, Kuja Samyam, and 7th Lord dignity.",
  isBuiltIn: true,
  rules: {
    ...DEFAULT_MARRIAGE_RULES,
    minAshtakutaScore: 18,
  },
};

export const BUILTIN_MATCH_PROFILES: MatchProfile[] = [
  DEFAULT_MATCH_PROFILE,
];

export const CLASSICAL_PROFILES = BUILTIN_MATCH_PROFILES;

export const MATCH_PROFILES_STORAGE_KEY = "ejataka-match-finder-profiles";
export const ACTIVE_MATCH_PROFILE_STORAGE_KEY = "ejataka-match-finder-active-profile";

const LEGACY_PROFILE_IDS = new Set([
  "standard-chintamani",
  "bv-raman-comprehensive",
  "south-indian-dvadashakuta",
  "strict-manglik-7th",
]);

function profilesStorageKey(topicId: string) {
  return topicId === "general" ? MATCH_PROFILES_STORAGE_KEY : `${MATCH_PROFILES_STORAGE_KEY}:${topicId}`;
}

function activeProfileStorageKey(topicId: string) {
  return topicId === "general" ? ACTIVE_MATCH_PROFILE_STORAGE_KEY : `${ACTIVE_MATCH_PROFILE_STORAGE_KEY}:${topicId}`;
}

export function readMatchProfiles(topicId = "general"): MatchProfile[] {
  try {
    if (typeof localStorage === "undefined") return BUILTIN_MATCH_PROFILES;
    const key = profilesStorageKey(topicId);
    const raw = localStorage.getItem(key);
    if (!raw) return BUILTIN_MATCH_PROFILES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return BUILTIN_MATCH_PROFILES;

    // Filter out old built-in profiles that were removed
    const customOnly = parsed.filter(
      (p) =>
        p &&
        typeof p.id === "string" &&
        !LEGACY_PROFILE_IDS.has(p.id) &&
        p.id !== "default" &&
        p.name?.toLowerCase() !== "default",
    );

    // Existing default or fallback to standard default profile
    const existingDefault = parsed.find(
      (p) => p && (p.id === "default" || p.name?.toLowerCase() === "default"),
    );

    const normalizeRules = (r: MatchMarriageRules): MatchMarriageRules => ({
      ...DEFAULT_MARRIAGE_RULES,
      ...r,
      enabledKutas: {
        ...DEFAULT_MARRIAGE_RULES.enabledKutas,
        ...(r?.enabledKutas || {}),
      },
      kujaConfig: {
        ...DEFAULT_KUJA_DOSHA_CONFIG,
        ...(r?.kujaConfig || {}),
        lagnaHouses: Array.isArray(r?.kujaConfig?.lagnaHouses) ? r.kujaConfig.lagnaHouses : DEFAULT_KUJA_DOSHA_CONFIG.lagnaHouses,
        moonHouses: Array.isArray(r?.kujaConfig?.moonHouses) ? r.kujaConfig.moonHouses : DEFAULT_KUJA_DOSHA_CONFIG.moonHouses,
        venusHouses: Array.isArray(r?.kujaConfig?.venusHouses) ? r.kujaConfig.venusHouses : DEFAULT_KUJA_DOSHA_CONFIG.venusHouses,
      },
    });

    const defaultProfile: MatchProfile = existingDefault
      ? {
        ...existingDefault,
        id: "default",
        name: "Default",
        isBuiltIn: true,
        rules: normalizeRules(existingDefault.rules),
      }
      : { ...DEFAULT_MATCH_PROFILE, isBuiltIn: true };

    const normalizedCustom = customOnly.map((p) => ({
      ...p,
      rules: normalizeRules(p.rules),
    }));

    const result: MatchProfile[] = [defaultProfile, ...normalizedCustom];
    // Sync cleaned profiles to storage
    localStorage.setItem(key, JSON.stringify(result));
    return result;
  } catch {
    return BUILTIN_MATCH_PROFILES;
  }
}

export function writeMatchProfiles(profiles: MatchProfile[], topicId = "general"): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.setItem(profilesStorageKey(topicId), JSON.stringify(profiles));
    return true;
  } catch {
    return false;
  }
}

export function readActiveMatchProfileId(profiles: MatchProfile[], topicId = "general"): string {
  try {
    if (typeof localStorage === "undefined") return profiles[0]?.id ?? "default";
    const raw = localStorage.getItem(activeProfileStorageKey(topicId));
    if (raw && !LEGACY_PROFILE_IDS.has(raw) && profiles.some((p) => p.id === raw)) return raw;
  } catch { /* ignore */ }
  return profiles[0]?.id ?? "default";
}

export function writeActiveMatchProfileId(id: string, topicId = "general"): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.setItem(activeProfileStorageKey(topicId), id);
    return true;
  } catch {
    return false;
  }
}

export type ConditionTargetScope = "both" | "bride" | "groom";

export type ConditionCategoryKey =
  | "ashtakuta"
  | "kuja"
  | "lagna"
  | "seventh"
  | "placement"
  | "aspect"
  | "conjunction"
  | "rashi"
  | "avastha"
  | "custom";

export interface MatchConditionResult {
  id: string;
  category: ConditionCategoryKey;
  categoryLabel: string;
  title: string;
  detail: string;
  status: "pass" | "fail" | "warning" | "ignored";
  target: "Pair" | "Bride" | "Groom";
  polarity?: ResultCardPolarity;
}

export interface MatchCategoryGroup {
  key: ConditionCategoryKey;
  label: string;
  icon: string;
  total: number;
  passed: number;
  failed: number;
  warnings: number;
  ignored: number;
  items: MatchConditionResult[];
}

export interface MatchEvaluationSummary {
  total: number;
  passed: number;
  failed: number;
  warnings: number;
  ignored: number;
  percentage: number;
  verdict: string;
  ashtakutaScore: number;
  ashtakutaMax: number;
  items: MatchConditionResult[];
  categories: MatchCategoryGroup[];
}

export interface PersonCalculatedData {
  name: string;
  gender: string;
  nakshatraIndex: number;
  rashiIndex: number;
  pada: number;
  ascendantRasiIndex: number;
  moonNavamshaRasiIndex: number;
  moonDegreeInSign?: number;
  planets: DetailedPlanetPosition[];
}

function getMoonDegreeInSign(person: PersonCalculatedData): number | undefined {
  if (typeof person.moonDegreeInSign === "number" && Number.isFinite(person.moonDegreeInSign)) {
    return person.moonDegreeInSign;
  }
  const moon = person.planets?.find((p) => p.name === "Moon");
  if (typeof moon?.degInRasi === "number" && Number.isFinite(moon.degInRasi)) {
    return moon.degInRasi;
  }
  if (typeof moon?.fullLongitude === "number" && Number.isFinite(moon.fullLongitude)) {
    return ((moon.fullLongitude % 30) + 30) % 30;
  }
  return undefined;
}

/** Classical Kuja (Mars) Dosha evaluation */
export interface KujaDoshaAnalysis {
  hasDosha: boolean;
  severity: "none" | "mild" | "moderate" | "severe";
  marsHouseFromLagna: number;
  marsHouseFromMoon: number;
  marsHouseFromVenus: number;
  affectsLagna: boolean;
  affectsMoon: boolean;
  affectsVenus: boolean;
  exceptionsApplied: string[];
  description: string;
}

function getRashiFromDegree(deg: number): number {
  return Math.floor(((deg % 360) + 360) % 360 / 30);
}

function getHouseFrom(targetRashi: number, referenceRashi: number): number {
  return ((targetRashi - referenceRashi + 12) % 12) + 1;
}

export function evaluateKujaDosha(
  planets: DetailedPlanetPosition[],
  ascendantRasi: number,
  config: KujaDoshaConfig = DEFAULT_KUJA_DOSHA_CONFIG,
): KujaDoshaAnalysis {
  const mars = planets.find((p) => p.name === "Mars" || p.name === "Ma" || p.name === "Kuja");
  const moon = planets.find((p) => p.name === "Moon" || p.name === "Mo" || p.name === "Chandra");
  const venus = planets.find((p) => p.name === "Venus" || p.name === "Ve" || p.name === "Shukra");
  const jupiter = planets.find((p) => p.name === "Jupiter" || p.name === "Ju" || p.name === "Guru");

  if (!mars) {
    return {
      hasDosha: false,
      severity: "none",
      marsHouseFromLagna: 1,
      marsHouseFromMoon: 1,
      marsHouseFromVenus: 1,
      affectsLagna: false,
      affectsMoon: false,
      affectsVenus: false,
      exceptionsApplied: [],
      description: "Mars position unavailable",
    };
  }

  const marsRashi = getRashiFromDegree(mars.fullLongitude);
  const moonRashi = moon ? getRashiFromDegree(moon.fullLongitude) : 0;
  const venusRashi = venus ? getRashiFromDegree(venus.fullLongitude) : 0;
  const jupiterRashi = jupiter ? getRashiFromDegree(jupiter.fullLongitude) : -1;

  const houseLagna = getHouseFrom(marsRashi, ascendantRasi);
  const houseMoon = moon ? getHouseFrom(marsRashi, moonRashi) : 1;
  const houseVenus = venus ? getHouseFrom(marsRashi, venusRashi) : 1;

  const affectsLagna = Boolean(config.checkLagna && config.lagnaHouses.includes(houseLagna));
  const affectsMoon = Boolean(config.checkMoon && config.moonHouses.includes(houseMoon));
  const affectsVenus = Boolean(config.checkVenus && config.venusHouses.includes(houseVenus));

  const rawDoshaCount = (affectsLagna ? 1 : 0) + (affectsMoon ? 1 : 0) + (affectsVenus ? 1 : 0);

  // Check classical exceptions / cancellations
  const exceptions: string[] = [];
  if (config.allowExceptions) {
    // Mars in own sign (Aries=0, Scorpio=7) or exalted (Capricorn=9)
    if (marsRashi === 0 || marsRashi === 7) {
      exceptions.push("Mars in own sign (Swakshetra)");
    } else if (marsRashi === 9) {
      exceptions.push("Mars is Exalted (Uchha)");
    }

    // Mars in Leo (4) or Aquarius (10)
    if (marsRashi === 4 || marsRashi === 10) {
      exceptions.push("Mars in friendly sign (Simha / Kumbha)");
    }

    // Conjunction with Moon or Jupiter
    if (marsRashi === moonRashi) {
      exceptions.push("Chandra-Mangala yoga (Mars conjoined with Moon)");
    }
    if (marsRashi === jupiterRashi) {
      exceptions.push("Guru-Mangala yoga (Mars conjoined with Jupiter)");
    }

    // Jupiter or Venus in Lagna
    if (ascendantRasi === jupiterRashi || ascendantRasi === venusRashi) {
      exceptions.push("Benefic (Jupiter/Venus) in Ascendant");
    }

    // Specific House-Rashi exceptions from Muhurtha Chintamani
    if (houseLagna === 2 && (marsRashi === 2 || marsRashi === 5)) {
      exceptions.push("Mars in 2nd house in Gemini / Virgo (Exception)");
    }
    if (houseLagna === 4 && (marsRashi === 0 || marsRashi === 7)) {
      exceptions.push("Mars in 4th house in Aries / Scorpio (Exception)");
    }
    if (houseLagna === 7 && (marsRashi === 3 || marsRashi === 9)) {
      exceptions.push("Mars in 7th house in Cancer / Capricorn (Exception)");
    }
    if (houseLagna === 8 && (marsRashi === 8 || marsRashi === 11)) {
      exceptions.push("Mars in 8th house in Sagittarius / Pisces (Exception)");
    }
    if (houseLagna === 12 && (marsRashi === 1 || marsRashi === 6)) {
      exceptions.push("Mars in 12th house in Taurus / Libra (Exception)");
    }
  }

  const isCancelled = exceptions.length > 0;
  const hasDosha = rawDoshaCount > 0 && !isCancelled;

  let severity: KujaDoshaAnalysis["severity"] = "none";
  if (hasDosha) {
    if (rawDoshaCount >= 3 || (affectsLagna && (houseLagna === 7 || houseLagna === 8))) {
      severity = "severe";
    } else if (rawDoshaCount === 2) {
      severity = "moderate";
    } else {
      severity = "mild";
    }
  }

  const desc = rawDoshaCount === 0
    ? "No Kuja Dosha (Mars in non-afflicting houses)"
    : isCancelled
      ? `Kuja Dosha cancelled by: ${exceptions.join("; ")}`
      : `Kuja Dosha present from ${[
        affectsLagna ? `Lagna (House ${houseLagna})` : "",
        affectsMoon ? `Moon (House ${houseMoon})` : "",
        affectsVenus ? `Venus (House ${houseVenus})` : "",
      ].filter(Boolean).join(", ")}`;

  return {
    hasDosha,
    severity,
    marsHouseFromLagna: houseLagna,
    marsHouseFromMoon: houseMoon,
    marsHouseFromVenus: houseVenus,
    affectsLagna,
    affectsMoon,
    affectsVenus,
    exceptionsApplied: exceptions,
    description: desc,
  };
}

/** Evaluates all marriage rules and chart conditions */
export function evaluateAllMatchConditions(
  bride: PersonCalculatedData,
  groom: PersonCalculatedData,
  marriageRules: MatchMarriageRules,
  brideBhavaRules: BhavaSelections = {},
  groomBhavaRules: BhavaSelections = {},
  bothBhavaRules: BhavaSelections = {},
  targetScope: ConditionTargetScope = "both",
  customRules: FinderCustomRule[] = [],
  activeTopicId?: string,
  rulePolarity?: Record<string, ResultCardPolarity>,
): MatchEvaluationSummary {
  const items: MatchConditionResult[] = [];
  const enabledKutas = marriageRules.enabledKutas || DEFAULT_ENABLED_KUTAS;

  // Calculate classical Ashtakuta
  const ashtakuta: AshtakutaCalculation = calculateAshtakuta(
    bride.nakshatraIndex,
    bride.rashiIndex,
    groom.nakshatraIndex,
    groom.rashiIndex,
    bride.pada,
    groom.pada,
    bride.moonNavamshaRasiIndex,
    groom.moonNavamshaRasiIndex,
    undefined,
    getMoonDegreeInSign(bride),
    getMoonDegreeInSign(groom),
  );

  // --------------------------------------------------------------------------
  // 1. CORE ASHTAKUTA & MARRIAGE RULES (Categorized: ashtakuta)
  // --------------------------------------------------------------------------

  // Calculate active score and max for enabled kutas
  let activeAshtakutaScore = 0;
  let activeAshtakutaMax = 0;
  for (const kuta of ashtakuta.kutas) {
    const kutaKey = kuta.name as keyof EnabledKutaMap;
    if (enabledKutas[kutaKey] !== false) {
      activeAshtakutaScore += kuta.score;
      activeAshtakutaMax += kuta.max;
    }
  }

  // Condition 1: Total Ashtakuta Score
  const scorePass = activeAshtakutaScore >= marriageRules.minAshtakutaScore;
  items.push({
    id: "ashtakuta-score",
    category: "ashtakuta",
    categoryLabel: "Ashtakuta Guna Milan",
    title: `Minimum Ashtakuta Score (${marriageRules.minAshtakutaScore} / ${activeAshtakutaMax} Gunas)`,
    detail: `Obtained ${activeAshtakutaScore} / ${activeAshtakutaMax} Gunas (${activeAshtakutaMax > 0 ? Math.round((activeAshtakutaScore / activeAshtakutaMax) * 100) : 0}%). Required minimum is ${marriageRules.minAshtakutaScore}.`,
    status: scorePass ? "pass" : "fail",
    target: "Pair",
  });

  // Evaluate individual Ashtakuta Kutas (Enabled and Ignored)
  for (const kuta of ashtakuta.kutas) {
    const kutaKey = kuta.name as keyof EnabledKutaMap;
    const isEnabled = enabledKutas[kutaKey] !== false;

    if (!isEnabled) {
      items.push({
        id: `kuta-${kuta.name.toLowerCase()}`,
        category: "ashtakuta",
        categoryLabel: "Ashtakuta Guna Milan",
        title: `${kuta.name} Kuta (${kuta.score}/${kuta.max} pts)`,
        detail: `Ignored in matching rules. Bride: ${kuta.brideVal}, Groom: ${kuta.groomVal} (Calculated ${kuta.score}/${kuta.max} pts).`,
        status: "ignored",
        target: "Pair",
      });
      continue;
    }

    if (kuta.name === "Nadi") {
      const hasAmshaNadi = Boolean(ashtakuta.exceptions?.amshaNadi?.exist);
      const passed = kuta.score > 0 || (marriageRules.allowAmshaNadiException && hasAmshaNadi);
      items.push({
        id: "nadi-kuta",
        category: "ashtakuta",
        categoryLabel: "Ashtakuta Guna Milan",
        title: "Nadi Kuta (Genetics & Health)",
        detail: kuta.score > 0
          ? `Full points obtained (${kuta.score}/8). Bride: ${kuta.brideVal}, Groom: ${kuta.groomVal}.`
          : hasAmshaNadi && marriageRules.allowAmshaNadiException
            ? `Nadi Dosha cancelled by Amsha Nadi Exception (Navamsha signs differ).`
            : `Zero Nadi points (${kuta.brideVal} Nadi for both). Genetic discordance indicated.`,
        status: passed ? (kuta.score > 0 ? "pass" : "warning") : "fail",
        target: "Pair",
      });
    } else if (kuta.name === "Rashi") {
      const hasAmshaMaitri = Boolean(ashtakuta.exceptions?.amshaMaitri?.exist);
      const passed = kuta.score > 0 || (marriageRules.allowBhakootaException && hasAmshaMaitri);
      items.push({
        id: "bhakoota-kuta",
        category: "ashtakuta",
        categoryLabel: "Ashtakuta Guna Milan",
        title: "Bhakoota / Rashi Kuta (Family Prosperity)",
        detail: kuta.score > 0
          ? `Full Bhakoota score (${kuta.score}/7). Auspicious mutual Rashi placement.`
          : hasAmshaMaitri && marriageRules.allowBhakootaException
            ? `Bhakoota dosha cancelled by Amsha Maitri Exception.`
            : `Bhakoota Dosha present (Mutual 6/8, 9/5, or 2/12 Rashi placement).`,
        status: passed ? (kuta.score > 0 ? "pass" : "warning") : "fail",
        target: "Pair",
      });
    } else if (kuta.name === "Gana") {
      const passed = kuta.score >= 3;
      items.push({
        id: "gana-kuta",
        category: "ashtakuta",
        categoryLabel: "Ashtakuta Guna Milan",
        title: "Gana Kuta (Temperament Harmony)",
        detail: `Score ${kuta.score}/6. Bride: ${kuta.brideVal}, Groom: ${kuta.groomVal}.`,
        status: passed ? "pass" : "fail",
        target: "Pair",
      });
    } else {
      // Maitri, Yoni, Tara, Vashya, Varna
      const passed = kuta.score > 0;
      items.push({
        id: `${kuta.name.toLowerCase()}-kuta`,
        category: "ashtakuta",
        categoryLabel: "Ashtakuta Guna Milan",
        title: `${kuta.name} Kuta`,
        detail: `Score ${kuta.score}/${kuta.max}. Bride: ${kuta.brideVal}, Groom: ${kuta.groomVal}.`,
        status: passed ? "pass" : "fail",
        target: "Pair",
      });
    }
  }

  // Additional Kutas (Rajju, Vedha, Mahendra, Stree-Deergha)
  if (ashtakuta.additionalKutas) {
    const rajjuKuta = ashtakuta.additionalKutas.find((k) => k.name === "Rajju");
    if (rajjuKuta) {
      const isEnabled = enabledKutas.Rajju !== false;
      items.push({
        id: "rajju-kuta",
        category: "ashtakuta",
        categoryLabel: "Ashtakuta Guna Milan",
        title: "Rajju Kuta (Marital Longevity & Mangalya)",
        detail: isEnabled
          ? rajjuKuta.isFavorable
            ? `Auspicious: Different Rajju (${rajjuKuta.brideVal} & ${rajjuKuta.groomVal}).`
            : `Dosha: Same Rajju (${rajjuKuta.brideVal}). ${rajjuKuta.description || ""}`
          : `Ignored in matching rules (${rajjuKuta.brideVal} & ${rajjuKuta.groomVal}).`,
        status: isEnabled ? (rajjuKuta.isFavorable ? "pass" : "fail") : "ignored",
        target: "Pair",
      });
    }

    const vedhaKuta = ashtakuta.additionalKutas.find((k) => k.name === "Vedha");
    if (vedhaKuta) {
      const isEnabled = enabledKutas.Vedha !== false;
      items.push({
        id: "vedha-kuta",
        category: "ashtakuta",
        categoryLabel: "Ashtakuta Guna Milan",
        title: "Vedha Kuta (Affliction Immunity)",
        detail: isEnabled
          ? vedhaKuta.isFavorable
            ? "No mutual Vedha affliction between Janma Nakshatras."
            : `Mutual Vedha (affliction) detected between ${vedhaKuta.brideVal} and ${vedhaKuta.groomVal}.`
          : `Ignored in matching rules (${vedhaKuta.brideVal} & ${vedhaKuta.groomVal}).`,
        status: isEnabled ? (vedhaKuta.isFavorable ? "pass" : "fail") : "ignored",
        target: "Pair",
      });
    }

    const mahendraKuta = ashtakuta.additionalKutas.find((k) => k.name === "Mahendra");
    if (mahendraKuta) {
      const isEnabled = enabledKutas.Mahendra !== false;
      items.push({
        id: "mahendra-kuta",
        category: "ashtakuta",
        categoryLabel: "Ashtakuta Guna Milan",
        title: "Mahendra Kuta (Prosperity & Lineage)",
        detail: isEnabled
          ? mahendraKuta.isFavorable
            ? "Auspicious: Promotes progeny and attachment."
            : "Inauspicious or non-conducive Mahendra count."
          : "Ignored in matching rules.",
        status: isEnabled ? (mahendraKuta.isFavorable ? "pass" : "fail") : "ignored",
        target: "Pair",
      });
    }

    const streeDeerghaKuta = ashtakuta.additionalKutas.find(
      (k) => k.name === "Shree Deergha" || k.name === "Stree-Deergha",
    );
    if (streeDeerghaKuta) {
      const isEnabled = enabledKutas.StreeDeergha !== false;
      items.push({
        id: "stree-deergha-kuta",
        category: "ashtakuta",
        categoryLabel: "Ashtakuta Guna Milan",
        title: "Shree Deergha Kuta (Bride Auspiciousness)",
        detail: isEnabled
          ? `${streeDeerghaKuta.status}: ${streeDeerghaKuta.description}`
          : "Ignored in matching rules.",
        status: isEnabled ? (streeDeerghaKuta.isFavorable ? "pass" : "fail") : "ignored",
        target: "Pair",
      });
    }
  }

  // --------------------------------------------------------------------------
  // 2. KUJA DOSHA (MANGLIK) BALANCE & CANCELATION (Categorized: kuja)
  // --------------------------------------------------------------------------
  const kujaConfig = marriageRules.kujaConfig || DEFAULT_KUJA_DOSHA_CONFIG;
  if (marriageRules.checkKujaDosha && kujaConfig.enabled !== false) {
    const brideKuja = evaluateKujaDosha(bride.planets, bride.ascendantRasiIndex, kujaConfig);
    const groomKuja = evaluateKujaDosha(groom.planets, groom.ascendantRasiIndex, kujaConfig);

    items.push({
      id: "bride-kuja",
      category: "kuja",
      categoryLabel: "Kuja (Manglik) Dosha",
      title: "Bride Kuja (Manglik) Status",
      detail: brideKuja.description,
      status: brideKuja.hasDosha ? "warning" : "pass",
      target: "Bride",
    });

    items.push({
      id: "groom-kuja",
      category: "kuja",
      categoryLabel: "Kuja (Manglik) Dosha",
      title: "Groom Kuja (Manglik) Status",
      detail: groomKuja.description,
      status: groomKuja.hasDosha ? "warning" : "pass",
      target: "Groom",
    });

    if (marriageRules.requireKujaDoshaBalance) {
      const isBalanced =
        (!brideKuja.hasDosha && !groomKuja.hasDosha) ||
        (brideKuja.hasDosha && groomKuja.hasDosha);

      items.push({
        id: "kuja-balance",
        category: "kuja",
        categoryLabel: "Kuja (Manglik) Dosha",
        title: "Kuja Dosha Samyam (Mutual Balance)",
        detail: isBalanced
          ? !brideKuja.hasDosha
            ? "Both charts are free from unmitigated Kuja Dosha (Ideal balance)."
            : "Both charts carry Kuja Dosha; mutual parity (Dosha Samyam) applies."
          : brideKuja.hasDosha
            ? "Bride has Kuja Dosha while Groom is non-Manglik. Discretion & careful chart analysis advised."
            : "Groom has Kuja Dosha while Bride is non-Manglik. Discretion & careful chart analysis advised.",
        status: isBalanced ? "pass" : "fail",
        target: "Pair",
      });
    }
  } else if (!marriageRules.checkKujaDosha || kujaConfig.enabled === false) {
    items.push({
      id: "bride-kuja",
      category: "kuja",
      categoryLabel: "Kuja (Manglik) Dosha",
      title: "Bride Kuja (Manglik) Status",
      detail: "Kuja Dosha check is disabled in matching rules.",
      status: "ignored",
      target: "Bride",
    });
    items.push({
      id: "groom-kuja",
      category: "kuja",
      categoryLabel: "Kuja (Manglik) Dosha",
      title: "Groom Kuja (Manglik) Status",
      detail: "Kuja Dosha check is disabled in matching rules.",
      status: "ignored",
      target: "Groom",
    });
  }

  // --------------------------------------------------------------------------
  // 3. LAGNA & RASHI HARMONY (Categorized: lagna)
  // --------------------------------------------------------------------------
  if (marriageRules.checkLagnaRelation) {
    const dist = getHouseFrom(groom.ascendantRasiIndex, bride.ascendantRasiIndex);
    const revDist = getHouseFrom(bride.ascendantRasiIndex, groom.ascendantRasiIndex);
    const brideLagnaName = RASHI_NAMES[bride.ascendantRasiIndex];
    const groomLagnaName = RASHI_NAMES[groom.ascendantRasiIndex];

    const isKendraOrTrikona = [1, 4, 5, 7, 9, 10].includes(dist);
    const isShadastaka = dist === 6 || dist === 8;
    const isDviDwadasha = dist === 2 || dist === 12;

    const lagnaPass = !isShadastaka && !isDviDwadasha;
    items.push({
      id: "lagna-relation",
      category: "lagna",
      categoryLabel: "Lagna & Core Harmony",
      title: "Ascendant to Ascendant (Lagna) Relation",
      detail: `Bride Lagna: ${brideLagnaName}, Groom Lagna: ${groomLagnaName} (Mutual ${dist} / ${revDist} axis). ${isKendraOrTrikona
        ? "Highly auspicious Kendra / Trikona placement."
        : isShadastaka
          ? "Challenging 6/8 (Shadastaka) Lagna relationship."
          : isDviDwadasha
            ? "2/12 (Dvi-Dwadasha) axis; financial & temperament care needed."
            : "Neutral 3/11 upachaya relationship."
        }`,
      status: lagnaPass ? "pass" : isShadastaka ? "fail" : "warning",
      target: "Pair",
    });
  }

  if (marriageRules.checkLagnaLordMaitri) {
    const brideLagnaLord = RASHI_LORDS[bride.ascendantRasiIndex];
    const groomLagnaLord = RASHI_LORDS[groom.ascendantRasiIndex];

    const rel1 = PLANET_RELATIONS[brideLagnaLord]?.[groomLagnaLord] ?? 0;
    const rel2 = PLANET_RELATIONS[groomLagnaLord]?.[brideLagnaLord] ?? 0;
    const avgRel = rel1 + rel2;

    const isFriendly = avgRel > 0;
    const isNeutral = avgRel === 0;

    items.push({
      id: "lagna-lord-maitri",
      category: "lagna",
      categoryLabel: "Lagna & Core Harmony",
      title: "Lagna Lords Mutual Friendship",
      detail: `Bride Lagna Lord: ${brideLagnaLord}, Groom Lagna Lord: ${groomLagnaLord}. Relationship: ${isFriendly
        ? "Natural Friends (Auspicious harmony)"
        : isNeutral
          ? "Neutral (Acceptable)"
          : "Inimical / Enemies (Friction prone)"
        }.`,
      status: isFriendly ? "pass" : isNeutral ? "warning" : "fail",
      target: "Pair",
    });
  }

  // --------------------------------------------------------------------------
  // 4. SEVENTH LORD DIGNITY (Categorized: seventh)
  // --------------------------------------------------------------------------
  if (marriageRules.checkSeventhLordDignity) {
    const check7th = (p: PersonCalculatedData, label: "Bride" | "Groom") => {
      const seventhRashi = (p.ascendantRasiIndex + 6) % 12;
      const seventhLordName = RASHI_LORDS[seventhRashi];
      const lordPlanet = p.planets.find((pl) => pl.name === seventhLordName);

      if (!lordPlanet) return;
      const isDebilitated = Boolean(
        lordPlanet.dignity?.includes("Debilitated") || lordPlanet.dignity?.includes("Neecha"),
      );
      const isCombust = Boolean(lordPlanet.isCombust);
      const houseFromLagna = getHouseFrom(getRashiFromDegree(lordPlanet.fullLongitude), p.ascendantRasiIndex);
      const isDusthana = [6, 8, 12].includes(houseFromLagna);

      const status = !isDebilitated && !isDusthana ? "pass" : isDebilitated ? "fail" : "warning";

      items.push({
        id: `${label.toLowerCase()}-7th-lord`,
        category: "seventh",
        categoryLabel: "7th House & Kalatra Dignity",
        title: `${label} 7th Lord (${seventhLordName}) Dignity`,
        detail: `7th Lord ${seventhLordName} is in House ${houseFromLagna} (${RASHI_NAMES[getRashiFromDegree(lordPlanet.fullLongitude)]
          }). ${isDebilitated
            ? "Debilitated (Neecha) — requires planetary strength remedy."
            : isCombust
              ? "Combust with Sun."
              : isDusthana
                ? "Occupies Dusthana (6/8/12)."
                : "Placed in auspicious house with good dignity."
          }`,
        status,
        target: label,
      });
    };

    check7th(bride, "Bride");
    check7th(groom, "Groom");
  }

  // --------------------------------------------------------------------------
  // 5. CHART BHAVA RULES (Categorized: placement, aspect, conjunction, rashi, avastha)
  // Evaluates target-specific rules for Bride, Groom, and Both
  // --------------------------------------------------------------------------
  const evaluateBhavaSet = (
    person: PersonCalculatedData,
    targetLabel: "Bride" | "Groom",
    selections: BhavaSelections,
  ) => {
    const activeKeys = Object.keys(selections).filter(
      (k) => selections[k]?.enabled && (selections[k]?.houses.length ?? 0) > 0,
    );
    if (!activeKeys.length) return;

    const planetsForBhava = person.planets.map((p) => ({
      name: p.name,
      longitude: p.fullLongitude,
      isRetrograde: p.isRetrograde,
      isCombust: p.isCombust,
      dignity: p.dignity,
    }));
    const lagnaNumber = person.ascendantRasiIndex + 1;

    for (const group of BHAVA_RULE_GROUPS) {
      if (group.category === "shuddhi") continue; // Exclude Bhava Shuddhi as requested

      for (const rule of group.rules) {
        const selection = selections[rule.key];
        if (!selection?.enabled || !selection.houses.length) continue;

        const singleSelection: BhavaSelections = { [rule.key]: selection };
        const evaluator = compileBhavaRules(singleSelection);
        const issues = evaluator(planetsForBhava, lagnaNumber);
        const passed = issues.length === 0;

        let catKey: ConditionCategoryKey = "placement";
        let catLabel = "Planetary Placement";
        if (group.category === "aspect") {
          catKey = "aspect";
          catLabel = "Aspects (Drishti)";
        } else if (group.category === "conjunction") {
          catKey = "conjunction";
          catLabel = "Conjunctions (Yuti)";
        } else if (group.category === "rashi") {
          catKey = "rashi";
          catLabel = "Rashi Placements";
        } else if (group.category === "avastha") {
          catKey = "avastha";
          catLabel = "Dignity & Avasthas";
        }

        const formatHouseList = (houses: number[]) =>
          houses.length === 1 ? `House ${houses[0]}` : `Houses ${houses.join(", ")}`;
        const formatRashiList = (houses: number[]) =>
          houses.map((r) => BHAVA_RASHI_NAMES[r - 1]?.name ?? String(r)).join(", ");
        const formatConjunctionList = (houses: number[]) =>
          houses
            .map((id) => CONJUNCTION_OPTIONS.find((o) => o.id === id)?.name ?? String(id))
            .join(", ");
        const formatAvasthaList = (kind: string, houses: number[]) =>
          kind === "avastha_lord"
            ? houses.map((h) => formatLordName(h)).join(", ")
            : houses.map((p) => formatPlanetName(PLANETS[p - 1] ?? "", "sanskrit")).join(", ");

        let titleSuffix = "";
        if (rule.kind === "rashi" || rule.kind === "lord_rashi") {
          titleSuffix = ` ${formatRashiList(selection.houses)}`;
        } else if (rule.kind === "conjunction" || rule.kind === "lord_conjunction") {
          titleSuffix = ` ${formatConjunctionList(selection.houses)}`;
        } else if (rule.kind === "avastha_lord" || rule.kind === "avastha_planet") {
          titleSuffix = `: ${formatAvasthaList(rule.kind, selection.houses)}`;
        } else {
          titleSuffix = ` ${formatHouseList(selection.houses)}`;
        }

        const formatPassDetail = (): string => {
          const isGroupTarget = rule.target === "Benefics" || rule.target === "Malefics";

          if (rule.kind === "placement" && rule.target) {
            if (!isGroupTarget) {
              const p = person.planets.find((pl) => pl.name === rule.target);
              if (p) {
                const rashiIdx = getRashiFromDegree(p.fullLongitude);
                const house = getHouseFrom(rashiIdx, person.ascendantRasiIndex);
                const pName = formatPlanetName(rule.target, "sanskrit");
                const houseText = formatHouseList(selection.houses);
                return rule.required
                  ? `${pName} is in House ${house} (${RASHI_NAMES[rashiIdx]}) — satisfies required ${houseText}.`
                  : `${pName} is in House ${house} (${RASHI_NAMES[rashiIdx]}) — clear of restricted ${houseText}.`;
              }
            }
            const houseText = formatHouseList(selection.houses);
            return rule.required
              ? `${rule.target} occupy ${houseText} in ${targetLabel}'s chart.`
              : `No ${rule.target.toLowerCase()} occupy ${houseText} in ${targetLabel}'s chart.`;
          }

          if (rule.kind === "lord_placement" && rule.target) {
            const lordHouseNum = Number(rule.target);
            const lordName = formatLordName(lordHouseNum);
            const lordSignIdx = (person.ascendantRasiIndex + lordHouseNum - 1) % 12;
            const lordPlanetName = RASHI_LORDS[lordSignIdx];
            const lordPlanet = person.planets.find((pl) => pl.name === lordPlanetName);
            if (lordPlanet) {
              const rashiIdx = getRashiFromDegree(lordPlanet.fullLongitude);
              const house = getHouseFrom(rashiIdx, person.ascendantRasiIndex);
              const lordDisplay = formatPlanetName(lordPlanetName, "sanskrit");
              const houseText = formatHouseList(selection.houses);
              return rule.required
                ? `${lordName} (${lordDisplay}) is in House ${house} (${RASHI_NAMES[rashiIdx]}) — satisfies required ${houseText}.`
                : `${lordName} (${lordDisplay}) is in House ${house} (${RASHI_NAMES[rashiIdx]}) — clear of restricted ${houseText}.`;
            }
          }

          if (rule.kind === "rashi" && rule.target) {
            const rashiText = formatRashiList(selection.houses);
            if (!isGroupTarget) {
              const p = person.planets.find((pl) => pl.name === rule.target);
              if (p) {
                const rashiIdx = getRashiFromDegree(p.fullLongitude);
                const pName = formatPlanetName(rule.target, "sanskrit");
                return rule.required
                  ? `${pName} is in ${RASHI_NAMES[rashiIdx]} — satisfies required ${rashiText}.`
                  : `${pName} is in ${RASHI_NAMES[rashiIdx]} — clear of restricted ${rashiText}.`;
              }
            }
            return rule.required
              ? `${rule.target} occupy ${rashiText} in ${targetLabel}'s chart.`
              : `No ${rule.target.toLowerCase()} occupy ${rashiText} in ${targetLabel}'s chart.`;
          }

          if (rule.kind === "lord_rashi" && rule.target) {
            const lordHouseNum = Number(rule.target);
            const lordName = formatLordName(lordHouseNum);
            const lordSignIdx = (person.ascendantRasiIndex + lordHouseNum - 1) % 12;
            const lordPlanetName = RASHI_LORDS[lordSignIdx];
            const lordPlanet = person.planets.find((pl) => pl.name === lordPlanetName);
            if (lordPlanet) {
              const rashiIdx = getRashiFromDegree(lordPlanet.fullLongitude);
              const lordDisplay = formatPlanetName(lordPlanetName, "sanskrit");
              const rashiText = formatRashiList(selection.houses);
              return rule.required
                ? `${lordName} (${lordDisplay}) is in ${RASHI_NAMES[rashiIdx]} — satisfies required ${rashiText}.`
                : `${lordName} (${lordDisplay}) is in ${RASHI_NAMES[rashiIdx]} — clear of restricted ${rashiText}.`;
            }
          }

          if (rule.kind === "aspect" || rule.kind === "lord_aspect") {
            const houseText = formatHouseList(selection.houses);
            return rule.required
              ? `Aspects required ${houseText} in ${targetLabel}'s chart.`
              : `Does not aspect restricted ${houseText} in ${targetLabel}'s chart.`;
          }

          if (rule.kind === "conjunction" || rule.kind === "lord_conjunction") {
            const conjText = formatConjunctionList(selection.houses);
            return rule.required
              ? `Conjoined with required ${conjText} in ${targetLabel}'s chart.`
              : `Not conjoined with restricted ${conjText} in ${targetLabel}'s chart.`;
          }

          if (rule.kind === "avastha_lord" || rule.kind === "avastha_planet") {
            const targetsText = formatAvasthaList(rule.kind, selection.houses);
            const avasthaWord =
              rule.target === "neecha"
                ? "Debilitated (Neecha)"
                : rule.target === "combust"
                  ? "Combust (Astangata)"
                  : "Retrograde (Vakri)";
            return `${targetsText} not ${avasthaWord} in ${targetLabel}'s chart.`;
          }

          return `Rule satisfied in ${targetLabel}'s chart.`;
        };

        const cleanIssues = issues
          .map((iss) => (iss.startsWith(`${rule.label}: `) ? iss.slice(rule.label.length + 2) : iss))
          .join("; ");

        items.push({
          id: `${targetLabel.toLowerCase()}-${rule.key}`,
          category: catKey,
          categoryLabel: catLabel,
          title: `${targetLabel}: ${rule.label}${titleSuffix}`,
          detail: passed ? formatPassDetail() : cleanIssues,
          status: passed ? "pass" : "fail",
          target: targetLabel,
        });
      }
    }
  };

  // Evaluate Bride-specific rules
  if (targetScope === "both" || targetScope === "bride") {
    evaluateBhavaSet(bride, "Bride", brideBhavaRules);
  }
  // Evaluate Groom-specific rules
  if (targetScope === "both" || targetScope === "groom") {
    evaluateBhavaSet(groom, "Groom", groomBhavaRules);
  }
  // Evaluate Both-shared rules
  if (targetScope === "both") {
    evaluateBhavaSet(bride, "Bride", bothBhavaRules);
    evaluateBhavaSet(groom, "Groom", bothBhavaRules);
  } else if (targetScope === "bride") {
    evaluateBhavaSet(bride, "Bride", bothBhavaRules);
  } else if (targetScope === "groom") {
    evaluateBhavaSet(groom, "Groom", bothBhavaRules);
  }

  // --------------------------------------------------------------------------
  // 6. CUSTOM CONDITIONS EVALUATION (Categorized: custom)
  // --------------------------------------------------------------------------
  if (customRules && customRules.length > 0) {
    const evaluateCustomForPerson = (
      person: PersonCalculatedData,
      targetLabel: "Bride" | "Groom",
    ) => {
      const scopeEvent = targetLabel === "Bride" ? "custom-match-bride" : "custom-match-groom";
      const personRules = customRules.filter(
        (r) =>
          r.events.length === 0 ||
          r.events.includes("marriage" as any) ||
          r.events.includes("custom-match-both" as any) ||
          r.events.includes(scopeEvent as any) ||
          Boolean(activeTopicId && r.events.includes(activeTopicId as any)),
      );
      if (personRules.length === 0) return;

      const planetsForBhava = person.planets.map((p) => ({
        name: p.name,
        longitude: p.fullLongitude,
        isRetrograde: p.isRetrograde,
        isCombust: p.isCombust,
        dignity: p.dignity,
      }));
      const lagnaNumber = person.ascendantRasiIndex + 1;
      const bhavaEvaluator = createBhavaEvaluator(planetsForBhava, lagnaNumber);
      const sunriseValues = {
        nakshatra: person.nakshatraIndex + 1,
        rashi: person.rashiIndex + 1,
      };

      for (const rule of personRules) {
        const result = evaluateCustomRule(rule, sunriseValues, bhavaEvaluator);
        const passed = result.status === true;
        items.push({
          id: `custom-${targetLabel.toLowerCase()}-${rule.id}`,
          category: "custom",
          categoryLabel: "Custom Conditions",
          title: `${targetLabel}: ${rule.name}`,
          detail: passed
            ? `Custom rule "${rule.name}" satisfied in ${targetLabel}'s chart.`
            : `Custom rule "${rule.name}" not satisfied in ${targetLabel}'s chart.`,
          status: passed ? "pass" : "fail",
          target: targetLabel,
          polarity: rulePolarity?.[rule.id],
        });
      }
    };

    if (targetScope === "both" || targetScope === "bride") {
      evaluateCustomForPerson(bride, "Bride");
    }
    if (targetScope === "both" || targetScope === "groom") {
      evaluateCustomForPerson(groom, "Groom");
    }
  }

  // --------------------------------------------------------------------------
  // CATEGORY GROUPING
  // --------------------------------------------------------------------------
  const CATEGORY_META: Record<ConditionCategoryKey, { label: string; icon: string }> = {
    ashtakuta: { label: "Ashtakuta Guna Milan", icon: "✨" },
    kuja: { label: "Kuja (Manglik) Dosha", icon: "🛡️" },
    lagna: { label: "Lagna & Core Harmony", icon: "🤝" },
    seventh: { label: "7th House & Kalatra Dignity", icon: "💍" },
    placement: { label: "Planetary House Placements", icon: "🪐" },
    aspect: { label: "Aspects (Drishti) on Houses", icon: "👁️" },
    conjunction: { label: "Conjunctions (Yuti)", icon: "🔗" },
    rashi: { label: "Zodiac Signs (Rashi Placement)", icon: "♈" },
    avastha: { label: "Dignity & Avasthas", icon: "⚡" },
    custom: { label: "Custom Conditions", icon: "🎯" },
  };

  const categories: MatchCategoryGroup[] = (
    Object.keys(CATEGORY_META) as ConditionCategoryKey[]
  ).map((key) => {
    const catItems = items.filter((i) => i.category === key);
    return {
      key,
      label: CATEGORY_META[key].label,
      icon: CATEGORY_META[key].icon,
      total: catItems.length,
      passed: catItems.filter((i) => i.status === "pass").length,
      warnings: catItems.filter((i) => i.status === "warning").length,
      failed: catItems.filter((i) => i.status === "fail").length,
      ignored: catItems.filter((i) => i.status === "ignored").length,
      items: catItems,
    };
  }).filter((cat) => cat.total > 0);

  // --------------------------------------------------------------------------
  // SUMMARY CALCULATIONS
  // --------------------------------------------------------------------------
  const activeItems = items.filter((i) => i.status !== "ignored");
  const total = activeItems.length;
  const passed = items.filter((i) => i.status === "pass").length;
  const warnings = items.filter((i) => i.status === "warning").length;
  const failed = items.filter((i) => i.status === "fail").length;
  const ignored = items.filter((i) => i.status === "ignored").length;
  const percentage = total > 0 ? Math.round(((passed + warnings * 0.5) / total) * 100) : 0;

  let verdict = "Challenging Compatibility — Caution & Discretion Advised";
  if (failed === 0 && percentage >= 85) {
    verdict = "Excellent Match — Highly Recommended";
  } else if (failed <= 1 && percentage >= 70) {
    verdict = "Moderate Match — Auspicious with Minor Cautions";
  } else if (failed <= 3 && percentage >= 50) {
    verdict = "Average Match — Discretion Advised";
  }

  return {
    total,
    passed,
    failed,
    warnings,
    ignored,
    percentage,
    verdict,
    ashtakutaScore: activeAshtakutaScore,
    ashtakutaMax: activeAshtakutaMax,
    items,
    categories,
  };
}
