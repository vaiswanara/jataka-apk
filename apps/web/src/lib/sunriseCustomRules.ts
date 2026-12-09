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
  { key: "P1", label: "P1 (Prashna Rashi)" },
  { key: "P2", label: "P2 (Prashna Hora)" },
  { key: "P3", label: "P3 (Prashna Drekkana)" },
  { key: "P4", label: "P4 (Prashna Chaturthamsha)" },
  { key: "P7", label: "P7 (Prashna Saptamsha)" },
  { key: "P9", label: "P9 (Prashna Navamsha)" },
  { key: "P10", label: "P10 (Prashna Dashamsha)" },
  { key: "P12", label: "P12 (Prashna Dwadashamsha)" },
  { key: "P16", label: "P16 (Prashna Shodashamsha)" },
  { key: "P24", label: "P24 (Prashna Chaturvimshamsha)" },
  { key: "P30", label: "P30 (Prashna Trimshamsha)" },
  { key: "P60", label: "P60 (Prashna Shashtiamsha)" },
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
  needsTime?: boolean;
};
export type CustomClause = { field: string; value: Value; negate: boolean; chart?: CustomChartKey };
export type CustomGroup = { mode: "all" | "any"; clauses: CustomClause[] };
export type FinderCustomRule = { id: string; name: string; note?: string; groups: CustomGroup[]; events: SunriseEvent[]; profileKey?: string };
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
      {
        key: `janmaLagna:${person}`, label: `Person ${person} Janma Lagna`,
        options: RASHI_NAMES.map(({ index: key, name }) => ({ key, label: name }))
      },
      {
        key: `muhurthaLagnaFromJanma:${person}`, label: `Person ${person} Muhurtha Lagna from Janma Lagna`,
        needsTime: true,
        options: BHAVA_NUMBERS.map((key) => ({ key, label: `Position ${key} from Janma Lagna` }))
      },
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
  key: index,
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
      { key: "classical:dignity:planet-combust", label: "Planet is Combust (Astangata)", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-retrograde", label: "Planet is Retrograde (Vakri)", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-nat-friend", label: "Planet in Natural Friend Sign (Naisargika Mitra)", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-nat-neutral", label: "Planet in Natural Neutral Sign (Naisargika Sama)", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-nat-enemy", label: "Planet in Natural Enemy Sign (Naisargika Shatru)", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-pm-friendly", label: "Planet in Friend / Great Friend Sign (F/GF - Panchadha)", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-pm-gf", label: "Planet in Great Friend Sign (GF - Panchadha)", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-pm-friend", label: "Planet in Friend Sign (F - Panchadha)", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-pm-neutral", label: "Planet in Neutral Sign (N - Panchadha)", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-pm-enemy", label: "Planet in Enemy Sign (E - Panchadha)", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:planet-pm-ge", label: "Planet in Great Enemy Sign (GE - Panchadha)", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord", label: "Bhava Lord is Exalted or Own Sign", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-own", label: "Bhava Lord is in Own Sign", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-exalted", label: "Bhava Lord is Exalted", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-debilitated", label: "Bhava Lord is Debilitated (Neecha)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-combust", label: "Bhava Lord is Combust (Astangata)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-retrograde", label: "Bhava Lord is Retrograde (Vakri)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-nat-friend", label: "Bhava Lord in Natural Friend Sign (Naisargika Mitra)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-nat-neutral", label: "Bhava Lord in Natural Neutral Sign (Naisargika Sama)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-nat-enemy", label: "Bhava Lord in Natural Enemy Sign (Naisargika Shatru)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-pm-friendly", label: "Bhava Lord in Friend / Great Friend Sign (F/GF - Panchadha)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-pm-gf", label: "Bhava Lord in Great Friend Sign (GF - Panchadha)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-pm-friend", label: "Bhava Lord in Friend Sign (F - Panchadha)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-pm-neutral", label: "Bhava Lord in Neutral Sign (N - Panchadha)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-pm-enemy", label: "Bhava Lord in Enemy Sign (E - Panchadha)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:dignity:lord-pm-ge", label: "Bhava Lord in Great Enemy Sign (GE - Panchadha)", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:strength:planet-strong", label: "Planet is Strong", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:strength:planet-weak", label: "Planet is Weak", options: DIGNITY_PLANET_OPTIONS, chartScoped: true },
      { key: "classical:strength:lord-strong", label: "Bhava Lord is Strong", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:strength:lord-weak", label: "Bhava Lord is Weak", options: DASHA_LORD_OPTIONS, chartScoped: true },
      { key: "classical:house-benefic-influence", label: "Favourable (Benefic) influence on House", options: DASHA_HOUSE_OPTIONS, chartScoped: true },
      { key: "classical:house-malefics-2plus", label: "Two or more Natural Malefics in House", options: DASHA_HOUSE_OPTIONS, chartScoped: true },
      { key: "classical:house-malefic-aspect", label: "Malefic Aspect on House", options: DASHA_HOUSE_OPTIONS, chartScoped: true },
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
    title: "Planet-to-Planet Conjunction (Yuti)",
    fields: PLANETS.map((planet) => ({
      key: `classical:planet-conj:${planet}`,
      label: `${formatPlanetName(planet, "sanskrit")} conjoined with`,
      options: ALL_PLANET_OPTIONS,
      chartScoped: true,
    })),
  },
  {
    title: "Planet-to-Planet Aspect (Drishti)",
    fields: PLANETS.map((planet) => ({
      key: `classical:planet-aspect:${planet}`,
      label: `${formatPlanetName(planet, "sanskrit")} aspects Planet`,
      options: ALL_PLANET_OPTIONS,
      chartScoped: true,
    })),
  },
  {
    title: "Planet-to-Lord Aspect (Drishti)",
    fields: PLANETS.map((planet) => ({
      key: `classical:planet-aspect-lord:${planet}`,
      label: `${formatPlanetName(planet, "sanskrit")} aspects Bhava Lord`,
      options: DASHA_LORD_OPTIONS,
      chartScoped: true,
    })),
  },
  {
    title: "Planet/Lord-to-Rashi Aspect (Drishti)",
    fields: [
      ...PLANETS.map((planet) => ({
        key: `classical:planet-aspect-rashi:${planet}`,
        label: `${formatPlanetName(planet, "sanskrit")} aspects Rashi`,
        options: DASHA_RASHI_OPTIONS,
        chartScoped: true,
      })),
      ...BHAVA_NUMBERS.map((house) => ({
        key: `classical:lord-aspect-rashi:${house}`,
        label: `${formatLordName(house)} aspects Rashi`,
        options: DASHA_RASHI_OPTIONS,
        chartScoped: true,
      })),
    ],
  },
  {
    title: "Lord-to-Planet Aspect (Drishti)",
    fields: LORD_NUMBERS.map((house) => ({
      key: `classical:lord-aspect-planet:${house}`,
      label: `${formatLordName(house)} aspects Planet`,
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
    title: "Lord-to-Lord Placement (Own Sign / Dispositor)",
    fields: [
      ...LORD_NUMBERS.map((house) => ({
        key: `classical:lord-in-sign:${house}`,
        label: `${formatLordName(house)} placed in own sign of`,
        options: DASHA_LORD_OPTIONS,
        chartScoped: true,
      })),
      ...PLANETS.map((planet) => ({
        key: `classical:planet-in-lord-sign:${planet}`,
        label: `${formatPlanetName(planet, "sanskrit")} placed in own sign of`,
        options: DASHA_LORD_OPTIONS,
        chartScoped: true,
      })),
      ...LORD_NUMBERS.map((house) => ({
        key: `classical:lord-in-planet-sign:${house}`,
        label: `${formatLordName(house)} placed in own sign of`,
        options: ALL_PLANET_OPTIONS,
        chartScoped: true,
      })),
      ...LORD_NUMBERS.map((house) => ({
        key: `classical:lord-owns-rashi:${house}`,
        label: `${formatLordName(house)} owns Rashi`,
        options: DASHA_RASHI_OPTIONS,
        chartScoped: true,
      })),
      ...PLANETS.map((planet) => ({
        key: `classical:planet-owns-rashi:${planet}`,
        label: `${formatPlanetName(planet, "sanskrit")} owns Rashi`,
        options: DASHA_RASHI_OPTIONS,
        chartScoped: true,
      })),
      ...LORD_NUMBERS.map((house) => ({
        key: `classical:lord-owns-house:${house}`,
        label: `${formatLordName(house)} owns House`,
        options: DASHA_HOUSE_OPTIONS,
        chartScoped: true,
      })),
      ...PLANETS.map((planet) => ({
        key: `classical:planet-owns-house:${planet}`,
        label: `${formatPlanetName(planet, "sanskrit")} owns House`,
        options: DASHA_HOUSE_OPTIONS,
        chartScoped: true,
      })),
      ...LORD_NUMBERS.map((house) => ({
        key: `classical:lord-is-planet:${house}`,
        label: `${formatLordName(house)} is Planet`,
        options: ALL_PLANET_OPTIONS,
        chartScoped: true,
      })),
    ],
  },
  {
    title: "Bhava Lord Conjoined with Planet",
    fields: LORD_NUMBERS.map((house) => ({
      key: `classical:lord-conj-planet:${house}`,
      label: `${formatLordName(house)} conjoined with Planet`,
      options: ALL_PLANET_OPTIONS,
      chartScoped: true,
    })),
  },
  {
    title: "Planet Conjoined with Bhava Lord",
    fields: PLANETS.map((planet) => ({
      key: `classical:planet-conj-lord:${planet}`,
      label: `${formatPlanetName(planet, "sanskrit")} conjoined with Bhava Lord`,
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
    title: "Placement from Janma Rashi / Lagna / Transit / Prashna",
    fields: [
      ...PLANETS.map((planet) => ({
        key: `classical:chandra:${planet}`,
        label: `${formatPlanetName(planet, "sanskrit")} from Janma Rashi (JR)`,
        options: DASHA_HOUSE_OPTIONS,
        chartScoped: true,
      })),
      ...(
        [
          ["jl", "Janma Lagna (JL)"],
          ["tr", "Transit Rashi (TR)"],
          ["tl", "Transit Lagna (TL)"],
          ["pr", "Prashna Rashi (PR)"],
          ["pl", "Prashna Lagna (PL)"],
        ] as const
      ).flatMap(([anchor, anchorLabel]) =>
        PLANETS.map((planet) => ({
          key: `classical:from-${anchor}:${planet}`,
          label: `${formatPlanetName(planet, "sanskrit")} from ${anchorLabel}`,
          options: DASHA_HOUSE_OPTIONS,
          chartScoped: true,
        })),
      ),
    ],
  },
  {
    title: "Ashtakavarga SAV Comparison",
    fields: BHAVA_NUMBERS.map((house) => ({
      key: `classical:sav-gt:${house}`,
      label: `House ${house} SAV >`,
      options: DASHA_HOUSE_OPTIONS,
    })),
  },
  {
    title: "Shadbala Lord Comparison",
    fields: BHAVA_NUMBERS.map((house) => ({
      key: `classical:shadbala-lord-gt:${house}`,
      label: `Lord ${house} Shadbala >`,
      options: DASHA_LORD_OPTIONS,
    })),
  },
  {
    title: "Transit Panchanga & Tara Bala",
    fields: [
      {
        key: "classical:transit:tara",
        label: "Transit Tara Bala",
        options: TARA_NAMES.map((label, idx) => ({ key: idx + 1, label: `${idx + 1}. ${label}` })),
        chartScoped: true,
      },
      {
        key: "classical:transit:vara",
        label: "Transit Vara (Weekday)",
        options: PANCHANGA_OPTIONS.vara,
        chartScoped: true,
      },
      {
        key: "classical:transit:tithi",
        label: "Transit Tithi",
        options: PANCHANGA_OPTIONS.tithi,
        chartScoped: true,
      },
      {
        key: "classical:transit:nakshatra",
        label: "Transit Nakshatra",
        options: PANCHANGA_OPTIONS.nakshatra,
        chartScoped: true,
      },
    ],
  },
  {
    title: "Transit Gochara Vedha",
    fields: ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"].map((planet) => ({
      key: `classical:transit:vedha:${planet}`,
      label: `Transit ${formatPlanetName(planet, "sanskrit")} Vedha`,
      options: [
        { key: "vedha", label: "Vedha (Obstruction)" },
        { key: "vama-vedha", label: "Vama Vedha (Vipareeta Vedha)" },
        { key: "none", label: "No Vedha" },
      ],
      chartScoped: true,
    })),
  },
  {
    title: "Nabhasa & Malika Yogas",
    fields: [
      {
        key: "classical:nabhasa:occupied-signs",
        label: "Nabhasa Occupied Signs (7 Planets)",
        options: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ key: n, label: `${n} Sign${n > 1 ? "s" : ""}` })),
        chartScoped: true,
      },
      {
        key: "classical:nabhasa:modality",
        label: "Nabhasa Asraya Modality",
        options: [
          { key: "movable", label: "Movable (Chara)" },
          { key: "fixed", label: "Fixed (Sthira)" },
          { key: "common", label: "Common (Dwiswabhava)" },
        ],
        chartScoped: true,
      },
      {
        key: "classical:nabhasa:pattern",
        label: "Nabhasa Akriti Pattern",
        options: [
          { key: "yupa", label: "Yupa (H1–H4)" },
          { key: "ishu", label: "Ishu (H4–H7)" },
          { key: "sakti", label: "Sakti (H7–H10)" },
          { key: "danda", label: "Danda (H10–H1)" },
          { key: "nav", label: "Nav (H1–H7)" },
          { key: "kuta", label: "Kuta (H4–H10)" },
          { key: "chhatra", label: "Chhatra (H7–H1)" },
          { key: "chapa", label: "Chapa (H10–H4)" },
          { key: "ardha-chandra", label: "Ardha Chandra (7 houses from Panapara/Apoklima)" },
          { key: "chakra", label: "Chakra (Odd Houses 1,3,5,7,9,11)" },
          { key: "samudra", label: "Samudra (Even Houses 2,4,6,8,10,12)" },
          { key: "gada", label: "Gada (2 Adjacent Kendras)" },
          { key: "sakata-nabhasa", label: "Sakata (H1 & H7)" },
          { key: "vihaga", label: "Vihaga (H4 & H10)" },
          { key: "vajra", label: "Vajra (Benefics H1/H7, Malefics H4/H10)" },
          { key: "yava", label: "Yava (Malefics H1/H7, Benefics H4/H10)" },
          { key: "sringhataka", label: "Sringhataka (H1, H5, H9)" },
          { key: "hala", label: "Hala (Other Trikonas)" },
          { key: "kamala", label: "Kamala (All 4 Kendras)" },
          { key: "vapee", label: "Vapee (All Panaparas or Apoklimas)" },
        ],
        chartScoped: true,
      },
      {
        key: "classical:malika:from-house",
        label: "Malika Yoga (7 Contiguous Houses from)",
        options: DASHA_HOUSE_OPTIONS,
        chartScoped: true,
      },
    ],
  },
  {
    title: "Birth Time, Moon Paksha, Lagna & Arudha",
    fields: [
      {
        key: "classical:birth:day-night",
        label: "Birth Time",
        options: [
          { key: "day", label: "Day Birth (Divabala)" },
          { key: "night", label: "Night Birth (Ratribala)" },
        ],
      },
      {
        key: "classical:moon:paksha",
        label: "Moon Paksha Phase",
        options: [
          { key: "waxing", label: "Waxing (Shukla Paksha)" },
          { key: "waning", label: "Waning (Krishna Paksha)" },
          { key: "full", label: "Full Moon (Pournami)" },
        ],
      },
      {
        key: "classical:lagna:rashi",
        label: "Lagna Rashi",
        options: DASHA_RASHI_OPTIONS,
        chartScoped: true,
      },
      {
        key: "classical:lagna:modality",
        label: "Lagna Modality",
        options: [
          { key: "movable", label: "Movable (Chara)" },
          { key: "fixed", label: "Fixed (Sthira)" },
          { key: "common", label: "Common (Dwiswabhava)" },
        ],
        chartScoped: true,
      },
      {
        key: "classical:arudha:al-a12-conj",
        label: "Arudha AL & A12 Lords Conjoined",
        options: [{ key: "yes", label: "Yes" }],
        chartScoped: true,
      },
    ],
  },
  {
    title: "Planet Degree in Sign (0°–29°)",
    fields: PLANETS.map((planet) => ({
      key: `classical:planet-degree:${planet}`,
      label: `${formatPlanetName(planet, "sanskrit")} Degree in Sign`,
      options: Array.from({ length: 30 }, (_, d) => ({ key: d, label: `${d}°` })),
      chartScoped: true,
    })),
  },
  {
    title: "Gulika / Mandi",
    fields: [
      {
        key: "classical:gulika:house",
        label: "Gulika in House",
        options: DASHA_HOUSE_OPTIONS,
        chartScoped: true,
      },
      {
        key: "classical:gulika:conj-planet",
        label: "Gulika Conjoined with Planet",
        options: ALL_PLANET_OPTIONS,
        chartScoped: true,
      },
      {
        key: "classical:gulika:conj-lord",
        label: "Gulika Conjoined with Bhava Lord",
        options: DASHA_LORD_OPTIONS,
        chartScoped: true,
      },
    ],
  },
  {
    title: "Shodashavarga Amsa & D60 Shashtiamsa",
    fields: [
      ...PLANETS.map((planet) => ({
        key: `classical:varga-amsa:planet:${planet}`,
        label: `${formatPlanetName(planet, "sanskrit")} Shodashavarga Amsa`,
        options: [
          { key: "parijatamsa", label: "Parijatamsa (2+)" },
          { key: "uttamamsa", label: "Uttamamsa (3+)" },
          { key: "gopuramsa", label: "Gopuramsa (4+)" },
          { key: "simhasanamsa", label: "Simhasanamsa (5+)" },
          { key: "parvatamsa", label: "Parvatamsa (6+)" },
          { key: "vaiseshikamsa", label: "Vaiseshikamsa (13+)" },
        ],
      })),
      ...LORD_NUMBERS.map((house) => ({
        key: `classical:varga-amsa:lord:${house}`,
        label: `${formatLordName(house)} Shodashavarga Amsa`,
        options: [
          { key: "parijatamsa", label: "Parijatamsa (2+)" },
          { key: "uttamamsa", label: "Uttamamsa (3+)" },
          { key: "gopuramsa", label: "Gopuramsa (4+)" },
          { key: "simhasanamsa", label: "Simhasanamsa (5+)" },
          { key: "parvatamsa", label: "Parvatamsa (6+)" },
          { key: "vaiseshikamsa", label: "Vaiseshikamsa (13+)" },
        ],
      })),
      ...PLANETS.map((planet) => ({
        key: `classical:d60-amsa:planet:${planet}`,
        label: `${formatPlanetName(planet, "sanskrit")} D60 Shashtiamsa`,
        options: [
          { key: "benefic", label: "Benefic Shashtiamsa" },
          { key: "cruel", label: "Cruel Shashtiamsa" },
          { key: "mrudwamsa", label: "Mrudwamsa" },
          { key: "preta-puriha", label: "Preta Puriha" },
        ],
      })),
      ...LORD_NUMBERS.map((house) => ({
        key: `classical:d60-amsa:lord:${house}`,
        label: `${formatLordName(house)} D60 Shashtiamsa`,
        options: [
          { key: "benefic", label: "Benefic Shashtiamsa" },
          { key: "cruel", label: "Cruel Shashtiamsa" },
          { key: "mrudwamsa", label: "Mrudwamsa" },
          { key: "preta-puriha", label: "Preta Puriha" },
        ],
      })),
    ],
  },
  {
    title: "Navamsa Dispositor (Lord of D9 Sign)",
    fields: [
      ...["Moon", "Sun", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "L1", "L2", "L3", "L4", "L5", "L6", "L7", "L9", "L10", "L11"].flatMap((subj) => {
        const sLabel = subj.startsWith("L") ? formatLordName(Number(subj.slice(1))) : formatPlanetName(subj, "sanskrit");
        return [
          {
            key: `classical:d9-lord:house:${subj}`,
            label: `D9 Lord of ${sLabel} in House`,
            options: DASHA_HOUSE_OPTIONS,
          },
          {
            key: `classical:d9-lord:dignity:${subj}`,
            label: `D9 Lord of ${sLabel} Dignity`,
            options: [
              { key: "own", label: "Own Sign" },
              { key: "exalted", label: "Exalted" },
              { key: "debilitated", label: "Debilitated" },
              { key: "friendly", label: "Friendly" },
            ],
          },
          {
            key: `classical:d9-lord:conj-lord:${subj}`,
            label: `D9 Lord of ${sLabel} Conjoined with Lord`,
            options: DASHA_LORD_OPTIONS,
          },
        ];
      }),
    ],
  },
  {
    title: "Papakartari, Dynamic Counts & Chained Yogas",
    fields: [
      ...PLANETS.map((planet) => ({
        key: `classical:papakartari:planet:${planet}`,
        label: `${formatPlanetName(planet, "sanskrit")} in Papakartari`,
        options: [{ key: "yes", label: "Yes (Hemmed by Malefics)" }],
      })),
      ...LORD_NUMBERS.map((house) => ({
        key: `classical:papakartari:lord:${house}`,
        label: `${formatLordName(house)} in Papakartari`,
        options: [{ key: "yes", label: "Yes (Hemmed by Malefics)" }],
      })),
      ...[...PLANETS, ...LORD_NUMBERS.map((h) => `L${h}`)].map((subj) => {
        const sLabel = subj.startsWith("L") ? formatLordName(Number(subj.slice(1))) : formatPlanetName(subj, "sanskrit");
        return {
          key: `classical:d9-sign:quality:${subj}`,
          label: `${sLabel} Navamsa Sign Quality`,
          options: [
            { key: "benefic", label: "Benefic Sign" },
            { key: "cruel", label: "Cruel / Malefic Sign" },
            { key: "movable", label: "Movable Sign" },
            { key: "fixed", label: "Fixed Sign" },
            { key: "common", label: "Common Sign" },
            { key: "own-exalted-friendly", label: "Own / Exalted / Friendly" },
          ],
        };
      }),
      {
        key: "classical:count:exalted-or-own-kendra",
        label: "Planets in Own/Exalted in Kendras (Min)",
        options: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ key: n, label: `${n}+` })),
      },
      {
        key: "classical:count:exalted",
        label: "Exalted Planets Count (Min)",
        options: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ key: n, label: `${n}+` })),
      },
      {
        key: "classical:count:digbala",
        label: "Planets with Digbala Count (Min)",
        options: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ key: n, label: `${n}+` })),
      },
      {
        key: "classical:dynamic:debil-exalted-d9",
        label: "Debilitated Planet Exalted in D9",
        options: [{ key: "yes", label: "Yes" }],
      },
      {
        key: "classical:dynamic:debil-retro-or-dispositor-kendra",
        label: "Neecha Bhanga / Bright Debilitated Planet",
        options: [{ key: "yes", label: "Yes" }],
      },
      {
        key: "classical:dynamic:exalted-d9-lord-kendra-trikona",
        label: "Exalted Planet D9-Lord Strong in Kendra/Trikona",
        options: [{ key: "yes", label: "Yes" }],
      },
      {
        key: "classical:chain:pushkala",
        label: "Pushkala Yoga Chain",
        options: [{ key: "yes", label: "Yes" }],
      },
      {
        key: "classical:chain:parijatha",
        label: "Parijatha Yoga Chain",
        options: [{ key: "yes", label: "Yes" }],
      },
      {
        key: "classical:chain:swaveerya-2",
        label: "Swaveeryaddhana (2) Chain",
        options: [{ key: "yes", label: "Yes" }],
      },
      {
        key: "classical:chain:anthya-dhana",
        label: "Anthya Vayasi Dhana Chain",
        options: [{ key: "yes", label: "Yes" }],
      },
      {
        key: "classical:chain:balya-dhana",
        label: "Balya Dhana Chain",
        options: [{ key: "yes", label: "Yes" }],
      },
      {
        key: "classical:chain:yuddha-praveena",
        label: "Yuddha Praveena Chain",
        options: [{ key: "yes", label: "Yes" }],
      },
      {
        key: "classical:chain:matrunasa-2",
        label: "Matrunasa (2) Chain",
        options: [{ key: "yes", label: "Yes" }],
      },
      {
        key: "classical:chain:vahana-2",
        label: "Vahana (2) Chain",
        options: [{ key: "yes", label: "Yes" }],
      },
    ],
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

export function customField(key: string): Field {
  const staticField = fields.get(key);
  if (staticField) return staticField;
  if (key.startsWith("xchart:")) {
    const [, leftChart, rightChart, op, subj] = key.split(":");
    if (leftChart && rightChart && op && subj) {
      const subjLabel = /^L(\d+)$/.test(subj) ? formatLordName(Number(subj.slice(1))) : formatPlanetName(subj, "sanskrit");
      if (op === "in-house" || op === "aspects-house" || op === "conj-house" || op.startsWith("from-")) {
        let verb = "";
        if (op === "in-house") verb = `in ${rightChart}`;
        else if (op === "aspects-house") verb = `aspects ${rightChart}`;
        else if (op === "conj-house") verb = `conjunct ${rightChart}`;
        else if (op === "from-lagna") verb = `from ${rightChart} Lagna`;
        else if (op === "from-ch") verb = `from ${rightChart} Chandra`;
        else {
          const anchor = op.slice("from-".length);
          const isValidHouse = /^H(\d+)$/.test(anchor) && Number(anchor.slice(1)) >= 1 && Number(anchor.slice(1)) <= 12;
          const isValidLord = /^L(\d+)$/.test(anchor) && Number(anchor.slice(1)) >= 1 && Number(anchor.slice(1)) <= 12;
          const isValidPlanet = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"].includes(anchor);
          if (!isValidHouse && !isValidLord && !isValidPlanet) {
            return undefined as unknown as Field;
          }
          const anchorLabel = isValidHouse
            ? `House ${anchor.slice(1)}`
            : isValidLord
              ? formatLordName(Number(anchor.slice(1)))
              : formatPlanetName(anchor, "sanskrit");
          verb = `from ${rightChart} ${anchorLabel}`;
        }
        return {
          key,
          label: `${leftChart}.${subjLabel} ${verb}`,
          options: DASHA_HOUSE_OPTIONS,
          chartScoped: true,
        };
      }
      if (op === "aspects-planet" || op === "conj-planet") {
        return {
          key,
          label: `${leftChart}.${subjLabel} ${op === "aspects-planet" ? "aspects" : "conjunct"} ${rightChart}`,
          options: DASHA_PLANET_OPTIONS,
          chartScoped: true,
        };
      }
      if (op === "aspects-lord" || op === "conj-lord") {
        return {
          key,
          label: `${leftChart}.${subjLabel} ${op === "aspects-lord" ? "aspects" : "conjunct"} ${rightChart}`,
          options: DASHA_LORD_OPTIONS,
          chartScoped: true,
        };
      }
    }
  }
  return undefined as unknown as Field;
}

export function customRuleNeedsTime(rule: FinderCustomRule) {
  return rule.groups.some(({ clauses }) => clauses.some(({ field }) => {
    const resolved = customField(field);
    return Boolean(resolved?.bhava || resolved?.needsTime);
  }));
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isClause(value: unknown): value is CustomClause {
  if (!isObject(value) || typeof value.field !== "string" || typeof value.negate !== "boolean") return false;
  if (value.chart !== undefined && !isCustomChartKey(value.chart)) return false;
  const field = customField(value.field);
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
  if (clause.field.startsWith("classical:transit:vedha:")) {
    const planet = clause.field.slice("classical:transit:vedha:".length);
    const valText =
      clause.value === "vama-vedha" ? "Vama Vedha (Vipareeta Vedha)" :
      clause.value === "vedha" ? "Vedha" :
      "No Vedha";
    return `T1.${planet} ${clause.negate ? "does not have" : "has"} ${valText}`;
  }
  const field = customField(clause.field);
  if (!field) return `${clause.field} ${clause.value}`;
  const value = field.options.find(({ key }) => key === clause.value)?.label ?? String(clause.value);
  const prefix = (field.bhava || field.chartScoped) && clause.chart && clause.chart !== "D1" ? `[${clause.chart}] ` : "";
  if (clause.field.startsWith("dasha:") && clause.field.endsWith(":lord")) {
    const periodLabel = field.label.replace(/\s+owns$/, "");
    return `${prefix}${periodLabel} ${clause.negate ? "does not own" : "owns"} ${value}`;
  }
  if (clause.field.startsWith("dasha:") && (clause.field.endsWith(":house") || clause.field.endsWith(":rashi"))) {
    const periodLabel = field.label.replace(/\s+in\s+(?:House|Rashi)$/, "");
    const suffix = clause.field.endsWith(":rashi") ? " Rashi" : "";
    return `${prefix}${periodLabel} ${clause.negate ? "is not in" : "is in"} ${value}${suffix}`;
  }
  if (clause.field === "classical:house-benefic-influence") {
    return `${prefix}${value} ${clause.negate ? "does not have" : "has"} Favourable (Benefic) influence`;
  }
  if (clause.field === "classical:house-malefics-2plus") {
    return `${prefix}${value} ${clause.negate ? "does not have 2+ Malefics" : "has 2+ Natural Malefics"}`;
  }
  if (clause.field === "classical:house-malefic-aspect") {
    return `${prefix}${value} ${clause.negate ? "does not have" : "has"} Malefic Aspect`;
  }
  if (clause.field === "classical:pushkara:planet") {
    return `${prefix}${value} ${clause.negate ? "is not in" : "is in"} Pushkara Navamsha`;
  }
  if (clause.field === "classical:bav:4plus" || clause.field === "classical:bav:5plus") {
    const min = clause.field.endsWith("4plus") ? 4 : 5;
    return `${prefix}${value} ${clause.negate ? `BAV < ${min} Bindus` : `BAV >= ${min} Bindus`}`;
  }
  if (clause.field.startsWith("classical:planet-house-assoc:")) {
    const subj = field.label.replace(/\s+influences House$/, "");
    return `${prefix}${subj} ${clause.negate ? "does not influence" : "influences"} ${value}`;
  }
  if (clause.field.startsWith("classical:dignity:") || clause.field.startsWith("classical:strength:")) {
    const rest = field.label.replace(/^(?:Planet|Bhava Lord)\s+/, "");
    if (rest.startsWith("is ")) {
      return `${prefix}${value} ${clause.negate ? "is not " : "is "}${rest.slice(3)}`;
    }
    return `${prefix}${value} ${clause.negate ? "is not " : "is "}${rest}`;
  }
  const aspectMatch = /^(.+?)\s+aspects(?:\s+(?:Planet|Bhava Lord))?$/.exec(field.label);
  if (aspectMatch) {
    return `${prefix}${aspectMatch[1]} ${clause.negate ? "does not aspect" : "aspects"} ${value}`;
  }
  const relMatch = /^(.+?)\s+((?:favourably |adversely )?associated with|conjoined with)(?:\s+(?:Planet|Bhava Lord|House))?$/.exec(field.label);
  if (relMatch) {
    return `${prefix}${relMatch[1]} ${clause.negate ? "is not" : "is"} ${relMatch[2]} ${value}`;
  }
  if (clause.field.startsWith("classical:lord-is-planet:")) {
    const subj = field.label.replace(/\s+is Planet$/, "");
    return `${prefix}${subj} ${clause.negate ? "is not" : "is"} ${value}`;
  }
  if (
    clause.field.startsWith("classical:lord-in-sign:") ||
    clause.field.startsWith("classical:planet-in-lord-sign:") ||
    clause.field.startsWith("classical:lord-in-planet-sign:")
  ) {
    const subj = field.label.replace(/\s+placed in own sign of$/, "");
    return `${prefix}${subj} ${clause.negate ? "is not placed in own sign of" : "is placed in own sign of"} ${value}`;
  }
  if (clause.field.startsWith("classical:parivartana:")) {
    const subj = field.label.replace(/\s+Parivartana with$/, "");
    return `${prefix}${subj} ${clause.negate ? "is not in" : "is in"} Parivartana with ${value}`;
  }
  if (clause.field.startsWith("xchart:")) {
    const [, , , op] = clause.field.split(":");
    if (op === "in-house" || op.startsWith("from-")) {
      return `${field.label} ${clause.negate ? "notin" : "in"} ${value}`;
    }
    if (op === "aspects-house" || op === "aspects-planet" || op === "aspects-lord") {
      return `${field.label}.${value}${clause.negate ? " (not)" : ""}`;
    }
    return `${field.label}.${value}${clause.negate ? " (not)" : ""}`;
  }
  if (clause.field.startsWith("classical:chandra:") || clause.field.startsWith("classical:from-")) {
    return `${prefix}${field.label} ${clause.negate ? "is not in" : "is in"} ${value}`;
  }
  if (clause.field.startsWith("classical:sav-gt:") || clause.field.startsWith("classical:shadbala-lord-gt:")) {
    const left = field.label.replace(/\s*>$/, "");
    return `${prefix}${left} ${clause.negate ? "is not >" : ">"} ${value}`;
  }
  return `${prefix}${field.label}${field.bhava ? ": " : clause.negate ? " is not " : " is "}${value}`;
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
      if (!field) return { status: null, actual: undefined };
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
