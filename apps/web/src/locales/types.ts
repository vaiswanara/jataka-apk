export type PrintLanguage = "en" | "te" | "kn";

export interface TranslationSchema {
  langName: string;
  langCode: PrintLanguage;

  toolbar: {
    matchingTitle: string;
    jatakaTitle: string;
    bwOptimized: string;
    printBtn: string;
    closeBtn: string;
    language: string;
  };

  header: {
    matchingMainTitle: string;
    matchingSubTitle: string;
    ayanamshaPrefix: string;
    jatakaDefaultName: string;
    jatakaSubTitle: string;
    chartsTitle: string;
    chartsSubTitle: string;
    dashaMainTitle: string;
    dashaSubTitle: string;
    shadbalaMainTitle: string;
    shadbalaSubTitle: string;
    slokaText: string;
  };

  footer: {
    systemTitle: string;
    educationalDisclaimer: string;
    pageOf: (curr: number, total: number) => string;
  };

  profile: {
    bride: string;
    groom: string;
    dob: string;
    time: string;
    place: string;
    lat: string;
    lon: string;
    tz: string;
    nakshatra: string;
    pada: string;
    rashi: string;
    gender: string;
    panchanga: string;
    ayanamsha: string;
    male: string;
    female: string;
    other: string;
  };

  ashtakuta: {
    sectionHeader: string;
    kootaCol: string;
    brideCol: string;
    groomCol: string;
    maxCol: string;
    obtainedCol: string;
    totalScoreLabel: string;
    exceptionsHeader: string;
    sameNakshatraNote: (nakName: string) => string;
    amshaNadiNote: (brideAmsha: string, groomAmsha: string) => string;
    amshaMaitriNote: (brideLord: string, groomLord: string) => string;
  };

  charts: {
    brideD1Center: string;
    brideD9Center: string;
    groomD1Center: string;
    groomD9Center: string;
    d1CenterTitle: string;
    d1CenterSub: string;
    d9CenterTitle: string;
    d9CenterSub: string;
    sectionHeaderBride: (name: string) => string;
    sectionHeaderGroom: (name: string) => string;
  };

  planetaryPositions: {
    sectionHeader: string;
    planetCol: string;
    degCol: string;
    nakCol: string;
    padaCol: string;
    rashiCol: string;
    statusCol: string;
    ascendantStatus: string;
    directStatus: string;
    retrogradeStatus: string;
    combustStatus: string;
  };

  dasha: {
    balanceAtBirth: (lord: string, y: number, m: number, d: number) => string;
    endsPrefix: string;
  };

  shadbala: {
    sectionHeader: string;
    planetCol: string;
    sthana: string;
    dig: string;
    kala: string;
    chesta: string;
    naisargika: string;
    drik: string;
    totalVirupas: string;
    rupas: string;
    status: string;
    strong: string;
    moderate: string;
  };

  ashtakavarga: {
    sectionHeader: string;
    savCenterTitle: string;
    savTotalPrefix: string;
    bavCenterTitle: (planet: string | number) => string;
    bavTotalPrefix: string;
  };

  planets: Record<string, string>;
  shortPlanets: Record<string, string>;
  rashis: string[];
  nakshatras: string[];
  tithis: string[];
  pakshas: {
    shukla: string;
    krishna: string;
  };
  varas: string[];
  yogas: string[];
  karanas: string[];
  kootaNames: Record<string, string>;
  kootaValues: Record<string, string>;
  additionalKootaStatus: Record<string, string>;
  additionalKootaDescriptions: Record<string, (arg1?: string, arg2?: string) => string>;
  verdicts: Record<string, string>;
}
