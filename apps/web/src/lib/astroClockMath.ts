import * as engine from "@engine";
import {
  computePlanets,
  computeHouses,
  computePanchang,
  type AyanamshaMode,
  type PlanetRow,
  type PanchangSnapshot,
} from "../engine/panchangam";
import { type City } from "../engine/cities";

export const RASI_NAMES = [
  "Mesha",
  "Vrishabha",
  "Mithuna",
  "Karka",
  "Simha",
  "Kanya",
  "Tula",
  "Vrischika",
  "Dhanu",
  "Makara",
  "Kumbha",
  "Meena",
];

export const NAKSHATRAS = [
  "Ashwini",
  "Bharani",
  "Krittika",
  "Rohini",
  "Mrigashira",
  "Ardra",
  "Punarvasu",
  "Pushya",
  "Ashlesha",
  "Magha",
  "Purva Phalguni",
  "Uttara Phalguni",
  "Hasta",
  "Chitra",
  "Swati",
  "Vishakha",
  "Anuradha",
  "Jyeshtha",
  "Mula",
  "Purva Ashadha",
  "Uttara Ashadha",
  "Shravana",
  "Dhanishtha",
  "Shatabhisha",
  "Purva Bhadrapada",
  "Uttara Bhadrapada",
  "Revati",
];

export const BENEFIC_POSITIONS: Record<string, Record<string, number[]>> = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11],
    Moon: [3, 6, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11],
    Venus: [6, 7, 12],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [2, 3, 5, 6, 9, 10, 11],
    Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12],
    Venus: [3, 4, 5, 7, 9, 10, 11],
    Saturn: [3, 5, 6, 11],
    Lagna: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11],
    Moon: [3, 6, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12],
    Venus: [6, 8, 11, 12],
    Saturn: [1, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12],
    Moon: [2, 4, 6, 8, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Moon: [2, 5, 7, 9, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    Venus: [2, 5, 6, 9, 10, 11],
    Saturn: [3, 5, 6, 12],
    Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12],
    Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Mars: [3, 4, 6, 9, 11, 12],
    Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Saturn: [3, 4, 5, 8, 9, 10, 11],
    Lagna: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11],
    Moon: [3, 6, 11],
    Mars: [3, 5, 6, 10, 11, 12],
    Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12],
    Venus: [6, 11, 12],
    Saturn: [3, 5, 6, 11],
    Lagna: [1, 3, 4, 6, 10, 11],
  },
  Lagna: {
    Sun: [3, 4, 6, 10, 11, 12],
    Moon: [3, 6, 10, 11],
    Mars: [1, 3, 6, 10, 11],
    Mercury: [1, 2, 4, 6, 8, 10, 11],
    Jupiter: [1, 2, 4, 5, 6, 7, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 3, 4, 6, 10, 11],
    Lagna: [3, 6, 10, 11],
  },
};

export const SUBJECT_COLORS: Record<string, string> = {
  Su: "#f39c12",
  Ch: "#2980b9",
  Ku: "#e74c3c",
  Bu: "#27ae60",
  Gu: "#d35400",
  Sk: "#8e44ad",
  Sa: "#34495e",
  Lg: "#c0392b",
};

export const PAV_SUBJECTS = [
  { key: "Sun", label: "Su", translationKey: "Su" },
  { key: "Moon", label: "Ch", translationKey: "Ch" },
  { key: "Mars", label: "Ku", translationKey: "Ku" },
  { key: "Mercury", label: "Bu", translationKey: "Bu" },
  { key: "Jupiter", label: "Gu", translationKey: "Gu" },
  { key: "Venus", label: "Sk", translationKey: "Sk" },
  { key: "Saturn", label: "Sa", translationKey: "Sa" },
  { key: "Lagna", label: "Lg", translationKey: "Lg" },
];

export const DAY_MUHURTHAS = [
  { name: "Rudra", isGood: false },
  { name: "Ahi", isGood: false },
  { name: "Mitra", isGood: true },
  { name: "Pitru", isGood: false },
  { name: "Vasu", isGood: true },
  { name: "Varaha", isGood: true },
  { name: "Vishwadeva", isGood: true },
  { name: "Vidhi", isGood: true },
  { name: "Sutamukhi", isGood: true },
  { name: "Puruhuta", isGood: true },
  { name: "Vahni", isGood: false },
  { name: "Naktanchara", isGood: false },
  { name: "Varuna", isGood: true },
  { name: "Aryama", isGood: true },
  { name: "Bhaga", isGood: false },
];

export const NIGHT_MUHURTHAS = [
  { name: "Girisha", isGood: false },
  { name: "Ajapada", isGood: false },
  { name: "Ahirbudhnya", isGood: true },
  { name: "Pushya", isGood: true },
  { name: "Ashwini", isGood: true },
  { name: "Yama", isGood: false },
  { name: "Agni", isGood: true },
  { name: "Vidhatru", isGood: true },
  { name: "Chanda", isGood: true },
  { name: "Aditi", isGood: true },
  { name: "Jiva", isGood: true },
  { name: "Vishnu", isGood: true },
  { name: "Dyumani", isGood: true },
  { name: "Brahma", isGood: true },
  { name: "Samudra", isGood: true },
];

export const CHALDEAN_ORDER = ["Su", "Sk", "Bu", "Mo", "Sa", "Gu", "Ku"];
export const CHALDEAN_DAY_START = [0, 3, 6, 2, 5, 1, 4]; // Sunday=0 (Sun), Monday=1 (Moon), Tuesday=2 (Mars), Wednesday=3 (Mercury), Thursday=4 (Jupiter), Friday=5 (Venus), Saturday=6 (Saturn)

export const HORA_LORD_NAMES: Record<string, string> = {
  Su: "Surya", Mo: "Chandra", Ku: "Mangala", Bu: "Budha", Gu: "Guru", Sk: "Shukra", Sa: "Shani",
};

export function calculateHora(sunrise: number, sunset: number, nextSunrise: number, at: number, weekday: number) {
  const isDaytime = at >= sunrise && at < sunset;
  const start = isDaytime ? sunrise : sunset;
  const span = (isDaytime ? sunset : nextSunrise) - start;
  const length = span / 12;
  const index = Math.min(11, Math.max(0, Math.floor((at - start) / length)));
  const offset = (isDaytime ? 0 : 12) + index;
  const end = start + (index + 1) * length;
  const firstLord = CHALDEAN_ORDER[CHALDEAN_DAY_START[weekday]];
  const lord = CHALDEAN_ORDER[(CHALDEAN_DAY_START[weekday] + offset) % 7];
  const remaining = Math.max(0, Math.min(100, Math.round(((end - at) / length) * 100)));
  return { isDaytime, start, span, length, index, offset, end, firstLord, lord, remaining };
}

export const NORTH_INDIAN_LAYOUT: Record<
  number,
  { rashi: { x: number; y: number }; planets: { x: number; y: number } }
> = {
  1: { rashi: { x: 160, y: 35 }, planets: { x: 160, y: 90 } },
  2: { rashi: { x: 80, y: 25 }, planets: { x: 80, y: 55 } },
  3: { rashi: { x: 25, y: 80 }, planets: { x: 55, y: 80 } },
  4: { rashi: { x: 35, y: 160 }, planets: { x: 90, y: 160 } },
  5: { rashi: { x: 25, y: 240 }, planets: { x: 55, y: 240 } },
  6: { rashi: { x: 80, y: 295 }, planets: { x: 80, y: 265 } },
  7: { rashi: { x: 160, y: 285 }, planets: { x: 160, y: 230 } },
  8: { rashi: { x: 240, y: 295 }, planets: { x: 240, y: 265 } },
  9: { rashi: { x: 295, y: 240 }, planets: { x: 265, y: 240 } },
  10: { rashi: { x: 285, y: 160 }, planets: { x: 230, y: 160 } },
  11: { rashi: { x: 295, y: 80 }, planets: { x: 265, y: 80 } },
  12: { rashi: { x: 240, y: 25 }, planets: { x: 240, y: 55 } },
};

export interface PlanetAngleData {
  angle: number;
  isR: boolean;
  isC: boolean;
  isH: boolean;
  tithi_num?: number;
  paksha?: "Shukla" | "Krishna";
}

export interface PanchangaDisplayData {
  tithi: string;
  tithi_end: string;
  tithi_end_ts: number;
  tithi_rem: number;

  vaara: string;
  vaara_end: string;
  vaara_end_ts: number;
  vaara_rem: number;

  nakshatra: string;
  nakshatra_end: string;
  nakshatra_end_ts: number;
  nakshatra_rem: number;

  yoga: string;
  yoga_end: string;
  yoga_end_ts: number;
  yoga_rem: number;

  karana: string;
  karana_end: string;
  karana_end_ts: number;
  karana_rem: number;

  hora: string;
  hora_end: string;
  hora_end_ts: number;
  hora_rem: number;

  lagna: string;
  lagna_end: string;
  lagna_end_ts: number;
  lagna_rem: number;

  muhurtha: string;
  muhurtha_is_good: boolean;
  muhurtha_end: string;
  muhurtha_end_ts: number;
  muhurtha_rem: number;
}

export interface ClockCalculatedAngles {
  lagna: number;
  nav_lagna: number;
  sunrise: number;
  sunset: number;
  Su: PlanetAngleData;
  Mo: PlanetAngleData;
  Ku: PlanetAngleData;
  Bu: PlanetAngleData;
  Gu: PlanetAngleData;
  Sk: PlanetAngleData;
  Sa: PlanetAngleData;
  Ra: PlanetAngleData;
  Ke: PlanetAngleData;
  panchanga: PanchangaDisplayData;
  meta: {
    engine: string;
  };
}

/** Formats a timestamp (in epoch milliseconds) into standard 12-hour format */
export function formatTime12h(epochMs: number, timeZone: string, refDateMs?: number): string {
  try {
    const d = new Date(epochMs);
    let str = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone,
    }).format(d);

    if (refDateMs) {
      const refDay = new Intl.DateTimeFormat("en-US", {
        timeZone,
        day: "numeric",
      }).format(new Date(refDateMs));
      const endDay = new Intl.DateTimeFormat("en-US", {
        timeZone,
        day: "numeric",
      }).format(d);
      if (endDay !== refDay) {
        str = "+" + str;
      }
    }
    return str;
  } catch {
    return "--:--";
  }
}

export function createClockCalculator(loadDay = computePanchang) {
  const days = new Map<string, PanchangSnapshot>();
  const cachedDay: typeof computePanchang = (...args) => {
    const key = args.join(":");
    const cached = days.get(key);
    if (cached) return cached;
    const snapshot = loadDay(...args);
    if (days.size >= 6) {
      const oldest = days.keys().next().value;
      if (oldest !== undefined) days.delete(oldest);
    }
    days.set(key, snapshot);
    return snapshot;
  };
  return (at: number, city: City, ayanamsha: AyanamshaMode) => computeClockData(at, city, ayanamsha, cachedDay);
}

function readClockAnga<T extends { free: () => void }, R>(result: T, read: (value: T) => R): R {
  try {
    return read(result);
  } finally {
    result.free();
  }
}

/** Compute clock angles and Panchanga for a moment. */
export function computeClockData(
  simTimeMs: number,
  city: City,
  ayanamsha: AyanamshaMode = 1,
  loadDay = computePanchang,
): ClockCalculatedAngles {
  // Accurate Julian Day from epoch milliseconds
  const jd = 2440587.5 + simTimeMs / 86400000;

  // Extract calendar parts in city's timezone
  const tf = new Intl.DateTimeFormat("en-US", {
    timeZone: city.timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  });
  const parts = tf.formatToParts(new Date(simTimeMs));
  const partMap: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== "literal") {
      partMap[p.type] = parseInt(p.value, 10);
    }
  }

  const y = partMap.year || new Date(simTimeMs).getUTCFullYear();
  const m = partMap.month || new Date(simTimeMs).getUTCMonth() + 1;
  const d = partMap.day || new Date(simTimeMs).getUTCDate();

  // Instant sidereal planets
  const planetRows = computePlanets(jd, ayanamsha);
  const pMap = new Map<string, PlanetRow>();
  for (const row of planetRows) {
    pMap.set(row.name, row);
  }

  // Instant Ascendant (Lagna)
  const houses = computeHouses(
    jd,
    city.latitude,
    city.longitude,
    "P",
    ayanamsha
  );
  const lagnaDeg = ((houses.ascendant % 360) + 360) % 360;

  // Navamsha Lagna (D9)
  const lagnaRashi = Math.floor(lagnaDeg / 30);
  const navIdx = Math.floor((lagnaDeg % 30) / (30 / 9));
  const startRashi =
    lagnaRashi % 4 === 0
      ? 0 // Fiery -> Aries
      : lagnaRashi % 4 === 1
      ? 9 // Earthy -> Capricorn
      : lagnaRashi % 4 === 2
      ? 6 // Airy -> Libra
      : 3; // Watery -> Cancer
  const navRashi = (startRashi + navIdx) % 12;
  const navLagnaDeg = navRashi * 30 + ((lagnaDeg % 30) % (30 / 9)) * 9;

  // Instant Panchanga from Engine directly at current moment
  const readNamed = ({ index, name }: { index: number; name: string }) => ({ index, name });
  const readIndex = ({ index }: { index: number }) => index;
  const instantTithi = readClockAnga(engine.calculate_tithi(jd), readNamed);
  const instantNak = readClockAnga(engine.calculate_nakshatra(jd, ayanamsha), ({ index, name, pada }) => ({ index, name, pada }));
  const instantYoga = readClockAnga(engine.calculate_yoga(jd, ayanamsha), readNamed);
  const instantKarana = readClockAnga(engine.calculate_karana(jd), readNamed);

  // Daily Panchang for Sunrise and Sunset (returned in milliseconds from engine)
  const todayPanchang = loadDay(
    y,
    m,
    d,
    city.latitude,
    city.longitude,
    city.altitude,
    ayanamsha
  );

  let sunriseMs = todayPanchang.sunrise;
  let sunsetMs = todayPanchang.sunset;
  let nextSunriseMs = sunriseMs + 86400000;
  let vedicVaraName = todayPanchang.vara;

  // If current moment is before today's sunrise, the Vedic day started at yesterday's sunrise!
  if (simTimeMs < sunriseMs) {
    const prevDate = new Date(simTimeMs - 86400000);
    const py = prevDate.getUTCFullYear();
    const pm = prevDate.getUTCMonth() + 1;
    const pd = prevDate.getUTCDate();
    const prevPanchang = loadDay(
      py,
      pm,
      pd,
      city.latitude,
      city.longitude,
      city.altitude,
      ayanamsha
    );
    nextSunriseMs = sunriseMs;
    sunriseMs = prevPanchang.sunrise;
    sunsetMs = prevPanchang.sunset;
    vedicVaraName = prevPanchang.vara;
  } else {
    // Tomorrow's sunrise for exact night span
    const tomorrowDate = new Date(simTimeMs + 86400000);
    const ty = tomorrowDate.getUTCFullYear();
    const tm = tomorrowDate.getUTCMonth() + 1;
    const td = tomorrowDate.getUTCDate();
    try {
      const tomorrowPanchang = loadDay(
        ty,
        tm,
        td,
        city.latitude,
        city.longitude,
        city.altitude,
        ayanamsha
      );
      nextSunriseMs = tomorrowPanchang.sunrise;
    } catch {
      nextSunriseMs = sunriseMs + 86400000;
    }
  }

  // Tithi calculation
  const tithiIndex = instantTithi.index;
  const paksha: "Shukla" | "Krishna" = tithiIndex <= 15 ? "Shukla" : "Krishna";
  const tithiNum = tithiIndex <= 15 ? tithiIndex : tithiIndex - 15;
  const fullTithiName =
    tithiIndex === 15
      ? "Purnima"
      : tithiIndex === 30
      ? "Amavasya"
      : `${paksha} ${instantTithi.name}`;

  // Find Tithi End Time
  let tithiEndMs = todayPanchang.tithi.end;
  if (!tithiEndMs || tithiEndMs <= simTimeMs) {
    // Step forward by 10 minutes to locate when tithi index changes
    let stepMs = simTimeMs;
    for (let offset = 5; offset <= 1800; offset += 5) {
      const testJd = 2440587.5 + (simTimeMs + offset * 60000) / 86400000;
      if (readClockAnga(engine.calculate_tithi(testJd), readIndex) !== tithiIndex) {
        stepMs = simTimeMs + offset * 60000;
        break;
      }
    }
    tithiEndMs = stepMs;
  }
  const tithiRemPct = Math.max(
    0,
    Math.min(100, Math.round(((tithiEndMs - simTimeMs) / 86400000) * 100))
  );

  // Find Nakshatra End Time
  let nakEndMs = todayPanchang.nakshatra.end;
  if (!nakEndMs || nakEndMs <= simTimeMs) {
    let stepMs = simTimeMs;
    for (let offset = 5; offset <= 1800; offset += 5) {
      const testJd = 2440587.5 + (simTimeMs + offset * 60000) / 86400000;
      if (readClockAnga(engine.calculate_nakshatra(testJd, ayanamsha), readIndex) !== instantNak.index) {
        stepMs = simTimeMs + offset * 60000;
        break;
      }
    }
    nakEndMs = stepMs;
  }
  const nakRemPct = Math.max(
    0,
    Math.min(100, Math.round(((nakEndMs - simTimeMs) / 86400000) * 100))
  );

  // Find Yoga End Time
  let yogaEndMs = todayPanchang.yoga.end;
  if (!yogaEndMs || yogaEndMs <= simTimeMs) {
    let stepMs = simTimeMs;
    for (let offset = 5; offset <= 1800; offset += 5) {
      const testJd = 2440587.5 + (simTimeMs + offset * 60000) / 86400000;
      if (readClockAnga(engine.calculate_yoga(testJd, ayanamsha), readIndex) !== instantYoga.index) {
        stepMs = simTimeMs + offset * 60000;
        break;
      }
    }
    yogaEndMs = stepMs;
  }
  const yogaRemPct = Math.max(
    0,
    Math.min(100, Math.round(((yogaEndMs - simTimeMs) / 86400000) * 100))
  );

  // Find Karana End Time
  let karanaEndMs = todayPanchang.karana.end;
  if (!karanaEndMs || karanaEndMs <= simTimeMs) {
    let stepMs = simTimeMs;
    for (let offset = 5; offset <= 900; offset += 5) {
      const testJd = 2440587.5 + (simTimeMs + offset * 60000) / 86400000;
      if (readClockAnga(engine.calculate_karana(testJd), readIndex) !== instantKarana.index) {
        stepMs = simTimeMs + offset * 60000;
        break;
      }
    }
    karanaEndMs = stepMs;
  }
  const karanaRemPct = Math.max(
    0,
    Math.min(100, Math.round(((karanaEndMs - simTimeMs) / 43200000) * 100))
  );

  // Lagna End Time (Search forward by 2-minute steps)
  const currentLagnaRashi = Math.floor(lagnaDeg / 30);
  let lagnaEndMs = simTimeMs + 3600000;
  for (let offsetMin = 1; offsetMin <= 150; offsetMin += 2) {
    const testJd = 2440587.5 + (simTimeMs + offsetMin * 60000) / 86400000;
    const testHouses = computeHouses(
      testJd,
      city.latitude,
      city.longitude,
      "P",
      ayanamsha
    );
    const testRashi = Math.floor(
      (((testHouses.ascendant % 360) + 360) % 360) / 30
    );
    if (testRashi !== currentLagnaRashi) {
      lagnaEndMs = simTimeMs + (offsetMin - 1) * 60000;
      break;
    }
  }
  const lagnaRemPct = Math.max(
    0,
    Math.min(100, Math.round(((lagnaEndMs - simTimeMs) / 7200000) * 100))
  );

  // Vaara End Time (Always ends at the next sunrise)
  const vaaraEndMs = nextSunriseMs;
  const vaaraTotalSpan = nextSunriseMs - sunriseMs;
  const vaaraRemPct = Math.max(
    0,
    Math.min(100, Math.round(((vaaraEndMs - simTimeMs) / vaaraTotalSpan) * 100))
  );

  // Day of Week at Sunrise (0=Sunday, 1=Monday, ..., 6=Saturday)
  const sunriseDate = new Date(sunriseMs);
  const sunriseWeekday = sunriseDate.getUTCDay();
  const { isDaytime, lord: horaLordId, end: horaEndMs, remaining: horaRemPct } =
    calculateHora(sunriseMs, sunsetMs, nextSunriseMs, simTimeMs, sunriseWeekday);

  let muhurthaName = "Puruhuta";
  let muhurthaIsGood = true;
  let muhurthaEndMs = sunriseMs;
  let muhurthaRemPct = 50;

  if (isDaytime) {
    const daySpan = sunsetMs - sunriseMs;
    const mLen = daySpan / 15;
    const mIdx = Math.min(
      14,
      Math.max(0, Math.floor((simTimeMs - sunriseMs) / mLen))
    );
    const mData = DAY_MUHURTHAS[mIdx] || DAY_MUHURTHAS[0];
    muhurthaName = mData.name;
    muhurthaIsGood = mData.isGood;
    muhurthaEndMs = sunriseMs + (mIdx + 1) * mLen;
    muhurthaRemPct = Math.max(
      0,
      Math.min(100, Math.round(((muhurthaEndMs - simTimeMs) / mLen) * 100))
    );
  } else {
    // Nighttime
    const nightSpan = nextSunriseMs - sunsetMs;
    const mLen = nightSpan / 15;
    const mIdx = Math.min(
      14,
      Math.max(0, Math.floor((simTimeMs - sunsetMs) / mLen))
    );
    const mData = NIGHT_MUHURTHAS[mIdx] || NIGHT_MUHURTHAS[0];
    muhurthaName = mData.name;
    muhurthaIsGood = mData.isGood;
    muhurthaEndMs = sunsetMs + (mIdx + 1) * mLen;
    muhurthaRemPct = Math.max(
      0,
      Math.min(100, Math.round(((muhurthaEndMs - simTimeMs) / mLen) * 100))
    );
  }

  // Planetary mapping
  const getPData = (name: string, code: string): PlanetAngleData => {
    const row = pMap.get(name);
    const angle = row ? ((row.longitude % 360) + 360) % 360 : 0;
    const isR = row?.isRetrograde ?? false;
    const isC = row?.isCombust ?? false;
    const isH = horaLordId === code;
    return {
      angle,
      isR,
      isC,
      isH,
      ...(code === "Mo" ? { tithi_num: tithiNum, paksha } : {}),
    };
  };

  const nakshatraNameWithPada = `${instantNak.name} (P${instantNak.pada})`;

  const panchanga: PanchangaDisplayData = {
    tithi: fullTithiName,
    tithi_end: formatTime12h(tithiEndMs, city.timeZone, simTimeMs),
    tithi_end_ts: tithiEndMs / 1000,
    tithi_rem: tithiRemPct,

    vaara: vedicVaraName,
    vaara_end: formatTime12h(vaaraEndMs, city.timeZone, simTimeMs),
    vaara_end_ts: vaaraEndMs / 1000,
    vaara_rem: vaaraRemPct,

    nakshatra: nakshatraNameWithPada,
    nakshatra_end: formatTime12h(nakEndMs, city.timeZone, simTimeMs),
    nakshatra_end_ts: nakEndMs / 1000,
    nakshatra_rem: nakRemPct,

    yoga: instantYoga.name,
    yoga_end: formatTime12h(yogaEndMs, city.timeZone, simTimeMs),
    yoga_end_ts: yogaEndMs / 1000,
    yoga_rem: yogaRemPct,

    karana: instantKarana.name,
    karana_end: formatTime12h(karanaEndMs, city.timeZone, simTimeMs),
    karana_end_ts: karanaEndMs / 1000,
    karana_rem: karanaRemPct,

    hora: HORA_LORD_NAMES[horaLordId] || "Budha",
    hora_end: formatTime12h(horaEndMs, city.timeZone, simTimeMs),
    hora_end_ts: horaEndMs / 1000,
    hora_rem: horaRemPct,

    lagna: RASI_NAMES[currentLagnaRashi] || "Mesha",
    lagna_end: formatTime12h(lagnaEndMs, city.timeZone, simTimeMs),
    lagna_end_ts: lagnaEndMs / 1000,
    lagna_rem: lagnaRemPct,

    muhurtha: muhurthaName,
    muhurtha_is_good: muhurthaIsGood,
    muhurtha_end: formatTime12h(muhurthaEndMs, city.timeZone, simTimeMs),
    muhurtha_end_ts: muhurthaEndMs / 1000,
    muhurtha_rem: muhurthaRemPct,
  };

  return {
    lagna: lagnaDeg,
    nav_lagna: navLagnaDeg,
    sunrise: sunriseMs,
    sunset: sunsetMs,
    Su: getPData("Sun", "Su"),
    Mo: getPData("Moon", "Mo"),
    Ku: getPData("Mars", "Ku"),
    Bu: getPData("Mercury", "Bu"),
    Gu: getPData("Jupiter", "Gu"),
    Sk: getPData("Venus", "Sk"),
    Sa: getPData("Saturn", "Sa"),
    Ra: getPData("Rahu", "Ra"),
    Ke: getPData("Ketu", "Ke"),
    panchanga,
    meta: {
      engine: "Swiss Ephemeris WASM",
    },
  };
}
