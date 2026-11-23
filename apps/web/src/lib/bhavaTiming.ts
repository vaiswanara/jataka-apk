import { computePlanets, type AyanamshaMode, type PlanetRow } from "../engine/panchangam";
import { bhavaFromLagna, getBhavaDetails, getFullGrahaAspects, type ExplorerChart } from "./bhavaExplorer";
import { DAY_MS, toJulianDay } from "./calendarToolMath";
import { rashiIndex } from "./format";
import type { MahadashaPeriod } from "./jataka";
import { collectPlanetDay, type PlacementWindow } from "./planetPlacementSearch";

export const DASHA_LEVELS = ["Mahadasha", "Antardasha", "Pratyantardasha"] as const;
export type DashaLevel = (typeof DASHA_LEVELS)[number];

export function getBhavaTimingEvidence(chart: ExplorerChart, bhava: number, karaka: string) {
  const sign = (chart.ascendant.rasiIndex + bhava - 1) % 12;
  const details = getBhavaDetails(chart, sign);
  const karakaPosition = chart.planets.find(({ name }) => name === karaka);
  const reasons = [
    { planet: details.lordName, role: `Lord of natal house ${bhava}` },
    ...details.occupants.map(({ name }) => ({ planet: name, role: `Occupant of natal house ${bhava}` })),
    { planet: karaka, role: "Selected karaka" },
  ];
  return { sign, details, karakaPosition, reasons };
}

interface DashaWindow extends PlacementWindow {
  path: [string, string, string];
}

export interface BhavaTimingRequest extends PlacementWindow {
  targetRashi: number;
  ayanamsha: AyanamshaMode;
  periods: DashaWindow[];
}

export interface BhavaTimingMatch extends DashaWindow {
  sample: number;
  transits: { planet: string; rashi: number; relation: number }[];
}

export type DoubleTransitRequest = Omit<BhavaTimingRequest, "targetRashi"> & { targetRashis: number[] };
export interface DoubleTransitMatch extends BhavaTimingMatch { targetRashi: number }

export function mergeBhavaTimingRanges(matches: readonly PlacementWindow[]): PlacementWindow[] {
  const ranges: PlacementWindow[] = [];
  for (const { start, end } of [...matches].sort((a, b) => a.start - b.start)) {
    const previous = ranges.at(-1);
    if (previous && start <= previous.end) previous.end = Math.max(previous.end, end);
    else ranges.push({ start, end });
  }
  return ranges;
}

export function getSupportedDashaWindows(
  periods: MahadashaPeriod[], supportedLords: ReadonlySet<string>, range: PlacementWindow,
): DashaWindow[] {
  const windows: DashaWindow[] = [];
  for (const maha of periods) {
    for (const antar of maha.antardashas) {
      for (const pratyantar of antar.pratyantardashas) {
        const path: DashaWindow["path"] = [maha.lord, antar.lord, pratyantar.lord];
        const start = Math.max(maha.startDate.getTime(), antar.startDate.getTime(), pratyantar.startDate.getTime(), range.start);
        const end = Math.min(maha.endDate.getTime(), antar.endDate.getTime(), pratyantar.endDate.getTime(), range.end);
        if (start < end && path.some((lord) => supportedLords.has(lord))) windows.push({ start, end, path });
      }
    }
  }
  return windows;
}

const TRANSIT_PLANETS = ["Jupiter", "Saturn"] as const;
function transitRelation(planet: string, rashi: number, target: number) {
  const relation = bhavaFromLagna(target, rashi);
  return relation === 1 || getFullGrahaAspects(planet)?.includes(relation) ? relation : undefined;
}

function transitPosition(rows: PlanetRow[], planet: string) {
  const row = rows.find(({ name }) => name === planet);
  if (!row) throw new Error(`Transit position unavailable for ${planet}.`);
  return row;
}

function overlap<T extends PlacementWindow>(left: T[], right: PlacementWindow[]): T[] {
  const results: T[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    const a = left[i];
    const b = right[j];
    const start = Math.max(a.start, b.start);
    const end = Math.min(a.end, b.end);
    if (start < end) results.push({ ...a, start, end });
    if (a.end <= b.end) i++;
    if (b.end <= a.end) j++;
  }
  return results;
}

export function findBhavaTimingMatches(
  { targetRashi, ...request }: BhavaTimingRequest,
  onProgress?: (completed: number, total: number) => void,
): BhavaTimingMatch[] {
  return scanTransitTargets({ ...request, targetRashis: [targetRashi] }, onProgress).get(targetRashi) ?? [];
}

export function findDoubleTransitMatches(request: DoubleTransitRequest, onProgress?: (completed: number, total: number) => void): DoubleTransitMatch[] {
  return [...scanTransitTargets(request, onProgress)].flatMap(([targetRashi, matches]) =>
    matches.map((match) => ({ ...match, targetRashi })),
  ).sort((a, b) => a.start - b.start || a.targetRashi - b.targetRashi);
}

function scanTransitTargets(
  { start, end, targetRashis, ayanamsha, periods }: DoubleTransitRequest,
  onProgress?: (completed: number, total: number) => void,
): Map<number, BhavaTimingMatch[]> {
  const total = Math.ceil((end - start) / DAY_MS);
  if (!Number.isFinite(total) || total < 1 || targetRashis.some((rashi) => !Number.isInteger(rashi) || rashi < 0 || rashi > 11)) {
    throw new Error("Choose a valid date range and Bhava.");
  }
  if (!periods.length || !targetRashis.length) return new Map();
  const at = (ms: number) => computePlanets(toJulianDay(ms), ayanamsha);
  const targets = [...new Set(targetRashis)].map((targetRashi) => ({ targetRashi, filters: TRANSIT_PLANETS.map((planet) => ({
    planet, windows: [] as PlacementWindow[],
    matches: (degrees: number) => transitRelation(planet, rashiIndex(degrees), targetRashi) !== undefined,
    longitude: (ms: number) => transitPosition(at(ms), planet).longitude,
  })) }));
  const filters = targets.flatMap((target) => target.filters);
  let first = at(start);
  for (let day = 0; day < total; day++) {
    const from = start + day * DAY_MS;
    const to = Math.min(from + DAY_MS, end);
    const last = at(to);
    for (const { planet, windows, longitude, matches } of filters) {
      collectPlanetDay(windows, from, to, transitPosition(first, planet), transitPosition(last, planet), longitude, matches);
    }
    first = last;
    if ((day + 1) % 32 === 0 || day + 1 === total) onProgress?.(day + 1, total);
  }

  return new Map(targets.map(({ targetRashi, filters: [jupiter, saturn] }) => [targetRashi,
    overlap(overlap(periods, jupiter.windows), saturn.windows).map((window) => {
      const sample = Math.floor((window.start + window.end) / 2);
      const positions = at(sample);
      return {
        ...window, sample,
        transits: TRANSIT_PLANETS.flatMap((planet) => {
          const rashi = rashiIndex(transitPosition(positions, planet).longitude);
          const relation = transitRelation(planet, rashi, targetRashi);
          return relation === undefined ? [] : [{ planet, rashi, relation }];
        }),
      };
    }),
  ]));
}
