import type { NityaKarmaId, SandhyaId } from "./nityaKarma";

export type NityaKarmaLang = "en" | "kn" | "te";

export interface KalaCopyEntry {
  name: string;
  usage: string;
  formulaDesc: string;
  source: string;
}

export interface SandhyaCopyEntry {
  name: string;
  referenceLabel: string;
  note: string;
}

export interface ScripturalRefItem {
  title: string;
  source: string;
  sanskrit?: string;
  meaning: string;
  interpretation: string;
  traditionNote: string;
}

export interface NityaKarmaCopy {
  pageTitle: string;
  pageSubtitle: string;
  languageLabel: string;
  timeFormatLabel: string;
  standardFormat: string;
  vedicFormat: string;
  prevSrBadge: string;
  prevSrTitle: string;
  nextDayBadge: string;
  prevDayBadge: string;
  approxBadge: string;
  approxSolarNoonNote: string;
  unavailableText: string;
  traditionalGhatiMethodLabel: string;
  nowBadge: string;

  sections: {
    dateLocation: string;
    sankalpa: string;
    solarDetails: string;
    sandhyavandana: string;
    nityaKarmaKala: string;
    scripturalReferences: string;
  };

  labels: {
    date: string;
    today: string;
    prevDay: string;
    nextDay: string;
    location: string;
    coordinates: string;
    altitude: string;
    timeZone: string;
    changeInSettings: string;
    samvatsara: string;
    masa: string;
    paksha: string;
    tithi: string;
    viewSankalpa: string;
    sunrise: string;
    solarNoon: string;
    sunset: string;
    dinamana: string;
    ratrimana: string;
    from: string;
    to: string;
    kalaName: string;
    info: string;
    close: string;
    traditionalUsage: string;
    calculationMethod: string;
    scripturalSource: string;
    showReferences: string;
    hideReferences: string;
    arghyaInfoTitle: string;
    arghyaInfoBody: string;
    disclaimerTitle: string;
    disclaimerText: string;
    vedicLegend: string;
    errorHeading: string;
    solarUnavailable: string;
  };

  sandhyas: Record<SandhyaId, SandhyaCopyEntry>;
  kalas: Record<NityaKarmaId, KalaCopyEntry>;
  scripturalRefs: ScripturalRefItem[];
}

export const NITYA_KARMA_COPY: Record<NityaKarmaLang, NityaKarmaCopy> = {
  en: {
    pageTitle: "Sandhya Kala",
    pageSubtitle: "Daily Vedic Timings",
    languageLabel: "Language",
    timeFormatLabel: "Time Format",
    standardFormat: "Standard",
    vedicFormat: "Vedic",
    prevSrBadge: "Prev. SR",
    prevSrTitle: "Elapsed from previous day's sunrise",
    nextDayBadge: "+1",
    prevDayBadge: "-1",
    approxBadge: "Approx.",
    approxSolarNoonNote: "Calculated as the midpoint between visual sunrise and sunset (true solar transit is not yet exposed by the engine).",
    unavailableText: "Unavailable",
    traditionalGhatiMethodLabel: "Traditional Ghati Method",
    nowBadge: "Now",

    sections: {
      dateLocation: "Date & Language",
      sankalpa: "Sankalpa",
      solarDetails: "Solar & Day Details",
      sandhyavandana: "Trikala Sandhyavandana",
      nityaKarmaKala: "Nitya Karma Kala",
      scripturalReferences: "Scriptural References",
    },

    labels: {
      date: "Date",
      today: "Today",
      prevDay: "Previous Day",
      nextDay: "Next Day",
      location: "Location",
      coordinates: "Coordinates",
      altitude: "Altitude",
      timeZone: "Time Zone",
      changeInSettings: "Change in Settings",
      samvatsara: "Samvatsara",
      masa: "Masa",
      paksha: "Paksha",
      tithi: "Tithi",
      viewSankalpa: "Sankalpa",
      sunrise: "Sunrise",
      solarNoon: "Solar Noon",
      sunset: "Sunset",
      dinamana: "Dinamana",
      ratrimana: "Ratrimana",
      from: "From",
      to: "To",
      kalaName: "Kala",
      info: "Details",
      close: "Close",
      traditionalUsage: "Traditional Usage",
      calculationMethod: "Calculation Method",
      scripturalSource: "Scriptural Reference",
      showReferences: "Show Scriptural Details",
      hideReferences: "Hide Scriptural Details",
      arghyaInfoTitle: "Arghya Pradana — Scriptural Guidance",
      arghyaInfoBody:
        "No separate Arghya Pradana time or countdown is prescribed here. Foundational texts such as the Ashvalayana Grihya Sutra (3.7.3–4, Rigveda) and Sri Madhvacharya's Sadachara Smriti describe Arghya Pradana as an integral part of Sandhyavandana offered with devotion to the Supreme Lord immanent in the solar orb. Specific ritual details and Prayashchitta observances follow the user's Veda, Sutra, Sampradaya, and Guru Upadesha.",
      disclaimerTitle: "Disclaimer",
      disclaimerText:
        "The timings displayed are based on local astronomical calculations and the documented traditional calculation method. Ritual observances should follow the user's Veda, Sutra, Sampradaya, and Guru's guidance. No specific Arghya Pradana time is prescribed.",
      vedicLegend: "1 Ghati = 24 min · 1 Vighati = 24 sec · 1 Muhurta = 2 Ghati · Measured from local sunrise.",
      errorHeading: "Unable to compute timings",
      solarUnavailable: "Sunrise or sunset is unavailable for this date and latitude.",
    },

    sandhyas: {
      pratah: {
        name: "Pratah Sandhya",
        referenceLabel: "Sunrise",
        note: "Traditional Ghati Method: Sunrise − 2 Ghatis (48 min) to Sunrise + 1 Ghati (24 min). Give preference to performing the observance before sunrise. The complete displayed interval is not of equal ritual preference throughout and is not a universal ritual deadline.",
      },
      madhyahnika: {
        name: "Madhyahnika",
        referenceLabel: "Solar Noon",
        note: "Traditional Ghati Method: Solar Noon − 1.5 Ghatis (36 min) to Solar Noon + 1.5 Ghatis (36 min), using approximate Solar Noon. Perform around local solar noon. This selected convention is not a direct numerical prescription from the Ashvalayana Grihya Sutra.",
      },
      sayam: {
        name: "Sayam Sandhya",
        referenceLabel: "Sunset",
        note: "Traditional Ghati Method: Sunset − 1 Ghati (24 min) to Sunset + 2 Ghatis (48 min). Give preference to performing the observance while the Sun is still visible, before sunset. The complete displayed interval is not of equal ritual preference throughout.",
      },
    },

    kalas: {
      brahmaMuhurta: {
        name: "Brahma Muhurta",
        usage: "Meditation, study, Japa, and waking up.",
        formulaDesc: "14th of 15 night Muhurtas: R - 2(N1/15) to R - (N1/15), where N1 = R - P.",
        source: "Ashtanga Hridayam (Sutrasthana 2.1); Dharmasindhu",
      },
      arunodaya: {
        name: "Arunodaya",
        usage: "Early morning observances.",
        formulaDesc: "4 Ghatis (96 minutes) before sunrise: R - 96 min to R. (Some traditions use 3 Ghatis / 72 min.)",
        source: "Dharmasindhu; Nirnayasindhu (Vrata Kala rules)",
      },
      pratah: {
        name: "Pratah Kala",
        usage: "Morning daily duties.",
        formulaDesc: "First fifth of Dinamana (D = S - R): R to R + D/5.",
        source: "Smriti fivefold division of day (Panchadha Vibhaga); Dharmasindhu",
      },
      sangava: {
        name: "Sangava Kala",
        usage: "Forenoon observances.",
        formulaDesc: "Second fifth of Dinamana: R + D/5 to R + 2D/5.",
        source: "Smriti fivefold division of day (Panchadha Vibhaga); Dharmasindhu",
      },
      madhyahna: {
        name: "Madhyahna Kala",
        usage: "Midday observances.",
        formulaDesc: "Third fifth of Dinamana: R + 2D/5 to R + 3D/5.",
        source: "Smriti fivefold division of day (Panchadha Vibhaga); Dharmasindhu",
      },
      aparahna: {
        name: "Aparahna Kala",
        usage: "Afternoon observances.",
        formulaDesc: "Fourth fifth of Dinamana: R + 3D/5 to R + 4D/5.",
        source: "Smriti fivefold division of day (Panchadha Vibhaga); Dharmasindhu",
      },
      sayahna: {
        name: "Sayahna Kala",
        usage: "Evening duties.",
        formulaDesc: "Fifth fifth of Dinamana: R + 4D/5 to S.",
        source: "Smriti fivefold division of day (Panchadha Vibhaga); Dharmasindhu",
      },
      pradosha: {
        name: "Pradosha Kala",
        usage: "Evening worship.",
        formulaDesc: "First 3 of 15 night Muhurtas: S to S + 3(N2/15), where N2 = R2 - S. (Pradosha Vrata manuals also cite fixed 3 Ghatis / 72 min after sunset.)",
        source: "Dharmasindhu; Shivadharmottara",
      },
      nishitha: {
        name: "Nishitha Kala",
        usage: "Midnight-related observances.",
        formulaDesc: "8th of 15 night Muhurtas (straddling solar midnight): S + 7(N2/15) to S + 8(N2/15).",
        source: "Dharmasindhu; Nirnayasindhu",
      },
    },

    scripturalRefs: [
      {
        title: "Brahma Muhurta",
        source: "Ashtanga Hridayam, Sutrasthana 2.1",
        sanskrit: "ब्राह्मे मुहूर्ते उत्तिष्ठेत् स्वस्थो रक्षार्थमायुषः",
        meaning: "A healthy person should wake up during Brahma Muhurta to protect health and longevity.",
        interpretation: "Computed as the 14th of 15 equal Muhurtas of the preceding night (N1 = R - P): from R - 2N1/15 to R - N1/15.",
        traditionNote: "Some manuals use a fixed 96 to 48 minutes before sunrise (equinoctial 12-hour night equivalent).",
      },
      {
        title: "Fivefold Division of Daytime (Panchadha Vibhaga)",
        source: "Smriti Muktaphalam & Dharmasindhu (citing Gobhila / Daksha traditions)",
        meaning: "The daylight span (Dinamana, D = S - R) is divided into five equal parts: Pratah, Sangava, Madhyahna, Aparahna, and Sayahna.",
        interpretation: "Each part spans D/5, forming a contiguous sequence from visual sunrise R to visual sunset S without gaps.",
        traditionNote: "Each part equals 6 Ghatis (144 min) on an equinoctial day and scales proportionally with seasonal day length.",
      },
      {
        title: "Trikala Sandhyavandana — Scriptural Basis & Selected Convention",
        source: "Ashvalayana Grihya Sutra (3.7.3–4); Sri Madhvacharya's Sadachara Smriti; Traditional Ghati Method",
        meaning: "Direct scriptural guidance in Ashvalayana Grihya Sutra 3.7.3–4 and Sri Madhvacharya's Sadachara Smriti emphasizes performing morning Sandhya before sunrise, midday observance around solar noon, and evening Sandhya while the Sun is still visible before sunset.",
        interpretation: "For consistent daily reference, this page applies a selected Traditional Ghati Method: Pratah (Sunrise − 2 Ghatis to +1 Ghati), Madhyahnika (Solar Noon ± 1.5 Ghatis), and Sayam (Sunset − 1 Ghati to +2 Ghatis). These numerical intervals are a traditional calculation convention, not direct numerical prescriptions of Ashvalayana or Sri Madhvacharya.",
        traditionNote: "The complete displayed interval is not of equal ritual preference throughout and should not be treated as a universal ritual deadline. Solar Noon is currently approximated as the midpoint (R + S)/2 using visual sunrise and sunset.",
      },
      {
        title: "Nishitha & Pradosha Kala",
        source: "Dharmasindhu & Nirnayasindhu",
        meaning: "Nishitha is the 8th Muhurta (midpoint) of the 15 night Muhurtas (N2 = R2 - S). Pradosha occupies the early evening twilight after sunset.",
        interpretation: "Nishitha is computed as S + 7N2/15 to S + 8N2/15; Pradosha as S to S + 3N2/15 (with 3-Ghati / 72-min Vrata convention noted).",
        traditionNote: "Fixed Ghati methods (3 Ghatis for Pradosha Vrata) and variable night-Muhurta methods are both attested in traditional Panchangas.",
      },
    ],
  },

  kn: {
    pageTitle: "ಸಂಧ್ಯಾಕಾಲ",
    pageSubtitle: "ನಿತ್ಯಕರ್ಮ ಕಾಲಗಳು",
    languageLabel: "ಭಾಷೆ",
    timeFormatLabel: "ಸಮಯದ ಸ್ವರೂಪ",
    standardFormat: "ಸಾಮಾನ್ಯ",
    vedicFormat: "ವೈದಿಕ",
    prevSrBadge: "ಹಿಂದಿನ ಸೂರ್ಯೋದಯ",
    prevSrTitle: "ಹಿಂದಿನ ದಿನದ ಸೂರ್ಯೋದಯದಿಂದ ಕಳೆದ ಸಮಯ",
    nextDayBadge: "+1",
    prevDayBadge: "-1",
    approxBadge: "ಅಂದಾಜು",
    approxSolarNoonNote: "ದೃಶ್ಯ ಸೂರ್ಯೋದಯ ಮತ್ತು ಸೂರ್ಯಾಸ್ತದ ಮಧ್ಯಬಿಂದುವಾಗಿ ಗಣಿಸಲಾಗಿದೆ (ನಿಖರ ಸೌರ ಮಧ್ಯಾಹ್ನ ಗಣನೆ ಪ್ರಸ್ತುತ ಲಭ್ಯವಿಲ್ಲ).",
    unavailableText: "ಲಭ್ಯವಿಲ್ಲ",
    traditionalGhatiMethodLabel: "ಸಾಂಪ್ರದಾಯಿಕ ಘಟಿ ವಿಧಾನ",
    nowBadge: "ಈಗ",

    sections: {
      dateLocation: "ದಿನಾಂಕ ಮತ್ತು ಭಾಷೆ",
      sankalpa: "ಸಂಕಲ್ಪ",
      solarDetails: "ಸೌರ ಮತ್ತು ದಿನದ ವಿವರಗಳು",
      sandhyavandana: "ತ್ರಿಕಾಲ ಸಂಧ್ಯಾವಂದನೆ",
      nityaKarmaKala: "ನಿತ್ಯಕರ್ಮ ಕಾಲ",
      scripturalReferences: "ಶಾಸ್ತ್ರ ಪ್ರಮಾಣಗಳು",
    },

    labels: {
      date: "ದಿನಾಂಕ",
      today: "ಇಂದು",
      prevDay: "ಹಿಂದಿನ ದಿನ",
      nextDay: "ಮುಂದಿನ ದಿನ",
      location: "ಸ್ಥಳ",
      coordinates: "ಅಕ್ಷಾಂಶ / ರೇಖಾಂಶ",
      altitude: "ಎತ್ತರ",
      timeZone: "ಸಮಯ ವಲಯ",
      changeInSettings: "ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಬದಲಿಸಿ",
      samvatsara: "ಸಂವತ್ಸರ",
      masa: "ಮಾಸ",
      paksha: "ಪಕ್ಷ",
      tithi: "ತಿಥಿ",
      viewSankalpa: "ಸಂಕಲ್ಪ",
      sunrise: "ಸೂರ್ಯೋದಯ",
      solarNoon: "ಸೌರ ಮಧ್ಯಾಹ್ನ",
      sunset: "ಸೂರ್ಯಾಸ್ತ",
      dinamana: "ದಿನಮಾನ",
      ratrimana: "ರಾತ್ರಿಮಾನ",
      from: "ಆರಂಭ",
      to: "ಅಂತ್ಯ",
      kalaName: "ಕಾಲ",
      info: "ವಿವರ",
      close: "ಮುಚ್ಚಿ",
      traditionalUsage: "ಸಾಂಪ್ರದಾಯಿಕ ಉಪಯೋಗ",
      calculationMethod: "ಗಣನಾ ವಿಧಾನ",
      scripturalSource: "ಶಾಸ್ತ್ರ ಆಧಾರ",
      showReferences: "ಶಾಸ್ತ್ರ ವಿವರಗಳನ್ನು ತೋರಿಸಿ",
      hideReferences: "ಶಾಸ್ತ್ರ ವಿವರಗಳನ್ನು ಮರೆಮಾಡಿ",
      arghyaInfoTitle: "ಅರ್ಘ್ಯಪ್ರದಾನ — ಶಾಸ್ತ್ರೀಯ ಮಾರ್ಗದರ್ಶನ",
      arghyaInfoBody:
        "ಇಲ್ಲಿ ಅರ್ಘ್ಯಪ್ರದಾನಕ್ಕೆ ಪ್ರತ್ಯೇಕ ಸಮಯ ಅಥವಾ ಕೌಂಟ್‌ಡೌನ್ ನಿಗದಿಪಡಿಸಲಾಗಿಲ್ಲ. ಆಶ್ವಲಾಯನ ಗೃಹ್ಯಸೂತ್ರ (3.7.3–4, ಋಗ್ವೇದ) ಮತ್ತು ಶ್ರೀ ಮಧ್ವಾಚಾರ್ಯರ ಸದಾಚಾರ ಸ್ಮೃತಿ ಮೊದಲಾದ ಪ್ರಮಾಣಗ್ರಂಥಗಳು ಸಂಧ್ಯಾವಂದನೆಯ ಅಂಗವಾಗಿ ಸೂರ್ಯಮಂಡಲದಲ್ಲಿರುವ ಪರಮಾತ್ಮನಿಗೆ ಅರ್ಘ್ಯಪ್ರದಾನವನ್ನು ವಿಧಿಸುತ್ತವೆ. ನಿರ್ದಿಷ್ಟ ವಿಧಿ ಮತ್ತು ಪ್ರಾಯಶ್ಚಿತ್ತ ನಿಯಮಗಳು ವೇದ, ಸೂತ್ರ, ಸಂಪ್ರದಾಯ ಮತ್ತು ಗುರುಗಳ ಉಪದೇಶದಂತೆ ಅನುಸರಿಸಲ್ಪಡುತ್ತವೆ.",
      disclaimerTitle: "ಸೂಚನೆ",
      disclaimerText:
        "ಇಲ್ಲಿ ಪ್ರದರ್ಶಿಸಲಾದ ಕಾಲಗಳು ಸ್ಥಳೀಯ ಖಗೋಳ ಗಣನೆ ಮತ್ತು ದಾಖಲಿಸಲಾದ ಸಾಂಪ್ರದಾಯಿಕ ಗಣನಾ ವಿಧಾನವನ್ನು ಆಧರಿಸಿವೆ. ಅನುಷ್ಠಾನಗಳನ್ನು ತಮ್ಮ ವೇದ, ಸೂತ್ರ, ಸಂಪ್ರದಾಯ ಮತ್ತು ಗುರುಗಳ ಉಪದೇಶಕ್ಕೆ ಅನುಗುಣವಾಗಿ ಆಚರಿಸಬೇಕು. ಅರ್ಘ್ಯಪ್ರದಾನಕ್ಕೆ ಪ್ರತ್ಯೇಕ ಸಮಯವನ್ನು ನಿಗದಿಪಡಿಸಲಾಗಿಲ್ಲ.",
      vedicLegend: "1 ಘಟಿ = 24 ನಿಮಿಷ · 1 ವಿಘಟಿ = 24 ಸೆಕೆಂಡ್ · 1 ಮುಹೂರ್ತ = 2 ಘಟಿ · ಸ್ಥಳೀಯ ಸೂರ್ಯೋದಯದಿಂದ ಗಣನೆ.",
      errorHeading: "ಕಾಲ ಗಣನೆ ಸಾಧ್ಯವಾಗಲಿಲ್ಲ",
      solarUnavailable: "ಈ ದಿನಾಂಕ ಮತ್ತು ಅಕ್ಷಾಂಶಕ್ಕೆ ಸೂರ್ಯೋದಯ ಅಥವಾ ಸೂರ್ಯಾಸ್ತ ಲಭ್ಯವಿಲ್ಲ.",
    },

    sandhyas: {
      pratah: {
        name: "ಪ್ರಾತಃಸಂಧ್ಯಾ",
        referenceLabel: "ಸೂರ್ಯೋದಯ",
        note: "ಸಾಂಪ್ರದಾಯಿಕ ಘಟಿ ವಿಧಾನ: ಸೂರ್ಯೋದಯ − 2 ಘಟಿ (48 ನಿಮಿಷ) ದಿಂದ ಸೂರ್ಯೋದಯ + 1 ಘಟಿ (24 ನಿಮಿಷ). ಸೂರ್ಯೋದಯಕ್ಕೆ ಮುಂಚೆಯೇ ಅನುಷ್ಠಾನ ಮಾಡಲು ಆದ್ಯತೆ ನೀಡಿ. ಪ್ರದರ್ಶಿಸಲಾದ ಸಂಪೂರ್ಣ ಅವಧಿಯು ಎಲ್ಲೆಡೆ ಸಮಾನ ಆದ್ಯತೆಯನ್ನು ಹೊಂದಿರುವುದಿಲ್ಲ ಮತ್ತು ಸಾರ್ವತ್ರಿಕ ಅಂತಿಮ ಗಡುವಲ್ಲ.",
      },
      madhyahnika: {
        name: "ಮಾಧ್ಯಾಹ್ನಿಕ",
        referenceLabel: "ಸೌರ ಮಧ್ಯಾಹ್ನ",
        note: "ಸಾಂಪ್ರದಾಯಿಕ ಘಟಿ ವಿಧಾನ: ಸೌರ ಮಧ್ಯಾಹ್ನ − 1.5 ಘಟಿ (36 ನಿಮಿಷ) ದಿಂದ ಸೌರ ಮಧ್ಯಾಹ್ನ + 1.5 ಘಟಿ (36 ನಿಮಿಷ) (ಅಂದಾಜು ಸೌರ ಮಧ್ಯಾಹ್ನ ಆಧಾರಿತ). ಸ್ಥಳೀಯ ಸೌರ ಮಧ್ಯಾಹ್ನದ ಸುತ್ತ ಆಚರಿಸಿ. ಈ ಗಣನಾ ವಿಧಾನವು ಆಶ್ವಲಾಯನ ಗೃಹ್ಯಸೂತ್ರದ ನೇರ ಸಂಖ್ಯಾತ್ಮಕ ವಿಧಿಯಲ್ಲ.",
      },
      sayam: {
        name: "ಸಾಯಂಸಂಧ್ಯಾ",
        referenceLabel: "ಸೂರ್ಯಾಸ್ತ",
        note: "ಸಾಂಪ್ರದಾಯಿಕ ಘಟಿ ವಿಧಾನ: ಸೂರ್ಯಾಸ್ತ − 1 ಘಟಿ (24 ನಿಮಿಷ) ದಿಂದ ಸೂರ್ಯಾಸ್ತ + 2 ಘಟಿ (48 ನಿಮಿಷ). ಸೂರ್ಯನು ಇನ್ನೂ ಕಾಣುತ್ತಿರುವಾಗಲೇ, ಸೂರ್ಯಾಸ್ತಕ್ಕೆ ಮುಂಚೆ ಅನುಷ್ಠಾನ ಮಾಡಲು ಆದ್ಯತೆ ನೀಡಿ. ಸಂಪೂರ್ಣ ಅವಧಿಯು ಎಲ್ಲೆಡೆ ಸಮಾನ ಆದ್ಯತೆಯನ್ನು ಹೊಂದಿರುವುದಿಲ್ಲ.",
      },
    },

    kalas: {
      brahmaMuhurta: {
        name: "ಬ್ರಾಹ್ಮಮುಹೂರ್ತ",
        usage: "ಧ್ಯಾನ, ಅಧ್ಯಯನ, ಜಪ ಮತ್ತು ನಿದ್ರೆಯಿಂದ ಏಳುವುದು.",
        formulaDesc: "ರಾತ್ರಿಯ 15 ಮುಹೂರ್ತಗಳಲ್ಲಿ 14ನೇ ಮುಹೂರ್ತ: R - 2(N1/15) ರಿಂದ R - (N1/15), ಇಲ್ಲಿ N1 = R - P.",
        source: "ಅಷ್ಟಾಂಗ ಹೃದಯ (ಸೂತ್ರಸ್ಥಾನ 2.1); ಧರ್ಮಸಿಂಧು",
      },
      arunodaya: {
        name: "ಅರುಣೋದಯ",
        usage: "ಪ್ರಾತಃಕಾಲದ ಪೂರ್ವ ಅನುಷ್ಠಾನಗಳು.",
        formulaDesc: "ಸೂರ್ಯೋದಯಕ್ಕಿಂತ 4 ಘಟಿ (96 ನಿಮಿಷ) ಮುಂಚೆ: R - 96 ನಿಮಿಷದಿಂದ R ವರೆಗೆ. (ಕೆಲವು ಸಂಪ್ರದಾಯಗಳಲ್ಲಿ 3 ಘಟಿ / 72 ನಿಮಿಷ).",
        source: "ಧರ್ಮಸಿಂಧು; ನಿರ್ಣಯಸಿಂಧು (ವ್ರತಕಾಲ ನಿಯಮಗಳು)",
      },
      pratah: {
        name: "ಪ್ರಾತಃಕಾಲ",
        usage: "ಬೆಳಗಿನ ದೈನಂದಿನ ಕರ್ತವ್ಯಗಳು.",
        formulaDesc: "ದಿನಮಾನದ (D = S - R) ಮೊದಲ ಐದನೇ ಭಾಗ: R ರಿಂದ R + D/5.",
        source: "ಸ್ಮೃತಿ ಪಂಚಧಾ ವಿಭಾಗ; ಧರ್ಮಸಿಂಧು",
      },
      sangava: {
        name: "ಸಂಗವಕಾಲ",
        usage: "ಪೂರ್ವಾಹ್ನದ ಅನುಷ್ಠಾನಗಳು.",
        formulaDesc: "ದಿನಮಾನದ ಎರಡನೇ ಐದನೇ ಭಾಗ: R + D/5 ರಿಂದ R + 2D/5.",
        source: "ಸ್ಮೃತಿ ಪಂಚಧಾ ವಿಭಾಗ; ಧರ್ಮಸಿಂಧು",
      },
      madhyahna: {
        name: "ಮಧ್ಯಾಹ್ನಕಾಲ",
        usage: "ಮಧ್ಯಾಹ್ನದ ಅನುಷ್ಠಾನಗಳು.",
        formulaDesc: "ದಿನಮಾನದ ಮೂರನೇ ಐದನೇ ಭಾಗ: R + 2D/5 ರಿಂದ R + 3D/5.",
        source: "ಸ್ಮೃತಿ ಪಂಚಧಾ ವಿಭಾಗ; ಧರ್ಮಸಿಂಧು",
      },
      aparahna: {
        name: "ಅಪರಾಹ್ಣಕಾಲ",
        usage: "ಅಪರಾಹ್ನದ ಅನುಷ್ಠಾನಗಳು.",
        formulaDesc: "ದಿನಮಾನದ ನಾಲ್ಕನೇ ಐದನೇ ಭಾಗ: R + 3D/5 ರಿಂದ R + 4D/5.",
        source: "ಸ್ಮೃತಿ ಪಂಚಧಾ ವಿಭಾಗ; ಧರ್ಮಸಿಂಧು",
      },
      sayahna: {
        name: "ಸಾಯಾಹ್ನಕಾಲ",
        usage: "ಸಂಜೆಯ ಕರ್ತವ್ಯಗಳು.",
        formulaDesc: "ದಿನಮಾನದ ಐದನೇ ಭಾಗ: R + 4D/5 ರಿಂದ S ವರೆಗೆ.",
        source: "ಸ್ಮೃತಿ ಪಂಚಧಾ ವಿಭಾಗ; ಧರ್ಮಸಿಂಧು",
      },
      pradosha: {
        name: "ಪ್ರದೋಷಕಾಲ",
        usage: "ಸಂಜೆಯ ಉಪಾಸನೆ ಮತ್ತು ಪೂಜೆ.",
        formulaDesc: "ರಾತ್ರಿಯ 15 ಮುಹೂರ್ತಗಳಲ್ಲಿ ಮೊದಲ 3 ಮುಹೂರ್ತಗಳು: S ರಿಂದ S + 3(N2/15), ಇಲ್ಲಿ N2 = R2 - S. (ವ್ರತ ಗ್ರಂಥಗಳಲ್ಲಿ ಸೂರ್ಯಾಸ್ತದ ನಂತರ 3 ಘಟಿ / 72 ನಿಮಿಷವೂ ಉಲ್ಲೇಖಿತವಾಗಿದೆ.)",
        source: "ಧರ್ಮಸಿಂಧು; ಶಿವಧರ್ಮೋತ್ತರ",
      },
      nishitha: {
        name: "ನಿಶೀಥಕಾಲ",
        usage: "ಮಧ್ಯರಾತ್ರಿಗೆ ಸಂಬಂಧಿಸಿದ ಅನುಷ್ಠಾನಗಳು.",
        formulaDesc: "ರಾತ್ರಿಯ 15 ಮುಹೂರ್ತಗಳಲ್ಲಿ 8ನೇ ಮುಹೂರ್ತ: S + 7(N2/15) ರಿಂದ S + 8(N2/15).",
        source: "ಧರ್ಮಸಿಂಧು; ನಿರ್ಣಯಸಿಂಧು",
      },
    },

    scripturalRefs: [
      {
        title: "ಬ್ರಾಹ್ಮಮುಹೂರ್ತ",
        source: "ಅಷ್ಟಾಂಗ ಹೃದಯ, ಸೂತ್ರಸ್ಥಾನ 2.1",
        sanskrit: "ब्राह्मे मुहूर्ते उत्तिष्ठेत् स्वस्थो रक्षार्थमायुषः",
        meaning: "ಆರೋಗ್ಯವಂತನು ಆಯುಷ್ಯದ ರಕ್ಷಣೆಗಾಗಿ ಬ್ರಾಹ್ಮಮುಹೂರ್ತದಲ್ಲಿ ಏಳಬೇಕು.",
        interpretation: "ಹಿಂದಿನ ರಾತ್ರಿಯ (N1 = R - P) 15 ಸಮಾನ ಮುಹೂರ್ತಗಳಲ್ಲಿ 14ನೇ ಮುಹೂರ್ತ: R - 2N1/15 ರಿಂದ R - N1/15.",
        traditionNote: "ಕೆಲವು ಗ್ರಂಥಗಳಲ್ಲಿ ಸೂರ್ಯೋದಯಕ್ಕಿಂತ 96 ರಿಂದ 48 ನಿಮಿಷಗಳ ಸ್ಥಿರ ಅವಧಿಯನ್ನು ಬಳಸಲಾಗುತ್ತದೆ.",
      },
      {
        title: "ದಿನದ ಪಂಚಧಾ ವಿಭಾಗ",
        source: "ಸ್ಮೃತಿ ಮುಕ್ತಾಫಲ ಮತ್ತು ಧರ್ಮಸಿಂಧು (ಗೋಭಿಲ / ದಕ್ಷ ಸಂಪ್ರದಾಯ)",
        meaning: "ಸೂರ್ಯೋದಯದಿಂದ ಸೂರ್ಯಾಸ್ತದವರೆಗಿನ ದಿನಮಾನವನ್ನು (D = S - R) ಪ್ರಾತಃ, ಸಂಗವ, ಮಧ್ಯಾಹ್ನ, ಅಪರಾಹ್ನ ಮತ್ತು ಸಾಯಾಹ್ನ ಎಂಬ ಐದು ಸಮಾನ ಭಾಗಗಳಾಗಿ ವಿಭಜಿಸಲಾಗುತ್ತದೆ.",
        interpretation: "ಪ್ರತಿ ಭಾಗವು D/5 ಆಗಿದ್ದು, ಸೂರ್ಯೋದಯ R ನಿಂದ ಸೂರ್ಯಾಸ್ತ S ವರೆಗೆ ಅಂತರವಿಲ್ಲದೆ ಹರಡಿದೆ.",
        traditionNote: "12 ಗಂಟೆಗಳ ದಿನದಲ್ಲಿ ಪ್ರತಿ ಭಾಗವು 6 ಘಟಿ (144 ನಿಮಿಷ) ಆಗಿದ್ದು, ಋತುಮಾನಕ್ಕೆ ಅನುಗುಣವಾಗಿ ಬದಲಾಗುತ್ತದೆ.",
      },
      {
        title: "ತ್ರಿಕಾಲ ಸಂಧ್ಯಾವಂದನೆ — ಶಾಸ್ತ್ರಾಧಾರ ಮತ್ತು ಆಯ್ದ ಗಣನಾ ವಿಧಾನ",
        source: "ಆಶ್ವಲಾಯನ ಗೃಹ್ಯಸೂತ್ರ (3.7.3–4); ಶ್ರೀ ಮಧ್ವಾಚಾರ್ಯರ ಸದಾಚಾರ ಸ್ಮೃತಿ; ಸಾಂಪ್ರದಾಯಿಕ ಘಟಿ ವಿಧಾನ",
        meaning: "ಆಶ್ವಲಾಯನ ಗೃಹ್ಯಸೂತ್ರ 3.7.3–4 ಮತ್ತು ಶ್ರೀ ಮಧ್ವಾಚಾರ್ಯರ ಸದಾಚಾರ ಸ್ಮೃತಿಯಲ್ಲಿ ಪ್ರಾತಃಸಂಧ್ಯೆಯನ್ನು ಸೂರ್ಯೋದಯಕ್ಕೆ ಮುಂಚೆ, ಮಾಧ್ಯಾಹ್ನಿಕವನ್ನು ಸೌರ ಮಧ್ಯಾಹ್ನದ ಸುತ್ತ, ಹಾಗೂ ಸಾಯಂಸಂಧ್ಯೆಯನ್ನು ಸೂರ್ಯನು ಕಾಣುತ್ತಿರುವಾಗಲೇ ಸೂರ್ಯಾಸ್ತಕ್ಕೆ ಮುಂಚೆ ಆಚರಿಸಲು ಸೂಚಿಸಲಾಗಿದೆ.",
        interpretation: "ದೈನಂದಿನ ಏಕರೂಪ ಮಾರ್ಗದರ್ಶನಕ್ಕಾಗಿ ಇಲ್ಲಿ ಸಾಂಪ್ರದಾಯಿಕ ಘಟಿ ವಿಧಾನವನ್ನು ಬಳಸಲಾಗಿದೆ: ಪ್ರಾತಃ (ಸೂರ್ಯೋದಯ − 2 ಘಟಿಯಿಂದ + 1 ಘಟಿ), ಮಾಧ್ಯಾಹ್ನಿಕ (ಸೌರ ಮಧ್ಯಾಹ್ನ ± 1.5 ಘಟಿ), ಸಾಯಂ (ಸೂರ್ಯಾಸ್ತ − 1 ಘಟಿಯಿಂದ + 2 ಘಟಿ). ಈ ಸಂಖ್ಯಾತ್ಮಕ ಅವಧಿಗಳು ಸಾಂಪ್ರದಾಯಿಕ ಗಣನಾ ಪದ್ಧತಿಯೇ ಹೊರತು ಆಶ್ವಲಾಯನ ಅಥವಾ ಮಧ್ವಾಚಾರ್ಯರ ನೇರ ಸಂಖ್ಯಾತ್ಮಕ ವಿಧಿಗಳಲ್ಲ.",
        traditionNote: "ಪ್ರದರ್ಶಿಸಲಾದ ಸಂಪೂರ್ಣ ಅವಧಿಯು ಎಲ್ಲೆಡೆ ಸಮಾನ ಶ್ರೇಷ್ಠತೆಯನ್ನು ಹೊಂದಿರುವುದಿಲ್ಲ ಮತ್ತು ಇದನ್ನು ಸಾರ್ವತ್ರಿಕ ಅಂತಿಮ ಗಡುವಾಗಿ ಪರಿಗಣಿಸಬಾರದು. ದೃಶ್ಯ ಸೂರ್ಯೋದಯ/ಸೂರ್ಯಾಸ್ತಗಳ ಮಧ್ಯಬಿಂದುವನ್ನು ಅಂದಾಜು ಸೌರ ಮಧ್ಯಾಹ್ನವಾಗಿ ಬಳಸಲಾಗಿದೆ.",
      },
      {
        title: "ನಿಶೀಥ ಮತ್ತು ಪ್ರದೋಷ ಕಾಲ",
        source: "ಧರ್ಮಸಿಂಧು ಮತ್ತು ನಿರ್ಣಯಸಿಂಧು",
        meaning: "ನಿಶೀಥವು ರಾತ್ರಿಯ 15 ಮುಹೂರ್ತಗಳಲ್ಲಿ 8ನೇ (ಮಧ್ಯ) ಮುಹೂರ್ತವಾಗಿದೆ. ಪ್ರದೋಷವು ಸೂರ್ಯಾಸ್ತದ ನಂತರದ ಸಂಧ್ಯಾಕಾಲವಾಗಿದೆ.",
        interpretation: "ನಿಶೀಥ: S + 7N2/15 ರಿಂದ S + 8N2/15; ಪ್ರದೋಷ: S ರಿಂದ S + 3N2/15 (ಹಾಗೂ 3 ಘಟಿ / 72 ನಿಮಿಷದ ವ್ರತ ಪದ್ಧತಿಯೂ ಇದೆ).",
        traditionNote: "ಸ್ಥಿರ ಘಟಿ ಪದ್ಧತಿ ಮತ್ತು ರಾತ್ರಿಮಾನ ಆಧಾರಿತ ಮುಹೂರ್ತ ಪದ್ಧತಿಗಳೆರಡೂ ಪಂಚಾಂಗಗಳಲ್ಲಿ ಕಂಡುಬರುತ್ತವೆ.",
      },
    ],
  },

  te: {
    pageTitle: "సంధ్యాకాలం",
    pageSubtitle: "నిత్యకర్మ కాలాలు",
    languageLabel: "భాష",
    timeFormatLabel: "సమయ విధానం",
    standardFormat: "సాధారణ",
    vedicFormat: "వైదిక",
    prevSrBadge: "గత సూర్యోదయం",
    prevSrTitle: "గత రోజు సూర్యోదయం నుండి గడిచిన సమయం",
    nextDayBadge: "+1",
    prevDayBadge: "-1",
    approxBadge: "సుమారు",
    approxSolarNoonNote: "దృశ్య సూర్యోదయం మరియు సూర్యాస్తమయం మధ్య బిందువుగా గణించబడింది (ఖచ్చితమైన సౌర మధ్యాహ్న గణన ఇంజన్‌లో అందుబాటులో లేదు).",
    unavailableText: "అందుబాటులో లేదు",
    traditionalGhatiMethodLabel: "సంప్రదాయ ఘటి పద్ధతి",
    nowBadge: "ఇప్పుడు",

    sections: {
      dateLocation: "తేదీ మరియు భాష",
      sankalpa: "సంకల్పం",
      solarDetails: "సౌర మరియు దిన వివరాలు",
      sandhyavandana: "త్రికాల సంధ్యావందనం",
      nityaKarmaKala: "నిత్యకర్మ కాలం",
      scripturalReferences: "శాస్త్ర ప్రమాణాలు",
    },

    labels: {
      date: "తేదీ",
      today: "ఈ రోజు",
      prevDay: "మునుపటి రోజు",
      nextDay: "తరువాతి రోజు",
      location: "ప్రదేశం",
      coordinates: "అక్షాంశం / రేఖాంశం",
      altitude: "ఎత్తు",
      timeZone: "సమయ మండలం",
      changeInSettings: "సెట్టింగ్స్‌లో మార్చండి",
      samvatsara: "సంవత్సరం",
      masa: "మాసం",
      paksha: "పక్షం",
      tithi: "తిథి",
      viewSankalpa: "సంకల్పం",
      sunrise: "సూర్యోదయం",
      solarNoon: "సౌర మధ్యాహ్నం",
      sunset: "సూర్యాస్తమయం",
      dinamana: "దినమానం",
      ratrimana: "రాత్రిమానం",
      from: "ప్రారంభం",
      to: "ముగింపు",
      kalaName: "కాలం",
      info: "వివరాలు",
      close: "మూసివేయండి",
      traditionalUsage: "సంప్రదాయ వినియోగం",
      calculationMethod: "గణన పద్ధతి",
      scripturalSource: "శాస్త్ర ఆధారం",
      showReferences: "శాస్త్ర వివరాలు చూపించు",
      hideReferences: "శాస్త్ర వివరాలు దాచు",
      arghyaInfoTitle: "అర్ఘ్యప్రదానం — శాస్త్ర మార్గదర్శకం",
      arghyaInfoBody:
        "ఇక్కడ అర్ఘ్యప్రదానానికి ప్రత్యేక సమయం లేదా కౌంట్‌డౌన్ నిర్దేశించబడలేదు. ఆశ్వలాయన గృహ్యసూత్రం (3.7.3–4, ఋగ్వేదం) మరియు శ్రీ మధ్వాచార్యుల సదాచార స్మృతి వంటి ప్రామాణిక గ్రంథాలు సంధ్యావందనంలో భాగంగా సూర్యమండలంలోని పరమాత్మకు అర్ఘ్యప్రదానాన్ని విధిస్తాయి. ఖచ్చితమైన విధి మరియు ప్రాయశ్చిత్త నియమాలు మీ వేదశాఖ, సూత్రం, సంప్రదాయం మరియు గురువుల ఉపదేశాన్ని అనుసరించి ఉంటాయి.",
      disclaimerTitle: "గమనిక",
      disclaimerText:
        "ఇక్కడ ప్రదర్శించిన కాలాలు స్థానిక ఖగోళ గణనలు మరియు పేర్కొన్న సంప్రదాయ గణన పద్ధతిపై ఆధారపడి ఉంటాయి. అనుష్ఠానాలను తమ వేదశాఖ, సూత్రం, సంప్రదాయం మరియు గురువుల ఉపదేశానికి అనుగుణంగా ఆచరించాలి. అర్ఘ్యప్రదానానికి ప్రత్యేక సమయం నిర్దేశించబడలేదు.",
      vedicLegend: "1 ఘటి = 24 నిమిషాలు · 1 విఘటి = 24 సెకన్లు · 1 ముహూర్తం = 2 ఘటిలు · స్థానిక సూర్యోదయం నుండి గణన.",
      errorHeading: "సమయ గణన సాధ్యం కాలేదు",
      solarUnavailable: "ఈ తేదీ మరియు అక్షాంశానికి సూర్యోదయం లేదా సూర్యాస్తమయం అందుబాటులో లేదు.",
    },

    sandhyas: {
      pratah: {
        name: "ప్రాతఃసంధ్యా",
        referenceLabel: "సూర్యోదయం",
        note: "సంప్రదాయ ఘటి పద్ధతి: సూర్యోదయం − 2 ఘటిలు (48 నిమిషాలు) నుండి సూర్యోదయం + 1 ఘటి (24 నిమిషాలు). సూర్యోదయానికి ముందే అనుష్ఠానం చేయడానికి ప్రాధాన్యత ఇవ్వండి. చూపించిన పూర్తి వ్యవధి అంతటా సమాన ప్రాధాన్యత కలిగి ఉండదు మరియు ఇది సార్వత్రిక గడువు కాదు.",
      },
      madhyahnika: {
        name: "మాధ్యాహ్నికం",
        referenceLabel: "సౌర మధ్యాహ్నం",
        note: "సంప్రదాయ ఘటి పద్ధతి: సౌర మధ్యాహ్నం − 1.5 ఘటిలు (36 నిమిషాలు) నుండి సౌర మధ్యాహ్నం + 1.5 ఘటిలు (36 నిమిషాలు) (సుమారు సౌర మధ్యాహ్నం ఆధారంగా). స్థానిక సౌర మధ్యాహ్నం సమీపంలో ఆచరించండి. ఈ సంఖ్యాత్మక గణన ఆశ్వలాయన గృహ్యసూత్రం నుండి వచ్చిన నేరుగా విధి కాదు.",
      },
      sayam: {
        name: "సాయంసంధ్యా",
        referenceLabel: "సూర్యాస్తమయం",
        note: "సంప్రదాయ ఘటి పద్ధతి: సూర్యాస్తమయం − 1 ఘటి (24 నిమిషాలు) నుండి సూర్యాస్తమయం + 2 ఘటిలు (48 నిమిషాలు). సూర్యుడు ఇంకా కనిపిస్తున్నప్పుడే, సూర్యాస్తమయానికి ముందు అనుష్ఠానం చేయడానికి ప్రాధాన్యత ఇవ్వండి. చూపించిన పూర్తి వ్యవధి అంతటా సమాన ప్రాధాన్యత ఉండదు.",
      },
    },

    kalas: {
      brahmaMuhurta: {
        name: "బ్రాహ్మముహూర్తం",
        usage: "ధ్యానం, అధ్యయనం, జపం మరియు నిద్రలేవడం.",
        formulaDesc: "రాత్రి 15 ముహూర్తాలలో 14వ ముహూర్తం: R - 2(N1/15) నుండి R - (N1/15), ఇక్కడ N1 = R - P.",
        source: "అష్టాంగ హృదయం (సూత్రస్థానం 2.1); ధర్మసింధు",
      },
      arunodaya: {
        name: "అరుణోదయం",
        usage: "ప్రాతఃకాల పూర్వ అనుష్ఠానాలు.",
        formulaDesc: "సూర్యోదయానికి 4 ఘటిలు (96 నిమిషాలు) ముందు: R - 96 నిమిషాల నుండి R వరకు. (కొన్ని సంప్రదాయాలలో 3 ఘటిలు / 72 నిమిషాలు).",
        source: "ధర్మసింధు; నిర్ణయసింధు (వ్రతకాల నియమాలు)",
      },
      pratah: {
        name: "ప్రాతఃకాలం",
        usage: "ఉదయపు దైనందిన విధులు.",
        formulaDesc: "దినమానం (D = S - R) లో మొదటి ఐదవ భాగం: R నుండి R + D/5.",
        source: "స్మృతి పంచధా విభాగం; ధర్మసింధు",
      },
      sangava: {
        name: "సంగవకాలం",
        usage: "పూర్వాహ్న అనుష్ఠానాలు.",
        formulaDesc: "దినమానంలో రెండవ ఐదవ భాగం: R + D/5 నుండి R + 2D/5.",
        source: "స్మృతి పంచధా విభాగం; ధర్మసింధు",
      },
      madhyahna: {
        name: "మధ్యాహ్నకాలం",
        usage: "మధ్యాహ్న అనుష్ఠానాలు.",
        formulaDesc: "దినమానంలో మూడవ ఐదవ భాగం: R + 2D/5 నుండి R + 3D/5.",
        source: "స్మృతి పంచధా విభాగం; ధర్మసింధు",
      },
      aparahna: {
        name: "అపరాహ్ణకాలం",
        usage: "అపరాహ్ణ అనుష్ఠానాలు.",
        formulaDesc: "దినమానంలో నాల్గవ ఐదవ భాగం: R + 3D/5 నుండి R + 4D/5.",
        source: "స్మృతి పంచధా విభాగం; ధర్మసింధు",
      },
      sayahna: {
        name: "సాయాహ్నకాలం",
        usage: "సాయంత్రపు విధులు.",
        formulaDesc: "దినమానంలో ఐదవ భాగం: R + 4D/5 నుండి S వరకు.",
        source: "స్మృతి పంచధా విభాగం; ధర్మసింధు",
      },
      pradosha: {
        name: "ప్రదోషకాలం",
        usage: "సాయంత్రపు ఉపాసన మరియు పూజ.",
        formulaDesc: "రాత్రి 15 ముహూర్తాలలో మొదటి 3 ముహూర్తాలు: S నుండి S + 3(N2/15), ఇక్కడ N2 = R2 - S. (ప్రదోష వ్రత గ్రంథాలలో సూర్యాస్తమయం తర్వాత 3 ఘటిలు / 72 నిమిషాలు అని కూడా ఉంది.)",
        source: "ధర్మసింధు; శివధర్మోత్తరం",
      },
      nishitha: {
        name: "నిశీథకాలం",
        usage: "అర్ధరాత్రికి సంబంధించిన అనుష్ఠానాలు.",
        formulaDesc: "రాత్రి 15 ముహూర్తాలలో 8వ ముహూర్తం: S + 7(N2/15) నుండి S + 8(N2/15).",
        source: "ధర్మసింధు; నిర్ణయసింధు",
      },
    },

    scripturalRefs: [
      {
        title: "బ్రాహ్మముహూర్తం",
        source: "అష్టాంగ హృదయం, సూత్రస్థానం 2.1",
        sanskrit: "ब्राह्मे मुहूर्ते उत्तिष्ठेत् स्वस्थो रक्षार्थमायुषः",
        meaning: "ఆరోగ్యవంతుడు ఆయుష్షు రక్షణ కోసం బ్రాహ్మముహూర్తంలో నిద్రలేవాలి.",
        interpretation: "గత రాత్రి (N1 = R - P) 15 సమాన ముహూర్తాలలో 14వ ముహూర్తంగా R - 2N1/15 నుండి R - N1/15 వరకు గణించబడింది.",
        traditionNote: "కొన్ని గ్రంథాలలో సూర్యోదయానికి ముందు స్థిరమైన 96 నుండి 48 నిమిషాల విధానాన్ని పాటిస్తారు.",
      },
      {
        title: "దిన పంచధా విభాగం",
        source: "స్మృతి ముక్తాఫలం & ధర్మసింధు (గోభిల / దక్ష సంప్రదాయాలు)",
        meaning: "సూర్యోదయం నుండి సూర్యాస్తమయం వరకు గల దినమానాన్ని (D = S - R) ప్రాతః, సంగవ, మధ్యాహ్న, అపరాహ్న, సాయాహ్న అనే ఐదు సమాన భాగాలుగా విభజిస్తారు.",
        interpretation: "ప్రతి భాగం D/5 నిడివితో సూర్యోదయం R నుండి సూర్యాస్తమయం S వరకు అంతరం లేకుండా కొనసాగుతుంది.",
        traditionNote: "12 గంటల పగలులో ప్రతి భాగం 6 ఘటిలు (144 నిమిషాలు) ఉండి, ఋతువులను బట్టి మారుతుంది.",
      },
      {
        title: "త్రికాల సంధ్యావందనం — శాస్త్రాధారం & ఎంచుకున్న గణన పద్ధతి",
        source: "ఆశ్వలాయన గృహ్యసూత్రం (3.7.3–4); శ్రీ మధ్వాచార్యుల సదాచార స్మృతి; సంప్రదాయ ఘటి పద్ధతి",
        meaning: "ఆశ్వలాయన గృహ్యసూత్రం 3.7.3–4 మరియు శ్రీ మధ్వాచార్యుల సదాచార స్మృతి ప్రకారం ప్రాతఃసంధ్యను సూర్యోదయానికి ముందు, మాధ్యాహ్నికాన్ని సౌర మధ్యాహ్నం సమీపంలో, సాయంసంధ్యను సూర్యుడు కనిపిస్తున్నప్పుడే సూర్యాస్తమయానికి ముందు ఆచరించడానికి ప్రాధాన్యత ఇవ్వబడుతుంది.",
        interpretation: "దైనందిన సమయ సూచన కోసం ఇక్కడ సంప్రదాయ ఘటి పద్ధతి ఉపయోగించబడింది: ప్రాతః (సూర్యోదయం − 2 ఘటిల నుండి + 1 ఘటి), మాధ్యాహ్నికం (సౌర మధ్యాహ్నం ± 1.5 ఘటిలు), సాయం (సూర్యాస్తమయం − 1 ఘటి నుండి + 2 ఘటిలు). ఈ సంఖ్యాత్మక పరిధులు సంప్రదాయ గణన పద్ధతి మాత్రమే; ఆశ్వలాయన లేదా మధ్వాచార్యుల నేరుగా సంఖ్యాత్మక ఆదేశాలు కావు.",
        traditionNote: "చూపించిన పూర్తి వ్యవధి అంతటా సమాన ప్రాధాన్యత ఉండదు మరియు దీనిని సార్వత్రిక గడువుగా భావించరాదు. దృశ్య సూర్యోదయం/సూర్యాస్తమయాల మధ్య బిందువును సుమారు సౌర మధ్యాహ్నంగా ఉపయోగించాము.",
      },
      {
        title: "నిశీథ మరియు ప్రదోష కాలం",
        source: "ధర్మసింధు & నిర్ణయసింధు",
        meaning: "నిశీథం రాత్రి 15 ముహూర్తాలలో 8వ (మధ్య) ముహూర్తం. ప్రదోషం సూర్యాస్తమయం తర్వాత ప్రారంభ సంధ్యా సమయం.",
        interpretation: "నిశీథం: S + 7N2/15 నుండి S + 8N2/15; ప్రదోషం: S నుండి S + 3N2/15 (3 ఘటిల / 72 నిమిషాల వ్రత నియమంతో సహా).",
        traditionNote: "స్థిర ఘటి పద్ధతి మరియు రాత్రిమాన ముహూర్త పద్ధతి రెండూ పంచాంగాలలో ప్రాచుర్యంలో ఉన్నాయి.",
      },
    ],
  },
};
