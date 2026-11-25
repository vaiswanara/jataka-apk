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

export const CUSTOM_CHART_OPTIONS = [
  { key: "D1", label: "D1 (Natal Rashi)" },
  { key: "D2", label: "D2 (Natal Hora)" },
  { key: "D3", label: "D3 (Natal Drekkana)" },
  { key: "D4", label: "D4 (Natal Chaturthamsha)" },
  { key: "D7", label: "D7 (Natal Saptamsha)" },
  { key: "D9", label: "D9 (Natal Navamsha)" },
  { key: "D10", label: "D10 (Natal Dashamsha)" },
  { key: "D12", label: "D12 (Natal Dwadashamsha)" },
  { key: "D16", label: "D16 (Natal Shodashamsha)" },
  { key: "D24", label: "D24 (Natal Chaturvimshamsha)" },
  { key: "D30", label: "D30 (Natal Trimshamsha)" },
  { key: "D60", label: "D60 (Natal Shashtiamsha)" },
  { key: "T1", label: "T1 (Transit Rashi)" },
  { key: "T2", label: "T2 (Transit Hora)" },
  { key: "T3", label: "T3 (Transit Drekkana)" },
  { key: "T4", label: "T4 (Transit Chaturthamsha)" },
  { key: "T7", label: "T7 (Transit Saptamsha)" },
  { key: "T9", label: "T9 (Transit Navamsha)" },
  { key: "T10", label: "T10 (Transit Dashamsha)" },
  { key: "T12", label: "T12 (Transit Dwadashamsha)" },
  { key: "T16", label: "T16 (Transit Shodashamsha)" },
  { key: "T24", label: "T24 (Transit Chaturvimshamsha)" },
  { key: "T30", label: "T30 (Transit Trimshamsha)" },
  { key: "T60", label: "T60 (Transit Shashtiamsha)" },
] as const;

export type CustomChartKey = (typeof CUSTOM_CHART_OPTIONS)[number]["key"];
const CUSTOM_CHART_KEYS = new Set<string>(CUSTOM_CHART_OPTIONS.map((o) => o.key));

export function isCustomChartKey(value: unknown): value is CustomChartKey {
  return typeof value === "string" && CUSTOM_CHART_KEYS.has(value);
}

type Value = string | number;
type Field = {
  key: string;
  label: string;
  options: readonly { key: Value; label: string }[];
  bhava?: BhavaRule;
  chartScoped?: boolean;
};
export type CustomClause = { field: string; value: Value; negate: boolean; chart?: CustomChartKey };
export type CustomGroup = { mode: "all" | "any"; clauses: CustomClause[] };
export type FinderCustomRule = { id: string; name: string; note?: string; groups: CustomGroup[]; events: SunriseEvent[] };
export type CustomSunriseValues = Record<string, Value | Value[]>;
export type RuleStatus = boolean | null;

export const CUSTOM_FIELD_GROUPS: { title: string; fields: Field[] }[] = [
  {
    title: "Panchanga at sunrise", fields: [
      { key: "tithi", label: "Tithi", options: PANCHANGA_OPTIONS.tithi },
      { key: "vara", label: "Weekday", options: PANCHANGA_OPTIONS.vara },
      { key: "nakshatra", label: "Nakshatra", options: PANCHANGA_OPTIONS.nakshatra },
      { key: "yoga", label: "Yoga", options: PANCHANGA_OPTIONS.yoga },
      { key: "karana", label: "Karana", options: PANCHANGA_OPTIONS.karana },
      { key: "masa", label: "Masa", options: PANCHANGA_OPTIONS.masa },
    ]
  },
  ...[1, 2].map((person) => ({
    title: `Person ${person} at sunrise`, fields: [
      {
        key: `taraBala:${person}`, label: `Person ${person} Tara Bala`,
        options: TARA_NAMES.map((label, index) => ({ key: index + 1, label }))
      },
      ...["Chandra", "Guru"].map((name) => ({
        key: `${name.toLowerCase()}Bala:${person}`, label: `Person ${person} ${name} Bala`,
        options: BHAVA_NUMBERS.map((key) => ({ key, label: `Position ${key} from Janma Rashi` }))
      })),
    ]
  })),
  ...BHAVA_RULE_GROUPS.map(({ title, rules }) => ({
    title: `${title} at Muhurtha time`, fields: rules.map((bhava) => ({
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
    }))
  })),
];

const DASHA_PLANET_OPTIONS = PLANETS.map((planet) => ({
  key: planet,
  label: formatPlanetName(planet, "sanskrit"),
}));

const DASHA_HOUSE_OPTIONS = BHAVA_NUMBERS.map((key) => ({
  key,
  label: `House ${key}`,
}));

const DASHA_LORD_OPTIONS = LORD_NUMBERS.map((key) => ({
  key,
  label: formatLordName(key),
}));

const DASHA_RASHI_OPTIONS = RASHI_NAMES.map(({ index, name }) => ({
  key: index + 1,
  label: name,
}));

export const JATAKA_DASHA_FIELD_GROUP: { title: string; fields: Field[] } = {
  title: "Vimshottari Dasha at Target Date",
  fields: [
    { key: "dasha:md", label: "Mahadasha Lord", options: DASHA_PLANET_OPTIONS },
    { key: "dasha:ad", label: "Antardasha Lord", options: DASHA_PLANET_OPTIONS },
    { key: "dasha:pd", label: "Pratyantardasha Lord", options: DASHA_PLANET_OPTIONS },
    { key: "dasha:md:lord", label: "Mahadasha Lord owns", options: DASHA_LORD_OPTIONS, chartScoped: true },
    { key: "dasha:ad:lord", label: "Antardasha Lord owns", options: DASHA_LORD_OPTIONS, chartScoped: true },
    { key: "dasha:pd:lord", label: "Pratyantardasha Lord owns", options: DASHA_LORD_OPTIONS, chartScoped: true },
    { key: "dasha:md:house", label: "Mahadasha Lord in House", options: DASHA_HOUSE_OPTIONS, chartScoped: true },
    { key: "dasha:ad:house", label: "Antardasha Lord in House", options: DASHA_HOUSE_OPTIONS, chartScoped: true },
    { key: "dasha:pd:house", label: "Pratyantardasha Lord in House", options: DASHA_HOUSE_OPTIONS, chartScoped: true },
    { key: "dasha:md:rashi", label: "Mahadasha Lord in Rashi", options: DASHA_RASHI_OPTIONS, chartScoped: true },
    { key: "dasha:ad:rashi", label: "Antardasha Lord in Rashi", options: DASHA_RASHI_OPTIONS, chartScoped: true },
    { key: "dasha:pd:rashi", label: "Pratyantardasha Lord in Rashi", options: DASHA_RASHI_OPTIONS, chartScoped: true },
  ],
};

const DIGNITY_PLANET_OPTIONS = PLANETS.slice(0, 7).map((planet) => ({
  key: planet,
  label: formatPlanetName(planet, "sanskrit"),
}));

const ALL_PLANET_OPTIONS = PLANETS.map((planet) => ({
  key: planet,
  label: formatPlanetName(planet, "sanskrit"),
}));

const PUSHKARA_POINT_OPTIONS = [
  { key: "Lagna", label: "Lagna" },
  ...PLANETS.map((planet) => ({ key: planet, label: formatPlanetName(planet, "sanskrit") })),
];

export const JATAKA_CLASSICAL_FIELD_GROUPS: { title: string; fields: Field[] }[] = [
  {
    title: "Dignity & Strength (Uchcha / Swakshetra / Bala)",
    fields: [
      { key: "classical:dignity:planet", label: "Planet is Exalted or Own Sign", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-own", label: "Planet is in Own Sign", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-exalted", label: "Planet is Exalted", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-debilitated", label: "Planet is Debilitated (Neecha)", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord", label: "Bhava Lord is Exalted or Own Sign", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-own", label: "Bhava Lord is in Own Sign", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-exalted", label: "Bhava Lord is Exalted", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-debilitated", label: "Bhava Lord is Debilitated (Neecha)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:strength:lord-strong", label: "Bhava Lord is Strong", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:strength:lord-weak", label: "Bhava Lord is Weak", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:house-benefic-influence", label: "Favourable (Benefic) influence on House", options: DASHA_HOUSE_OPTIONS, chartScoped: true },
      { key: "classical:pushkara:planet", label: "In Pushkara Navamsha", options: PUSHKARA_POINT_OPTIONS },
      { key: "classical:bav:4plus", label: "Planet BAV >= 4 Bindus", options: DIGNITY_PLANET_OPTIONS },
      { key: "classical:bav:5plus", label: "Planet BAV >= 5 Bindus", options: DIGNITY_PLANET_OPTIONS },
    ],
  },
  {
    title: "Planet-to-Planet Association",
    fields: PLANETS.map((planet) => ({
      key: `classical:planet-assoc:${planet}`,
      label: `${formatPlanetName(planet, "sanskrit")} associated with`,
      options: ALL_PLANET_OPTIONS,
      chartScoped: true,
    })),
  },
  {
    title: "Planet Influence on House",
    fields: PLANETS.map((planet) => ({
      key: `classical:planet-house-assoc:${planet}`,
      label: `${formatPlanetName(planet, "sanskrit")} influences House`,
      options: DASHA_HOUSE_OPTIONS,
      chartScoped: true,
    })),
  },
  {
    title: "Bhava Lord Association with House",
    fields: LORD_NUMBERS.map((house) => ({
      key: `classical:lord-house-assoc:${house}`,
      label: `${formatLordName(house)} associated with House`,
      options: DASHA_HOUSE_OPTIONS,
      chartScoped: true,
    })),
  },
  {
    title: "Lord-to-Lord Favourable & Adverse Association",
    fields: [
      ...LORD_NUMBERS.map((house) => ({
        key: `classical:lord-fav-assoc:${house}`,
        label: `${formatLordName(house)} favourably associated with`,
        options: DASHA_LORD_OPTIONS,
        chartScoped: true,
      })),
      ...LORD_NUMBERS.map((house) => ({
        key: `classical:lord-adv-assoc:${house}`,
        label: `${formatLordName(house)} adversely associated with`,
        options: DASHA_LORD_OPTIONS,
        chartScoped: true,
      })),
    ],
  },
  {
    title: "Lord-to-Lord Conjunction",
    fields: LORD_NUMBERS.map((house) => ({
      key: `classical:lord-conj:${house}`,
      label: `${formatLordName(house)} conjoined with`,
      options: DASHA_LORD_OPTIONS,
      chartScoped: true,
    })),
  },
  {
    title: "Lord-to-Lord Aspect",
    fields: LORD_NUMBERS.map((house) => ({
      key: `classical:lord-aspect:${house}`,
      label: `${formatLordName(house)} aspects`,
      options: DASHA_LORD_OPTIONS,
      chartScoped: true,
    })),
  },
  {
    title: "Parivartana (Mutual Exchange)",
    fields: LORD_NUMBERS.map((house) => ({
      key: `classical:parivartana:${house}`,
      label: `${formatLordName(house)} Parivartana with`,
      options: DASHA_LORD_OPTIONS,
      chartScoped: true,
    })),
  },
  {
    title: "Placement from Chandra (Moon)",
    fields: PLANETS.map((planet) => ({
      key: `classical:chandra:${planet}`,
      label: `${formatPlanetName(planet, "sanskrit")} from Chandra`,
      options: DASHA_HOUSE_OPTIONS,
      chartScoped: true,
    })),
  },
  {
    title: "Ashtakavarga SAV Comparison",
    fields: BHAVA_NUMBERS.map((house) => ({
      key: `classical:sav-gt:${house}`,
      label: `House ${house} SAV >`,
      options: DASHA_HOUSE_OPTIONS,
    })),
  },
];

const fields = new Map(
  [...CUSTOM_FIELD_GROUPS, JATAKA_DASHA_FIELD_GROUP, ...JATAKA_CLASSICAL_FIELD_GROUPS].flatMap(({ fields }) =>
    fields.map((field) => [field.key, field]),
  ),
);
const STORAGE_KEY = "ejataka-muhurtha-finder-custom-rules";

function starterRules(): FinderCustomRule[] {
  return [{
    id: "example-fifth-house",
    name: "Example: Guru or Sukra in the 5th; no Shani aspect",
    events: [],
    groups: [
      {
        mode: "any", clauses: [
          { field: "bhava:placement:Jupiter:require", value: 5, negate: false },
          { field: "bhava:placement:Venus:require", value: 5, negate: false },
        ]
      },
      {
        mode: "all", clauses: [
          { field: "bhava:aspect:Saturn:exclude", value: 5, negate: false },
        ]
      },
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
  if (value.chart !== undefined && !isCustomChartKey(value.chart)) return false;
  const field = fields.get(value.field);
  return Boolean(field && !(field.bhava && value.negate) && field.options.some(({ key }) => key === value.value));
}

export function isCustomRuleList(input: unknown): input is FinderCustomRule[] {
  if (!Array.isArray(input)) return false;
  const ids = new Set<string>();
  for (const rule of input) {
    if (!isObject(rule) || typeof rule.id !== "string" || !rule.id || ids.has(rule.id)
      || typeof rule.name !== "string" || !rule.name.trim() || rule.name.length > 80
      || (rule.note !== undefined && (typeof rule.note !== "string" || rule.note.length > 160))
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
  const prefix = (field.bhava || field.chartScoped) && clause.chart && clause.chart !== "D1" ? `[${clause.chart}] ` : "";
  return `${prefix}${field.label} ${field.bhava ? "" : clause.negate ? "is not " : "is "}${value}`;
}

function combine(statuses: RuleStatus[], mode: "all" | "any"): RuleStatus {
  const decisive = mode === "any";
  if (statuses.includes(decisive)) return decisive;
  return statuses.includes(null) ? null : !decisive;
}

export function evaluateCustomRule(
  rule: FinderCustomRule,
  sunrise: CustomSunriseValues,
  evaluateBhava?: ReturnType<typeof createBhavaEvaluator>,
  getChartBhavaEvaluator?: (chartKey: CustomChartKey) => ReturnType<typeof createBhavaEvaluator> | undefined,
  getChartDashaValue?: (fieldKey: string, chartKey: CustomChartKey) => Value | Value[] | undefined,
) {
  const groups = rule.groups.map(({ mode, clauses }) => {
    const results = clauses.map((clause) => {
      const field = customField(clause.field);
      const chartKey = clause.chart ?? "D1";
      const actual = field.chartScoped && getChartDashaValue
        ? getChartDashaValue(clause.field, chartKey)
        : sunrise[clause.field];
      const evaluator = field.bhava
        ? getChartBhavaEvaluator
          ? getChartBhavaEvaluator(chartKey)
          : evaluateBhava
        : undefined;
      const matches = Array.isArray(actual)
        ? actual.includes(clause.value)
        : actual === clause.value;
      const status = field.bhava
        ? evaluator ? evaluator(field.bhava, [Number(clause.value)]).length === 0 : null
        : actual === undefined ? null : matches !== clause.negate;
      const actualLabel = Array.isArray(actual)
        ? actual.map((v) => field.options.find(({ key }) => key === v)?.label ?? String(v)).join(", ")
        : field.options.find(({ key }) => key === actual)?.label;
      return { status, actual: actualLabel };
    });
    return { status: combine(results.map(({ status }) => status), mode), mode, results };
  });
  return { status: combine(groups.map(({ status }) => status), "all"), groups };
}
