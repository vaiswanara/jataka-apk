import type { DetailedPlanetPosition } from "./jataka";

export const SPHUTA_RASHI_NAMES = [
  "",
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

export interface SphutaRashiInfo {
  norm: number;
  rashiNum: number;
  rashiName: string;
  degInRashi: number;
  rashiPositionStr: string;
  absLonStr: string;
  isOja: boolean;
  rashiType: string;
}

export interface NavamsaSphutaInfo {
  rashi: string;
  rashiNum: number;
  rashiDegree: number;
  rashiPositionStr: string;
  navamsa: string;
  navamsaRashiNum: number;
  navamsaNumber: number;
  navamsaType: string;
  isNavamsaOja: boolean;
  signModality: string;
  startSignName: string;
}

export interface PlanetSphutaRow {
  name: string;
  sanskrit: string;
  eng: string;
  lon: number;
  info: SphutaRashiInfo;
}

export interface SphutaCalculationResult {
  planets: PlanetSphutaRow[];
  total: number;
  totalDms: string;
  turns: number;
  adjustmentStr: string;
  sphutaLon: number;
  sphutaDms: string;
  sphutaInfo: SphutaRashiInfo;
  navamsaInfo: NavamsaSphutaInfo;
}

/** Format decimal degrees to D° MM′ SS″ or D° MM′ */
export function formatSphutaDMS(
  degFloat: number | null | undefined,
  includeSeconds = true
): string {
  if (degFloat === null || degFloat === undefined || isNaN(degFloat)) return "-";
  let totalSec = Math.round(Number(degFloat) * 3600);
  if (totalSec < 0) totalSec = (totalSec % (360 * 3600)) + 360 * 3600;

  const d = Math.floor(totalSec / 3600);
  const remSec = totalSec % 3600;
  const m = Math.floor(remSec / 60);
  const s = remSec % 60;

  if (!includeSeconds || s === 0) {
    return `${d}° ${String(m).padStart(2, "0")}′`;
  }
  return `${d}° ${String(m).padStart(2, "0")}′ ${String(s).padStart(2, "0")}″`;
}

export function getSphutaRashiInfo(absLon: number): SphutaRashiInfo {
  const norm = ((Number(absLon) % 360) + 360) % 360;
  const rashiNum = Math.floor(norm / 30) + 1; // 1 to 12
  const degInRashi = norm - (rashiNum - 1) * 30; // 0 to 30
  const rashiName = SPHUTA_RASHI_NAMES[rashiNum] || "";
  const isOja = rashiNum % 2 !== 0; // 1, 3, 5, 7, 9, 11 (Odd)
  const rashiType = isOja ? "Oja / Odd" : "Yugma / Even";

  return {
    norm,
    rashiNum,
    rashiName,
    degInRashi,
    rashiPositionStr: `${rashiName} ${formatSphutaDMS(degInRashi)}`,
    absLonStr: formatSphutaDMS(norm),
    isOja,
    rashiType,
  };
}

export function getNavamsaFromLongitude(longitude: number): NavamsaSphutaInfo {
  const norm = ((Number(longitude) % 360) + 360) % 360;
  const totalSec = Math.round(norm * 3600);
  const rashiNum = Math.floor(totalSec / 108000) + 1; // 1 to 12
  const secInRashi = totalSec % 108000;
  const degInRashi = secInRashi / 3600;
  const navamsaNumber = Math.floor(secInRashi / 12000) + 1; // 1 to 9
  const totalNavamsaIdx = Math.floor(totalSec / 12000); // 0 to 107
  const navamsaRashiNum = (totalNavamsaIdx % 12) + 1; // 1 to 12
  const navamsaRashiName = SPHUTA_RASHI_NAMES[navamsaRashiNum] || "";
  const isNavamsaOja = navamsaRashiNum % 2 !== 0;
  const navamsaType = isNavamsaOja ? "Oja / Odd" : "Yugma / Even";

  // Sign modality for educational display:
  // Chara (Movable): 1, 4, 7, 10 -> Starts from same sign
  // Sthira (Fixed): 2, 5, 8, 11 -> Starts from 9th sign
  // Dvisvabhava (Dual): 3, 6, 9, 12 -> Starts from 5th sign
  let signModality = "";
  let startSignNum = 1;
  if ([1, 4, 7, 10].includes(rashiNum)) {
    signModality = "Movable (Chara)";
    startSignNum = rashiNum;
  } else if ([2, 5, 8, 11].includes(rashiNum)) {
    signModality = "Fixed (Sthira)";
    startSignNum = ((rashiNum - 1 + 8) % 12) + 1;
  } else {
    signModality = "Dual (Dvisvabhāva)";
    startSignNum = ((rashiNum - 1 + 4) % 12) + 1;
  }
  const startSignName = SPHUTA_RASHI_NAMES[startSignNum];

  return {
    rashi: SPHUTA_RASHI_NAMES[rashiNum] || "",
    rashiNum,
    rashiDegree: degInRashi,
    rashiPositionStr: `${SPHUTA_RASHI_NAMES[rashiNum]} ${formatSphutaDMS(degInRashi)}`,
    navamsa: navamsaRashiName,
    navamsaRashiNum,
    navamsaNumber,
    navamsaType,
    isNavamsaOja,
    signModality,
    startSignName,
  };
}

function findPlanetLongitude(
  planets: DetailedPlanetPosition[] | undefined | null,
  names: string[]
): number | null {
  if (!planets || !Array.isArray(planets)) return null;
  const p = planets.find((item) =>
    names.some((n) => item.name?.toLowerCase() === n.toLowerCase())
  );
  if (!p) return null;
  return p.fullLongitude ?? null;
}

/**
 * Beeja Sphuṭa calculation for Groom / Male Horoscope
 * Formula: Sūrya (Sun) + Śukra (Venus) + Guru (Jupiter)
 */
export function calculateBeejaSphutaData(
  planets: DetailedPlanetPosition[] | undefined | null
): SphutaCalculationResult | null {
  if (!planets) return null;

  const sunLon = findPlanetLongitude(planets, ["Sun", "Su", "Surya"]);
  const venusLon = findPlanetLongitude(planets, ["Venus", "Ve", "Sk", "Sukra", "Shukra"]);
  const jupLon = findPlanetLongitude(planets, ["Jupiter", "Ju", "Gu", "Guru"]);

  if (sunLon === null || venusLon === null || jupLon === null) return null;

  const total = sunLon + venusLon + jupLon;
  const normalized = ((total % 360) + 360) % 360;
  const turns = Math.floor(total / 360);

  const sunInfo = getSphutaRashiInfo(sunLon);
  const venusInfo = getSphutaRashiInfo(venusLon);
  const jupInfo = getSphutaRashiInfo(jupLon);
  const sphutaInfo = getSphutaRashiInfo(normalized);
  const navamsaInfo = getNavamsaFromLongitude(normalized);

  return {
    planets: [
      { name: "Sun", sanskrit: "Surya", eng: "Surya", lon: sunLon, info: sunInfo },
      { name: "Venus", sanskrit: "Shukra", eng: "Shukra", lon: venusLon, info: venusInfo },
      { name: "Jupiter", sanskrit: "Guru", eng: "Guru", lon: jupLon, info: jupInfo },
    ],
    total,
    totalDms: formatSphutaDMS(total),
    turns,
    adjustmentStr:
      turns > 0
        ? `- ${turns * 360}° (${formatSphutaDMS(turns * 360)})`
        : "0° (No Adjustment)",
    sphutaLon: normalized,
    sphutaDms: formatSphutaDMS(normalized),
    sphutaInfo,
    navamsaInfo,
  };
}

/**
 * Kṣetra Sphuṭa calculation for Bride / Female Horoscope
 * Formula: Candra (Moon) + Kuja (Mars) + Guru (Jupiter)
 */
export function calculateKshetraSphutaData(
  planets: DetailedPlanetPosition[] | undefined | null
): SphutaCalculationResult | null {
  if (!planets) return null;

  const moonLon = findPlanetLongitude(planets, ["Moon", "Mo", "Ch", "Chandra"]);
  const marsLon = findPlanetLongitude(planets, ["Mars", "Ma", "Ku", "Kuja"]);
  const jupLon = findPlanetLongitude(planets, ["Jupiter", "Ju", "Gu", "Guru"]);

  if (moonLon === null || marsLon === null || jupLon === null) return null;

  const total = moonLon + marsLon + jupLon;
  const normalized = ((total % 360) + 360) % 360;
  const turns = Math.floor(total / 360);

  const moonInfo = getSphutaRashiInfo(moonLon);
  const marsInfo = getSphutaRashiInfo(marsLon);
  const jupInfo = getSphutaRashiInfo(jupLon);
  const sphutaInfo = getSphutaRashiInfo(normalized);
  const navamsaInfo = getNavamsaFromLongitude(normalized);

  return {
    planets: [
      { name: "Moon", sanskrit: "Chandra", eng: "Chandra", lon: moonLon, info: moonInfo },
      { name: "Mars", sanskrit: "Kuja", eng: "Kuja", lon: marsLon, info: marsInfo },
      { name: "Jupiter", sanskrit: "Guru", eng: "Guru", lon: jupLon, info: jupInfo },
    ],
    total,
    totalDms: formatSphutaDMS(total),
    turns,
    adjustmentStr:
      turns > 0
        ? `- ${turns * 360}° (${formatSphutaDMS(turns * 360)})`
        : "0° (No Adjustment)",
    sphutaLon: normalized,
    sphutaDms: formatSphutaDMS(normalized),
    sphutaInfo,
    navamsaInfo,
  };
}
