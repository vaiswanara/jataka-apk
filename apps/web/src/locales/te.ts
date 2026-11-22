import { type TranslationSchema } from "./types";

export const teLocale: TranslationSchema = {
  langName: "తెలుగు",
  langCode: "te",

  toolbar: {
    matchingTitle: "🖨️ Print",
    jatakaTitle: "🖨️ Print",
    bwOptimized: "",
    printBtn: "🖨️",
    closeBtn: "✕",
    language: "భాష",
  },

  header: {
    matchingMainTitle: "వివాహ పొంతన గుణమేళన విశ్లేషణ",
    matchingSubTitle: "వేద అష్టకూట పొంతన ఫలితాలు",
    ayanamshaPrefix: "అయనాంశ",
    jatakaDefaultName: "జాతక చక్రము",
    jatakaSubTitle: "జన్మ కుండలి & గ్రహ స్థితి వివరములు",
    chartsTitle: "కుండలి చక్రములు (D1 & D9)",
    chartsSubTitle: "రాశి & నవాంశ చక్రాల తులనాత్మక పరిశీలన",
    dashaMainTitle: "వింశోత్తరి మహాదశ & అంతర్దశలు",
    dashaSubTitle: "సంపూర్ణ దశ మరియు అంతర్దశా కాల నిర్ణయము",
    shadbalaMainTitle: "గ్రహ బలాలు & అష్టకవర్గ",
    shadbalaSubTitle: "షడ్బల & అష్టకవర్గ బిందు విశ్లేషణ",
    slokaText: "జననీ జన్మసౌఖ్యానాం వర్ధినీ కులసంపదామ్ |\nపదవీ పూర్వపుణ్యానాం లిఖ్యతే జన్మపత్రికా ||",
  },

  footer: {
    systemTitle: "ఇ-జాతక · వేద జ్యోతిష విధానము",
    educationalDisclaimer: "ఈ నివేదిక కేవలం విద్యా, పరిశోధనా ప్రయోజనాల కొరకు మాత్రమే – వాణిజ్య పరమైనది కాదు.",
    pageOf: (curr: number, total: number) => `పేజీ ${curr} / ${total}`,
  },

  profile: {
    bride: "వధువు",
    groom: "వరుడు",
    dob: "పుట్టిన తేదీ",
    time: "సమయం",
    place: "స్థలము",
    lat: "అక్షాంశం",
    lon: "రేఖాంశం",
    tz: "కాలప్రాంతం",
    nakshatra: "నక్షత్రము",
    pada: "పాదం",
    rashi: "రాశి",
    gender: "లింగము",
    panchanga: "జన్మ పంచాంగము",
    ayanamsha: "అయనాంశ",
    male: "పురుషుడు",
    female: "స్త్రీ",
    other: "ఇతర",
  },

  ashtakuta: {
    sectionHeader: "అష్టకూట గుణమేళనం వివరాలు",
    kootaCol: "కూటము",
    brideCol: "వధువు",
    groomCol: "వరుడు",
    maxCol: "గరిష్ఠ",
    obtainedCol: "పొందినవి",
    totalScoreLabel: "మొత్తం అష్టకూట గుణములు",
    exceptionsHeader: "మినహాయింపులు & ద్వాదశకూటాలు (విశేష ఫలితాలు)",
    sameNakshatraNote: (nakName: string) =>
      `ఏక నక్షత్రం: ఇరువురిదీ ${nakName} నక్షత్రము. పాద భేదము మరియు నాడీ దోష నివృత్తిని గమనించగలరు.`,
    amshaNadiNote: (b: string, g: string) =>
      `అంశ నాడి: వర్తిస్తుంది. వధువు అంశ నాడి: ${b}; వరుని అంశ నాడి: ${g}.`,
    amshaMaitriNote: (b: string, g: string) =>
      `అంశ మైత్రి: వర్తిస్తుంది. వధువు: ${b}; వరుడు: ${g}.`,
  },

  charts: {
    brideD1Center: "వధువు D1",
    brideD9Center: "వధువు D9",
    groomD1Center: "వరుడు D1",
    groomD9Center: "వరుడు D9",
    d1CenterTitle: "రాశి చక్రం",
    d1CenterSub: "(D1)",
    d9CenterTitle: "నవాంశ",
    d9CenterSub: "(D9)",
    sectionHeaderBride: (name: string) => `వధువు: ${name} — రాశి (D1) & నవాంశ (D9)`,
    sectionHeaderGroom: (name: string) => `వరుడు: ${name} — రాశి (D1) & నవాంశ (D9)`,
  },

  planetaryPositions: {
    sectionHeader: "గ్రహ స్పష్ట పట్టిక (గ్రహ స్ఫుట)",
    planetCol: "గ్రహము",
    degCol: "అంశలు (డిగ్రీ)",
    nakCol: "నక్షత్రము",
    padaCol: "పాదం",
    rashiCol: "రాశి",
    statusCol: "స్థితి",
    ascendantStatus: "లగ్నము",
    directStatus: "మార్గి",
    retrogradeStatus: "వక్ర (R)",
    combustStatus: "అస్తంగత (C)",
  },

  dasha: {
    balanceAtBirth: (lord: string, y: number, m: number, d: number) =>
      `జన్మకాల దశా శేషం: ${lord} దశ — ${y} సం. ${m} నె. ${d} రో.`,
    endsPrefix: "ముగింపు",
  },

  shadbala: {
    sectionHeader: "షడ్బల వివరములు (ఆరు విధాల గ్రహ బలాలు)",
    planetCol: "గ్రహము",
    sthana: "స్థాన",
    dig: "దిగ్",
    kala: "కాల",
    chesta: "చేష్టా",
    naisargika: "నైసర్గిక",
    drik: "దృక్",
    totalVirupas: "మొత్తం (విరూపలు)",
    rupas: "రూపలు",
    status: "స్థితి",
    strong: "బలిష్ఠం",
    moderate: "మధ్యమం",
  },

  ashtakavarga: {
    sectionHeader: "అష్టకవర్గ చక్రాలు (బిందు ప్రస్తారము)",
    savCenterTitle: "సర్వాష్టక",
    savTotalPrefix: "మొత్తం",
    bavCenterTitle: (planet: string | number) => {
      const map: Record<string, string> = {
        0: "సూర్య", Sun: "సూర్య", Su: "సూర్య", Surya: "సూర్య", సూర్యుడు: "సూర్య",
        1: "చంద్ర", Moon: "చంద్ర", Mo: "చంద్ర", Ch: "చంద్ర", Chandra: "చంద్ర", చంద్రుడు: "చంద్ర",
        2: "కుజ", Mars: "కుజ", Ma: "కుజ", Ku: "కుజ", Kuja: "కుజ", కుజుడు: "కుజ", Mangala: "కుజ",
        3: "బుధ", Mercury: "బుధ", Me: "బుధ", Bu: "బుధ", Budha: "బుధ", బుధుడు: "బుధ",
        4: "గురు", Jupiter: "గురు", Ju: "గురు", Gu: "గురు", Guru: "గురు", గురుడు: "గురు",
        5: "శుక్ర", Venus: "శుక్ర", Ve: "శుక్ర", Sk: "శుక్ర", Shukra: "శుక్ర", శుక్రుడు: "శుక్ర", Sukra: "శుక్ర",
        6: "శని", Saturn: "శని", Sa: "శని", Shani: "శని", శని: "శని",
      };
      return map[String(planet)] ?? String(planet);
    },
    bavTotalPrefix: "మొత్తం",
  },

  planets: {
    Sun: "సూర్యుడు",
    Moon: "చంద్రుడు",
    Mars: "కుజుడు",
    Mercury: "బుధుడు",
    Jupiter: "గురుడు",
    Venus: "శుక్రుడు",
    Saturn: "శని",
    Rahu: "రాహువు",
    Ketu: "కేతువు",
    Lagna: "లగ్నము",
  },

  shortPlanets: {
    Sun: "సూ",
    Moon: "చం",
    Mars: "కు",
    Mercury: "బు",
    Jupiter: "గు",
    Venus: "శు",
    Saturn: "శని",
    Rahu: "రా",
    Ketu: "కే",
    Lagna: "ల",
  },

  rashis: [
    "మేషం", "వృషభం", "మిథునం", "కర్కాటకం",
    "సింహం", "కన్య", "తుల", "వృశ్చికం",
    "ధనుస్సు", "మకరం", "కుంభం", "మీనం",
  ],

  nakshatras: [
    "అశ్విని", "భరణి", "కృత్తిక", "రోహిణి", "మృగశిర", "ఆరుద్ర",
    "పునర్వసు", "పుష్యమి", "ఆశ్లేష", "మఖ", "పూర్వ ఫల్గుని", "ఉత్తర ఫల్గుని",
    "హస్త", "చిత్త", "స్వాతి", "విశాఖ", "అనూరాధ", "జ్యేష్ఠ",
    "మూల", "పూర్వాషాఢ", "ఉత్తరాషాఢ", "శ్రవణం", "ధనిష్ట", "శతభిషం",
    "పూర్వాభాద్ర", "ఉత్తరాభాద్ర", "రేవతి",
  ],

  tithis: [
    "పాడ్యమి", "విదియ", "తదియ", "చవితి", "పంచమి",
    "షష్ఠి", "సప్తమి", "అష్టమి", "నవమి", "దశమి",
    "ఏకాదశి", "ద్వాదశి", "త్రయోదశి", "చతుర్దశి", "పౌర్ణమి",
    "పాడ్యమి", "విదియ", "తదియ", "చవితి", "పంచమి",
    "షష్ఠి", "సప్తమి", "అష్టమి", "నవమి", "దశమి",
    "ఏకాదశి", "ద్వాదశి", "త్రయోదశి", "చతుర్దశి", "అమావాస్య",
  ],

  pakshas: {
    shukla: "శుక్ల పక్షం",
    krishna: "కృష్ణ పక్షం",
  },

  varas: [
    "ఆదివారము", "సోమవారము", "మంగళవారము", "బుధవారము", "గురువారము", "శుక్రవారము", "శనివారము",
  ],

  yogas: [
    "విష్కంభం", "ప్రీతి", "ఆయుష్మాన్", "సౌభాగ్యం", "శోభనం",
    "అతిగండం", "సుకర్మ", "ధృతి", "శూల", "గండం",
    "వృద్ధి", "ధ్రువం", "వ్యాఘాతం", "హర్షణ", "వజ్రం",
    "సిద్ధి", "వ్యతీపాతం", "వరీయాన్", "పరిఘం", "శివం",
    "సిద్ధం", "సాధ్యం", "శుభం", "శుక్లం", "బ్రహ్మం",
    "ఐంద్రం", "వైధృతి",
  ],

  karanas: [
    "బవ", "బాలవ", "కౌలవ", "తైతిల", "గరజ",
    "వణిజ", "విష్టి", "శకుని", "చతుష్పాద", "నాగవ", "కింస్తుఘ్నం",
  ],

  kootaNames: {
    Nadi: "నాడి",
    Rashi: "రాశి (భకూట)",
    Gana: "గణ",
    Maitri: "గ్రహ మైత్రి",
    Yoni: "యోని",
    Tara: "తార",
    Vashya: "వశ్య",
    Varna: "వర్ణ",
    Mahendra: "మహేంద్ర",
    "Shree Deergha": "స్త్రీ దీర్ఘ",
    Rajju: "రజ్జు",
    Vedha: "వేధ",
  },

  kootaValues: {
    Adi: "ఆది",
    Madhya: "మధ్య",
    Antya: "అంత్య",
    Deva: "దేవ",
    Manushya: "మానుష",
    Rakshasa: "రాక్షస",
    Horse: "అశ్వం",
    Elephant: "గజం",
    Sheep: "మేషం",
    Serpent: "సర్పం",
    Dog: "శ్వానం",
    Cat: "మార్జాలం",
    Rat: "మూషికం",
    Cow: "గోవు",
    Buffalo: "మహిషం",
    Tiger: "వ్యాఘ్రం",
    Deer: "హరిణం",
    Monkey: "వానరం",
    Mongoose: "నకుల",
    Lion: "సింహం",
    Janma: "జన్మ",
    Sampat: "సంపత్",
    Vipat: "విపత్",
    Kshema: "క్షేమ",
    Pratyak: "ప్రత్యక్",
    Sadhana: "సాధన",
    Naidhana: "నైధన",
    Mitra: "మిత్ర",
    "P.Maitri": "పరమ మిత్ర",
    Chatushpada: "చతుష్పాద",
    Manava: "మానవ",
    Jalachara: "జలచర",
    Vanachara: "వనచర",
    Keeta: "కీటక",
    Brahmin: "బ్రాహ్మణ",
    Kshatriya: "క్షత్రియ",
    Vaishya: "వైశ్య",
    Shudra: "శూద్ర",
    Shiro: "శిరో",
    Kanta: "కంఠ",
    Nabhi: "నాభి",
    Kati: "కటి",
    Pada: "పాద",
  },

  additionalKootaStatus: {
    Favorable: "అనుకూలం",
    Moderate: "మధ్యమం",
    Unfavorable: "ప్రతికూలం",
    Absent: "లేదు",
    "Rajju Dosha": "రజ్జు దోషం",
    "No Dosha": "దోషం లేదు",
    "Vedha Dosha": "వేధ దోషం",
  },

  additionalKootaDescriptions: {
    mahendraFavorable: () => "సంతాన వృద్ధి, దీర్ఘాయుష్షు మరియు దాంపత్య సౌఖ్యం కలుగును",
    mahendraAbsent: () => "మహేంద్ర కూట యోగం లేదు",
    shreeDeergha: (dist?: string) => `వధువు నుండి వరుని నక్షత్ర దూరం: ${dist ?? ""} నక్షత్రములు`,
    rajjuDosha: (rajju?: string) => `ఇరువురిదీ ఏక రజ్జు (${rajju ?? ""} రజ్జు) — రజ్జు దోషం ఉన్నది`,
    rajjuNoDosha: (bRajju?: string, gRajju?: string) => `భిన్న రజ్జులు (${bRajju ?? ""} & ${gRajju ?? ""}) — శుభప్రదం`,
    vedhaDosha: (bNak?: string, gNak?: string) => `${bNak ?? ""} మరియు ${gNak ?? ""} నక్షత్రాల మధ్య వేధ దోషం ఉన్నది`,
    vedhaNoDosha: () => "నక్షత్రాల మధ్య వేధ దోషం లేదు — శుభం",
  },

  verdicts: {
    "Excellent Match (Uttama)": "ఉత్తమ పొంతన (ఉత్తమ)",
    "Good / Auspicious Match (Madhyama)": "మంచి పొంతన (మధ్యమ)",
    "Average Match": "సాధారణ పొంతన",
    "Inauspicious / Low Match (Adhama)": "అనుకూలత తక్కువ (అధమ)",
  },
};
