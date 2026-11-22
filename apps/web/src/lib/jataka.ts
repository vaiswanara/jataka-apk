// ---------------------------------------------------------------------------
// e-Jataka 1.0 - Core Calculations for Vedic Horoscope (Jataka)
// Precision computations built on the Swiss Ephemeris / Panchangam WASM engine
// ---------------------------------------------------------------------------

import {
  computeHouses,
  computePlanets,
  computeBirthPanchanga,
  computeShadbala,
  computeAshtakavarga,
  computeVargaPosition,
  julianDay,
  type AyanamshaMode,
  type PlanetRow,
  type BirthPanchanga,
  type ShadbalaPlanetRow,
  type AshtakavargaData,
} from "../engine/panchangam";
import { NAKSHATRAS } from "./bala";

export const RASHI_NAMES: ReadonlyArray<{ english: string; telugu: string; lord: string }> = [
  { english: "Aries (Mesha)", telugu: "మేషం", lord: "Mars" },
  { english: "Taurus (Vrishabha)", telugu: "వృషభం", lord: "Venus" },
  { english: "Gemini (Mithuna)", telugu: "మిథునం", lord: "Mercury" },
  { english: "Cancer (Karka)", telugu: "కర్కాటకం", lord: "Moon" },
  { english: "Leo (Simha)", telugu: "సింహం", lord: "Sun" },
  { english: "Virgo (Kanya)", telugu: "కన్య", lord: "Mercury" },
  { english: "Libra (Tula)", telugu: "తుల", lord: "Venus" },
  { english: "Scorpio (Vrischika)", telugu: "వృశ్చికం", lord: "Mars" },
  { english: "Sagittarius (Dhanus)", telugu: "ధనుస్సు", lord: "Jupiter" },
  { english: "Capricorn (Makara)", telugu: "మకరం", lord: "Saturn" },
  { english: "Aquarius (Kumbha)", telugu: "కుంభం", lord: "Saturn" },
  { english: "Pisces (Meena)", telugu: "మీనం", lord: "Jupiter" },
];

export const SHORT_RASHI_NAMES = [
  "Mesha",
  "Vrishabha",
  "Mithuna",
  "Karka",
  "Simha",
  "Kanya",
  "Tula",
  "Vrischika",
  "Dhanus",
  "Makara",
  "Kumbha",
  "Meena",
];

// Vimshottari Dasha Lords and their respective durations in years
export interface DashaLordInfo {
  name: string;
  years: number;
}

export const VIMSHOTTARI_LORDS: DashaLordInfo[] = [
  { name: "Ketu", years: 7 },
  { name: "Venus", years: 20 },
  { name: "Sun", years: 6 },
  { name: "Moon", years: 10 },
  { name: "Mars", years: 7 },
  { name: "Rahu", years: 18 },
  { name: "Jupiter", years: 16 },
  { name: "Saturn", years: 19 },
  { name: "Mercury", years: 17 },
];

export interface DetailedPlanetPosition {
  name: string;
  fullLongitude: number;
  rasiIndex: number;
  rasiName: string;
  degInRasi: number;
  degMin: string; // e.g. "1° 15'" (no seconds)
  nakshatraIndex: number;
  nakshatraName: string;
  pada: number;
  nakshatraPada: string; // e.g. "Chitra-3"
  navamshaRasiIndex: number;
  navamshaRasiName: string;
  isRetrograde: boolean;
  isCombust: boolean;
  dignity?: string;
  speed?: number;
}

export interface PratyantardashaPeriod {
  lord: string;
  fullName: string; // e.g. "Venus - Mercury - Rahu"
  startDate: Date;
  endDate: Date;
  isCurrent: boolean;
}

export interface AntardashaPeriod {
  lord: string;
  fullName: string; // e.g. "Venus - Mercury"
  startDate: Date;
  endDate: Date;
  isCurrent: boolean;
  pratyantardashas: PratyantardashaPeriod[];
}

export interface MahadashaPeriod {
  lord: string;
  years: number;
  startDate: Date;
  endDate: Date;
  isCurrent: boolean;
  antardashas: AntardashaPeriod[];
}

export interface DashaBalance {
  lord: string;
  totalYears: number;
  remainingYears: number;
  years: number;
  months: number;
  days: number;
  text: string;
}

export type RashiChartPosition = Pick<DetailedPlanetPosition, "name" | "rasiIndex"> &
  Partial<Pick<DetailedPlanetPosition, "degInRasi" | "isRetrograde" | "isCombust">>;

export interface JatakaCalculationResult {
  birthTimeUtc: Date;
  birthTimeLocalString: string;
  julianDay: number;
  ayanamshaMode: AyanamshaMode;
  birthPanchanga: BirthPanchanga;
  ascendant: DetailedPlanetPosition;
  planets: DetailedPlanetPosition[];
  d1RasiMap: Record<number, DetailedPlanetPosition[]>;
  d9NavamshaMap: Record<number, DetailedPlanetPosition[]>;
  moonPosition: DetailedPlanetPosition;
  dashaBalance: DashaBalance;
  mahadashas: MahadashaPeriod[];
  currentDasha: {
    mahadasha: string;
    antardasha: string;
    pratyantardasha: string;
  };
  shadbala: ShadbalaPlanetRow[];
  ashtakavarga: AshtakavargaData;
}

/** Format angle to degree and minutes (no seconds) e.g. "1° 15'" */
export function formatDegreeMinutes(deg: number): string {
  const norm = ((deg % 360) + 360) % 360;
  const d = Math.floor(norm);
  const mFloat = (norm - d) * 60;
  const m = Math.floor(mFloat);
  return `${d}° ${String(m).padStart(2, "0")}'`;
}

/** Standard Parashari Navamsha (D9) longitude */
export function calculateNavamshaLongitude(longitude: number): number {
  const norm = ((longitude % 360) + 360) % 360;
  const sign = Math.floor(norm / 30);
  const withinSign = norm % 30;
  const partSize = 30 / 9; // 3° 20' = 3.3333333333°
  const part = Math.floor(withinSign / partSize);
  const navamshaSign = (sign * 9 + part) % 12;
  const withinNavamsha = (withinSign - part * partSize) * 9;
  return navamshaSign * 30 + withinNavamsha;
}

/** Nakshatra (0-26) and Pada (1-4) from sidereal longitude */
export function getNakshatraAndPada(longitude: number): {
  index: number;
  name: string;
  pada: number;
  combined: string;
} {
  const norm = ((longitude % 360) + 360) % 360;
  const nakshatraSize = 360 / 27; // 13.3333333333°
  const padaSize = nakshatraSize / 4; // 3.3333333333°

  const index = Math.floor(norm / nakshatraSize);
  const degInNakshatra = norm % nakshatraSize;
  const pada = Math.floor(degInNakshatra / padaSize) + 1;
  const name = NAKSHATRAS[index] ?? `Nakshatra ${index + 1}`;

  return { index, name, pada, combined: `${name}-${pada}` };
}

/** Map a longitude into full detailed position */
export function buildPlanetPosition(
  name: string,
  longitude: number,
  isRetrograde: boolean = false,
  isCombust: boolean = false,
  dignity?: string,
  speed?: number,
): DetailedPlanetPosition {
  const norm = ((longitude % 360) + 360) % 360;
  const rasiIndex = Math.floor(norm / 30);
  const degInRasi = norm % 30;
  const nakshatraInfo = getNakshatraAndPada(norm);

  const navamshaLong = calculateNavamshaLongitude(norm);
  const navamshaRasiIndex = Math.floor(navamshaLong / 30);

  return {
    name,
    fullLongitude: norm,
    rasiIndex,
    rasiName: SHORT_RASHI_NAMES[rasiIndex],
    degInRasi,
    degMin: formatDegreeMinutes(degInRasi),
    nakshatraIndex: nakshatraInfo.index,
    nakshatraName: nakshatraInfo.name,
    pada: nakshatraInfo.pada,
    nakshatraPada: nakshatraInfo.combined,
    navamshaRasiIndex,
    navamshaRasiName: SHORT_RASHI_NAMES[navamshaRasiIndex],
    isRetrograde,
    isCombust,
    dignity,
    speed,
  };
}

export function splitVimshottariYears(remainingYears: number) {
  const years = Math.floor(remainingYears);
  const remainingMonths = (remainingYears - years) * 12;
  const months = Math.floor(remainingMonths);
  const days = Math.round((remainingMonths - months) * 30.4375);
  return { years, months, days };
}

/**
 * Compute the complete 3-level Vimshottari Dasha Tree:
 * Level 1: Mahadasha (9)
 * Level 2: Antardasha (9 each)
 * Level 3: Pratyantardasha (9 each)
 */
export function computeVimshottariDashaTree(
  moonLongitude: number,
  birthTimeUtc: Date,
  targetDate: Date = new Date(),
): {
  balance: DashaBalance;
  mahadashas: MahadashaPeriod[];
  currentDasha: { mahadasha: string; antardasha: string; pratyantardasha: string };
} {
  const normMoon = ((moonLongitude % 360) + 360) % 360;
  const nakshatraSize = 360 / 27; // 13.333333333333334
  const nakshatraIndex = Math.floor(normMoon / nakshatraSize);
  const traversedInNakshatra = normMoon % nakshatraSize;

  const traversedFraction = traversedInNakshatra / nakshatraSize;
  const remainingFraction = 1 - traversedFraction;

  // The 9-lord cycle repeats every 9 nakshatras
  const firstLordIndex = nakshatraIndex % 9;
  const firstLord = VIMSHOTTARI_LORDS[firstLordIndex];

  // Balance at birth
  const totalLordYears = firstLord.years;
  const remainingYears = totalLordYears * remainingFraction;

  const { years: balYears, months: balMonths, days: balDays } = splitVimshottariYears(remainingYears);

  const balanceText = `${firstLord.name} Mahadasha: ${balYears}y ${balMonths}m ${balDays}d remaining at birth`;

  const balance: DashaBalance = {
    lord: firstLord.name,
    totalYears: totalLordYears,
    remainingYears,
    years: balYears,
    months: balMonths,
    days: balDays,
    text: balanceText,
  };

  const birthMs = birthTimeUtc.getTime();
  const targetMs = targetDate.getTime();
  const MS_PER_YEAR = 365.2425 * 86400000;

  let currentPointerMs = birthMs;

  const mahadashas: MahadashaPeriod[] = [];
  let currentMahadashaName = firstLord.name;
  let currentAntardashaName = firstLord.name;
  let currentPratyantarName = firstLord.name;

  for (let m = 0; m < 9; m++) {
    const mahaLordIdx = (firstLordIndex + m) % 9;
    const mahaLord = VIMSHOTTARI_LORDS[mahaLordIdx];

    // For the birth Mahadasha, only remaining balance runs after birth
    const durationYears = m === 0 ? remainingYears : mahaLord.years;
    const periodDurationMs = durationYears * MS_PER_YEAR;

    const mahaStartMs = currentPointerMs;
    const mahaEndMs = mahaStartMs + periodDurationMs;

    const isCurrentMaha = targetMs >= mahaStartMs && targetMs < mahaEndMs;
    if (isCurrentMaha) {
      currentMahadashaName = mahaLord.name;
    }

    // Compute Antardashas
    const antardashas: AntardashaPeriod[] = [];

    if (m === 0) {
      // First Mahadasha at birth: calculate nominal Antardashas and clip to birth
      const nominalMahaStartMs = birthMs - (totalLordYears * traversedFraction) * MS_PER_YEAR;
      let nominalAdPointerMs = nominalMahaStartMs;

      for (let a = 0; a < 9; a++) {
        const adLordIdx = (mahaLordIdx + a) % 9;
        const adLord = VIMSHOTTARI_LORDS[adLordIdx];
        const adYears = (totalLordYears * adLord.years) / 120;
        const adMs = adYears * MS_PER_YEAR;

        const adNominalStart = nominalAdPointerMs;
        const adNominalEnd = adNominalStart + adMs;
        nominalAdPointerMs = adNominalEnd;

        // Skip antardashas that finished completely before birth
        if (adNominalEnd <= birthMs) continue;

        const actualAdStart = Math.max(adNominalStart, birthMs);
        const actualAdEnd = adNominalEnd;
        const isCurrentAd = targetMs >= actualAdStart && targetMs < actualAdEnd;
        if (isCurrentAd) {
          currentAntardashaName = adLord.name;
        }

        // Compute Pratyantardashas for this Antardasha
        const pratyantardashas: PratyantardashaPeriod[] = [];
        let nominalPdPointerMs = adNominalStart;

        for (let p = 0; p < 9; p++) {
          const pdLordIdx = (adLordIdx + p) % 9;
          const pdLord = VIMSHOTTARI_LORDS[pdLordIdx];
          const pdYears = (adYears * pdLord.years) / 120;
          const pdMs = pdYears * MS_PER_YEAR;

          const pdNominalStart = nominalPdPointerMs;
          const pdNominalEnd = pdNominalStart + pdMs;
          nominalPdPointerMs = pdNominalEnd;

          if (pdNominalEnd <= birthMs) continue;

          const actualPdStart = Math.max(pdNominalStart, birthMs);
          const actualPdEnd = pdNominalEnd;
          const isCurrentPd = targetMs >= actualPdStart && targetMs < actualPdEnd;
          if (isCurrentPd) {
            currentPratyantarName = pdLord.name;
          }

          pratyantardashas.push({
            lord: pdLord.name,
            fullName: `${mahaLord.name} - ${adLord.name} - ${pdLord.name}`,
            startDate: new Date(actualPdStart),
            endDate: new Date(actualPdEnd),
            isCurrent: isCurrentPd,
          });
        }

        antardashas.push({
          lord: adLord.name,
          fullName: `${mahaLord.name} - ${adLord.name}`,
          startDate: new Date(actualAdStart),
          endDate: new Date(actualAdEnd),
          isCurrent: isCurrentAd,
          pratyantardashas,
        });
      }
    } else {
      // Subsequent normal Mahadashas
      let adPointerMs = mahaStartMs;

      for (let a = 0; a < 9; a++) {
        const adLordIdx = (mahaLordIdx + a) % 9;
        const adLord = VIMSHOTTARI_LORDS[adLordIdx];
        const adYears = (mahaLord.years * adLord.years) / 120;
        const adMs = adYears * MS_PER_YEAR;

        const adStart = adPointerMs;
        const adEnd = adStart + adMs;
        adPointerMs = adEnd;

        const isCurrentAd = targetMs >= adStart && targetMs < adEnd;
        if (isCurrentAd) {
          currentAntardashaName = adLord.name;
        }

        // Compute Pratyantardashas
        const pratyantardashas: PratyantardashaPeriod[] = [];
        let pdPointerMs = adStart;

        for (let p = 0; p < 9; p++) {
          const pdLordIdx = (adLordIdx + p) % 9;
          const pdLord = VIMSHOTTARI_LORDS[pdLordIdx];
          const pdYears = (adYears * pdLord.years) / 120;
          const pdMs = pdYears * MS_PER_YEAR;

          const pdStart = pdPointerMs;
          const pdEnd = pdStart + pdMs;
          pdPointerMs = pdEnd;

          const isCurrentPd = targetMs >= pdStart && targetMs < pdEnd;
          if (isCurrentPd) {
            currentPratyantarName = pdLord.name;
          }

          pratyantardashas.push({
            lord: pdLord.name,
            fullName: `${mahaLord.name} - ${adLord.name} - ${pdLord.name}`,
            startDate: new Date(pdStart),
            endDate: new Date(pdEnd),
            isCurrent: isCurrentPd,
          });
        }

        antardashas.push({
          lord: adLord.name,
          fullName: `${mahaLord.name} - ${adLord.name}`,
          startDate: new Date(adStart),
          endDate: new Date(adEnd),
          isCurrent: isCurrentAd,
          pratyantardashas,
        });
      }
    }

    mahadashas.push({
      lord: mahaLord.name,
      years: Number(durationYears.toFixed(2)),
      startDate: new Date(mahaStartMs),
      endDate: new Date(mahaEndMs),
      isCurrent: isCurrentMaha,
      antardashas,
    });

    currentPointerMs = mahaEndMs;
  }

  return {
    balance,
    mahadashas,
    currentDasha: {
      mahadasha: currentMahadashaName,
      antardasha: currentAntardashaName,
      pratyantardasha: currentPratyantarName,
    },
  };
}

/**
 * Main Jataka calculation engine call
 */
export function calculateJataka(params: {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  tzOffsetHours: number;
  latitude: number;
  longitude: number;
  ayanamsha?: AyanamshaMode;
  targetDate?: Date;
}): JatakaCalculationResult {
  const {
    year,
    month,
    day,
    hour,
    minute,
    second,
    tzOffsetHours,
    latitude,
    longitude,
    ayanamsha = 1, // Lahiri (Chitrapaksha)
    targetDate = new Date(),
  } = params;

  // Local time to UTC hour
  const localTotalHours = hour + minute / 60 + second / 3600;
  const utcTotalHours = localTotalHours - tzOffsetHours;

  // Gregorian UTC Date
  const birthTimeUtc = new Date(0);
  birthTimeUtc.setUTCFullYear(year, month - 1, day);
  birthTimeUtc.setTime(birthTimeUtc.getTime() + Math.round(utcTotalHours * 3600 * 1000));

  // Compute Julian Day
  const jd = julianDay(year, month, day, utcTotalHours);

  const rawPlanets: PlanetRow[] = computePlanets(jd, ayanamsha);

  // Compute Birth Panchanga (Tithi, Vara, Nakshatra, Yoga, Karana)
  const birthPanchanga = computeBirthPanchanga(jd, ayanamsha);

  // Compute Lagna using Whole Sign "W"
  const houseData = computeHouses(jd, latitude, longitude, "W", ayanamsha);
  const ascendantPos = buildPlanetPosition("Lagna", houseData.ascendant);

  // Order of Vedic planets
  const GRAHA_ORDER = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];

  const planets: DetailedPlanetPosition[] = [];
  for (const grahaName of GRAHA_ORDER) {
    const raw = rawPlanets.find((p) => p.name.toLowerCase() === grahaName.toLowerCase());
    if (raw) {
      planets.push(
        buildPlanetPosition(
          raw.name,
          raw.longitude,
          raw.isRetrograde,
          raw.isCombust,
          raw.dignity,
          raw.speed,
        ),
      );
    }
  }

  // Find Moon for Dasha calculations
  const moon = planets.find((p) => p.name.toLowerCase() === "moon") ?? planets[1] ?? ascendantPos;

  // Vimshottari 3-level Dasha Tree
  const dashaSystem = computeVimshottariDashaTree(moon.fullLongitude, birthTimeUtc, targetDate);

  // Map to D1 Rasi Houses (0 to 11)
  const d1RasiMap: Record<number, DetailedPlanetPosition[]> = {};
  const d9NavamshaMap: Record<number, DetailedPlanetPosition[]> = {};

  for (let i = 0; i < 12; i++) {
    d1RasiMap[i] = [];
    d9NavamshaMap[i] = [];
  }

  // Add Lagna
  d1RasiMap[ascendantPos.rasiIndex].push(ascendantPos);
  d9NavamshaMap[ascendantPos.navamshaRasiIndex].push({
    ...ascendantPos,
    name: "Lagna",
  });

  // Add Planets
  for (const p of planets) {
    d1RasiMap[p.rasiIndex].push(p);
    d9NavamshaMap[p.navamshaRasiIndex].push(p);
  }

  // Format local display string
  const pad = (n: number) => String(n).padStart(2, "0");
  const birthTimeLocalString = `${year}-${pad(month)}-${pad(day)} ${pad(hour)}:${pad(minute)}:${pad(second)}`;

  // Compute Shadbala & Ashtakavarga
  const shadbala = computeShadbala(jd, houseData.ascendant, rawPlanets);
  const ashtakavarga = computeAshtakavarga(houseData.ascendant, rawPlanets);

  return {
    birthTimeUtc,
    birthTimeLocalString,
    julianDay: jd,
    ayanamshaMode: ayanamsha,
    birthPanchanga,
    ascendant: ascendantPos,
    planets,
    d1RasiMap,
    d9NavamshaMap,
    moonPosition: moon,
    dashaBalance: dashaSystem.balance,
    mahadashas: dashaSystem.mahadashas,
    currentDasha: dashaSystem.currentDasha,
    shadbala,
    ashtakavarga,
  };
}

export interface DivisionalChartInfo {
  varga: number;
  label: string;
  name: string;
  teluguName: string;
  significance: string;
  teluguSignificance: string;
}

export const DIVISIONAL_CHARTS: DivisionalChartInfo[] = [
  { varga: 1, label: "D1", name: "Rashi", teluguName: "రాశి", significance: "Physical body & overall life", teluguSignificance: "శరీర తత్త్వం, ఆయుష్షు, సమగ్ర జీవితం" },
  { varga: 2, label: "D2", name: "Hora", teluguName: "హోర", significance: "Wealth & prosperity", teluguSignificance: "సంపద, ఆర్థిక స్థితి, కుటుంబ సమృద్ధి" },
  { varga: 3, label: "D3", name: "Drekkana", teluguName: "ద్రేక్కాణ", significance: "Siblings & courage", teluguSignificance: "తోబుట్టువులు, ధైర్యం, పరాక్రమం" },
  { varga: 4, label: "D4", name: "Chaturthamsha", teluguName: "చతుర్థాంశ", significance: "Fixed assets & fortune", teluguSignificance: "గృహము, స్థిరాస్తులు, వాహన యోగం" },
  { varga: 7, label: "D7", name: "Saptamsha", teluguName: "సప్తాంశ", significance: "Children & lineage", teluguSignificance: "సంతానం, వంశవృద్ధి, మనవళ్ళు" },
  { varga: 9, label: "D9", name: "Navamsha", teluguName: "నవాంశ", significance: "Spouse, marriage & dharma", teluguSignificance: "వివాహం, జీవిత భాగస్వామి, ధర్మం" },
  { varga: 10, label: "D10", name: "Dashamsha", teluguName: "దశాంశ", significance: "Career, profession & status", teluguSignificance: "ఉద్యోగం, వృత్తి, పదవి, అధికారం" },
  { varga: 12, label: "D12", name: "Dwadashamsha", teluguName: "ద్వాదశాంశ", significance: "Parents & ancestral karma", teluguSignificance: "తల్లిదండ్రులు, పూర్వీకుల ప్రభావం" },
  { varga: 16, label: "D16", name: "Shodashamsha", teluguName: "షోడశాంశ", significance: "Vehicles & luxuries", teluguSignificance: "వాహన సుఖం, విలాసాలు, సుఖశాంతులు" },
  { varga: 20, label: "D20", name: "Vimshamsha", teluguName: "వింశాంశ", significance: "Spiritual progress & upasana", teluguSignificance: "ఆధ్యాత్మిక పురోగతి, ఉపాసన, భక్తి" },
  { varga: 24, label: "D24", name: "Chaturvimshamsha", teluguName: "చతుర్వింశాంశ", significance: "Higher learning & knowledge", teluguSignificance: "ఉన్నత విద్య, పాండిత్యం, జ్ఞానం" },
  { varga: 27, label: "D27", name: "Saptavimshamsha", teluguName: "సప్తవింశాంశ", significance: "Strengths & vitality", teluguSignificance: "శారీరక/మానసిక శక్తి, సహనశక్తి" },
  { varga: 30, label: "D30", name: "Trimshamsha", teluguName: "త్రింశాంశ", significance: "Misfortunes, arishta & health", teluguSignificance: "అరిష్టాలు, రోగాలు, కష్టనష్టాలు" },
  { varga: 40, label: "D40", name: "Khavedamsha", teluguName: "ఖవేదాంశ", significance: "Auspicious & inauspicious fruits", teluguSignificance: "శుభాశుభ ఫలాలు, మాతృవంశ ప్రభావం" },
  { varga: 45, label: "D45", name: "Akshavedamsha", teluguName: "అక్షవేదాంశ", significance: "General character & integrity", teluguSignificance: "శీలము, సదాచారము, సమగ్రత" },
  { varga: 60, label: "D60", name: "Shashtiamsha", teluguName: "షష్ట్యంశ", significance: "Root past life karma & subtle destiny", teluguSignificance: "పూర్వజన్మ కర్మ, సూక్ష్మ విధి, సమస్త ఫలాలు" },
];

/**
 * Compute planet and ascendant placements for any Divisional Chart (Varga)
 */
export function computeDivisionalChart(
  varga: number,
  ascendant: DetailedPlanetPosition,
  planets: DetailedPlanetPosition[],
): {
  rasiMap: Record<number, DetailedPlanetPosition[]>;
  ascendantRasiIndex: number;
} {
  const rasiMap: Record<number, DetailedPlanetPosition[]> = {};
  for (let i = 0; i < 12; i++) {
    rasiMap[i] = [];
  }

  // Ascendant in this divisional chart
  const ascVarga = computeVargaPosition(ascendant.fullLongitude, varga);
  const ascRasiIndex = ascVarga.rasiIndex;

  const ascItem: DetailedPlanetPosition = {
    ...ascendant,
    name: "Lagna",
    rasiIndex: ascRasiIndex,
    rasiName: SHORT_RASHI_NAMES[ascRasiIndex],
    degInRasi: ascVarga.longitude,
    degMin: formatDegreeMinutes(ascVarga.longitude),
  };
  rasiMap[ascRasiIndex].push(ascItem);

  // Planets in this divisional chart
  for (const p of planets) {
    const pVarga = computeVargaPosition(p.fullLongitude, varga);
    const pRasiIndex = pVarga.rasiIndex;
    const pItem: DetailedPlanetPosition = {
      ...p,
      rasiIndex: pRasiIndex,
      rasiName: SHORT_RASHI_NAMES[pRasiIndex],
      degInRasi: pVarga.longitude,
      degMin: formatDegreeMinutes(pVarga.longitude),
    };
    rasiMap[pRasiIndex].push(pItem);
  }

  return { rasiMap, ascendantRasiIndex: ascRasiIndex };
}

export interface TransitCalculationResult {
  transitDate: Date;
  julianDay: number;
  ascendant: DetailedPlanetPosition;
  planets: DetailedPlanetPosition[];
  t1RasiMap: Record<number, DetailedPlanetPosition[]>;
}

/**
 * Compute Transit Chart (Gocharam / T1) for a given date/time and geographical location
 */
export function computeTransitChart(params: {
  date: Date;
  latitude: number;
  longitude: number;
  ayanamsha?: AyanamshaMode;
}): TransitCalculationResult {
  const { date, latitude, longitude, ayanamsha = 1 } = params;

  // Convert Date to UTC Julian Day
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const utcHours =
    date.getUTCHours() +
    date.getUTCMinutes() / 60 +
    date.getUTCSeconds() / 3600 +
    date.getUTCMilliseconds() / 3600000;

  const jd = julianDay(year, month, day, utcHours);

  // Transit Ascendant using Whole Sign "W"
  const houseData = computeHouses(jd, latitude, longitude, "W", ayanamsha);
  const ascendantPos = buildPlanetPosition("Lagna", houseData.ascendant);

  // Transit Planets
  const rawPlanets: PlanetRow[] = computePlanets(jd, ayanamsha);
  const GRAHA_ORDER = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];

  const planets: DetailedPlanetPosition[] = [];
  for (const grahaName of GRAHA_ORDER) {
    const raw = rawPlanets.find((p) => p.name.toLowerCase() === grahaName.toLowerCase());
    if (raw) {
      planets.push(
        buildPlanetPosition(
          raw.name,
          raw.longitude,
          raw.isRetrograde,
          raw.isCombust,
          raw.dignity,
          raw.speed,
        ),
      );
    }
  }

  const t1RasiMap: Record<number, DetailedPlanetPosition[]> = {};
  for (let i = 0; i < 12; i++) {
    t1RasiMap[i] = [];
  }

  // Add Lagna
  t1RasiMap[ascendantPos.rasiIndex].push(ascendantPos);

  // Add Planets
  for (const p of planets) {
    t1RasiMap[p.rasiIndex].push(p);
  }

  return {
    transitDate: date,
    julianDay: jd,
    ascendant: ascendantPos,
    planets,
    t1RasiMap,
  };
}

