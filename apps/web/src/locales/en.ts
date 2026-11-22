import { type TranslationSchema } from "./types";

export const enLocale: TranslationSchema = {
  langName: "English",
  langCode: "en",

  toolbar: {
    matchingTitle: "🖨️ Print",
    jatakaTitle: "🖨️ Print",
    bwOptimized: "",
    printBtn: "🖨️",
    closeBtn: "✕",
    language: "Language",
  },

  header: {
    matchingMainTitle: "MARRIAGE COMPATIBILITY ANALYSIS",
    matchingSubTitle: "Vedic Ashtakuta Matching",
    ayanamshaPrefix: "Ayanamsha",
    jatakaDefaultName: "JAATHAKA",
    jatakaSubTitle: "Natal Chart & Planetary Details",
    chartsTitle: "HOROSCOPE CHARTS (D1 & D9)",
    chartsSubTitle: "Comparative Rasi & Navamsha Analysis",
    dashaMainTitle: "VIMSHOTTARI DASHA (MD & AD)",
    dashaSubTitle: "Complete Mahadasha & Antardasha Chronology",
    shadbalaMainTitle: "PLANETARY STRENGTH & ASHTAKAVARGA",
    shadbalaSubTitle: "Shadbala & Ashtakavarga Bindu Analysis",
    slokaText: "jananī janmasaukhyānāṁ vardhinī kulasampadām |\npadavī pūrvapuṇyānāṁ likhyate janmapatrikā ||",
  },

  footer: {
    systemTitle: "e-Jataka · Vedic Astrology System",
    educationalDisclaimer: "This application is purely for Educational Purposes Only – Not for Commercial Use.",
    pageOf: (curr: number, total: number) => `Page ${curr} of ${total}`,
  },

  profile: {
    bride: "Bride",
    groom: "Groom",
    dob: "Date of Birth",
    time: "Time",
    place: "Place",
    lat: "Lat",
    lon: "Lon",
    tz: "TZ",
    nakshatra: "Nakshatra",
    pada: "Pada",
    rashi: "Rasi",
    gender: "Gender",
    panchanga: "Panchanga",
    ayanamsha: "Ayanamsha",
    male: "Male",
    female: "Female",
    other: "Other",
  },

  ashtakuta: {
    sectionHeader: "Ashtakuta Breakdown",
    kootaCol: "Koota",
    brideCol: "Bride",
    groomCol: "Groom",
    maxCol: "Max",
    obtainedCol: "Obtnd",
    totalScoreLabel: "Total Ashtakuta Guna Score",
    exceptionsHeader: "Exceptions & Special Factors (Dvadashakuta)",
    sameNakshatraNote: (nakName: string) =>
      `Same Nakshatra: Both share ${nakName}. Special examination of Pada and Nadi cancellation applies.`,
    amshaNadiNote: (b: string, g: string) =>
      `Amsha Nadi: Active. Bride Amsha: ${b}; Groom Amsha: ${g}.`,
    amshaMaitriNote: (b: string, g: string) =>
      `Amsha Maitri: Active. Bride: ${b}; Groom: ${g}.`,
  },

  charts: {
    brideD1Center: "Bride D1",
    brideD9Center: "Bride D9",
    groomD1Center: "Groom D1",
    groomD9Center: "Groom D9",
    d1CenterTitle: "Rasi Chakra",
    d1CenterSub: "(D1)",
    d9CenterTitle: "Navamsha",
    d9CenterSub: "(D9)",
    sectionHeaderBride: (name: string) => `Bride: ${name} — Rasi (D1) & Navamsha (D9)`,
    sectionHeaderGroom: (name: string) => `Groom: ${name} — Rasi (D1) & Navamsha (D9)`,
  },

  planetaryPositions: {
    sectionHeader: "Planetary Positions (Graha Sphuta)",
    planetCol: "Planet",
    degCol: "Degree",
    nakCol: "Nakshatra",
    padaCol: "Pada",
    rashiCol: "Rashi (Sign)",
    statusCol: "Status",
    ascendantStatus: "Ascendant",
    directStatus: "Direct",
    retrogradeStatus: "Retrograde (R)",
    combustStatus: "Combust (C)",
  },

  dasha: {
    balanceAtBirth: (lord: string, y: number, m: number, d: number) =>
      `Dasha Balance at Birth: ${lord} — ${y}y ${m}m ${d}d`,
    endsPrefix: "Ends",
  },

  shadbala: {
    sectionHeader: "Shadbala (Six-Fold Planetary Strengths)",
    planetCol: "Planet",
    sthana: "Sthana",
    dig: "Dig",
    kala: "Kala",
    chesta: "Chesta",
    naisargika: "Naisargika",
    drik: "Drik",
    totalVirupas: "Total (Virupas)",
    rupas: "Rupas",
    status: "Status",
    strong: "Strong",
    moderate: "Moderate",
  },

  ashtakavarga: {
    sectionHeader: "Ashtakavarga Charts (Bindu Distribution)",
    savCenterTitle: "SAV",
    savTotalPrefix: "Total",
    bavCenterTitle: (planet: string | number) => {
      const map: Record<string, string> = {
        0: "Surya", Sun: "Surya", Su: "Surya", Surya: "Surya",
        1: "Chandra", Moon: "Chandra", Mo: "Chandra", Ch: "Chandra", Chandra: "Chandra",
        2: "Kuja", Mars: "Kuja", Ma: "Kuja", Ku: "Kuja", Kuja: "Kuja", Mangala: "Kuja",
        3: "Budha", Mercury: "Budha", Me: "Budha", Bu: "Budha", Budha: "Budha",
        4: "Guru", Jupiter: "Guru", Ju: "Guru", Gu: "Guru", Guru: "Guru", Brihaspati: "Guru",
        5: "Shukra", Venus: "Shukra", Ve: "Shukra", Sk: "Shukra", Shukra: "Shukra", Sukra: "Shukra",
        6: "Shani", Saturn: "Shani", Sa: "Shani", Shani: "Shani", Sani: "Shani",
      };
      return map[String(planet)] ?? String(planet);
    },
    bavTotalPrefix: "Total",
  },

  planets: {
    Sun: "Sun",
    Moon: "Moon",
    Mars: "Mars",
    Mercury: "Mercury",
    Jupiter: "Jupiter",
    Venus: "Venus",
    Saturn: "Saturn",
    Rahu: "Rahu",
    Ketu: "Ketu",
    Lagna: "Lagna",
  },

  shortPlanets: {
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
  },

  rashis: [
    "Mesha", "Vrishabha", "Mithuna", "Karka",
    "Simha", "Kanya", "Tula", "Vrischika",
    "Dhanus", "Makara", "Kumbha", "Meena",
  ],

  nakshatras: [
    "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
    "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
    "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
    "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
    "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
  ],

  tithis: [
    "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami",
    "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
    "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Purnima",
    "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami",
    "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
    "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Amavasya",
  ],

  pakshas: {
    shukla: "Shukla",
    krishna: "Krishna",
  },

  varas: [
    "Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara",
  ],

  yogas: [
    "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana",
    "Atiganda", "Sukarman", "Dhriti", "Shula", "Ganda",
    "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra",
    "Siddhi", "Vyatipata", "Variyana", "Parigha", "Shiva",
    "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma",
    "Indra", "Vaidhriti",
  ],

  karanas: [
    "Bava", "Balava", "Kaulava", "Taitila", "Gara",
    "Vanija", "Vishti", "Shakuni", "Chatushpada", "Naga", "Kimstughna",
  ],

  kootaNames: {
    Nadi: "Nadi",
    Rashi: "Rashi",
    Gana: "Gana",
    Maitri: "Maitri",
    Yoni: "Yoni",
    Tara: "Tara",
    Vashya: "Vashya",
    Varna: "Varna",
    Mahendra: "Mahendra",
    "Shree Deergha": "Shree Deergha",
    Rajju: "Rajju",
    Vedha: "Vedha",
  },

  kootaValues: {
    Adi: "Adi",
    Madhya: "Madhya",
    Antya: "Antya",
    Deva: "Deva",
    Manushya: "Manushya",
    Rakshasa: "Rakshasa",
    Horse: "Horse",
    Elephant: "Elephant",
    Sheep: "Sheep",
    Serpent: "Serpent",
    Dog: "Dog",
    Cat: "Cat",
    Rat: "Rat",
    Cow: "Cow",
    Buffalo: "Buffalo",
    Tiger: "Tiger",
    Deer: "Deer",
    Monkey: "Monkey",
    Mongoose: "Mongoose",
    Lion: "Lion",
    Janma: "Janma",
    Sampat: "Sampat",
    Vipat: "Vipat",
    Kshema: "Kshema",
    Pratyak: "Pratyak",
    Sadhana: "Sadhana",
    Naidhana: "Naidhana",
    Mitra: "Mitra",
    "P.Maitri": "P.Maitri",
    Chatushpada: "Chatushpada",
    Manava: "Manava",
    Jalachara: "Jalachara",
    Vanachara: "Vanachara",
    Keeta: "Keeta",
    Brahmin: "Brahmin",
    Kshatriya: "Kshatriya",
    Vaishya: "Vaishya",
    Shudra: "Shudra",
    Shiro: "Shiro",
    Kanta: "Kanta",
    Nabhi: "Nabhi",
    Kati: "Kati",
    Pada: "Pada",
  },

  additionalKootaStatus: {
    Favorable: "Favorable",
    Moderate: "Moderate",
    Unfavorable: "Unfavorable",
    Absent: "Absent",
    "Rajju Dosha": "Rajju Dosha",
    "No Dosha": "No Dosha",
    "Vedha Dosha": "Vedha Dosha",
  },

  additionalKootaDescriptions: {
    mahendraFavorable: () => "Promotes progeny, longevity, and mutual well-being",
    mahendraAbsent: () => "Mahendra yoga absent",
    shreeDeergha: (dist?: string) => `Distance: ${dist ?? ""} Nakshatras from Bride to Groom`,
    rajjuDosha: (rajju?: string) => `Both share ${rajju ?? ""} Rajju (Rajju Dosha)`,
    rajjuNoDosha: (bRajju?: string, gRajju?: string) => `Different Rajjus (${bRajju ?? ""} & ${gRajju ?? ""}) - Auspicious`,
    vedhaDosha: (bNak?: string, gNak?: string) => `Vedha affliction between ${bNak ?? ""} and ${gNak ?? ""}`,
    vedhaNoDosha: () => "No Vedha affliction between Nakshatras",
  },

  verdicts: {
    "Excellent Match (Uttama)": "Excellent Match (Uttama)",
    "Good / Auspicious Match (Madhyama)": "Good / Auspicious Match (Madhyama)",
    "Average Match": "Average Match",
    "Inauspicious / Low Match (Adhama)": "Inauspicious / Low Match (Adhama)",
  },
};
