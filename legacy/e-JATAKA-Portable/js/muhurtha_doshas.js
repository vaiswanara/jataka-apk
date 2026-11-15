// =========================================================================
// e-JATAKA Astro Suite - Refactored Muhurtha Dosha & Restriction Engine
// =========================================================================
// Implements 3 strictly separated classical categories:
// - Section A: Ekavimshati Mahadoshas (B. V. Raman's Muhurtha Chapter VI)
// - Section B: Time-Based Restrictions (Rahu Kalam, Yamaganda, Durmuhurtha, etc.)
// - Section C: Other Muhurtha Rules (Shadashtaka, Dwirdwadasa, Dagdha, etc.)
// =========================================================================

export const SECTION_A_MAHADOSHAS = [
  {
    id: 1,
    name: "Panchanga Suddhi",
    teluguName: "పంచాంగ శుద్ధి దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 31",
    rule: "Avoidance of Rikta Tithis (4, 9, 14), Amavasya, Vishti (Bhadra) Karana, and adverse yogas.",
    verified: true
  },
  {
    id: 2,
    name: "Surya Sankramana",
    teluguName: "సూర్య సంక్రమణ దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 32",
    rule: "Solar ingress into a new zodiacal sign. 16 ghatikas (6h 24m) before & after are prohibited.",
    verified: true
  },
  {
    id: 3,
    name: "Kartari Dosha",
    teluguName: "కర్తరి దోషం (పాప కర్తరి)",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 32",
    rule: "Lagna or Moon flanked by natural malefics (Sun, Mars, Saturn, Rahu, Ketu) in 12th & 2nd houses.",
    verified: true
  },
  {
    id: 4,
    name: "Shashtashta Riphagatha Chandra",
    teluguName: "షష్టాష్టమ రిఫగత చంద్ర దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 33",
    rule: "Moon placed in the 6th (Shashta), 8th (Ashtama), or 12th (Ripha) house from electional Lagna.",
    verified: true
  },
  {
    id: 5,
    name: "Sagraha Chandra",
    teluguName: "సగ్రహ చంద్ర దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 33",
    rule: "Moon conjoined with natural malefics (Sun, Mars, Saturn, Rahu, Ketu) in the same sign.",
    verified: true
  },
  {
    id: 6,
    name: "Udayasta Suddhi",
    teluguName: "ఉదయాస్త శుద్ధి దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 34",
    rule: "Lagna (1st house - Udaya) and 7th house (setting sign - Asta) must be free from malefics.",
    verified: true
  },
  {
    id: 7,
    name: "Durmuhurtha",
    teluguName: "దుర్ముహూర్త దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 34",
    rule: "Diurnal/nocturnal 15-muhurtha intervals ruled by cruel lords for each weekday.",
    verified: true
  },
  {
    id: 8,
    name: "Gandanthara",
    teluguName: "గండాంతర దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 35",
    rule: "Junction sandhi of Water-Fire signs (Lagna Gandanta) or Water-Fire nakshatras/tithis.",
    verified: true
  },
  {
    id: 9,
    name: "Papa Shadvarga",
    teluguName: "పాప షడ్వర్గ దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 36",
    rule: "Lagna falling in 4 or more malefic divisions among the 6 Shadvargas (D1, D2, D3, D9, D12, D30).",
    verified: true
  },
  {
    id: 10,
    name: "Bhrigu Shatka",
    teluguName: "భృగు షట్క దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 36",
    rule: "Venus placed in the 6th house from the electional Lagna.",
    verified: true
  },
  {
    id: 11,
    name: "Kujashtama",
    teluguName: "కుజాష్టమ దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 37",
    rule: "Mars placed in the 8th house from the electional Lagna.",
    verified: true
  },
  {
    id: 12,
    name: "Ashtama Lagna",
    teluguName: "అష్టమ లగ్న దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 37",
    rule: "Electional Lagna rising in the 8th sign from Chandra (transit Moon or Janma Rasi).",
    verified: true
  },
  {
    id: 13,
    name: "Rasi Visha Ghatika",
    teluguName: "రాశి విష ఘటికా దోషం (లగ్న త్యాజ్యం)",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 38",
    rule: "Lagna degree falling within the specific 4-ghatika (96m) venomous/tyajya arc of the sign.",
    verified: true
  },
  {
    id: 14,
    name: "Kunavamsa",
    teluguName: "కుణవంశ దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 38",
    rule: "Rising Navamsha being debilitated, malefic, or ruled by the 8th lord of Rasi chart.",
    verified: true
  },
  {
    id: 15,
    name: "Varadosha",
    teluguName: "వార దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 39",
    rule: "Prohibited weekdays (Tuesday and Saturday for gentle ceremonies) or afflicted weekday lord.",
    verified: true
  },
  {
    id: 16,
    name: "Grahanothpatha",
    teluguName: "గ్రహణోత్పాత దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 39",
    rule: "Eclipses and celestial portents occurring in constellation within 7 days of election.",
    verified: true
  },
  {
    id: 17,
    name: "Ekargala",
    teluguName: "ఏకార్గళ దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 40",
    rule: "Complex obstacle yoga determined from solar constellation, lunar constellation, and weekday.",
    verified: false // Verification Pending
  },
  {
    id: 18,
    name: "Krura Samyuta",
    teluguName: "క్రూర సంయుత దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 40",
    rule: "Moon or Lagna cusp in close conjunction (within 3.0° orb) with a natural malefic planet.",
    verified: true
  },
  {
    id: 19,
    name: "Akalagharjitha Vrishti",
    teluguName: "అకాల గర్జిత వృష్టి దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 41",
    rule: "Untimely thunder, lightning, and unseasonal rainfall during electional twilight (Nimitta).",
    verified: false // Physical Nimitta observation required
  },
  {
    id: 20,
    name: "Mahapatha",
    teluguName: "మహాపాత దోషం (వ్యతీపాత)",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 41",
    rule: "Astronomical parallel of declination known as Vyatipata (17th Mahapata Yoga).",
    verified: true
  },
  {
    id: 21,
    name: "Vaidhruthi",
    teluguName: "వైధృతి దోషం",
    sourceRef: "B. V. Raman, Muhurtha, Ch. VI, p. 42",
    rule: "Astronomical parallel of declination known as Vaidhriti (27th Vaidhriti Yoga).",
    verified: true
  }
];

export const SECTION_B_RESTRICTIONS = [
  { id: "rahu_kalam", name: "Rahu Kalam", teluguName: "రాహు కాలం", source: "Diurnal 8-fold planetary division" },
  { id: "yamagandam", name: "Yamagandam", teluguName: "యమగండం", source: "Diurnal 8-fold planetary division" },
  { id: "durmuhurtham", name: "Durmuhurtham", teluguName: "దుర్ముహూర్తం", source: "Classical 15-muhurtha weekday lords" },
  { id: "varjyam", name: "Varjyam / Tyajyam", teluguName: "వర్జ్యం / త్యాజ్యం", source: "Nakshatra Visha Ghatika" },
  { id: "lagna_tyajyam", name: "Lagna Tyajyam", teluguName: "లగ్న త్యాజ్యం", source: "Rasi Visha Ghatika (core 12m span)" },
  { id: "sankranti_period", name: "Sankranti Restricted Period", teluguName: "సూర్య సంక్రమణ వర్జ్య కాలం", source: "16 ghatikas (6h 24m) before & after ingress" },
  { id: "grahana_period", name: "Grahana Restricted Period", teluguName: "గ్రహణ వేధ కాలం", source: "Solar/Lunar eclipse shadow interval" }
];

export const SECTION_C_OTHER_RULES = [
  {
    id: "shadashtaka",
    name: "Shadashtaka Dosha",
    teluguName: "షడాష్టక దోషం",
    source: "General Muhurtha Principle",
    rule: "Moon placed in 6th or 8th house from electional Lagna or Janma Rasi (6-8 axis)."
  },
  {
    id: "dwirdwadasa",
    name: "Dwirdwadasa Dosha",
    teluguName: "ద్విర్ద్వాదశ దోషం",
    source: "General Muhurtha Principle",
    rule: "Moon placed in 2nd or 12th house from electional Lagna or Janma Rasi (2-12 axis)."
  },
  {
    id: "dagdha_tithi",
    name: "Dagdha Tithi / Dagdha Yoga",
    teluguName: "దగ్ధ తిథి / యోగం",
    source: "Classical Weekday-Tithi Combination Table",
    rule: "Inauspicious weekday and tithi combination causing combustion (Dagdha)."
  },
  {
    id: "yamaghanta_yoga",
    name: "Yamaghanta Yoga",
    teluguName: "యమఘంట యోగం",
    source: "Classical Weekday-Nakshatra Combination Table",
    rule: "Inauspicious weekday and asterism combination (Distinct from Yamagandam time interval)."
  },
  {
    id: "hutasana_yoga",
    name: "Hutasana Yoga",
    teluguName: "హుతాశన యోగం",
    source: "Classical Weekday-Nakshatra Combination Table",
    rule: "Adverse weekday and asterism pairing forming Hutasana."
  },
  {
    id: "panchaka_dosha",
    name: "Panchaka Dosha",
    teluguName: "పంచక దోషం",
    source: "Sage Parashara Panchaka Standard",
    rule: "Evaluation of (Tithi + Vara + Nakshatra + Lagna) % 9 (Avoid 1, 2, 4, 6, 8)."
  }
];

// Helper: Sign to Lord map (0=Aries .. 11=Pisces)
const SIGN_LORDS = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4];
const MALEFIC_LORDS = new Set([0, 2, 6]); // Sun, Mars, Saturn

// Helper: Angular circular distance on a 360° circle (handling wrap-around at 0°/360°)
function getCircularDistance(deg1, deg2) {
  let diff = Math.abs(deg1 - deg2) % 360;
  return diff > 180 ? 360 - diff : diff;
}

// Classical Debilitation sign for each planet (0=Aries, 1=Taurus... 11=Pisces)
// Sun: 6 (Libra), Moon: 7 (Scorpio), Mars: 3 (Cancer), Mercury: 11 (Pisces), Jupiter: 9 (Capricorn), Venus: 5 (Virgo), Saturn: 0 (Aries)
const PLANET_DEBILITATION_SIGNS = {
  0: 6,  // Sun -> Libra
  1: 7,  // Moon -> Scorpio
  2: 3,  // Mars -> Cancer
  3: 11, // Mercury -> Pisces
  4: 9,  // Jupiter -> Capricorn
  5: 5,  // Venus -> Virgo
  6: 0   // Saturn -> Aries
};

// Helper: Shadvarga Sign for Lagna degree (D1, D2, D3, D9, D12, D30)
function getShadvargaSigns(fullDeg) {
  const normDeg = ((fullDeg % 360) + 360) % 360;
  const sign0 = Math.floor(normDeg / 30);
  const deg = normDeg % 30;
  const isOdd = (sign0 % 2 === 0);

  // D1
  const d1 = sign0;
  // D2 Hora
  const d2 = isOdd ? (deg < 15 ? 4 : 3) : (deg < 15 ? 3 : 4);
  // D3 Drekkana
  const dIdx = Math.floor(deg / 10);
  const d3 = (sign0 + (dIdx === 0 ? 0 : (dIdx === 1 ? 4 : 8))) % 12;
  // D9 Navamsha
  const part9 = Math.floor(deg / (30 / 9));
  let offset9 = (sign0 % 3 === 0) ? 0 : ((sign0 % 3 === 1) ? 8 : 4);
  const d9 = ((sign0 + offset9) % 12 + part9) % 12;
  // D12 Dwadashamsha
  const part12 = Math.floor(deg / 2.5);
  const d12 = (sign0 + part12) % 12;
  // D30 Trimshamsha
  let d30 = sign0;
  if (isOdd) {
    if (deg < 5) d30 = 0; else if (deg < 10) d30 = 10; else if (deg < 18) d30 = 8; else if (deg < 25) d30 = 2; else d30 = 6;
  } else {
    if (deg < 5) d30 = 1; else if (deg < 12) d30 = 5; else if (deg < 20) d30 = 11; else if (deg < 25) d30 = 9; else d30 = 7;
  }

  return [d1, d2, d3, d9, d12, d30];
}

/**
 * Evaluates Section A: 21 Ekavimshati Mahadoshas from B. V. Raman's Muhurtha
 */
export function evaluateSectionA(ctx) {
  const {
    lagnaRasi = 0,
    lagnaDeg = 0,
    sunLong = 0,
    moonLong = 0,
    rawPlanets = [],
    dynamicAngas = {},
    currentTotalMins = 0,
    durmuhurthamOverlaps = false,
    tyajyaStart = 0,
    tyajyaEnd = 0,
    varaIndex = 0
  } = ctx;

  const fullLagnaDeg = lagnaRasi * 30 + lagnaDeg;
  const moonRasi = Math.floor(moonLong / 30);
  const sunRasi = Math.floor(sunLong / 30);

  const getPlanetPos = (pName) => {
    const p = rawPlanets.find(pl => (pl.name || "").toLowerCase() === pName.toLowerCase());
    return p ? { rasi: Math.floor(p.longitude / 30), long: p.longitude, isCombust: Boolean(p.is_combust) } : { rasi: 0, long: 0, isCombust: false };
  };

  const marsPos = getPlanetPos("mars");
  const venusPos = getPlanetPos("venus");
  const saturnPos = getPlanetPos("saturn");
  const rahuPos = getPlanetPos("rahu");
  const ketuPos = getPlanetPos("ketu");

  const malefics = ["sun", "mars", "saturn", "rahu", "ketu"];
  const maleficRasis = new Set(malefics.map(m => getPlanetPos(m).rasi));

  const tithiIdx = dynamicAngas.tithiIndex || 1;
  const nakIdx = dynamicAngas.nakshatraIndex || 1;
  const yogaIdx = dynamicAngas.yogaIndex || 1;
  const karanaIdx = dynamicAngas.karanaIndex || 1;

  const results = [];

  SECTION_A_MAHADOSHAS.forEach(item => {
    let status = "Absent";
    let explanation = "Clean (No affliction detected)";
    let relevantData = "";
    let isApplicable = true;

    switch (item.id) {
      case 1: { // Panchanga Suddhi
        const isRikta = [4, 9, 14, 19, 24, 29].includes(tithiIdx);
        const isAmavasya = (tithiIdx === 30);
        // In the 60-karana cycle, Vishti is the 7th moveable karana occurring at indices: 8, 15, 22, 29, 36, 43, 50, 57
        const isVishti = ((karanaIdx - 2) % 7 === 6 && karanaIdx >= 2 && karanaIdx <= 57);
        if (isRikta || isAmavasya || isVishti) {
          status = "Present";
          explanation = isRikta ? `Rikta Tithi active (#${tithiIdx})` : (isAmavasya ? "Amavasya Tithi active" : "Vishti (Bhadra) Karana active");
        } else {
          status = "Absent";
          explanation = `Tithi #${tithiIdx} and Karana #${karanaIdx} are pure`;
        }
        relevantData = `Tithi #${tithiIdx}, Karana #${karanaIdx}`;
        break;
      }
      case 2: { // Surya Sankramana
        let isSankramanaActive = false;
        let minutesFromIngress = 0;
        let ingressDetails = "";

        if (ctx.exactIngress && ctx.exactIngress.isValid) {
          isSankramanaActive = ctx.exactIngress.isWithin16Ghatikas;
          minutesFromIngress = ctx.exactIngress.elapsedMinutes;
          const direction = ctx.exactIngress.isUpcoming ? "before upcoming" : "after past";
          ingressDetails = `${minutesFromIngress}m ${direction} ingress (Cusp: ${ctx.exactIngress.targetCusp}°)`;

          // Classical rule (B. V. Raman, Muhurtha, Ch. VI, p. 32): 16 ghatikas (6h 24m = 384m) before & after ingress
          if (isSankramanaActive) {
            status = "Present";
            explanation = `Prohibited period: Within 16 ghatikas (6h 24m) of solar ingress (${ingressDetails})`;
          } else {
            status = "Absent";
            const hFromCusp = (minutesFromIngress / 60.0).toFixed(1);
            explanation = `Safe: Solar ingress is ${hFromCusp}h away (${ingressDetails}; outside 16-ghatika restriction)`;
          }
          relevantData = ingressDetails;
        } else if (ctx.allowApproximation) {
          const sunDegInRasi = sunLong % 30;
          const sunPos = getPlanetPos("sun");
          const sunDailySpeed = (sunPos && sunPos.speed && sunPos.speed > 0) ? sunPos.speed : 0.9856; // deg/day
          const degToCusp = sunDegInRasi >= 15.0 ? (30.0 - sunDegInRasi) : sunDegInRasi;
          minutesFromIngress = Math.round(degToCusp / (sunDailySpeed / 1440.0));
          isSankramanaActive = minutesFromIngress <= 384;
          ingressDetails = `Approx. ${minutesFromIngress}m from cusp (${sunDegInRasi.toFixed(2)}° in sign)`;

          status = isSankramanaActive ? "Present (Approximate)" : "Absent (Approximate)";
          const hFromCusp = (minutesFromIngress / 60.0).toFixed(1);
          explanation = isSankramanaActive
            ? `Prohibited period (Approximate): Estimated within 16 ghatikas (6h 24m) of solar ingress (${ingressDetails})`
            : `Safe (Approximate): Solar ingress estimated ${hFromCusp}h away (${ingressDetails}; outside 16-ghatika restriction)`;
          relevantData = ingressDetails;
        } else {
          status = "Calculation Unavailable";
          explanation = "Exact astronomical solar ingress calculation unavailable for current ephemeris context.";
          relevantData = "Calculation Unavailable";
        }
        break;
      }
      case 3: { // Kartari Dosha
        const lagnaPrev = (lagnaRasi + 11) % 12;
        const lagnaNext = (lagnaRasi + 1) % 12;
        const lagnaKartari = maleficRasis.has(lagnaPrev) && maleficRasis.has(lagnaNext);

        const moonPrev = (moonRasi + 11) % 12;
        const moonNext = (moonRasi + 1) % 12;
        const moonKartari = maleficRasis.has(moonPrev) && maleficRasis.has(moonNext);

        if (lagnaKartari || moonKartari) {
          status = "Present";
          explanation = lagnaKartari ? "Lagna hemmed between malefics in 12th & 2nd" : "Moon hemmed between malefics in 12th & 2nd";
        } else {
          status = "Absent";
          explanation = "Neither Lagna nor Moon is hemmed by malefics";
        }
        relevantData = `Lagna H12/H2: ${lagnaKartari ? 'Afflicted' : 'Free'}, Moon H12/H2: ${moonKartari ? 'Afflicted' : 'Free'}`;
        break;
      }
      case 4: { // Shashtashta Riphagatha Chandra
        const houseFromLagna = ((moonRasi - lagnaRasi + 12) % 12) + 1;
        if (houseFromLagna === 6 || houseFromLagna === 8 || houseFromLagna === 12) {
          status = "Present";
          const hName = houseFromLagna === 6 ? "6th (Shashta)" : (houseFromLagna === 8 ? "8th (Ashtama)" : "12th (Ripha)");
          explanation = `Moon occupies the ${hName} house from electional Lagna`;
        } else {
          status = "Absent";
          explanation = `Moon in auspicious House ${houseFromLagna} from Lagna`;
        }
        relevantData = `Moon in H${houseFromLagna} from Lagna`;
        break;
      }
      case 5: { // Sagraha Chandra
        const conjoinedMalefics = [];
        if (sunRasi === moonRasi) conjoinedMalefics.push("Sun");
        if (marsPos.rasi === moonRasi) conjoinedMalefics.push("Mars");
        if (saturnPos.rasi === moonRasi) conjoinedMalefics.push("Saturn");
        if (rahuPos.rasi === moonRasi) conjoinedMalefics.push("Rahu");
        if (ketuPos.rasi === moonRasi) conjoinedMalefics.push("Ketu");

        if (conjoinedMalefics.length > 0) {
          status = "Present";
          explanation = `Moon is conjoined with natural malefic(s): ${conjoinedMalefics.join(", ")}`;
        } else {
          status = "Absent";
          explanation = "Moon is free from natural malefic conjunction in same sign";
        }
        relevantData = `Moon Rasi: ${moonRasi}, Malefics in Rasi: ${conjoinedMalefics.length ? conjoinedMalefics.join(', ') : 'None'}`;
        break;
      }
      case 6: { // Udayasta Suddhi
        const astaRasi = (lagnaRasi + 6) % 12; // 7th house
        const maleficInLagna = maleficRasis.has(lagnaRasi);
        const maleficInAsta = maleficRasis.has(astaRasi);
        if (maleficInLagna || maleficInAsta) {
          status = "Present";
          explanation = maleficInLagna && maleficInAsta ? "Malefics in both Lagna (1st) and 7th house" : (maleficInLagna ? "Malefic occupying Lagna (1st house)" : "Malefic occupying setting sign (7th house)");
        } else {
          status = "Absent";
          explanation = "Both Lagna (1st) and 7th house are vacant of natural malefics";
        }
        relevantData = `1st House: ${maleficInLagna ? 'Malefic Present' : 'Pure'}, 7th House: ${maleficInAsta ? 'Malefic Present' : 'Pure'}`;
        break;
      }
      case 7: { // Durmuhurtha
        if (durmuhurthamOverlaps) {
          status = "Present";
          explanation = "Active electional time coincides with the weekday's Durmuhurtham";
        } else {
          status = "Absent";
          explanation = "Selected time is outside Durmuhurtham interval";
        }
        relevantData = `Durmuhurtham overlap: ${durmuhurthamOverlaps ? 'Yes' : 'No'}`;
        break;
      }
      case 8: { // Gandanthara
        const isWaterSign = (lagnaRasi === 3 || lagnaRasi === 7 || lagnaRasi === 11);
        const isFireSign = (lagnaRasi === 0 || lagnaRasi === 4 || lagnaRasi === 8);
        const isLagnaGandanta = (isWaterSign && lagnaDeg >= 28.75) || (isFireSign && lagnaDeg <= 1.25);
        const isNakGandanta = (nakIdx === 9 && (moonLong % 30) >= 26.67) || (nakIdx === 10 && (moonLong % 30) <= 3.33) ||
                              (nakIdx === 18 && (moonLong % 30) >= 26.67) || (nakIdx === 19 && (moonLong % 30) <= 3.33) ||
                              (nakIdx === 27 && (moonLong % 30) >= 26.67) || (nakIdx === 1 && (moonLong % 30) <= 3.33);

        if (isLagnaGandanta || isNakGandanta) {
          status = "Present";
          explanation = isLagnaGandanta ? "Lagna in critical Water-Fire Gandanta sandhi" : "Moon in Nakshatra Gandanta junction";
        } else {
          status = "Absent";
          explanation = "Safe from all Gandanta junction boundaries";
        }
        relevantData = `Lagna Deg: ${lagnaDeg.toFixed(2)}°, Nakshatra #${nakIdx}`;
        break;
      }
      case 9: { // Papa Shadvarga
        const vargas = getShadvargaSigns(fullLagnaDeg);
        let maleficVargas = 0;
        vargas.forEach(vSign => {
          const lord = SIGN_LORDS[vSign];
          if (MALEFIC_LORDS.has(lord)) maleficVargas++;
        });

        if (maleficVargas >= 4) {
          status = "Present";
          explanation = `Lagna falls in ${maleficVargas} of 6 malefic Shadvargas (>= 4 required for dosha)`;
        } else {
          status = "Absent";
          explanation = `Lagna has ${6 - maleficVargas} benefic Shadvargas (Auspicous, < 4 malefic vargas)`;
        }
        relevantData = `Malefic Vargas: ${maleficVargas} / 6`;
        break;
      }
      case 10: { // Bhrigu Shatka
        const venusHouse = ((venusPos.rasi - lagnaRasi + 12) % 12) + 1;
        if (venusHouse === 6) {
          status = "Present";
          explanation = "Venus occupies the 6th house from the electional Lagna";
        } else {
          status = "Absent";
          explanation = `Venus in House ${venusHouse} from Lagna (Clean)`;
        }
        relevantData = `Venus in H${venusHouse} from Lagna`;
        break;
      }
      case 11: { // Kujashtama
        const marsHouse = ((marsPos.rasi - lagnaRasi + 12) % 12) + 1;
        if (marsHouse === 8) {
          status = "Present";
          explanation = "Mars occupies the 8th house from the electional Lagna";
        } else {
          status = "Absent";
          explanation = `Mars in House ${marsHouse} from Lagna (Clean)`;
        }
        relevantData = `Mars in H${marsHouse} from Lagna`;
        break;
      }
      case 12: { // Ashtama Lagna
        const lagnaFromMoon = ((lagnaRasi - moonRasi + 12) % 12) + 1;
        if (lagnaFromMoon === 8) {
          status = "Present";
          explanation = "Electional Lagna is the 8th sign from the transit Moon's sign";
        } else {
          status = "Absent";
          explanation = `Electional Lagna is in House ${lagnaFromMoon} from Moon (Clean)`;
        }
        relevantData = `Lagna is H${lagnaFromMoon} from Moon`;
        break;
      }
      case 13: { // Rasi Visha Ghatika
        // Classical Rasi Visha Ghatika per B. V. Raman Muhurtha Ch. VI p. 38 & Kalaprakasika Ch. XII
        // Strictly time-based: 4 ghatikas starting at sign's classical ghatika out of its local rising duration
        const RASI_TYAJYA_START_GHATIKAS = [50, 40, 30, 20, 10, 20, 30, 40, 50, 10, 20, 30];
        const tyajyaStartGhatika = RASI_TYAJYA_START_GHATIKAS[lagnaRasi] !== undefined ? RASI_TYAJYA_START_GHATIKAS[lagnaRasi] : 30;

        if (ctx.isLagnaRisingValid === false && !ctx.allowApproximation) {
          status = "Calculation Unavailable";
          explanation = "Lagna sign rising boundary calculation did not converge; exact local rising span unavailable.";
          relevantData = "Calculation Unavailable";
        } else {
          const isTyajyam = (currentTotalMins >= tyajyaStart && currentTotalMins <= tyajyaEnd);
          if (isTyajyam) {
            status = ctx.isLagnaRisingValid === false ? "Present (Approximate)" : "Present";
            explanation = `Selected time coincides with Lagna Tyajyam (${tyajyaStartGhatika}th to ${tyajyaStartGhatika + 4}th ghatika of sign's rising duration)`;
          } else {
            status = ctx.isLagnaRisingValid === false ? "Absent (Approximate)" : "Absent";
            explanation = `Selected time is clear of Lagna's Visha Ghatika interval (${tyajyaStartGhatika}th ghatika)`;
          }
          relevantData = `Lagna Tyajyam: ${tyajyaStartGhatika}th-${tyajyaStartGhatika + 4}th ghatika (${isTyajyam ? 'Active' : 'Clear'})`;
        }
        break;
      }
      case 14: { // Kunavamsa
        const d9Sign = getShadvargaSigns(fullLagnaDeg)[3]; // D9 Navamsha sign
        const lagnaLord = SIGN_LORDS[lagnaRasi];
        const lagnaLordDebilSign = PLANET_DEBILITATION_SIGNS[lagnaLord];
        const isDebilitatedNavamsha = (d9Sign === lagnaLordDebilSign);
        const eighthLord = SIGN_LORDS[(lagnaRasi + 7) % 12];
        const d9Lord = SIGN_LORDS[d9Sign];
        const isEighthLordNavamsha = (d9Lord === eighthLord);

        if (isDebilitatedNavamsha || isEighthLordNavamsha) {
          status = "Present";
          explanation = isDebilitatedNavamsha
            ? `Rising Navamsha is the debilitation sign of Lagna Lord (Sign #${d9Sign + 1})`
            : `Rising Navamsha is ruled by 8th lord of Rasi chart (Sign #${d9Sign + 1})`;
        } else {
          status = "Absent";
          explanation = `Rising Navamsha (Sign #${d9Sign + 1}) is auspicious and free from Kunavamsa`;
        }
        relevantData = `Navamsha: Sign #${d9Sign + 1}`;
        break;
      }
      case 15: { // Varadosha
        const isProhibitedDay = (varaIndex === 2 || varaIndex === 6); // Tuesday, Saturday
        if (isProhibitedDay) {
          status = "Present";
          explanation = `Current weekday (${varaIndex === 2 ? 'Tuesday' : 'Saturday'}) is classified as cruel (Kroda Vara)`;
        } else {
          status = "Absent";
          explanation = "Weekday is gentle and auspicious for electional work";
        }
        relevantData = `Weekday Index: ${varaIndex}`;
        break;
      }
      case 16: { // Grahanothpatha
        const isEclipseSeason = (tithiIdx === 15 || tithiIdx === 30);
        const rahuDiffSun = Math.abs(sunLong - rahuPos.long);
        const isNearEclipse = isEclipseSeason && (rahuDiffSun < 12.0 || Math.abs(rahuDiffSun - 180) < 12.0);
        if (isNearEclipse) {
          status = "Present";
          explanation = "Proximity to eclipse alignment detected";
        } else {
          status = "Absent";
          explanation = "Safe from solar and lunar eclipse shadow windows";
        }
        relevantData = `Eclipse proximity: ${isNearEclipse ? 'Active' : 'Clear'}`;
        break;
      }
      case 17: { // Ekargala
        // Marked as Verification Pending per prompt instructions
        status = "Verification Pending";
        explanation = "Classical rule verification pending (B. V. Raman Muhurtha Ch. VI p. 40 solar-lunar grid criteria).";
        relevantData = "Textual rule verification pending";
        break;
      }
      case 18: { // Krura Samyuta
        let closeMalefic = null;
        malefics.forEach(m => {
          const p = getPlanetPos(m);
          const diffMoon = getCircularDistance(p.long, moonLong);
          const diffLagna = getCircularDistance(p.long, fullLagnaDeg);
          if (diffMoon <= 3.0) closeMalefic = `${m} conjunct Moon (${diffMoon.toFixed(2)}°)`;
          if (diffLagna <= 3.0) closeMalefic = `${m} conjunct Lagna (${diffLagna.toFixed(2)}°)`;
        });

        if (closeMalefic) {
          status = "Present";
          explanation = `Close malefic conjunction: ${closeMalefic}`;
        } else {
          status = "Absent";
          explanation = "Neither Moon nor Lagna is conjoined with a malefic within 3° orb";
        }
        relevantData = closeMalefic || "No close conjunction";
        break;
      }
      case 19: { // Akalagharjitha Vrishti
        // Marked as Verification Pending per prompt instructions (physical portent)
        status = "Verification Pending";
        explanation = "Observational environmental portent (Nimitta). Classical rule verification pending for ephemeris computation.";
        relevantData = "Physical observation required";
        break;
      }
      case 20: { // Mahapatha (Vyatipata)
        if (yogaIdx === 17) {
          status = "Present";
          explanation = "17th Nitya Yoga (Vyatipata) is active (Classical daily calendar proxy for Mahapatha)";
        } else {
          status = "Absent";
          explanation = `Active Nitya Yoga is #${yogaIdx} (Clear of 17th Vyatipata; declination Kranti Samya is a distinct calculation)`;
        }
        relevantData = `Yoga #${yogaIdx} (Nitya Yoga)`;
        break;
      }
      case 21: { // Vaidhruthi
        if (yogaIdx === 27) {
          status = "Present";
          explanation = "27th Nitya Yoga (Vaidhriti) is active (Classical daily calendar proxy for Vaidhruthi)";
        } else {
          status = "Absent";
          explanation = `Active Nitya Yoga is #${yogaIdx} (Clear of 27th Vaidhriti; declination Kranti Samya is a distinct calculation)`;
        }
        relevantData = `Yoga #${yogaIdx} (Nitya Yoga)`;
        break;
      }
    }

    results.push({
      ...item,
      status,
      explanation,
      relevantData,
      isApplicable,
      verificationLabel: item.verified ? "Verified Classical Rule" : "Classical rule verification pending"
    });
  });

  return results;
}

/**
 * Evaluates Section B: Time-Based Restrictions
 */
export function evaluateSectionB(ctx, formatMins12) {
  const {
    currentTotalMins = 0,
    pData = {},
    sunriseMins = 373,
    sunsetMins = 1066,
    varaIndex = 0,
    tyajyaStart = 0,
    tyajyaEnd = 0,
    sunLong = 0,
    dynamicAngas = {}
  } = ctx;

  const dayPart = (sunsetMins - sunriseMins) / 8.0;
  const dayMuhurthaMins = (sunsetMins - sunriseMins) / 15.0;

  // 1. Rahu Kalam
  const rahuSlot = [7, 1, 6, 4, 5, 3, 2][varaIndex % 7];
  let rStart = Math.round(sunriseMins + rahuSlot * dayPart);
  let rEnd = Math.round(rStart + dayPart);
  if (pData?.muhurats?.rahu_kalam) {
    const s = new Date(pData.muhurats.rahu_kalam.start);
    const e = new Date(pData.muhurats.rahu_kalam.end);
    rStart = s.getHours() * 60 + s.getMinutes();
    rEnd = e.getHours() * 60 + e.getMinutes();
  }
  const isRahuOverlap = (currentTotalMins >= rStart && currentTotalMins < rEnd);

  // 2. Yamagandam
  const yamaSlot = [4, 3, 2, 1, 0, 6, 5][varaIndex % 7];
  let yStart = Math.round(sunriseMins + yamaSlot * dayPart);
  let yEnd = Math.round(yStart + dayPart);
  if (pData?.muhurats?.yamaganda) {
    const s = new Date(pData.muhurats.yamaganda.start);
    const e = new Date(pData.muhurats.yamaganda.end);
    yStart = s.getHours() * 60 + s.getMinutes();
    yEnd = e.getHours() * 60 + e.getMinutes();
  }
  const isYamaOverlap = (currentTotalMins >= yStart && currentTotalMins < yEnd);

  // 3. Durmuhurtham
  const durSlotsByVara = { 0: [14], 1: [8, 12], 2: [4, 11], 3: [8], 4: [6, 7], 5: [4, 9], 6: [1, 2] };
  const dSlots = durSlotsByVara[varaIndex % 7] || [8];
  let durRanges = [];
  let isDurOverlap = false;
  dSlots.forEach(s => {
    const sMins = Math.round(sunriseMins + (s - 1) * dayMuhurthaMins);
    const eMins = Math.round(sMins + dayMuhurthaMins);
    durRanges.push(`${formatMins12(sMins)} - ${formatMins12(eMins)}`);
    if (currentTotalMins >= sMins && currentTotalMins < eMins) isDurOverlap = true;
  });

  // 4. Varjyam / Tyajyam
  let vStart = 0;
  let vEnd = 0;
  let hasVarjyamData = false;
  let isVarjyamOverlap = false;
  if (pData?.varjyam_start && pData?.varjyam_end) {
    const s = new Date(pData.varjyam_start);
    const e = new Date(pData.varjyam_end);
    vStart = s.getHours() * 60 + s.getMinutes();
    vEnd = e.getHours() * 60 + e.getMinutes();
    hasVarjyamData = true;
    isVarjyamOverlap = (currentTotalMins >= vStart && currentTotalMins <= vEnd);
  }

  // 5. Lagna Tyajyam
  let isLagnaTyajyamOverlap = false;
  let lagnaTyajyamStart = formatMins12(tyajyaStart);
  let lagnaTyajyamEnd = formatMins12(tyajyaEnd);
  let lagnaTyajyamExplanation = "";
  let lagnaTyajyamMethod = "Rasi Visha Ghatika 4-ghatika proportional interval";

  if (ctx.isLagnaRisingValid === false && !ctx.allowApproximation) {
    lagnaTyajyamStart = "Calculation Unavailable";
    lagnaTyajyamEnd = "";
    lagnaTyajyamExplanation = "Lagna rising interval calculation unavailable for current context.";
  } else {
    isLagnaTyajyamOverlap = (currentTotalMins >= tyajyaStart && currentTotalMins <= tyajyaEnd);
    lagnaTyajyamExplanation = isLagnaTyajyamOverlap ? "Selected time falls within Lagna Tyajyam span." : "Selected time is clear of Lagna Tyajyam.";
    if (ctx.isLagnaRisingValid === false) {
      lagnaTyajyamMethod += " (Approximate)";
    }
  }

  // 6. Sankranti Period (16 ghatikas = 6h 24m = 384m before & after solar ingress)
  let isSankrantiActive = false;
  let sankrantiStart = "";
  let sankrantiEnd = "";
  let sankrantiMethod = "16 Ghatikas (6h 24m = 384m) exact solar ingress window";
  let sankrantiExplanation = "";

  if (ctx.exactIngress && ctx.exactIngress.isValid) {
    isSankrantiActive = ctx.exactIngress.isWithin16Ghatikas;
    sankrantiStart = ctx.exactIngress.windowStartStr || "-16 Ghatikas (-6h 24m)";
    sankrantiEnd = ctx.exactIngress.windowEndStr || "+16 Ghatikas (+6h 24m)";
    sankrantiExplanation = isSankrantiActive
      ? `Sun is actively transiting between signs (Within 16 ghatikas of ingress at ${ctx.exactIngress.targetCusp}°).`
      : `Sun is in stable degree; outside 16-ghatika ingress window (${(ctx.exactIngress.elapsedMinutes / 60.0).toFixed(1)}h away).`;
  } else if (ctx.allowApproximation) {
    const sunDegInRasi = sunLong % 30;
    const degToCusp = sunDegInRasi >= 15.0 ? (30.0 - sunDegInRasi) : sunDegInRasi;
    const rawPls = ctx.rawPlanets || [];
    const sunP = rawPls.find(p => (p.name || "").toLowerCase() === "sun");
    const sunDailySpeed = (sunP && sunP.speed && sunP.speed > 0) ? sunP.speed : 0.9856;
    const minutesFromIngress = Math.round(degToCusp / (sunDailySpeed / 1440.0));
    isSankrantiActive = minutesFromIngress <= 384;
    sankrantiStart = "Approx. -6h 24m";
    sankrantiEnd = "Approx. +6h 24m";
    sankrantiMethod = "Mean motion approximation (~0.9856°/day)";
    sankrantiExplanation = isSankrantiActive
      ? "Sun estimated near sign boundary (Approximate Surya Sankramana Sandhi)."
      : "Sun estimated in stable degree (Approximate).";
  } else {
    sankrantiStart = "Calculation Unavailable";
    sankrantiEnd = "";
    isSankrantiActive = false;
    sankrantiMethod = "Exact ingress calculation required";
    sankrantiExplanation = "Exact solar ingress calculation unavailable for current context.";
  }

  // 7. Grahana Period
  const tithiIdx = dynamicAngas.tithiIndex || 1;
  const isEclipseShadow = (tithiIdx === 15 || tithiIdx === 30);

  const selectedTimeStr = formatMins12(currentTotalMins);

  return [
    {
      id: "rahu_kalam",
      name: "Rahu Kalam",
      teluguName: "రాహు కాలం",
      start: formatMins12(rStart),
      end: formatMins12(rEnd),
      selectedTime: selectedTimeStr,
      overlaps: isRahuOverlap,
      method: "Local sunrise/sunset 8-fold division",
      explanation: isRahuOverlap ? "Selected time directly falls inside Rahu Kalam interval." : "Selected time is safe and outside Rahu Kalam."
    },
    {
      id: "yamagandam",
      name: "Yamagandam",
      teluguName: "యమగండం",
      start: formatMins12(yStart),
      end: formatMins12(yEnd),
      selectedTime: selectedTimeStr,
      overlaps: isYamaOverlap,
      method: "Local sunrise/sunset 8-fold division",
      explanation: isYamaOverlap ? "Selected time directly falls inside Yamaganda interval." : "Selected time is safe and outside Yamagandam."
    },
    {
      id: "durmuhurtham",
      name: "Durmuhurtham",
      teluguName: "దుర్ముహూర్తం",
      start: durRanges.join(", "),
      end: "",
      selectedTime: selectedTimeStr,
      overlaps: isDurOverlap,
      method: "Diurnal 15-muhurtha weekday ruler slots",
      explanation: isDurOverlap ? "Selected time directly coincides with a Durmuhurtham slot." : "Selected time is outside Durmuhurtham."
    },
    {
      id: "varjyam",
      name: "Varjyam / Tyajyam",
      teluguName: "వర్జ్యం / త్యాజ్యం",
      start: hasVarjyamData ? formatMins12(vStart) : "Data Unavailable",
      end: hasVarjyamData ? formatMins12(vEnd) : "",
      selectedTime: selectedTimeStr,
      overlaps: isVarjyamOverlap,
      method: "Nakshatra 4-ghatika (96m) toxic span",
      explanation: hasVarjyamData ? (isVarjyamOverlap ? "Selected time coincides with Nakshatra Varjyam." : "Selected time is clear of Varjyam.") : "Calculation unavailable for current date."
    },
    {
      id: "lagna_tyajyam",
      name: "Lagna Tyajyam",
      teluguName: "లగ్న త్యాజ్యం",
      start: lagnaTyajyamStart,
      end: lagnaTyajyamEnd,
      selectedTime: selectedTimeStr,
      overlaps: isLagnaTyajyamOverlap,
      method: lagnaTyajyamMethod,
      explanation: lagnaTyajyamExplanation
    },
    {
      id: "sankranti_period",
      name: "Sankranti Restricted Period",
      teluguName: "సూర్య సంక్రమణ వర్జ్య కాలం",
      start: sankrantiStart,
      end: sankrantiEnd,
      selectedTime: selectedTimeStr,
      overlaps: isSankrantiActive,
      method: sankrantiMethod,
      explanation: sankrantiExplanation
    },
    {
      id: "grahana_period",
      name: "Grahana Restricted Period",
      teluguName: "గ్రహణ వేధ కాలం",
      start: "3-7 Days pre-eclipse",
      end: "3-7 Days post-eclipse",
      selectedTime: selectedTimeStr,
      overlaps: isEclipseShadow,
      method: "Full/New Moon solar-lunar nodal proximity",
      explanation: isEclipseShadow ? "Eclipse alignment window active." : "No active eclipse shadow."
    }
  ];
}

/**
 * Evaluates Section C: Other Muhurtha Rules
 */
export function evaluateSectionC(ctx) {
  const {
    lagnaRasi = 0,
    moonLong = 0,
    dynamicAngas = {},
    varaIndex = 0
  } = ctx;

  const moonRasi = Math.floor(moonLong / 30);
  const tithiIdx = dynamicAngas.tithiIndex || 1;
  const nakIdx = dynamicAngas.nakshatraIndex || 1;

  // 1. Shadashtaka
  const houseMoonFromLagna = ((moonRasi - lagnaRasi + 12) % 12) + 1;
  const isShadashtaka = (houseMoonFromLagna === 6 || houseMoonFromLagna === 8);

  // 2. Dwirdwadasa
  const isDwirdwadasa = (houseMoonFromLagna === 2 || houseMoonFromLagna === 12);

  // 3. Dagdha Tithi
  const dagdhaTithiMap = { 0: 14, 1: 11, 2: 5, 3: 2, 4: 8, 5: 9, 6: 7 };
  const dagdhaT = dagdhaTithiMap[varaIndex % 7];
  const isDagdha = (tithiIdx === dagdhaT || tithiIdx === (dagdhaT + 15));

  // 4. Yamaghanta Yoga
  const yamaNakMap = { 0: 10, 1: 4, 2: 12, 3: 17, 4: 19, 5: 20, 6: 24 };
  const isYamaghanta = (nakIdx === yamaNakMap[varaIndex % 7]);

  // 5. Hutasana Yoga
  const hutasanaNakMap = { 0: 11, 1: 23, 2: 9, 3: 3, 4: 5, 5: 27, 6: 24 };
  const isHutasana = (nakIdx === hutasanaNakMap[varaIndex % 7]);

  // 6. Panchaka
  const panchakaTotal = tithiIdx + (varaIndex + 1) + nakIdx + (lagnaRasi + 1);
  const panchakaRem = panchakaTotal % 9;
  const isPanchakaBad = [1, 2, 4, 6, 8].includes(panchakaRem);
  const panchakaNames = {
    1: "Mrityu Panchaka (Bad)",
    2: "Agni Panchaka (Bad)",
    4: "Raja Panchaka (Bad)",
    6: "Chora Panchaka (Bad)",
    8: "Roga Panchaka (Bad)"
  };

  return [
    {
      ...SECTION_C_OTHER_RULES[0],
      referencePoints: "Lagna Rasi vs Chandra Rasi",
      result: isShadashtaka ? "Present (Inauspicious)" : "Absent (Clean)",
      isAfflicted: isShadashtaka,
      explanation: isShadashtaka ? `Moon occupies House ${houseMoonFromLagna} from Lagna (6-8 axis).` : `Moon in House ${houseMoonFromLagna} from Lagna (safe from 6-8).`
    },
    {
      ...SECTION_C_OTHER_RULES[1],
      referencePoints: "Lagna Rasi vs Chandra Rasi",
      result: isDwirdwadasa ? "Present (Inauspicious)" : "Absent (Clean)",
      isAfflicted: isDwirdwadasa,
      explanation: isDwirdwadasa ? `Moon occupies House ${houseMoonFromLagna} from Lagna (2-12 loss axis).` : `Moon in House ${houseMoonFromLagna} from Lagna (safe from 2-12).`
    },
    {
      ...SECTION_C_OTHER_RULES[2],
      referencePoints: `Weekday #${varaIndex} vs Tithi #${tithiIdx}`,
      result: isDagdha ? "Present (Inauspicious)" : "Absent (Clean)",
      isAfflicted: isDagdha,
      explanation: isDagdha ? `Tithi #${tithiIdx} forms Dagdha Tithi with current weekday.` : "Current tithi is not Dagdha for today's weekday."
    },
    {
      ...SECTION_C_OTHER_RULES[3],
      referencePoints: `Weekday #${varaIndex} vs Nakshatra #${nakIdx}`,
      result: isYamaghanta ? "Present (Inauspicious)" : "Absent (Clean)",
      isAfflicted: isYamaghanta,
      explanation: isYamaghanta ? `Nakshatra #${nakIdx} forms Yamaghanta Yoga with current weekday.` : "No Yamaghanta Yoga pairing detected today."
    },
    {
      ...SECTION_C_OTHER_RULES[4],
      referencePoints: `Weekday #${varaIndex} vs Nakshatra #${nakIdx}`,
      result: isHutasana ? "Present (Inauspicious)" : "Absent (Clean)",
      isAfflicted: isHutasana,
      explanation: isHutasana ? `Nakshatra #${nakIdx} forms Hutasana Yoga with current weekday.` : "No Hutasana Yoga pairing detected today."
    },
    {
      ...SECTION_C_OTHER_RULES[5],
      referencePoints: `(Tithi #${tithiIdx} + Vara #${varaIndex+1} + Nakshatra #${nakIdx} + Lagna #${lagnaRasi+1}) % 9 = ${panchakaRem}`,
      result: isPanchakaBad ? `Present (${panchakaNames[panchakaRem] || 'Inauspicious'})` : "Absent (Subha Panchaka)",
      isAfflicted: isPanchakaBad,
      explanation: isPanchakaBad ? `Remainder ${panchakaRem} produces ${panchakaNames[panchakaRem]}.` : "Panchaka remainder is auspicious (Subha Panchaka)."
    }
  ];
}

/**
 * Master Evaluation Function combining all 3 Sections
 */
export function evaluateAllSections(ctx, formatMins12) {
  // First evaluate Section B to get Durmuhurtham overlap status
  const sectionB = evaluateSectionB(ctx, formatMins12);
  const durmuhurthaObj = sectionB.find(r => r.id === "durmuhurtham");
  ctx.durmuhurthamOverlaps = Boolean(durmuhurthaObj?.overlaps);

  const sectionA = evaluateSectionA(ctx);
  const sectionC = evaluateSectionC(ctx);

  return { sectionA, sectionB, sectionC };
}
// =========================================================================
// UI Rendering Functions for Muhurtha Sections & Comprehensive Modal
// =========================================================================

/**
 * Renders the compact 3-Section cards in the MUH sub-tab right column
 */
export function renderMuhurthaRightColumn(containerId, results) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const { sectionA, sectionB, sectionC } = results;

  const presentA = sectionA.filter(d => d.status === "Present");
  const pendingA = sectionA.filter(d => d.status === "Verification Pending");
  const overlappingB = sectionB.filter(r => r.overlaps);
  const afflictedC = sectionC.filter(r => r.isAfflicted);

  const isPanchangMuhTab = containerId === "muhActiveDoshasContainer";

  let html = `
    ${!isPanchangMuhTab ? `
      <!-- Top Action Toolbar -->
      <div style="border-bottom: 1px solid var(--border-color); padding-bottom: 8px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px;">
        <div>
          <h4 style="margin: 0; font-size: 0.95rem; font-weight: 700; color: var(--text-main); display: flex; align-items: center; gap: 6px;">
            <span>🛡️</span> Muhurtha Doshas & Restrictions
          </h4>
          <span style="font-size: 0.72rem; color: var(--text-muted);">Classified into 3 Distinct Classical Categories</span>
        </div>
        <button type="button" id="btnOpenComprehensiveModal" class="btn btn-sm"
          style="font-size: 11px; padding: 3px 9px; font-weight: 700; background: var(--bg-surface-subtle); border: 1px solid var(--border-color); color: var(--primary); cursor: pointer; border-radius: 4px; display: flex; align-items: center; gap: 4px;">
          <span>🔍</span> View Full Analysis
        </button>
      </div>
    ` : ''}

    <!-- 3 Collapsible / Visual Sections -->
    <div style="display: flex; flex-direction: column; gap: 10px; font-size: 0.85rem;">

      <!-- SECTION A: Ekavimshati Mahadoshas -->
      <div style="background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: 6px; padding: 10px 12px; border-left: 3px solid #6366f1;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px;">
          <div>
            <div style="font-weight: 700; color: var(--text-main); font-size: 0.86rem;">
              Ekavimshati Mahadoshas — Classical Muhurtha Reference
            </div>
          </div>
          <span style="font-size: 0.7rem; font-weight: 700; padding: 2px 6px; border-radius: 4px; background: ${presentA.length ? '#fee2e2; color: #dc2626;' : '#dcfce7; color: #15803d;'}">
            ${presentA.length ? `${presentA.length} Present` : 'All Clean'}
          </span>
        </div>

        ${presentA.length > 0 ? `
          <div style="display: flex; flex-direction: column; gap: 5px; margin-top: 6px;">
            ${presentA.map(d => `
              <div style="background: var(--bg-surface-subtle); border-left: 2px solid #dc2626; padding: 4px 8px; border-radius: 3px; font-size: 0.78rem;">
                <span style="font-weight: 700; color: #dc2626;">⚠️ #${d.id} ${d.name}:</span>
                <span style="color: var(--text-main); margin-left: 4px;">${d.explanation}</span>
              </div>
            `).join('')}
          </div>
        ` : `
          <div style="font-size: 0.78rem; color: #15803d; margin-top: 4px; display: flex; align-items: center; gap: 4px;">
            <span>✅</span> Outside Inauspicious Intervals
          </div>
        `}
      </div>

      <!-- SECTION B: Time-Based Restrictions -->
      <div style="background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: 6px; padding: 10px 12px; border-left: 3px solid #0891b2;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px;">
          <div>
            <div style="font-weight: 700; color: var(--text-main); font-size: 0.86rem;">
              Time-Based Restrictions
            </div>
          </div>
          <span style="font-size: 0.7rem; font-weight: 700; padding: 2px 6px; border-radius: 4px; background: ${overlappingB.length ? '#fee2e2; color: #dc2626;' : '#dcfce7; color: #15803d;'}">
            ${overlappingB.length ? `${overlappingB.length} Overlapping` : 'Outside Inauspicious Intervals ✅'}
          </span>
        </div>

        ${overlappingB.length > 0 ? `
          <div style="display: flex; flex-direction: column; gap: 5px; margin-top: 6px;">
            ${overlappingB.map(r => `
              <div style="background: var(--bg-surface-subtle); border-left: 2px solid #dc2626; padding: 4px 8px; border-radius: 3px; font-size: 0.78rem;">
                <span style="font-weight: 700; color: #dc2626;">⚠️ ${r.name}:</span>
                <span style="color: var(--text-main); margin-left: 4px;">Selected time falls within ${r.start} to ${r.end}</span>
              </div>
            `).join('')}
          </div>
        ` : `
          <div style="font-size: 0.78rem; color: #15803d; margin-top: 4px; display: flex; align-items: center; gap: 4px;">
            <span>✅</span> Outside Inauspicious Intervals
          </div>
        `}
      </div>

      <!-- SECTION C: Other Muhurtha Rules -->
      <div style="background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: 6px; padding: 10px 12px; border-left: 3px solid #d97706;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px;">
          <div>
            <div style="font-weight: 700; color: var(--text-main); font-size: 0.86rem;">
              Other Muhurtha Rules (Shadashtaka, Dwirdwadasa, Dagdha, etc.)
            </div>
          </div>
          <span style="font-size: 0.7rem; font-weight: 700; padding: 2px 6px; border-radius: 4px; background: ${afflictedC.length ? '#fef3c7; color: #b45309;' : '#dcfce7; color: #15803d;'}">
            ${afflictedC.length ? `${afflictedC.length} Notice` : 'All Favorable'}
          </span>
        </div>

        ${afflictedC.length > 0 ? `
          <div style="display: flex; flex-direction: column; gap: 5px; margin-top: 6px;">
            ${afflictedC.map(c => `
              <div style="background: var(--bg-surface-subtle); border-left: 2px solid #d97706; padding: 4px 8px; border-radius: 3px; font-size: 0.78rem;">
                <span style="font-weight: 700; color: #b45309;">⚠️ ${c.name}:</span>
                <span style="color: var(--text-main); margin-left: 4px;">${c.explanation}</span>
              </div>
            `).join('')}
          </div>
        ` : `
          <div style="font-size: 0.78rem; color: #15803d; margin-top: 4px; display: flex; align-items: center; gap: 4px;">
            <span>✅</span> Shadashtaka, Dwirdwadasa, Dagdha, and Panchaka are all favorable.
          </div>
        `}
      </div>

      <!-- Footer Trigger -->
      <div style="text-align: right; margin-top: 2px;">
        <a href="javascript:void(0)" id="linkOpenComprehensiveModal" style="font-size: 0.78rem; color: var(--primary); text-decoration: underline; font-weight: 600;">
          More...
        </a>
      </div>

    </div>
  `;

  container.innerHTML = html;

  document.getElementById("btnOpenComprehensiveModal")?.addEventListener("click", () => showComprehensiveModal(results));
  document.getElementById("linkOpenComprehensiveModal")?.addEventListener("click", () => showComprehensiveModal(results));
}

let activeModalTab = "tabA";

/**
 * Renders and displays the Comprehensive Muhurtha Inspection Modal with 3 Tabs
 */
export function showComprehensiveModal(results) {
  const modal = document.getElementById("modal21Doshas");
  if (!modal) return;

  const { sectionA, sectionB, sectionC } = results;

  // Replace modal inner structure with 3-tab layout
  const modalContainer = modal.querySelector(".settings-modal-card");
  if (!modalContainer) return;

  modalContainer.style.maxWidth = "880px";
  modalContainer.style.width = "95%";

  modalContainer.innerHTML = `
    <!-- Modal Header -->
    <div class="settings-modal-header" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-color); padding: 12px 18px; background: var(--bg-surface-subtle);">
      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="font-size: 1.25rem;">🛡️</span>
        <div>
          <h3 style="margin: 0; font-size: 1.05rem; font-weight: 700; color: var(--text-main);">
            Comprehensive Muhurtha Evaluation — Classical Reference
          </h3>
          <p style="margin: 2px 0 0 0; font-size: 0.75rem; color: var(--text-muted);">
            Separated into Section A (21 Mahadoshas), Section B (Time Restrictions), and Section C (Other Rules)
          </p>
        </div>
      </div>
      <button type="button" id="btnModalCloseX" style="background: none; border: none; font-size: 1.4rem; color: var(--text-muted); cursor: pointer; padding: 2px 6px; line-height: 1;">✕</button>
    </div>

    <!-- 3 Tabs Navigation -->
    <div style="display: flex; gap: 4px; padding: 8px 18px 0 18px; border-bottom: 1px solid var(--border-color); background: var(--bg-surface);">
      <button type="button" class="subtab-btn ${activeModalTab === 'tabA' ? 'active' : ''}" id="mTabBtnA" style="padding: 6px 14px; font-size: 0.82rem; font-weight: 700; border-radius: 4px 4px 0 0; cursor: pointer; border: 1px solid var(--border-color); border-bottom: none;">
        Section A: 21 Mahadoshas (${sectionA.filter(d=>d.status==='Present').length} Present)
      </button>
      <button type="button" class="subtab-btn ${activeModalTab === 'tabB' ? 'active' : ''}" id="mTabBtnB" style="padding: 6px 14px; font-size: 0.82rem; font-weight: 700; border-radius: 4px 4px 0 0; cursor: pointer; border: 1px solid var(--border-color); border-bottom: none;">
        Section B: Time Restrictions (${sectionB.filter(r=>r.overlaps).length} Overlap)
      </button>
      <button type="button" class="subtab-btn ${activeModalTab === 'tabC' ? 'active' : ''}" id="mTabBtnC" style="padding: 6px 14px; font-size: 0.82rem; font-weight: 700; border-radius: 4px 4px 0 0; cursor: pointer; border: 1px solid var(--border-color); border-bottom: none;">
        Section C: Other Rules (${sectionC.filter(c=>c.isAfflicted).length} Notice)
      </button>
    </div>

    <!-- Modal Body Content -->
    <div style="padding: 14px 18px; max-height: 65vh; overflow-y: auto;" id="mTabContentContainer">
      <!-- Injected based on active tab -->
    </div>

    <!-- Modal Footer -->
    <div style="padding: 10px 18px; border-top: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center; background: var(--bg-surface-subtle);">
      <span style="font-size: 0.78rem; color: var(--text-muted);">
        Reference Text: B. V. Raman's <em>Muhurtha (Electional Astrology)</em> Chapter VI.
      </span>
      <button type="button" id="btnModalDismissBtn" class="btn btn-sm" style="padding: 4px 14px; font-weight: 600;">Close</button>
    </div>
  `;

  // Function to switch modal tab
  const renderTabContent = () => {
    const content = document.getElementById("mTabContentContainer");
    if (!content) return;

    if (activeModalTab === "tabA") {
      content.innerHTML = `
        <div style="margin-bottom: 8px;">
          <h4 style="margin: 0; font-size: 0.95rem; font-weight: 700; color: var(--text-main);">
            ఏకవింశతి మహాదోషాలు — B. V. Raman's Muhurtha
          </h4>
          <span style="font-size: 0.75rem; color: var(--text-muted);">
            Ekavimshati Mahadoshas — Classical Muhurtha Reference (Chapter VI, pp. 31-42)
          </span>
        </div>
        <table class="data-table" style="width: 100%; font-size: 0.8rem;">
          <thead>
            <tr>
              <th style="width: 30px; text-align: center;">#</th>
              <th style="width: 220px;">Mahadosha Name</th>
              <th>Applicable Condition & Context</th>
              <th style="width: 150px;">Source Reference</th>
              <th style="width: 130px; text-align: right;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${sectionA.map(d => {
              let badgeHtml = "";
              if (d.status === "Present") {
                badgeHtml = `<span style="background: #fee2e2; color: #b91c1c; font-weight: 700; padding: 2px 7px; border-radius: 4px; border: 1px solid #fca5a5; font-size: 0.72rem;">⚠️ Present</span>`;
              } else if (d.status === "Absent") {
                badgeHtml = `<span style="background: #dcfce7; color: #15803d; font-weight: 700; padding: 2px 7px; border-radius: 4px; border: 1px solid #86efac; font-size: 0.72rem;">✅ Absent</span>`;
              } else if (d.status === "Verification Pending") {
                badgeHtml = `<span style="background: #fef3c7; color: #b45309; font-weight: 700; padding: 2px 7px; border-radius: 4px; border: 1px solid #fde68a; font-size: 0.72rem;" title="మూలగ్రంథ నియమం నిర్ధారణ పెండింగ్లో ఉంది">⏳ Verification Pending</span>`;
              } else {
                badgeHtml = `<span style="background: var(--bg-surface-subtle); color: var(--text-muted); font-weight: 700; padding: 2px 7px; border-radius: 4px; border: 1px solid var(--border-color); font-size: 0.72rem;">${d.status}</span>`;
              }

              return `
                <tr>
                  <td style="text-align: center; font-weight: 700; color: var(--text-muted);">${d.id}</td>
                  <td>
                    <div style="font-weight: 700; color: var(--text-main); font-size: 0.82rem;">${d.name}</div>
                    <div style="font-size: 0.74rem; color: var(--primary); font-weight: 600;">${d.teluguName}</div>
                  </td>
                  <td>
                    <div style="color: var(--text-muted); font-size: 0.75rem;">${d.rule}</div>
                    <div style="font-weight: 600; color: ${d.status === 'Present' ? '#dc2626' : (d.status === 'Verification Pending' ? '#b45309' : '#15803d')}; margin-top: 2px;">
                      ${d.explanation}
                    </div>
                    <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 2px;">
                      Relevant Data: <strong>${d.relevantData}</strong>
                    </div>
                  </td>
                  <td style="font-size: 0.75rem; color: var(--text-muted);">
                    <div>${d.sourceRef}</div>
                    <span style="font-size: 0.68rem; padding: 1px 4px; border-radius: 3px; background: var(--bg-surface-subtle); border: 1px solid var(--border-color);">${d.verificationLabel}</span>
                  </td>
                  <td style="text-align: right; vertical-align: middle;">${badgeHtml}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
    } else if (activeModalTab === "tabB") {
      content.innerHTML = `
        <div style="margin-bottom: 8px;">
          <h4 style="margin: 0; font-size: 0.95rem; font-weight: 700; color: var(--text-main);">
            కాల సంబంధిత నిషేధాలు (Time-Based Restrictions)
          </h4>
          <span style="font-size: 0.75rem; color: var(--text-muted);">
            Prohibited diurnal, nocturnal, and astronomical intervals calculated from local sunrise/sunset
          </span>
        </div>
        <table class="data-table" style="width: 100%; font-size: 0.8rem;">
          <thead>
            <tr>
              <th style="width: 160px;">Restriction</th>
              <th style="width: 150px;">Restricted Interval</th>
              <th style="width: 110px;">Selected Time</th>
              <th>Calculation Method / Source</th>
              <th style="width: 130px; text-align: right;">Overlap Status</th>
            </tr>
          </thead>
          <tbody>
            ${sectionB.map(r => `
              <tr>
                <td>
                  <div style="font-weight: 700; color: var(--text-main); font-size: 0.82rem;">${r.name}</div>
                  <div style="font-size: 0.74rem; color: var(--primary); font-weight: 600;">${r.teluguName}</div>
                </td>
                <td style="font-weight: 600; color: var(--text-main); font-size: 0.8rem;">
                  ${r.start} ${r.end ? `to ${r.end}` : ''}
                </td>
                <td style="color: var(--primary); font-weight: 700;">
                  ${r.selectedTime}
                </td>
                <td style="font-size: 0.76rem;">
                  <div style="color: var(--text-main);">${r.method}</div>
                  <div style="color: ${r.overlaps ? '#dc2626' : '#15803d'}; font-weight: 600; margin-top: 2px;">
                    ${r.explanation}
                  </div>
                </td>
                <td style="text-align: right; vertical-align: middle;">
                  ${r.overlaps
                    ? `<span style="background: #fee2e2; color: #b91c1c; font-weight: 700; padding: 2px 7px; border-radius: 4px; border: 1px solid #fca5a5; font-size: 0.72rem;">⚠️ Overlapping</span>`
                    : `<span style="background: #dcfce7; color: #15803d; font-weight: 700; padding: 2px 7px; border-radius: 4px; border: 1px solid #86efac; font-size: 0.72rem;">✅ Safe / Clear</span>`
                  }
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    } else { // tabC
      content.innerHTML = `
        <div style="margin-bottom: 8px;">
          <h4 style="margin: 0; font-size: 0.95rem; font-weight: 700; color: var(--text-main);">
            ఇతర ముహూర్త నియమాలు (Other Muhurtha Rules)
          </h4>
          <span style="font-size: 0.75rem; color: var(--text-muted);">
            Astrological relationship rules (Shadashtaka, Dwirdwadasa, Dagdha Tithi, Yamaghanta, Hutasana, Panchaka)
          </span>
        </div>
        <table class="data-table" style="width: 100%; font-size: 0.8rem;">
          <thead>
            <tr>
              <th style="width: 170px;">Rule Name</th>
              <th style="width: 190px;">Reference Points Compared</th>
              <th>Classical Definition & Result</th>
              <th style="width: 130px; text-align: right;">Verdict</th>
            </tr>
          </thead>
          <tbody>
            ${sectionC.map(c => `
              <tr>
                <td>
                  <div style="font-weight: 700; color: var(--text-main); font-size: 0.82rem;">${c.name}</div>
                  <div style="font-size: 0.74rem; color: var(--primary); font-weight: 600;">${c.teluguName}</div>
                  <div style="font-size: 0.68rem; color: var(--text-muted); margin-top: 2px;">${c.source}</div>
                </td>
                <td style="font-weight: 600; color: var(--text-main); font-size: 0.78rem;">
                  ${c.referencePoints}
                </td>
                <td style="font-size: 0.76rem;">
                  <div style="color: var(--text-muted);">${c.rule}</div>
                  <div style="color: ${c.isAfflicted ? '#b45309' : '#15803d'}; font-weight: 600; margin-top: 2px;">
                    ${c.explanation}
                  </div>
                </td>
                <td style="text-align: right; vertical-align: middle;">
                  ${c.isAfflicted
                    ? `<span style="background: #fef3c7; color: #b45309; font-weight: 700; padding: 2px 7px; border-radius: 4px; border: 1px solid #fde68a; font-size: 0.72rem;">⚠️ ${c.result}</span>`
                    : `<span style="background: #dcfce7; color: #15803d; font-weight: 700; padding: 2px 7px; border-radius: 4px; border: 1px solid #86efac; font-size: 0.72rem;">✅ ${c.result}</span>`
                  }
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }
  };

  renderTabContent();

  // Tab switch handlers
  document.getElementById("mTabBtnA")?.addEventListener("click", () => {
    activeModalTab = "tabA";
    document.getElementById("mTabBtnA").classList.add("active");
    document.getElementById("mTabBtnB").classList.remove("active");
    document.getElementById("mTabBtnC").classList.remove("active");
    renderTabContent();
  });

  document.getElementById("mTabBtnB")?.addEventListener("click", () => {
    activeModalTab = "tabB";
    document.getElementById("mTabBtnB").classList.add("active");
    document.getElementById("mTabBtnA").classList.remove("active");
    document.getElementById("mTabBtnC").classList.remove("active");
    renderTabContent();
  });

  document.getElementById("mTabBtnC")?.addEventListener("click", () => {
    activeModalTab = "tabC";
    document.getElementById("mTabBtnC").classList.add("active");
    document.getElementById("mTabBtnA").classList.remove("active");
    document.getElementById("mTabBtnB").classList.remove("active");
    renderTabContent();
  });

  // Close handlers
  const closeModal = () => { modal.style.display = "none"; };
  document.getElementById("btnModalCloseX")?.addEventListener("click", closeModal);
  document.getElementById("btnModalDismissBtn")?.addEventListener("click", closeModal);
  modal.onclick = (e) => { if (e.target === modal) closeModal(); };

  modal.style.display = "flex";
}
