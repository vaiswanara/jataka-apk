import { cityByKey } from "../engine/cities";
import { type ExplorerChart } from "./bhavaExplorer";
import { birthUtcOffsetHours } from "./format";
import { calculateJataka, type JatakaCalculationResult } from "./jataka";
import { type BirthProfile } from "./profiles";

export const PRACTICE_PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"] as const;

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

  const ascendant = { name: "Lagna", rasiIndex: Number(lagna) - 1 };
  const planets = PRACTICE_PLANETS.flatMap((name, index) =>
    isOmitted(placements[index]) ? [] : [{ name, rasiIndex: Number(placements[index]) - 1 }],
  );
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
  const time = profile.time;
  const tzOffsetHours = birthUtcOffsetHours(
    profile.date,
    time,
    city.timeZone,
    usesManualCoords ? profile.timezoneOffset ?? 5.5 : undefined,
  );
  const [year, month, day] = profile.date.split("-").map(Number);
  const [hour, minute, second = 0] = time.split(":").map(Number);
  const chart = calculateJataka({
    year, month, day, hour, minute, second, tzOffsetHours, ayanamsha,
    latitude: usesManualCoords ? profile.latitude ?? city.latitude : city.latitude,
    longitude: usesManualCoords ? profile.longitude ?? city.longitude : city.longitude,
  });
  return { chart, placeName: usesManualCoords ? profile.placeName || city.name : city.name };
}
