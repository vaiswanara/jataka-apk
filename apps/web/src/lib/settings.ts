import { CITIES } from "../engine/cities";

export interface PanchangaPreferences {
  masa: string[];
  tithi: number[];
  vara: string[];
  nakshatra: number[];
  yoga: number[];
  karana: string[];
}

export interface AppSettings {
  defaultCityKey: string;
  panchanga: PanchangaPreferences;
}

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

export const DEFAULT_SETTINGS: AppSettings = {
  defaultCityKey: "hyderabad",
  panchanga: {
    masa: ["Vaishakha", "Shravana", "Ashwayuja", "Margashira", "Magha", "Phalguna"],
    tithi: [2, 3, 5, 7, 10, 13, 17, 18, 20, 22, 25, 28],
    vara: ["Budhavara", "Guruvara", "Shukravara"],
    nakshatra: [1, 4, 5, 7, 8, 12, 13, 14, 15, 17, 21, 22, 23, 24, 26, 27],
    yoga: [2, 3, 4, 5, 7, 8, 11, 12, 14, 16, 20, 21, 22, 23, 24, 25, 26],
    karana: ["Bava", "Balava", "Kaulava", "Taitila", "Gara", "Vanija"],
  },
};

export function readAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const cityKey = CITIES.some((city) => city.key === parsed.defaultCityKey)
      ? parsed.defaultCityKey!
      : DEFAULT_SETTINGS.defaultCityKey;
    const panchanga = parsed.panchanga ?? DEFAULT_SETTINGS.panchanga;
    return {
      defaultCityKey: cityKey,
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
