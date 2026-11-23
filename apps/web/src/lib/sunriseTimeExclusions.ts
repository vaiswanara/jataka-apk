import { computePlanets, type PanchangSnapshot } from "../engine/panchangam";
import {
  AYANAMSHA_MODE, MUHURTHA_NAMES, calculateDurmuhurthaWindows, calculateVarjyamWindows, findSankrantiWindow,
} from "./doshas";
import { COMMON_TIME_CONDITIONS, type FinderConditions } from "./sunriseFinderConditions";

export type TimeWindow = { start: number; end: number };
type ExcludedWindow = TimeWindow & { name: string };
export type CommonTimeChecks = Partial<Pick<FinderConditions, typeof COMMON_TIME_CONDITIONS[number]["key"]>>;

export function getDaytimeExclusions(date: string, panchanga: PanchangSnapshot, checks: CommonTimeChecks) {
  const { sunrise, sunset } = panchanga;
  const windows: ExcludedWindow[] = [];
  const dailySlots = [
    { enabled: checks.rahuKalam, engineName: "Rahu Kalam", name: "Rahu Kalam" },
    { enabled: checks.yamagandam, engineName: "Yamaganda", name: "Yamagandam" },
    { enabled: checks.gulikaKalam, engineName: "Gulika Kalam", name: "Gulika Kalam" },
  ];
  for (const { enabled, engineName, name } of dailySlots) {
    if (!enabled) continue;
    const slot = panchanga.muhurats.find((row) => row.name === engineName);
    if (slot) windows.push({ start: slot.start, end: slot.end, name });
  }
  if (checks.durmuhurtham) {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    for (const window of calculateDurmuhurthaWindows(sunrise, sunset, weekday)) {
      windows.push({ ...window, name: "Durmuhurtham" });
    }
  }
  if (checks.kruraMuhurtha) {
    const step = (sunset - sunrise) / 15;
    MUHURTHA_NAMES.slice(0, 15).forEach(({ quality }, index) => {
      if (quality === "Bad") {
        windows.push({ start: sunrise + index * step, end: sunrise + (index + 1) * step, name: "Krura Muhurtha" });
      }
    });
  }
  if (checks.varjyam || checks.sankrantiDosha) {
    const seenNakshatras = new Set<number>();
    // Reuse the sunrise positions and check both halves of the daylight period for transitions.
    for (const time of [sunrise, (sunrise + sunset) / 2, sunset]) {
      const jd = time / 86_400_000 + 2440587.5;
      const planets = time === sunrise ? panchanga.planets : computePlanets(jd, AYANAMSHA_MODE);
      const moon = planets.find(({ name }) => name === "Moon");
      if (checks.varjyam && moon) {
        const nakshatra = Math.floor(moon.longitude / (360 / 27));
        if (!seenNakshatras.has(nakshatra)) {
          seenNakshatras.add(nakshatra);
          for (const window of calculateVarjyamWindows(jd, time, moon.longitude)) {
            windows.push({ ...window, name: "Varjyam" });
          }
        }
      }
      const sun = planets.find(({ name }) => name === "Sun");
      if (checks.sankrantiDosha && sun && !windows.some(({ name }) => name === "Sankranti Dosha")) {
        const window = findSankrantiWindow(jd, time, sun.longitude);
        if (window) windows.push({ start: window.start, end: window.end, name: "Sankranti Dosha" });
      }
    }
  }
  return windows.filter(({ start, end }) => start < end && start < sunset && end > sunrise);
}
