import { computeHouses, computePlanets, type AyanamshaMode, type PlanetRow } from "../engine/panchangam";
import type { City } from "../engine/cities";
import { getFullGrahaAspects } from "./bhavaExplorer";
import { bisectTime, DAY_MS, signedDegrees, toJulianDay } from "./calendarToolMath";
import { rashiIndex } from "./format";
import { nakshatraAt } from "./astrologyTools";
import { NAKSHATRAS } from "./bala";

export const PLACEMENT_POINTS = {
  Saturn: "Sa", Rahu: "Ra", Jupiter: "Gu", Mars: "Ku", Sun: "Su",
  Venus: "Sk", Mercury: "Bu", Moon: "Ch", Lagna: "Lg",
} as const;
export type PlacementPoint = keyof typeof PLACEMENT_POINTS;
export const PLACEMENT_ORDER = Object.keys(PLACEMENT_POINTS) as PlacementPoint[];

export interface JanmaNakshatraFilter {
  index: number;
  pada?: number;
}

export type SearchablePlanet = Exclude<PlacementPoint, "Lagna">;

export type PlanetMotionCondition = "retrograde" | "direct" | "combust" | "non_combust";

export interface PlanetMotionFilter {
  planet: SearchablePlanet;
  condition: PlanetMotionCondition;
}

export type MutualAspectType = "conjunction" | "opposition" | "vedic_aspect";

export interface PlanetAspectFilter {
  planetA: SearchablePlanet;
  planetB: SearchablePlanet;
  relation: MutualAspectType;
}

export interface PlanetPlacementSearchRequest {
  start: number;
  end: number;
  ayanamsha: AyanamshaMode;
  placements: Partial<Record<PlacementPoint, number>>;
  coordinates?: Pick<City, "latitude" | "longitude">;
  janmaNakshatra?: JanmaNakshatraFilter;
  motionFilters?: PlanetMotionFilter[];
  aspectFilters?: PlanetAspectFilter[];
}

export interface PlacementWindow {
  start: number;
  end: number;
}

type PlacementCriterion =
  | { kind: "nakshatra"; index: number }
  | { kind: "pada"; pada: number }
  | { kind: "rashi"; point: PlacementPoint; rashi: number }
  | { kind: "motion"; planet: SearchablePlanet; condition: PlanetMotionCondition }
  | { kind: "aspect"; planetA: SearchablePlanet; planetB: SearchablePlanet; relation: MutualAspectType };

export interface PlacementStage {
  criterion: PlacementCriterion;
  count: number;
  duration: number;
}

export interface PlanetPlacementResult {
  range: PlacementWindow;
  windows: PlacementWindow[];
  stages: PlacementStage[];
}

export function janmaNakshatraMatchesRashi({ index, pada }: JanmaNakshatraFilter, rashi: number) {
  // Every Rashi contains nine whole Padas.
  const first = index * 4 + (pada ?? 1) - 1;
  const last = index * 4 + (pada ?? 4) - 1;
  return rashi >= Math.floor(first / 9) && rashi <= Math.floor(last / 9);
}

function position(rows: PlanetRow[], name: string) {
  const planet = rows.find((row) => row.name === name);
  if (!planet) throw new Error(`Planetary position unavailable for ${name}.`);
  return planet;
}

function intersect(left: PlacementWindow[], right: PlacementWindow[]): PlacementWindow[] {
  const windows: PlacementWindow[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    const start = Math.max(left[i].start, right[j].start);
    const end = Math.min(left[i].end, right[j].end);
    if (start < end) windows.push({ start, end });
    if (left[i].end <= right[j].end) i++;
    else j++;
  }
  return windows;
}

function collectWindow(
  windows: PlacementWindow[], start: number, end: number,
  matchesStart: boolean, matchesEnd: boolean, matchesAt: (ms: number) => boolean,
) {
  if (!matchesStart && !matchesEnd) return;
  if (matchesStart !== matchesEnd) {
    const crossing = bisectTime(start, end, (ms) => matchesAt(ms) === matchesEnd);
    if (matchesStart) end = crossing;
    else start = crossing;
  }
  if (end <= start) return;
  const previous = windows.at(-1);
  if (previous?.end === start) previous.end = end;
  else windows.push({ start, end });
}

export function collectPlanetDay(
  windows: PlacementWindow[], from: number, to: number, first: PlanetRow, last: PlanetRow,
  longitude: (ms: number) => number, matches: (degrees: number) => boolean,
) {
  const matchesAt = (ms: number) => matches(longitude(ms));
  // Each daily segment moves less than one sign. Split near a station so
  // a brief entry and exit between two samples in the same sign is visible.
  // The engine speed is tropical, so locate the turning point in sidereal longitude.
  if (Math.sign(first.speed) !== Math.sign(last.speed) ||
    Math.min(Math.abs(first.speed), Math.abs(last.speed)) < 0.001) {
    const direction = first.speed > last.speed ? 1 : -1;
    const distance = (ms: number) => direction * signedDegrees(longitude(ms) - first.longitude);
    let a = from;
    let b = to;
    while (b - a > 500) {
      const left = a + (b - a) / 3;
      const right = b - (b - a) / 3;
      if (distance(left) < distance(right)) a = left;
      else b = right;
    }
    const station = (a + b) / 2;
    const atStation = matches(longitude(station));
    collectWindow(windows, from, station, matches(first.longitude), atStation, matchesAt);
    collectWindow(windows, station, to, atStation, matches(last.longitude), matchesAt);
  } else {
    collectWindow(windows, from, to, matches(first.longitude), matches(last.longitude), matchesAt);
  }
}

function filterByLagna(
  candidates: PlacementWindow[], rashi: number,
  { latitude, longitude }: NonNullable<PlanetPlacementSearchRequest["coordinates"]>,
  ayanamsha: AyanamshaMode, onSample: (ms: number) => void,
): PlacementWindow[] {
  const windows: PlacementWindow[] = [];
  const step = 5 * 60 * 1000;
  const ascendant = (ms: number) => computeHouses(toJulianDay(ms), latitude, longitude, "W", ayanamsha).ascendant;
  const matches = (degrees: number) => rashiIndex(degrees) === rashi;
  const matchesAt = (ms: number) => matches(ascendant(ms));

  function collect(from: number, to: number, first: number, last: number) {
    // Subdivide fast changes so a short rising sign between two samples is still checked.
    if (to - from > 500 && Math.abs(signedDegrees(last - first)) >= 30) {
      const middle = (from + to) / 2;
      const position = ascendant(middle);
      collect(from, middle, first, position);
      collect(middle, to, position, last);
    } else {
      collectWindow(windows, from, to, matches(first), matches(last), matchesAt);
    }
  }

  for (const window of candidates) {
    let first = ascendant(window.start);
    for (let from = window.start; from < window.end; from += step) {
      const to = Math.min(from + step, window.end);
      const last = ascendant(to);
      collect(from, to, first, last);
      first = last;
      onSample(to);
    }
  }
  return windows;
}

export function searchPlanetPlacements(
  request: PlanetPlacementSearchRequest,
  onProgress?: (completed: number, total: number) => void,
) {
  return analyzePlanetPlacements(request, onProgress).windows;
}

export function analyzePlanetPlacements(
  { start, end, ayanamsha, placements, coordinates, janmaNakshatra, motionFilters = [], aspectFilters = [] }: PlanetPlacementSearchRequest,
  onProgress?: (completed: number, total: number) => void,
): PlanetPlacementResult {
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) {
    throw new Error("Choose a valid start and end date in chronological order.");
  }
  const entries = Object.entries(placements);
  if (
    (!entries.length && !janmaNakshatra && !motionFilters.length && !aspectFilters.length) ||
    entries.some(([name, rashi]) =>
      !Object.hasOwn(PLACEMENT_POINTS, name) || !Number.isInteger(rashi) || rashi < 0 || rashi > 11,
    )
  ) {
    throw new Error("Select a Rashi, Janma Nakshatra, Motion, or Aspect condition to search.");
  }
  if (janmaNakshatra) {
    const { index, pada } = janmaNakshatra;
    if (!Number.isInteger(index) || index < 0 || index >= NAKSHATRAS.length
      || (pada !== undefined && (!Number.isInteger(pada) || pada < 1 || pada > 4))) {
      throw new Error("Select a valid Janma Nakshatra and Pada.");
    }
  }
  const lagna = placements.Lagna;
  if (lagna !== undefined && (!coordinates || !Number.isFinite(coordinates.latitude) || !Number.isFinite(coordinates.longitude))) {
    throw new Error("Choose a place to search for Lagna.");
  }

  const filters = PLACEMENT_ORDER.flatMap((name) => {
    const rashi = placements[name];
    return name !== "Lagna" && rashi !== undefined ? [{ name, rashi, windows: [] as PlacementWindow[] }] : [];
  });
  const motionRuns = motionFilters.map((filter) => ({ filter, windows: [] as PlacementWindow[] }));
  const aspectRuns = aspectFilters.map((filter) => ({ filter, windows: [] as PlacementWindow[] }));

  const matchesMotion = (rows: PlanetRow[], filter: PlanetMotionFilter) => {
    const row = position(rows, filter.planet);
    if (filter.condition === "retrograde") return row.isRetrograde;
    if (filter.condition === "direct") return !row.isRetrograde;
    if (filter.condition === "combust") return row.isCombust;
    return !row.isCombust;
  };

  const matchesAspect = (rows: PlanetRow[], filter: PlanetAspectFilter) => {
    const rA = rashiIndex(position(rows, filter.planetA).longitude);
    const rB = rashiIndex(position(rows, filter.planetB).longitude);
    if (filter.relation === "conjunction") return rA === rB;
    if (filter.relation === "opposition") return (rA + 6) % 12 === rB;
    const aspectsA = getFullGrahaAspects(filter.planetA) ?? [7];
    const aspectsB = getFullGrahaAspects(filter.planetB) ?? [7];
    return (
      aspectsA.some((offset) => (rA + offset - 1) % 12 === rB) ||
      aspectsB.some((offset) => (rB + offset - 1) % 12 === rA)
    );
  };

  const nakshatraWindows: PlacementWindow[] = [];
  const padaWindows: PlacementWindow[] = [];
  const matchesNakshatra = (degrees: number) => nakshatraAt(degrees * 3600).index === janmaNakshatra?.index;
  const matchesPada = (degrees: number) => {
    const { index, pada } = nakshatraAt(degrees * 3600);
    return index === janmaNakshatra?.index && pada === janmaNakshatra?.pada;
  };
  const hasPlanetFilters =
    filters.length > 0 || Boolean(janmaNakshatra) || motionRuns.length > 0 || aspectRuns.length > 0;
  const at = (ms: number) => computePlanets(toJulianDay(ms), ayanamsha);
  const total = Math.ceil((end - start) / DAY_MS);
  const progressTotal = lagna !== undefined && hasPlanetFilters ? total * 2 : total;
  let previous = hasPlanetFilters ? at(start) : [];
  for (let day = 0; hasPlanetFilters && day < total; day++) {
    const from = start + day * DAY_MS;
    const to = Math.min(from + DAY_MS, end);
    const next = at(to);
    for (const { name, rashi, windows } of filters) {
      const first = position(previous, name);
      const last = position(next, name);
      const longitude = (ms: number) => position(at(ms), name).longitude;
      const matches = (degrees: number) => rashiIndex(degrees) === rashi;
      collectPlanetDay(windows, from, to, first, last, longitude, matches);
    }
    for (const { filter, windows } of motionRuns) {
      collectWindow(
        windows,
        from,
        to,
        matchesMotion(previous, filter),
        matchesMotion(next, filter),
        (ms) => matchesMotion(at(ms), filter),
      );
    }
    for (const { filter, windows } of aspectRuns) {
      const involvesMoon = filter.planetA === "Moon" || filter.planetB === "Moon";
      if (involvesMoon) {
        const step = DAY_MS / 4;
        let prevRows = previous;
        for (let segStart = from; segStart < to; segStart += step) {
          const segEnd = Math.min(segStart + step, to);
          const nextRows = segEnd === to ? next : at(segEnd);
          collectWindow(
            windows,
            segStart,
            segEnd,
            matchesAspect(prevRows, filter),
            matchesAspect(nextRows, filter),
            (ms) => matchesAspect(at(ms), filter),
          );
          prevRows = nextRows;
        }
      } else {
        collectWindow(
          windows,
          from,
          to,
          matchesAspect(previous, filter),
          matchesAspect(next, filter),
          (ms) => matchesAspect(at(ms), filter),
        );
      }
    }
    if (janmaNakshatra) {
      const moonAt = (ms: number) => position(at(ms), "Moon").longitude;
      // In three hours the Moon moves less than one Pada, so we cannot skip a match.
      const step = DAY_MS / 8;
      let first = position(previous, "Moon").longitude;
      for (let segmentStart = from; segmentStart < to; segmentStart += step) {
        const segmentEnd = Math.min(segmentStart + step, to);
        const last = segmentEnd === to ? position(next, "Moon").longitude : moonAt(segmentEnd);
        collectWindow(nakshatraWindows, segmentStart, segmentEnd, matchesNakshatra(first), matchesNakshatra(last),
          (ms) => matchesNakshatra(moonAt(ms)));
        if (janmaNakshatra.pada !== undefined) {
          collectWindow(padaWindows, segmentStart, segmentEnd, matchesPada(first), matchesPada(last),
            (ms) => matchesPada(moonAt(ms)));
        }
        first = last;
      }
    }
    previous = next;
    if ((day + 1) % 16 === 0 || day + 1 === total) onProgress?.(day + 1, progressTotal);
  }

  const range = { start, end };
  let candidates = [range];
  const stages: PlacementStage[] = [];
  function addStage(criterion: PlacementCriterion, windows: PlacementWindow[]) {
    candidates = windows;
    stages.push({ criterion, count: windows.length, duration: windows.reduce((sum, window) => sum + (window.end - window.start), 0) });
  }
  if (janmaNakshatra) {
    addStage({ kind: "nakshatra", index: janmaNakshatra.index }, nakshatraWindows);
    if (janmaNakshatra.pada !== undefined) {
      addStage({ kind: "pada", pada: janmaNakshatra.pada }, intersect(candidates, padaWindows));
    }
  }
  for (const { name, rashi, windows } of filters) {
    const lunarFilter = name === "Moon" ? janmaNakshatra : undefined;
    let matches = intersect(candidates, windows);
    if (lunarFilter) {
      if (!janmaNakshatraMatchesRashi(lunarFilter, rashi)) matches = [];
      else if (lunarFilter.pada !== undefined || (
        janmaNakshatraMatchesRashi({ ...lunarFilter, pada: 1 }, rashi)
        && janmaNakshatraMatchesRashi({ ...lunarFilter, pada: 4 }, rashi)
      )) matches = candidates;
    }
    addStage({ kind: "rashi", point: name, rashi }, matches);
  }
  for (const { filter, windows } of motionRuns) {
    addStage({ kind: "motion", planet: filter.planet, condition: filter.condition }, intersect(candidates, windows));
  }
  for (const { filter, windows } of aspectRuns) {
    addStage(
      { kind: "aspect", planetA: filter.planetA, planetB: filter.planetB, relation: filter.relation },
      intersect(candidates, windows),
    );
  }
  if (lagna === undefined || !coordinates) return { range, windows: candidates, stages };

  const offset = hasPlanetFilters ? total : 0;
  let reportedDays = 0;
  const windows = filterByLagna(candidates, lagna, coordinates, ayanamsha, (ms) => {
    const days = Math.floor((ms - start) / DAY_MS);
    if (days < reportedDays + 16) return;
    reportedDays = days;
    onProgress?.(offset + days, progressTotal);
  });
  onProgress?.(progressTotal, progressTotal);
  addStage({ kind: "rashi", point: "Lagna", rashi: lagna }, windows);
  return { range, windows, stages };
}
