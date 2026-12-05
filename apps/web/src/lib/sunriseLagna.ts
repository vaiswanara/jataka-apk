import type { City } from "../engine/cities";
import { computeHouses, computePlanets, type PanchangSnapshot } from "../engine/panchangam";
import {
  AYANAMSHA_MODE, beneficCombustionDetail, calculateMuhurthaDoshas, calculatePanchaka,
} from "./doshas";
import { positionFromBirthRashi, type BalaPerson } from "./bala";
import type { EclipseEvent } from "./eclipseCatalog";
import { birthUtcOffsetHours, formatClock, rashiIndex } from "./format";
import { formatRashiName } from "./settings";
import { CANDIDATE_STEP_MINUTES } from "./sunriseEventRules";
import { ADDITIONAL_DOSHAS, COMMON_TIME_CONDITIONS, isCommonTimeCondition, type FinderConditions } from "./sunriseFinderConditions";
import { getDaytimeExclusions } from "./sunriseTimeExclusions";
import { bhavaRuleLabels, compileBhavaRules, createBhavaEvaluator } from "./sunriseBhavaRules";
import { evaluateCustomRule, type CustomSunriseValues, type FinderCustomRule } from "./sunriseCustomRules";

export interface LagnaCandidate {
  time: number;
  lagna: string;
  issues: string[];
}

export function getTimeConditions(preferences: FinderConditions, timeRules: FinderCustomRule[] = [], isMarriage = false) {
  const houseRules = [...bhavaRuleLabels(preferences.bhavaRules), ...timeRules.map(({ name }) => `Custom · ${name}`)];
  const doshaChecks: string[] = [...COMMON_TIME_CONDITIONS, ...ADDITIONAL_DOSHAS]
    .filter(({ key }) => (key !== "ashtamaLagnaDoshamu" || isMarriage) && preferences[key])
    .map(({ label }) => label);
  return { houseRules, doshaChecks };
}

export function withMuhurthaLagnaValues(sunriseValues: CustomSunriseValues, lagna: number): CustomSunriseValues {
  const p1 = sunriseValues["janmaLagna:1"];
  const p2 = sunriseValues["janmaLagna:2"];
  if (typeof p1 !== "number" && typeof p2 !== "number") return sunriseValues;
  return {
    ...sunriseValues,
    ...(typeof p1 === "number" ? { "muhurthaLagnaFromJanma:1": positionFromBirthRashi(lagna, p1 - 1) } : {}),
    ...(typeof p2 === "number" ? { "muhurthaLagnaFromJanma:2": positionFromBirthRashi(lagna, p2 - 1) } : {}),
  };
}

function ashtamaLagnaIssues(lagna: number, sunriseValues: CustomSunriseValues, enabled: boolean): string[] {
  if (!enabled) return [];
  const issues: string[] = [];
  for (const personNumber of [1, 2] as const) {
    const janmaLagna = sunriseValues[`janmaLagna:${personNumber}`];
    if (typeof janmaLagna !== "number") continue;
    const birthSign = janmaLagna - 1;
    if (positionFromBirthRashi(lagna, birthSign) === 8) {
      issues.push(
        `Ashtama Lagna Doshamu: ${formatRashiName(lagna, "sanskrit")} is 8th from Person ${personNumber} Janma Lagna (${formatRashiName(birthSign, "sanskrit")})`,
      );
    }
  }
  return issues;
}

export function scanDaytimeLagnas(
  place: City, date: string, panchanga: PanchangSnapshot,
  preferences: FinderConditions, eclipses: EclipseEvent[],
  exclusions = getDaytimeExclusions(date, panchanga, preferences),
  timeRules: FinderCustomRule[] = [], sunriseValues: CustomSunriseValues = {},
  fromTime?: string, toTime?: string, isMarriage = false,
): LagnaCandidate[] {
  const { sunrise, sunset } = panchanga;
  if (!(sunset > sunrise)) throw new Error(`Sunset is unavailable for ${date} at the selected location.`);

  let windowStart = sunrise;
  if (fromTime && /^\d{2}:\d{2}$/.test(fromTime)) {
    try {
      const offset = birthUtcOffsetHours(date, fromTime, place.timeZone);
      const userStart = Date.parse(`${date}T${fromTime}:00Z`) - Math.round(offset * 3_600_000);
      windowStart = Math.max(sunrise, userStart);
    } catch { /* Fall back to sunrise */ }
  }

  let windowEnd = sunset;
  if (toTime && /^\d{2}:\d{2}$/.test(toTime)) {
    try {
      const offset = birthUtcOffsetHours(date, toTime, place.timeZone);
      const userEnd = Date.parse(`${date}T${toTime}:00Z`) - Math.round(offset * 3_600_000);
      windowEnd = Math.min(sunset, userEnd);
    } catch { /* Fall back to sunset */ }
  }

  if (windowStart >= windowEnd) return [];

  const checkBhavas = compileBhavaRules(preferences.bhavaRules);
  const scanDoshas = ADDITIONAL_DOSHAS.some(
    ({ key }) => key !== "dagdhaTithi" && key !== "badPanchakam" && key !== "ashtamaLagnaDoshamu" && preferences[key],
  );
  const asJulianDay = (time: number) => time / 86_400_000 + 2440587.5;
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const vara = ["Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"][weekday];
  const eclipseCatalog = preferences.grahanam || preferences.grahanaUtpataDosha ? eclipses : [];
  const sunriseDagdha = preferences.dagdhaTithi
    ? calculateMuhurthaDoshas(
      panchanga.planets, panchanga.ascendant, date, sunrise, sunrise, sunset,
      [], [], null, null, place.timeZone, place.key, [],
    ).find(({ key }) => key === "dagdhaTithi")
    : undefined;

  const step = CANDIDATE_STEP_MINUTES * 60_000;
  const candidates: LagnaCandidate[] = [];
  for (let time = Math.ceil(windowStart / step) * step; time <= windowEnd; time += step) {
    const jd = asJulianDay(time);
    const planets = computePlanets(jd, AYANAMSHA_MODE);
    const { ascendant } = computeHouses(jd, place.latitude, place.longitude, "P", AYANAMSHA_MODE);
    const lagna = rashiIndex(ascendant);
    const issues = [
      ...checkBhavas(planets, lagna),
      ...ashtamaLagnaIssues(lagna, sunriseValues, isMarriage && preferences.ashtamaLagnaDoshamu),
    ];
    if (timeRules.length) {
      const evaluateBhava = createBhavaEvaluator(planets, lagna);
      const timeValues = withMuhurthaLagnaValues(sunriseValues, lagna);
      for (const rule of timeRules) {
        const { status } = evaluateCustomRule(rule, timeValues, evaluateBhava);
        if (status !== true) issues.push(`Custom · ${rule.name}: ${status === null ? "Birth details unavailable" : "Rule did not match"}`);
      }
    }
    if (preferences.asthangatha) {
      const combustion = beneficCombustionDetail(planets);
      if (combustion) issues.push(`Guru / Shukra Asta: ${combustion}`);
    }
    for (const { name, start, end } of exclusions) {
      if (time >= start && time < end) {
        issues.push(`${name}: ${formatClock(start, place.timeZone)} to ${formatClock(end, place.timeZone)}`);
      }
    }
    if (scanDoshas) {
      const defects = calculateMuhurthaDoshas(
        planets, ascendant, date, time, sunrise, sunset, [], [], null, null,
        place.timeZone, place.key, eclipseCatalog,
      );
      for (const { key, name, detail } of defects) {
        if (key !== "saptamasthaGraha" && key !== "dagdhaTithi" && key !== "badPanchakam"
          && !isCommonTimeCondition(key) && preferences[key]) {
          issues.push(`${name}: ${detail}`);
        }
      }
    }
    if (sunriseDagdha) issues.push(`${sunriseDagdha.name} at sunrise: ${sunriseDagdha.detail}`);
    const panchaka = preferences.badPanchakam && calculatePanchaka(panchanga.planets, ascendant, vara);
    if (panchaka && !panchaka.isRahita) issues.push(`Panchakam: ${panchaka.name}`);
    candidates.push({ time, lagna: formatRashiName(lagna, "sanskrit"), issues });
  }
  return candidates;
}

export function findAscendantTransition(
  t1: number, t2: number, targetDegree: number, place: City,
): number {
  let low = t1;
  let high = t2;
  for (let i = 0; i < 20; i += 1) {
    const mid = (low + high) / 2;
    const jd = mid / 86_400_000 + 2440587.5;
    const asc = (computeHouses(jd, place.latitude, place.longitude, "P", AYANAMSHA_MODE).ascendant % 360 + 360) % 360;
    const diff = (asc - targetDegree + 540) % 360 - 180;
    if (diff >= 0) high = mid;
    else low = mid;
  }
  return Math.round((low + high) / 2);
}

export function getDaytimeLagnaSpans(
  place: City, windowStart: number, windowEnd: number,
): { sign: number; lagna: string; start: number; end: number }[] {
  const step = 5 * 60_000;
  let prevSign: number | null = null;
  let prevTime = windowStart;
  const spans: { sign: number; lagna: string; start: number; end: number }[] = [];

  for (let t = windowStart; t <= windowEnd + step; t += step) {
    const jd = t / 86_400_000 + 2440587.5;
    const asc = (computeHouses(jd, place.latitude, place.longitude, "P", AYANAMSHA_MODE).ascendant % 360 + 360) % 360;
    const sign = Math.floor(asc / 30);
    if (prevSign === null) {
      prevSign = sign;
      prevTime = t;
    } else if (sign !== prevSign) {
      const transitionTime = findAscendantTransition(t - step, t, sign * 30, place);
      const clampedEnd = Math.min(windowEnd, transitionTime);
      if (clampedEnd > prevTime) {
        spans.push({
          sign: prevSign,
          lagna: formatRashiName(prevSign, "sanskrit"),
          start: prevTime,
          end: clampedEnd,
        });
      }
      prevSign = sign;
      prevTime = transitionTime;
      if (prevTime >= windowEnd) break;
    }
  }
  if (prevSign !== null && prevTime < windowEnd) {
    spans.push({
      sign: prevSign,
      lagna: formatRashiName(prevSign, "sanskrit"),
      start: prevTime,
      end: windowEnd,
    });
  }
  return spans;
}

export function subtractExclusions(
  start: number, end: number, exclList: readonly { start: number; end: number }[],
): { from: number; to: number }[] {
  let current = [{ from: start, to: end }];
  for (const ex of exclList) {
    const next: { from: number; to: number }[] = [];
    for (const seg of current) {
      if (ex.end <= seg.from || ex.start >= seg.to) {
        next.push(seg);
      } else {
        if (seg.from < ex.start) next.push({ from: seg.from, to: ex.start });
        if (seg.to > ex.end) next.push({ from: ex.end, to: seg.to });
      }
    }
    current = next;
  }
  return current.filter((seg) => seg.to - seg.from >= 60_000);
}

export function calculateDaytimeLagnaRanges(
  place: City, date: string, panchanga: PanchangSnapshot,
  preferences: FinderConditions, eclipses: EclipseEvent[],
  exclusions = getDaytimeExclusions(date, panchanga, preferences),
  timeRules: FinderCustomRule[] = [], sunriseValues: CustomSunriseValues = {},
  fromTime?: string, toTime?: string, isMarriage = false,
): { from: number; to: number; lagna: string }[] {
  const { sunrise, sunset } = panchanga;
  if (!(sunset > sunrise)) return [];

  let windowStart = sunrise;
  if (fromTime && /^\d{2}:\d{2}$/.test(fromTime)) {
    try {
      const offset = birthUtcOffsetHours(date, fromTime, place.timeZone);
      const userStart = Date.parse(`${date}T${fromTime}:00Z`) - Math.round(offset * 3_600_000);
      windowStart = Math.max(sunrise, userStart);
    } catch { /* Fall back to sunrise */ }
  }

  let windowEnd = sunset;
  if (toTime && /^\d{2}:\d{2}$/.test(toTime)) {
    try {
      const offset = birthUtcOffsetHours(date, toTime, place.timeZone);
      const userEnd = Date.parse(`${date}T${toTime}:00Z`) - Math.round(offset * 3_600_000);
      windowEnd = Math.min(sunset, userEnd);
    } catch { /* Fall back to sunset */ }
  }

  if (windowStart >= windowEnd) return [];

  const checkBhavas = compileBhavaRules(preferences.bhavaRules);
  const scanDoshas = ADDITIONAL_DOSHAS.some(
    ({ key }) => key !== "dagdhaTithi" && key !== "badPanchakam" && key !== "ashtamaLagnaDoshamu" && preferences[key],
  );
  const asJulianDay = (time: number) => time / 86_400_000 + 2440587.5;
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const vara = ["Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"][weekday];
  const eclipseCatalog = preferences.grahanam || preferences.grahanaUtpataDosha ? eclipses : [];
  const sunriseDagdha = preferences.dagdhaTithi
    ? calculateMuhurthaDoshas(
      panchanga.planets, panchanga.ascendant, date, sunrise, sunrise, sunset,
      [], [], null, null, place.timeZone, place.key, [],
    ).find(({ key }) => key === "dagdhaTithi")
    : undefined;

  const spans = getDaytimeLagnaSpans(place, windowStart, windowEnd);
  const ranges: { from: number; to: number; lagna: string }[] = [];

  for (const span of spans) {
    const mid = (span.start + span.end) / 2;
    const jd = asJulianDay(mid);
    const planets = computePlanets(jd, AYANAMSHA_MODE);
    const { ascendant } = computeHouses(jd, place.latitude, place.longitude, "P", AYANAMSHA_MODE);
    const lagna = span.sign;
    const issues = [
      ...checkBhavas(planets, lagna),
      ...ashtamaLagnaIssues(lagna, sunriseValues, isMarriage && preferences.ashtamaLagnaDoshamu),
    ];

    if (timeRules.length) {
      const evaluateBhava = createBhavaEvaluator(planets, lagna);
      const timeValues = withMuhurthaLagnaValues(sunriseValues, lagna);
      for (const rule of timeRules) {
        const { status } = evaluateCustomRule(rule, timeValues, evaluateBhava);
        if (status !== true) issues.push(`Custom · ${rule.name}: ${status === null ? "Birth details unavailable" : "Rule did not match"}`);
      }
    }
    if (preferences.asthangatha) {
      const combustion = beneficCombustionDetail(planets);
      if (combustion) issues.push(`Guru / Shukra Asta: ${combustion}`);
    }
    if (scanDoshas) {
      const defects = calculateMuhurthaDoshas(
        planets, ascendant, date, mid, sunrise, sunset, [], [], null, null,
        place.timeZone, place.key, eclipseCatalog,
      );
      for (const { key, name, detail } of defects) {
        if (key !== "saptamasthaGraha" && key !== "dagdhaTithi" && key !== "badPanchakam"
          && key !== "lagnaGandanta" && key !== "lagnaTyajyam" && key !== "lagnaSandhi" && key !== "vargottamaLagna"
          && !isCommonTimeCondition(key) && preferences[key]) {
          issues.push(`${name}: ${detail}`);
        }
      }
    }
    if (sunriseDagdha) issues.push(`${sunriseDagdha.name} at sunrise: ${sunriseDagdha.detail}`);
    const panchaka = preferences.badPanchakam && calculatePanchaka(panchanga.planets, ascendant, vara);
    if (panchaka && !panchaka.isRahita) issues.push(`Panchakam: ${panchaka.name}`);

    if (issues.length === 0) {
      const spanExclusions = [...exclusions];
      if (preferences.lagnaGandanta) {
        if ([0, 4, 8].includes(span.sign)) {
          const gEnd = findAscendantTransition(span.start, span.end, span.sign * 30 + 10 / 3, place);
          spanExclusions.push({ start: span.start, end: Math.min(span.end, Math.max(span.start, gEnd)), name: "Lagna Gandanta" });
        } else if ([3, 7, 11].includes(span.sign)) {
          const gStart = findAscendantTransition(span.start, span.end, span.sign * 30 + 30 - 10 / 3, place);
          spanExclusions.push({ start: Math.max(span.start, Math.min(span.end, gStart)), end: span.end, name: "Lagna Gandanta" });
        }
      }
      if (preferences.lagnaTyajyam) {
        if ([0, 1, 5, 8].includes(span.sign)) {
          const tEnd = findAscendantTransition(span.start, span.end, span.sign * 30 + 3, place);
          spanExclusions.push({ start: span.start, end: Math.min(span.end, Math.max(span.start, tEnd)), name: "Lagna Tyajyam" });
        } else if ([2, 4, 6, 10].includes(span.sign)) {
          const tStart = findAscendantTransition(span.start, span.end, span.sign * 30 + 13.5, place);
          const tEnd = findAscendantTransition(span.start, span.end, span.sign * 30 + 16.5, place);
          spanExclusions.push({
            start: Math.max(span.start, Math.min(span.end, tStart)),
            end: Math.min(span.end, Math.max(span.start, tEnd)),
            name: "Lagna Tyajyam",
          });
        } else if ([3, 7, 9, 11].includes(span.sign)) {
          const tStart = findAscendantTransition(span.start, span.end, span.sign * 30 + 27, place);
          spanExclusions.push({ start: Math.max(span.start, Math.min(span.end, tStart)), end: span.end, name: "Lagna Tyajyam" });
        }
      }
      if (preferences.lagnaSandhi) {
        const sandhiStartEnd = findAscendantTransition(span.start, span.end, span.sign * 30 + 3, place);
        spanExclusions.push({
          start: span.start,
          end: Math.min(span.end, Math.max(span.start, sandhiStartEnd)),
          name: "Lagna Sandhi (0°–3°)",
        });
        const sandhiEndStart = findAscendantTransition(span.start, span.end, span.sign * 30 + 27, place);
        spanExclusions.push({
          start: Math.max(span.start, Math.min(span.end, sandhiEndStart)),
          end: span.end,
          name: "Lagna Sandhi (27°–30°)",
        });
      }
      if (preferences.vargottamaLagna) {
        if ([0, 3, 6, 9].includes(span.sign)) {
          const vEnd = findAscendantTransition(span.start, span.end, span.sign * 30 + 10 / 3, place);
          spanExclusions.push({
            start: Math.max(span.start, Math.min(span.end, vEnd)),
            end: span.end,
            name: "Non-Vargottama (3°20′–30°)",
          });
        } else if ([1, 4, 7, 10].includes(span.sign)) {
          const vStart = findAscendantTransition(span.start, span.end, span.sign * 30 + 40 / 3, place);
          const vEnd = findAscendantTransition(span.start, span.end, span.sign * 30 + 50 / 3, place);
          spanExclusions.push({
            start: span.start,
            end: Math.min(span.end, Math.max(span.start, vStart)),
            name: "Non-Vargottama (0°–13°20′)",
          });
          spanExclusions.push({
            start: Math.max(span.start, Math.min(span.end, vEnd)),
            end: span.end,
            name: "Non-Vargottama (16°40′–30°)",
          });
        } else if ([2, 5, 8, 11].includes(span.sign)) {
          const vStart = findAscendantTransition(span.start, span.end, span.sign * 30 + 80 / 3, place);
          spanExclusions.push({
            start: span.start,
            end: Math.min(span.end, Math.max(span.start, vStart)),
            name: "Non-Vargottama (0°–26°40′)",
          });
        }
      }

      const subRanges = subtractExclusions(span.start, span.end, spanExclusions);
      for (const seg of subRanges) {
        const from = Math.round(seg.from / 60_000) * 60_000;
        const to = Math.round(seg.to / 60_000) * 60_000;
        if (to > from) {
          ranges.push({ from, to, lagna: span.lagna });
        }
      }
    }
  }

  return ranges;
}
