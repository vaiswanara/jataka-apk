import { bhavaFromLagna } from "./bhavaExplorer";
import { computeDivisionalChart, DIVISIONAL_CHARTS, type JatakaCalculationResult } from "./jataka";
import { formatPlanetName, formatRashiName, type AppSettings } from "./settings";

export const BATCH_VARGA_OPTIONS = DIVISIONAL_CHARTS;

export const VARGA_FILTER_PLANETS = [
  "Sun",
  "Moon",
  "Mars",
  "Mercury",
  "Jupiter",
  "Venus",
  "Saturn",
  "Rahu",
  "Ketu",
] as const;

export type VargaFilterPlanet = (typeof VARGA_FILTER_PLANETS)[number];

export type VargaFilterCondition =
  | "any"
  | "kendra"
  | "trikona"
  | "dusthana"
  | "vargottama"
  | `h${number}`;

export const VARGA_FILTER_CONDITIONS: ReadonlyArray<{ value: VargaFilterCondition; label: string }> = [
  { value: "any", label: "Any placement" },
  { value: "kendra", label: "In Kendra (H1, 4, 7, 10)" },
  { value: "trikona", label: "In Trikona (H1, 5, 9)" },
  { value: "dusthana", label: "In Dusthana (H6, 8, 12)" },
  { value: "vargottama", label: "Vargottama (D1 = D9)" },
  ...Array.from({ length: 12 }, (_, idx) => ({
    value: `h${idx + 1}` as VargaFilterCondition,
    label: `In House ${idx + 1}`,
  })),
];

export interface VargaBatchMetrics {
  vargaLagnaRasiIndex: number;
  vargaLagnaName: string;
  vargottamaNames: string[];
  focusPlanetSummary: string;
  focusPlanetHouse: number | null;
  matchesFilter: boolean;
}

export function computeVargaBatchMetrics(params: {
  chart: JatakaCalculationResult;
  varga: number;
  filterPlanet: VargaFilterPlanet;
  filterCondition: VargaFilterCondition;
  planetNaming: AppSettings["planetNaming"];
  rashiNaming: AppSettings["rashiNaming"];
}): VargaBatchMetrics {
  const { chart, varga, filterPlanet, filterCondition, planetNaming, rashiNaming } = params;
  const div = computeDivisionalChart(varga, chart.ascendant, chart.planets);
  const vargaLagnaRasiIndex = div.ascendantRasiIndex;
  const vargaLagnaName = formatRashiName(vargaLagnaRasiIndex, rashiNaming);

  const vargottamaNames = chart.planets
    .filter((p) => p.rasiIndex === p.navamshaRasiIndex)
    .map((p) => formatPlanetName(p.name, planetNaming));

  let focusRasi: number | null = null;
  for (const [rasiStr, occupants] of Object.entries(div.rasiMap)) {
    if (occupants.some((p) => p.name === filterPlanet)) {
      focusRasi = Number(rasiStr);
      break;
    }
  }

  const focusPlanetHouse =
    focusRasi !== null ? bhavaFromLagna(focusRasi, vargaLagnaRasiIndex) : null;
  const focusPlanetSummary =
    focusRasi !== null && focusPlanetHouse !== null
      ? `${formatRashiName(focusRasi, rashiNaming)} · H${focusPlanetHouse}`
      : "—";

  let matchesFilter = true;
  if (filterCondition === "vargottama") {
    const natalFocus = chart.planets.find((p) => p.name === filterPlanet);
    matchesFilter = Boolean(natalFocus && natalFocus.rasiIndex === natalFocus.navamshaRasiIndex);
  } else if (filterCondition === "kendra") {
    matchesFilter = focusPlanetHouse !== null && [1, 4, 7, 10].includes(focusPlanetHouse);
  } else if (filterCondition === "trikona") {
    matchesFilter = focusPlanetHouse !== null && [1, 5, 9].includes(focusPlanetHouse);
  } else if (filterCondition === "dusthana") {
    matchesFilter = focusPlanetHouse !== null && [6, 8, 12].includes(focusPlanetHouse);
  } else if (filterCondition.startsWith("h")) {
    const targetH = Number(filterCondition.slice(1));
    matchesFilter = focusPlanetHouse === targetH;
  }

  return {
    vargaLagnaRasiIndex,
    vargaLagnaName,
    vargottamaNames,
    focusPlanetSummary,
    focusPlanetHouse,
    matchesFilter,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportVargaBatchCsv(params: {
  rows: ReadonlyArray<{
    name: string;
    date: string;
    lagna: string;
    moonRashi: string;
    vargaLagna: string;
    focusSummary: string;
    vargottama: string;
    passedCount: number;
    totalCount: number;
    passRate: number;
  }>;
  vargaLabel: string;
  focusPlanetLabel: string;
}): string {
  const { rows, vargaLabel, focusPlanetLabel } = params;
  const headers = [
    "Profile",
    "Birth Date",
    "D1 Lagna",
    "D1 Moon Rashi",
    `${vargaLabel} Lagna`,
    `${focusPlanetLabel} in ${vargaLabel}`,
    "Vargottama (D1=D9)",
    "Passed",
    "Score %",
  ];

  const lines = rows.map((r) => [
    r.name,
    r.date,
    r.lagna,
    r.moonRashi,
    r.vargaLagna,
    r.focusSummary,
    r.vargottama,
    r.passRate < 0 ? "Error" : `${r.passedCount}/${r.totalCount}`,
    r.passRate < 0 ? "" : `${r.passRate}%`,
  ]);

  return [headers, ...lines]
    .map((line) => line.map((cell) => escapeCsvCell(String(cell ?? ""))).join(","))
    .join("\r\n");
}
