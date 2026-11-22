// ---------------------------------------------------------------------------
// Daily Strength (Balams): Tarabala, Chandrabala, Guru Bala, Shani Bala
// Based on Vedic Astrology transit rules & Jyotisha reference
// ---------------------------------------------------------------------------

import jupiterTransitsRaw from "../data/jupiterTransits.json";
import saturnTransitsRaw from "../data/saturnTransits.json";
import { NAKSHATRAS } from "./bala";

export interface TransitSegment {
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
  rashi: number; // 1 to 12
}

export const JUPITER_TRANSITS: TransitSegment[] = jupiterTransitsRaw as TransitSegment[];
export const SATURN_TRANSITS: TransitSegment[] = saturnTransitsRaw as TransitSegment[];

export const TARA_NAMES: Record<number, string> = {
  1: "Janma",
  2: "Sampat",
  3: "Vipat",
  4: "Kshema",
  5: "Pratyak",
  6: "Sadhana",
  7: "Naidhana",
  8: "Mitra",
  0: "Parama Mitra",
};

export const BAD_TARAS = ["Janma", "Vipat", "Pratyak", "Naidhana"];

/**
 * Normalizes Nakshatra names across spelling variations (e.g. Arudra/Ardra, Dhanishta/Dhanishtha).
 */
export function normalizeNakshatraName(name: string): string {
  if (!name) return "";
  const trimmed = name.trim();
  if (trimmed === "Arudra" || trimmed === "Aardra") return "Ardra";
  if (trimmed === "Dhanishtha") return "Dhanishta";
  return trimmed;
}

export function getNakshatraIndex(name: string): number {
  if (!name) return -1;
  const norm = normalizeNakshatraName(name).toLowerCase();
  return NAKSHATRAS.findIndex(
    (n) => normalizeNakshatraName(n).toLowerCase() === norm
  );
}

export function formatDateStr(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
  return dateStr;
}

export function getDurationInDays(startStr: string, endStr: string): number {
  const s = new Date(startStr);
  const e = new Date(endStr);
  const diffTime = Math.abs(e.getTime() - s.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export interface TarabalamResult {
  name: string;
  isGood: boolean;
  desc: string;
}

export interface ChandraBalamResult {
  name: string;
  isGood: boolean;
  desc: string;
}

export interface GuruBalamResult {
  name: string;
  isGood: boolean;
  desc: string;
  transitLabel?: string;
  transitDate?: string;
}

export interface ShaniBalamResult {
  name: string;
  isGood: boolean | "medium";
  desc: string;
  transitLabel?: string;
  transitDate?: string;
}

export interface DailyStrengthReport {
  tarabalam: TarabalamResult | null;
  chandraBalam: ChandraBalamResult | null;
  guruBalam: GuruBalamResult | null;
  shaniBalam: ShaniBalamResult | null;
}

export function countNakshatras(fromIndex: number, toIndex: number): number {
  return ((toIndex - fromIndex + NAKSHATRAS.length) % NAKSHATRAS.length) + 1;
}

/**
 * Computes Tarabalam between Natal Nakshatra and Today's Nakshatra.
 */
export function calculateTarabalam(
  natalNakshatra: string | number,
  todayNakshatra: string | number
): TarabalamResult | null {
  const nNakIdx =
    typeof natalNakshatra === "number" ? natalNakshatra : getNakshatraIndex(natalNakshatra);
  const tNakIdx =
    typeof todayNakshatra === "number" ? todayNakshatra : getNakshatraIndex(todayNakshatra);

  if (nNakIdx < 0 || tNakIdx < 0) return null;

  const taraDist = countNakshatras(nNakIdx, tNakIdx);
  const taraName = TARA_NAMES[taraDist % 9] || "Janma";
  const isGood = !BAD_TARAS.includes(taraName);

  const natalDisplayName = NAKSHATRAS[nNakIdx] || String(natalNakshatra);
  const todayDisplayName = NAKSHATRAS[tNakIdx] || String(todayNakshatra);

  return {
    name: taraName,
    isGood,
    desc: `${natalDisplayName} → ${todayDisplayName}`,
  };
}

/**
 * Computes Chandra Balam from Natal Moon Rasi to Today's Moon Rasi.
 * Rashi index is 1-12 (1 = Mesha, ..., 12 = Meena).
 */
export function calculateChandraBalam(
  natalMoonRasi: number,
  todayMoonRasi: number
): ChandraBalamResult | null {
  if (!natalMoonRasi || !todayMoonRasi) return null;

  const moonDist = ((todayMoonRasi - natalMoonRasi + 12) % 12) + 1;
  const isAshtama = moonDist === 8;

  return {
    name: isAshtama ? "Ashtama Chandra" : "Shubham",
    isGood: !isAshtama,
    desc: `Chandra in House ${moonDist}`,
  };
}

/**
 * Computes Guru Balam for a given selected date and Jupiter transit placement.
 * Rashi index is 1-12.
 */
export function calculateGuruBalam(
  natalMoonRasi: number,
  transitJupiterRasi: number,
  selectedDate: string,
  transits: TransitSegment[] = JUPITER_TRANSITS
): GuruBalamResult | null {
  if (!natalMoonRasi || !transitJupiterRasi) return null;

  const guruDist = ((transitJupiterRasi - natalMoonRasi + 12) % 12) + 1;
  const isGood = [2, 5, 7, 9, 11].includes(guruDist);

  let transitLabel = "";
  let transitDate = "";

  if (transits && transits.length > 0) {
    const activeRashis = [2, 5, 7, 9, 11].map(
      (h) => ((natalMoonRasi + h - 2) % 12) + 1
    );

    const currentSegment = transits.find(
      (t) => selectedDate >= t.start && selectedDate <= t.end
    );

    if (isGood) {
      if (currentSegment) {
        const duration = getDurationInDays(currentSegment.start, currentSegment.end);
        const isTemp = duration < 90;
        const formattedEnd = formatDateStr(currentSegment.end);

        if (isTemp) {
          transitLabel = "Temporary Guru Balam ends";
          transitDate = `${formattedEnd} (Atichara)`;
          const futureTransits = transits.filter((t) => t.start > selectedDate);
          const nextStableSegment = futureTransits.find(
            (t) => activeRashis.includes(t.rashi) && getDurationInDays(t.start, t.end) >= 90
          );
          if (nextStableSegment) {
            transitLabel = "Next stable Guru Balam";
            transitDate = formatDateStr(nextStableSegment.start);
          }
        } else {
          transitLabel = "Stable Guru Balam ends";
          transitDate = formattedEnd;
        }
      }
    } else {
      const futureTransits = transits.filter((t) => t.start > selectedDate);
      const nextStableSegment = futureTransits.find(
        (t) => activeRashis.includes(t.rashi) && getDurationInDays(t.start, t.end) >= 90
      );
      const nextTempSegment = futureTransits.find(
        (t) => activeRashis.includes(t.rashi) && getDurationInDays(t.start, t.end) < 90
      );

      if (nextTempSegment && (!nextStableSegment || nextTempSegment.start < nextStableSegment.start)) {
        const tempDuration = getDurationInDays(nextTempSegment.start, nextTempSegment.end);
        transitLabel = "Next temporary Guru Balam";
        transitDate = `${formatDateStr(nextTempSegment.start)} (${tempDuration} days)`;
      } else if (nextStableSegment) {
        transitLabel = "Next stable Guru Balam";
        transitDate = formatDateStr(nextStableSegment.start);
      }
    }
  }

  return {
    name: isGood ? "Present" : "No",
    isGood,
    desc: `Guru in House ${guruDist}`,
    transitLabel: transitLabel || undefined,
    transitDate: transitDate || undefined,
  };
}

/**
 * Computes Shani Balam for a given selected date and Saturn transit placement.
 * Rashi index is 1-12.
 */
export function calculateShaniBalam(
  natalMoonRasi: number,
  transitSaturnRasi: number,
  selectedDate: string,
  transits: TransitSegment[] = SATURN_TRANSITS
): ShaniBalamResult | null {
  if (!natalMoonRasi || !transitSaturnRasi) return null;

  const shaniDist = ((transitSaturnRasi - natalMoonRasi + 12) % 12) + 1;
  let statusName = "Anukulam";
  let isGood: boolean | "medium" = true;

  if ([12, 1, 2].includes(shaniDist)) {
    statusName = "Sade Sati (Elinaati Shani)";
    isGood = false;
  } else if (shaniDist === 8) {
    statusName = "Ashtama Shani";
    isGood = false;
  } else if (shaniDist === 4) {
    statusName = "Ardhastama Shani";
    isGood = false;
  } else if ([5, 7, 9, 10].includes(shaniDist)) {
    statusName = "Madhyamam";
    isGood = "medium";
  }

  let transitLabel = "";
  let transitDate = "";

  if (transits && transits.length > 0) {
    const activeRashis = [3, 6, 11].map(
      (h) => ((natalMoonRasi + h - 2) % 12) + 1
    );

    const currentSegment = transits.find(
      (t) => selectedDate >= t.start && selectedDate <= t.end
    );

    const hasShaniBalam = isGood === true;

    if (hasShaniBalam) {
      if (currentSegment) {
        const duration = getDurationInDays(currentSegment.start, currentSegment.end);
        const isTemp = duration < 90;
        const formattedEnd = formatDateStr(currentSegment.end);

        if (isTemp) {
          transitLabel = "Temporary Shani Balam ends";
          transitDate = `${formattedEnd} (Atichara)`;
          const futureTransits = transits.filter((t) => t.start > selectedDate);
          const nextStableSegment = futureTransits.find(
            (t) => activeRashis.includes(t.rashi) && getDurationInDays(t.start, t.end) >= 90
          );
          if (nextStableSegment) {
            transitLabel = "Next stable Shani Balam";
            transitDate = formatDateStr(nextStableSegment.start);
          }
        } else {
          transitLabel = "Stable Shani Balam ends";
          transitDate = formattedEnd;
        }
      }
    } else {
      const futureTransits = transits.filter((t) => t.start > selectedDate);
      const nextStableSegment = futureTransits.find(
        (t) => activeRashis.includes(t.rashi) && getDurationInDays(t.start, t.end) >= 90
      );
      const nextTempSegment = futureTransits.find(
        (t) => activeRashis.includes(t.rashi) && getDurationInDays(t.start, t.end) < 90
      );

      if (nextTempSegment && (!nextStableSegment || nextTempSegment.start < nextStableSegment.start)) {
        const tempDuration = getDurationInDays(nextTempSegment.start, nextTempSegment.end);
        transitLabel = "Next temporary Shani Balam";
        transitDate = `${formatDateStr(nextTempSegment.start)} (${tempDuration} days)`;
      } else if (nextStableSegment) {
        transitLabel = "Next stable Shani Balam";
        transitDate = formatDateStr(nextStableSegment.start);
      }
    }
  }

  return {
    name: statusName,
    isGood,
    desc: `Shani in House ${shaniDist}`,
    transitLabel: transitLabel || undefined,
    transitDate: transitDate || undefined,
  };
}
