// ============================================================================
// Vedic Ashtakuta (36 Guna) Marriage Matching Engine
// Calculates the classical 8 Kutas between Bride and Groom Moon placements:
// 1. Nadi (8 pts)  2. Rashi / Bhakoota (7 pts)  3. Gana (6 pts)
// 4. Maitri (5 pts)  5. Yoni (4 pts)  6. Tara (3 pts)  7. Vashya (2 pts)  8. Varna (1 pt)
// ============================================================================

import { formatPlanetName, formatRashiName, type NamingLanguageMode } from "./settings";

export interface KutaResult {
  name: string;
  brideVal: string;
  groomVal: string;
  max: number;
  score: number;
  description?: string;
}

export interface AshtakutaExceptions {
  amshaNadi?: { exist: boolean; bride: string; groom: string };
  amshaMaitri?: { exist: boolean; bride: string; groom: string };
}

export interface AdditionalKutaResult {
  name: string;
  brideVal: string;
  groomVal: string;
  status: string;
  isFavorable: boolean;
  description?: string;
}

export interface AshtakutaCalculation {
  kutas: KutaResult[];
  totalScore: number;
  maxScore: number;
  percentage: number;
  verdict: string;
  exceptions?: AshtakutaExceptions;
  additionalKutas: AdditionalKutaResult[];
}

// 27 Nakshatras
export const NAKSHATRA_NAMES = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
  "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
  "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
  "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
] as const;

// 12 Rashis
export const RASHI_NAMES = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
] as const;

// Rashi Lords
export const RASHI_LORDS = [
  "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
  "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
];

// Natural planetary friendship (1 = Friend, 0 = Neutral, -1 = Enemy)
export const PLANET_RELATIONS: Record<string, Record<string, number>> = {
  Sun: { Sun: 1, Moon: 1, Mars: 1, Mercury: 0, Jupiter: 1, Venus: -1, Saturn: -1 },
  Moon: { Sun: 1, Moon: 1, Mars: 1, Mercury: 1, Jupiter: 0, Venus: 0, Saturn: 0 },
  Mars: { Sun: 1, Moon: 1, Mars: 1, Mercury: -1, Jupiter: 1, Venus: 0, Saturn: 0 },
  Mercury: { Sun: 1, Moon: -1, Mars: 0, Mercury: 1, Jupiter: 0, Venus: 1, Saturn: 0 },
  Jupiter: { Sun: 1, Moon: 1, Mars: 1, Mercury: -1, Jupiter: 1, Venus: -1, Saturn: 0 },
  Venus: { Sun: -1, Moon: -1, Mars: 0, Mercury: 1, Jupiter: 0, Venus: 1, Saturn: 1 },
  Saturn: { Sun: -1, Moon: -1, Mars: -1, Mercury: 1, Jupiter: 0, Venus: 1, Saturn: 1 },
};

// 1. Nadi: Adi (Vata), Madhya (Pitta), Antya (Kapha)
// Sequence in classical order:
// Ashwini (Adi), Bharani (Madhya), Krittika (Antya), Rohini (Antya), Mrigashira (Madhya), Ardra (Adi)...
// Or standard 3-cycle:
const NAKSHATRA_NADIS: Array<"Adi" | "Madhya" | "Antya"> = [
  "Adi",    // 0: Ashwini
  "Madhya", // 1: Bharani
  "Antya",  // 2: Krittika
  "Antya",  // 3: Rohini
  "Madhya", // 4: Mrigashira
  "Adi",    // 5: Ardra
  "Adi",    // 6: Punarvasu
  "Madhya", // 7: Pushya
  "Antya",  // 8: Ashlesha
  "Antya",  // 9: Magha
  "Madhya", // 10: Purva Phalguni
  "Adi",    // 11: Uttara Phalguni
  "Adi",    // 12: Hasta
  "Madhya", // 13: Chitra
  "Antya",  // 14: Swati
  "Antya",  // 15: Vishakha
  "Madhya", // 16: Anuradha
  "Antya",  // 17: Jyeshtha (In traditional South Indian system matching screenshot: Antya)
  "Adi",    // 18: Mula
  "Madhya", // 19: Purva Ashadha
  "Antya",  // 20: Uttara Ashadha
  "Antya",  // 21: Shravana
  "Madhya", // 22: Dhanishta
  "Adi",    // 23: Shatabhisha
  "Adi",    // 24: Purva Bhadrapada
  "Madhya", // 25: Uttara Bhadrapada
  "Antya",  // 26: Revati
];

// 2. Gana: Deva, Manushya, Rakshasa
const NAKSHATRA_GANAS: Array<"Deva" | "Manushya" | "Rakshasa"> = [
  "Deva",     // Ashwini
  "Manushya", // Bharani
  "Rakshasa", // Krittika
  "Manushya", // Rohini
  "Deva",     // Mrigashira
  "Manushya", // Ardra
  "Deva",     // Punarvasu
  "Deva",     // Pushya
  "Rakshasa", // Ashlesha
  "Rakshasa", // Magha
  "Manushya", // Purva Phalguni
  "Manushya", // Uttara Phalguni
  "Deva",     // Hasta
  "Rakshasa", // Chitra
  "Deva",     // Swati
  "Rakshasa", // Vishakha
  "Deva",     // Anuradha
  "Rakshasa", // Jyeshtha
  "Rakshasa", // Mula
  "Manushya", // Purva Ashadha
  "Manushya", // Uttara Ashadha
  "Deva",     // Shravana
  "Rakshasa", // Dhanishta
  "Rakshasa", // Shatabhisha
  "Manushya", // Purva Bhadrapada
  "Manushya", // Uttara Bhadrapada
  "Deva",     // Revati
];

// 3. Yoni Animals
const NAKSHATRA_YONIS: string[] = [
  "Horse",    // 0: Ashwini
  "Elephant", // 1: Bharani
  "Sheep",    // 2: Krittika
  "Serpent",  // 3: Rohini
  "Serpent",  // 4: Mrigashira
  "Dog",      // 5: Ardra
  "Cat",      // 6: Punarvasu
  "Sheep",    // 7: Pushya
  "Cat",      // 8: Ashlesha
  "Rat",      // 9: Magha
  "Rat",      // 10: Purva Phalguni
  "Cow",      // 11: Uttara Phalguni
  "Buffalo",  // 12: Hasta
  "Tiger",    // 13: Chitra
  "Buffalo",  // 14: Swati
  "Tiger",    // 15: Vishakha
  "Deer",     // 16: Anuradha
  "Deer",     // 17: Jyeshtha
  "Dog",      // 18: Mula
  "Monkey",   // 19: Purva Ashadha
  "Mongoose", // 20: Uttara Ashadha
  "Monkey",   // 21: Shravana
  "Lion",     // 22: Dhanishta
  "Horse",    // 23: Shatabhisha
  "Lion",     // 24: Purva Bhadrapada
  "Cow",      // 25: Uttara Bhadrapada
  "Elephant", // 26: Revati
];

// Rajju classification for 27 Nakshatras:
// Shiro (Head), Kanta (Neck), Nabhi (Navel), Kati (Waist), Pada (Feet)
export const RAJJU_NAMES = ["Shiro", "Kanta", "Nabhi", "Kati", "Pada"] as const;

export const NAKSHATRA_RAJJUS: Array<"Shiro" | "Kanta" | "Nabhi" | "Kati" | "Pada"> = [
  "Pada",   // 0: Ashwini
  "Kati",   // 1: Bharani
  "Nabhi",  // 2: Krittika
  "Kanta", // 3: Rohini
  "Shiro",  // 4: Mrigashira
  "Kanta", // 5: Ardra
  "Nabhi",  // 6: Punarvasu
  "Kati",   // 7: Pushya
  "Pada",   // 8: Ashlesha
  "Pada",   // 9: Magha
  "Kati",   // 10: Purva Phalguni
  "Nabhi",  // 11: Uttara Phalguni
  "Kanta", // 12: Hasta
  "Shiro",  // 13: Chitra
  "Kanta", // 14: Swati
  "Nabhi",  // 15: Vishakha
  "Kati",   // 16: Anuradha
  "Pada",   // 17: Jyeshtha
  "Pada",   // 18: Mula
  "Kati",   // 19: Purva Ashadha
  "Nabhi",  // 20: Uttara Ashadha
  "Kanta", // 21: Shravana
  "Shiro",  // 22: Dhanishta
  "Kanta", // 23: Shatabhisha
  "Nabhi",  // 24: Purva Bhadrapada
  "Kati",   // 25: Uttara Bhadrapada
  "Pada",   // 26: Revati
];

// Classical mutual Vedha (affliction) pairs between Nakshatras (0-indexed)
export const VEDHA_PAIRS: [number, number][] = [
  [0, 17],  // Ashwini <-> Jyeshtha
  [1, 16],  // Bharani <-> Anuradha
  [2, 15],  // Krittika <-> Vishakha
  [3, 14],  // Rohini <-> Swati
  [5, 21],  // Ardra <-> Shravana
  [6, 20],  // Punarvasu <-> Uttara Ashadha
  [7, 19],  // Pushya <-> Purva Ashadha
  [8, 18],  // Ashlesha <-> Mula
  [9, 26],  // Magha <-> Revati
  [10, 25], // Purva Phalguni <-> Uttara Bhadrapada
  [11, 24], // Uttara Phalguni <-> Purva Bhadrapada
  [12, 23], // Hasta <-> Shatabhisha
  [4, 13],  // Mrigashira <-> Chitra
  [4, 22],  // Mrigashira <-> Dhanishta
  [13, 22], // Chitra <-> Dhanishta
];

// Yoni Inimical Pairs (Sworn Enemies -> 0 score)
const SWORN_ENEMIES: Array<[string, string]> = [
  ["Horse", "Buffalo"],
  ["Elephant", "Lion"],
  ["Sheep", "Monkey"],
  ["Serpent", "Mongoose"],
  ["Dog", "Deer"],
  ["Cat", "Rat"],
  ["Cow", "Tiger"],
];

// 4. Varna by Rashi
// Cancer(3), Scorpio(7), Pisces(11) = Brahmin (Value 4)
// Aries(0), Leo(4), Sagittarius(8) = Kshatriya (Value 3)
// Taurus(1), Virgo(5), Capricorn(9) = Vaishya (Value 2)
// Gemini(2), Libra(6), Aquarius(10) = Shudra (Value 1)
const RASHI_VARNA_NAMES = [
  "Kshatriya", "Vaishya", "Shudra", "Brahmin",
  "Kshatriya", "Vaishya", "Shudra", "Brahmin",
  "Kshatriya", "Vaishya", "Shudra", "Brahmin",
];

const RASHI_VARNA_VALUES = [
  3, 2, 1, 4,
  3, 2, 1, 4,
  3, 2, 1, 4,
];

// 5. Vashya by Rashi (sign-only fallback when Moon degree within sign is unavailable: Dhanu = Manava, Makara = Jalachara)
export type VashyaType = "Chatushpada" | "Manava" | "Jalachara" | "Vanachara" | "Keeta";

const RASHI_VASHYA_NAMES: VashyaType[] = [
  "Chatushpada", // 0: Aries
  "Chatushpada", // 1: Taurus
  "Manava",      // 2: Gemini
  "Jalachara",   // 3: Cancer
  "Vanachara",   // 4: Leo
  "Manava",      // 5: Virgo
  "Manava",      // 6: Libra
  "Keeta",       // 7: Scorpio
  "Manava",      // 8: Sagittarius (first half Manava, second half Chatushpada)
  "Jalachara",   // 9: Capricorn (first half Chatushpada, second half Jalachara)
  "Manava",      // 10: Aquarius
  "Jalachara",   // 11: Pisces
];

const VASHYA_SCORE_TABLE: Record<VashyaType, Record<VashyaType, number>> = {
  Chatushpada: { Chatushpada: 2, Manava: 1, Jalachara: 1, Vanachara: 1.5, Keeta: 1 },
  Manava:      { Chatushpada: 1, Manava: 2, Jalachara: 1.5, Vanachara: 0, Keeta: 1 },
  Jalachara:   { Chatushpada: 1, Manava: 1.5, Jalachara: 2, Vanachara: 1, Keeta: 1 },
  Vanachara:   { Chatushpada: 0, Manava: 0, Jalachara: 0, Vanachara: 2, Keeta: 0 },
  Keeta:       { Chatushpada: 1, Manava: 1, Jalachara: 1, Vanachara: 0, Keeta: 2 },
};

/**
 * Classifies Vashya using sidereal Moon Rashi (0..11) and optional degree within sign [0, 30).
 * Falls back to sign-only classification (Dhanu = Manava, Makara = Jalachara) when degreeInSign is omitted.
 */
export function getVashyaForRashi(rashiIndex: number, degreeInSign?: number): VashyaType {
  const rashi = ((Math.trunc(rashiIndex) % 12) + 12) % 12;
  if (typeof degreeInSign === "number" && Number.isFinite(degreeInSign)) {
    const deg = ((degreeInSign % 30) + 30) % 30;
    if (rashi === 8) {
      return deg < 15 ? "Manava" : "Chatushpada";
    }
    if (rashi === 9) {
      return deg < 15 ? "Chatushpada" : "Jalachara";
    }
  }
  return RASHI_VASHYA_NAMES[rashi] ?? "Jalachara";
}

export function calculateVashyaScore(brideVashya: VashyaType, groomVashya: VashyaType): number {
  return VASHYA_SCORE_TABLE[brideVashya][groomVashya];
}

// Tara Names (1-9)
const TARA_NAMES = [
  "Janma", "Sampat", "Vipat", "Kshema", "Pratyak", "Sadhana", "Naidhana", "Mitra", "P.Maitri",
];

/**
 * Returns Amsha Nadi ("Adi" | "Madhya" | "Antya") based on Nakshatra (0..26) and Pada (1..4)
 * as defined in the classical 3-cycle mapping.
 */
export function getAmshaNadi(nakshatraIndex: number, pada: number): "Adi" | "Madhya" | "Antya" {
  const rem = ((nakshatraIndex % 27) + 27) % 3;
  const p = Math.max(1, Math.min(4, Math.round(pada)));
  if (rem === 0) {
    // 1 (Ashwini), 4 (Rohini), 7 (Punarvasu), 10 (Magha), 13 (Hasta), 16 (Vishakha), 19 (Mula), 22 (Shravana), 25 (P.Bhadra)
    if (p === 1) return "Adi";
    if (p === 2) return "Madhya";
    return "Antya"; // p === 3 || p === 4
  } else if (rem === 1) {
    // 2 (Bharani), 5 (Mrigashira), 8 (Pushya), 11 (P.Phalguni), 14 (Chitra), 17 (Anuradha), 20 (P.Ashadha), 23 (Dhanishta), 26 (U.Bhadra)
    if (p === 1) return "Madhya";
    if (p === 2 || p === 3) return "Adi";
    return "Madhya"; // p === 4
  } else {
    // 3 (Krittika), 6 (Ardra), 9 (Ashlesha), 12 (U.Phalguni), 15 (Swati), 18 (Jyeshtha), 21 (U.Ashadha), 24 (Shatabhisha), 27 (Revati)
    if (p === 1 || p === 2) return "Antya";
    if (p === 3) return "Madhya";
    return "Adi"; // p === 4
  }
}

/**
 * Calculates planetary relationship score (0, 0.5, 1, 3, 4, 5) between two planetary lords.
 */
export function calculateGrahaMaitriScore(lord1: string, lord2: string): number {
  if (lord1 === lord2) return 5;
  const rel1 = PLANET_RELATIONS[lord1]?.[lord2] ?? 0;
  const rel2 = PLANET_RELATIONS[lord2]?.[lord1] ?? 0;
  if (rel1 === 1 && rel2 === 1) {
    return 5;
  } else if ((rel1 === 1 && rel2 === 0) || (rel1 === 0 && rel2 === 1)) {
    return 4;
  } else if (rel1 === 0 && rel2 === 0) {
    return 3;
  } else if ((rel1 === 1 && rel2 === -1) || (rel1 === -1 && rel2 === 1)) {
    return 1;
  } else if ((rel1 === 0 && rel2 === -1) || (rel1 === -1 && rel2 === 0)) {
    return 0.5;
  }
  return 0;
}

/**
 * Calculates Ashtakuta matching between Bride and Groom.
 * @param brideNakshatra 0..26
 * @param brideRashi 0..11
 * @param groomNakshatra 0..26
 * @param groomRashi 0..11
 * @param bridePada 1..4 (default 1)
 * @param groomPada 1..4 (default 1)
 * @param brideNavamshaRashi 0..11 (default 0)
 * @param groomNavamshaRashi 0..11 (default 0)
 * @param naming Optional naming language mode
 * @param brideMoonDegreeInSign Optional sidereal Moon degree within Rashi [0, 30)
 * @param groomMoonDegreeInSign Optional sidereal Moon degree within Rashi [0, 30)
 */
export function calculateAshtakuta(
  brideNakshatra: number,
  brideRashi: number,
  groomNakshatra: number,
  groomRashi: number,
  bridePada: number = 1,
  groomPada: number = 1,
  brideNavamshaRashi: number = 0,
  groomNavamshaRashi: number = 0,
  naming?: NamingLanguageMode,
  brideMoonDegreeInSign?: number,
  groomMoonDegreeInSign?: number,
): AshtakutaCalculation {
  // 1. Nadi Kuta (Max 8)
  const brideNadi = NAKSHATRA_NADIS[brideNakshatra % 27] ?? "Madhya";
  const groomNadi = NAKSHATRA_NADIS[groomNakshatra % 27] ?? "Antya";
  let nadiScore = 8;
  if (brideNadi === groomNadi) {
    nadiScore = 0; // Nadi Dosha
  }

  // 2. Rashi / Bhakoota Kuta (Max 7)
  const rashiDiff = ((groomRashi - brideRashi + 12) % 12) + 1;
  let rashiScore = 7;
  // 2/12 (Dwirdwadasha), 6/8 (Shadashtaka), 9/5 (Navapanchama) generally give 0
  if (
    rashiDiff === 2 || rashiDiff === 12 ||
    rashiDiff === 6 || rashiDiff === 8 ||
    rashiDiff === 5 || rashiDiff === 9
  ) {
    rashiScore = 0;
  }

  // 3. Gana Kuta (Max 6)
  const brideGana = NAKSHATRA_GANAS[brideNakshatra % 27] ?? "Deva";
  const groomGana = NAKSHATRA_GANAS[groomNakshatra % 27] ?? "Rakshasa";
  let ganaScore = 0;
  if (brideGana === groomGana) {
    ganaScore = 6;
  } else if (groomGana === "Deva" && brideGana === "Manushya") {
    ganaScore = 6;
  } else if (groomGana === "Manushya" && brideGana === "Deva") {
    ganaScore = 5;
  } else if (groomGana === "Rakshasa" && brideGana === "Deva") {
    ganaScore = 0;
  } else if (groomGana === "Rakshasa" && brideGana === "Manushya") {
    ganaScore = 0;
  } else if (brideGana === "Rakshasa") {
    ganaScore = 0;
  }

  // 4. Graha Maitri Kuta (Max 5)
  const brideLord = RASHI_LORDS[brideRashi % 12] ?? "Moon";
  const groomLord = RASHI_LORDS[groomRashi % 12] ?? "Mars";
  const maitriScore = calculateGrahaMaitriScore(brideLord, groomLord);

  // 5. Yoni Kuta (Max 4)
  const brideYoni = NAKSHATRA_YONIS[brideNakshatra % 27] ?? "Sheep";
  const groomYoni = NAKSHATRA_YONIS[groomNakshatra % 27] ?? "Tiger";
  let yoniScore = 2; // neutral default
  if (brideYoni === groomYoni) {
    yoniScore = 4;
  } else {
    const isEnemies = SWORN_ENEMIES.some(
      ([a, b]) => (a === brideYoni && b === groomYoni) || (a === groomYoni && b === brideYoni)
    );
    if (isEnemies) {
      yoniScore = 0;
    } else {
      // In classical table: Sheep & Tiger gives 1
      if (
        (brideYoni === "Sheep" && groomYoni === "Tiger") ||
        (brideYoni === "Tiger" && groomYoni === "Sheep")
      ) {
        yoniScore = 1;
      } else {
        yoniScore = 2;
      }
    }
  }

  // 6. Tara Kuta (Max 3)
  // Distance from Bride to Groom
  const d1 = ((groomNakshatra - brideNakshatra + 27) % 27) + 1;
  const taraFromBride = ((d1 - 1) % 9) + 1; // 1..9
  // Distance from Groom to Bride
  const d2 = ((brideNakshatra - groomNakshatra + 27) % 27) + 1;
  const taraFromGroom = ((d2 - 1) % 9) + 1; // 1..9

  const brideTaraName = TARA_NAMES[taraFromBride - 1] ?? "Janma";
  const groomTaraName = TARA_NAMES[taraFromGroom - 1] ?? "Janma";

  // Auspicious taras: 2, 4, 6, 8, 9
  const goodTaras = [2, 4, 6, 8, 9];
  const bGood = goodTaras.includes(taraFromBride);
  const gGood = goodTaras.includes(taraFromGroom);

  let taraScore = 0;
  if (bGood && gGood) {
    taraScore = 3;
  } else if (bGood || gGood) {
    taraScore = 1.5;
  } else {
    taraScore = 0;
  }

  // 7. Vashya Kuta (Max 2)
  const brideVashya = getVashyaForRashi(brideRashi, brideMoonDegreeInSign);
  const groomVashya = getVashyaForRashi(groomRashi, groomMoonDegreeInSign);
  const vashyaScore = calculateVashyaScore(brideVashya, groomVashya);

  // 8. Varna Kuta (Max 1)
  const brideVarna = RASHI_VARNA_NAMES[brideRashi % 12] ?? "Brahmin";
  const groomVarna = RASHI_VARNA_NAMES[groomRashi % 12] ?? "Brahmin";
  const bVal = RASHI_VARNA_VALUES[brideRashi % 12] ?? 4;
  const gVal = RASHI_VARNA_VALUES[groomRashi % 12] ?? 4;
  const varnaScore = gVal >= bVal ? 1 : 0;

  // Build the Kutas array in the exact order requested:
  // Nadi, Rashi, Gana, Maitri, Yoni, Tara, Vashya, Varna
  const kutas: KutaResult[] = [
    {
      name: "Nadi",
      brideVal: brideNadi,
      groomVal: groomNadi,
      max: 8,
      score: nadiScore,
    },
    {
      name: "Rashi",
      brideVal: formatRashiName(brideRashi, naming),
      groomVal: formatRashiName(groomRashi, naming),
      max: 7,
      score: rashiScore,
    },
    {
      name: "Gana",
      brideVal: brideGana,
      groomVal: groomGana,
      max: 6,
      score: ganaScore,
    },
    {
      name: "Maitri",
      brideVal: formatPlanetName(brideLord, naming),
      groomVal: formatPlanetName(groomLord, naming),
      max: 5,
      score: maitriScore,
    },
    {
      name: "Yoni",
      brideVal: brideYoni,
      groomVal: groomYoni,
      max: 4,
      score: yoniScore,
    },
    {
      name: "Tara",
      brideVal: brideTaraName,
      groomVal: groomTaraName,
      max: 3,
      score: taraScore,
    },
    {
      name: "Vashya",
      brideVal: brideVashya,
      groomVal: groomVashya,
      max: 2,
      score: vashyaScore,
    },
    {
      name: "Varna",
      brideVal: brideVarna,
      groomVal: groomVarna,
      max: 1,
      score: varnaScore,
    },
  ];

  const totalScore = kutas.reduce((acc, k) => acc + k.score, 0);
  const maxScore = 36;
  const percentage = Math.round((totalScore / maxScore) * 100);

  let verdict = "Average Match";
  if (totalScore >= 28) {
    verdict = "Excellent Match (Uttama)";
  } else if (totalScore >= 18) {
    verdict = "Good / Auspicious Match (Madhyama)";
  } else {
    verdict = "Inauspicious / Low Match (Adhama)";
  }

  // Check Exceptions:
  // 1. Amsha Nadi Exception:
  // If Ashtakuta Nadi score is 0 (Eka-Nadi dosha), check Amsha Nadi for Bride & Groom.
  // If their Amsha Nadis are different, an exception exists!
  let amshaNadiException: { exist: boolean; bride: string; groom: string } | undefined;
  if (nadiScore === 0) {
    const brideAmshaNadi = getAmshaNadi(brideNakshatra, bridePada);
    const groomAmshaNadi = getAmshaNadi(groomNakshatra, groomPada);
    if (brideAmshaNadi !== groomAmshaNadi) {
      amshaNadiException = {
        exist: true,
        bride: brideAmshaNadi,
        groom: groomAmshaNadi,
      };
    }
  }

  // 2. Amsha Maitri Exception:
  // If Graha Maitri score < 3, check Moon's Navamsha Rashi lords.
  // If the Navamsha lords friendship score >= 3, an exception exists!
  let amshaMaitriException: { exist: boolean; bride: string; groom: string } | undefined;
  if (maitriScore < 3) {
    const brideNavLord = RASHI_LORDS[brideNavamshaRashi % 12] ?? "Moon";
    const groomNavLord = RASHI_LORDS[groomNavamshaRashi % 12] ?? "Mars";
    const navMaitriScore = calculateGrahaMaitriScore(brideNavLord, groomNavLord);
    if (navMaitriScore >= 3) {
      amshaMaitriException = {
        exist: true,
        bride: formatPlanetName(brideNavLord, naming),
        groom: formatPlanetName(groomNavLord, naming),
      };
    }
  }

  const exceptions: AshtakutaExceptions | undefined =
    amshaNadiException || amshaMaitriException
      ? {
        amshaNadi: amshaNadiException,
        amshaMaitri: amshaMaitriException,
      }
      : undefined;

  // --------------------------------------------------------------------------
  // Additional Kutas (Dvadashakuta): Mahendra, Shree Deergha, Rajju, Vedha
  // --------------------------------------------------------------------------
  const brideNakName = NAKSHATRA_NAMES[brideNakshatra % 27] ?? "Ashwini";
  const groomNakName = NAKSHATRA_NAMES[groomNakshatra % 27] ?? "Bharani";
  const nakDist = ((groomNakshatra - brideNakshatra + 27) % 27) + 1;

  // 9. Mahendra Kuta (counts: 4, 7, 10, 13, 16, 19, 22, 25)
  const mahendraFavorable = [4, 7, 10, 13, 16, 19, 22, 25].includes(nakDist);
  const mahendraKuta: AdditionalKutaResult = {
    name: "Mahendra",
    brideVal: brideNakName,
    groomVal: groomNakName,
    status: mahendraFavorable ? "Favorable" : "Absent",
    isFavorable: mahendraFavorable,
    description: mahendraFavorable
      ? "Promotes progeny, longevity, and mutual well-being"
      : "Mahendra yoga absent",
  };

  // 10. Shree Deergha Kuta (Distance >= 15 Favorable, 8-14 Moderate, <8 Unfavorable)
  let shreeDeerghaStatus = "Unfavorable";
  let shreeDeerghaFavorable = false;
  if (nakDist >= 15) {
    shreeDeerghaStatus = "Favorable";
    shreeDeerghaFavorable = true;
  } else if (nakDist >= 8) {
    shreeDeerghaStatus = "Moderate";
    shreeDeerghaFavorable = true;
  } else {
    shreeDeerghaStatus = "Unfavorable";
    shreeDeerghaFavorable = false;
  }
  const distSuffix = (n: number) => {
    const j = n % 10;
    const k = n % 100;
    if (j === 1 && k !== 11) return `${n}st`;
    if (j === 2 && k !== 12) return `${n}nd`;
    if (j === 3 && k !== 13) return `${n}rd`;
    return `${n}th`;
  };

  const shreeDeerghaKuta: AdditionalKutaResult = {
    name: "Shree Deergha",
    brideVal: brideNakName,
    groomVal: `${groomNakName} (${distSuffix(nakDist)})`,
    status: shreeDeerghaStatus,
    isFavorable: shreeDeerghaFavorable,
    description: `Distance: ${nakDist} Nakshatras from Bride to Groom`,
  };

  // 11. Rajju Kuta (Different Rajju is auspicious; Same Rajju causes Rajju Dosha)
  const brideRajju = NAKSHATRA_RAJJUS[brideNakshatra % 27] ?? "Pada";
  const groomRajju = NAKSHATRA_RAJJUS[groomNakshatra % 27] ?? "Pada";
  const hasRajjuDosha = brideRajju === groomRajju;
  const rajjuKuta: AdditionalKutaResult = {
    name: "Rajju",
    brideVal: brideRajju,
    groomVal: groomRajju,
    status: hasRajjuDosha ? "Rajju Dosha" : "No Dosha",
    isFavorable: !hasRajjuDosha,
    description: hasRajjuDosha
      ? `Both share ${brideRajju} Rajju (Rajju Dosha)`
      : `Different Rajjus (${brideRajju} & ${groomRajju}) - Auspicious`,
  };

  // 12. Vedha Kuta (Afflicted Nakshatra pair causes Vedha Dosha)
  const hasVedhaDosha = VEDHA_PAIRS.some(
    ([a, b]) =>
      (a === (brideNakshatra % 27) && b === (groomNakshatra % 27)) ||
      (a === (groomNakshatra % 27) && b === (brideNakshatra % 27))
  );
  const vedhaKuta: AdditionalKutaResult = {
    name: "Vedha",
    brideVal: brideNakName,
    groomVal: groomNakName,
    status: hasVedhaDosha ? "Vedha Dosha" : "No Dosha",
    isFavorable: !hasVedhaDosha,
    description: hasVedhaDosha
      ? `Vedha affliction between ${brideNakName} and ${groomNakName}`
      : "No Vedha affliction between Nakshatras",
  };

  const additionalKutas: AdditionalKutaResult[] = [
    mahendraKuta,
    shreeDeerghaKuta,
    rajjuKuta,
    vedhaKuta,
  ];

  return {
    kutas,
    totalScore,
    maxScore,
    percentage,
    verdict,
    exceptions,
    additionalKutas,
  };
}

/**
 * Calculates person age in completed years from ISO date string YYYY-MM-DD.
 */
export function calculateAge(birthDateStr: string): number {
  if (!birthDateStr) return 0;
  const [yearStr, monthStr, dayStr] = birthDateStr.split("-");
  const birthYear = Number(yearStr);
  const birthMonth = Number(monthStr);
  const birthDay = Number(dayStr);
  if (!birthYear || isNaN(birthYear)) return 0;

  const today = new Date();
  let age = today.getFullYear() - birthYear;
  const mDiff = (today.getMonth() + 1) - birthMonth;
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < birthDay)) {
    age--;
  }
  return Math.max(0, age);
}
