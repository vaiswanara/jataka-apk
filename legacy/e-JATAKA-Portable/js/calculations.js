// =========================================================================
// e-JATAKA Astro Suite - Core Astronomical & Astrological Calculations
// =========================================================================

import * as panchangam from "panchangam";
import { NAKSHATRAS, PLANET_ABBR, AK_NAKSHATRAS, AMSHA_NADI_TABLE } from "./constants.js";

// Format degrees into degrees, minutes, seconds string (e.g. 15° 24' 36")
export function formatDMS(degFloat) {
  if (typeof degFloat !== "number" || isNaN(degFloat)) return "--";
  const d = Math.floor(degFloat);
  const mFloat = (degFloat - d) * 60;
  const m = Math.floor(mFloat);
  const s = Math.floor((mFloat - m) * 60);
  return `${d}° ${String(m).padStart(2, '0')}' ${String(s).padStart(2, '0')}"`;
}

// Format degrees into short string (e.g. 15°24')
export function formatShortDeg(degFloat) {
  if (typeof degFloat !== "number" || isNaN(degFloat)) return "";
  const d = Math.floor(degFloat);
  const m = Math.floor((degFloat - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}'`;
}

// Compute Navamsha (D9) sign from longitude (0-360) -> 0..11
export function getNavamshaRasiIndex(longitude) {
  const navSpan = 30.0 / 9.0; // 3°20'
  const totalNavIndex = Math.floor(longitude / navSpan);
  return totalNavIndex % 12;
}

// Get Nakshatra info from longitude (0-360)
export function getNakshatraInfo(longitude) {
  const nakSpan = 360.0 / 27.0; // 13°20'
  const index = Math.floor(longitude / nakSpan) % 27;
  const rem = longitude % nakSpan;
  const pada = Math.floor(rem / (nakSpan / 4)) + 1;
  const nak = NAKSHATRAS[index];
  return {
    index,
    name: nak.name,
    lord: nak.lord,
    pada,
    fractionRemaining: (nakSpan - rem) / nakSpan
  };
}

// Lookup Amsha Nadi classification from 108 Nakshatra Padas table
export function getAmshaNadi(nak, pada) {
  const p = parseInt(pada, 10) || 1;
  const safePada = Math.min(Math.max(p, 1), 4);
  if (typeof nak === "number" && nak >= 0 && nak < 27) {
    return AMSHA_NADI_TABLE[nak][safePada - 1] || "";
  }
  if (typeof nak === "string") {
    const clean = nak.trim().toLowerCase().replace(/[\s\-_]/g, "").replace(/oo/g, "u");
    const foundIdx = AK_NAKSHATRAS.findIndex(n => {
      const nClean = n.name.toLowerCase().replace(/[\s\-_]/g, "").replace(/oo/g, "u");
      return nClean === clean;
    });
    if (foundIdx >= 0) {
      return AMSHA_NADI_TABLE[foundIdx][safePada - 1] || "";
    }
  }
  return "";
}

// Helper to determine Moon's D9 Navamsha sign index (0..11) for Amsha Maitri
export function getD9MoonSignIndex(personData) {
  if (personData && personData.calcResult && typeof personData.calcResult.moonLong === "number") {
    return getNavamshaRasiIndex(personData.calcResult.moonLong);
  }
  const nakIdx = (personData && typeof personData.nakIndex === "number") ? personData.nakIndex : 0;
  const pada = (personData && typeof personData.pada === "number") ? personData.pada : 1;
  return ((nakIdx * 4) + (pada - 1)) % 12;
}

// Core Horoscope Calculation Routine
export function calculateHoroscope(params) {
  const { name, gender, dateStr, timeStr, lat, lon, alt, tzOffset, ayanamshaMode, houseSys } = params;

  const [year, month, day] = dateStr.split("-").map(Number);
  const timeParts = timeStr.split(":").map(Number);
  const hh = timeParts[0] || 0;
  const mm = timeParts[1] || 0;
  const ss = timeParts[2] || 0;

  const localDecimalHour = hh + mm / 60.0 + ss / 3600.0;
  let utHour = localDecimalHour - tzOffset;
  let dayOffset = 0;
  if (utHour < 0) {
    utHour += 24.0;
    dayOffset = -1;
  } else if (utHour >= 24.0) {
    utHour -= 24.0;
    dayOffset = 1;
  }

  // Calculate Julian Day
  const jd = panchangam.p_julday(year, month, day + dayOffset, utHour, 1);

  // Lagna & House Cusps
  const houses = panchangam.calculate_houses(jd, lat, lon, houseSys || "W", ayanamshaMode || 1);
  const lagnaLong = houses.ascendant;
  const lagnaRasi = Math.floor(lagnaLong / 30);
  const lagnaDeg = lagnaLong % 30;

  // Planets
  const rawPlanets = panchangam.calculate_planets(jd, ayanamshaMode || 1);
  const planetsList = [];
  let moonLong = 0;

  if (Array.isArray(rawPlanets)) {
    rawPlanets.forEach(p => {
      const long = p.longitude;
      const rasiIdx = Math.floor(long / 30);
      const degInRasi = long % 30;
      const nakInfo = getNakshatraInfo(long);
      const navRasi = getNavamshaRasiIndex(long);

      if (p.name.toLowerCase() === "moon") {
        moonLong = long;
      }

      const lowerName = p.name.toLowerCase();
      const abbr = PLANET_ABBR[lowerName] || p.name.slice(0, 2);

      // Retrograde and Combustion logic
      const isNode = (lowerName === "rahu" || lowerName === "ketu");
      const isRetro = !isNode && Boolean(p.is_retrograde || p.speed < 0);
      const isComb = !isNode && Boolean(p.is_combust);

      let stateTag = "";
      if (isRetro && isComb) {
        stateTag = "RC";
      } else if (isRetro) {
        stateTag = "R";
      } else if (isComb) {
        stateTag = "C";
      }

      planetsList.push({
        name: p.name,
        abbr,
        longitude: long,
        rasiIndex: rasiIdx,
        degInRasi,
        dignity: p.dignity || "Neutral",
        nakshatra: nakInfo.name,
        pada: nakInfo.pada,
        nakLord: nakInfo.lord,
        navamshaRasi: navRasi,
        isNode,
        isRetro,
        isComb,
        stateTag
      });
    });
  }

  // Vimshottari Dasha
  const birthDateObj = new Date(Date.UTC(year, month - 1, day, hh, mm, ss));
  const birthMs = birthDateObj.getTime();
  const currentMs = Date.now();

  let dasha = null;
  try {
    dasha = panchangam.calculate_vimshottari(moonLong, birthMs, currentMs);
  } catch (err) {
    console.warn("Dasha notice:", err);
  }

  // Birth Panchangam
  const loc = new panchangam.Location(lat, lon, alt || 500);
  let panchangData = null;
  try {
    panchangData = panchangam.calculate_daily_panchang(year, month, day, loc, ayanamshaMode || 1);
  } catch (e) {
    console.warn("Panchanga notice:", e);
  } finally {
    loc.free();
  }

  return {
    params,
    jd,
    lagnaLong,
    lagnaRasi,
    lagnaDeg,
    d9LagnaRasi: getNavamshaRasiIndex(lagnaLong),
    planetsList,
    houses,
    dasha,
    moonLong,
    panchangData,
    birthMs,
    rawPlanets
  };
}


export function formatTime12(dateOrMs) {
  if (!dateOrMs) return "--";
  const d = new Date(dateOrMs);
  if (isNaN(d.getTime())) return "--";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });
}

// Calculate chronological age in completed solar years from YYYY-MM-DD
export function calculateAge(dateStr) {
  if (!dateStr) return null;
  const parts = dateStr.split("-").map(Number);
  if (parts.length < 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) return null;
  const [bYear, bMonth, bDay] = parts;
  const today = new Date();
  let age = today.getFullYear() - bYear;
  const m = (today.getMonth() + 1) - bMonth;
  if (m < 0 || (m === 0 && today.getDate() < bDay)) {
    age--;
  }
  return age >= 0 ? age : null;
}

