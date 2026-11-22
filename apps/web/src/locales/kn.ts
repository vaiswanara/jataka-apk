import { type TranslationSchema } from "./types";

export const knLocale: TranslationSchema = {
  langName: "ಕನ್ನಡ",
  langCode: "kn",

  toolbar: {
    matchingTitle: "🖨️ Print",
    jatakaTitle: "🖨️ Print",
    bwOptimized: "",
    printBtn: "🖨️",
    closeBtn: "✕",
    language: "ಭಾಷೆ",
  },

  header: {
    matchingMainTitle: "ವಿವಾಹ ಹೊಂದಾಣಿಕೆ ಗುಣಮೇಲನ ವಿಶ್ಲೇಷಣೆ",
    matchingSubTitle: "ವೈದಿಕ ಅಷ್ಟಕೂಟ ಹೊಂದಾಣಿಕೆ ಫಲಿತಾಂಶಗಳು",
    ayanamshaPrefix: "ಅಯನಾಂಶ",
    jatakaDefaultName: "ಜಾತಕ ಕುಂಡಲಿ",
    jatakaSubTitle: "ಜನನ ಕುಂಡಲಿ ಮತ್ತು ಗ್ರಹ ಸ್ಥಿತಿ ವಿವರಗಳು",
    chartsTitle: "ಕುಂಡಲಿ ಚಕ್ರಗಳು (D1 & D9)",
    chartsSubTitle: "ರಾಶಿ ಮತ್ತು ನವಾಂಶ ಚಕ್ರಗಳ ತುಲನಾತ್ಮಕ ವಿಶ್ಲೇಷಣೆ",
    dashaMainTitle: "ವಿಂಶೋತ್ತರಿ ಮಹಾದಶಾ & ಅಂತರ್ದಶಾ",
    dashaSubTitle: "ಸಂಪೂರ್ಣ ದಶಾ ಮತ್ತು ಅಂತರ್ದಶಾ ಕಾಲಾವಧಿ",
    shadbalaMainTitle: "ಗ್ರಹ ಬಲ & ಅಷ್ಟಕವರ್ಗ",
    shadbalaSubTitle: "ಷಡ್ಬಲ & ಅಷ್ಟಕವರ್ಗ ಬಿಂದು ವಿಶ್ಲೇಷಣೆ",
    slokaText: "ಜನನೀ ಜನ್ಮಸೌಖ್ಯಾನಾಂ ವರ್ಧಿನೀ ಕುಲಸಂಪದಾಮ್ |\nಪದವೀ ಪೂರ್ವಪುಣ್ಯಾನಾಂ ಲಿಖ್ಯತೇ ಜನ್ಮಪತ್ರಿಕಾ ||",
  },

  footer: {
    systemTitle: "ಇ-ಜಾತಕ · ವೈದಿಕ ಜ್ಯೋತಿಷ್ಯ ವ್ಯವಸ್ಥೆ",
    educationalDisclaimer: "ಈ ವರದಿಯು ಕೇವಲ ಶೈಕ್ಷಣಿಕ ಉದ್ದೇಶಕ್ಕಾಗಿ ಮಾತ್ರ – ವಾಣಿಜ್ಯ ಬಳಕೆಗೆ ಅಲ್ಲ.",
    pageOf: (curr: number, total: number) => `ಪುಟ ${curr} / ${total}`,
  },

  profile: {
    bride: "ವಧು",
    groom: "ವರ",
    dob: "ಹುಟ್ಟಿದ ದಿನಾಂಕ",
    time: "ಸಮಯ",
    place: "ಸ್ಥಳ",
    lat: "ಅಕ್ಷಾಂಶ",
    lon: "ರೇಖಾಂಶ",
    tz: "ಸಮಯ ವಲಯ",
    nakshatra: "ನಕ್ಷತ್ರ",
    pada: "ಪಾದ",
    rashi: "ರಾಶಿ",
    gender: "ಲಿಂಗ",
    panchanga: "ಜನನ ಪಂಚಾಂಗ",
    ayanamsha: "ಅಯನಾಂಶ",
    male: "ಪುರುಷ",
    female: "ಸ್ತ್ರೀ",
    other: "ಇತರ",
  },

  ashtakuta: {
    sectionHeader: "ಅಷ್ಟಕೂಟ ಗುಣಮೇಲನ ವಿವರಗಳು",
    kootaCol: "ಕೂಟ",
    brideCol: "ವಧು",
    groomCol: "ವರ",
    maxCol: "ಗರಿಷ್ಠ",
    obtainedCol: "ಗಳಿಸಿದ",
    totalScoreLabel: "ಒಟ್ಟು ಅಷ್ಟಕೂಟ ಗುಣಗಳು",
    exceptionsHeader: "ವಿನಾಯಿತಿಗಳು & ದ್ವಾದಶಕೂಟಗಳು (ವಿಶೇಷ ಫಲಿತಾಂಶಗಳು)",
    sameNakshatraNote: (nakName: string) =>
      `ಏಕ ನಕ್ಷತ್ರ: ಇಬ್ಬರ ನಕ್ಷತ್ರವೂ ${nakName}. ಪಾದ ಭೇದ ಮತ್ತು ನಾಡಿ ದೋಷ ಪರಿಹಾರವನ್ನು ಗಮನಿಸಿ.`,
    amshaNadiNote: (b: string, g: string) =>
      `ಅಂಶ ನಾಡಿ: ಸಕ್ರಿಯವಾಗಿದೆ. ವಧು ಅಂಶ ನಾಡಿ: ${b}; ವರ ಅಂಶ ನಾಡಿ: ${g}.`,
    amshaMaitriNote: (b: string, g: string) =>
      `ಅಂಶ ಮೈತ್ರಿ: ಸಕ್ರಿಯವಾಗಿದೆ. ವಧು: ${b}; ವರ: ${g}.`,
  },

  charts: {
    brideD1Center: "ವಧು D1",
    brideD9Center: "ವಧು D9",
    groomD1Center: "ವರ D1",
    groomD9Center: "ವರ D9",
    d1CenterTitle: "ರಾಶಿ ಚಕ್ರ",
    d1CenterSub: "(D1)",
    d9CenterTitle: "ನವಾಂಶ",
    d9CenterSub: "(D9)",
    sectionHeaderBride: (name: string) => `ವಧು: ${name} — ರಾಶಿ (D1) & ನವಾಂಶ (D9)`,
    sectionHeaderGroom: (name: string) => `ವರ: ${name} — ರಾಶಿ (D1) & ನವಾಂಶ (D9)`,
  },

  planetaryPositions: {
    sectionHeader: "ಗ್ರಹ ಸ್ಥಿತಿ ಪಟ್ಟಿ (ಗ್ರಹ ಸ್ಫುಟ)",
    planetCol: "ಗ್ರಹ",
    degCol: "ಅಂಶ (ಡಿಗ್ರಿ)",
    nakCol: "ನಕ್ಷತ್ರ",
    padaCol: "ಪಾದ",
    rashiCol: "ರಾಶಿ",
    statusCol: "ಸ್ಥಿತಿ",
    ascendantStatus: "ಲಗ್ನ",
    directStatus: "ಮಾರ್ಗಿ",
    retrogradeStatus: "ವಕ್ರ (R)",
    combustStatus: "ಅಸ್ತಂಗತ (C)",
  },

  dasha: {
    balanceAtBirth: (lord: string, y: number, m: number, d: number) =>
      `ಜನನ ಕಾಲದ ದಶಾ ಶೇಷ: ${lord} ದಶಾ — ${y}ವ. ${m}ತಿ. ${d}ದಿ.`,
    endsPrefix: "ಮುಕ್ತಾಯ",
  },

  shadbala: {
    sectionHeader: "ಷಡ್ಬಲ ವಿವರ (ಆರು ವಿಧದ ಗ್ರಹ ಬಲಗಳು)",
    planetCol: "ಗ್ರಹ",
    sthana: "ಸ್ಥಾನ",
    dig: "ದಿಗ್",
    kala: "ಕಾಲ",
    chesta: "ಚೇಷ್ಟಾ",
    naisargika: "ನೈಸರ್ಗಿಕ",
    drik: "ದೃಕ್",
    totalVirupas: "ಒಟ್ಟು (ವಿರೂಪ)",
    rupas: "ರೂಪ",
    status: "ಸ್ಥಿತಿ",
    strong: "ಬಲಶಾಲಿ",
    moderate: "ಮಧ್ಯಮ",
  },

  ashtakavarga: {
    sectionHeader: "ಅಷ್ಟಕವರ್ಗ ಚಕ್ರಗಳು (ಬಿಂದು ವಿವರ)",
    savCenterTitle: "ಸರ್ವಾಷ್ಟಕ",
    savTotalPrefix: "ಒಟ್ಟು",
    bavCenterTitle: (planet: string | number) => {
      const map: Record<string, string> = {
        0: "ಸೂರ್ಯ", Sun: "ಸೂರ್ಯ", Su: "ಸೂರ್ಯ", Surya: "ಸೂರ್ಯ",
        1: "ಚಂದ್ರ", Moon: "ಚಂದ್ರ", Mo: "ಚಂದ್ರ", Ch: "ಚಂದ್ರ", Chandra: "ಚಂದ್ರ",
        2: "ಕುಜ", Mars: "ಕುಜ", Ma: "ಕುಜ", Ku: "ಕುಜ", Kuja: "ಕುಜ", Mangala: "ಕುಜ",
        3: "ಬುಧ", Mercury: "ಬುಧ", Me: "ಬುಧ", Bu: "ಬುಧ", Budha: "ಬುಧ",
        4: "ಗುರು", Jupiter: "ಗುರು", Ju: "ಗುರು", Gu: "ಗುರು", Guru: "ಗುರು",
        5: "ಶುಕ್ರ", Venus: "ಶುಕ್ರ", Ve: "ಶುಕ್ರ", Sk: "ಶುಕ್ರ", Shukra: "ಶುಕ್ರ", Sukra: "ಶುಕ್ರ",
        6: "ಶನಿ", Saturn: "ಶನಿ", Sa: "ಶನಿ", Shani: "ಶನಿ",
      };
      return map[String(planet)] ?? String(planet);
    },
    bavTotalPrefix: "ಒಟ್ಟು",
  },

  planets: {
    Sun: "ಸೂರ್ಯ",
    Moon: "ಚಂದ್ರ",
    Mars: "ಕುಜ",
    Mercury: "ಬುಧ",
    Jupiter: "ಗುರು",
    Venus: "ಶುಕ್ರ",
    Saturn: "ಶನಿ",
    Rahu: "ರಾಹು",
    Ketu: "ಕೇತು",
    Lagna: "ಲಗ್ನ",
  },

  shortPlanets: {
    Sun: "ಸೂ",
    Moon: "ಚಂ",
    Mars: "ಕು",
    Mercury: "ಬು",
    Jupiter: "ಗು",
    Venus: "ಶು",
    Saturn: "ಶ",
    Rahu: "ರಾ",
    Ketu: "ಕೇ",
    Lagna: "ಲ",
  },

  rashis: [
    "ಮೇಷ", "ವೃಷಭ", "ಮಿಥುನ", "ಕರ್ಕಾಟಕ",
    "ಸಿಂಹ", "ಕನ್ಯಾ", "ತುಲಾ", "ವೃಶ್ಚಿಕ",
    "ಧನುಸ್ಸು", "ಮಕರ", "ಕುಂಭ", "ಮೀನ",
  ],

  nakshatras: [
    "ಅಶ್ವಿನಿ", "ಭರಣಿ", "ಕೃತ್ತಿಕಾ", "ರೋಹಿಣಿ", "ಮೃಗಶಿರಾ", "ಆರಿದ್ರಾ",
    "ಪುನರ್ವಸು", "ಪುಷ್ಯ", "ಆಶ್ಲೇಷಾ", "ಮಘಾ", "ಪೂರ್ವ ಫಲ್ಗುಣಿ", "ಉತ್ತರ ಫಲ್ಗುಣಿ",
    "ಹಸ್ತಾ", "ಚಿತ್ತಾ", "ಸ್ವಾತಿ", "ವಿಶಾಖಾ", "ಅನುರಾಧಾ", "ಜ್ಯೇಷ್ಠಾ",
    "ಮೂಲಾ", "ಪೂರ್ವಾಷಾಢಾ", "ಉತ್ತರಾಷಾಢಾ", "ಶ್ರವಣ", "ಧನಿಷ್ಠಾ", "ಶತಭಿಷಾ",
    "ಪೂರ್ವಾಭಾದ್ರಾ", "ಉತ್ತರಾಭಾದ್ರಾ", "ರೇವತಿ",
  ],

  tithis: [
    "ಪಾಡ್ಯ", "ಬಿದಿಗೆ", "ತದಿಗೆ", "ಚೌತಿ", "ಪಂಚಮಿ",
    "ಷಷ್ಠಿ", "ಸಪ್ತಮಿ", "ಅಷ್ಟಮಿ", "ನವಮಿ", "ದಶಮಿ",
    "ಏಕಾದಶಿ", "ದ್ವಾದಶಿ", "ತ್ರಯೋದಶಿ", "ಚತುರ್ದಶಿ", "ಹುಣ್ಣಿಮೆ",
    "ಪಾಡ್ಯ", "ಬಿದಿಗೆ", "ತದಿಗೆ", "ಚೌತಿ", "ಪಂಚಮಿ",
    "ಷಷ್ಠಿ", "ಸಪ್ತಮಿ", "ಅಷ್ಟಮಿ", "ನವಮಿ", "ದಶಮಿ",
    "ಏಕಾದಶಿ", "ದ್ವಾದಶಿ", "ತ್ರಯೋದಶಿ", "ಚತುರ್ದಶಿ", "ಅಮಾವಾಸ್ಯೆ",
  ],

  pakshas: {
    shukla: "ಶುಕ್ಲ ಪಕ್ಷ",
    krishna: "ಕೃಷ್ಣ ಪಕ್ಷ",
  },

  varas: [
    "ಭಾನುವಾರ", "ಸೋಮವಾರ", "ಮಂಗಳವಾರ", "ಬುಧವಾರ", "ಗುರುವಾರ", "ಶುಕ್ರವಾರ", "ಶನಿವಾರ",
  ],

  yogas: [
    "ವಿಷ್ಕಂಭ", "ಪ್ರೀತಿ", "ಆಯುಷ್ಮಾನ್", "ಸೌಭಾಗ್ಯ", "ಶೋಭನ",
    "ಅತಿಗಂಡ", "ಸುಕರ್ಮ", "ಧೃತಿ", "ಶೂಲ", "ಗಂಡ",
    "ವೃದ್ಧಿ", "ಧ್ರುವ", "ವ್ಯಾಘಾತ", "ಹರ್ಷಣ", "ವಜ್ರ",
    "ಸಿದ್ಧಿ", "ವ್ಯತೀಪಾತ", "ವರೀಯಾನ್", "ಪರಿಘ", "ಶಿವ",
    "ಸಿದ್ಧ", "ಸಾಧ್ಯ", "ಶುಭ", "ಶುಕ್ಲ", "ಬ್ರಹ್ಮ",
    "ಐಂದ್ರ", "ವೈಧೃತಿ",
  ],

  karanas: [
    "ಬವ", "ಬಾಲವ", "ಕೌಲವ", "ತೈತಿಲ", "ಗರಜ",
    "ವಣಿಜ", "ವಿಷ್ಟಿ", "ಶಕುನಿ", "ಚತುಷ್ಪಾದ", "ನಾಗ", "ಕಿಂಸ್ತುಘ್ನ",
  ],

  kootaNames: {
    Nadi: "ನಾಡಿ",
    Rashi: "ರಾಶಿ (ಭಕೂಟ)",
    Gana: "ಗಣ",
    Maitri: "ಗ್ರಹ ಮೈತ್ರಿ",
    Yoni: "ಯೋನಿ",
    Tara: "ತಾರಾ",
    Vashya: "ವಶ್ಯ",
    Varna: "ವರ್ಣ",
    Mahendra: "ಮಹೇಂದ್ರ",
    "Shree Deergha": "ಸ್ತ್ರೀ ದೀರ್ಘ",
    Rajju: "ರಜ್ಜು",
    Vedha: "ವೇಧ",
  },

  kootaValues: {
    Adi: "ಆದಿ",
    Madhya: "ಮಧ್ಯ",
    Antya: "ಅಂತ್ಯ",
    Deva: "ದೇವ",
    Manushya: "ಮನುಷ್ಯ",
    Rakshasa: "ರಾಕ್ಷಸ",
    Horse: "ಅಶ್ವ",
    Elephant: "ಗಜ",
    Sheep: "ಮೇಷ",
    Serpent: "ಸರ್ಪ",
    Dog: "ಶ್ವಾನ",
    Cat: "ಮಾರ್ಜಾಲ",
    Rat: "ಮೂಷಿಕ",
    Cow: "ಗೋವು",
    Buffalo: "ಮಹಿಷ",
    Tiger: "ವ್ಯಾಘ್ರ",
    Deer: "ಹರಿಣ",
    Monkey: "ವಾನರ",
    Mongoose: "ನಕುಲ",
    Lion: "ಸಿಂಹ",
    Janma: "ಜನ್ಮ",
    Sampat: "ಸಂಪತ್",
    Vipat: "ವಿಪತ್",
    Kshema: "ಕ್ಷೇಮ",
    Pratyak: "ಪ್ರತ್ಯಕ್",
    Sadhana: "ಸಾಧನ",
    Naidhana: "ನೈಧನ",
    Mitra: "ಮಿತ್ರ",
    "P.Maitri": "ಪರಮ ಮಿತ್ರ",
    Chatushpada: "ಚತುಷ್ಪಾದ",
    Manava: "ಮಾನವ",
    Jalachara: "ಜಲಚರ",
    Vanachara: "ವನಚರ",
    Keeta: "ಕೀಟ",
    Brahmin: "ಬ್ರಾಹ್ಮಣ",
    Kshatriya: "ಕ್ಷತ್ರಿಯ",
    Vaishya: "ವೈಶ್ಯ",
    Shudra: "ಶೂದ್ರ",
    Shiro: "ಶಿರೋ",
    Kanta: "ಕಂಠ",
    Nabhi: "ನಾಭಿ",
    Kati: "ಕಟಿ",
    Pada: "ಪಾದ",
  },

  additionalKootaStatus: {
    Favorable: "ಅನುಕೂಲ",
    Moderate: "ಮಧ್ಯಮ",
    Unfavorable: "ಪ್ರತಿಕೂಲ",
    Absent: "ಇಲ್ಲ",
    "Rajju Dosha": "ರಜ್ಜು ದೋಷ",
    "No Dosha": "ದೋಷವಿಲ್ಲ",
    "Vedha Dosha": "ವೇಧ ದೋಷ",
  },

  additionalKootaDescriptions: {
    mahendraFavorable: () => "ಸಂತಾನ ವೃದ್ಧಿ, ದೀರ್ಘಾಯುಷ್ಯ ಮತ್ತು ದಾಂಪತ್ಯ ಸೌಖ್ಯ ತರುವುದು",
    mahendraAbsent: () => "ಮಹೇಂದ್ರ ಕೂಟ ಯೋಗವಿಲ್ಲ",
    shreeDeergha: (dist?: string) => `ವಧುವಿನಿಂದ ವರನ ನಕ್ಷತ್ರದ ಅಂತರ: ${dist ?? ""} ನಕ್ಷತ್ರಗಳು`,
    rajjuDosha: (rajju?: string) => `ಇಬ್ಬರದ್ದೂ ಒಂದೇ ರಜ್ಜು (${rajju ?? ""} ರಜ್ಜು) — ರಜ್ಜು ದೋಷವಿದೆ`,
    rajjuNoDosha: (bRajju?: string, gRajju?: string) => `ಭಿನ್ನ ರಜ್ಜುಗಳು (${bRajju ?? ""} & ${gRajju ?? ""}) — ಶುಭಕರ`,
    vedhaDosha: (bNak?: string, gNak?: string) => `${bNak ?? ""} ಮತ್ತು ${gNak ?? ""} ನಕ್ಷತ್ರಗಳ ನಡುವೆ ವೇಧ ದೋಷವಿದೆ`,
    vedhaNoDosha: () => "ನಕ್ಷತ್ರಗಳ ನಡುವೆ ವೇಧ ದೋಷವಿಲ್ಲ — ಶುಭ",
  },

  verdicts: {
    "Excellent Match (Uttama)": "ಉತ್ತಮ ಹೊಂದಾಣಿಕೆ (ಉತ್ತಮ)",
    "Good / Auspicious Match (Madhyama)": "ಉತ್ತಮ ಫಲಿತಾಂಶ (ಮಧ್ಯಮ)",
    "Average Match": "ಸಾಧಾರಣ ಹೊಂದಾಣಿಕೆ",
    "Inauspicious / Low Match (Adhama)": "ಅನುಕೂಲತೆ ಕಡಿಮೆ (ಅಧಮ)",
  },
};
