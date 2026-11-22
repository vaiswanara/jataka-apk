import { cityByKey } from "../engine/cities";
import { type ExplorerChart } from "./bhavaExplorer";
import { birthUtcOffsetHours } from "./format";
import { calculateJataka, type JatakaCalculationResult } from "./jataka";
import { type BirthProfile } from "./profiles";

export const PRACTICE_PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"] as const;

export function buildManualLearningChart(input: string): ExplorerChart {
  const entries = input.trim().split(/\s*,\s*|\s+/);
  if (entries.length !== PRACTICE_PLANETS.length + 1 || entries.some((entry) => !/^(?:[1-9]|1[0-2])$/.test(entry))) {
    throw new Error("Enter exactly 10 Rashi numbers from 1 to 12, separated by spaces or commas.");
  }

  const [lagna, ...placements] = entries.map((entry) => Number(entry) - 1);
  const ascendant = { name: "Lagna", rasiIndex: lagna };
  const planets = PRACTICE_PLANETS.map((name, index) => ({ name, rasiIndex: placements[index] }));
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
