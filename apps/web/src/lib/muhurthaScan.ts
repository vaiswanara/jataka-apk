import type { City } from "../engine/cities";
import { computeHouses, computePanchang, computePlanets, type PanchangSnapshot } from "../engine/panchangam";
import { calculatePersonBala, type BalaPerson, type PersonBalaResult } from "./bala";
import { AYANAMSHA_MODE, calculateMuhurthaDoshas, calculateVarjyamWindows,
  evaluatePanchangaShuddhi, findSankrantiWindow, type ActiveDosha } from "./doshas";
import type { EclipseEvent } from "./eclipseCatalog";
import { localToUtc, rashiIndex, RASHIS } from "./format";
import { calculateLunarMasa, checkMuhurthaEvent, EVENT_RULES, MAX_MUHURTHA_SEARCH_DAYS, type EventType } from "./muhurthaFinder";
import type { AppSettings } from "./settings";

export type TimeWindowOption = "morning" | "daytime" | "fullday";

export interface LagnaSlot {
  sign: number;
  nameEn: string;
  nameTe: string;
  startMs: number;
  endMs: number;
  midMs: number;
  timeStr24: string;
  spanLabel: string;
  activeDoshas: ActiveDosha[];
  isShuddha: boolean;
}

export interface CandidateResult {
  date: string;
  panchang: PanchangSnapshot;
  masa: string;
  combustion: string;
  weekdayName: string;
  weekdayIndex: number;
  shuddhi: ReturnType<typeof evaluatePanchangaShuddhi>;
  lagnasInWindow: LagnaSlot[];
  shuddhaLagnas: LagnaSlot[];
  isStrictlyAuspicious: boolean;
  balaValues?: [PersonBalaResult | null, PersonBalaResult | null];
}

export interface MuhurthaScanRequest {
  fromDate: string;
  toDate: string;
  city: City;
  eventType: EventType;
  timeWindow: TimeWindowOption;
  balaPeople: [BalaPerson, BalaPerson];
  enableSecondPerson: boolean;
  settings: AppSettings;
  eclipseEvents: EclipseEvent[];
}

export function scanMuhurtha(
  { fromDate, toDate, city, eventType, timeWindow, balaPeople, enableSecondPerson, settings: currentSettings, eclipseEvents }: MuhurthaScanRequest,
  onProgress?: (completed: number, total: number) => void,
) {
  const results: CandidateResult[] = [];
  const start = new Date(`${fromDate}T00:00:00Z`);
  const end = new Date(`${toDate}T00:00:00Z`);
  const daysCount = (end.getTime() - start.getTime()) / 86_400_000 + 1;
  if (!(daysCount >= 1 && daysCount <= MAX_MUHURTHA_SEARCH_DAYS)
    || start.toISOString().slice(0, 10) !== fromDate || end.toISOString().slice(0, 10) !== toDate) {
    throw new Error(`Please select a date range between 1 and ${MAX_MUHURTHA_SEARCH_DAYS} days.`);
  }
  const rule = EVENT_RULES[eventType];
  const shortClock = new Intl.DateTimeFormat("en-IN", { timeZone: city.timeZone, hour: "2-digit", minute: "2-digit", hour12: true });
  const clock24 = new Intl.DateTimeFormat("en-GB", { timeZone: city.timeZone, hour: "2-digit", minute: "2-digit", hour12: false });

  const current = new Date(start);
  while (current <= end) {
    const isoDate = current.toISOString().slice(0, 10);
    const [year, month, day] = isoDate.split("-").map(Number);

    // 1. Panchanga at Sunrise
    const panchang = computePanchang(year, month, day, city.latitude, city.longitude, city.altitude, AYANAMSHA_MODE);
    const masaObj = calculateLunarMasa(panchang);
    const masaName = masaObj.name;

    const weekdayIndex = current.getUTCDay();
    const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const weekdayName = weekdayNames[weekdayIndex];

    // 2. Panchanga Shuddhi check based strictly on Settings > Panchanga
    const shuddhi = evaluatePanchangaShuddhi(panchang, masaName, weekdayIndex, currentSettings);

    // 3. Determine the Time Window for Lagna Scanning
    let windowStartMs = panchang.sunrise;
    let windowEndMs = panchang.sunset;

    if (timeWindow === "morning") {
      const cutoff13 = localToUtc(isoDate, "13:00", city.timeZone).epochMs;
      windowEndMs = Math.max(windowStartMs + 60 * 60_000, cutoff13);
    } else if (timeWindow === "daytime") {
      windowEndMs = panchang.sunset;
    } else if (timeWindow === "fullday") {
      windowEndMs = panchang.sunrise + 86_400_000;
    }

    // 4. Scan Lagnas in this time window (sampling every 6 minutes)
    const stepMs = 6 * 60_000;
    let prevSign = -1;
    let currentLagnaStart = windowStartMs;
    const rawSegments: { sign: number; startMs: number; endMs: number }[] = [];

    for (let t = windowStartMs; t <= windowEndMs; t += stepMs) {
      const jd = t / 86_400_000 + 2440587.5;
      const asc = computeHouses(jd, city.latitude, city.longitude, "P", AYANAMSHA_MODE).ascendant;
      const sign = rashiIndex(asc);
      if (prevSign === -1) {
        prevSign = sign;
        currentLagnaStart = t;
      } else if (sign !== prevSign) {
        rawSegments.push({ sign: prevSign, startMs: currentLagnaStart, endMs: t });
        prevSign = sign;
        currentLagnaStart = t;
      }
    }
    if (prevSign !== -1) {
      rawSegments.push({ sign: prevSign, startMs: currentLagnaStart, endMs: windowEndMs });
    }

    // 5. Evaluate each Lagna slot for all active 17 doshas
    const lagnasInWindow: LagnaSlot[] = [];

    for (const seg of rawSegments) {
      const midMs = (seg.startMs + seg.endMs) / 2;
      const midJd = midMs / 86_400_000 + 2440587.5;
      const midPlanets = computePlanets(midJd, AYANAMSHA_MODE);
      const midHouses = computeHouses(midJd, city.latitude, city.longitude, "P", AYANAMSHA_MODE);
      const midAsc = midHouses.ascendant;
      const lagnaSign = rashiIndex(midAsc);

      const moon = midPlanets.find((p) => p.name === "Moon");
      const sun = midPlanets.find((p) => p.name === "Sun");
      const varjyamWindows = moon ? calculateVarjyamWindows(midJd, midMs, moon.longitude) : [];
      const sankrantiWindow = sun ? findSankrantiWindow(midJd, midMs, sun.longitude) : null;

      // Calculate all 17 doshas at this Lagna midpoint
      const allDoshas = calculateMuhurthaDoshas(
        midPlanets,
        midAsc,
        isoDate,
        midMs,
        panchang.sunrise,
        panchang.sunset,
        panchang.muhurats,
        varjyamWindows,
        sankrantiWindow,
        null,
        city.timeZone,
        city.key,
        eclipseEvents,
      );

      // Filter by user's checked conditions in Settings > Muhurtha
      const activeDoshas = allDoshas.filter((d) => currentSettings.muhurtha[d.key]);
      const isShuddha = activeDoshas.length === 0;

      const timeParts = clock24.formatToParts(midMs);
      const hour = timeParts.find(({ type }) => type === "hour")?.value ?? "10";
      const minute = timeParts.find(({ type }) => type === "minute")?.value ?? "00";
      lagnasInWindow.push({
        sign: lagnaSign,
        nameEn: RASHIS[lagnaSign].english,
        nameTe: RASHIS[lagnaSign].telugu,
        startMs: seg.startMs,
        endMs: seg.endMs,
        midMs,
        timeStr24: `${hour}:${minute}`,
        spanLabel: `${shortClock.format(seg.startMs)} - ${shortClock.format(seg.endMs)}`,
        activeDoshas,
        isShuddha,
      });
    }

    const shuddhaLagnas = lagnasInWindow.filter((l) => l.isShuddha);

    // Combustion & Solar sign checks
    const midDayPlanets = computePlanets((windowStartMs + windowEndMs) / 2 / 86_400_000 + 2440587.5, AYANAMSHA_MODE);
    const { combustion, eventSolarSignOk, eventCombustionOk } = checkMuhurthaEvent(midDayPlanets, rule);

    // Person Bala: Evaluate 1st Person, and only evaluate 2nd Person if enableSecondPerson is checked!
    let balaValues: [PersonBalaResult | null, PersonBalaResult | null] | undefined;
    let balaOk = true;
    const hasBala1 = Boolean(balaPeople[0].nakshatra && balaPeople[0].pada);
    const hasBala2 = Boolean(enableSecondPerson && balaPeople[1]?.nakshatra && balaPeople[1]?.pada);

    if (hasBala1 || hasBala2) {
      const moon = midDayPlanets.find((p) => p.name === "Moon");
      const moonSign = rashiIndex(moon?.longitude ?? 0);
      const b1 = hasBala1 ? calculatePersonBala(balaPeople[0], panchang.nakshatra.index, moonSign) : null;
      const b2 = hasBala2 ? calculatePersonBala(balaPeople[1], panchang.nakshatra.index, moonSign) : null;
      balaValues = [b1, b2];

      if (b1 && (!b1.taraGood || !b1.chandraGood)) balaOk = false;
      if (hasBala2 && b2 && (!b2.taraGood || !b2.chandraGood)) balaOk = false;
    }

    const isStrictlyAuspicious =
      shuddhi.isAllGood &&
      shuddhaLagnas.length > 0 &&
      eventSolarSignOk &&
      eventCombustionOk &&
      balaOk;

    results.push({
      date: isoDate,
      panchang,
      masa: masaName,
      combustion,
      weekdayName,
      weekdayIndex,
      shuddhi,
      lagnasInWindow,
      shuddhaLagnas,
      isStrictlyAuspicious,
      balaValues,
    });

    onProgress?.(results.length, daysCount);
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return results;
}
