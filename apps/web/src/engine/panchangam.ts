// ---------------------------------------------------------------------------
// Typed wrapper around the panchangam WebAssembly engine.
//
// The engine (`engine/`) is a pure calculation library compiled to WASM. This
// module is the single boundary between the frontend and that engine: it turns
// the wasm-bindgen class instances into plain, serialisable snapshots so they
// can be safely stored in React state.
// ---------------------------------------------------------------------------

import * as engine from "@engine";

export type AyanamshaMode = 0 | 1 | 2 | 3 | 5 | 7 | 8 | 27;

export const AYANAMSHAS: ReadonlyArray<{ value: AyanamshaMode; label: string }> = [
  { value: 1, label: "Lahiri (Chitrapaksha)" },
  { value: 3, label: "Raman" },
  { value: 5, label: "Krishnamurti" },
  { value: 27, label: "True Chitrapaksha" },
  { value: 0, label: "Fagan-Bradley" },
  { value: 2, label: "De Luce" },
  { value: 7, label: "Yukteshwar" },
  { value: 8, label: "J.N. Bhasin" },
];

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
  if (!Array.isArray(raw)) return [];
  return raw.map((p) => ({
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

