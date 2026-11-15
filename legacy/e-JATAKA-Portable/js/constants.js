// =========================================================================
// e-JATAKA Astro Suite - Shared Constants & Tables
// =========================================================================

// City Directory (Clean English Labels with Lat/Lon/Alt/TZ)
export const CITIES = {
  hyderabad: { name: "Hyderabad", lat: 17.3850, lon: 78.4867, alt: 542, tz: 5.5, label: "Hyderabad (17.385°N, 78.487°E)" },
  amaravati: { name: "Amaravati", lat: 16.5131, lon: 80.5165, alt: 25, tz: 5.5, label: "Amaravati (16.513°N, 80.517°E)" },
  vijayawada: { name: "Vijayawada", lat: 16.5062, lon: 80.6480, alt: 20, tz: 5.5, label: "Vijayawada (16.506°N, 80.648°E)" },
  visakhapatnam: { name: "Visakhapatnam", lat: 17.6868, lon: 83.2185, alt: 45, tz: 5.5, label: "Visakhapatnam (17.687°N, 83.219°E)" },
  rajahmundry: { name: "Rajahmundry", lat: 17.0005, lon: 81.8040, alt: 14, tz: 5.5, label: "Rajahmundry (17.001°N, 81.804°E)" },
  guntur: { name: "Guntur", lat: 16.3067, lon: 80.4365, alt: 33, tz: 5.5, label: "Guntur (16.307°N, 80.437°E)" },
  tirupati: { name: "Tirupati", lat: 13.6288, lon: 79.4192, alt: 161, tz: 5.5, label: "Tirupati (13.629°N, 79.419°E)" },
  kakinada: { name: "Kakinada", lat: 16.9891, lon: 82.2475, alt: 2, tz: 5.5, label: "Kakinada (16.989°N, 82.248°E)" },
  nellore: { name: "Nellore", lat: 14.4426, lon: 79.9865, alt: 18, tz: 5.5, label: "Nellore (14.443°N, 79.987°E)" },
  kurnool: { name: "Kurnool", lat: 15.8281, lon: 78.0373, alt: 273, tz: 5.5, label: "Kurnool (15.828°N, 78.037°E)" },
  kadapa: { name: "Kadapa", lat: 14.4673, lon: 78.8242, alt: 138, tz: 5.5, label: "Kadapa (14.467°N, 78.824°E)" },
  anantapur: { name: "Anantapur", lat: 14.6819, lon: 77.6006, alt: 335, tz: 5.5, label: "Anantapur (14.682°N, 77.601°E)" },
  warangal: { name: "Warangal", lat: 17.9689, lon: 79.5941, alt: 302, tz: 5.5, label: "Warangal (17.969°N, 79.594°E)" },
  karimnagar: { name: "Karimnagar", lat: 18.4386, lon: 79.1288, alt: 265, tz: 5.5, label: "Karimnagar (18.439°N, 79.129°E)" },
  nizamabad: { name: "Nizamabad", lat: 18.6725, lon: 78.0941, alt: 395, tz: 5.5, label: "Nizamabad (18.673°N, 78.094°E)" },
  bengaluru: { name: "Bengaluru", lat: 12.9716, lon: 77.5946, alt: 920, tz: 5.5, label: "Bengaluru (12.972°N, 77.595°E)" },
  chennai: { name: "Chennai", lat: 13.0827, lon: 80.2707, alt: 6, tz: 5.5, label: "Chennai (13.083°N, 80.271°E)" },
  delhi: { name: "New Delhi", lat: 28.6139, lon: 77.2090, alt: 225, tz: 5.5, label: "New Delhi (28.614°N, 77.209°E)" },
  mumbai: { name: "Mumbai", lat: 19.0760, lon: 72.8777, alt: 14, tz: 5.5, label: "Mumbai (19.076°N, 72.878°E)" },
  pune: { name: "Pune", lat: 18.5204, lon: 73.8567, alt: 560, tz: 5.5, label: "Pune (18.520°N, 73.857°E)" },
  ahmedabad: { name: "Ahmedabad", lat: 23.0225, lon: 72.5714, alt: 53, tz: 5.5, label: "Ahmedabad (23.023°N, 72.571°E)" },
  kolkata: { name: "Kolkata", lat: 22.5726, lon: 88.3639, alt: 9, tz: 5.5, label: "Kolkata (22.573°N, 88.364°E)" },
  ayodhya: { name: "Ayodhya", lat: 26.7922, lon: 82.1998, alt: 102, tz: 5.5, label: "Ayodhya (26.792°N, 82.200°E)" },
  varanasi: { name: "Varanasi", lat: 25.3176, lon: 82.9739, alt: 81, tz: 5.5, label: "Varanasi (25.318°N, 82.974°E)" },
  london: { name: "London", lat: 51.5074, lon: -0.1278, alt: 15, tz: 0.0, label: "London (51.507°N, 0.128°W)" },
  newyork: { name: "New York", lat: 40.7128, lon: -74.0060, alt: 10, tz: -5.0, label: "New York (40.713°N, 74.006°W)" },
  dallas: { name: "Dallas", lat: 32.7767, lon: -96.7970, alt: 131, tz: -6.0, label: "Dallas (32.777°N, 96.797°W)" },
  dubai: { name: "Dubai", lat: 25.2048, lon: 55.2708, alt: 5, tz: 4.0, label: "Dubai (25.205°N, 55.271°E)" },
  singapore: { name: "Singapore", lat: 1.3521, lon: 103.8198, alt: 15, tz: 8.0, label: "Singapore (1.352°N, 103.820°E)" }
};

// 12 Zodiac Signs (Rasis) - English only
export const RASIS = [
  { id: 0, name: "Aries", lord: "Mars" },
  { id: 1, name: "Taurus", lord: "Venus" },
  { id: 2, name: "Gemini", lord: "Mercury" },
  { id: 3, name: "Cancer", lord: "Moon" },
  { id: 4, name: "Leo", lord: "Sun" },
  { id: 5, name: "Virgo", lord: "Mercury" },
  { id: 6, name: "Libra", lord: "Venus" },
  { id: 7, name: "Scorpio", lord: "Mars" },
  { id: 8, name: "Sagittarius", lord: "Jupiter" },
  { id: 9, name: "Capricorn", lord: "Saturn" },
  { id: 10, name: "Aquarius", lord: "Saturn" },
  { id: 11, name: "Pisces", lord: "Jupiter" }
];

// Standard 2-Letter Planet Abbreviations (Clean & prominent)
export const PLANET_ABBR = {
  sun: "Su",
  moon: "Mo",
  mars: "Ma",
  mercury: "Me",
  jupiter: "Ju",
  venus: "Ve",
  saturn: "Sa",
  rahu: "Ra",
  ketu: "Ke",
  ascendant: "Asc"
};

export const PLANET_SHORT_NAMES = {
  Sun: "Su", Moon: "Mo", Mars: "Ma", Mercury: "Me", Jupiter: "Ju",
  Venus: "Ve", Saturn: "Sa", Rahu: "Ra", Ketu: "Ke", Ascendant: "Asc", Asc: "Asc",
  sun: "Su", moon: "Mo", mars: "Ma", mercury: "Me", jupiter: "Ju",
  venus: "Ve", saturn: "Sa", rahu: "Ra", ketu: "Ke"
};

// 27 Nakshatras & Vimshottari Lords
export const NAKSHATRAS = [
  { name: "Ashwini", lord: "Ketu", span: 7 },
  { name: "Bharani", lord: "Venus", span: 20 },
  { name: "Krittika", lord: "Sun", span: 6 },
  { name: "Rohini", lord: "Moon", span: 10 },
  { name: "Mrigashira", lord: "Mars", span: 7 },
  { name: "Ardra", lord: "Rahu", span: 18 },
  { name: "Punarvasu", lord: "Jupiter", span: 16 },
  { name: "Pushya", lord: "Saturn", span: 19 },
  { name: "Ashlesha", lord: "Mercury", span: 17 },
  { name: "Magha", lord: "Ketu", span: 7 },
  { name: "Purva Phalguni", lord: "Venus", span: 20 },
  { name: "Uttara Phalguni", lord: "Sun", span: 6 },
  { name: "Hasta", lord: "Moon", span: 10 },
  { name: "Chitra", lord: "Mars", span: 7 },
  { name: "Swati", lord: "Rahu", span: 18 },
  { name: "Vishakha", lord: "Jupiter", span: 16 },
  { name: "Anuradha", lord: "Saturn", span: 19 },
  { name: "Jyeshtha", lord: "Mercury", span: 17 },
  { name: "Moola", lord: "Ketu", span: 7 },
  { name: "Purva Ashadha", lord: "Venus", span: 20 },
  { name: "Uttara Ashadha", lord: "Sun", span: 6 },
  { name: "Shravana", lord: "Moon", span: 10 },
  { name: "Dhanishta", lord: "Mars", span: 7 },
  { name: "Shatabhisha", lord: "Rahu", span: 18 },
  { name: "Purva Bhadrapada", lord: "Jupiter", span: 16 },
  { name: "Uttara Bhadrapada", lord: "Saturn", span: 19 },
  { name: "Revati", lord: "Mercury", span: 17 }
];

export const DASHA_SEQUENCE = [
  { lord: "Ketu", years: 7 },
  { lord: "Venus", years: 20 },
  { lord: "Sun", years: 6 },
  { lord: "Moon", years: 10 },
  { lord: "Mars", years: 7 },
  { lord: "Rahu", years: 18 },
  { lord: "Jupiter", years: 16 },
  { lord: "Saturn", years: 19 },
  { lord: "Mercury", years: 17 }
];

// Ashtakuta Nakshatra definitions
export const AK_NAKSHATRAS = [
  { name: "Ashwini", lord: "Ketu" },
  { name: "Bharani", lord: "Venus" },
  { name: "Krittika", lord: "Sun" },
  { name: "Rohini", lord: "Moon" },
  { name: "Mrigashira", lord: "Mars" },
  { name: "Ardra", lord: "Rahu" },
  { name: "Punarvasu", lord: "Jupiter" },
  { name: "Pushya", lord: "Saturn" },
  { name: "Ashlesha", lord: "Mercury" },
  { name: "Magha", lord: "Ketu" },
  { name: "Purva Phalguni", lord: "Venus" },
  { name: "Uttara Phalguni", lord: "Sun" },
  { name: "Hasta", lord: "Moon" },
  { name: "Chitra", lord: "Mars" },
  { name: "Swati", lord: "Rahu" },
  { name: "Vishakha", lord: "Jupiter" },
  { name: "Anuradha", lord: "Saturn" },
  { name: "Jyeshtha", lord: "Mercury" },
  { name: "Moola", lord: "Ketu" },
  { name: "Purva Ashadha", lord: "Venus" },
  { name: "Uttara Ashadha", lord: "Sun" },
  { name: "Shravana", lord: "Moon" },
  { name: "Dhanishta", lord: "Mars" },
  { name: "Shatabhisha", lord: "Rahu" },
  { name: "Purva Bhadrapada", lord: "Jupiter" },
  { name: "Uttara Bhadrapada", lord: "Saturn" },
  { name: "Revati", lord: "Mercury" }
];

export const AK_RASIS = [
  { name: "Aries", sanskrit: "Mesha", lord: "Mars", varnaVal: 3, vashya: "Chatushpada" },
  { name: "Taurus", sanskrit: "Vrishabha", lord: "Venus", varnaVal: 2, vashya: "Chatushpada" },
  { name: "Gemini", sanskrit: "Mithuna", lord: "Mercury", varnaVal: 1, vashya: "Manava" },
  { name: "Cancer", sanskrit: "Karkataka", lord: "Moon", varnaVal: 4, vashya: "Jalachara" },
  { name: "Leo", sanskrit: "Simha", lord: "Sun", varnaVal: 3, vashya: "Vanachara" },
  { name: "Virgo", sanskrit: "Kanya", lord: "Mercury", varnaVal: 2, vashya: "Manava" },
  { name: "Libra", sanskrit: "Tula", lord: "Venus", varnaVal: 1, vashya: "Manava" },
  { name: "Scorpio", sanskrit: "Vrishchika", lord: "Mars", varnaVal: 4, vashya: "Keeta" },
  { name: "Sagittarius", sanskrit: "Dhanus", lord: "Jupiter", varnaVal: 3, vashya: "Manava" },
  { name: "Capricorn", sanskrit: "Makara", lord: "Saturn", varnaVal: 2, vashya: "Chatushpada" },
  { name: "Aquarius", sanskrit: "Kumbha", lord: "Saturn", varnaVal: 1, vashya: "Manava" },
  { name: "Pisces", sanskrit: "Meena", lord: "Jupiter", varnaVal: 4, vashya: "Jalachara" }
];

export const NAK_NADI = [
  0, 1, 2, 2, 1, 0,
  0, 1, 2, 2, 1, 0,
  0, 1, 2, 2, 1, 0,
  0, 1, 2, 2, 1, 0,
  0, 1, 2
];
export const NADI_NAMES = ["Aadi (Vata)", "Madhya (Pitta)", "Antya (Kapha)"];

export const NAK_GANA = [
  0, 1, 2, 1, 0, 1,
  0, 0, 2, 2, 1, 1,
  0, 2, 0, 2, 0, 2,
  2, 1, 1, 0, 2, 2,
  1, 1, 0
];
export const GANA_NAMES = ["Deva", "Manushya", "Rakshasa"];

export const YONI_NAMES = [
  "Horse (Ashwa)", "Elephant (Gaja)", "Sheep (Mesha)", "Serpent (Sarpa)",
  "Dog (Shwana)", "Cat (Marjara)", "Rat (Mushika)", "Cow (Gau)",
  "Buffalo (Mahisha)", "Tiger (Vyaghra)", "Deer (Mriga)", "Monkey (Vanara)",
  "Mongoose (Nakula)", "Lion (Simha)"
];
export const NAK_YONI = [
  0, 1, 2, 3, 3, 4,
  5, 2, 5, 6, 6, 7,
  8, 9, 8, 9, 10, 10,
  4, 11, 12, 11, 13, 0,
  13, 7, 1
];
export const SWORN_ENEMY_PAIRS = [
  [0, 8],  // Horse vs Buffalo
  [1, 13], // Elephant vs Lion
  [2, 11], // Sheep vs Monkey
  [3, 12], // Snake vs Mongoose
  [4, 10], // Dog vs Deer
  [5, 6],  // Cat vs Rat
  [7, 9]   // Cow vs Tiger
];

// -------------------------------------------------------------------------
// Classical Ashtakuta Compatibility Matrices
// -------------------------------------------------------------------------

/**
 * Classical 14x14 Yoni Kuta Compatibility Matrix (0 to 4 points)
 * Primary Reference: Dr. B. V. Raman's "Muhurtha (Electional Astrology)",
 * Chapter XI, Table 2 ("Compatibility between Yoni animals").
 * Classical Sanskrit Reference: "Muhurtha Chintamani" (Vivaha Prakarana, Slokas 21, 25-26).
 *
 * Rows: Groom Yoni (0..13)
 * Columns: Bride Yoni (0..13)
 * 0: Horse (Ashwa), 1: Elephant (Gaja), 2: Sheep (Mesha), 3: Serpent (Sarpa),
 * 4: Dog (Shwana), 5: Cat (Marjara), 6: Rat (Mushika), 7: Cow (Gau),
 * 8: Buffalo (Mahisha), 9: Tiger (Vyaghra), 10: Deer (Mriga), 11: Monkey (Vanara),
 * 12: Mongoose (Nakula), 13: Lion (Simha)
 */
export const YONI_COMPATIBILITY_MATRIX = [
  // Ho  El  Sh  Se  Do  Ca  Ra  Co  Bu  Ti  De  Mo  Mg  Li
  [  4,  2,  2,  3,  2,  2,  2,  1,  0,  1,  3,  3,  2,  1 ], // 0: Horse
  [  2,  4,  3,  3,  2,  2,  2,  2,  3,  1,  2,  3,  2,  0 ], // 1: Elephant
  [  2,  3,  4,  2,  1,  2,  1,  3,  3,  1,  2,  0,  3,  1 ], // 2: Sheep
  [  3,  3,  2,  4,  2,  1,  1,  1,  1,  2,  2,  2,  0,  2 ], // 3: Serpent
  [  2,  2,  1,  2,  4,  2,  1,  2,  2,  1,  0,  2,  1,  1 ], // 4: Dog
  [  2,  2,  2,  1,  2,  4,  0,  2,  2,  2,  2,  1,  2,  2 ], // 5: Cat
  [  2,  2,  1,  1,  1,  0,  4,  2,  2,  2,  2,  2,  2,  2 ], // 6: Rat
  [  1,  2,  3,  1,  2,  2,  2,  4,  3,  0,  2,  2,  2,  2 ], // 7: Cow
  [  0,  3,  3,  1,  2,  2,  2,  3,  4,  2,  2,  2,  2,  2 ], // 8: Buffalo
  [  1,  1,  1,  2,  1,  2,  2,  0,  2,  4,  2,  2,  2,  2 ], // 9: Tiger
  [  3,  2,  2,  2,  0,  2,  2,  2,  2,  2,  4,  3,  2,  2 ], // 10: Deer
  [  3,  3,  0,  2,  2,  1,  2,  2,  2,  2,  3,  4,  2,  2 ], // 11: Monkey
  [  2,  2,  3,  0,  1,  2,  2,  2,  2,  2,  2,  2,  4,  2 ], // 12: Mongoose
  [  1,  0,  1,  2,  1,  2,  2,  2,  2,  2,  2,  2,  2,  4 ]  // 13: Lion
];

/**
 * Classical Vashya Amenability Map (Sign-Specific Amenability - Variant A)
 * Reference: "Muhurtha Chintamani" (Vivaha Prakarana, Sloka 23)
 * and Dr. B. V. Raman's "Muhurtha", Chapter XI, Section 8 (Vasya Kuta).
 * Key: Controlling Rasi Index (0..11) -> Value: Array of signs that are Vashya (amenable/submissive) to it.
 *
 * 0: Mesha (Aries), 1: Vrishabha (Taurus), 2: Mithuna (Gemini), 3: Karkataka (Cancer),
 * 4: Simha (Leo), 5: Kanya (Virgo), 6: Tula (Libra), 7: Vrishchika (Scorpio),
 * 8: Dhanus (Sagittarius), 9: Makara (Capricorn), 10: Kumbha (Aquarius), 11: Meena (Pisces)
 */
export const VASHYA_MAP = {
  0: [4, 7],     // Mesha controls Simha (4), Vrishchika (7)
  1: [3, 6],     // Vrishabha controls Karkataka (3), Tula (6)
  2: [5],        // Mithuna controls Kanya (5)
  3: [7, 8],     // Karkataka controls Vrishchika (7), Dhanus (8)
  4: [6],        // Simha controls Tula (6)
  5: [2, 11],    // Kanya controls Mithuna (2), Meena (11)
  6: [9, 5],     // Tula controls Makara (9), Kanya (5)
  7: [3],        // Vrishchika controls Karkataka (3)
  8: [11],       // Dhanus controls Meena (11)
  9: [0, 10],    // Makara controls Mesha (0), Kumbha (10)
  10: [0],       // Kumbha controls Mesha (0)
  11: [9]        // Meena controls Makara (9)
};

/**
 * Classical 3x3 Gana Kuta Compatibility Matrix (0 to 6 points)
 * Reference: "Muhurtha Chintamani" (Vivaha Prakarana), "Kalaprakasika",
 * and Dr. B. V. Raman's "Muhurtha" (Chapter XI, Section 7 - Gana Kuta).
 * Rows: Groom Gana (0: Deva, 1: Manushya, 2: Rakshasa)
 * Columns: Bride Gana (0: Deva, 1: Manushya, 2: Rakshasa)
 */
export const GANA_COMPATIBILITY_MATRIX = [
  // Deva(0)  Manushya(1)  Rakshasa(2)
  [   6,          6,           0      ], // 0: Groom Deva
  [   5,          6,           0      ], // 1: Groom Manushya
  [   0,          0,           6      ]  // 2: Groom Rakshasa
];

export const GRAHA_FRIENDSHIP = {
  Sun: { Sun: 0, Moon: 1, Mars: 1, Mercury: 0, Jupiter: 1, Venus: -1, Saturn: -1 },
  Moon: { Sun: 1, Moon: 0, Mars: 0, Mercury: 1, Jupiter: 0, Venus: 0, Saturn: 0 },
  Mars: { Sun: 1, Moon: 1, Mars: 0, Mercury: -1, Jupiter: 1, Venus: 0, Saturn: 0 },
  Mercury: { Sun: 1, Moon: -1, Mars: 0, Mercury: 0, Jupiter: 0, Venus: 1, Saturn: 0 },
  Jupiter: { Sun: 1, Moon: 1, Mars: 1, Mercury: -1, Jupiter: 0, Venus: -1, Saturn: 0 },
  Venus: { Sun: -1, Moon: -1, Mars: 0, Mercury: 1, Jupiter: 0, Venus: 0, Saturn: 1 },
  Saturn: { Sun: -1, Moon: -1, Mars: -1, Mercury: 1, Jupiter: 0, Venus: 1, Saturn: 0 }
};

// Authoritative 108 Nakshatra Pada Amsha Nadi Table (from amsha_nadi.txt)
// 27 Nakshatras in standard Vedic order (0: Ashwini .. 26: Revati), each with 4 Padas (index 0..3)
export const AMSHA_NADI_TABLE = [
  ["Aadhi", "Madhya", "Anthya", "Anthya"],   // 0: Ashwini
  ["Madhya", "Aadhi", "Aadhi", "Madhya"],   // 1: Bharani
  ["Anthya", "Anthya", "Madhya", "Aadhi"],   // 2: Krittika
  ["Aadhi", "Madhya", "Anthya", "Anthya"],   // 3: Rohini
  ["Madhya", "Aadhi", "Aadhi", "Madhya"],   // 4: Mrigashira
  ["Anthya", "Anthya", "Madhya", "Aadhi"],   // 5: Ardra
  ["Aadhi", "Madhya", "Anthya", "Anthya"],   // 6: Punarvasu
  ["Madhya", "Aadhi", "Aadhi", "Madhya"],   // 7: Pushya
  ["Anthya", "Anthya", "Madhya", "Aadhi"],   // 8: Ashlesha
  ["Aadhi", "Madhya", "Anthya", "Anthya"],   // 9: Magha
  ["Madhya", "Aadhi", "Aadhi", "Madhya"],   // 10: Purva Phalguni
  ["Anthya", "Anthya", "Madhya", "Aadhi"],   // 11: Uttara Phalguni
  ["Aadhi", "Madhya", "Anthya", "Anthya"],   // 12: Hasta
  ["Madhya", "Aadhi", "Aadhi", "Madhya"],   // 13: Chitra
  ["Anthya", "Anthya", "Madhya", "Aadhi"],   // 14: Swati
  ["Aadhi", "Madhya", "Anthya", "Anthya"],   // 15: Vishakha
  ["Madhya", "Aadhi", "Aadhi", "Madhya"],   // 16: Anuradha
  ["Anthya", "Anthya", "Madhya", "Aadhi"],   // 17: Jyeshtha
  ["Aadhi", "Madhya", "Anthya", "Anthya"],   // 18: Moola / Mula
  ["Madhya", "Aadhi", "Aadhi", "Madhya"],   // 19: Purva Ashadha
  ["Anthya", "Anthya", "Madhya", "Aadhi"],   // 20: Uttara Ashadha
  ["Aadhi", "Madhya", "Anthya", "Anthya"],   // 21: Shravana
  ["Madhya", "Aadhi", "Aadhi", "Madhya"],   // 22: Dhanishta
  ["Anthya", "Anthya", "Madhya", "Aadhi"],   // 23: Shatabhisha
  ["Aadhi", "Madhya", "Anthya", "Anthya"],   // 24: Purva Bhadrapada
  ["Madhya", "Aadhi", "Aadhi", "Madhya"],   // 25: Uttara Bhadrapada
  ["Anthya", "Anthya", "Madhya", "Aadhi"]    // 26: Revati
];

export const SAMVATSARAS = [
  "Prabhava", "Vibhava", "Shukla", "Pramodoota", "Prajotpatti",
  "Angirasa", "Srimukha", "Bhava", "Yuva", "Dhata",
  "Ishwara", "Bahudhanya", "Pramathi", "Vikrama", "Vrusha",
  "Chitrabhanu", "Svabhanu", "Tarana", "Parthiva", "Vyaya",
  "Sarvajittu", "Sarvadhari", "Virodhi", "Vikruti", "Khara",
  "Nandana", "Vijaya", "Jaya", "Manmatha", "Durmukhi",
  "Hevalambi", "Vilambi", "Vikari", "Sharvari", "Plava",
  "Shubhakrutu", "Shobhakrutu", "Krodhi", "Viswavasu", "Parabhava",
  "Plavanga", "Keelaka", "Saumya", "Sadharana", "Virodhikrutu",
  "Paridhavi", "Pramadicha", "Ananda", "Rakshasa", "Nala",
  "Pingala", "Kalayukti", "Siddharthi", "Raudri", "Durmati",
  "Dundubhi", "Rudhirodgari", "Raktakshi", "Krodhana", "Akshaya"
];

export const TELUGU_TITHIS = [
  "",
  "Shukla Pratipat", "Shukla Dvitiya", "Shukla Tritiya", "Shukla Chaturthi",
  "Shukla Panchami", "Shukla Shashthi", "Shukla Saptami", "Shukla Ashtami",
  "Shukla Navami", "Shukla Dashami", "Shukla Ekadashi", "Shukla Dvadashi",
  "Shukla Trayodashi", "Shukla Chaturdashi", "Purnima",
  "Krishna Pratipat", "Krishna Dvitiya", "Krishna Tritiya", "Krishna Chaturthi",
  "Krishna Panchami", "Krishna Shashthi", "Krishna Saptami", "Krishna Ashtami",
  "Krishna Navami", "Krishna Dashami", "Krishna Ekadashi", "Krishna Dvadashi",
  "Krishna Trayodashi", "Krishna Chaturdashi", "Amavasya"
];

export const TELUGU_NAKSHATRAS = [
  "", "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira",
  "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha",
  "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra",
  "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Moola",
  "Purvashadha", "Uttarashadha", "Shravana", "Dhanishta",
  "Shatabhisha", "Purvabhadra", "Uttarabhadra", "Revati"
];

export const TELUGU_YOGAS = [
  "", "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana",
  "Atiganda", "Sukarma", "Dhriti", "Shoola", "Ganda",
  "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra",
  "Siddhi", "Vyatipata", "Variyan", "Parigha", "Shiva",
  "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma",
  "Indra", "Vaidhriti"
];

export const TELUGU_KARANAS = [
  "", "Bava", "Balava", "Kaulava", "Taitila", "Garaja",
  "Vanija", "Vishti", "Shakuni", "Chatushpada",
  "Naga", "Kimstughna"
];

export const TELUGU_VARAS = [
  { name: "Sunday (Ravivara)", lord: "Sun" },
  { name: "Monday (Somavara)", lord: "Moon" },
  { name: "Tuesday (Mangalavara)", lord: "Mars" },
  { name: "Wednesday (Budhavara)", lord: "Mercury" },
  { name: "Thursday (Guruvara)", lord: "Jupiter" },
  { name: "Friday (Shukravara)", lord: "Venus" },
  { name: "Saturday (Shanivara)", lord: "Saturn" }
];

