import { TARA_NAMES } from "./bala";
import {
  BHAVA_NUMBERS,
  BHAVA_RULE_GROUPS,
  CONJUNCTION_OPTIONS,
  LORD_NUMBERS,
  PLANETS,
  RASHI_NAMES,
  formatLordName,
  type BhavaRule,
  type createBhavaEvaluator,
} from "./sunriseBhavaRules";
import { isSunriseEvent, type SunriseEvent } from "./sunriseEventRules";
import { PANCHANGA_OPTIONS, formatPlanetName } from "./settings";

type Value = string | number;
type Field = { key: string; label: string; options: readonly { key: Value; label: string }[]; bhava?: BhavaRule };
export type CustomClause = { field: string; value: Value; negate: boolean };
export type CustomGroup = { mode: "all" | "any"; clauses: CustomClause[] };
export type FinderCustomRule = { id: string; name: string; groups: CustomGroup[]; events: SunriseEvent[] };
export type CustomSunriseValues = Record<string, Value>;
export type RuleStatus = boolean | null;

export const CUSTOM_FIELD_GROUPS: { title: string; fields: Field[] }[] = [
  { title: "Panchanga at sunrise", fields: [
    { key: "tithi", label: "Tithi", options: PANCHANGA_OPTIONS.tithi },
    { key: "vara", label: "Weekday", options: PANCHANGA_OPTIONS.vara },
    { key: "nakshatra", label: "Nakshatra", options: PANCHANGA_OPTIONS.nakshatra },
    { key: "yoga", label: "Yoga", options: PANCHANGA_OPTIONS.yoga },
    { key: "karana", label: "Karana", options: PANCHANGA_OPTIONS.karana },
    { key: "masa", label: "Masa", options: PANCHANGA_OPTIONS.masa },
  ] },
  ...[1, 2].map((person) => ({ title: `Person ${person} at sunrise`, fields: [
    { key: `taraBala:${person}`, label: `Person ${person} Tara Bala`,
      options: TARA_NAMES.map((label, index) => ({ key: index + 1, label })) },
    ...["Chandra", "Guru"].map((name) => ({ key: `${name.toLowerCase()}Bala:${person}`, label: `Person ${person} ${name} Bala`,
      options: BHAVA_NUMBERS.map((key) => ({ key, label: `Position ${key} from Janma Rashi` })) })),
  ] })),
  ...BHAVA_RULE_GROUPS.map(({ title, rules }) => ({ title: `${title} at Muhurtha time`, fields: rules.map((bhava) => ({
    key: `bhava:${bhava.key}`, label: bhava.label, bhava,
    options: bhava.kind === "rashi" || bhava.kind === "lord_rashi"
      ? RASHI_NAMES.map(({ index: key, name }) => ({ key, label: name }))
      : bhava.kind === "avastha_lord"
      ? LORD_NUMBERS.map((key) => ({ key, label: formatLordName(key) }))
      : bhava.kind === "avastha_planet"
      ? (bhava.target === "combust" || bhava.target === "retrograde" ? [3, 4, 5, 6, 7] : [1, 2, 3, 4, 5, 6, 7, 8, 9])
          .map((key) => ({ key, label: formatPlanetName(PLANETS[key - 1], "sanskrit") }))
      : bhava.kind === "conjunction" || bhava.kind === "lord_conjunction"
      ? CONJUNCTION_OPTIONS.map(({ id: key, name: label }) => ({ key, label }))
      : BHAVA_NUMBERS.map((key) => ({ key, label: `House ${key}` })),
  })) })),
];

const fields = new Map(CUSTOM_FIELD_GROUPS.flatMap(({ fields }) => fields.map((field) => [field.key, field])));
const STORAGE_KEY = "ejataka-muhurtha-finder-custom-rules";

function starterRules(): FinderCustomRule[] {
  return [{
    id: "example-fifth-house",
    name: "Example: Guru or Sukra in the 5th; no Shani aspect",
    events: [],
    groups: [
      { mode: "any", clauses: [
        { field: "bhava:placement:Jupiter:require", value: 5, negate: false },
        { field: "bhava:placement:Venus:require", value: 5, negate: false },
      ] },
      { mode: "all", clauses: [
        { field: "bhava:aspect:Saturn:exclude", value: 5, negate: false },
      ] },
    ],
  }];
}

export function customField(key: string) {
  return fields.get(key)!;
}

export function customRuleNeedsTime(rule: FinderCustomRule) {
  return rule.groups.some(({ clauses }) => clauses.some(({ field }) => Boolean(customField(field).bhava)));
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isClause(value: unknown): value is CustomClause {
  if (!isObject(value) || typeof value.field !== "string" || typeof value.negate !== "boolean") return false;
  const field = fields.get(value.field);
  return Boolean(field && !(field.bhava && value.negate) && field.options.some(({ key }) => key === value.value));
}

export function isCustomRuleList(input: unknown): input is FinderCustomRule[] {
  if (!Array.isArray(input)) return false;
  const ids = new Set<string>();
  for (const rule of input) {
    if (!isObject(rule) || typeof rule.id !== "string" || !rule.id || ids.has(rule.id)
      || typeof rule.name !== "string" || !rule.name.trim() || rule.name.length > 80
      || !Array.isArray(rule.events) || !rule.events.every(isSunriseEvent)
      || !Array.isArray(rule.groups) || !rule.groups.length || !rule.groups.every((group) =>
        isObject(group) && (group.mode === "all" || group.mode === "any")
        && Array.isArray(group.clauses) && group.clauses.length > 0 && group.clauses.every(isClause))) return false;
    ids.add(rule.id);
  }
  return true;
}

export function readCustomRules(): FinderCustomRule[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    // The wrapped format preserves an intentionally emptied list.
    if (isObject(stored) && isCustomRuleList(stored.rules)) return stored.rules;
    if (isCustomRuleList(stored) && stored.length) return stored;
  } catch { /* The starter can also be viewed without browser storage. */ }
  return starterRules();
}

export function writeCustomRules(rules: FinderCustomRule[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ rules }));
}

export function customClauseLabel(clause: CustomClause) {
  const field = customField(clause.field);
  const value = field.options.find(({ key }) => key === clause.value)?.label;
  return `${field.label} ${field.bhava ? "" : clause.negate ? "is not " : "is "}${value}`;
}

function combine(statuses: RuleStatus[], mode: "all" | "any"): RuleStatus {
  const decisive = mode === "any";
  if (statuses.includes(decisive)) return decisive;
  return statuses.includes(null) ? null : !decisive;
}

export function evaluateCustomRule(
  rule: FinderCustomRule, sunrise: CustomSunriseValues, evaluateBhava?: ReturnType<typeof createBhavaEvaluator>,
) {
  const groups = rule.groups.map(({ mode, clauses }) => {
    const results = clauses.map((clause) => {
      const field = customField(clause.field);
      const actual = sunrise[clause.field];
      const status = field.bhava
        ? evaluateBhava ? evaluateBhava(field.bhava, [Number(clause.value)]).length === 0 : null
        : actual === undefined ? null : (actual === clause.value) !== clause.negate;
      return { status, actual: field.options.find(({ key }) => key === actual)?.label };
    });
    return { status: combine(results.map(({ status }) => status), mode), mode, results };
  });
  return { status: combine(groups.map(({ status }) => status), "all"), groups };
}
