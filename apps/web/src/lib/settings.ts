import { getAllCities } from "../engine/cities";
import { AYANAMSHAS, type AyanamshaMode } from "../engine/ayanamsha";

export interface PanchangaPreferences {
  masa: string[];
  tithi: number[];
  vara: string[];
  nakshatra: number[];
  yoga: number[];
  karana: string[];
}

export const MUHURTHA_CONDITIONS = [
  { key: "saptamasthaGraha", label: "Saptamastha Graha" },
  { key: "chandraIn6812", label: "Chandra in 6, 8, 12" },
  { key: "sagrahaChandraDosha", label: "Sagraha Chandra Dosha" },
  { key: "bhriguShatka", label: "Bhrigu Shatka" },
  { key: "asthangatha", label: "Asthangatha (Combustion)" },
  { key: "dagdhaTithi", label: "Dagdha Tithi Dosha" },
  { key: "badPanchakam", label: "Bad Panchakam" },
  { key: "rahuKalam", label: "Rahu Kalam" },
  { key: "yamagandam", label: "Yamagandam" },
  { key: "varjyam", label: "Varjyam" },
  { key: "durmuhurtham", label: "Durmuhurtham" },
  { key: "ashtamasthaKuja", label: "Ashtamastha Kuja" },
  { key: "sankrantiDosha", label: "Sankranti Dosha" },
  { key: "kruraMuhurtha", label: "Krura Muhurtha" },
  { key: "grahanam", label: "Grahanam (Eclipse)" },
  { key: "grahanaUtpataDosha", label: "Grahana Utpata Dosha" },
  { key: "gandantaMoon", label: "Gandanta (Moon)" },
  { key: "lagnaGandanta", label: "Lagna Gandanta" },
  { key: "lagnaTyajyam", label: "Lagna Tyajyam" },
  { key: "lagnaSandhi", label: "Lagna Sandhi (0°–3° & 27°–30°)" },
  { key: "lagnaPapaKartari", label: "Lagna Papa Kartari" },
  { key: "chandraPapaKartari", label: "Chandra Papa Kartari" },
  { key: "vargottamaLagna", label: "Vargottama Lagna Required" },
  { key: "ashtamaLagnaDoshamu", label: "Ashtama Lagna Dosham" },
] as const;

export type MuhurthaConditionKey = typeof MUHURTHA_CONDITIONS[number]["key"];
export type MuhurthaPreferences = Record<MuhurthaConditionKey, boolean>;

export type NamingLanguageMode = "english" | "sanskrit";

export type LandingPageId =
  | "home"
  | "jataka"
  | "matching"
  | "profiles"
  | "panchanga"
  | "sankalpa"
  | "astroclock"
  | "muhurtha"
  | "finder"
  | "muhurtha-finder"
  | "settings";

export const LANDING_PAGE_OPTIONS: { value: LandingPageId; label: string }[] = [
  { value: "home", label: "Home" },
  { value: "jataka", label: "e-Jataka (Horoscope)" },
  { value: "matching", label: "e-Match (Marriage Matching)" },
  { value: "profiles", label: "e-Profiles (Saved Profiles)" },
  { value: "panchanga", label: "e-Panchanga (Daily Panchanga)" },
  { value: "sankalpa", label: "e-Sankalpa (Sankalpa Popup)" },
  { value: "astroclock", label: "e-Clock (Astro Clock)" },
  { value: "muhurtha", label: "Muhurtha Analyzer Dashboard" },
  { value: "finder", label: "Muhurtha Analyzer" },
  { value: "muhurtha-finder", label: "Muhurtha Finder" },
  { value: "settings", label: "Settings" },
];

// Full Sanskrit Planet Names (as requested by user)
export const SANSKRIT_PLANET_NAMES: Record<string, string> = {
  Sun: "Surya",
  Moon: "Chandra",
  Mars: "Kuja",
  Mercury: "Budha",
  Jupiter: "Guru",
  Venus: "Sukra",
  Saturn: "Shani",
  Rahu: "Rahu",
  Ketu: "Ketu",
  Lagna: "Lagna",
};

// Short Sanskrit Planet Names (as requested by user)
// Sun = Su, Moon = Ch, Mars = Ku, Mercury = Bu, Jupiter = Gu, Venus = Sk, Saturn = Sa, Rahu = Ra, Ketu = Ke, Lagna = La
export const SANSKRIT_PLANET_SHORT: Record<string, string> = {
  Sun: "Su",
  Moon: "Ch",
  Mars: "Ku",
  Mercury: "Bu",
  Jupiter: "Gu",
  Venus: "Sk",
  Saturn: "Sa",
  Rahu: "Ra",
  Ketu: "Ke",
  Lagna: "La",
};

// Standard Short English Planet Names
export const ENGLISH_PLANET_SHORT: Record<string, string> = {
  Sun: "Su",
  Moon: "Mo",
  Mars: "Ma",
  Mercury: "Me",
  Jupiter: "Ju",
  Venus: "Ve",
  Saturn: "Sa",
  Rahu: "Ra",
  Ketu: "Ke",
  Lagna: "La",
};

// 12 Sanskrit Rashi Names
export const SANSKRIT_RASHI_NAMES = [
  "Mesha",
  "Vrishabha",
  "Mithuna",
  "Karka",
  "Simha",
  "Kanya",
  "Tula",
  "Vrischika",
  "Dhanus",
  "Makara",
  "Kumbha",
  "Meena",
] as const;

// 12 English Rashi Names
export const ENGLISH_RASHI_NAMES = [
  "Aries",
  "Taurus",
  "Gemini",
  "Cancer",
  "Leo",
  "Virgo",
  "Libra",
  "Scorpio",
  "Sagittarius",
  "Capricorn",
  "Aquarius",
  "Pisces",
] as const;

export function formatPlanetName(name: string, mode?: NamingLanguageMode): string {
  const currentMode = mode ?? readAppSettings().planetNaming ?? "sanskrit";
  if (currentMode === "sanskrit") {
    return SANSKRIT_PLANET_NAMES[name] ?? name;
  }
  return name;
}

export function formatPlanetShortName(name: string, mode?: NamingLanguageMode): string {
  const currentMode = mode ?? readAppSettings().planetNaming ?? "sanskrit";
  if (currentMode === "sanskrit") {
    return SANSKRIT_PLANET_SHORT[name] ?? name.slice(0, 2);
  }
  return ENGLISH_PLANET_SHORT[name] ?? name.slice(0, 2);
}

export function formatRashiName(index: number, mode?: NamingLanguageMode): string {
  const currentMode = mode ?? readAppSettings().rashiNaming ?? "sanskrit";
  const safeIdx = ((index % 12) + 12) % 12;
  if (currentMode === "sanskrit") {
    return SANSKRIT_RASHI_NAMES[safeIdx];
  }
  return ENGLISH_RASHI_NAMES[safeIdx];
}

export interface AppSettings {
  defaultCityKey: string;
  defaultLandingPage?: LandingPageId;
  ayanamsha: AyanamshaMode;
  planetNaming: NamingLanguageMode;
  rashiNaming: NamingLanguageMode;
  panchanga: PanchangaPreferences;
  muhurtha: MuhurthaPreferences;
}

export const DEFAULT_MUHURTHA_PREFERENCES: MuhurthaPreferences = {
  saptamasthaGraha: true,
  chandraIn6812: false,
  sagrahaChandraDosha: false,
  bhriguShatka: true,
  asthangatha: true,
  dagdhaTithi: true,
  badPanchakam: false,
  rahuKalam: true,
  yamagandam: true,
  varjyam: true,
  durmuhurtham: true,
  ashtamasthaKuja: true,
  sankrantiDosha: true,
  kruraMuhurtha: false,
  grahanam: false,
  grahanaUtpataDosha: false,
  gandantaMoon: false,
  lagnaGandanta: false,
  lagnaTyajyam: false,
  lagnaSandhi: false,
  lagnaPapaKartari: false,
  chandraPapaKartari: false,
  vargottamaLagna: false,
  ashtamaLagnaDoshamu: true,
};

export const PANCHANGA_OPTIONS = {
  masa: ["Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada", "Ashwayuja", "Kartika", "Margashira", "Pausha", "Magha", "Phalguna", "Adhika"].map((name) => ({ key: name, label: name })),
  tithi: [
    "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Purnima",
    "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Amavasya",
  ].map((name, index) => ({ key: index + 1, label: `${index < 15 ? "S" : "K"}-${name}` })),
  vara: ["Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"].map((name) => ({ key: name, label: name })),
  nakshatra: [
    "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashirsha", "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
  ].map((label, index) => ({ key: index + 1, label })),
  yoga: [
    "Vishkumbha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda", "Sukarman", "Dhriti", "Shula", "Ganda", "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra", "Siddhi", "Vyatipata", "Variyana", "Parigha", "Shiva", "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma", "Indra", "Vaidhriti",
  ].map((label, index) => ({ key: index + 1, label })),
  karana: ["Bava", "Balava", "Kaulava", "Taitila", "Gara", "Vanija", "Vishti", "Shakuni", "Chatushpada", "Naga", "Kimstughna"].map((name) => ({ key: name, label: name })),
} as const;

const STORAGE_KEY = "ejataka-settings";
const DEFAULTS_VERSION_KEY = "ejataka-panchanga-defaults-v4";

export const DEFAULT_SETTINGS: AppSettings = {
  defaultCityKey: "bengaluru",
  defaultLandingPage: "home",
  ayanamsha: 1,
  planetNaming: "sanskrit",
  rashiNaming: "sanskrit",
  muhurtha: DEFAULT_MUHURTHA_PREFERENCES,
  panchanga: {
    masa: ["Chaitra", "Vaishakha", "Jyeshtha", "Shravana", "Ashwayuja", "Kartika", "Margashira", "Magha", "Phalguna"],
    tithi: [2, 3, 5, 7, 10, 13, 17, 18, 20, 22, 25, 28],
    vara: ["Ravivara", "Somavara", "Budhavara", "Guruvara", "Shukravara"],
    nakshatra: [1, 4, 5, 7, 8, 10, 12, 13, 14, 15, 17, 21, 22, 23, 24, 26, 27],
    yoga: [2, 3, 4, 5, 7, 8, 11, 12, 14, 16, 18, 20, 21, 22, 23, 24, 25, 26],
    karana: ["Bava", "Balava", "Kaulava", "Taitila", "Gara", "Vanija"],
  },
};

export function readAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const defaultsMigrated = localStorage.getItem(DEFAULTS_VERSION_KEY);

    if (!raw) {
      try {
        localStorage.setItem(DEFAULTS_VERSION_KEY, "v4");
      } catch { }
      return DEFAULT_SETTINGS;
    }

    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const cityKey = getAllCities().some((city) => city.key === parsed.defaultCityKey)
      ? parsed.defaultCityKey!
      : DEFAULT_SETTINGS.defaultCityKey;
    const ayanamsha = typeof parsed.ayanamsha === "number" && AYANAMSHAS.some((a) => a.value === parsed.ayanamsha)
      ? (parsed.ayanamsha as AyanamshaMode)
      : DEFAULT_SETTINGS.ayanamsha;
    const planetNaming = parsed.planetNaming === "english" ? "english" : "sanskrit";
    const rashiNaming = parsed.rashiNaming === "english" ? "english" : "sanskrit";
    const defaultLandingPage: LandingPageId =
      parsed.defaultLandingPage && LANDING_PAGE_OPTIONS.some((o) => o.value === parsed.defaultLandingPage)
        ? parsed.defaultLandingPage
        : DEFAULT_SETTINGS.defaultLandingPage ?? "home";

    // If defaults version has not been applied yet, migrate to the screenshot's defaults
    const panchanga = defaultsMigrated === "v4" && parsed.panchanga
      ? parsed.panchanga
      : DEFAULT_SETTINGS.panchanga;
    const muhurtha = defaultsMigrated === "v4" && parsed.muhurtha
      ? parsed.muhurtha
      : DEFAULT_SETTINGS.muhurtha;

    if (defaultsMigrated !== "v4") {
      try {
        localStorage.setItem(DEFAULTS_VERSION_KEY, "v4");
        const updatedSettings: AppSettings = {
          defaultCityKey: cityKey,
          defaultLandingPage,
          ayanamsha,
          planetNaming,
          rashiNaming,
          muhurtha: DEFAULT_SETTINGS.muhurtha,
          panchanga: DEFAULT_SETTINGS.panchanga,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedSettings));
      } catch { }
    }

    return {
      defaultCityKey: cityKey,
      defaultLandingPage,
      ayanamsha,
      planetNaming,
      rashiNaming,
      muhurtha: Object.fromEntries(
        MUHURTHA_CONDITIONS.map(({ key }) => [
          key,
          muhurtha?.[key] ?? DEFAULT_MUHURTHA_PREFERENCES[key],
        ]),
      ) as MuhurthaPreferences,
      panchanga: {
        masa: panchanga.masa ?? DEFAULT_SETTINGS.panchanga.masa,
        tithi: panchanga.tithi ?? DEFAULT_SETTINGS.panchanga.tithi,
        vara: panchanga.vara ?? DEFAULT_SETTINGS.panchanga.vara,
        nakshatra: panchanga.nakshatra ?? DEFAULT_SETTINGS.panchanga.nakshatra,
        yoga: panchanga.yoga ?? DEFAULT_SETTINGS.panchanga.yoga,
        karana: panchanga.karana ?? DEFAULT_SETTINGS.panchanga.karana,
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}
