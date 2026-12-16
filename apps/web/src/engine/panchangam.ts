// ---------------------------------------------------------------------------
// Typed wrapper around the panchangam WebAssembly engine.
//
// The engine (`engine/`) is a pure calculation library compiled to WASM. This
// module is the single boundary between the frontend and that engine: it turns
// the wasm-bindgen class instances into plain, serialisable snapshots so they
// can be safely stored in React state.
// ---------------------------------------------------------------------------

import * as engine from "@engine";

import type { AyanamshaMode } from "./ayanamsha";

export { AYANAMSHAS, type AyanamshaMode } from "./ayanamsha";

export interface PlanetRow {
  id: number;
  name: string;
  longitude: number;
  latitude: number;
  distance: number;
  speed: number;
  isRetrograde: boolean;
  isCombust: boolean;
  dignity: string;
}

export interface MuhuratRow {
  name: string;
  start: number;
  end: number;
}

export interface AngaRow {
  index: number;
  name: string;
  end?: number;
}

export interface PanchangSnapshot {
  sunrise: number;
  sunset: number;
  vara: string;
  ascendant: number;
  mc: number;
  ayanamsha: number;
  tithi: AngaRow;
  nakshatra: AngaRow;
  yoga: AngaRow;
  karana: AngaRow;
  muhurats: MuhuratRow[];
  planets: PlanetRow[];
}

export interface DashaSnapshot {
  mahadasha: string;
  antardasha: string;
  pratyantardasha: string;
  mahadashaEnd: number;
  antardashaEnd: number;
  pratyantardashaEnd: number;
  nakshatra: string;
  pada: number;
}

function finiteOrUndefined(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

// The engine's `planets` payload is a plain array of serde-serialised objects.
function toPlanetRows(raw: unknown): PlanetRow[] {
  if (!Array.isArray(raw) || raw.length !== 9) {
    throw new Error("Planetary positions are unavailable for this date.");
  }
  const rows = raw.map((p) => ({
    id: Number(p.id),
    name: String(p.name),
    longitude: Number(p.longitude),
    latitude: Number(p.latitude),
    distance: Number(p.distance),
    speed: Number(p.speed),
    isRetrograde: Boolean(p.is_retrograde),
    isCombust: Boolean(p.is_combust),
    dignity: String(p.dignity),
  }));
  // The older browser WASM returns a zero-distance row on ephemeris errors.
  if (rows.some((p) => ![p.longitude, p.latitude, p.distance, p.speed].every(Number.isFinite) || p.distance <= 0)) {
    throw new Error("Planetary positions are unavailable for this date.");
  }
  return rows;
}

/** Sunrise in epoch milliseconds, using the same calculation as Daily Panchanga. */
export function computeSunrise(
  year: number, month: number, day: number, latitude: number, longitude: number, altitude: number,
): number {
  const location = new engine.Location(latitude, longitude, altitude);
  try {
    return engine.calculate_sunrise(year, month, day, location);
  } finally {
    location.free();
  }
}

/** Sunset in epoch milliseconds, using the same calculation as Daily Panchanga. */
export function computeSunset(
  year: number, month: number, day: number, latitude: number, longitude: number, altitude: number,
): number {
  const location = new engine.Location(latitude, longitude, altitude);
  try {
    return engine.calculate_sunset(year, month, day, location);
  } finally {
    location.free();
  }
}

/** Compute the complete daily Panchangam for a date and location. */
export function computePanchang(
  year: number,
  month: number,
  day: number,
  latitude: number,
  longitude: number,
  altitude: number,
  ayanamsha: AyanamshaMode,
): PanchangSnapshot {
  const location = new engine.Location(latitude, longitude, altitude);
  const panchang = engine.calculate_daily_panchang(
    year,
    month,
    day,
    location,
    ayanamsha,
  );

  try {
    const m = panchang.muhurats;
    const muhurats: MuhuratRow[] = [
      m.rahu_kalam,
      m.yamaganda,
      m.gulika,
      m.brahma_muhurta,
      m.abhijit_muhurta,
    ].map((x) => ({ name: x.name, start: x.start, end: x.end }));

    return {
      sunrise: panchang.sunrise,
      sunset: panchang.sunset,
      vara: panchang.vara_name,
      ascendant: panchang.ascendant,
      mc: panchang.mc,
      ayanamsha: panchang.ayanamsha_value,
      tithi: {
        index: panchang.tithi_index,
        name: panchang.tithi_name,
        end: finiteOrUndefined(panchang.tithi_end_time),
      },
      nakshatra: {
        index: panchang.nakshatra_index,
        name: panchang.nakshatra_name,
        end: finiteOrUndefined(panchang.nakshatra_end_time),
      },
      yoga: {
        index: panchang.yoga_index,
        name: panchang.yoga_name,
        end: finiteOrUndefined(panchang.yoga_end_time),
      },
      karana: {
        index: panchang.karana_index,
        name: panchang.karana_name,
        end: finiteOrUndefined(panchang.karana_end_time),
      },
      muhurats,
      planets: toPlanetRows(panchang.planets),
    };
  } finally {
    panchang.free();
    location.free();
  }
}

/** Sidereal planetary positions for a Julian Day. */
export function computePlanets(jd: number, ayanamsha: AyanamshaMode): PlanetRow[] {
  return toPlanetRows(engine.calculate_planets(jd, ayanamsha));
}

/** Geocentric ecliptic positions in the equinox of date, distances in AU. */
export function computeTropicalLuminaries(jd: number) {
  const [sun, moon] = computePlanets(jd, 1);
  const ayanamsha = engine.get_ayanamsha(1, jd);
  return {
    sun: { ...sun, longitude: sun.longitude + ayanamsha },
    moon: { ...moon, longitude: moon.longitude + ayanamsha },
  };
}

/** Vimshottari Dasha for a birth moment. */
export function computeVimshottari(
  moonLongitude: number,
  birthMs: number,
  nowMs: number,
): DashaSnapshot {
  const d = engine.calculate_vimshottari(moonLongitude, birthMs, nowMs);
  try {
    return {
      mahadasha: d.mahadasha,
      antardasha: d.antardasha,
      pratyantardasha: d.pratyantardasha,
      mahadashaEnd: d.mahadasha_end_date,
      antardashaEnd: d.antardasha_end_date,
      pratyantardashaEnd: d.pratyantardasha_end_date,
      nakshatra: d.nakshatra_name,
      pada: d.nakshatra_pada,
    };
  } finally {
    d.free();
  }
}

/** Ascendant + house cusps (defaults to Placidus 'P'). */
export function computeHouses(
  jd: number,
  latitude: number,
  longitude: number,
  houseSystem: string,
  ayanamsha: AyanamshaMode,
): { ascendant: number; mc: number; cusps: number[] } {
  const h = engine.calculate_houses(jd, latitude, longitude, houseSystem, ayanamsha);
  try {
    return { ascendant: h.ascendant, mc: h.mc, cusps: Array.from(h.cusps) };
  } finally {
    h.free();
  }
}

/** Julian Day (Gregorian calendar) for a UT hour. */
export function julianDay(
  year: number,
  month: number,
  day: number,
  hourUt: number,
): number {
  return engine.p_julday(year, month, day, hourUt, 1);
}

/** Engine / Swiss Ephemeris version strings. */
export function engineInfo(): { version: string; swisseph: string } {
  return {
    version: engine.get_version(),
    swisseph: engine.get_swisseph_version(),
  };
}

export interface BirthPanchanga {
  tithi: { name: string; index: number; paksha: "Shukla" | "Krishna"; displayName: string };
  vara: { name: string; index: number; displayName: string };
  nakshatra: { name: string; index: number; pada: number; displayName: string };
  yoga: { name: string; index: number };
  karana: { name: string; index: number };
}

/** Compute the 5 core Panchanga Angas for birth moment Julian Day. */
export function computeBirthPanchanga(jd: number, ayanamsha: AyanamshaMode): BirthPanchanga {
  const t = engine.calculate_tithi(jd);
  const v = engine.calculate_vara(jd);
  const n = engine.calculate_nakshatra(jd, ayanamsha);
  const y = engine.calculate_yoga(jd, ayanamsha);
  const k = engine.calculate_karana(jd);

  try {
    const paksha = t.index <= 15 ? "Shukla" : "Krishna";
    const varaNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const varaDisplayName = varaNames[v.index % 7];

    return {
      tithi: {
        name: t.name,
        index: t.index,
        paksha,
        displayName: `${paksha} ${t.name}`,
      },
      vara: {
        name: v.name,
        index: v.index,
        displayName: varaDisplayName,
      },
      nakshatra: {
        name: n.name,
        index: n.index,
        pada: n.pada,
        displayName: `${n.name} (Pada ${n.pada})`,
      },
      yoga: {
        name: y.name,
        index: y.index,
      },
      karana: {
        name: k.name,
        index: k.index,
      },
    };
  } finally {
    t.free();
    v.free();
    n.free();
    y.free();
    k.free();
  }
}

export interface ShadbalaPlanetRow {
  id: number;
  name: string;
  shortName: string;
  teluguName: string;
  sthanaBala: number;
  digBala: number;
  kalaBala: number;
  chestaBala: number;
  naisargikaBala: number;
  drikBala: number;
  totalVirupas: number;
  totalRupas: number;
  requiredRupas: number;
  ratio: number;
  strengthPercent: number;
  isStrong: boolean;
  rank: number;
}

export interface PlanetBav {
  planetId: number;
  name: string;
  shortName: string;
  teluguName: string;
  bindus: number[];
  prastara: number[];
  total: number;
}

export interface AshtakavargaData {
  sarvashtakavarga: {
    name: string;
    shortName: string;
    bindus: number[];
    total: number;
  };
  bav: PlanetBav[];
}

const REQUIRED_RUPAS: Record<number, number> = {
  0: 6.5, // Sun
  1: 6.0, // Moon
  2: 5.0, // Mars
  3: 7.0, // Mercury
  4: 6.5, // Jupiter
  5: 5.5, // Venus
  6: 5.0, // Saturn
};

const SHADBALA_PLANETS_META = [
  { id: 0, name: "Sun", shortName: "Su", teluguName: "సూర్యుడు", key: "sun" as const },
  { id: 1, name: "Moon", shortName: "Ch", teluguName: "చంద్రుడు", key: "moon" as const },
  { id: 2, name: "Mars", shortName: "Ku", teluguName: "కుజుడు", key: "mars" as const },
  { id: 3, name: "Mercury", shortName: "Bu", teluguName: "బుధుడు", key: "mercury" as const },
  { id: 4, name: "Jupiter", shortName: "Gu", teluguName: "గురుడు", key: "jupiter" as const },
  { id: 5, name: "Venus", shortName: "Sk", teluguName: "శుక్రుడు", key: "venus" as const },
  { id: 6, name: "Saturn", shortName: "Sa", teluguName: "శని", key: "saturn" as const },
];

/** Compute Shadbala (6-fold planetary strengths) for Sun..Saturn */
export function computeShadbala(
  jd: number,
  ascendant: number,
  planets: PlanetRow[],
): ShadbalaPlanetRow[] {
  const planetInputs = SHADBALA_PLANETS_META.map((meta) => {
    const p = planets.find((x) => x.id === meta.id);
    return {
      id: meta.id,
      longitude: p ? p.longitude : 0,
      speed: p ? p.speed : 1.0,
    };
  });

  const profile = engine.calculate_full_shadbala(planetInputs, jd, ascendant);
  try {
    const rows: ShadbalaPlanetRow[] = SHADBALA_PLANETS_META.map((meta) => {
      const res = (profile as any)[meta.key];
      try {
        const req = REQUIRED_RUPAS[meta.id] || 5.0;
        const totalRupas = res.total_rupas;
        const ratio = totalRupas / req;
        return {
          id: meta.id,
          name: meta.name,
          shortName: meta.shortName,
          teluguName: meta.teluguName,
          sthanaBala: Math.round(res.sthana_bala * 10) / 10,
          digBala: Math.round(res.dig_bala * 10) / 10,
          kalaBala: Math.round(res.kala_bala * 10) / 10,
          chestaBala: Math.round(res.chesta_bala * 10) / 10,
          naisargikaBala: Math.round(res.naisargika_bala * 10) / 10,
          drikBala: Math.round(res.drik_bala * 10) / 10,
          totalVirupas: Math.round((totalRupas * 60) * 10) / 10,
          totalRupas: Math.round(totalRupas * 100) / 100,
          requiredRupas: req,
          ratio: Math.round(ratio * 100) / 100,
          strengthPercent: Math.round(ratio * 100),
          isStrong: ratio >= 1.0,
          rank: 0,
        };
      } finally {
        if (typeof res?.free === "function") {
          res.free();
        }
      }
    });

    // Sort to determine ranks
    const sorted = [...rows].sort((a, b) => b.ratio - a.ratio);
    sorted.forEach((row, i) => {
      row.rank = i + 1;
    });

    return rows;
  } finally {
    profile.free();
  }
}

/** Compute Bhinnashtakavarga (7 planets) and Sarvashtakavarga (SAV) */
export function computeAshtakavarga(
  ascendant: number,
  planets: PlanetRow[],
): AshtakavargaData {
  const planetInputs = SHADBALA_PLANETS_META.map((meta) => {
    const p = planets.find((x) => x.id === meta.id);
    return {
      id: meta.id,
      longitude: p ? p.longitude : 0,
      speed: p ? p.speed : 1.0,
    };
  });

  // Sarvashtakavarga
  const sav = engine.calculate_ashtakavarga(planetInputs, ascendant);
  let savBindus: number[] = [];
  let savTotal = 0;
  try {
    savBindus = Array.from(sav.totals);
    savTotal = savBindus.reduce((a, b) => a + b, 0);
  } finally {
    sav.free();
  }

  // Bhinnashtakavarga for each of the 7 planets
  const bavList: PlanetBav[] = SHADBALA_PLANETS_META.map((meta) => {
    const prastara = engine.calculate_prastara_ashtakavarga(meta.id, planetInputs, ascendant);
    try {
      const grid = Array.from(prastara.grid);
      const bindus: number[] = [];
      let total = 0;
      for (let s = 0; s < 12; s++) {
        let sum = 0;
        for (let r = 0; r < 8; r++) {
          sum += grid[r * 12 + s];
        }
        bindus.push(sum);
        total += sum;
      }
      return {
        planetId: meta.id,
        name: meta.name,
        shortName: meta.shortName,
        teluguName: meta.teluguName,
        bindus,
        prastara: grid,
        total,
      };
    } finally {
      prastara.free();
    }
  });

  return {
    sarvashtakavarga: {
      name: "Sarvashtakavarga",
      shortName: "Sarva",
      bindus: savBindus,
      total: savTotal,
    },
    bav: bavList,
  };
}

export interface VargaPositionResult {
  sign: number;
  rasiIndex: number;
  longitude: number;
  fullLongitude: number;
}

/**
 * Compute divisional chart (varga) position for a sidereal longitude.
 * vargaVal: 1 (D1), 2 (D2), 3 (D3), 4 (D4), 7 (D7), 9 (D9), 10 (D10),
 * 12 (D12), 16 (D16), 20 (D20), 24 (D24), 27 (D27), 30 (D30), 40 (D40), 45 (D45), 60 (D60)
 */
export function computeVargaPosition(
  longitude: number,
  vargaVal: number,
): VargaPositionResult {
  const pos = engine.calculate_varga(longitude, vargaVal, undefined);
  try {
    return {
      sign: pos.sign,
      rasiIndex: pos.sign - 1, // 0-based rasi index: 0 = Mesha, ..., 11 = Meena
      longitude: pos.longitude,
      fullLongitude: pos.full_longitude,
    };
  } finally {
    pos.free();
  }
}


