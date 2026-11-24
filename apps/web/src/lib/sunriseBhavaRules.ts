import type { PlanetRow } from "../engine/panchangam";
import { bhavaFromLagna, getFullGrahaAspects } from "./bhavaExplorer";
import { ordinal } from "./doshas";
import { rashiIndex } from "./format";
import { formatPlanetName } from "./settings";
import { natureOf } from "./topicStrength";

export const BHAVA_NUMBERS = Array.from({ length: 12 }, (_, index) => index + 1);
const PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
export const KENDRAS = [1, 4, 7, 10];
export const MALEFIC_PLACEMENT_EXCLUSION = "placement:Malefics:exclude";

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
  kind: "empty" | "placement" | "aspect" | "rashi";
  target?: string;
  required?: boolean;
};

function grahaRules(kind: "placement" | "aspect" | "rashi", targets: string[]): BhavaRule[] {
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

export const BHAVA_RULE_GROUPS: { title: string; rules: BhavaRule[] }[] = [
  { title: "Bhava Shuddhi", rules: [{ key: "empty", label: "Houses must be empty", kind: "empty" }] },
  { title: "Graha Placement", rules: grahaRules("placement", ["Benefics", "Malefics", ...PLANETS]) },
  { title: "Graha Drishti", rules: grahaRules("aspect", ["Benefics", "Malefics", ...PLANETS.filter(getFullGrahaAspects)]) },
  { title: "Graha Rashi Placement", rules: grahaRules("rashi", ["Benefics", "Malefics", ...PLANETS]) },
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
    const impossible = (rule.kind === "placement" || rule.kind === "rashi") && !isGroup(rule.target)
      ? rule.houses.every((house) => forbidden.has(house))
      : rule.houses.some((house) => forbidden.has(house));
    if (impossible) {
      const term = rule.kind === "rashi" ? "signs" : "houses";
      return `${rule.label} conflicts with a restriction on the selected ${term}.`;
    }
  }
  return "";
}

export function bhavaRuleLabels(selections: BhavaSelections) {
  return activeRules(selections).map(({ label, houses, kind }) => {
    if (kind === "rashi") {
      const names = houses.map((rashiNum) => {
        const item = RASHI_NAMES[rashiNum - 1];
        return item ? item.name : String(rashiNum);
      });
      return `${label}: ${names.join(", ")}`;
    }
    return `${label}: ${houses.join(", ")}`;
  });
}

export function compileBhavaRules(selections: BhavaSelections) {
  const rules = activeRules(selections);
  const needsAspects = rules.some(({ kind }) => kind === "aspect");
  return (planets: Pick<PlanetRow, "name" | "longitude">[], lagna: number) => {
    if (!rules.length) return [];
    const failedHouses = createBhavaEvaluator(planets, lagna, needsAspects);
    const issues: string[] = [];
    for (const rule of rules) {
      const failed = failedHouses(rule, rule.houses);
      if (!failed.length) continue;
      let detail: string;
      if (rule.kind === "rashi") {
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

export function createBhavaEvaluator(planets: Pick<PlanetRow, "name" | "longitude">[], lagna: number, needsAspects = true) {
  const positions = planets.map(({ name, longitude }) => {
    const house = bhavaFromLagna(rashiIndex(longitude), lagna);
    const rashi = rashiIndex(longitude) + 1;
    const aspects = needsAspects ? getFullGrahaAspects(name)?.map((offset) => (house + offset - 2) % 12 + 1) : undefined;
    return { name, house, rashi, aspects };
  });
  return ({ kind, target, required }: BhavaRule, houses: number[]) => {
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
