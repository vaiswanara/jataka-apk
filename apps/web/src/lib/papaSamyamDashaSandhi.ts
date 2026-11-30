// ---------------------------------------------------------------------------
// e-Jataka 3.0 - Paapa Samyam & Dasha Sandhi Evaluation Module
// Shared across Match Page, Match Finder, and Matrimony Book.
// ---------------------------------------------------------------------------

import type { DetailedPlanetPosition, MahadashaPeriod } from "./jataka";
import { formatPlanetName, formatPlanetShortName } from "./settings";

const PAAPA_HOUSES = new Set([1, 2, 4, 7, 8, 12]);
const PAAPA_PLANETS = ["Mars", "Saturn", "Sun", "Rahu", "Ketu"] as const;

export interface PaapaChartBreakdown {
  totalPoints: number;
  fromLagna: string[];
  fromMoon: string[];
  fromVenus: string[];
}

export interface PaapaSamyamResult {
  bride: PaapaChartBreakdown;
  groom: PaapaChartBreakdown;
  difference: number;
  status: "balanced" | "acceptable" | "imbalance";
  compatible: boolean;
  label: string;
  summary: string;
}

export interface DashaTransitionInfo {
  fromLord: string;
  toLord: string;
  date: Date;
  dateFormatted: string;
}

export interface DashaSandhiResult {
  hasSandhi: boolean;
  monthsApart: number | null;
  brideNext: DashaTransitionInfo | null;
  groomNext: DashaTransitionInfo | null;
  label: string;
  detail: string;
}

function getHouseFromRef(planetRasi: number, refRasi: number): number {
  return ((planetRasi - refRasi + 12) % 12) + 1;
}

export function computePaapaBreakdown(
  planets: DetailedPlanetPosition[],
  ascendantRasiIndex: number,
): PaapaChartBreakdown {
  const moon = planets.find((p) => p.name === "Moon");
  const venus = planets.find((p) => p.name === "Venus");
  const moonRasi = moon?.rasiIndex ?? ascendantRasiIndex;
  const venusRasi = venus?.rasiIndex ?? ascendantRasiIndex;

  const fromLagna: string[] = [];
  const fromMoon: string[] = [];
  const fromVenus: string[] = [];
  let totalPoints = 0;

  for (const name of PAAPA_PLANETS) {
    const p = planets.find((row) => row.name === name);
    if (!p) continue;

    const shortPlanet = formatPlanetShortName(name);
    const hLagna = getHouseFromRef(p.rasiIndex, ascendantRasiIndex);
    if (PAAPA_HOUSES.has(hLagna)) {
      fromLagna.push(`${shortPlanet}(${hLagna})`);
      totalPoints += 1;
    }

    const hMoon = getHouseFromRef(p.rasiIndex, moonRasi);
    if (PAAPA_HOUSES.has(hMoon)) {
      fromMoon.push(`${shortPlanet}(${hMoon})`);
      totalPoints += 0.5;
    }

    const hVenus = getHouseFromRef(p.rasiIndex, venusRasi);
    if (PAAPA_HOUSES.has(hVenus)) {
      fromVenus.push(`${shortPlanet}(${hVenus})`);
      totalPoints += 0.25;
    }
  }

  return {
    totalPoints: Math.round(totalPoints * 100) / 100,
    fromLagna,
    fromMoon,
    fromVenus,
  };
}

export function evaluatePaapaSamyam(
  bridePlanets: DetailedPlanetPosition[],
  brideLagnaRasi: number,
  groomPlanets: DetailedPlanetPosition[],
  groomLagnaRasi: number,
): PaapaSamyamResult {
  const bride = computePaapaBreakdown(bridePlanets, brideLagnaRasi);
  const groom = computePaapaBreakdown(groomPlanets, groomLagnaRasi);
  const difference = Math.round(Math.abs(groom.totalPoints - bride.totalPoints) * 100) / 100;

  if (difference <= 1.0) {
    return {
      bride,
      groom,
      difference,
      status: "balanced",
      compatible: true,
      label: "Balanced",
      summary: `Bride ${bride.totalPoints} · Groom ${groom.totalPoints} (Balanced)`,
    };
  }

  if (groom.totalPoints >= bride.totalPoints && difference <= 2.5) {
    return {
      bride,
      groom,
      difference,
      status: "acceptable",
      compatible: true,
      label: "Compatible",
      summary: `Bride ${bride.totalPoints} · Groom ${groom.totalPoints} (Groom ≥ Bride)`,
    };
  }

  return {
    bride,
    groom,
    difference,
    status: "imbalance",
    compatible: false,
    label: "Check Needed",
    summary: `Bride ${bride.totalPoints} · Groom ${groom.totalPoints} (Diff ${difference})`,
  };
}

function formatShortDate(date: Date): string {
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const y = date.getFullYear();
  return `${d}-${m}-${y}`;
}

function getNextTransitions(
  mahadashas: MahadashaPeriod[],
  refDate: Date,
): DashaTransitionInfo[] {
  const minMs = refDate.getTime() - 180 * 86400 * 1000; // 6 months ago
  const maxMs = refDate.getTime() + 3.5 * 365.25 * 86400 * 1000; // next 3.5 years
  const transitions: DashaTransitionInfo[] = [];

  for (let i = 0; i < mahadashas.length - 1; i++) {
    const curr = mahadashas[i];
    const next = mahadashas[i + 1];
    const endMs = curr.endDate.getTime();
    if (endMs >= minMs && endMs <= maxMs) {
      transitions.push({
        fromLord: formatPlanetName(curr.lord),
        toLord: formatPlanetName(next.lord),
        date: curr.endDate,
        dateFormatted: formatShortDate(curr.endDate),
      });
    }
  }

  return transitions;
}

function getImmediateNextTransition(
  mahadashas: MahadashaPeriod[],
  refDate: Date,
): DashaTransitionInfo | null {
  const refMs = refDate.getTime();
  for (let i = 0; i < mahadashas.length - 1; i++) {
    if (mahadashas[i].endDate.getTime() >= refMs) {
      return {
        fromLord: formatPlanetName(mahadashas[i].lord),
        toLord: formatPlanetName(mahadashas[i + 1].lord),
        date: mahadashas[i].endDate,
        dateFormatted: formatShortDate(mahadashas[i].endDate),
      };
    }
  }
  return null;
}

export function evaluateDashaSandhi(
  brideMahadashas: MahadashaPeriod[],
  groomMahadashas: MahadashaPeriod[],
  referenceDate = new Date(),
): DashaSandhiResult {
  const brideWindow = getNextTransitions(brideMahadashas, referenceDate);
  const groomWindow = getNextTransitions(groomMahadashas, referenceDate);
  const brideNext = getImmediateNextTransition(brideMahadashas, referenceDate);
  const groomNext = getImmediateNextTransition(groomMahadashas, referenceDate);

  const SANDHI_THRESHOLD_DAYS = 548; // ~18 months
  let bestPair: { b: DashaTransitionInfo; g: DashaTransitionInfo; days: number } | null = null;

  for (const b of brideWindow) {
    for (const g of groomWindow) {
      const days = Math.abs(b.date.getTime() - g.date.getTime()) / 86400000;
      if (days <= SANDHI_THRESHOLD_DAYS && (!bestPair || days < bestPair.days)) {
        bestPair = { b, g, days };
      }
    }
  }

  if (bestPair) {
    const monthsApart = Math.max(0, Math.round(bestPair.days / 30.44));
    return {
      hasSandhi: true,
      monthsApart,
      brideNext: bestPair.b,
      groomNext: bestPair.g,
      label: "Dasha Sandhi Alert",
      detail: `Bride (${bestPair.b.fromLord}→${bestPair.b.toLord}, ${bestPair.b.dateFormatted}) & Groom (${bestPair.g.fromLord}→${bestPair.g.toLord}, ${bestPair.g.dateFormatted}) · ${monthsApart} mo apart`,
    };
  }

  return {
    hasSandhi: false,
    monthsApart: null,
    brideNext,
    groomNext,
    label: "No Dasha Sandhi",
    detail: "No simultaneous Mahadasha change within 18 months",
  };
}
