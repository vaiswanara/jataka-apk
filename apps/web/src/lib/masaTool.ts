import type { ToolResult } from "../components/ToolCalculationResult";
import type { City } from "../engine/cities";
import { computePlanets, type AyanamshaMode } from "../engine/panchangam";
import { bisectTime, DAY_MS, localDate, signedDegrees, toJulianDay, wrapDegrees } from "./calendarToolMath";
import { calculateGhatiSunrise } from "./ghatiPhala";
import { SHORT_RASHI_NAMES } from "./jataka";
import { calculateLunarMasa, LUNAR_MONTHS_BY_INGRESS } from "./panchangaMath";

export type MasaCheck = "adhika" | "kshaya";
export const MASA_TITLES = { adhika: "Adhika Masa", kshaya: "Kshaya Masa" } as const;

export function calculateMasaIngresses(date: string, city: City, ayanamsha: AyanamshaMode) {
  const sunrise = calculateGhatiSunrise(date, city);
  const planets = computePlanets(toJulianDay(sunrise), ayanamsha);
  const masa = calculateLunarMasa({ sunrise, planets }, ayanamsha);
  const { previousNewMoon, nextNewMoon, previousSign, nextSign } = masa.calculation;
  const start = (previousNewMoon - 2440587.5) * DAY_MS;
  const end = (nextNewMoon - 2440587.5) * DAY_MS;
  const count = (nextSign - previousSign + 12) % 12;
  const sunAt = (time: number) => wrapDegrees(computePlanets(toJulianDay(time), ayanamsha)[0].longitude);
  const startLongitude = sunAt(start);
  const endLongitude = sunAt(end);
  const ingresses = Array.from({ length: count }, (_, index) => {
    const unwrappedSign = previousSign + index + 1;
    const sign = unwrappedSign % 12;
    const boundary = unwrappedSign * 30;
    const time = bisectTime(start, end, (at) => startLongitude + signedDegrees(sunAt(at) - startLongitude) >= boundary);
    return { sign, time, month: LUNAR_MONTHS_BY_INGRESS[sign] };
  });
  return { start, end, startLongitude, endLongitude, previousSign, nextSign, masa, ingresses };
}

export function calculateMasaLesson(kind: MasaCheck, date: string, city: City, ayanamsha: AyanamshaMode): ToolResult {
  const { start, end, startLongitude, endLongitude, previousSign, nextSign, masa, ingresses } =
    calculateMasaIngresses(date, city, ayanamsha);
  const clock = new Intl.DateTimeFormat("en-IN", {
    timeZone: city.timeZone, day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });
  const count = ingresses.length;
  const skipped = count === 2 ? ingresses[1] : undefined;
  const classification = count === 0 ? masa.name
    : skipped ? `Kshaya ${skipped.month}` : masa.name;
  const explanation = count === 0
    ? `With zero Sankrantis, this lunation takes the name of the next ingress, ${masa.month}, with the prefix Adhika.`
    : skipped ? `The first ingress names the lunation ${ingresses[0].month}. The second would name the following month ${skipped.month}, which is skipped in this Amanta reckoning.`
    : `One Sankranti gives the month its name, ${ingresses[0].month}.${masa.isNija ? " It is Nija because the preceding lunation was Adhika with the same month name." : ""}`;
  const matches = kind === "adhika" ? count === 0 : count === 2;
  return {
    title: `${MASA_TITLES[kind]} · ${city.name}`,
    value: matches ? classification : `No ${MASA_TITLES[kind]} · ${classification}`,
    detail: `Amanta month at sunrise on ${date} · ${city.timeZone}`,
    steps: [
      { title: "Find the two Amavasyas around local sunrise", calculation: `${clock.format(start)} → ${clock.format(end)}` },
      { title: "Read the Sun’s sidereal sign at both new moons",
        calculation: `${SHORT_RASHI_NAMES[previousSign]} (${startLongitude.toFixed(3)}°) → ${SHORT_RASHI_NAMES[nextSign]} (${endLongitude.toFixed(3)}°)` },
      { title: "Count the Sankrantis in this lunar month", calculation: `${count} ${count === 1 ? "Sankranti" : "Sankrantis"}`,
        explanation: "Every 30° of sidereal longitude starts a new solar sign. Count forward through Mesha when the zodiac wraps." },
      ...ingresses.map(({ sign, time }) => ({ title: `Ingress into ${SHORT_RASHI_NAMES[sign]}`,
        calculation: `${clock.format(time)} · ${sign * 30}°` })),
      { title: "Decide how the month is named", calculation: classification, explanation },
    ],
  };
}

export interface MasaScheduleItem {
  index: number;
  name: string;
  month: string;
  isAdhika: boolean;
  isNija: boolean;
  start: number;
  end: number;
}

export function calculateOneYearMasaSchedule(
  fromDateStr: string,
  city: City,
  ayanamsha: AyanamshaMode = 1
): MasaScheduleItem[] {
  const safeDateStr = /^\d{4}-\d{2}-\d{2}$/.test(fromDateStr)
    ? fromDateStr
    : new Date().toISOString().slice(0, 10);
  const list: MasaScheduleItem[] = [];
  let curDateStr = safeDateStr;
  const anchorMs = Date.parse(`${safeDateStr}T00:00:00Z`);
  const oneYearLaterMs = (Number.isFinite(anchorMs) ? anchorMs : Date.now()) + 365.25 * DAY_MS;
  let safety = 0;

  while (safety++ < 20) {
    const { start, end, masa, ingresses } = calculateMasaIngresses(curDateStr, city, ayanamsha);
    const count = ingresses.length;
    const skipped = count === 2 ? ingresses[1] : undefined;
    const name = count === 0 ? masa.name : skipped ? `Kshaya ${skipped.month}` : masa.name;

    if (!list.some((item) => Math.abs(item.start - start) < DAY_MS)) {
      const prev = list[list.length - 1];
      const alignedStart = prev && Math.abs(prev.end - start) < 60_000 ? prev.end : start;
      list.push({
        index: list.length + 1,
        name,
        month: masa.month,
        isAdhika: masa.isAdhika,
        isNija: masa.isNija,
        start: alignedStart,
        end,
      });
    }

    if (end >= oneYearLaterMs) break;

    curDateStr = localDate(end + DAY_MS, city);
  }

  return list;
}
