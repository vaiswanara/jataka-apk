import { cityByKey } from "../engine/cities";
import { type ExplorerChart } from "./bhavaExplorer";
import { birthUtcOffsetHours } from "./format";
import { calculateJataka, type JatakaCalculationResult } from "./jataka";
import { type BirthProfile } from "./profiles";

export const PRACTICE_PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"] as const;
export const PRACTICE_POINTS = ["Lagna", ...PRACTICE_PLANETS] as const;
export type PracticePlacements = Partial<Record<(typeof PRACTICE_POINTS)[number], number>>;

const RASHI_NUMBER = /^(?:[1-9]|1[0-2])$/;
const isOmitted = (entry: string) => entry === "-" || entry === "0";

export function buildManualLearningChart(input: string, { allowOmittedPlanets = false } = {}): ExplorerChart {
  const entries = input.trim().split(/\s*,\s*|\s+/);
  const [lagna, ...placements] = entries;
  if (placements.length !== PRACTICE_PLANETS.length || !RASHI_NUMBER.test(lagna) ||
    placements.some((entry) => !RASHI_NUMBER.test(entry) && !(allowOmittedPlanets && isOmitted(entry)))) {
    throw new Error(allowOmittedPlanets
      ? "Enter 10 entries in order. Use a Rashi number (1 to 12) for Lagna and each entered planet. Use - or 0 for omitted planets."
      : "Enter exactly 10 Rashi numbers from 1 to 12, separated by spaces or commas.");
  }

  const positions: PracticePlacements = { Lagna: Number(lagna) - 1 };
  PRACTICE_PLANETS.forEach((name, index) => {
    if (!isOmitted(placements[index])) positions[name] = Number(placements[index]) - 1;
  });
  return buildLearningChartFromPlacements(positions);
}

export function buildLearningChartFromPlacements(placements: PracticePlacements): ExplorerChart {
  if (placements.Lagna === undefined) throw new Error("Choose a Rashi for Lagna.");

  const ascendant = { name: "Lagna", rasiIndex: placements.Lagna };
  const planets = PRACTICE_PLANETS.flatMap((name) => {
    const rasiIndex = placements[name];
    return rasiIndex === undefined ? [] : [{ name, rasiIndex }];
  });
  const d1RasiMap: ExplorerChart["d1RasiMap"] = {};
  for (const position of [ascendant, ...planets]) {
    (d1RasiMap[position.rasiIndex] ??= []).push(position);
  }
  return { ascendant, planets, d1RasiMap };
}

export function calculateProfileLearningChart(
  profile: BirthProfile,
  ayanamsha: JatakaCalculationResult["ayanamshaMode"],
) {
  const city = cityByKey(profile.cityKey);
  const usesManualCoords = profile.manualCoords || city.key !== profile.cityKey;
  const location = {
    placeName: usesManualCoords ? profile.placeName || city.name : city.name,
    latitude: usesManualCoords ? profile.latitude ?? city.latitude : city.latitude,
    longitude: usesManualCoords ? profile.longitude ?? city.longitude : city.longitude,
    timeZone: city.timeZone,
    fixedOffset: usesManualCoords ? profile.timezoneOffset ?? 5.5 : undefined,
  };
  const time = profile.time;
  const tzOffsetHours = birthUtcOffsetHours(profile.date, time, location.timeZone, location.fixedOffset);
  const [year, month, day] = profile.date.split("-").map(Number);
  const [hour, minute, second = 0] = time.split(":").map(Number);
  const chart = calculateJataka({
    year, month, day, hour, minute, second, tzOffsetHours, ayanamsha,
    latitude: location.latitude,
    longitude: location.longitude,
  });
  return { chart, ...location };
}
