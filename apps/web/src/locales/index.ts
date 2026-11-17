import { enLocale } from "./en";
import { teLocale } from "./te";
import { knLocale } from "./kn";
import { type PrintLanguage, type TranslationSchema } from "./types";

export type { PrintLanguage, TranslationSchema };

export const LOCALES: Record<PrintLanguage, TranslationSchema> = {
  en: enLocale,
  te: teLocale,
  kn: knLocale,
};

export const SANSKRIT_RASHIS = [
  "Mesha", "Vrishabha", "Mithuna", "Karka",
  "Simha", "Kanya", "Tula", "Vrischika",
  "Dhanus", "Makara", "Kumbha", "Meena",
];

export const ENGLISH_RASHIS = [
  "Aries", "Taurus", "Gemini", "Cancer",
  "Leo", "Virgo", "Libra", "Scorpio",
  "Sagittarius", "Capricorn", "Aquarius", "Pisces",
];

export const CANONICAL_NAKSHATRAS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
  "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
  "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
  "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
];

export const CANONICAL_PLANETS = [
  "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu", "Lagna"
];

export function getLocale(lang: PrintLanguage = "en"): TranslationSchema {
  return LOCALES[lang] || LOCALES.en;
}

/**
 * Translates a planet name into the target language.
 */
export function translatePlanet(planet: string | number, lang: PrintLanguage = "en"): string {
  const loc = getLocale(lang);
  let clean = "";
  if (typeof planet === "number") {
    clean = CANONICAL_PLANETS[planet] ?? String(planet);
  } else {
    clean = String(planet ?? "").trim();
  }

  if (lang === "en") return clean;
  const direct = loc.planets[clean];
  if (direct) return direct;

  const aliases: Record<string, string> = {
    Surya: "Sun",
    Chandra: "Moon",
    Kuja: "Mars",
    Mangala: "Mars",
    Budha: "Mercury",
    Guru: "Jupiter",
    Brihaspati: "Jupiter",
    Sukra: "Venus",
    Shukra: "Venus",
    Sani: "Saturn",
    Shani: "Saturn",
    Rahu: "Rahu",
    Ketu: "Ketu",
    Lagna: "Lagna",
    Ascendant: "Lagna",
  };

  const canon = aliases[clean];
  if (canon && loc.planets[canon]) {
    return loc.planets[canon];
  }
  return clean;
}

/**
 * Translates short planet abbreviation for South Indian chart cells.
 */
export function translatePlanetShort(planet: string | number, lang: PrintLanguage = "en"): string {
  const loc = getLocale(lang);
  let clean = "";
  if (typeof planet === "number") {
    clean = CANONICAL_PLANETS[planet] ?? String(planet);
  } else {
    clean = String(planet ?? "").trim();
  }

  const direct = loc.shortPlanets[clean];
  if (direct) return direct;

  const aliases: Record<string, string> = {
    Su: "Sun",
    Mo: "Moon",
    Ch: "Moon",
    Ma: "Mars",
    Ku: "Mars",
    Me: "Mercury",
    Bu: "Mercury",
    Ju: "Jupiter",
    Gu: "Jupiter",
    Ve: "Venus",
    Sk: "Venus",
    Sa: "Saturn",
    Sh: "Saturn",
    Ra: "Rahu",
    Ke: "Ketu",
    La: "Lagna",
    Sun: "Sun",
    Moon: "Moon",
    Mars: "Mars",
    Mercury: "Mercury",
    Jupiter: "Jupiter",
    Venus: "Venus",
    Saturn: "Saturn",
    Surya: "Sun",
    Chandra: "Moon",
    Kuja: "Mars",
    Budha: "Mercury",
    Guru: "Jupiter",
    Sukra: "Venus",
    Shani: "Saturn",
    Rahu: "Rahu",
    Ketu: "Ketu",
    Lagna: "Lagna",
  };

  const canon = aliases[clean];
  if (canon && loc.shortPlanets[canon]) {
    return loc.shortPlanets[canon];
  }
  return clean;
}

/**
 * Translates Rashi by index (0..11) or name (English/Sanskrit).
 */
export function translateRashi(rashi: number | string, lang: PrintLanguage = "en"): string {
  const loc = getLocale(lang);
  let idx = -1;
  if (typeof rashi === "number") {
    idx = ((rashi % 12) + 12) % 12;
  } else {
    const clean = String(rashi ?? "").trim();
    idx = SANSKRIT_RASHIS.findIndex((r) => r.toLowerCase() === clean.toLowerCase());
    if (idx === -1) {
      idx = ENGLISH_RASHIS.findIndex((r) => r.toLowerCase() === clean.toLowerCase());
    }
  }

  if (idx >= 0 && idx < 12) {
    return loc.rashis[idx] ?? String(rashi);
  }
  return String(rashi ?? "");
}

/**
 * Translates Nakshatra by index (0..26) or name.
 */
export function translateNakshatra(nak: number | string, lang: PrintLanguage = "en"): string {
  const loc = getLocale(lang);
  let idx = -1;
  if (typeof nak === "number") {
    idx = ((nak % 27) + 27) % 27;
  } else {
    const clean = String(nak ?? "").trim().toLowerCase();
    idx = CANONICAL_NAKSHATRAS.findIndex((n) => n.toLowerCase() === clean);
    if (idx === -1) {
      // Common alternative spellings
      const alt: Record<string, number> = {
        aswini: 0,
        krithika: 2,
        karthika: 2,
        mrigasira: 4,
        arudra: 5,
        aarudra: 5,
        punarvasu: 6,
        pushyami: 7,
        aslesha: 8,
        makha: 9,
        pubba: 10,
        uttara: 11,
        hastha: 12,
        chitta: 13,
        swathi: 14,
        visakha: 15,
        anuradha: 16,
        jyeshta: 17,
        moola: 18,
        purvashadha: 19,
        uttarashadha: 20,
        sravana: 21,
        dhanishta: 22,
        satabhisha: 23,
        shatabhishak: 23,
        purvabhadra: 24,
        uttarabhadra: 25,
        revathi: 26,
      };
      if (alt[clean] !== undefined) {
        idx = alt[clean];
      }
    }
  }

  if (idx >= 0 && idx < 27) {
    return loc.nakshatras[idx] ?? String(nak);
  }
  return String(nak ?? "");
}

/**
 * Translates Koota name (e.g. "Nadi", "Gana", "Tara", "Rashi", etc.)
 */
export function translateKootaName(name: string, lang: PrintLanguage = "en"): string {
  const clean = String(name ?? "").trim();
  if (lang === "en" || !clean) return clean;
  const loc = getLocale(lang);
  return loc.kootaNames[clean] ?? clean;
}

/**
 * Translates Koota value (e.g. "Adi", "Deva", "Horse", "Brahmin", "Chatushpada", etc.)
 */
export function translateKootaValue(val: string, lang: PrintLanguage = "en"): string {
  const clean = String(val ?? "").trim();
  if (lang === "en" || !clean) return clean;
  const loc = getLocale(lang);

  // If val is a Rashi name or Nakshatra name, translate appropriately
  const sRashiIdx = SANSKRIT_RASHIS.findIndex((r) => r.toLowerCase() === clean.toLowerCase());
  if (sRashiIdx !== -1) {
    return loc.rashis[sRashiIdx];
  }
  const eRashiIdx = ENGLISH_RASHIS.findIndex((r) => r.toLowerCase() === clean.toLowerCase());
  if (eRashiIdx !== -1) {
    return loc.rashis[eRashiIdx];
  }

  // If val is a Planet name (e.g. Lord in Maitri)
  const planetTranslation = loc.planets[clean];
  if (planetTranslation) {
    return planetTranslation;
  }

  // If val is a Nakshatra name (e.g. in Mahendra, Shree Deergha)
  const nakIdx = CANONICAL_NAKSHATRAS.findIndex((n) => n.toLowerCase() === clean.toLowerCase());
  if (nakIdx !== -1) {
    return loc.nakshatras[nakIdx];
  }

  // Check koota values map
  if (loc.kootaValues[clean]) {
    return loc.kootaValues[clean];
  }

  // Check additional koota status map (e.g. "Favorable", "Rajju Dosha", etc.)
  if (loc.additionalKootaStatus[clean]) {
    return loc.additionalKootaStatus[clean];
  }

  return clean;
}

/**
 * Translates gender string ("Male", "Female", "Other")
 */
export function translateGender(gender: string, lang: PrintLanguage = "en"): string {
  const clean = String(gender ?? "").trim();
  if (!clean || lang === "en") return clean;
  const loc = getLocale(lang);
  const g = clean.toLowerCase();
  if (g.startsWith("m")) return loc.profile.male;
  if (g.startsWith("f")) return loc.profile.female;
  return loc.profile.other;
}

/**
 * Translates full Panchanga string components into local language.
 */
export function translatePanchanga(
  tithiName: string,
  paksha: string,
  varaName: string,
  nakshatraName: string,
  pada: number,
  yogaName: string,
  karanaName: string,
  lang: PrintLanguage = "en"
): string {
  if (lang === "en") {
    return `${tithiName} (${paksha}) · ${varaName} · ${nakshatraName} (Pada ${pada}) · ${yogaName} · ${karanaName}`;
  }

  const loc = getLocale(lang);

  // Translate Paksha
  const localPaksha =
    paksha.toLowerCase().includes("krishna")
      ? loc.pakshas.krishna
      : loc.pakshas.shukla;

  // Translate Tithi
  const tClean = tithiName.trim().toLowerCase();
  const tIdx = [
    "pratipada", "dwitiya", "tritiya", "chaturthi", "panchami",
    "shashthi", "saptami", "ashtami", "navami", "dashami",
    "ekadashi", "dwadashi", "trayodashi", "chaturdashi", "purnima",
  ].indexOf(tClean);
  const localTithi = tIdx !== -1 ? loc.tithis[tIdx] : tithiName;

  // Translate Vara
  const vClean = varaName.trim().toLowerCase();
  const vIdx = ["ravi", "soma", "mangala", "budha", "guru", "shukra", "shani"].findIndex(
    (prefix) => vClean.startsWith(prefix) || vClean.includes(prefix)
  );
  const localVara = vIdx !== -1 ? loc.varas[vIdx] : varaName;

  // Translate Nakshatra
  const localNak = translateNakshatra(nakshatraName, lang);

  // Translate Yoga
  const yClean = yogaName.trim().toLowerCase();
  const yIdx = [
    "vishkambha", "priti", "ayushman", "saubhagya", "shobhana",
    "atiganda", "sukarman", "dhriti", "shula", "ganda",
    "vriddhi", "dhruva", "vyaghata", "harshana", "vajra",
    "siddhi", "vyatipata", "variyana", "parigha", "shiva",
    "siddha", "sadhya", "shubha", "shukla", "brahma",
    "indra", "vaidhriti",
  ].findIndex((y) => yClean.includes(y));
  const localYoga = yIdx !== -1 ? loc.yogas[yIdx] : yogaName;

  // Translate Karana
  const kClean = karanaName.trim().toLowerCase();
  const kIdx = [
    "bava", "balava", "kaulava", "taitila", "gara",
    "vanija", "vishti", "shakuni", "chatushpada", "naga", "kimstughna",
  ].findIndex((k) => kClean.includes(k));
  const localKarana = kIdx !== -1 ? loc.karanas[kIdx] : karanaName;

  const padaWord = loc.profile.pada;
  return `${localTithi} (${localPaksha}) · ${localVara} · ${localNak} (${padaWord} ${pada}) · ${localYoga} · ${localKarana}`;
}
