import type { AyanamshaMode } from "../engine/ayanamsha";
import type { AshtakavargaData } from "../engine/panchangam";
import { NAKSHATRAS } from "./bala";
import { bhavaFromLagna, getFullGrahaAspects } from "./bhavaExplorer";
import { calculateTarabalam, type TarabalamResult } from "./dailyStrength";
import { birthUtcOffsetHours } from "./format";
import {
  calculateVedha,
  RASI_LORDS,
  STD_SHUBHA_HOUSES,
  type PlanetId,
  type TransitRashiMap,
  type VedhaResult,
} from "./gochara";
import { getGuruBala, getShaniBala } from "./gocharaBala";
import {
  computeTransitChart,
  getNakshatraAndPada,
  type MahadashaPeriod,
  type TransitCalculationResult,
} from "./jataka";
import type { BirthProfile } from "./profiles";
import { calculateProfileLearningChart } from "./studentLearningChart";

export type EventCategory =
  | "marriage"
  | "career"
  | "illness"
  | "recovery"
  | "education"
  | "property"
  | "childbirth"
  | "travel"
  | "other";

export interface EventCategoryMeta {
  value: EventCategory;
  label: string;
  defaultTitle: string;
}

export const EVENT_CATEGORIES: ReadonlyArray<EventCategoryMeta> = [
  { value: "marriage", label: "Marriage", defaultTitle: "Marriage" },
  { value: "career", label: "Career / Job", defaultTitle: "Career / Job" },
  { value: "illness", label: "Illness", defaultTitle: "Illness" },
  { value: "recovery", label: "Recovery", defaultTitle: "Recovery" },
  { value: "education", label: "Education", defaultTitle: "Education" },
  { value: "property", label: "Property / Vehicle", defaultTitle: "Property / Vehicle" },
  { value: "childbirth", label: "Childbirth", defaultTitle: "Childbirth" },
  { value: "travel", label: "Travel / Relocation", defaultTitle: "Travel / Relocation" },
  { value: "other", label: "Other", defaultTitle: "Life Event" },
];

export const BACKTEST_GOCHARA_PLANETS = ["Jupiter", "Saturn", "Rahu", "Ketu"] as const;
export type BacktestGocharaPlanet = (typeof BACKTEST_GOCHARA_PLANETS)[number];

export interface BacktestEvent {
  id: string;
  title: string;
  category: EventCategory;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm or HH:mm:ss
  note?: string;
  relatedProfileId?: string;
  otherParentProfileId?: string;
}

export interface BacktestDashaLevel {
  lord: string;
  startDate: Date;
  endDate: Date;
  natalRashi?: number;
  natalHouseFromLagna?: number;
  natalHouseFromMoon?: number;
}

export interface BacktestPlanetGochara {
  planet: BacktestGocharaPlanet;
  rasiIndex: number;
  degInRasi: number;
  isRetrograde: boolean;
  houseFromLagna: number;
  houseFromMoon: number;
  isShubhaFromMoon: boolean;
  vedha: VedhaResult;
  bavBindus: number | null;
  savBindus: number | null;
}

export interface BacktestTarabalaSummary {
  natalNakshatraName: string;
  transitMoonNakshatraName: string;
  transitMoonRasiIndex: number;
  moonHouseFromNatalMoon: number;
  result: TarabalamResult | null;
}

export interface BacktestBalaSummary {
  guruBala: string;
  guruHouseFromMoon: number;
  shaniBala: string;
  shaniHouseFromMoon: number;
}

export interface BacktestPatternSummary {
  targetHouses: number[];
  dashaLinks: string[];
  doubleTransitHouses: number[];
  sandhiAlerts: string[];
}

export interface BacktestDashaLordGochara {
  role: "MD" | "AD" | "PD";
  lord: string;
  transitRasiIndex: number;
  degInRasi: number;
  houseFromLagna: number;
  houseFromMoon: number;
  isRetrograde: boolean;
  isCombust: boolean;
  bavBindus: number | null;
  savBindus: number | null;
  natalD9RasiIndex?: number;
  isVargottama?: boolean;
  natalDignity?: string;
}

export interface BacktestNatalOverlay {
  transitPlanet: BacktestGocharaPlanet;
  transitRasiIndex: number;
  natalTargets: string[];
}

export interface BacktestConfluenceSummary {
  supportive: number;
  challenging: number;
  total: number;
  percent: number;
  label: "Strong Confluence" | "Moderate Confluence" | "Mixed" | "Challenging";
  factors: Array<{ label: string; tone: "good" | "warn" | "neutral" }>;
}

export interface BacktestRelatedPersonSummary {
  profileName: string;
  role: "Spouse" | "Child" | "Other Parent";
  lagnaRasiIndex: number;
  moonRasiIndex: number;
  natalNakshatraName: string;
  dasha?: {
    mahadasha: BacktestDashaLevel | null;
    antardasha: BacktestDashaLevel | null;
    pratyantardasha: BacktestDashaLevel | null;
  };
  bala?: BacktestBalaSummary;
  tarabala?: BacktestTarabalaSummary;
  patterns?: BacktestPatternSummary;
  confluence?: BacktestConfluenceSummary;
  crossLinks: string[];
  error?: string;
}

export interface BacktestEventAnalysis {
  event: BacktestEvent;
  instant?: Date;
  ageText?: string;
  dasha?: {
    mahadasha: BacktestDashaLevel | null;
    antardasha: BacktestDashaLevel | null;
    pratyantardasha: BacktestDashaLevel | null;
  };
  gochara?: BacktestPlanetGochara[];
  bala?: BacktestBalaSummary;
  tarabala?: BacktestTarabalaSummary;
  patterns?: BacktestPatternSummary;
  dashaLordsGochara?: BacktestDashaLordGochara[];
  natalOverlays?: BacktestNatalOverlay[];
  confluence?: BacktestConfluenceSummary;
  relatedPerson?: BacktestRelatedPersonSummary;
  otherParent?: BacktestRelatedPersonSummary;
  transit?: TransitCalculationResult;
  error?: string;
}

export interface BacktestChartInput {
  ascendant: { rasiIndex: number };
  moonPosition: { rasiIndex: number; longitude?: number; nakshatraIndex?: number };
  planets: ReadonlyArray<{
    name: string;
    rasiIndex: number;
    navamshaRasiIndex?: number;
    dignity?: string;
  }>;
  mahadashas: MahadashaPeriod[];
  ayanamshaMode: AyanamshaMode;
  ashtakavarga?: AshtakavargaData;
}

export interface BacktestLocationInput {
  latitude: number;
  longitude: number;
  timeZone: string;
  fixedOffset?: number;
}

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

const CATEGORY_RULES: Record<EventCategory, { houses: number[]; karakas: string[] }> = {
  marriage: { houses: [7, 2, 11], karakas: ["Venus"] },
  career: { houses: [10, 6, 11], karakas: ["Saturn", "Sun", "Mercury"] },
  illness: { houses: [6, 8, 12], karakas: ["Saturn", "Mars", "Rahu"] },
  recovery: { houses: [1, 5, 9, 11], karakas: ["Jupiter", "Sun"] },
  education: { houses: [4, 5, 9], karakas: ["Mercury", "Jupiter"] },
  property: { houses: [4, 11], karakas: ["Mars", "Venus"] },
  childbirth: { houses: [5, 9, 11], karakas: ["Jupiter"] },
  travel: { houses: [3, 9, 12], karakas: ["Moon", "Rahu"] },
  other: { houses: [1, 9, 10, 11], karakas: ["Jupiter"] },
};

function transitAspectsOrOccupies(planetName: string, transitRasiIndex: number, targetRasiIndex: number): boolean {
  if (transitRasiIndex === targetRasiIndex) return true;
  const aspects = getFullGrahaAspects(planetName);
  if (!aspects) return false;
  return aspects.some((offset) => (transitRasiIndex + offset - 1) % 12 === targetRasiIndex);
}

function detectEventPatterns(params: {
  category: EventCategory;
  instant: Date;
  chart: BacktestChartInput;
  transit: TransitCalculationResult;
  maha?: MahadashaPeriod;
  antar?: MahadashaPeriod["antardashas"][number];
  pratyantar?: MahadashaPeriod["antardashas"][number]["pratyantardashas"][number];
}): BacktestPatternSummary {
  const { category, instant, chart, transit, maha, antar, pratyantar } = params;
  const rule = CATEGORY_RULES[category];
  const lagnaRasi = chart.ascendant.rasiIndex;

  const targetSignMap = new Map<number, number>();
  for (const h of rule.houses) {
    targetSignMap.set(h, (lagnaRasi + h - 1) % 12);
  }

  const dashaLinks: string[] = [];
  const levels = [
    ["MD", maha],
    ["AD", antar],
    ["PD", pratyantar],
  ] as const;

  for (const [role, period] of levels) {
    if (!period) continue;
    const reasons: string[] = [];

    const ownedHouses = rule.houses.filter((h) => RASI_LORDS[targetSignMap.get(h)!] === period.lord);
    if (ownedHouses.length > 0) {
      reasons.push(`H${ownedHouses.join("/")} lord`);
    }

    const natalPos = chart.planets.find((p) => p.name === period.lord);
    if (natalPos) {
      const natalH = bhavaFromLagna(natalPos.rasiIndex, lagnaRasi);
      if (rule.houses.includes(natalH)) {
        reasons.push(`in H${natalH}`);
      }
    }

    if (rule.karakas.includes(period.lord)) {
      reasons.push("Karaka");
    }

    if (reasons.length > 0) {
      dashaLinks.push(`${role} ${period.lord} (${reasons.join(", ")})`);
    }
  }

  const transitGuru = transit.planets.find((p) => p.name === "Jupiter");
  const transitShani = transit.planets.find((p) => p.name === "Saturn");
  const doubleTransitHouses: number[] = [];
  if (transitGuru && transitShani) {
    for (const h of rule.houses) {
      const targetSign = targetSignMap.get(h)!;
      if (
        transitAspectsOrOccupies("Jupiter", transitGuru.rasiIndex, targetSign) &&
        transitAspectsOrOccupies("Saturn", transitShani.rasiIndex, targetSign)
      ) {
        doubleTransitHouses.push(h);
      }
    }
  }

  const sandhiAlerts: string[] = [];
  const instantMs = instant.getTime();
  if (maha) {
    const startDiff = Math.round(Math.abs(instantMs - maha.startDate.getTime()) / DAY_MS);
    const endDiff = Math.round(Math.abs(maha.endDate.getTime() - instantMs) / DAY_MS);
    const minDiff = Math.min(startDiff, endDiff);
    if (minDiff <= 90) {
      sandhiAlerts.push(`Mahadasha Sandhi (${minDiff}d from boundary)`);
    }
  }
  if (antar) {
    const startDiff = Math.round(Math.abs(instantMs - antar.startDate.getTime()) / DAY_MS);
    const endDiff = Math.round(Math.abs(antar.endDate.getTime() - instantMs) / DAY_MS);
    const minDiff = Math.min(startDiff, endDiff);
    if (minDiff <= 15) {
      sandhiAlerts.push(`Antardasha Sandhi (${minDiff}d from boundary)`);
    }
  }

  return {
    targetHouses: rule.houses,
    dashaLinks,
    doubleTransitHouses,
    sandhiAlerts,
  };
}

export function getCategoryMeta(category: EventCategory): EventCategoryMeta {
  return EVENT_CATEGORIES.find((item) => item.value === category) ?? EVENT_CATEGORIES[EVENT_CATEGORIES.length - 1];
}

export function formatEventAge(birthDate: string, eventDate: string): string {
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const [ey, em, ed] = eventDate.split("-").map(Number);
  if (!by || !bm || !bd || !ey || !em || !ed) return "";
  let years = ey - by;
  let months = em - bm;
  if (ed < bd) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 0) return "Before birth";
  if (years === 0 && months === 0) return "Birth month";
  if (years === 0) return `${months}m`;
  if (months === 0) return `${years}y`;
  return `${years}y ${months}m`;
}

function buildDashaLevel(
  period: { lord: string; startDate: Date; endDate: Date } | undefined,
  chart: BacktestChartInput,
): BacktestDashaLevel | null {
  if (!period) return null;
  const natalPlanet = chart.planets.find((p) => p.name === period.lord);
  if (!natalPlanet) {
    return { lord: period.lord, startDate: period.startDate, endDate: period.endDate };
  }
  return {
    lord: period.lord,
    startDate: period.startDate,
    endDate: period.endDate,
    natalRashi: natalPlanet.rasiIndex,
    natalHouseFromLagna: bhavaFromLagna(natalPlanet.rasiIndex, chart.ascendant.rasiIndex),
    natalHouseFromMoon: bhavaFromLagna(natalPlanet.rasiIndex, chart.moonPosition.rasiIndex),
  };
}

function resolveNatalMoonNakshatraIndex(chart: BacktestChartInput): number | null {
  if (typeof chart.moonPosition.nakshatraIndex === "number" && chart.moonPosition.nakshatraIndex >= 0) {
    return chart.moonPosition.nakshatraIndex;
  }
  if (typeof chart.moonPosition.longitude === "number" && Number.isFinite(chart.moonPosition.longitude)) {
    return getNakshatraAndPada(chart.moonPosition.longitude).index;
  }
  return null;
}

export function analyzeBacktestEvent(params: {
  event: BacktestEvent;
  birthDate: string;
  chart: BacktestChartInput;
  location: BacktestLocationInput;
  savedProfiles?: ReadonlyArray<BirthProfile>;
}): BacktestEventAnalysis {
  const { event, birthDate, chart, location, savedProfiles = [] } = params;
  const time = (event.time || "12:00").trim();

  if (!event.date) {
    return { event, error: "Event date is required." };
  }

  let instant: Date;
  try {
    const normalizedTime = time.length === 5 ? `${time}:00` : time;
    const offset = birthUtcOffsetHours(event.date, normalizedTime, location.timeZone, location.fixedOffset);
    const utcMs = Date.parse(`${event.date}T${normalizedTime}Z`) - Math.round(offset * HOUR_MS);
    if (!Number.isFinite(utcMs)) {
      return { event, error: "Enter a valid event date and local time." };
    }
    instant = new Date(utcMs);
  } catch {
    return { event, error: "Could not resolve local time for this event date." };
  }

  const firstStart = chart.mahadashas[0]?.startDate;
  const lastEnd = chart.mahadashas[chart.mahadashas.length - 1]?.endDate;
  if ((firstStart && instant < firstStart) || (lastEnd && instant > lastEnd)) {
    return {
      event,
      instant,
      ageText: formatEventAge(birthDate, event.date),
      error: "Event date is outside the Vimshottari Dasha range for this chart.",
    };
  }

  let transit: TransitCalculationResult;
  try {
    transit = computeTransitChart({
      date: instant,
      latitude: location.latitude,
      longitude: location.longitude,
      ayanamsha: chart.ayanamshaMode,
    });
  } catch (err) {
    return {
      event,
      instant,
      ageText: formatEventAge(birthDate, event.date),
      error: err instanceof Error ? err.message : "Transit calculation failed.",
    };
  }

  const activeAtInstant = (period: { startDate: Date; endDate: Date }) =>
    instant >= period.startDate && instant < period.endDate;

  const maha = chart.mahadashas.find(activeAtInstant);
  const antar = maha?.antardashas.find(activeAtInstant);
  const pratyantar = antar?.pratyantardashas.find(activeAtInstant);

  const transitRashiMap: TransitRashiMap = Object.fromEntries(
    transit.planets.map((planet) => [planet.name as PlanetId, planet.rasiIndex]),
  );

  const gochara: BacktestPlanetGochara[] = BACKTEST_GOCHARA_PLANETS.flatMap((planetName) => {
    const transitPlanet = transit.planets.find((p) => p.name === planetName);
    if (!transitPlanet) return [];

    const houseFromLagna = bhavaFromLagna(transitPlanet.rasiIndex, chart.ascendant.rasiIndex);
    const houseFromMoon = bhavaFromLagna(transitPlanet.rasiIndex, chart.moonPosition.rasiIndex);
    const isShubhaFromMoon = STD_SHUBHA_HOUSES[planetName].includes(houseFromMoon);
    const vedha = calculateVedha(
      planetName,
      houseFromMoon,
      transitRashiMap,
      chart.moonPosition.rasiIndex,
    );

    const bavEntry = chart.ashtakavarga?.bav.find(
      (b) => b.name.toLowerCase() === planetName.toLowerCase(),
    );
    const bavBindus = bavEntry ? (bavEntry.bindus[transitPlanet.rasiIndex] ?? null) : null;
    const savBindus = chart.ashtakavarga
      ? (chart.ashtakavarga.sarvashtakavarga.bindus[transitPlanet.rasiIndex] ?? null)
      : null;

    return [
      {
        planet: planetName,
        rasiIndex: transitPlanet.rasiIndex,
        degInRasi: transitPlanet.degInRasi,
        isRetrograde: transitPlanet.isRetrograde,
        houseFromLagna,
        houseFromMoon,
        isShubhaFromMoon,
        vedha,
        bavBindus,
        savBindus,
      },
    ];
  });

  const transitMoon = transit.planets.find((p) => p.name === "Moon");
  const natalNakIdx = resolveNatalMoonNakshatraIndex(chart);
  const transitNakIdx = transitMoon ? transitMoon.nakshatraIndex : -1;
  const tarabalaResult =
    natalNakIdx !== null && transitNakIdx >= 0
      ? calculateTarabalam(natalNakIdx, transitNakIdx)
      : null;

  const tarabala: BacktestTarabalaSummary = {
    natalNakshatraName: natalNakIdx !== null ? (NAKSHATRAS[natalNakIdx] ?? "—") : "—",
    transitMoonNakshatraName: transitNakIdx >= 0 ? (NAKSHATRAS[transitNakIdx] ?? "—") : "—",
    transitMoonRasiIndex: transitMoon ? transitMoon.rasiIndex : 0,
    moonHouseFromNatalMoon: transitMoon
      ? bhavaFromLagna(transitMoon.rasiIndex, chart.moonPosition.rasiIndex)
      : 1,
    result: tarabalaResult,
  };

  const guruGochara = gochara.find((g) => g.planet === "Jupiter");
  const shaniGochara = gochara.find((g) => g.planet === "Saturn");
  const bala: BacktestBalaSummary | undefined =
    guruGochara && shaniGochara
      ? {
          guruBala: getGuruBala(guruGochara.houseFromMoon),
          guruHouseFromMoon: guruGochara.houseFromMoon,
          shaniBala: getShaniBala(shaniGochara.houseFromMoon),
          shaniHouseFromMoon: shaniGochara.houseFromMoon,
        }
      : undefined;

  const patterns = detectEventPatterns({
    category: event.category,
    instant,
    chart,
    transit,
    maha,
    antar,
    pratyantar,
  });

  const dashaLordsGochara: BacktestDashaLordGochara[] = [];
  const seenLords = new Set<string>();
  const dashaRoles = [
    ["MD", maha],
    ["AD", antar],
    ["PD", pratyantar],
  ] as const;
  for (const [role, period] of dashaRoles) {
    if (!period || seenLords.has(period.lord)) continue;
    seenLords.add(period.lord);
    const tPlanet = transit.planets.find((p) => p.name === period.lord);
    if (!tPlanet) continue;
    const nPlanet = chart.planets.find((p) => p.name === period.lord);
    const bavEntry = chart.ashtakavarga?.bav.find(
      (b) => b.name.toLowerCase() === period.lord.toLowerCase(),
    );
    const bavBindus = bavEntry ? (bavEntry.bindus[tPlanet.rasiIndex] ?? null) : null;
    const savBindus = chart.ashtakavarga
      ? (chart.ashtakavarga.sarvashtakavarga.bindus[tPlanet.rasiIndex] ?? null)
      : null;

    dashaLordsGochara.push({
      role,
      lord: period.lord,
      transitRasiIndex: tPlanet.rasiIndex,
      degInRasi: tPlanet.degInRasi,
      houseFromLagna: bhavaFromLagna(tPlanet.rasiIndex, chart.ascendant.rasiIndex),
      houseFromMoon: bhavaFromLagna(tPlanet.rasiIndex, chart.moonPosition.rasiIndex),
      isRetrograde: tPlanet.isRetrograde,
      isCombust: tPlanet.isCombust,
      bavBindus,
      savBindus,
      natalD9RasiIndex: nPlanet?.navamshaRasiIndex,
      isVargottama:
        nPlanet?.navamshaRasiIndex !== undefined
          ? nPlanet.rasiIndex === nPlanet.navamshaRasiIndex
          : undefined,
      natalDignity: nPlanet?.dignity,
    });
  }

  const natalOverlays: BacktestNatalOverlay[] = gochara.flatMap((g) => {
    const targets: string[] = [];
    if (chart.ascendant.rasiIndex === g.rasiIndex) targets.push("Lagna");
    for (const p of chart.planets) {
      if (p.rasiIndex === g.rasiIndex) targets.push(p.name);
    }
    if (targets.length === 0) return [];
    return [{ transitPlanet: g.planet, transitRasiIndex: g.rasiIndex, natalTargets: targets }];
  });

  const factors: BacktestConfluenceSummary["factors"] = [];
  if (patterns.dashaLinks.length > 0) {
    factors.push({ label: "Dasha–Bhava Link", tone: "good" });
  } else {
    factors.push({ label: "No Direct Dasha Link", tone: "neutral" });
  }
  if (patterns.doubleTransitHouses.length > 0) {
    factors.push({ label: `Double Transit (H${patterns.doubleTransitHouses.join("/")})`, tone: "good" });
  }
  if (bala) {
    factors.push({
      label: `Guru ${bala.guruBala}`,
      tone: bala.guruBala === "Stable" ? "good" : bala.guruBala === "Partial" ? "neutral" : "warn",
    });
    const shaniWarn =
      bala.shaniBala === "Sade Sati" ||
      bala.shaniBala === "Ashtama Shani" ||
      bala.shaniBala === "Ardhashtama Shani";
    factors.push({
      label: `Shani ${bala.shaniBala}`,
      tone: bala.shaniBala === "Favourable" ? "good" : shaniWarn ? "warn" : "neutral",
    });
  }
  if (guruGochara?.savBindus !== null && guruGochara?.savBindus !== undefined) {
    factors.push({
      label: `Guru SAV ${guruGochara.savBindus}`,
      tone: guruGochara.savBindus >= 28 ? "good" : guruGochara.savBindus <= 24 ? "warn" : "neutral",
    });
  }
  if (tarabala.result) {
    factors.push({
      label: `${tarabala.result.name} Tara`,
      tone: tarabala.result.isGood ? "good" : "warn",
    });
  }

  const supportive = factors.filter((f) => f.tone === "good").length;
  const challenging = factors.filter((f) => f.tone === "warn").length;
  const total = factors.length;
  const percent = total > 0 ? Math.round((supportive / total) * 100) : 0;
  const label: BacktestConfluenceSummary["label"] =
    percent >= 67
      ? "Strong Confluence"
      : percent >= 45
        ? "Moderate Confluence"
        : challenging > supportive
          ? "Challenging"
          : "Mixed";

  let otherParent: BacktestRelatedPersonSummary | undefined;
  let otherParentChart: ReturnType<typeof calculateProfileLearningChart>["chart"] | undefined;
  if (event.category === "childbirth" && event.otherParentProfileId) {
    const opProfile = savedProfiles.find((p) => p.id === event.otherParentProfileId);
    if (opProfile) {
      try {
        const opStudy = calculateProfileLearningChart(opProfile, chart.ayanamshaMode);
        otherParentChart = opStudy.chart;
        const opAnalysis = analyzeBacktestEvent({
          event: { ...event, relatedProfileId: undefined, otherParentProfileId: undefined },
          birthDate: opProfile.date,
          chart: otherParentChart,
          location: opStudy,
        });
        const opCrossLinks: string[] = [];
        if (patterns.dashaLinks.length > 0 && (opAnalysis.patterns?.dashaLinks.length ?? 0) > 0) {
          opCrossLinks.push("Both Parents have 5th/9th/11th/Jupiter Dasha Link");
        }
        if (patterns.doubleTransitHouses.length > 0 && (opAnalysis.patterns?.doubleTransitHouses.length ?? 0) > 0) {
          opCrossLinks.push("Both Parents show Double Transit on Childbirth houses");
        }
        otherParent = {
          profileName: opProfile.name,
          role: "Other Parent",
          lagnaRasiIndex: otherParentChart.ascendant.rasiIndex,
          moonRasiIndex: otherParentChart.moonPosition.rasiIndex,
          natalNakshatraName: NAKSHATRAS[otherParentChart.moonPosition.nakshatraIndex] ?? "—",
          dasha: opAnalysis.dasha,
          bala: opAnalysis.bala,
          tarabala: opAnalysis.tarabala,
          patterns: opAnalysis.patterns,
          confluence: opAnalysis.confluence,
          crossLinks: opCrossLinks,
          error: opAnalysis.error,
        };
      } catch (err) {
        otherParent = {
          profileName: opProfile.name,
          role: "Other Parent",
          lagnaRasiIndex: 0,
          moonRasiIndex: 0,
          natalNakshatraName: "—",
          crossLinks: [],
          error: err instanceof Error ? err.message : "Could not calculate other parent's chart.",
        };
      }
    }
  }

  let relatedPerson: BacktestRelatedPersonSummary | undefined;
  if (
    event.relatedProfileId &&
    (event.category === "marriage" || event.category === "childbirth")
  ) {
    const relProfile = savedProfiles.find((p) => p.id === event.relatedProfileId);
    if (relProfile) {
      const role: "Spouse" | "Child" = event.category === "marriage" ? "Spouse" : "Child";
      try {
        const relStudy = calculateProfileLearningChart(relProfile, chart.ayanamshaMode);
        const relChart = relStudy.chart;
        const crossLinks: string[] = [];

        if (role === "Child") {
          const childLagnaInParent = bhavaFromLagna(relChart.ascendant.rasiIndex, chart.ascendant.rasiIndex);
          const childMoonInParent = bhavaFromLagna(relChart.moonPosition.rasiIndex, chart.ascendant.rasiIndex);
          crossLinks.push(`Child Lagna in Parent H${childLagnaInParent}`);
          crossLinks.push(`Child Janma Rashi in Parent H${childMoonInParent}`);

          const parentNakIdx = resolveNatalMoonNakshatraIndex(chart);
          const childNakIdx = relChart.moonPosition.nakshatraIndex;
          const parentChildTara =
            parentNakIdx !== null && childNakIdx >= 0
              ? calculateTarabalam(parentNakIdx, childNakIdx)
              : null;
          if (parentChildTara) {
            crossLinks.push(
              `Parent→Child Tara: ${parentChildTara.name} (${parentChildTara.isGood ? "Shubha" : "Ashubha"})`,
            );
          }
          const childLagnaLord = RASI_LORDS[relChart.ascendant.rasiIndex];
          const childMoonLord = RASI_LORDS[relChart.moonPosition.rasiIndex];
          const parentActiveLords = [maha?.lord, antar?.lord, pratyantar?.lord].filter(Boolean);
          if (parentActiveLords.includes(childLagnaLord)) {
            crossLinks.push(`Parent Dasha matches Child Lagna Lord (${childLagnaLord})`);
          }
          if (parentActiveLords.includes(childMoonLord)) {
            crossLinks.push(`Parent Dasha matches Child Moon Lord (${childMoonLord})`);
          }
          if (otherParentChart) {
            const childLagnaInOther = bhavaFromLagna(relChart.ascendant.rasiIndex, otherParentChart.ascendant.rasiIndex);
            const childMoonInOther = bhavaFromLagna(relChart.moonPosition.rasiIndex, otherParentChart.ascendant.rasiIndex);
            crossLinks.push(`Child Lagna in Other Parent H${childLagnaInOther}`);
            crossLinks.push(`Child Janma Rashi in Other Parent H${childMoonInOther}`);
          }

          relatedPerson = {
            profileName: relProfile.name,
            role,
            lagnaRasiIndex: relChart.ascendant.rasiIndex,
            moonRasiIndex: relChart.moonPosition.rasiIndex,
            natalNakshatraName: NAKSHATRAS[relChart.moonPosition.nakshatraIndex] ?? "—",
            crossLinks,
          };
        } else {
          const relAnalysis = analyzeBacktestEvent({
            event: { ...event, relatedProfileId: undefined },
            birthDate: relProfile.date,
            chart: relChart,
            location: relStudy,
          });
          if (relAnalysis.error) {
            relatedPerson = {
              profileName: relProfile.name,
              role,
              lagnaRasiIndex: relChart.ascendant.rasiIndex,
              moonRasiIndex: relChart.moonPosition.rasiIndex,
              natalNakshatraName: NAKSHATRAS[relChart.moonPosition.nakshatraIndex] ?? "—",
              crossLinks: [],
              error: relAnalysis.error,
            };
          } else {
            if (patterns.dashaLinks.length > 0 && (relAnalysis.patterns?.dashaLinks.length ?? 0) > 0) {
              crossLinks.push("Both Native & Spouse have 7th/2nd/11th/Venus Dasha Link");
            }
            if (patterns.doubleTransitHouses.length > 0 && (relAnalysis.patterns?.doubleTransitHouses.length ?? 0) > 0) {
              crossLinks.push("Both charts show Double Transit on Marriage houses");
            }
            const nativeTara = resolveNatalMoonNakshatraIndex(chart);
            const spouseTara = relChart.moonPosition.nakshatraIndex;
            const mutualTara =
              nativeTara !== null && spouseTara >= 0 ? calculateTarabalam(nativeTara, spouseTara) : null;
            if (mutualTara) {
              crossLinks.push(`Native→Spouse Tara: ${mutualTara.name} (${mutualTara.isGood ? "Shubha" : "Ashubha"})`);
            }
            relatedPerson = {
              profileName: relProfile.name,
              role,
              lagnaRasiIndex: relChart.ascendant.rasiIndex,
              moonRasiIndex: relChart.moonPosition.rasiIndex,
              natalNakshatraName: NAKSHATRAS[relChart.moonPosition.nakshatraIndex] ?? "—",
              dasha: relAnalysis.dasha,
              bala: relAnalysis.bala,
              tarabala: relAnalysis.tarabala,
              patterns: relAnalysis.patterns,
              confluence: relAnalysis.confluence,
              crossLinks,
            };
          }
        }
      } catch (err) {
        relatedPerson = {
          profileName: relProfile.name,
          role,
          lagnaRasiIndex: 0,
          moonRasiIndex: 0,
          natalNakshatraName: "—",
          crossLinks: [],
          error: err instanceof Error ? err.message : "Could not calculate related person's chart.",
        };
      }
    }
  }

  return {
    event,
    instant,
    ageText: formatEventAge(birthDate, event.date),
    dasha: {
      mahadasha: buildDashaLevel(maha, chart),
      antardasha: buildDashaLevel(antar, chart),
      pratyantardasha: buildDashaLevel(pratyantar, chart),
    },
    gochara,
    bala,
    tarabala,
    patterns,
    dashaLordsGochara,
    natalOverlays,
    confluence: { supportive, challenging, total, percent, label, factors },
    relatedPerson,
    otherParent,
    transit,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportBacktestCsv(
  analyses: ReadonlyArray<BacktestEventAnalysis>,
  planetName: (planet: string) => string,
  rashiName: (rashi: number) => string,
): string {
  const headers = [
    "Title",
    "Category",
    "Date",
    "Time",
    "Age",
    "Mahadasha",
    "Antardasha",
    "Pratyantardasha",
    "Guru Transit",
    "Shani Transit",
    "Rahu Transit",
    "Guru Balam",
    "Shani Bala",
    "Tarabalam",
    "Confluence",
    "Detected Patterns",
    "Note",
  ];
  const rows = analyses.map(({ event, ageText, dasha, gochara, bala, tarabala, confluence, patterns, error }) => {
    if (error) {
      return [event.title, getCategoryMeta(event.category).label, event.date, event.time, ageText ?? "", error];
    }
    const fmtG = (planet: BacktestGocharaPlanet) => {
      const g = gochara?.find((item) => item.planet === planet);
      if (!g) return "";
      return `${rashiName(g.rasiIndex)}${g.isRetrograde ? " (R)" : ""} M-H${g.houseFromMoon} L-H${g.houseFromLagna}${g.bavBindus !== null ? ` BAV ${g.bavBindus}` : ""}${g.savBindus !== null ? ` SAV ${g.savBindus}` : ""}`;
    };
    return [
      event.title,
      getCategoryMeta(event.category).label,
      event.date,
      event.time,
      ageText ?? "",
      dasha?.mahadasha ? planetName(dasha.mahadasha.lord) : "",
      dasha?.antardasha ? planetName(dasha.antardasha.lord) : "",
      dasha?.pratyantardasha ? planetName(dasha.pratyantardasha.lord) : "",
      fmtG("Jupiter"),
      fmtG("Saturn"),
      fmtG("Rahu"),
      bala ? `${bala.guruBala} (H${bala.guruHouseFromMoon})` : "",
      bala ? `${bala.shaniBala} (H${bala.shaniHouseFromMoon})` : "",
      tarabala?.result ? `${tarabala.result.name} (${tarabala.result.isGood ? "Shubha" : "Ashubha"})` : "",
      confluence ? `${confluence.label} (${confluence.supportive}/${confluence.total})` : "",
      patterns
        ? [
            ...patterns.dashaLinks,
            ...(patterns.doubleTransitHouses.length > 0 ? [`Double Transit H${patterns.doubleTransitHouses.join("/")}`] : []),
            ...patterns.sandhiAlerts,
          ].join("; ")
        : "",
      event.note ?? "",
    ];
  });

  return [headers, ...rows].map((row) => row.map((cell) => escapeCsvCell(String(cell ?? ""))).join(",")).join("\r\n");
}

export function sortEventsChronologically(events: ReadonlyArray<BacktestEvent>): BacktestEvent[] {
  return [...events].sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    return (a.time || "12:00").localeCompare(b.time || "12:00");
  });
}

export function buildSampleBacktestEvents(birthDate: string): BacktestEvent[] {
  const [yearStr, monthStr, dayStr] = birthDate.split("-");
  const birthYear = Number(yearStr);
  if (!Number.isFinite(birthYear)) return [];
  const clampDate = (offsetYears: number, month: string, day: string) =>
    `${birthYear + offsetYears}-${month}-${day}`;

  return [
    {
      id: `sample-career-${birthDate}`,
      category: "career",
      title: "First Career Milestone",
      date: clampDate(23, monthStr || "06", dayStr || "15"),
      time: "10:30",
      note: "Check 10th lord Dasha & Saturn/Jupiter transit over 10th or Lagna.",
    },
    {
      id: `sample-marriage-${birthDate}`,
      category: "marriage",
      title: "Marriage",
      date: clampDate(26, "11", "20"),
      time: "09:15",
      note: "Check 7th lord / Venus Dasha, Double Transit on 7th, and Guru BAV.",
    },
    {
      id: `sample-illness-${birthDate}`,
      category: "illness",
      title: "Health Challenge",
      date: clampDate(28, "04", "10"),
      time: "14:00",
      note: "Check 6th/8th lord Dasha, Ashtama Shani / Rahu, and Tarabalam.",
    },
    {
      id: `sample-recovery-${birthDate}`,
      category: "recovery",
      title: "Recovery & Relief",
      date: clampDate(29, "02", "18"),
      time: "08:00",
      note: "Check Antardasha shift, Jupiter benefic transit, and SAV bindus.",
    },
  ];
}
