import type { PlanetRow } from "../engine/panchangam";
import { bhavaFromLagna, getFullGrahaAspects } from "./bhavaExplorer";
import { ordinal } from "./doshas";
import { rashiIndex } from "./format";
import { formatPlanetName } from "./settings";
import { natureOf } from "./topicStrength";

export const BHAVA_NUMBERS = Array.from({ length: 12 }, (_, index) => index + 1);
export const PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"] as const;
export const KENDRAS = [1, 4, 7, 10];
export const MALEFIC_PLACEMENT_EXCLUSION = "placement:Malefics:exclude";

export const LORD_NUMBERS = Array.from({ length: 12 }, (_, index) => index + 1);

export function formatLordName(house: number): string {
  if (house === 1) return "Lagna Lord (1st Lord)";
  if (house === 2) return "2nd Lord";
  if (house === 3) return "3rd Lord";
  return `${house}th Lord`;
}

export const RASHI_LORDS = [
  "Mars",     // 0: Mesha
  "Venus",    // 1: Vrishabha
  "Mercury",  // 2: Mithuna
  "Moon",     // 3: Karkataka
  "Sun",      // 4: Simha
  "Mercury",  // 5: Kanya
  "Venus",    // 6: Tula
  "Mars",     // 7: Vrischika
  "Jupiter",  // 8: Dhanus
  "Saturn",   // 9: Makara
  "Saturn",   // 10: Kumbha
  "Jupiter",  // 11: Meena
] as const;

export function getHouseLord(house: number, lagnaRashiIndex: number): string {
  const signIndex = ((lagnaRashiIndex + house - 1) % 12 + 12) % 12;
  return RASHI_LORDS[signIndex];
}

export const DEBILITATION_SIGNS: Record<string, number> = {
  Sun: 7,      // Tula
  Moon: 8,     // Vrischika
  Mars: 4,     // Karkataka
  Mercury: 12, // Meena
  Jupiter: 10, // Makara
  Venus: 6,    // Kanya
  Saturn: 1,   // Mesha
  Rahu: 8,     // Vrischika
  Ketu: 2,     // Vrishabha
};

export function isPlanetDebilitated(
  planet: Pick<PlanetRow, "name" | "longitude"> & Partial<Pick<PlanetRow, "dignity">>
): boolean {
  if (planet.dignity?.toLowerCase() === "debilitated") return true;
  const rashi = rashiIndex(planet.longitude) + 1;
  return rashi === DEBILITATION_SIGNS[planet.name];
}

export function isPlanetCombust(
  planet: Pick<PlanetRow, "name" | "longitude"> & Partial<Pick<PlanetRow, "isCombust">>,
  sun?: Pick<PlanetRow, "name" | "longitude">
): boolean {
  if (typeof planet.isCombust === "boolean") return planet.isCombust;
  if (!sun || planet.name === "Sun" || planet.name === "Rahu" || planet.name === "Ketu") return false;
  const limits: Record<string, number> = {
    Moon: 12,
    Mars: 17,
    Mercury: 14,
    Jupiter: 11,
    Venus: 10,
    Saturn: 15,
  };
  const limit = limits[planet.name];
  if (!limit) return false;
  const diff = Math.abs((((planet.longitude - sun.longitude) % 360) + 540) % 360 - 180);
  return diff <= limit;
}

export const RASHI_NAMES: ReadonlyArray<{ index: number; name: string; short: string }> = [
  { index: 1, name: "Mesha", short: "Me" },
  { index: 2, name: "Vrishabha", short: "Vr" },
  { index: 3, name: "Mithuna", short: "Mi" },
  { index: 4, name: "Karkataka", short: "Ka" },
  { index: 5, name: "Simha", short: "Si" },
  { index: 6, name: "Kanya", short: "Kn" },
  { index: 7, name: "Tula", short: "Tu" },
  { index: 8, name: "Vrischika", short: "Vk" },
  { index: 9, name: "Dhanus", short: "Dh" },
  { index: 10, name: "Makara", short: "Ma" },
  { index: 11, name: "Kumbha", short: "Ku" },
  { index: 12, name: "Meena", short: "Mn" },
];

export type BhavaRule = {
  key: string;
  label: string;
  kind: "empty" | "placement" | "aspect" | "rashi" | "lord_placement" | "lord_rashi" | "avastha_lord" | "avastha_planet";
  target?: string;
  required?: boolean;
};

function grahaRules(kind: "placement" | "aspect" | "rashi", targets: readonly string[]): BhavaRule[] {
  return targets.flatMap((target) => [true, false].map((required) => ({
    key: `${kind}:${target}:${required ? "require" : "exclude"}`,
    kind, target, required,
    label: kind === "aspect"
      ? `${formatPlanetName(target, "sanskrit")} ${required ? "must aspect" : "must not aspect"}`
      : kind === "rashi"
      ? `${formatPlanetName(target, "sanskrit")} ${required ? "must occupy Rashi" : "must not occupy Rashi"}`
      : `${formatPlanetName(target, "sanskrit")} ${required ? "must occupy" : "must not occupy"}`,
  })));
}

function lordRules(kind: "lord_placement" | "lord_rashi"): BhavaRule[] {
  return LORD_NUMBERS.flatMap((house) => [true, false].map((required) => ({
    key: `${kind}:${house}:${required ? "require" : "exclude"}`,
    kind,
    target: String(house),
    required,
    label: kind === "lord_rashi"
      ? `${formatLordName(house)} ${required ? "must occupy Rashi" : "must not occupy Rashi"}`
      : `${formatLordName(house)} ${required ? "must occupy" : "must not occupy"}`,
  })));
}

function avasthaRules(): BhavaRule[] {
  return [
    { key: "avastha:lord:neecha", kind: "avastha_lord", target: "neecha", required: false, label: "Lords must not be Debilitated (Neecha)" },
    { key: "avastha:lord:combust", kind: "avastha_lord", target: "combust", required: false, label: "Lords must not be Combust (Astangata)" },
    { key: "avastha:lord:retrograde", kind: "avastha_lord", target: "retrograde", required: false, label: "Lords must not be Retrograde (Vakri)" },
    { key: "avastha:planet:neecha", kind: "avastha_planet", target: "neecha", required: false, label: "Planets must not be Debilitated (Neecha)" },
    { key: "avastha:planet:combust", kind: "avastha_planet", target: "combust", required: false, label: "Planets must not be Combust (Astangata)" },
    { key: "avastha:planet:retrograde", kind: "avastha_planet", target: "retrograde", required: false, label: "Planets must not be Retrograde (Vakri)" },
  ];
}

export const BHAVA_RULE_GROUPS: { title: string; rules: BhavaRule[] }[] = [
  { title: "Bhava Shuddhi", rules: [{ key: "empty", label: "Houses must be empty", kind: "empty" }] },
  { title: "Graha Placement", rules: grahaRules("placement", ["Benefics", "Malefics", ...PLANETS]) },
  { title: "Graha Drishti", rules: grahaRules("aspect", ["Benefics", "Malefics", ...PLANETS.filter(getFullGrahaAspects)]) },
  { title: "Graha Rashi Placement", rules: grahaRules("rashi", ["Benefics", "Malefics", ...PLANETS]) },
  { title: "Bhava Lord Placement", rules: lordRules("lord_placement") },
  { title: "Bhava Lord Rashi Placement", rules: lordRules("lord_rashi") },
  { title: "Graha & Lord Avasthelu (Dignity & Motion)", rules: avasthaRules() },
];

export type BhavaSelections = Record<string, { enabled: boolean; houses: number[] }>;

export function normalizeBhavaSelections(input: unknown): BhavaSelections {
  if (!input || typeof input !== "object") return {};
  const result: BhavaSelections = {};
  for (const { rules } of BHAVA_RULE_GROUPS) {
    for (const { key } of rules) {
      const choice = (input as Record<string, unknown>)[key] as Partial<BhavaSelections[string]> | undefined;
      const houses = choice?.houses;
      if (typeof choice?.enabled === "boolean" && Array.isArray(houses)) {
        result[key] = { enabled: choice.enabled, houses: BHAVA_NUMBERS.filter((house) => houses.includes(house)) };
      }
    }
  }
  return result;
}

function activeRules(selections: BhavaSelections) {
  return BHAVA_RULE_GROUPS.flatMap(({ rules }) => rules.flatMap((rule) => {
    const selection = selections[rule.key];
    return selection?.enabled && selection.houses.length ? [{ ...rule, houses: selection.houses }] : [];
  }));
}

function isGroup(target: string | undefined) {
  return target === "Benefics" || target === "Malefics";
}

function matchesTarget(name: string, target: string | undefined) {
  if (!isGroup(target)) return name === target;
  return name !== "Sun" && natureOf(name) === (target === "Benefics" ? "benefic" : "malefic");
}

export function bhavaRuleConflict(selections: BhavaSelections) {
  const rules = activeRules(selections);
  const empty = rules.find(({ kind }) => kind === "empty")?.houses ?? [];
  for (const rule of rules.filter(({ required }) => required)) {
    const forbidden = new Set(rules.filter(({ kind, target, required }) => kind === rule.kind && required === false
      && (target === rule.target || (!isGroup(rule.target) && matchesTarget(rule.target ?? "", target))))
      .flatMap(({ houses }) => houses));
    if (rule.kind === "placement") {
      empty.forEach((house) => forbidden.add(house));
    }
    const impossible = (rule.kind === "placement" || rule.kind === "rashi" || rule.kind === "lord_placement" || rule.kind === "lord_rashi") && !isGroup(rule.target)
      ? rule.houses.every((house) => forbidden.has(house))
      : rule.houses.some((house) => forbidden.has(house));
    if (impossible) {
      const term = (rule.kind === "rashi" || rule.kind === "lord_rashi") ? "signs" : "houses";
      return `${rule.label} conflicts with a restriction on the selected ${term}.`;
    }
  }
  return "";
}

export function bhavaRuleLabels(selections: BhavaSelections) {
  return activeRules(selections).map(({ label, houses, kind }) => {
    if (kind === "rashi" || kind === "lord_rashi") {
      const names = houses.map((rashiNum) => {
        const item = RASHI_NAMES[rashiNum - 1];
        return item ? item.name : String(rashiNum);
      });
      return `${label}: ${names.join(", ")}`;
    }
    if (kind === "avastha_lord") {
      const names = houses.map((h) => formatLordName(h));
      return `${label}: ${names.join(", ")}`;
    }
    if (kind === "avastha_planet") {
      const names = houses.map((p) => formatPlanetName(PLANETS[p - 1], "sanskrit"));
      return `${label}: ${names.join(", ")}`;
    }
    return `${label}: ${houses.join(", ")}`;
  });
}

export function compileBhavaRules(selections: BhavaSelections) {
  const rules = activeRules(selections);
  const needsAspects = rules.some(({ kind }) => kind === "aspect");
  return (
    planets: (Pick<PlanetRow, "name" | "longitude"> & Partial<Pick<PlanetRow, "isRetrograde" | "isCombust" | "dignity">>)[],
    lagna: number,
  ) => {
    if (!rules.length) return [];
    const failedHouses = createBhavaEvaluator(planets, lagna, needsAspects);
    const issues: string[] = [];
    for (const rule of rules) {
      const failed = failedHouses(rule, rule.houses);
      if (!failed.length) continue;
      let detail: string;
      if (rule.kind === "lord_placement") {
        detail = rule.required
          ? `One of houses ${rule.houses.join(", ")}`
          : `Occupies house ${failed.join(", ")}`;
      } else if (rule.kind === "lord_rashi") {
        detail = rule.required
          ? `One of signs ${rule.houses.map((h) => RASHI_NAMES[h - 1]?.name ?? String(h)).join(", ")}`
          : `Occupies sign ${failed.map((h) => RASHI_NAMES[h - 1]?.name ?? String(h)).join(", ")}`;
      } else if (rule.kind === "avastha_lord") {
        detail = `${failed.map((h) => formatLordName(h)).join(", ")} failed`;
      } else if (rule.kind === "avastha_planet") {
        detail = `${failed.map((p) => formatPlanetName(PLANETS[p - 1], "sanskrit")).join(", ")} failed`;
      } else if (rule.kind === "rashi") {
        if (rule.required && !isGroup(rule.target)) {
          const names = rule.houses.map((h) => RASHI_NAMES[h - 1]?.name ?? String(h)).join(", ");
          detail = `One of signs ${names}`;
        } else {
          const names = failed.map((h) => RASHI_NAMES[h - 1]?.name ?? String(h)).join(", ");
          detail = `${names} sign selection failed`;
        }
      } else {
        detail = rule.required && rule.kind === "placement" && !isGroup(rule.target)
          ? `One of houses ${rule.houses.join(", ")}`
          : `${failed.map(ordinal).join(", ")} house selection failed`;
      }
      issues.push(`${rule.label}: ${detail}`);
    }
    return issues;
  };
}

export function createBhavaEvaluator(
  planets: (Pick<PlanetRow, "name" | "longitude"> & Partial<Pick<PlanetRow, "isRetrograde" | "isCombust" | "dignity">>)[],
  lagna: number,
  needsAspects = true,
) {
  const sunPlanet = planets.find(({ name }) => name === "Sun");
  const positions = planets.map((p) => {
    const { name, longitude } = p;
    const house = bhavaFromLagna(rashiIndex(longitude), lagna);
    const rashi = rashiIndex(longitude) + 1;
    const aspects = needsAspects ? getFullGrahaAspects(name)?.map((offset) => (house + offset - 2) % 12 + 1) : undefined;
    const isDebilitated = isPlanetDebilitated(p);
    const isCombust = isPlanetCombust(p, sunPlanet);
    const isRetrograde = Boolean(p.isRetrograde);
    return { name, house, rashi, aspects, isDebilitated, isCombust, isRetrograde };
  });

  return ({ kind, target, required }: BhavaRule, houses: number[]) => {
    if (kind === "lord_placement" || kind === "lord_rashi") {
      const lordNumber = Number(target);
      const lordName = getHouseLord(lordNumber, lagna);
      const lordPos = positions.find((p) => p.name === lordName);
      if (!lordPos) return [];
      const actual = kind === "lord_placement" ? lordPos.house : lordPos.rashi;
      const matches = houses.includes(actual);
      if (required) return matches ? [] : houses;
      return matches ? [actual] : [];
    }

    if (kind === "avastha_lord") {
      const failedLords: number[] = [];
      for (const lordNumber of houses) {
        const lordName = getHouseLord(lordNumber, lagna);
        const lordPos = positions.find((p) => p.name === lordName);
        if (!lordPos) continue;
        if (target === "neecha" && lordPos.isDebilitated) failedLords.push(lordNumber);
        else if (target === "combust" && lordPos.isCombust) failedLords.push(lordNumber);
        else if (target === "retrograde" && lordPos.isRetrograde) failedLords.push(lordNumber);
      }
      return failedLords;
    }

    if (kind === "avastha_planet") {
      const failedPlanets: number[] = [];
      for (const planetIndex of houses) {
        const planetName = PLANETS[planetIndex - 1];
        const planetPos = positions.find((p) => p.name === planetName);
        if (!planetPos) continue;
        if (target === "neecha" && planetPos.isDebilitated) failedPlanets.push(planetIndex);
        else if (target === "combust" && planetPos.isCombust) failedPlanets.push(planetIndex);
        else if (target === "retrograde" && planetPos.isRetrograde) failedPlanets.push(planetIndex);
      }
      return failedPlanets;
    }

    const affected = kind === "rashi"
      ? positions.filter(({ name }) => matchesTarget(name, target)).map(({ rashi }) => rashi)
      : kind === "empty"
      ? positions.map(({ house }) => house)
      : positions
          .filter(({ name }) => matchesTarget(name, target))
          .flatMap(({ house, aspects }) => kind === "aspect" ? aspects ?? [] : [house]);
    const matched = houses.filter((house) => affected.includes(house));
    if (required && (kind === "placement" || kind === "rashi") && !isGroup(target)) return matched.length ? [] : houses;
    return required ? houses.filter((house) => !matched.includes(house)) : matched;
  };
}
