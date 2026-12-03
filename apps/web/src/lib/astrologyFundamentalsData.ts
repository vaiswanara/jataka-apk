export type FundamentalsLang = "en" | "kn" | "te";

export type LocalizedText = Record<FundamentalsLang, string>;

export const FUNDAMENTALS_LANG_OPTIONS: readonly { key: FundamentalsLang; label: string }[] = [
  { key: "en", label: "English" },
  { key: "kn", label: "ಕನ್ನಡ" },
  { key: "te", label: "తెలుగు" },
];

export type GrahaId =
  | "Sun"
  | "Moon"
  | "Mars"
  | "Mercury"
  | "Jupiter"
  | "Venus"
  | "Saturn"
  | "Rahu"
  | "Ketu";

export type MaitriRelation = "friend" | "neutral" | "enemy";
export type PanchadhaRelation = "adhimitra" | "mitra" | "sama" | "shatru" | "adhishatru";

export interface GrahaInfo {
  id: GrahaId;
  name: LocalizedText;
  short: LocalizedText;
  nature: "shubha" | "paapa" | "conditional";
  natureNote: LocalizedText;
  gender: LocalizedText;
  tattva: LocalizedText;
  direction: LocalizedText;
  swakshetra: number[];
  moolatrikona?: { rashi: number; range: string };
  exaltation?: { rashi: number; degree: string };
  debilitation?: { rashi: number; degree: string };
  aspects: number[];
  combustOrbDeg?: number;
  combustRetroDeg?: number;
  retroRule: "never" | "always" | "yes";
  karakatwas: LocalizedText;
  friends: GrahaId[];
  neutrals: GrahaId[];
  enemies: GrahaId[];
}

export const GRAHA_FUNDAMENTALS: readonly GrahaInfo[] = [
  {
    id: "Sun",
    name: { en: "Surya", kn: "ಸೂರ್ಯ", te: "సూర్యుడు" },
    short: { en: "Su", kn: "ಸೂ", te: "సూ" },
    nature: "paapa",
    natureNote: {
      en: "Kroora / Mild Malefic",
      kn: "ಕ್ರೂರ ಗ್ರಹ",
      te: "క్రూర గ్రహం (పాప)",
    },
    gender: { en: "Male", kn: "ಪುರುಷ", te: "పురుష" },
    tattva: { en: "Agni (Fire)", kn: "ಅಗ್ನಿ ತತ್ವ", te: "అగ్ని తత్వం" },
    direction: { en: "East", kn: "ಪೂರ್ವ", te: "తూర్పు" },
    swakshetra: [4],
    moolatrikona: { rashi: 4, range: "0° – 20°" },
    exaltation: { rashi: 0, degree: "10°" },
    debilitation: { rashi: 6, degree: "10°" },
    aspects: [7],
    retroRule: "never",
    karakatwas: {
      en: "Soul (Atma), Father, Authority, Government, Vitality, Eyes, Gold",
      kn: "ಆತ್ಮ, ತಂದೆ, ಅಧಿಕಾರ, ಸರ್ಕಾರ, ಆರೋಗ್ಯ, ಕಣ್ಣು",
      te: "ఆత్మ, తండ్రి, అధికారం, ప్రభుత్వం, ఆరోగ్యం, కళ్ళు",
    },
    friends: ["Moon", "Mars", "Jupiter"],
    neutrals: ["Mercury"],
    enemies: ["Venus", "Saturn", "Rahu", "Ketu"],
  },
  {
    id: "Moon",
    name: { en: "Chandra", kn: "ಚಂದ್ರ", te: "చంద్రుడు" },
    short: { en: "Ch", kn: "ಚಂ", te: "చం" },
    nature: "conditional",
    natureNote: {
      en: "Shubha in Shukla Paksha (waxing), Paapa when weak/waning",
      kn: "ಶುಕ್ಲಪಕ್ಷದಲ್ಲಿ ಶುಭ, ಕ್ಷೀಣ ಚಂದ್ರ ಪಾಪ",
      te: "శుక్లపక్షంలో శుభుడు, క్షీణచంద్రుడు పాపి",
    },
    gender: { en: "Female", kn: "ಸ್ತ್ರೀ", te: "స్త్రీ" },
    tattva: { en: "Jala (Water)", kn: "ಜಲ ತತ್ವ", te: "జల తత్వం" },
    direction: { en: "North-West", kn: "ವಾಯುವ್ಯ", te: "వాయువ్యం" },
    swakshetra: [3],
    moolatrikona: { rashi: 1, range: "4° – 30°" },
    exaltation: { rashi: 1, degree: "3°" },
    debilitation: { rashi: 7, degree: "3°" },
    aspects: [7],
    combustOrbDeg: 12,
    retroRule: "never",
    karakatwas: {
      en: "Mind (Manas), Mother, Emotions, Liquids, Travel, Peace, Silver",
      kn: "ಮನಸ್ಸು, ತಾಯಿ, ಜಲ, ಭಾವನೆಗಳು, ಶಾಂತಿ, ಪ್ರಯಾಣ",
      te: "మనస్సు, తల్లి, జలం, భావోద్వేగాలు, శాంతి, ప్రయాణం",
    },
    friends: ["Sun", "Mercury"],
    neutrals: ["Mars", "Jupiter", "Venus", "Saturn"],
    enemies: ["Rahu", "Ketu"],
  },
  {
    id: "Mars",
    name: { en: "Kuja", kn: "ಕುಜ / ಮಂಗಳ", te: "కుజుడు" },
    short: { en: "Ku", kn: "ಕು", te: "కు" },
    nature: "paapa",
    natureNote: {
      en: "Paapa (Natural Malefic)",
      kn: "ಪಾಪ ಗ್ರಹ",
      te: "పాప గ్రహం",
    },
    gender: { en: "Male", kn: "ಪುರುಷ", te: "పురుష" },
    tattva: { en: "Agni (Fire)", kn: "ಅಗ್ನಿ ತತ್ವ", te: "అగ్ని తత్వం" },
    direction: { en: "South", kn: "ದಕ್ಷಿಣ", te: "దక్షిణం" },
    swakshetra: [0, 7],
    moolatrikona: { rashi: 0, range: "0° – 12°" },
    exaltation: { rashi: 9, degree: "28°" },
    debilitation: { rashi: 3, degree: "28°" },
    aspects: [4, 7, 8],
    combustOrbDeg: 17,
    retroRule: "yes",
    karakatwas: {
      en: "Courage, Younger Siblings, Land/Property, Blood, Surgery, Engineering",
      kn: "ಧೈರ್ಯ, ಸಹೋದರರು, ಭೂಮಿ, ರಕ್ತ, ಶಸ್ತ್ರಚಿಕಿತ್ಸೆ",
      te: "ధైర్యం, సోదరులు, భూమి, రక్తం, శస్త్రచికిత్స",
    },
    friends: ["Sun", "Moon", "Jupiter"],
    neutrals: ["Venus", "Saturn"],
    enemies: ["Mercury", "Rahu", "Ketu"],
  },
  {
    id: "Mercury",
    name: { en: "Budha", kn: "ಬುಧ", te: "బుధుడు" },
    short: { en: "Bu", kn: "ಬು", te: "బు" },
    nature: "conditional",
    natureNote: {
      en: "Shubha when alone/with benefics; Paapa with malefics",
      kn: "ಶುಭಗ್ರಹ (ಪಾಪಗ್ರಹ ಯುತಿಯಲ್ಲಿ ಪಾಪ)",
      te: "శుభుడు (పాపగ్రహ యుతిలో పాపి)",
    },
    gender: { en: "Neutral (Eunuch)", kn: "ನಪುಂಸಕ", te: "నపుంసక" },
    tattva: { en: "Prithvi (Earth)", kn: "ಪೃಥ್ವಿ ತತ್ವ", te: "పృథ్వి తత్వం" },
    direction: { en: "North", kn: "ಉತ್ತರ", te: "ఉత్తరం" },
    swakshetra: [2, 5],
    moolatrikona: { rashi: 5, range: "16° – 20°" },
    exaltation: { rashi: 5, degree: "15°" },
    debilitation: { rashi: 11, degree: "15°" },
    aspects: [7],
    combustOrbDeg: 14,
    combustRetroDeg: 12,
    retroRule: "yes",
    karakatwas: {
      en: "Speech, Intellect, Education, Commerce, Writing, Maternal Uncle, Skin",
      kn: "ಮಾತು, ಬುದ್ಧಿ, ವಿದ್ಯೆ, ವ್ಯಾಪಾರ, ಗಣಿತ, ಮಾವ",
      te: "వాక్కు, బుద్ధి, విద్య, వ్యాపారం, గణితం, మేనమామ",
    },
    friends: ["Sun", "Venus"],
    neutrals: ["Mars", "Jupiter", "Saturn"],
    enemies: ["Moon", "Rahu", "Ketu"],
  },
  {
    id: "Jupiter",
    name: { en: "Guru", kn: "ಗುರು / ಬೃಹಸ್ಪತಿ", te: "గురుడు" },
    short: { en: "Gu", kn: "ಗು", te: "గు" },
    nature: "shubha",
    natureNote: {
      en: "Supreme Shubha (Natural Benefic)",
      kn: "ಪರಮ ಶುಭ ಗ್ರಹ",
      te: "పరమ శుభ గ్రహం",
    },
    gender: { en: "Male", kn: "ಪುರುಷ", te: "పురుష" },
    tattva: { en: "Akasha (Ether)", kn: "ಆಕಾಶ ತತ್ವ", te: "ఆకాశ తత్వం" },
    direction: { en: "North-East", kn: "ಈಶಾನ್ಯ", te: "ఈశాన్యం" },
    swakshetra: [8, 11],
    moolatrikona: { rashi: 8, range: "0° – 10°" },
    exaltation: { rashi: 3, degree: "5°" },
    debilitation: { rashi: 9, degree: "5°" },
    aspects: [5, 7, 9],
    combustOrbDeg: 11,
    retroRule: "yes",
    karakatwas: {
      en: "Wisdom, Children, Wealth, Dharma, Guru/Teacher, Husband (in female chart)",
      kn: "ಜ್ಞಾನ, ಸಂತಾನ, ಧನ, ಧರ್ಮ, ಗುರು, ಪತಿ (ಸ್ತ್ರೀ ಜಾತಕ)",
      te: "జ్ఞానం, సంతానం, ధనం, ధర్మం, గురువు, భర్త (స్త్రీ జాతకం)",
    },
    friends: ["Sun", "Moon", "Mars"],
    neutrals: ["Saturn"],
    enemies: ["Mercury", "Venus", "Rahu", "Ketu"],
  },
  {
    id: "Venus",
    name: { en: "Sukra", kn: "ಶುಕ್ರ", te: "శుక్రుడు" },
    short: { en: "Sk", kn: "ಶು", te: "శు" },
    nature: "shubha",
    natureNote: {
      en: "Shubha (Natural Benefic)",
      kn: "ಶುಭ ಗ್ರಹ",
      te: "శుభ గ్రహం",
    },
    gender: { en: "Female", kn: "ಸ್ತ್ರೀ", te: "స్త్రీ" },
    tattva: { en: "Jala (Water)", kn: "ಜಲ ತತ್ವ", te: "జల తత్వం" },
    direction: { en: "South-East", kn: "ಆಗ್ನೇಯ", te: "ఆగ్నేయం" },
    swakshetra: [1, 6],
    moolatrikona: { rashi: 6, range: "0° – 15°" },
    exaltation: { rashi: 11, degree: "27°" },
    debilitation: { rashi: 5, degree: "27°" },
    aspects: [7],
    combustOrbDeg: 10,
    combustRetroDeg: 8,
    retroRule: "yes",
    karakatwas: {
      en: "Marriage, Spouse/Wife, Arts, Luxury, Vehicles, Comforts, Beauty",
      kn: "ವಿವಾಹ, ಪತ್ನಿ, ಕಲೆ, ವಾಹನ, ಸುಖಭೋಗ, ಸೌಂದರ್ಯ",
      te: "వివాహం, భార్య, కళలు, వాహనాలు, సుఖభోగాలు, సౌందర్యం",
    },
    friends: ["Mercury", "Saturn", "Rahu", "Ketu"],
    neutrals: ["Mars", "Jupiter"],
    enemies: ["Sun", "Moon"],
  },
  {
    id: "Saturn",
    name: { en: "Shani", kn: "ಶನಿ", te: "శని" },
    short: { en: "Sa", kn: "ಶ", te: "శ" },
    nature: "paapa",
    natureNote: {
      en: "Paapa (Natural Malefic / Karaka for Discipline & Delay)",
      kn: "ಪಾಪ ಗ್ರಹ",
      te: "పాప గ్రహం",
    },
    gender: { en: "Neutral (Eunuch)", kn: "ನಪುಂಸಕ", te: "నపుంసక" },
    tattva: { en: "Vayu (Air)", kn: "ವಾಯು ತತ್ವ", te: "వాయు తత్వం" },
    direction: { en: "West", kn: "ಪಶ್ಚಿಮ", te: "పడమర" },
    swakshetra: [9, 10],
    moolatrikona: { rashi: 10, range: "0° – 20°" },
    exaltation: { rashi: 6, degree: "20°" },
    debilitation: { rashi: 0, degree: "20°" },
    aspects: [3, 7, 10],
    combustOrbDeg: 15,
    retroRule: "yes",
    karakatwas: {
      en: "Longevity (Ayush), Service/Karma, Discipline, Sorrow, Iron, Elders",
      kn: "ಆಯುಷ್ಯ, ಕರ್ಮ, ಸೇವೆ, ಶ್ರಮ, ದುಃಖ, ವೈರಾಗ್ಯ",
      te: "ఆయుష్షు, కర్మ, సేవ, శ్రమ, దుఃఖం, వైరాగ్యం",
    },
    friends: ["Mercury", "Venus", "Rahu", "Ketu"],
    neutrals: ["Jupiter"],
    enemies: ["Sun", "Moon", "Mars"],
  },
  {
    id: "Rahu",
    name: { en: "Rahu", kn: "ರಾಹು", te: "రాహువు" },
    short: { en: "Ra", kn: "ರಾ", te: "రా" },
    nature: "paapa",
    natureNote: {
      en: "Chaya Graha · Paapa (Acts like Shani)",
      kn: "ಛಾಯಾ ಗ್ರಹ · ಪಾಪ (ಶನಿವತ್)",
      te: "ఛాయా గ్రహం · పాపి (శనివత్)",
    },
    gender: { en: "Neutral", kn: "ನಪುಂಸಕ", te: "నపుంసక" },
    tattva: { en: "Vayu (Air)", kn: "ವಾಯು ತತ್ವ", te: "వాయు తత్వం" },
    direction: { en: "South-West", kn: "ನೈಋತ್ಯ", te: "నైరుతి" },
    swakshetra: [10],
    exaltation: { rashi: 1, degree: "Traditional: Vrishabha / Mithuna" },
    debilitation: { rashi: 7, degree: "Traditional: Vrishchika / Dhanus" },
    aspects: [5, 7, 9],
    retroRule: "always",
    karakatwas: {
      en: "Foreign lands, Unconventional tech, Illusion, Paternal grandfather, Ambition",
      kn: "ವಿದೇಶ, ಭ್ರಮೆ, ಅಜ್ಜ, ತಂತ್ರಜ್ಞಾನ, ತೀವ್ರ ಆಸೆ",
      te: "విదేశాలు, మాయ, తాతయ్య, సాంకేతికత, ఆకస్మిక ఫలితాలు",
    },
    friends: ["Mercury", "Venus", "Saturn"],
    neutrals: ["Jupiter"],
    enemies: ["Sun", "Moon", "Mars"],
  },
  {
    id: "Ketu",
    name: { en: "Ketu", kn: "ಕೇತು", te: "కేతువు" },
    short: { en: "Ke", kn: "ಕೇ", te: "కే" },
    nature: "paapa",
    natureNote: {
      en: "Chaya Graha · Paapa (Acts like Kuja)",
      kn: "ಛಾಯಾ ಗ್ರಹ · ಪಾಪ (ಕುಜವತ್)",
      te: "ఛాయా గ్రహం · పాపి (కుజవత్)",
    },
    gender: { en: "Neutral", kn: "ನಪುಂಸಕ", te: "నపుంసక" },
    tattva: { en: "Agni (Fire)", kn: "ಅಗ್ನಿ ತತ್ವ", te: "అగ్ని తత్వం" },
    direction: { en: "North-West / Upwards", kn: "ವಾಯುವ್ಯ", te: "వాయువ్యం" },
    swakshetra: [7],
    exaltation: { rashi: 7, degree: "Traditional: Vrishchika / Dhanus" },
    debilitation: { rashi: 1, degree: "Traditional: Vrishabha / Mithuna" },
    aspects: [5, 7, 9],
    retroRule: "always",
    karakatwas: {
      en: "Moksha, Spirituality, Detachment, Maternal grandfather, Intuition, Occult",
      kn: "ಮೋಕ್ಷ, ವೈರಾಗ್ಯ, ಆಧ್ಯಾತ್ಮ, ಅಜ್ಜ, ಗೂಢಜ್ಞಾನ",
      te: "మోక్షం, వైరాగ్యం, ఆధ్యాత్మికత, తాతయ్య, గూఢవిద్య",
    },
    friends: ["Mercury", "Venus", "Saturn"],
    neutrals: ["Jupiter"],
    enemies: ["Sun", "Moon", "Mars"],
  },
];

export interface RashiInfo {
  index: number;
  name: LocalizedText;
  lord: GrahaId;
  tattva: "agni" | "prithvi" | "vayu" | "jala";
  swabhava: "chara" | "sthira" | "dwiswabhava";
  gender: "male" | "female";
  direction: "east" | "south" | "west" | "north";
  nakshatras: string;
}

export const RASHI_FUNDAMENTALS: readonly RashiInfo[] = [
  { index: 0, name: { en: "Mesha", kn: "ಮೇಷ", te: "మేషం" }, lord: "Mars", tattva: "agni", swabhava: "chara", gender: "male", direction: "east", nakshatras: "Ashwini (1-4), Bharani (1-4), Krittika (1)" },
  { index: 1, name: { en: "Vrishabha", kn: "ವೃಷಭ", te: "వృషభం" }, lord: "Venus", tattva: "prithvi", swabhava: "sthira", gender: "female", direction: "south", nakshatras: "Krittika (2-4), Rohini (1-4), Mrigashira (1-2)" },
  { index: 2, name: { en: "Mithuna", kn: "ಮಿಥುನ", te: "మిథునం" }, lord: "Mercury", tattva: "vayu", swabhava: "dwiswabhava", gender: "male", direction: "west", nakshatras: "Mrigashira (3-4), Ardra (1-4), Punarvasu (1-3)" },
  { index: 3, name: { en: "Karkataka", kn: "ಕರ್ಕಾಟಕ", te: "కర్కాటకం" }, lord: "Moon", tattva: "jala", swabhava: "chara", gender: "female", direction: "north", nakshatras: "Punarvasu (4), Pushya (1-4), Ashlesha (1-4)" },
  { index: 4, name: { en: "Simha", kn: "ಸಿಂಹ", te: "సింహం" }, lord: "Sun", tattva: "agni", swabhava: "sthira", gender: "male", direction: "east", nakshatras: "Magha (1-4), Purva Phalguni (1-4), Uttara Phalguni (1)" },
  { index: 5, name: { en: "Kanya", kn: "ಕನ್ಯಾ", te: "కన్య" }, lord: "Mercury", tattva: "prithvi", swabhava: "dwiswabhava", gender: "female", direction: "south", nakshatras: "Uttara Phalguni (2-4), Hasta (1-4), Chitra (1-2)" },
  { index: 6, name: { en: "Tula", kn: "ತುಲಾ", te: "తుల" }, lord: "Venus", tattva: "vayu", swabhava: "chara", gender: "male", direction: "west", nakshatras: "Chitra (3-4), Swati (1-4), Vishakha (1-3)" },
  { index: 7, name: { en: "Vrishchika", kn: "ವೃಶ್ಚಿಕ", te: "వృశ్చికం" }, lord: "Mars", tattva: "jala", swabhava: "sthira", gender: "female", direction: "north", nakshatras: "Vishakha (4), Anuradha (1-4), Jyeshtha (1-4)" },
  { index: 8, name: { en: "Dhanus", kn: "ಧನು", te: "ధనుస్సు" }, lord: "Jupiter", tattva: "agni", swabhava: "dwiswabhava", gender: "male", direction: "east", nakshatras: "Mula (1-4), Purva Ashadha (1-4), Uttara Ashadha (1)" },
  { index: 9, name: { en: "Makara", kn: "ಮಕರ", te: "మకరం" }, lord: "Saturn", tattva: "prithvi", swabhava: "chara", gender: "female", direction: "south", nakshatras: "Uttara Ashadha (2-4), Shravana (1-4), Dhanishta (1-2)" },
  { index: 10, name: { en: "Kumbha", kn: "ಕುಂಭ", te: "కుంభం" }, lord: "Saturn", tattva: "vayu", swabhava: "sthira", gender: "male", direction: "west", nakshatras: "Dhanishta (3-4), Shatabhisha (1-4), Purva Bhadrapada (1-3)" },
  { index: 11, name: { en: "Meena", kn: "ಮೀನ", te: "మీనం" }, lord: "Jupiter", tattva: "jala", swabhava: "dwiswabhava", gender: "female", direction: "north", nakshatras: "Purva Bhadrapada (4), Uttara Bhadrapada (1-4), Revati (1-4)" },
];

export const RASHI_PROP_LABELS = {
  tattva: {
    agni: { en: "Agni (Fire)", kn: "ಅಗ್ನಿ", te: "అగ్ని" },
    prithvi: { en: "Prithvi (Earth)", kn: "ಪೃಥ್ವಿ", te: "పృథ్వి" },
    vayu: { en: "Vayu (Air)", kn: "ವಾಯು", te: "వాయు" },
    jala: { en: "Jala (Water)", kn: "ಜಲ", te: "జల" },
  },
  swabhava: {
    chara: { en: "Chara (Movable)", kn: "ಚರ", te: "చర" },
    sthira: { en: "Sthira (Fixed)", kn: "ಸ್ಥಿರ", te: "స్థిర" },
    dwiswabhava: { en: "Dwiswabhava (Dual)", kn: "ದ್ವಿಸ್ವಭಾವ", te: "ద్విస్వభావ" },
  },
  gender: {
    male: { en: "Purusha (Male)", kn: "ಪುರುಷ", te: "పురుష" },
    female: { en: "Stree (Female)", kn: "ಸ್ತ್ರೀ", te: "స్త్రీ" },
  },
  direction: {
    east: { en: "East", kn: "ಪೂರ್ವ", te: "తూర్పు" },
    south: { en: "South", kn: "ದಕ್ಷಿಣ", te: "దక్షిణం" },
    west: { en: "West", kn: "ಪಶ್ಚಿಮ", te: "పడమర" },
    north: { en: "North", kn: "ಉತ್ತರ", te: "ఉత్తరం" },
  },
} as const;

export interface NakshatraInfo {
  index: number;
  name: LocalizedText;
  lord: GrahaId;
  rashiSpan: string;
  gana: "Deva" | "Manushya" | "Rakshasa";
  nadi: "Adi" | "Madhya" | "Antya";
}

export const NAKSHATRA_FUNDAMENTALS: readonly NakshatraInfo[] = [
  { index: 1, name: { en: "Ashwini", kn: "ಅಶ್ವಿನಿ", te: "అశ్విని" }, lord: "Ketu", rashiSpan: "Mesha (1-4)", gana: "Deva", nadi: "Adi" },
  { index: 2, name: { en: "Bharani", kn: "ಭರಣಿ", te: "భరణి" }, lord: "Venus", rashiSpan: "Mesha (1-4)", gana: "Manushya", nadi: "Madhya" },
  { index: 3, name: { en: "Krittika", kn: "ಕೃತ್ತಿಕಾ", te: "కృత్తిక" }, lord: "Sun", rashiSpan: "Mesha (1) · Vrishabha (2-4)", gana: "Rakshasa", nadi: "Antya" },
  { index: 4, name: { en: "Rohini", kn: "ರೋಹಿಣಿ", te: "రోహిణి" }, lord: "Moon", rashiSpan: "Vrishabha (1-4)", gana: "Manushya", nadi: "Antya" },
  { index: 5, name: { en: "Mrigashira", kn: "ಮೃಗಶಿರ", te: "మృగశిర" }, lord: "Mars", rashiSpan: "Vrishabha (1-2) · Mithuna (3-4)", gana: "Deva", nadi: "Madhya" },
  { index: 6, name: { en: "Ardra", kn: "ಆರ್ದ್ರಾ", te: "ఆరుద్ర" }, lord: "Rahu", rashiSpan: "Mithuna (1-4)", gana: "Manushya", nadi: "Adi" },
  { index: 7, name: { en: "Punarvasu", kn: "ಪುನರ್ವಸು", te: "పునర్వసు" }, lord: "Jupiter", rashiSpan: "Mithuna (1-3) · Karkataka (4)", gana: "Deva", nadi: "Adi" },
  { index: 8, name: { en: "Pushya", kn: "ಪುಷ್ಯ", te: "పుష్యమి" }, lord: "Saturn", rashiSpan: "Karkataka (1-4)", gana: "Deva", nadi: "Madhya" },
  { index: 9, name: { en: "Ashlesha", kn: "ಆಶ್ಲೇಷ", te: "ఆశ్లేష" }, lord: "Mercury", rashiSpan: "Karkataka (1-4)", gana: "Rakshasa", nadi: "Antya" },
  { index: 10, name: { en: "Magha", kn: "ಮಘ", te: "మఖ" }, lord: "Ketu", rashiSpan: "Simha (1-4)", gana: "Rakshasa", nadi: "Antya" },
  { index: 11, name: { en: "Purva Phalguni", kn: "ಪುಬ್ಬ / ಪೂರ್ವ ಫಲ್ಗುಣಿ", te: "పుబ్బ" }, lord: "Venus", rashiSpan: "Simha (1-4)", gana: "Manushya", nadi: "Madhya" },
  { index: 12, name: { en: "Uttara Phalguni", kn: "ಉತ್ತರ ಫಲ್ಗುಣಿ", te: "ఉత్తర" }, lord: "Sun", rashiSpan: "Simha (1) · Kanya (2-4)", gana: "Manushya", nadi: "Adi" },
  { index: 13, name: { en: "Hasta", kn: "ಹಸ್ತ", te: "హస్త" }, lord: "Moon", rashiSpan: "Kanya (1-4)", gana: "Deva", nadi: "Adi" },
  { index: 14, name: { en: "Chitra", kn: "ಚಿತ್ತ", te: "చిత్త" }, lord: "Mars", rashiSpan: "Kanya (1-2) · Tula (3-4)", gana: "Rakshasa", nadi: "Madhya" },
  { index: 15, name: { en: "Swati", kn: "ಸ್ವಾತಿ", te: "స్వాతి" }, lord: "Rahu", rashiSpan: "Tula (1-4)", gana: "Deva", nadi: "Antya" },
  { index: 16, name: { en: "Vishakha", kn: "ವಿಶಾಖ", te: "విశాఖ" }, lord: "Jupiter", rashiSpan: "Tula (1-3) · Vrishchika (4)", gana: "Rakshasa", nadi: "Antya" },
  { index: 17, name: { en: "Anuradha", kn: "ಅನುರಾಧ", te: "అనూరాధ" }, lord: "Saturn", rashiSpan: "Vrishchika (1-4)", gana: "Deva", nadi: "Madhya" },
  { index: 18, name: { en: "Jyeshtha", kn: "ಜ್ಯೇಷ್ಠ", te: "జ్యేష్ఠ" }, lord: "Mercury", rashiSpan: "Vrishchika (1-4)", gana: "Rakshasa", nadi: "Adi" },
  { index: 19, name: { en: "Mula", kn: "ಮೂಲ", te: "మూల" }, lord: "Ketu", rashiSpan: "Dhanus (1-4)", gana: "Rakshasa", nadi: "Adi" },
  { index: 20, name: { en: "Purva Ashadha", kn: "ಪೂರ್ವಾಷಾಢ", te: "పూర్వాషాఢ" }, lord: "Venus", rashiSpan: "Dhanus (1-4)", gana: "Manushya", nadi: "Madhya" },
  { index: 21, name: { en: "Uttara Ashadha", kn: "ಉತ್ತರಾಷಾಢ", te: "ఉత్తరాషాఢ" }, lord: "Sun", rashiSpan: "Dhanus (1) · Makara (2-4)", gana: "Manushya", nadi: "Antya" },
  { index: 22, name: { en: "Shravana", kn: "ಶ್ರವಣ", te: "శ్రవణం" }, lord: "Moon", rashiSpan: "Makara (1-4)", gana: "Deva", nadi: "Antya" },
  { index: 23, name: { en: "Dhanishta", kn: "ಧನಿಷ್ಠ", te: "ధనిష్ఠ" }, lord: "Mars", rashiSpan: "Makara (1-2) · Kumbha (3-4)", gana: "Rakshasa", nadi: "Madhya" },
  { index: 24, name: { en: "Shatabhisha", kn: "ಶತಭಿಷ", te: "శతభిషం" }, lord: "Rahu", rashiSpan: "Kumbha (1-4)", gana: "Rakshasa", nadi: "Adi" },
  { index: 25, name: { en: "Purva Bhadrapada", kn: "ಪೂರ್ವಾಭಾದ್ರ", te: "పూర్వాభాద్ర" }, lord: "Jupiter", rashiSpan: "Kumbha (1-3) · Meena (4)", gana: "Manushya", nadi: "Adi" },
  { index: 26, name: { en: "Uttara Bhadrapada", kn: "ಉತ್ತರಾಭಾದ್ರ", te: "ఉత్తరాభాద్ర" }, lord: "Saturn", rashiSpan: "Meena (1-4)", gana: "Manushya", nadi: "Madhya" },
  { index: 27, name: { en: "Revati", kn: "ರೇವತಿ", te: "రేవತಿ" }, lord: "Mercury", rashiSpan: "Meena (1-4)", gana: "Deva", nadi: "Antya" },
];

export interface BhavaInfo {
  house: number;
  name: LocalizedText;
  karaka: GrahaId;
  significations: LocalizedText;
}

export const BHAVA_FUNDAMENTALS: readonly BhavaInfo[] = [
  { house: 1, name: { en: "1st · Tanu Bhava", kn: "೧. ತನು ಭಾವ", te: "1. తను భావం" }, karaka: "Sun", significations: { en: "Self, Body, Personality, Health, Head, Fame", kn: "ದೇಹ, ವ್ಯಕ್ತಿತ್ವ, ಆರೋಗ್ಯ, ಕೀರ್ತಿ", te: "శరీరం, వ్యక్తిత్వం, ఆరోగ్యం, కీర్తి" } },
  { house: 2, name: { en: "2nd · Dhana Bhava", kn: "೨. ಧನ ಭಾವ", te: "2. ధన భావం" }, karaka: "Jupiter", significations: { en: "Wealth, Family, Speech, Food, Right Eye, Early Education", kn: "ಧನ, ಕುಟುಂಬ, ಮಾತು, ಪ್ರಾಥಮಿಕ ವಿದ್ಯೆ", te: "ధనం, కుటుంబం, వాక్కు, ప్రాథమిక విద్య" } },
  { house: 3, name: { en: "3rd · Sahaja Bhava", kn: "೩. ಸಹಜ ಭಾವ", te: "3. సహజ భావం" }, karaka: "Mars", significations: { en: "Courage, Younger Siblings, Communication, Short Travel", kn: "ಧೈರ್ಯ, ಕಿರಿಯ ಸಹೋದರರು, ಪ್ರಯತ್ನ, ಸಣ್ಣ ಪ್ರಯಾಣ", te: "ధైర్యం, తమ్ముళ్ళు/చెల్లెళ్ళు, ప్రయత్నం, చిన్న ప్రయాణాలు" } },
  { house: 4, name: { en: "4th · Sukha Bhava", kn: "೪. ಸುಖ ಭಾವ", te: "4. సుఖ భావం" }, karaka: "Moon", significations: { en: "Mother, Home, Vehicles, Happiness, Lands, Education", kn: "ತಾಯಿ, ಮನೆ, ವಾಹನ, ಸುಖ, ಭೂಮಿ, ವಿದ್ಯೆ", te: "తల్లి, ఇల్లు, వాహనాలు, సుఖం, భూమి, విద్య" } },
  { house: 5, name: { en: "5th · Putra Bhava", kn: "೫. ಪುತ್ರ ಭಾವ", te: "5. పుత్ర భావం" }, karaka: "Jupiter", significations: { en: "Children, Intellect, Mantra, Purva Punya, Creativity", kn: "ಸಂತಾನ, ಬುದ್ಧಿ, ಮಂತ್ರ, ಪೂರ್ವಪುಣ್ಯ", te: "సంతానం, బుద్ధి, మంత్రం, పూర్వపుణ్యం" } },
  { house: 6, name: { en: "6th · Shatru Bhava", kn: "೬. ಶತ್ರು / ರೋಗ ಭಾವ", te: "6. శత్రు / రోగ భావం" }, karaka: "Mars", significations: { en: "Enemies, Diseases, Debts, Service, Competition", kn: "ಶತ್ರು, ರೋಗ, ಸಾಲ, ಸೇವೆ, ಸ್ಪರ್ಧೆ", te: "శత్రువులు, రోగాలు, అప్పులు, సేవ, పోటీ" } },
  { house: 7, name: { en: "7th · Kalatra Bhava", kn: "೭. ಕಳತ್ರ ಭಾವ", te: "7. కళత్ర భావం" }, karaka: "Venus", significations: { en: "Spouse, Marriage, Business Partnerships, Public Relations", kn: "ವಿವಾಹ, ಪತಿ/ಪತ್ನಿ, ವ್ಯಾಪಾರ ಪಾಲುದಾರಿಕೆ", te: "వివాహం, జీవిత భాగస్వామి, వ్యాపార భాగస్వామ్యం" } },
  { house: 8, name: { en: "8th · Ayur Bhava", kn: "೮. ಆಯುರ್ ಭಾವ", te: "8. ఆయుర్ భావం" }, karaka: "Saturn", significations: { en: "Longevity, Transformation, Inheritance, Occult, Obstacles", kn: "ಆಯುಷ್ಯ, ರಹಸ್ಯ, ಪಿತ್ರಾರ್ಜಿತ ಆಸ್ತಿ, ಅಡೆತಡೆ", te: "ఆయుష్షు, రహస్య విద్యలు, వారసత్వం, ఆటంకాలు" } },
  { house: 9, name: { en: "9th · Bhagya Bhava", kn: "೯. ಭಾಗ್ಯ / ಧರ್ಮ ಭಾವ", te: "9. భాగ్య / ధర్మ భావం" }, karaka: "Jupiter", significations: { en: "Fortune, Dharma, Father, Guru, Higher Learning, Long Travel", kn: "ಭಾಗ್ಯ, ಧರ್ಮ, ಗುರು, ತಂದೆ, ಉನ್ನತ ವಿದ್ಯೆ", te: "భాగ్యం, ధర్మం, గురువు, తండ్రి, ఉన్నత విద్య" } },
  { house: 10, name: { en: "10th · Karma Bhava", kn: "೧೦. ಕರ್ಮ ಭಾವ", te: "10. కర్మ భావం" }, karaka: "Saturn", significations: { en: "Career, Profession, Status, Authority, Deeds", kn: "ವೃತ್ತಿ, ಕರ್ಮ, ಪದವಿ, ಗೌರವ, ಅಧಿಕಾರ", te: "వృత్తి, కర్మ, పదవి, గౌరవం, అధికారం" } },
  { house: 11, name: { en: "11th · Labha Bhava", kn: "೧೧. ಲಾಭ ಭಾವ", te: "11. లాభ భావం" }, karaka: "Jupiter", significations: { en: "Gains, Income, Elder Siblings, Friends, Fulfillment of Desires", kn: "ಲಾಭ, ಆದಾಯ, ಹಿರಿಯ ಸಹೋದರರು, ಮಿತ್ರರು", te: "లాభం, ఆదాయం, అన్నలు/అక్కలు, మిత్రులు" } },
  { house: 12, name: { en: "12th · Vyaya Bhava", kn: "೧೨. ವ್ಯಯ / ಮೋಕ್ಷ ಭಾವ", te: "12. వ్యయ / మోక్ష భావం" }, karaka: "Saturn", significations: { en: "Expenses, Losses, Foreign Lands, Sleep, Moksha (Liberation)", kn: "ಖರ್ಚು, ವಿದೇಶವಾಸ, ನಿದ್ರೆ, ಮೋಕ್ಷ", te: "ఖర్చులు, విదేశీయానం, నిద్ర, మోక్షం" } },
];

export interface BhavaGroupDef {
  key: string;
  label: LocalizedText;
  houses: number[];
  description: LocalizedText;
}

export const BHAVA_GROUPS: readonly BhavaGroupDef[] = [
  {
    key: "kendra",
    label: { en: "Kendra (1, 4, 7, 10)", kn: "ಕೇಂದ್ರ (1, 4, 7, 10)", te: "కేంద్రాలు (1, 4, 7, 10)" },
    houses: [1, 4, 7, 10],
    description: {
      en: "Pillars of the chart (Vishnu Sthana) — give strength and stability.",
      kn: "ವಿಷ್ಣು ಸ್ಥಾನಗಳು — ಜಾತಕಕ್ಕೆ ಸ್ಥಿರತೆ ಮತ್ತು ಬಲ ನೀಡುತ್ತವೆ.",
      te: "విష్ణు స్థానాలు — జాతకానికి బలం మరియు స్థిరత్వాన్ని ఇస్తాయి.",
    },
  },
  {
    key: "trikona",
    label: { en: "Trikona (1, 5, 9)", kn: "ತ್ರಿಕೋಣ (1, 5, 9)", te: "త్రికోణాలు (1, 5, 9)" },
    houses: [1, 5, 9],
    description: {
      en: "Auspicious Dharma houses (Lakshmi Sthana) — fortune, intellect, grace.",
      kn: "ಲಕ್ಷ್ಮೀ ಸ್ಥಾನಗಳು — ಭಾಗ್ಯ, ಧರ್ಮ ಮತ್ತು ಶುಭಫಲ ನೀಡುತ್ತವೆ.",
      te: "లక్ష్మీ స్థానాలు — భాగ్యం, ధర్మం, శుభ ఫలితాలను ఇస్తాయి.",
    },
  },
  {
    key: "upachaya",
    label: { en: "Upachaya (3, 6, 10, 11)", kn: "ಉಪಚಯ (3, 6, 10, 11)", te: "ఉపచయ స్థానాలు (3, 6, 10, 11)" },
    houses: [3, 6, 10, 11],
    description: {
      en: "Houses of growth over time — Paapa Grahas often perform well here.",
      kn: "ಬೆಳವಣಿಗೆಯ ಸ್ಥಾನಗಳು — ಪಾಪಗ್ರಹಗಳು ಇಲ್ಲಿ ಉತ್ತಮ ಫಲ ನೀಡುತ್ತವೆ.",
      te: "అభివృద్ధి స్థానాలు — కాలక్రమేణా వృద్ధిని ఇస్తాయి.",
    },
  },
  {
    key: "dusthana",
    label: { en: "Dusthana (6, 8, 12)", kn: "ದುಸ್ಥಾನ (6, 8, 12)", te: "దుస్థానాలు (6, 8, 12)" },
    houses: [6, 8, 12],
    description: {
      en: "Difficult houses (Trik) — struggles, debts, transformation, expenses.",
      kn: "ತ್ರಿಕ ಸ್ಥಾನಗಳು — ಕಷ್ಟ, ರೋಗ, ಸಾಲ ಮತ್ತು ಖರ್ಚುಗಳನ್ನು ಸೂಚಿಸುತ್ತವೆ.",
      te: "త్రిక స్థానాలు — కష్టాలు, రోగాలు, అప్పులు, ఖర్చులను సూచిస్తాయి.",
    },
  },
  {
    key: "maraka",
    label: { en: "Maraka (2, 7)", kn: "ಮಾರಕ (2, 7)", te: "మారక స్థానాలు (2, 7)" },
    houses: [2, 7],
    description: {
      en: "Houses 2 and 7 (12th from 3rd and 8th longevity houses).",
      kn: "ಆಯುಷ್ಯ ಸ್ಥಾನಗಳ ವ್ಯಯ ಸ್ಥಾನಗಳಾದ 2 ಮತ್ತು 7ನೇ ಭಾವಗಳು.",
      te: "ఆయుష్షు స్థానాలకు వ్యయ స్థానాలైన 2 మరియు 7వ భావాలు.",
    },
  },
  {
    key: "panapara",
    label: { en: "Panapara (2, 5, 8, 11)", kn: "ಪಣಪರ (2, 5, 8, 11)", te: "పణపర స్థానాలు (2, 5, 8, 11)" },
    houses: [2, 5, 8, 11],
    description: {
      en: "Succedent houses immediately following the Kendras.",
      kn: "ಕೇಂದ್ರಗಳ ನಂತರ ಬರುವ ಭಾವಗಳು.",
      te: "కేంద్రాల తర్వాత వచ్చే భావాలు.",
    },
  },
  {
    key: "apoklima",
    label: { en: "Apoklima (3, 6, 9, 12)", kn: "ಆಪೋಕ್ಲಿಮ (3, 6, 9, 12)", te: "ఆపోక్లిమ స్థానాలు (3, 6, 9, 12)" },
    houses: [3, 6, 9, 12],
    description: {
      en: "Cadent houses preceding the Kendras.",
      kn: "ಕೇಂದ್ರಗಳ ಹಿಂದೆ ಬರುವ ಭಾವಗಳು.",
      te: "కేంద్రాల ముందు వచ్చే భావాలు.",
    },
  },
];

export function getNaturalMaitri(a: GrahaId, b: GrahaId): MaitriRelation {
  if (a === b) return "friend";
  const info = GRAHA_FUNDAMENTALS.find((g) => g.id === a);
  if (!info) return "neutral";
  if (info.friends.includes(b)) return "friend";
  if (info.enemies.includes(b)) return "enemy";
  return "neutral";
}

export function computePanchadhaMaitri(a: GrahaId, b: GrahaId, rashiA: number, rashiB: number): {
  natural: MaitriRelation;
  distance: number;
  tatkalika: "friend" | "enemy";
  panchadha: PanchadhaRelation;
} {
  const natural = getNaturalMaitri(a, b);
  const distance = ((rashiB - rashiA + 12) % 12) + 1;
  const tatkalika: "friend" | "enemy" = [2, 3, 4, 10, 11, 12].includes(distance) ? "friend" : "enemy";

  let panchadha: PanchadhaRelation = "sama";
  if (natural === "friend" && tatkalika === "friend") panchadha = "adhimitra";
  else if ((natural === "friend" && tatkalika === "enemy") || (natural === "enemy" && tatkalika === "friend")) panchadha = "sama";
  else if (natural === "neutral" && tatkalika === "friend") panchadha = "mitra";
  else if (natural === "neutral" && tatkalika === "enemy") panchadha = "shatru";
  else if (natural === "enemy" && tatkalika === "enemy") panchadha = "adhishatru";

  return { natural, distance, tatkalika, panchadha };
}

export interface QuizQuestion {
  q: LocalizedText;
  a: LocalizedText;
}

export const FUNDAMENTALS_QUIZ: readonly QuizQuestion[] = [
  {
    q: { en: "Which Rashi is Guru exalted in, and at what degree?", kn: "ಗುರು ಯಾವ ರಾಶಿಯಲ್ಲಿ ಮತ್ತು ಎಷ್ಟು ಡಿಗ್ರಿಯಲ್ಲಿ ಉಚ್ಚನಾಗುತ್ತಾನೆ?", te: "గురుడు ఏ రాశిలో మరియు ఎన్ని డిగ్రీలలో ఉచ్చస్థితిని పొందుతాడు?" },
    a: { en: "Karkataka at 5°", kn: "ಕರ್ಕಾಟಕ ರಾಶಿಯಲ್ಲಿ 5°", te: "కర్కాటక రాశిలో 5°" },
  },
  {
    q: { en: "Which houses are called Kendra (Vishnu Sthana)?", kn: "ಕೇಂದ್ರ ಸ್ಥಾನಗಳು ಯಾವುವು?", te: "కేంద్ర స్థానాలు (విష్ణు స్థానాలు) ఏవి?" },
    a: { en: "Houses 1, 4, 7, and 10", kn: "1, 4, 7, ಮತ್ತು 10ನೇ ಭಾವಗಳು", te: "1, 4, 7, మరియు 10వ భావాలు" },
  },
  {
    q: { en: "Which Grahas have special aspects beyond the 7th house?", kn: "7ನೇ ದೃಷ್ಟಿಯ ಜೊತೆಗೆ ವಿಶೇಷ ದೃಷ್ಟಿ ಹೊಂದಿರುವ ಗ್ರಹಗಳು ಯಾವುವು?", te: "7వ దృష్టితో పాటు ప్రత్యేక దృష్టులు కలిగిన గ్రహాలు ఏవి?" },
    a: { en: "Kuja (4, 8), Guru (5, 9), Shani (3, 10)", kn: "ಕುಜ (4, 8), ಗುರು (5, 9), ಶನಿ (3, 10)", te: "కుజుడు (4, 8), గురుడు (5, 9), శని (3, 10)" },
  },
  {
    q: { en: "In Tatkalika Maitri, which house positions from a Graha are friends?", kn: "ತಾತ್ಕಾಲಿಕ ಮೈತ್ರಿಯಲ್ಲಿ ಯಾವ ಸ್ಥಾನಗಳಲ್ಲಿರುವ ಗ್ರಹಗಳು ಮಿತ್ರರಾಗುತ್ತಾರೆ?", te: "తాత్కాలిక మైత్రిలో ఏ స్థానాలలో ఉన్న గ్రహాలు మిత్రులవుతారు?" },
    a: { en: "2, 3, 4, 10, 11, and 12 from the Graha", kn: "2, 3, 4, 10, 11, ಮತ್ತು 12ನೇ ಸ್ಥಾನಗಳು", te: "2, 3, 4, 10, 11, మరియు 12వ స్థానాలు" },
  },
  {
    q: { en: "Which two Grahas never become retrograde (Vakra)?", kn: "ಯಾವ ಎರಡು ಗ್ರಹಗಳು ಎಂದಿಗೂ ವಕ್ರವಾಗುವುದಿಲ್ಲ?", te: "ఏ రెండు గ్రహాలు ఎప్పటికీ వక్రగతి పొందవు?" },
    a: { en: "Surya and Chandra (Rahu & Ketu are always Vakra)", kn: "ಸೂರ್ಯ ಮತ್ತು ಚಂದ್ರ (ರಾಹು-ಕೇತು ಸದಾ ವಕ್ರ)", te: "సూర్యుడు మరియు చంద్రుడు (రాహు-కేతువులు ఎప్పుడూ వక్రం)" },
  },
  {
    q: { en: "Which houses are called Dusthana (Trik Sthana)?", kn: "ದುಸ್ಥಾನ (ತ್ರಿಕ ಸ್ಥಾನ) ಭಾವಗಳು ಯಾವುವು?", te: "దుస్థానాలు (త్రిక స్థానాలు) ఏవి?" },
    a: { en: "Houses 6, 8, and 12", kn: "6, 8, ಮತ್ತು 12ನೇ ಭಾವಗಳು", te: "6, 8, మరియు 12వ భావాలు" },
  },
];
