import { computePanchang, computePlanets, julianDay, type AyanamshaMode, type PanchangSnapshot } from "../engine/panchangam";
import type { City } from "../engine/cities";
import { localToUtc } from "./format";

export const TITHI_NAMES = [
  "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami",
  "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
  "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Purnima",
  "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami",
  "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
  "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Amavasya",
];

export const NAKSHATRA_NAMES = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
  "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
  "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
  "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
];

export const YOGA_NAMES = [
  "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana",
  "Atiganda", "Sukarman", "Dhriti", "Shula", "Ganda",
  "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra",
  "Siddhi", "Vyatipata", "Variyana", "Parigha", "Shiva",
  "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma",
  "Indra", "Vaidhriti",
];

export const VARA_NAMES_SHORT = [
  "Bhanu", "Soma", "Mangala", "Budha", "Guru", "Shukra", "Shani"
];

export const VARA_NAMES_FULL = [
  "Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"
];

export const VARJYAM_GHATIS = [
  50, 24, 30, 40, 14, 21, 30, 20, 32, 30, 20, 18, 21, 20, 14, 14, 10, 14, 56, 24, 20, 10, 10, 18, 16, 24, 30
];

export const DURMUHURTHA_SEGMENTS: Record<number, number[]> = {
  0: [14],
  1: [9, 12],
  2: [4],
  3: [8],
  4: [6, 12],
  5: [4, 9],
  6: [1, 2],
};

export const LUNAR_MONTHS_BY_INGRESS = [
  "Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada",
  "Ashwayuja", "Kartika", "Margashira", "Pausha", "Magha", "Phalguna",
];

export const LUNAR_MONTHS_TELUGU = [
  "చైత్రం", "వైశాఖం", "జ్యేష్ఠం", "ఆషాఢం", "శ్రావణం", "భాద్రపదం",
  "ఆశ్వయుజం", "కార్తీకం", "మార్గశిరం", "పుష్యం", "మాఘం", "ఫాల్గుణం",
];

export const LUNAR_MONTHS_KANNADA = [
  "ಚೈತ್ರ", "ವೈಶಾಖ", "ಜ್ಯೇಷ್ಠ", "ಆಷಾಢ", "ಶ್ರಾವಣ", "ಭಾದ್ರಪದ",
  "ಆಶ್ವಯುಜ", "ಕಾರ್ತಿಕ", "ಮಾರ್ಗಶಿರ", "ಪುಷ್ಯ", "ಮಾಘ", "ಫಾಲ್ಗುಣ",
];

export const SAMVATSARA_NAMES = [
  "Prabhava", "Vibhava", "Shukla", "Pramodoota", "Prajotpatti",
  "Angirasa", "Shrimukha", "Bhava", "Yuva", "Dhatri",
  "Ishvara", "Bahudhanya", "Pramathi", "Vikrama", "Vrushapraja",
  "Chitrabhanu", "Swabhanu", "Tarana", "Parthiva", "Vyaya",
  "Sarvajit", "Sarvadhari", "Virodhi", "Vikrita", "Khara",
  "Nandana", "Vijaya", "Jaya", "Manmatha", "Durmukha",
  "Hevilambi", "Vilambi", "Vikari", "Sharvari", "Plava",
  "Shubhakrit", "Shobhakrit", "Krodhi", "Vishwavasu", "Parabhava",
  "Plavanga", "Kilaka", "Saumya", "Sadharana", "Virodhikrit",
  "Paridhavi", "Pramadicha", "Ananda", "Rakshasa", "Nala",
  "Pingala", "Kalayukti", "Siddharthi", "Raudra", "Durmati",
  "Dundubhi", "Rudhirodgari", "Raktakshi", "Krodhana", "Akshaya",
];

export const SAMVATSARA_TELUGU_NAMES = [
  "ప్రభవ", "విభవ", "శుక్ల", "ప్రమోదూత", "ప్రజోత్పత్తి",
  "ఆంగీరస", "శ్రీముఖ", "భావ", "యువ", "ధాత",
  "ఈశ్వర", "బహుధాన్య", "ప్రమాథి", "విక్రమ", "వృషప్రజ",
  "చిత్రభాను", "స్వభాను", "తారణ", "పార్థివ", "వ్యయ",
  "సర్వజిత్", "సర్వధారి", "విరోధి", "వికృతి", "ఖర",
  "నందన", "విజయ", "జయ", "మన్మథ", "దుర్ముఖి",
  "హేవిళంబి", "విళంబి", "వికారి", "శార్వరి", "ప్లవ",
  "శుభకృత్", "శోభకృత్", "క్రోధి", "విశ్వావసు", "పరాభవ",
  "ప్లవంగ", "కీలక", "సౌమ్య", "సాధారణ", "విరోధికృత్",
  "పరిధావి", "ప్రమాదీచ", "ఆనంద", "రాక్షస", "నల",
  "పింగళ", "కాళయుక్తి", "సిద్ధార్థి", "రౌద్రి", "దుర్మతి",
  "దుందుభి", "రుధిరోద్గారి", "రక్తాక్షి", "క్రోధన", "అక్షయ",
];

export const SAMVATSARA_KANNADA_NAMES = [
  "ಪ್ರಭವ", "ವಿಭವ", "ಶುಕ್ಲ", "ಪ್ರಮೋದೂತ", "ಪ್ರಜೋತ್ಪತ್ತಿ",
  "ಆಂಗೀರಸ", "ಶ್ರೀಮುಖ", "ಭಾವ", "ಯುವ", "ಧಾತೃ",
  "ಈಶ್ವರ", "ಬಹುಧಾನ್ಯ", "ಪ್ರಮಾಥಿ", "ವಿಕ್ರಮ", "ವೃಷಪ್ರಜ",
  "ಚಿತ್ರಭಾನು", "ಸ್ವಭಾನು", "ತಾರಣ", "ಪಾರ್ಥಿವ", "ವ್ಯಯ",
  "ಸರ್ವಜಿತ್", "ಸರ್ವಧಾರಿ", "ವಿರೋಧಿ", "ವಿಕೃತ", "ಖರ",
  "ನಂದನ", "ವಿಜಯ", "ಜಯ", "ಮನ್ಮಥ", "ದುರ್ಮುಖ",
  "ಹೇವಿಳಂಬಿ", "ವಿಳಂಬಿ", "ವಿಕಾರಿ", "ಶಾರ್ವರಿ", "ಪ್ಲವ",
  "ಶುಭಕೃತ್", "ಶೋಭಕೃತ್", "ಕ್ರೋಧಿ", "ವಿಶ್ವಾವಸು", "ಪರಾಭವ",
  "ಪ್ಲವಂಗ", "ಕೀಲಕ", "ಸೌಮ್ಯ", "ಸಾಧಾರಣ", "ವಿರೋಧಿಕೃತ್",
  "ಪರಿಧಾವಿ", "ಪ್ರಮಾದೀಚ", "ಆನಂದ", "ರಾಕ್ಷಸ", "ನಲ",
  "ಪಿಂಗಳ", "ಕಾಳಯುಕ್ತಿ", "ಸಿದ್ಧಾರ್ಥಿ", "ರೌದ್ರ", "ದುರ್ಮತಿ",
  "ದುಂದುಭಿ", "ರುಧಿರೋದ್ಗಾರಿ", "ರಕ್ತಾಕ್ಷಿ", "ಕ್ರೋಧನ", "ಅಕ್ಷಯ",
];

export const RUTU_NAMES = [
  "Vasantha", "Greeshma", "Varsha", "Sharad", "Hemanta", "Shishira",
];

export const RUTU_TELUGU_NAMES = [
  "వసంత ఋతువు", "గ్రీష్మ ఋతువు", "వర్ష ఋతువు", "శరద్ ఋతువు", "హేమంత ఋతువు", "శిశిర ఋతువు",
];

export const RUTU_KANNADA_NAMES = [
  "ವಸಂತ ಋತು", "ಗ್ರೀಷ್ಮ ಋತು", "ವರ್ಷ ಋತು", "ಶರದ್ ಋತು", "ಹೇಮಂತ ಋತು", "ಶಿಶಿರ ಋತು",
];

export function calculateVarjyamWindows(
  jd: number,
  epochMs: number,
  moonLongitude: number,
  ayanamsha: AyanamshaMode = 1
): Array<{ start: number; end: number }> {
  return calculateVarjyamDetails(jd, epochMs, moonLongitude, ayanamsha).windows;
}

export function calculateVarjyamDetails(
  jd: number,
  epochMs: number,
  moonLongitude: number,
  ayanamsha: AyanamshaMode = 1,
) {
  const nakshatraSize = 360 / 27;
  const nakshatraIndex = Math.floor((((moonLongitude % 360) + 360) % 360) / nakshatraSize);
  const startOffsetGhatis = nakshatraIndex === 18 ? [20, 56] : [VARJYAM_GHATIS[nakshatraIndex]];

  const moonAtOffset = (offsetMinutes: number) => {
    const rows = computePlanets(jd + offsetMinutes / 1440, ayanamsha);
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

  const windows = startOffsetGhatis.map((ghatis) => {
    const start = nakshatraStart + (duration * ghatis) / 60;
    return { start, end: start + (duration * 4) / 60 };
  });
  return { nakshatraIndex, nakshatraStart, nakshatraEnd, startOffsetGhatis, windows };
}

export function calculateDurmuhurthaWindows(
  sunrise: number,
  sunset: number,
  weekday: number
): Array<{ start: number; end: number }> {
  const segmentDuration = (sunset - sunrise) / 15;
  return (DURMUHURTHA_SEGMENTS[weekday] ?? []).map((segment) => ({
    start: sunrise + (segment - 1) * segmentDuration,
    end: sunrise + segment * segmentDuration,
  }));
}

export function findNewMoonJd(
  anchorJd: number,
  anchorPhase: number,
  previous: boolean,
  ayanamsha: AyanamshaMode = 1
): number {
  const synodicRate = 360 / 29.530588853;
  const target = previous ? 0 : 360;
  const estimatedOffset = previous ? -anchorPhase / synodicRate : (360 - anchorPhase) / synodicRate;
  const samples = Array.from({ length: 17 }, (_, index) => {
    const offset = estimatedOffset - 2 + index * 0.25;
    const jd = anchorJd + offset;
    const planets = offset === 0 ? null : computePlanets(jd, ayanamsha);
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
    const planets = computePlanets(middle, ayanamsha);
    const moonLongitude = planets.find((planet) => planet.name === "Moon")!.longitude;
    const sunLongitude = planets.find((planet) => planet.name === "Sun")!.longitude;
    const rawPhase = ((moonLongitude - sunLongitude) % 360 + 360) % 360;
    const phase = rawPhase + 360 * Math.round((target - rawPhase) / 360);
    if (phase < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export function calculateLunarMasa(
  panchang: Pick<PanchangSnapshot, "sunrise" | "planets">,
  ayanamsha: AyanamshaMode = 1
): {
  name: string;
  month: string;
  isAdhika: boolean;
  isNija: boolean;
  monthIndex: number;
  calculation: { previousNewMoon: number; nextNewMoon: number; previousSign: number; nextSign: number };
} {
  const sunriseJd = panchang.sunrise / 86_400_000 + 2440587.5;
  const sun = panchang.planets.find((planet) => planet.name === "Sun");
  const moon = panchang.planets.find((planet) => planet.name === "Moon");
  if (!sun || !moon) throw new Error("Sun and Moon positions are required to determine Maasa.");
  const phase = ((moon.longitude - sun.longitude) % 360 + 360) % 360;
  const previousNewMoon = findNewMoonJd(sunriseJd, phase, true, ayanamsha);
  const nextNewMoon = findNewMoonJd(sunriseJd, phase, false, ayanamsha);
  const solarSignAt = (jd: number) => {
    const sunPosition = computePlanets(jd, ayanamsha).find((planet) => planet.name === "Sun");
    if (!sunPosition) throw new Error("Sun position unavailable.");
    return Math.floor((((sunPosition.longitude % 360) + 360) % 360) / 30);
  };
  const previousSign = solarSignAt(previousNewMoon);
  const nextSign = solarSignAt(nextNewMoon);
  const isAdhika = previousSign === nextSign;
  const monthIndex = isAdhika ? (nextSign + 1) % 12 : nextSign;
  const month = LUNAR_MONTHS_BY_INGRESS[monthIndex];

  // Nija Masa check: A month is designated as "Nija" ONLY when it immediately follows
  // an intercalary "Adhika" month of the same name. For all other regular months, no prefix is added.
  let isNija = false;
  if (!isAdhika) {
    try {
      // Anchor ~15 days before previousNewMoon with actual phase to find the new moon prior to that
      const midPrevJd = previousNewMoon - 15;
      const midPlanets = computePlanets(midPrevJd, ayanamsha);
      const mLong = midPlanets.find((p) => p.name === "Moon")!.longitude;
      const sLong = midPlanets.find((p) => p.name === "Sun")!.longitude;
      const midPhase = ((mLong - sLong) % 360 + 360) % 360;
      const prePreviousNewMoon = findNewMoonJd(midPrevJd, midPhase, true, ayanamsha);
      const prePreviousSign = solarSignAt(prePreviousNewMoon);
      isNija = prePreviousSign === previousSign;
    } catch {
      isNija = false;
    }
  }

  const name = isAdhika ? `Adhika ${month}` : isNija ? `Nija ${month}` : month;
  return {
    name, month, isAdhika, isNija, monthIndex,
    calculation: { previousNewMoon, nextNewMoon, previousSign, nextSign },
  };
}

export interface VedicCalendarDetails {
  samvatsara: {
    index: number;
    name: string;
    teluguName: string;
    kannadaName: string;
  };
  ayana: {
    index: number;
    name: string;
    teluguName: string;
    kannadaName: string;
  };
  rutu: {
    index: number;
    name: string;
    teluguName: string;
    kannadaName: string;
  };
  masa: {
    name: string;
    teluguName: string;
    kannadaName: string;
    month: string;
    isAdhika: boolean;
    isNija: boolean;
    monthIndex: number;
    calculation: ReturnType<typeof calculateLunarMasa>["calculation"];
  };
}

/**
 * Computes Vedic Calendar attributes for a day:
 * - Samvatsaram: 60-year Jovian cycle (Prabhava, Vibhava, ...) based on Chandramana Ugadi
 * - Ayanam: Uttarayanam / Dakshinayanam based on Sun's nirayana solar rashi at sunrise
 * - Rutu: 6 Vedic Rutus (Vasantha, Greeshma, Varsha, Sharad, Hemanta, Shishira)
 * - Maasam: Lunar month (Chaitra, Vaishakha, ...) with Adhika / Nija prefix
 */
export function calculateVedicCalendarDetails(
  panchang: PanchangSnapshot,
  gregorianYear: number,
  gregorianMonth: number,
  gregorianDay: number,
  ayanamsha: AyanamshaMode = 1
): VedicCalendarDetails {
  const masa = calculateLunarMasa(panchang, ayanamsha);
  const monthIndex = masa.monthIndex;

  // 1. Samvatsaram: 60-year cycle increments on Chaitra Shukla Pratipada (Ugadi)
  let ugadiYear = gregorianYear;
  if (monthIndex >= 9 && gregorianMonth <= 4) {
    ugadiYear = gregorianYear - 1;
  }
  const shakaYear = ugadiYear - 78;
  const samvatsaraIndex = ((shakaYear + 11) % 60 + 60) % 60;
  const samvatsaraName = SAMVATSARA_NAMES[samvatsaraIndex];
  const samvatsaraTelugu = SAMVATSARA_TELUGU_NAMES[samvatsaraIndex];
  const samvatsaraKannada = SAMVATSARA_KANNADA_NAMES[samvatsaraIndex];

  // 2. Ayanam: Makara to Mithuna is Uttarayana; Karka to Dhanus is Dakshinayana
  const sun = panchang.planets.find((p) => p.name === "Sun");
  const sunLongitude = sun ? sun.longitude : 0;
  const sunSign = Math.floor((((sunLongitude % 360) + 360) % 360) / 30);
  const isUttarayana = sunSign >= 9 || sunSign <= 2;
  const ayanaName = isUttarayana ? "Uttarayanam" : "Dakshinayanam";
  const ayanaTelugu = isUttarayana ? "ఉత్తరాయణం" : "దక్షిణాయణం";
  const ayanaKannada = isUttarayana ? "ಉತ್ತರಾಯಣ" : "ದಕ್ಷಿಣಾಯನ";

  // 3. Rutu: Each pair of lunar months constitutes one Rutu
  const rutuIndex = Math.floor(monthIndex / 2) % 6;
  const rutuName = `${RUTU_NAMES[rutuIndex]} Rutu`;
  const rutuTelugu = RUTU_TELUGU_NAMES[rutuIndex];
  const rutuKannada = RUTU_KANNADA_NAMES[rutuIndex];

  // 4. Maasam: "Adhika <Month>" if Adhika; "Nija <Month>" if it immediately follows an Adhika month; otherwise "<Month>"
  const masaDisplayName = masa.name;
  const masaTeluguName = masa.isAdhika
    ? `అధిక ${LUNAR_MONTHS_TELUGU[monthIndex]}`
    : masa.isNija
      ? `నిజ ${LUNAR_MONTHS_TELUGU[monthIndex]}`
      : LUNAR_MONTHS_TELUGU[monthIndex];
  const masaKannadaName = masa.isAdhika
    ? `ಅಧಿಕ ${LUNAR_MONTHS_KANNADA[monthIndex]}`
    : masa.isNija
      ? `ನಿಜ ${LUNAR_MONTHS_KANNADA[monthIndex]}`
      : LUNAR_MONTHS_KANNADA[monthIndex];

  return {
    samvatsara: {
      index: samvatsaraIndex,
      name: samvatsaraName,
      teluguName: samvatsaraTelugu,
      kannadaName: samvatsaraKannada,
    },
    ayana: {
      index: isUttarayana ? 0 : 1,
      name: ayanaName,
      teluguName: ayanaTelugu,
      kannadaName: ayanaKannada,
    },
    rutu: {
      index: rutuIndex,
      name: rutuName,
      teluguName: rutuTelugu,
      kannadaName: rutuKannada,
    },
    masa: {
      name: masaDisplayName,
      teluguName: masaTeluguName,
      kannadaName: masaKannadaName,
      month: masa.month,
      isAdhika: masa.isAdhika,
      isNija: masa.isNija,
      monthIndex,
      calculation: masa.calculation,
    },
  };
}

export function calculatePanchangaDay(date: string, time: string, city: City, ayanamsha: AyanamshaMode) {
  const calendarDate = new Date(`${date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(calendarDate.getTime())
    || calendarDate.toISOString().slice(0, 10) !== date || date.startsWith("0000-")) {
    throw new Error("Please enter a valid date.");
  }
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error("Please enter a valid time.");

  const [year, month, day] = date.split("-").map(Number);
  const { hourUt, epochMs: epoch } = localToUtc(date, time, city.timeZone);
  const jd = julianDay(year, month, day, hourUt);
  const panchang = computePanchang(year, month, day, city.latitude, city.longitude, city.altitude, ayanamsha);
  const planets = computePlanets(jd, ayanamsha);
  const moon = planets.find(({ name }) => name === "Moon");
  const weekday = calendarDate.getUTCDay();
  const varjyam = moon ? calculateVarjyamDetails(jd, epoch, moon.longitude, ayanamsha) : null;
  const durmuhurthas = calculateDurmuhurthaWindows(panchang.sunrise, panchang.sunset, weekday);
  const vedicCalendar = calculateVedicCalendarDetails(panchang, year, month, day, ayanamsha);
  const { index, name } = panchang.tithi;
  let formattedTithi = name;
  if (index === 15) formattedTithi = "Purnima";
  else if (index === 30) formattedTithi = "Amavasya";
  else if (!name.startsWith("Shukla") && !name.startsWith("Krishna")) {
    formattedTithi = `${index <= 15 ? "Shukla" : "Krishna"}-${name}`;
  }

  return {
    panchang, vedicCalendar, masa: vedicCalendar.masa, formattedTithi, varjyam,
    durmuhurthas, planets, city, date, weekday, jd, epoch, ayanamsha,
  };
}

/**
 * Format timestamp into hh:mm AM/PM (12-hour format without seconds).
 */
export function formatTime12(ms: number | undefined, timeZone: string): string {
  if (ms === undefined || !Number.isFinite(ms)) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return "—";
  }
}

/**
 * Format end time badge:
 * If ends today: "Ends at: 05:18 PM"
 * If ends on another date: "Ends at: 18-11-2026, 06:05 AM"
 */
export function formatEndDateTime(
  ms: number | undefined,
  targetDateStr: string,
  timeZone: string,
  includePrefix: boolean = false
): string {
  const details = formatEndDetails(ms, targetDateStr, timeZone);
  if (!details) return "—";
  return includePrefix ? `Ends at: ${details.formatted}` : details.formatted;
}

export function formatEndDetails(
  ms: number | undefined,
  targetDateStr: string,
  timeZone: string
): { formatted: string; hasDate: boolean } | null {
  if (ms === undefined || !Number.isFinite(ms)) return null;
  const date = new Date(ms);
  const timePart = formatTime12(ms, timeZone);
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);
  const d = parts.find((p) => p.type === "day")?.value ?? "";
  const m = parts.find((p) => p.type === "month")?.value ?? "";
  const y = parts.find((p) => p.type === "year")?.value ?? "";
  const dateFormatted = `${d}-${m}-${y}`;

  const [tY, tM, tD] = targetDateStr.split("-");
  const targetFormatted = `${tD.padStart(2, "0")}-${tM.padStart(2, "0")}-${tY}`;

  const hasDate = dateFormatted !== targetFormatted;
  const formatted = hasDate ? `${dateFormatted}, ${timePart}` : timePart;
  return { formatted, hasDate };
}

export function getNextTithiName(currentTithiIndex: number): string {
  const nextIdx = (currentTithiIndex % 30) + 1; // 1 to 30
  const nextPaksha = nextIdx <= 15 ? "Shukla" : "Krishna";
  const rawName = TITHI_NAMES[(nextIdx - 1) % 30];
  if (nextIdx === 15) return "Purnima";
  if (nextIdx === 30) return "Amavasya";
  return `${nextPaksha}-${rawName}`;
}

export function getNextNakshatraName(currentNakshatraIndex: number): string {
  const nextIdx = (currentNakshatraIndex % 27) + 1; // 1 to 27
  return NAKSHATRA_NAMES[(nextIdx - 1) % 27];
}

export function getNextYogaName(currentYogaIndex: number): string {
  const nextIdx = (currentYogaIndex % 27) + 1; // 1 to 27
  return YOGA_NAMES[(nextIdx - 1) % 27];
}
