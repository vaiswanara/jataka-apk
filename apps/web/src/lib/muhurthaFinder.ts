import { type City } from "../engine/cities";
import { computePanchang, computePlanets, type PanchangSnapshot, type PlanetRow } from "../engine/panchangam";
import { AYANAMSHA_MODE, evaluatePanchangaShuddhi } from "./doshas";
import { localToUtc, normalizeIsoDate, rashiIndex } from "./format";
import { type AppSettings } from "./settings";

export type EventType = "marriage" | "gruhapravesha" | "upanayana" | "vahana" | "business" | "general";

interface EventRule {
  id: EventType;
  title: string;
  teluguTitle: string;
  description: string;
  disallowCombustion: boolean;
  disallowSankranti: boolean;
  checkSolarSign?: (sunSign: number) => boolean;
}

export const EVENT_RULES: Record<EventType, EventRule> = {
  marriage: {
    id: "marriage",
    title: "Vivaaha",
    teluguTitle: "Vivaha Muhurtha",
    description: "Jupiter/Venus combustion, Solar Sankranti, Panchanga Ashuddhi, and Eclipse doshas prohibited. Bride & Groom Tarabala and Chandrabala essential.",
    disallowCombustion: true,
    disallowSankranti: true,
  },
  gruhapravesha: {
    id: "gruhapravesha",
    title: "Grihapravesha",
    teluguTitle: "Grihapravesha Muhurtha",
    description: "Sun transit in fixed or dual signs auspicious. Jupiter/Venus combustion prohibited. Karta Tarabala essential.",
    disallowCombustion: true,
    disallowSankranti: true,
    checkSolarSign: (sign) => [1, 2, 4, 5, 7, 8, 10, 11].includes(sign),
  },
  upanayana: {
    id: "upanayana",
    title: "Upanayana",
    teluguTitle: "Upanayana Muhurtha",
    description: "Uttaranyana period (Makara to Mithuna) preferred. Vatu Tarabala and non-combust benefic days essential.",
    disallowCombustion: true,
    disallowSankranti: true,
    checkSolarSign: (sign) => sign >= 9 || sign <= 2,
  },
  vahana: {
    id: "vahana",
    title: "Vaahana",
    teluguTitle: "Vehicle Purchase Muhurtha",
    description: "Movable and auspicious constellations, Panchanga Shuddhi, Karta Tarabala, and avoidance of Rahu Kalam / Durmuhurtha.",
    disallowCombustion: false,
    disallowSankranti: true,
  },
  business: {
    id: "business",
    title: "Vyapara",
    teluguTitle: "Business Opening Muhurtha",
    description: "Fixed or auspicious constellations, Wednesday/Thursday/Friday, Panchanga Shuddhi, and Karta Tarabala.",
    disallowCombustion: false,
    disallowSankranti: true,
  },
  general: {
    id: "general",
    title: "General",
    teluguTitle: "General Auspicious Muhurtha",
    description: "Evaluated according to Panchanga Shuddhi (Tithi, Vara, Nakshatra, Yoga, Karana) and active 17 Muhurtha Doshas configured in Settings.",
    disallowCombustion: false,
    disallowSankranti: true,
  },
};

const LUNAR_MONTHS_BY_INGRESS = [
  "Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada",
  "Ashwayuja", "Kartika", "Margashira", "Pausha", "Magha", "Phalguna",
];

export function calculateLunarMasa(panchang: PanchangSnapshot): { name: string; month: string; isAdhika: boolean } {
  const sunriseJd = panchang.sunrise / 86_400_000 + 2440587.5;
  const sun = panchang.planets.find((planet) => planet.name === "Sun");
  const moon = panchang.planets.find((planet) => planet.name === "Moon");
  if (!sun || !moon) throw new Error("Sun and Moon positions are required to determine Maasa.");
  const phase = ((moon.longitude - sun.longitude) % 360 + 360) % 360;
  const previousNewMoon = findNewMoonJd(sunriseJd, phase, true);
  const nextNewMoon = findNewMoonJd(sunriseJd, phase, false);
  const solarSignAt = (jd: number) => {
    const sunPosition = computePlanets(jd, AYANAMSHA_MODE).find((planet) => planet.name === "Sun");
    if (!sunPosition) throw new Error("Sun position unavailable.");
    return Math.floor((((sunPosition.longitude % 360) + 360) % 360) / 30);
  };
  const previousSign = solarSignAt(previousNewMoon);
  const nextSign = solarSignAt(nextNewMoon);
  const isAdhika = previousSign === nextSign;
  const monthIndex = isAdhika ? (nextSign + 1) % 12 : nextSign;
  const month = LUNAR_MONTHS_BY_INGRESS[monthIndex];
  return { name: isAdhika ? `Adhika ${month}` : month, month, isAdhika };
}

function findNewMoonJd(anchorJd: number, anchorPhase: number, previous: boolean): number {
  const synodicRate = 360 / 29.530588853;
  const target = previous ? 0 : 360;
  const estimatedOffset = previous ? -anchorPhase / synodicRate : (360 - anchorPhase) / synodicRate;
  const samples = Array.from({ length: 17 }, (_, index) => {
    const offset = estimatedOffset - 2 + index * 0.25;
    const jd = anchorJd + offset;
    const planets = offset === 0 ? null : computePlanets(jd, AYANAMSHA_MODE);
    const rawPhase = planets
      ? ((planets.find((planet) => planet.name === "Moon")!.longitude - planets.find((planet) => planet.name === "Sun")!.longitude) % 360 + 360) % 360
      : anchorPhase;
    const expectedPhase = anchorPhase + offset * synodicRate;
    const unwrappedPhase = rawPhase + 360 * Math.round((expectedPhase - rawPhase) / 360);
    return { jd, phase: unwrappedPhase };
  });
  const bracket = samples.findIndex((sample, index) =>
    index < samples.length - 1 && sample.phase <= target && samples[index + 1].phase >= target,
  );
  if (bracket < 0) throw new Error("Could not locate a new moon around the selected date.");

  let low = samples[bracket].jd;
  let high = samples[bracket + 1].jd;
  for (let iteration = 0; iteration < 26; iteration++) {
    const middle = (low + high) / 2;
    const planets = computePlanets(middle, AYANAMSHA_MODE);
    const moonLongitude = planets.find((planet) => planet.name === "Moon")!.longitude;
    const sunLongitude = planets.find((planet) => planet.name === "Sun")!.longitude;
    const rawPhase = ((moonLongitude - sunLongitude) % 360 + 360) % 360;
    const phase = rawPhase + 360 * Math.round((target - rawPhase) / 360);
    if (phase < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export const MAX_MUHURTHA_SEARCH_DAYS = 180;

function finderDate(value: string, label: string) {
  const iso = normalizeIsoDate(value);
  if (!iso) {
    throw new Error(`Enter a valid ${label} date in YYYY-MM-DD or DD-MM-YYYY format.`);
  }
  return new Date(iso + "T00:00:00Z");
}

export function scanPanchangaDates(from: string, to: string, city: City, event: EventType, settings: AppSettings) {
    const start = finderDate(from, "starting");
    const end = to ? finderDate(to, "ending") : new Date(start.getTime() + 29 * 86_400_000);
    const days = (end.getTime() - start.getTime()) / 86_400_000 + 1;
    if (days < 1 || days > MAX_MUHURTHA_SEARCH_DAYS) {
      throw new Error(`Choose an inclusive date range of 1 to ${MAX_MUHURTHA_SEARCH_DAYS} days, with the end on or after the start.`);
    }

    const passingDates = [];
    for (const day = new Date(start); day <= end; day.setUTCDate(day.getUTCDate() + 1)) {
      const date = day.toISOString().slice(0, 10);
      const panchang = computePanchang(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(),
        city.latitude, city.longitude, city.altitude, AYANAMSHA_MODE);
      const masa = calculateLunarMasa(panchang).name;
      const shuddhi = evaluatePanchangaShuddhi(panchang, masa, day.getUTCDay(), settings);
      if (!shuddhi.isAllGood) continue;

      const cutoff = localToUtc(date, "13:00", city.timeZone).epochMs;
      const morningEnd = Math.max(panchang.sunrise + 60 * 60_000, cutoff);
      const midpointJd = (panchang.sunrise + morningEnd) / 2 / 86_400_000 + 2440587.5;
      const eventChecks = checkMuhurthaEvent(computePlanets(midpointJd, AYANAMSHA_MODE), EVENT_RULES[event]);
      if (!eventChecks.eventSolarSignOk || !eventChecks.eventCombustionOk) continue;
      passingDates.push({ date, panchang, masa });
    }

    return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10), days, passingDates };
  }

export function checkMuhurthaEvent(planets: PlanetRow[], rule: EventRule) {
  const combustBenefics = planets.filter((planet) => (planet.name === "Jupiter" || planet.name === "Venus") && planet.isCombust);
  const combustion = combustBenefics.length ? combustBenefics.map(({ name }) => `${name} Combust`).join(", ") : "-";
  const sun = planets.find((planet) => planet.name === "Sun");
  const sunSign = sun ? rashiIndex(sun.longitude) : 0;
  return {
    combustion,
    eventSolarSignOk: !rule.checkSolarSign || rule.checkSolarSign(sunSign),
    eventCombustionOk: !rule.disallowCombustion || combustion === "-",
  };
}

