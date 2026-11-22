import gocharaDataRaw from "../data/gocharaPhala.json";
import { type DetailedPlanetPosition, type JatakaCalculationResult, computeVimshottariDashaTree } from "./jataka";

export interface GocharaPhalaRow {
  planet: string; // Surya, Chandra, etc.
  house: number; // 1 to 12
  sanskrit: string;
  english: string;
  telugu: string;
  kannada: string;
}

// Clean and normalize the raw json
export const GOCHARA_PHALA_DATA: GocharaPhalaRow[] = (gocharaDataRaw as Record<string, unknown>[]).map((item) => {
  const grahaKey = Object.keys(item).find((k) => k.replace(/^\uFEFF/, "").trim().toLowerCase() === "graha") || "Graha";
  return {
    planet: String(item[grahaKey] || "").trim(),
    house: Number(item["Gochara"] || 0),
    sanskrit: String(item["sanskrit"] || "").trim(),
    english: String(item["english"] || "").trim(),
    telugu: String(item["telugu"] || "").trim(),
    kannada: String(item["kannada"] || "").trim(),
  };
}).filter((row) => Boolean(row.planet && row.house));

export const PLANETS_LIST = [
  "Sun",
  "Moon",
  "Mars",
  "Mercury",
  "Jupiter",
  "Venus",
  "Saturn",
  "Rahu",
  "Ketu",
] as const;

export type PlanetId = typeof PLANETS_LIST[number];

export const PLANET_DISPLAY_NAMES: Record<PlanetId, { name: string; sanskrit: string; abbr: string }> = {
  Sun: { name: "Surya", sanskrit: "Surya", abbr: "Su" },
  Moon: { name: "Chandra", sanskrit: "Chandra", abbr: "Ch" },
  Mars: { name: "Kuja", sanskrit: "Kuja", abbr: "Ku" },
  Mercury: { name: "Budha", sanskrit: "Budha", abbr: "Bu" },
  Jupiter: { name: "Guru", sanskrit: "Guru", abbr: "Gu" },
  Venus: { name: "Sukra", sanskrit: "Sukra", abbr: "Sk" },
  Saturn: { name: "Shani", sanskrit: "Shani", abbr: "Sa" },
  Rahu: { name: "Rahu", sanskrit: "Rahu", abbr: "Ra" },
  Ketu: { name: "Ketu", sanskrit: "Ketu", abbr: "Ke" },
};

// 0-based Rasi Lords (0 = Mesha, ..., 11 = Meena)
export const RASI_LORDS: Record<number, PlanetId> = {
  0: "Mars",      // Mesha
  1: "Venus",     // Vrishabha
  2: "Mercury",   // Mithuna
  3: "Moon",      // Karkataka
  4: "Sun",       // Simha
  5: "Mercury",   // Kanya
  6: "Venus",     // Tula
  7: "Mars",      // Vrischika
  8: "Jupiter",   // Dhanus
  9: "Saturn",    // Makara
  10: "Saturn",   // Kumbha
  11: "Jupiter",  // Meena
};

/** Get ordinal suffix e.g. 1st, 2nd, 3rd, 4th */
export function formatOrdinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  const rem10 = n % 10;
  if (rem10 === 1) return `${n}st`;
  if (rem10 === 2) return `${n}nd`;
  if (rem10 === 3) return `${n}rd`;
  return `${n}th`;
}

/** Get house lordships for a planet based on Lagna Rasi (0-11) as plain numbers */
export function getLordships(planetId: PlanetId, lagnaRasiIndex: number): string {
  if (planetId === "Rahu" || planetId === "Ketu") return "-";
  const ownedHouses: number[] = [];
  for (let r = 0; r < 12; r++) {
    if (RASI_LORDS[r] === planetId) {
      const houseNum = ((r - lagnaRasiIndex + 12) % 12) + 1;
      ownedHouses.push(houseNum);
    }
  }
  if (ownedHouses.length === 0) return "-";
  return ownedHouses.sort((a, b) => a - b).join(", ");
}

/** Classical Auspicious (Shubha) houses from Natal Moon */
export const STD_SHUBHA_HOUSES: Record<PlanetId, number[]> = {
  Sun: [3, 6, 10, 11],
  Moon: [1, 3, 6, 7, 10, 11],
  Mars: [3, 6, 11],
  Mercury: [2, 4, 6, 8, 10, 11],
  Jupiter: [2, 5, 7, 9, 11],
  Venus: [1, 2, 3, 4, 5, 8, 9, 11, 12],
  Saturn: [3, 6, 11],
  Rahu: [3, 6, 11],
  Ketu: [3, 6, 11],
};

/** Vedha (Obstruction) pairs: auspicious house -> obstructive house */
export const VEDHA_MAP: Record<PlanetId, Record<number, number>> = {
  Sun: { 3: 9, 6: 12, 10: 4, 11: 5 },
  Moon: { 1: 5, 3: 9, 6: 12, 7: 2, 10: 4, 11: 8 },
  Mars: { 3: 12, 6: 9, 11: 5 },
  Mercury: { 2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12 },
  Jupiter: { 2: 12, 5: 4, 7: 3, 9: 10, 11: 8 },
  Venus: { 1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 11: 6, 12: 3 },
  Saturn: { 3: 12, 6: 9, 11: 5 },
  Rahu: { 3: 12, 6: 9, 11: 5 },
  Ketu: { 3: 12, 6: 9, 11: 5 },
};

// Reverse mapping for Vama Vedha (inauspicious house blocked by counter house)
export const VAMA_VEDHA_MAP: Record<PlanetId, Record<number, number>> = (() => {
  const result: Record<PlanetId, Record<number, number>> = {} as Record<PlanetId, Record<number, number>>;
  for (const p of PLANETS_LIST) {
    result[p] = {};
    const map = VEDHA_MAP[p] || {};
    for (const [goodH, obsH] of Object.entries(map)) {
      result[p][obsH] = Number(goodH);
    }
  }
  return result;
})();

// Father-Son exception: Sun & Saturn, Moon & Mercury do not cause mutual Vedha
export const VEDHA_EXCEPTIONS: Partial<Record<PlanetId, PlanetId[]>> = {
  Sun: ["Saturn"],
  Saturn: ["Sun"],
  Moon: ["Mercury"],
  Mercury: ["Moon"],
};

export interface VedhaResult {
  hasVedha: boolean;
  isVama: boolean;
  obstructingPlanets: string[];
  text: string;
}

export type TransitRashiMap = Readonly<Partial<Record<PlanetId, number>>>;

export function traceVedha(
  planetId: PlanetId,
  transitHouseFromMoon: number,
  transitPlanetsMap: TransitRashiMap,
  natalMoonRasiIndex: number,
) {
  const forwardHouse = VEDHA_MAP[planetId]?.[transitHouseFromMoon];
  const pairedHouse = forwardHouse ?? VAMA_VEDHA_MAP[planetId]?.[transitHouseFromMoon];
  const isVamaPair = forwardHouse === undefined && pairedHouse !== undefined;
  const pairedRashi = pairedHouse === undefined ? undefined : (natalMoonRasiIndex + pairedHouse - 1) % 12;
  const exceptions = VEDHA_EXCEPTIONS[planetId] || [];
  const eligible: PlanetId[] = [];
  const excluded: PlanetId[] = [];
  for (const [p, rasi] of Object.entries(transitPlanetsMap) as [PlanetId, number][]) {
    if (pairedRashi === undefined || rasi !== pairedRashi || p === planetId) continue;
    (exceptions.includes(p) ? excluded : eligible).push(p);
  }
  const obstructingPlanets = eligible.map((id) => PLANET_DISPLAY_NAMES[id].sanskrit);
  const hasVedha = obstructingPlanets.length > 0;
  const isVama = hasVedha && isVamaPair;
  const result: VedhaResult = {
    hasVedha, isVama, obstructingPlanets,
    text: hasVedha ? `${isVama ? "Vama Vedha" : "Vedha"} by ${obstructingPlanets.join(", ")}` : "-",
  };
  return { pairedHouse, pairedRashi, isVamaPair, eligible, excluded, result };
}

export function calculateVedha(
  planetId: PlanetId,
  transitHouseFromMoon: number,
  transitPlanetsMap: TransitRashiMap,
  natalMoonRasiIndex: number,
): VedhaResult {
  return traceVedha(planetId, transitHouseFromMoon, transitPlanetsMap, natalMoonRasiIndex).result;
}

export function getPhalaDescription(planetId: PlanetId, houseFromMoon: number): string {
  const sanskritName = PLANET_DISPLAY_NAMES[planetId].sanskrit;
  const match = GOCHARA_PHALA_DATA.find(
    (row) => row.planet.toLowerCase() === sanskritName.toLowerCase() && row.house === houseFromMoon,
  );
  return match?.english || `Results for ${PLANET_DISPLAY_NAMES[planetId].name} in ${formatOrdinal(houseFromMoon)} house from natal Moon.`;
}

export interface TransitRowData {
  planetId: PlanetId;
  name: string;
  sanskrit: string;
  abbr: string;
  lordship: string;
  natalPos: string;
  transitPos: string;
  transitHouseNumber: number;
  bavBindus: number | "-";
  status: "Shubham" | "Ashubham";
  vedha: VedhaResult;
  phala: string;
}

export interface SpecialTransitAlert {
  type: "sade_sati" | "ashtama_shani" | "ardhastama_shani" | "guru_balam";
  isPositive: boolean;
  title: string;
  message: string;
}

export function calculateTransitTableData(params: {
  natalResult: JatakaCalculationResult;
  transitPlanets: DetailedPlanetPosition[];
}): { rows: TransitRowData[]; alerts: SpecialTransitAlert[] } {
  const { natalResult, transitPlanets } = params;
  const lagnaRasi = natalResult.ascendant.rasiIndex;
  const natalMoon = natalResult.moonPosition;
  const natalMoonRasi = natalMoon.rasiIndex;

  // Build quick map of transit planet positions (0-based rasi)
  const transitPlanetsMap: Record<PlanetId, number> = {} as Record<PlanetId, number>;
  for (const p of transitPlanets) {
    const matchedKey = PLANETS_LIST.find((pl) => pl.toLowerCase() === p.name.toLowerCase());
    if (matchedKey) {
      transitPlanetsMap[matchedKey] = p.rasiIndex;
    }
  }

  // Alerts
  const alerts: SpecialTransitAlert[] = [];
  const saturnTransitRasi = transitPlanetsMap["Saturn"];
  if (saturnTransitRasi !== undefined) {
    const stHouse = ((saturnTransitRasi - natalMoonRasi + 12) % 12) + 1;
    if (stHouse === 12) {
      alerts.push({
        type: "sade_sati",
        isPositive: false,
        title: "Sade Sati Active (Rising Phase)",
        message: `Saturn is transiting the 12th House from Natal Moon (${formatOrdinal(stHouse)} House). This marks the initial 2.5-year phase of Sade Sati (Elinaati Shani).`,
      });
    } else if (stHouse === 1) {
      alerts.push({
        type: "sade_sati",
        isPositive: false,
        title: "Sade Sati Active (Peak Phase / Janma Shani)",
        message: `Saturn is transiting your Janma Rashi (Natal Moon sign). This is the peak central 2.5-year phase of Sade Sati.`,
      });
    } else if (stHouse === 2) {
      alerts.push({
        type: "sade_sati",
        isPositive: false,
        title: "Sade Sati Active (Setting Phase)",
        message: `Saturn is transiting the 2nd House from Natal Moon. This is the concluding 2.5-year phase of Sade Sati.`,
      });
    } else if (stHouse === 8) {
      alerts.push({
        type: "ashtama_shani",
        isPositive: false,
        title: "Ashtama Shani Active",
        message: `Saturn is transiting the 8th House from Natal Moon. Requires extra patience and care with health and finances.`,
      });
    } else if (stHouse === 4) {
      alerts.push({
        type: "ardhastama_shani",
        isPositive: false,
        title: "Ardhastama Shani Active",
        message: `Saturn is transiting the 4th House (Sukha Sthana) from Natal Moon. Caution in domestic peace and vehicle travels.`,
      });
    }
  }

  const jupiterTransitRasi = transitPlanetsMap["Jupiter"];
  if (jupiterTransitRasi !== undefined) {
    const gtHouse = ((jupiterTransitRasi - natalMoonRasi + 12) % 12) + 1;
    if ([2, 5, 7, 9, 11].includes(gtHouse)) {
      alerts.push({
        type: "guru_balam",
        isPositive: true,
        title: "Guru Balam Present",
        message: `Jupiter is transiting the ${formatOrdinal(gtHouse)} House from Natal Moon. Auspicious transit blessing favorable endeavors, ceremonies, and good fortune!`,
      });
    }
  }

  // Rows for all 9 planets
  const rows: TransitRowData[] = PLANETS_LIST.map((planetId) => {
    const disp = PLANET_DISPLAY_NAMES[planetId];
    const lordship = getLordships(planetId, lagnaRasi);

    const natalP = natalResult.planets.find((p) => p.name.toLowerCase() === planetId.toLowerCase());
    const nRasi = natalP ? natalP.rasiIndex : (planetId === "Sun" ? natalResult.planets[0]?.rasiIndex : 0);
    const nPos = nRasi !== undefined ? String(((nRasi - lagnaRasi + 12) % 12) + 1) : "-";

    const tRasi = transitPlanetsMap[planetId];
    const tHouse = tRasi !== undefined ? ((tRasi - natalMoonRasi + 12) % 12) + 1 : 1;
    const tPos = String(tHouse);

    // BAV Bindus
    let bavBindus: number | "-" = "-";
    if (planetId !== "Rahu" && planetId !== "Ketu" && tRasi !== undefined) {
      const pBav = natalResult.ashtakavarga?.bav?.find(
        (b) => b.name.toLowerCase() === planetId.toLowerCase() || b.shortName.toLowerCase() === disp.abbr.toLowerCase(),
      );
      if (pBav && pBav.bindus && pBav.bindus[tRasi] !== undefined) {
        bavBindus = pBav.bindus[tRasi];
      }
    }

    // Status
    const isShubha = STD_SHUBHA_HOUSES[planetId]?.includes(tHouse) ?? false;
    const status: "Shubham" | "Ashubham" = isShubha ? "Shubham" : "Ashubham";

    // Vedha
    const vedha = calculateVedha(planetId, tHouse, transitPlanetsMap, natalMoonRasi);

    // Phala
    const phala = getPhalaDescription(planetId, tHouse);

    return {
      planetId,
      name: disp.name,
      sanskrit: disp.sanskrit,
      abbr: disp.abbr,
      lordship,
      natalPos: nPos,
      transitPos: tPos,
      transitHouseNumber: tHouse,
      bavBindus,
      status,
      vedha,
      phala,
    };
  });

  return { rows, alerts };
}

// Double Transit (Marriage Yoga) Analysis
export interface DoubleTransitRow {
  label: string;
  description: string;
  guru: boolean;
  shani: boolean;
}

export function calculateDoubleTransit(params: {
  natalResult: JatakaCalculationResult;
  transitPlanets: DetailedPlanetPosition[];
}): DoubleTransitRow[] {
  const { natalResult, transitPlanets } = params;
  const lagna = natalResult.ascendant.rasiIndex;
  const janmaRashi = natalResult.moonPosition.rasiIndex;

  const guru = transitPlanets.find((p) => p.name.toLowerCase() === "jupiter")?.rasiIndex;
  const shani = transitPlanets.find((p) => p.name.toLowerCase() === "saturn")?.rasiIndex;

  if (guru === undefined || shani === undefined) return [];

  const addSign = (sign: number, step: number) => (sign + step) % 12;

  // Aspect Targets (0-based)
  // Jupiter aspects 5th (step 4), 7th (step 6), 9th (step 8)
  const guruAspects = (sign: number) => [addSign(sign, 4), addSign(sign, 6), addSign(sign, 8)];
  // Saturn aspects 3rd (step 2), 7th (step 6), 10th (step 9)
  const shaniAspects = (sign: number) => [addSign(sign, 2), addSign(sign, 6), addSign(sign, 9)];

  const isPosited = (transitSign: number, targetSign: number) => transitSign === targetSign;
  const isAspecting = (aspectList: number[], targetSign: number) => aspectList.includes(targetSign);

  const seventhHouse = addSign(lagna, 6);
  const seventhLord = RASI_LORDS[seventhHouse];
  const seventhLordRasi = natalResult.planets.find((p) => p.name.toLowerCase() === seventhLord.toLowerCase())?.rasiIndex;

  const lagnaLord = RASI_LORDS[lagna];
  const lagnaLordRasi = natalResult.planets.find((p) => p.name.toLowerCase() === lagnaLord.toLowerCase())?.rasiIndex;

  const gAspects = guruAspects(guru);
  const sAspects = shaniAspects(shani);

  return [
    {
      label: "7th House (Kalatra Sthana)",
      description: "Posited in 7th House from Lagna",
      guru: isPosited(guru, seventhHouse),
      shani: isPosited(shani, seventhHouse),
    },
    {
      label: "Aspecting 7th House",
      description: "Casting auspicious drishti on 7th House",
      guru: isAspecting(gAspects, seventhHouse),
      shani: isAspecting(sAspects, seventhHouse),
    },
    {
      label: "Conjunction with 7th Lord",
      description: `Posited with 7th Lord (${seventhLord})`,
      guru: seventhLordRasi !== undefined && isPosited(guru, seventhLordRasi),
      shani: seventhLordRasi !== undefined && isPosited(shani, seventhLordRasi),
    },
    {
      label: "Aspecting 7th Lord",
      description: `Aspecting 7th Lord (${seventhLord})`,
      guru: seventhLordRasi !== undefined && isAspecting(gAspects, seventhLordRasi),
      shani: seventhLordRasi !== undefined && isAspecting(sAspects, seventhLordRasi),
    },
    {
      label: "Posited in Lagna",
      description: "Direct presence in 1st House (Self)",
      guru: isPosited(guru, lagna),
      shani: isPosited(shani, lagna),
    },
    {
      label: "Aspecting Lagna",
      description: "Aspecting 1st House (Lagna)",
      guru: isAspecting(gAspects, lagna),
      shani: isAspecting(sAspects, lagna),
    },
    {
      label: "Conjoined with Lagna Lord",
      description: `Posited with Lagna Lord (${lagnaLord})`,
      guru: lagnaLordRasi !== undefined && isPosited(guru, lagnaLordRasi),
      shani: lagnaLordRasi !== undefined && isPosited(shani, lagnaLordRasi),
    },
    {
      label: "Aspecting Lagna Lord",
      description: `Aspecting Lagna Lord (${lagnaLord})`,
      guru: lagnaLordRasi !== undefined && isAspecting(gAspects, lagnaLordRasi),
      shani: lagnaLordRasi !== undefined && isAspecting(sAspects, lagnaLordRasi),
    },
    {
      label: "Posited in Janma Rashi",
      description: "Posited in Moon sign (Mind & Emotions)",
      guru: isPosited(guru, janmaRashi),
      shani: isPosited(shani, janmaRashi),
    },
    {
      label: "Aspecting Janma Rashi",
      description: "Aspecting Moon sign (Janma Rashi)",
      guru: isAspecting(gAspects, janmaRashi),
      shani: isAspecting(sAspects, janmaRashi),
    },
  ];
}

// Dasha Support for Marriage Analysis
export interface DashaSupportRow {
  label: string;
  planets: string[];
  maha: boolean;
  antar: boolean;
  praty: boolean;
}

export function calculateDashaSupport(params: {
  natalResult: JatakaCalculationResult;
  transitDate: Date;
}): {
  currentDashaText: string;
  activeMD: string;
  activeAD: string;
  activePD: string;
  rows: DashaSupportRow[];
} {
  const { natalResult, transitDate } = params;
  const lagna = natalResult.ascendant.rasiIndex;
  const moon = natalResult.moonPosition;

  // Re-compute dasha tree targeting the transit date
  const dashaAtTransit = computeVimshottariDashaTree(
    moon.fullLongitude,
    natalResult.birthTimeUtc,
    transitDate,
  );

  const activeMD = dashaAtTransit.currentDasha.mahadasha;
  const activeAD = dashaAtTransit.currentDasha.antardasha;
  const activePD = dashaAtTransit.currentDasha.pratyantardasha;

  const currentDashaText = `${activeMD} (MD) → ${activeAD} (AD) → ${activePD} (PD)`;

  const seventhHouse = (lagna + 6) % 12;
  const seventhLord = RASI_LORDS[seventhHouse];

  const secondHouse = (lagna + 1) % 12;
  const secondLord = RASI_LORDS[secondHouse];

  const eleventhHouse = (lagna + 10) % 12;
  const eleventhLord = RASI_LORDS[eleventhHouse];

  const natalSeventhHousePlanets = natalResult.planets
    .filter((p) => p.rasiIndex === seventhHouse)
    .map((p) => p.name);

  const matchesDasha = (planets: string[], target: string) =>
    planets.some((p) => p.toLowerCase() === target.toLowerCase());

  const rows: DashaSupportRow[] = [
    {
      label: "7th Lord Dasha",
      planets: [seventhLord],
      maha: matchesDasha([seventhLord], activeMD),
      antar: matchesDasha([seventhLord], activeAD),
      praty: matchesDasha([seventhLord], activePD),
    },
    {
      label: "Planets in Natal 7th House Dasha",
      planets: natalSeventhHousePlanets,
      maha: matchesDasha(natalSeventhHousePlanets, activeMD),
      antar: matchesDasha(natalSeventhHousePlanets, activeAD),
      praty: matchesDasha(natalSeventhHousePlanets, activePD),
    },
    {
      label: "Venus (Shukra - Kalatrakaraka) Dasha",
      planets: ["Venus"],
      maha: matchesDasha(["Venus"], activeMD),
      antar: matchesDasha(["Venus"], activeAD),
      praty: matchesDasha(["Venus"], activePD),
    },
    {
      label: "2nd Lord (Kutumba Sthana) Dasha",
      planets: [secondLord],
      maha: matchesDasha([secondLord], activeMD),
      antar: matchesDasha([secondLord], activeAD),
      praty: matchesDasha([secondLord], activePD),
    },
    {
      label: "11th Lord (Labha & Fulfillment) Dasha",
      planets: [eleventhLord],
      maha: matchesDasha([eleventhLord], activeMD),
      antar: matchesDasha([eleventhLord], activeAD),
      praty: matchesDasha([eleventhLord], activePD),
    },
  ];

  return {
    currentDashaText,
    activeMD,
    activeAD,
    activePD,
    rows,
  };
}
