import { computePlanets, type PlanetRow, type PanchangSnapshot, type AyanamshaMode } from "../engine/panchangam";
import { rashiIndex, formatClock, localToUtc } from "./format";
import { formatRashiName, PANCHANGA_OPTIONS, type AppSettings, type MuhurthaConditionKey } from "./settings";
import type { EclipseEvent } from "./eclipseCatalog";
import { calculateNavamshaLongitude } from "./jataka";

export const AYANAMSHA_MODE: AyanamshaMode = 1;

export const MUHURTHA_NAMES = [
  { name: "Rudra", quality: "Bad" },
  { name: "Ahi", quality: "Bad" },
  { name: "Mitra", quality: "Good" },
  { name: "Pitru", quality: "Bad" },
  { name: "Vasu", quality: "Good" },
  { name: "Varaaha", quality: "Good" },
  { name: "Viswedeva", quality: "Good" },
  { name: "Vidhi", quality: "Auspicious" },
  { name: "Satamukhi", quality: "Good" },
  { name: "Puruhuta", quality: "Bad" },
  { name: "Vaahini", quality: "Bad" },
  { name: "Nakshatra", quality: "Bad" },
  { name: "Varuna", quality: "Good" },
  { name: "Aryamana", quality: "Auspicious" },
  { name: "Bhaga", quality: "Bad" },
  { name: "Gireesha", quality: "Bad" },
  { name: "Ajapaada", quality: "Bad" },
  { name: "Ahir-budha", quality: "Good" },
  { name: "Pushya", quality: "Good" },
  { name: "Ashwini", quality: "Good" },
  { name: "Yama", quality: "Bad" },
  { name: "Agni", quality: "Good" },
  { name: "Vidhaata", quality: "Good" },
  { name: "Kanda", quality: "Good" },
  { name: "Adithi", quality: "Good" },
  { name: "Jīva/Amrutha", quality: "Very Auspicious" },
  { name: "Vishnu", quality: "Good" },
  { name: "Dyumadgadyuti", quality: "Good" },
  { name: "Brahma", quality: "Very Auspicious" },
  { name: "Samudra", quality: "Good" },
] as const;

export function ordinal(value: number): string {
  const remainder = value % 100;
  if (remainder >= 11 && remainder <= 13) return `${value}th`;
  return `${value}${value % 10 === 1 ? "st" : value % 10 === 2 ? "nd" : value % 10 === 3 ? "rd" : "th"}`;
}

export const NATURAL_MALEFICS = new Set(["Sun", "Mars", "Saturn", "Rahu", "Ketu"]);
export const NATURAL_BENEFICS = new Set(["Jupiter", "Venus"]);

export function isPapaKartari(planets: Pick<PlanetRow, "name" | "longitude">[], targetSign: number): {
  isKartari: boolean;
  maleficsIn12: string[];
  maleficsIn2: string[];
} {
  const sign12 = (targetSign + 11) % 12;
  const sign2 = (targetSign + 1) % 12;
  const maleficsIn12 = planets
    .filter((p) => NATURAL_MALEFICS.has(p.name) && rashiIndex(p.longitude) === sign12)
    .map((p) => p.name);
  const maleficsIn2 = planets
    .filter((p) => NATURAL_MALEFICS.has(p.name) && rashiIndex(p.longitude) === sign2)
    .map((p) => p.name);
  return {
    isKartari: maleficsIn12.length > 0 && maleficsIn2.length > 0,
    maleficsIn12,
    maleficsIn2,
  };
}

export function isShubhaKartari(planets: Pick<PlanetRow, "name" | "longitude">[], targetSign: number): {
  isKartari: boolean;
  beneficsIn12: string[];
  beneficsIn2: string[];
} {
  const sign12 = (targetSign + 11) % 12;
  const sign2 = (targetSign + 1) % 12;
  const beneficsIn12 = planets
    .filter((p) => NATURAL_BENEFICS.has(p.name) && rashiIndex(p.longitude) === sign12)
    .map((p) => p.name);
  const beneficsIn2 = planets
    .filter((p) => NATURAL_BENEFICS.has(p.name) && rashiIndex(p.longitude) === sign2)
    .map((p) => p.name);
  return {
    isKartari: beneficsIn12.length > 0 && beneficsIn2.length > 0,
    beneficsIn12,
    beneficsIn2,
  };
}

export function isLagnaVargottama(ascendant: number): boolean {
  const norm = ((ascendant % 360) + 360) % 360;
  const rasiIdx = Math.floor(norm / 30);
  const navamshaRasi = Math.floor(calculateNavamshaLongitude(norm) / 30);
  return rasiIdx === navamshaRasi;
}

export const VARJYAM_GHATIS = [50, 24, 30, 40, 14, 21, 30, 20, 32, 30, 20, 18, 21, 20, 14, 14, 10, 14, 56, 24, 20, 10, 10, 18, 16, 24, 30];
export const DURMUHURTHA_SEGMENTS: Record<number, number[]> = { 0: [14], 1: [9, 12], 2: [4], 3: [8], 4: [6, 12], 5: [4, 9], 6: [1, 2] };

export function calculateVarjyamWindows(jd: number, epochMs: number, moonLongitude: number) {
  const nakshatraSize = 360 / 27;
  const nakshatraIndex = Math.floor((((moonLongitude % 360) + 360) % 360) / nakshatraSize);
  const startOffsetGhatis = nakshatraIndex === 18 ? [20, 56] : [VARJYAM_GHATIS[nakshatraIndex]];
  const moonAtOffset = (offsetMinutes: number) => {
    const rows = computePlanets(jd + offsetMinutes / 1440, AYANAMSHA_MODE);
    const longitude = rows.find((planet) => planet.name === "Moon")?.longitude ?? moonLongitude;
    const estimated = moonLongitude + (offsetMinutes / 60) * 0.55;
    return longitude + 360 * Math.round((estimated - longitude) / 360);
  };
  const currentTarget = nakshatraIndex * nakshatraSize;
  const startTarget = currentTarget + 360 * Math.round((moonLongitude - currentTarget) / 360);
  const liftedStartTarget = startTarget > moonLongitude ? startTarget - 360 : startTarget;
  const endTarget = liftedStartTarget + nakshatraSize;
  const findBoundary = (target: number, before: boolean) => {
    let low = before ? -2880 : 0;
    let high = before ? 0 : 2880;
    for (let i = 0; i < 32; i++) {
      const middle = (low + high) / 2;
      if (moonAtOffset(middle) < target) low = middle;
      else high = middle;
    }
    return epochMs + ((low + high) / 2) * 60_000;
  };
  const nakshatraStart = findBoundary(liftedStartTarget, true);
  const nakshatraEnd = findBoundary(endTarget, false);
  const duration = nakshatraEnd - nakshatraStart;
  return startOffsetGhatis.map((ghatis) => {
    const start = nakshatraStart + duration * ghatis / 60;
    return { start, end: start + duration * 4 / 60 };
  });
}

export function calculateDurmuhurthaWindows(sunrise: number, sunset: number, weekday: number) {
  const segmentDuration = (sunset - sunrise) / 15;
  return (DURMUHURTHA_SEGMENTS[weekday] ?? []).map((segment) => ({
    start: sunrise + (segment - 1) * segmentDuration,
    end: sunrise + segment * segmentDuration,
  }));
}

export function findSankrantiWindow(jd: number, selectedMs: number, sunLongitude: number) {
  const sign = Math.floor((((sunLongitude % 360) + 360) % 360) / 30);
  const ingressTargets = [sign * 30, (sign + 1) * 30];
  const directions: (-1 | 1)[] = [-1, 1];
  for (let index = 0; index < ingressTargets.length; index++) {
    const direction = directions[index];
    let target = ingressTargets[index];
    if (direction < 0 && target > sunLongitude) target -= 360;
    if (direction > 0 && target <= sunLongitude) target += 360;
    if (Math.abs(target - sunLongitude) > 0.4) continue;
    const sunAtOffset = (minutes: number) => {
      const longitude = computePlanets(jd + minutes / 1440, AYANAMSHA_MODE).find((planet) => planet.name === "Sun")?.longitude ?? sunLongitude;
      const expected = sunLongitude + (minutes / 60) * 0.0417;
      return longitude + 360 * Math.round((expected - longitude) / 360);
    };
    let low = direction < 0 ? -720 : 0;
    let high = direction < 0 ? 0 : 720;
    for (let iteration = 0; iteration < 32; iteration++) {
      const middle = (low + high) / 2;
      if (sunAtOffset(middle) < target) low = middle;
      else high = middle;
    }
    const ingress = selectedMs + ((low + high) / 2) * 60_000;
    const halfWindow = 16 * 24 * 60_000;
    return { ingress, start: ingress - halfWindow, end: ingress + halfWindow };
  }
  return null;
}

export function gandantaJunction(longitude: number) {
  const normalized = ((longitude % 360) + 360) % 360;
  const zone = 10 / 3;
  const junctions = [
    { longitude: 120, name: "Ashlesha–Magha" },
    { longitude: 240, name: "Jyeshtha–Mula" },
    { longitude: 0, name: "Revati–Ashwini" },
  ];
  return junctions.find(({ longitude: boundary }) => {
    const distance = ((normalized - boundary + 540) % 360) - 180;
    return Math.abs(distance) <= zone;
  })?.name;
}

export const LAGNA_TYAJYAM_RULES = [
  { name: "Bhujanga", signs: [0, 1, 5, 8], start: 0, end: 3 },
  { name: "Gridhra", signs: [2, 4, 6, 10], start: 13.5, end: 16.5 },
  { name: "Rahu", signs: [3, 7, 9, 11], start: 27, end: 30 },
] as const;

export function lagnaTyajyamDetail(ascendant: number) {
  const norm = ((ascendant % 360) + 360) % 360;
  const sign = Math.floor(norm / 30);
  const withinSign = norm % 30;
  const rule = LAGNA_TYAJYAM_RULES.find(({ signs }) => (signs as readonly number[]).includes(sign));
  if (rule && withinSign >= rule.start && withinSign < rule.end) {
    return { name: rule.name, sign, withinSign, start: rule.start, end: rule.end };
  }
  return null;
}

export function calculatePanchaka(planets: PlanetRow[], ascendant: number, vara: string) {
  const sun = planets.find((planet) => planet.name === "Sun");
  const moon = planets.find((planet) => planet.name === "Moon");
  const weekdayNumbers: Record<string, number> = {
    Ravivara: 1,
    Somavara: 2,
    Mangalavara: 3,
    Budhavara: 4,
    Guruvara: 5,
    Shukravara: 6,
    Shanivara: 7,
  };
  const weekday = weekdayNumbers[vara];
  if (!sun || !moon || !weekday) return null;

  const elongation = ((moon.longitude - sun.longitude) % 360 + 360) % 360;
  const tithi = Math.floor(elongation / 12) + 1;
  const nakshatra = Math.floor(moon.longitude / (360 / 27)) + 1;
  const lagna = rashiIndex(ascendant) + 1;
  const remainder = (tithi + weekday + nakshatra + lagna) % 9;
  const doshaNames: Record<number, string> = {
    1: "Mrityu Panchaka",
    2: "Agni Panchaka",
    4: "Raja Panchaka",
    6: "Chora Panchaka",
    8: "Roga Panchaka",
  };
  return {
    name: doshaNames[remainder] ?? "Panchaka Rahita",
    remainder,
    isRahita: !doshaNames[remainder],
    inputs: { tithi, weekday, nakshatra, lagna },
  };
}

export interface ActiveDosha {
  key: MuhurthaConditionKey;
  name: string;
  detail: string;
}

export function beneficCombustionDetail(planets: readonly Pick<PlanetRow, "name" | "isCombust">[]) {
  const combust = planets.filter(({ name, isCombust }) => isCombust && (name === "Jupiter" || name === "Venus"));
  return combust.length ? `${combust.map(({ name }) => name).join(", ")} combust` : "";
}

export function calculateMuhurthaDoshas(
  planets: PlanetRow[],
  ascendant: number,
  dateStr: string,
  selectedTimeMs: number,
  sunrise: number,
  sunset: number,
  rahuAndYama: { name: string; start: number; end: number }[],
  varjyamWindows: { start: number; end: number }[],
  sankrantiWindow: { ingress: number; start: number; end: number } | null,
  currentMuhurtha: { name: string; start: number; end: number } | null,
  timeZone: string,
  cityKey: string,
  eclipseEvents: EclipseEvent[],
): ActiveDosha[] {
  const doshas: ActiveDosha[] = [];
  const [year, month, day] = dateStr.split("-").map(Number);
  const weekday = new Date(year, month - 1, day).getDay();
  const weekdayNames = ["Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"];
  const lagnaSign = rashiIndex(ascendant);
  const signOf = (planet: PlanetRow) => rashiIndex(planet.longitude);
  const seventhSign = (lagnaSign + 6) % 12;
  const seventhPlanets = planets.filter((planet) => signOf(planet) === seventhSign);
  if (seventhPlanets.length) {
    doshas.push({
      key: "saptamasthaGraha",
      name: "Saptamastha Graha",
      detail: `${seventhPlanets.map((planet) => planet.name).join(", ")} in the 7th house from Lagna`,
    });
  }

  const moon = planets.find((planet) => planet.name === "Moon");
  if (moon) {
    const moonHouse = (signOf(moon) - lagnaSign + 12) % 12 + 1;
    if ([6, 8, 12].includes(moonHouse)) {
      doshas.push({
        key: "chandraIn6812",
        name: "Chandra in 6, 8, 12",
        detail: `Moon is in the ${ordinal(moonHouse)} house from Lagna`,
      });
    }
    const conjunctPlanets = planets.filter((planet) => planet.name !== "Moon" && signOf(planet) === signOf(moon));
    if (conjunctPlanets.length) {
      doshas.push({
        key: "sagrahaChandraDosha",
        name: "Sagraha Chandra Dosha",
        detail: `Moon shares a Rashi with ${conjunctPlanets.map((planet) => planet.name).join(", ")}`,
      });
    }
    const gandanta = gandantaJunction(moon.longitude);
    if (gandanta) {
      doshas.push({
        key: "gandantaMoon",
        name: "Gandanta (Moon)",
        detail: `Moon is within 3°20′ of the ${gandanta} junction`,
      });
    }
  }

  const lagnaGandanta = gandantaJunction(ascendant);
  if (lagnaGandanta) {
    doshas.push({
      key: "lagnaGandanta",
      name: "Lagna Gandanta",
      detail: `Lagna is within 3°20′ of the ${lagnaGandanta} junction`,
    });
  }
  const tyajyam = lagnaTyajyamDetail(ascendant);
  if (tyajyam) {
    doshas.push({
      key: "lagnaTyajyam",
      name: "Lagna Tyajyam",
      detail: `Lagna is in ${tyajyam.name} Tyajyam (${tyajyam.start}° to ${tyajyam.end}° of ${formatRashiName(tyajyam.sign, "sanskrit")})`,
    });
  }

  const lagnaDegInSign = ((ascendant % 30) + 30) % 30;
  if (lagnaDegInSign < 3 || lagnaDegInSign >= 27) {
    doshas.push({
      key: "lagnaSandhi",
      name: "Lagna Sandhi",
      detail: `Lagna is in Sandhi (${lagnaDegInSign < 3 ? `first ${lagnaDegInSign.toFixed(1)}°` : `last ${(30 - lagnaDegInSign).toFixed(1)}°`})`,
    });
  }

  // Lagna Papa Kartari
  const lagnaKartari = isPapaKartari(planets, lagnaSign);
  if (lagnaKartari.isKartari) {
    doshas.push({
      key: "lagnaPapaKartari",
      name: "Lagna Papa Kartari",
      detail: `Lagna is hemmed between malefics in 12th (${lagnaKartari.maleficsIn12.join(", ")}) and 2nd (${lagnaKartari.maleficsIn2.join(", ")})`,
    });
  }

  // Chandra Papa Kartari
  if (moon) {
    const moonKartari = isPapaKartari(planets, signOf(moon));
    if (moonKartari.isKartari) {
      doshas.push({
        key: "chandraPapaKartari",
        name: "Chandra Papa Kartari",
        detail: `Moon is hemmed between malefics in 12th (${moonKartari.maleficsIn12.join(", ")}) and 2nd (${moonKartari.maleficsIn2.join(", ")})`,
      });
    }
  }

  // Vargottama Lagna
  if (!isLagnaVargottama(ascendant)) {
    const navSign = Math.floor(calculateNavamshaLongitude(ascendant) / 30);
    doshas.push({
      key: "vargottamaLagna",
      name: "Vargottama Lagna Required",
      detail: `Lagna is in ${formatRashiName(lagnaSign, "sanskrit")} but Navamsha is in ${formatRashiName(navSign, "sanskrit")}`,
    });
  }

  const eventTime = (event: EclipseEvent) => Date.parse(event.dateTimeIst);
  const eventLocalDate = (event: EclipseEvent) =>
    new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
      new Date(eventTime(event)),
    );
  const enabledEclipses = eclipseEvents.filter((event) => event.enabled && event.visibleCityKeys.includes(cityKey));
  const dayEclipses = enabledEclipses.filter((event) => eventLocalDate(event) === dateStr);
  if (dayEclipses.length) {
    doshas.push({
      key: "grahanam",
      name: "Grahanam (Eclipse)",
      detail: `${dayEclipses.map((event) => `${event.type} eclipse at ${formatClock(eventTime(event), timeZone)}`).join("; ")} on this local date`,
    });
  }
  if (moon && enabledEclipses.length) {
    const currentNakshatraIndex = Math.floor(((((moon.longitude % 360) + 360) % 360)) / (360 / 27));
    const currentNakshatraName = PANCHANGA_OPTIONS.nakshatra[currentNakshatraIndex].label;
    const sixMonthTarget = new Date(Date.UTC(year, month - 7, 1));
    const finalDay = new Date(Date.UTC(sixMonthTarget.getUTCFullYear(), sixMonthTarget.getUTCMonth() + 1, 0)).getUTCDate();
    sixMonthTarget.setUTCDate(Math.min(day, finalDay));
    const lookbackStart = localToUtc(
      `${sixMonthTarget.getUTCFullYear()}-${String(sixMonthTarget.getUTCMonth() + 1).padStart(2, "0")}-${String(sixMonthTarget.getUTCDate()).padStart(2, "0")}`,
      "00:00",
      timeZone,
    ).epochMs;
    if (
      enabledEclipses.some(
        (event) =>
          event.nakshatra.trim().toLowerCase() === currentNakshatraName.toLowerCase() &&
          eventTime(event) >= lookbackStart &&
          eventTime(event) <= selectedTimeMs,
      )
    ) {
      doshas.push({
        key: "grahanaUtpataDosha",
        name: "Grahana Utpata Dosha",
        detail: `An eclipse occurred in ${currentNakshatraName} during the last 6 months`,
      });
    }
  }

  const venus = planets.find((planet) => planet.name === "Venus");
  if (venus && (signOf(venus) - lagnaSign + 12) % 12 + 1 === 6) {
    doshas.push({ key: "bhriguShatka", name: "Bhrigu Shatka", detail: "Venus is in the 6th house from Lagna" });
  }
  const mars = planets.find((planet) => planet.name === "Mars");
  if (mars && (signOf(mars) - lagnaSign + 12) % 12 + 1 === 8) {
    doshas.push({ key: "ashtamasthaKuja", name: "Ashtamastha Kuja", detail: "Mars is in the 8th house from Lagna" });
  }
  const combustion = beneficCombustionDetail(planets);
  if (combustion) doshas.push({ key: "asthangatha", name: "Asthangatha (Combustion)", detail: combustion });

  if (sankrantiWindow && selectedTimeMs >= sankrantiWindow.start && selectedTimeMs < sankrantiWindow.end) {
    doshas.push({
      key: "sankrantiDosha",
      name: "Sankranti Dosha",
      detail: `Sun changes Rashi at ${formatClock(sankrantiWindow.ingress, timeZone)}; this is within 16 ghatis of the transition`,
    });
  }

  if (currentMuhurtha && MUHURTHA_NAMES.find((muhurtha) => muhurtha.name === currentMuhurtha.name)?.quality === "Bad") {
    doshas.push({
      key: "kruraMuhurtha",
      name: "Krura Muhurtha",
      detail: `${currentMuhurtha.name}: ${formatClock(currentMuhurtha.start, timeZone)} to ${formatClock(currentMuhurtha.end, timeZone)}`,
    });
  }

  const panchaka = calculatePanchaka(planets, ascendant, weekdayNames[weekday]);
  if (panchaka && !panchaka.isRahita) {
    doshas.push({ key: "badPanchakam", name: "Bad Panchakam", detail: panchaka.name });
  }

  for (const intervalName of ["Rahu Kalam", "Yamaganda"]) {
    const interval = rahuAndYama.find((item) => item.name === intervalName);
    if (interval && selectedTimeMs >= interval.start && selectedTimeMs < interval.end) {
      doshas.push({
        key: intervalName === "Rahu Kalam" ? "rahuKalam" : "yamagandam",
        name: intervalName === "Rahu Kalam" ? "Rahu Kalam" : "Yamagandam",
        detail: `${formatClock(interval.start, timeZone)} to ${formatClock(interval.end, timeZone)}`,
      });
    }
  }
  const activeVarjyam = varjyamWindows.find((interval) => selectedTimeMs >= interval.start && selectedTimeMs < interval.end);
  if (activeVarjyam) {
    doshas.push({
      key: "varjyam",
      name: "Varjyam",
      detail: `${formatClock(activeVarjyam.start, timeZone)} to ${formatClock(activeVarjyam.end, timeZone)}`,
    });
  }

  const activeDurmuhurtha = calculateDurmuhurthaWindows(sunrise, sunset, weekday).find(
    (interval) => selectedTimeMs >= interval.start && selectedTimeMs < interval.end,
  );
  if (activeDurmuhurtha) {
    doshas.push({
      key: "durmuhurtham",
      name: "Durmuhurtham",
      detail: `${formatClock(activeDurmuhurtha.start, timeZone)} to ${formatClock(activeDurmuhurtha.end, timeZone)}`,
    });
  }

  const sun = planets.find((planet) => planet.name === "Sun");
  if (sun && moon) {
    const tithi = Math.floor((((moon.longitude - sun.longitude) % 360 + 360) % 360) / 12) + 1;
    const pakshaTithi = ((tithi - 1) % 15) + 1;
    const dagdhaTithis: Record<number, number[]> = { 0: [12], 1: [11], 2: [5], 3: [2, 3], 4: [6], 5: [8], 6: [9] };
    if (dagdhaTithis[weekday]?.includes(pakshaTithi)) {
      const paksha = tithi <= 15 ? "Shukla" : "Krishna";
      doshas.push({
        key: "dagdhaTithi",
        name: "Dagdha Tithi Dosha",
        detail: `${paksha} Paksha Tithi ${pakshaTithi} on ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][weekday]}`,
      });
    }
  }
  return doshas;
}

/**
 * Evaluates Panchanga Shuddhi strictly based on the user's checked options in Settings > Panchanga tab.
 */
export function evaluatePanchangaShuddhi(
  panchang: PanchangSnapshot,
  masaName: string,
  weekdayIndex: number,
  settings: AppSettings,
) {
  const weekdayNames = ["Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"];
  const currentVaraName = weekdayNames[weekdayIndex];

  const masaCategory = masaName.startsWith("Adhika ") ? "Adhika" : masaName.replace(/^Nija\s+/, "");
  const isMasaGood = settings.panchanga.masa.includes(masaCategory);

  const tithiIndex = panchang.tithi.index;
  const isTithiGood = settings.panchanga.tithi.includes(tithiIndex);

  const isVaraGood = settings.panchanga.vara.includes(currentVaraName);

  const nakshatraIndex = panchang.nakshatra.index;
  const isNakshatraGood = settings.panchanga.nakshatra.includes(nakshatraIndex);

  const yogaIndex = panchang.yoga.index;
  const isYogaGood = settings.panchanga.yoga.includes(yogaIndex);

  const karanaName = panchang.karana.name;
  const isKaranaGood = settings.panchanga.karana.includes(karanaName);

  const disallowedList: string[] = [];
  if (!isTithiGood) disallowedList.push(`Prohibited Tithi: ${panchang.tithi.index <= 15 ? "Shukla" : "Krishna"} ${panchang.tithi.name}`);
  if (!isNakshatraGood) disallowedList.push(`Prohibited Nakshatra: ${panchang.nakshatra.name}`);
  if (!isVaraGood) disallowedList.push(`Prohibited Weekday: ${currentVaraName}`);
  if (!isMasaGood) disallowedList.push(`Prohibited Maasa: ${masaName}`);
  if (!isYogaGood) disallowedList.push(`Prohibited Yoga: ${panchang.yoga.name}`);
  if (!isKaranaGood) disallowedList.push(`Prohibited Karana: ${karanaName}`);

  const isAllGood = isMasaGood && isTithiGood && isVaraGood && isNakshatraGood && isYogaGood && isKaranaGood;

  return {
    isAllGood,
    isMasaGood,
    isTithiGood,
    isVaraGood,
    isNakshatraGood,
    isYogaGood,
    isKaranaGood,
    disallowedList,
  };
}
