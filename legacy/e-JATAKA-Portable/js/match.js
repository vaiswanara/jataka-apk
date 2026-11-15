// =========================================================================
// e-JATAKA Astro Suite - Marriage Matching (Ashtakuta Vivaha Melanam)
// =========================================================================

import {
  CITIES, RASIS, AK_NAKSHATRAS, AK_RASIS, NAK_NADI, NADI_NAMES,
  NAK_GANA, GANA_NAMES, YONI_NAMES, NAK_YONI, SWORN_ENEMY_PAIRS,
  GRAHA_FRIENDSHIP, PLANET_SHORT_NAMES, NAKSHATRAS, DASHA_SEQUENCE,
  YONI_COMPATIBILITY_MATRIX, VASHYA_MAP, GANA_COMPATIBILITY_MATRIX
} from "./constants.js";
import {
  getNakshatraInfo, getAmshaNadi, getD9MoonSignIndex, calculateHoroscope, calculateAge
} from "./calculations.js";
import { renderMelanaD1Chart, renderVargaChart, initChartTooltips } from "./charts.js";
import {
  initTheme, initSidebarToggle, initSettingsModal, loadSettings, appSettings,
  getSavedProfiles, STORAGE_KEY, setupLocationSearch
} from "./common.js";

export let currentMatchMode = "birth"; // "birth" (Date mode) or "star" (Star mode)
export let currentBrideVarga = { num: 1, name: "Rashi", label: "D1 (Rashi)" };
export let currentGroomVarga = { num: 1, name: "Rashi", label: "D1 (Rashi)" };
export let currentMatchVarga = currentBrideVarga; // for backwards compatibility
let lastCalculatedBrideData = null;
let lastCalculatedGroomData = null;

export let brideLocation = { ...CITIES.vijayawada };
export let groomLocation = { ...CITIES.hyderabad };


// -------------------------------------------------------------------------
// Classical Ashtakuta Sub-Calculations
// -------------------------------------------------------------------------
export function checkKujaDosha(chartResult) {
  if (!chartResult || !chartResult.planetsList) {
    return {
      rawDosha: false,
      hasDosha: false,
      isExempted: false,
      inLagna: false,
      inMoon: false,
      rawInLagna: false,
      rawInMoon: false,
      houseFromLagna: null,
      houseFromMoon: null,
      houseFromVenus: null,
      marsRasi: null,
      cancelReason: null,
      cancelReasons: [],
      desc: "Direct Nakshatra mode (Birth time not provided)"
    };
  }

  const findPlanet = (name) => chartResult.planetsList.find(p => p.name && p.name.toLowerCase() === name);
  const mars = findPlanet("mars");
  if (!mars || mars.rasiIndex === undefined) {
    return {
      rawDosha: false,
      hasDosha: false,
      isExempted: false,
      inLagna: false,
      inMoon: false,
      rawInLagna: false,
      rawInMoon: false,
      houseFromLagna: null,
      houseFromMoon: null,
      houseFromVenus: null,
      marsRasi: null,
      cancelReason: null,
      cancelReasons: [],
      desc: "Mars data unavailable"
    };
  }

  const moon = findPlanet("moon");
  const venus = findPlanet("venus");
  const jupiter = findPlanet("jupiter");
  const mercury = findPlanet("mercury");
  const saturn = findPlanet("saturn");
  const sun = findPlanet("sun");
  const rahu = findPlanet("rahu");
  const ketu = findPlanet("ketu");

  const lagnaRasi = chartResult.lagnaRasi;
  const marsRasi = mars.rasiIndex;
  const moonRasi = (moon && moon.rasiIndex !== undefined)
    ? moon.rasiIndex
    : (chartResult.moonLong !== undefined && chartResult.moonLong !== null ? Math.floor(chartResult.moonLong / 30) : null);
  const venusRasi = (venus && venus.rasiIndex !== undefined) ? venus.rasiIndex : null;

  const houseFromLagna = (lagnaRasi !== undefined && lagnaRasi !== null) ? (((marsRasi - lagnaRasi + 12) % 12) + 1) : null;
  const houseFromMoon = (moonRasi !== null && moonRasi !== undefined) ? (((marsRasi - moonRasi + 12) % 12) + 1) : null;
  const houseFromVenus = (venusRasi !== null && venusRasi !== undefined) ? (((marsRasi - venusRasi + 12) % 12) + 1) : null;

  // Kuja Dosha houses: 2, 4, 7, 8, 12 (South Indian standard where 1st house is excluded)
  const doshaHouses = [2, 4, 7, 8, 12];
  const rawInLagna = houseFromLagna !== null && doshaHouses.includes(houseFromLagna);
  const rawInMoon = houseFromMoon !== null && doshaHouses.includes(houseFromMoon);
  const rawDosha = rawInLagna || rawInMoon;

  const cancelReasons = [];

  if (rawDosha) {
    // 1. Yogakaraka Lagna Exemption (Bhavartha Ratnakara)
    if (lagnaRasi === 3 || lagnaRasi === 4) {
      cancelReasons.push("Mars is Yogakaraka for Cancer/Leo Lagna");
    }

    // 2. Dignity of Mars (Swakshetra, Uccha, Neecha, Friendly)
    if (marsRasi === 0 || marsRasi === 7) {
      cancelReasons.push(`Mars in Own Sign (${RASIS[marsRasi].name})`);
    } else if (marsRasi === 9) {
      cancelReasons.push("Exalted Mars in Capricorn (Uccha)");
    } else if (marsRasi === 3) {
      cancelReasons.push("Debilitated Mars in Cancer (Neecha)");
    } else if (marsRasi === 4 || marsRasi === 10) {
      cancelReasons.push(`Mars in ${RASIS[marsRasi].name} (No Dosha)`);
    }

    // 3. House-Specific Rasi Exceptions
    // (check against houseFromLagna if rawInLagna, and houseFromMoon if rawInMoon)
    const checkHouseSpecific = (h) => {
      if (h === 2 && (marsRasi === 2 || marsRasi === 5)) {
        cancelReasons.push("Mars in 2nd house in Mercury's sign (Gemini/Virgo)");
      } else if (h === 4 && (marsRasi === 0 || marsRasi === 7 || marsRasi === 1 || marsRasi === 6)) {
        cancelReasons.push(`Mars in 4th house in ${RASIS[marsRasi].name}`);
      } else if (h === 7 && (marsRasi === 3 || marsRasi === 9 || marsRasi === 1 || marsRasi === 6)) {
        cancelReasons.push(`Mars in 7th house in ${RASIS[marsRasi].name}`);
      } else if (h === 8 && (marsRasi === 8 || marsRasi === 11 || marsRasi === 3)) {
        cancelReasons.push(`Mars in 8th house in ${RASIS[marsRasi].name}`);
      } else if (h === 12 && (marsRasi === 1 || marsRasi === 6 || marsRasi === 2 || marsRasi === 5)) {
        cancelReasons.push(`Mars in 12th house in ${RASIS[marsRasi].name}`);
      }
    };
    if (rawInLagna && houseFromLagna) checkHouseSpecific(houseFromLagna);
    if (rawInMoon && houseFromMoon) checkHouseSpecific(houseFromMoon);

    // 4. Planetary Conjunctions & Aspects (Graha Yuti & Drishti)
    // Guru-Mangala Yoga (Jupiter Conjunction or Aspect 5, 7, 9)
    if (jupiter && jupiter.rasiIndex !== undefined && jupiter.rasiIndex !== null) {
      const jupConj = marsRasi === jupiter.rasiIndex;
      const jupDist = ((marsRasi - jupiter.rasiIndex + 12) % 12) + 1;
      const jupAsp = [5, 7, 9].includes(jupDist);
      if (jupConj || jupAsp) {
        cancelReasons.push("Guru-Mangala Yoga (Mars conjunct/aspected by Jupiter)");
      }
    }

    // Chandra-Mangala Yoga (Moon Conjunction)
    if (moonRasi !== null && moonRasi !== undefined && marsRasi === moonRasi) {
      cancelReasons.push("Chandra-Mangala Yoga (Mars conjunct Moon)");
    }

    // Natural Benefic Conjunction (Mercury / Venus)
    const mercConj = mercury && mercury.rasiIndex !== undefined && mercury.rasiIndex !== null && marsRasi === mercury.rasiIndex;
    const venusConj = venus && venus.rasiIndex !== undefined && venus.rasiIndex !== null && marsRasi === venus.rasiIndex;
    if (mercConj || venusConj) {
      cancelReasons.push("Mars conjunct Benefic (Mercury/Venus)");
    }

    // Malefic Counter-Balance (Saturn / Rahu / Ketu)
    let satCounter = false;
    if (saturn && saturn.rasiIndex !== undefined && saturn.rasiIndex !== null) {
      const satDist = ((marsRasi - saturn.rasiIndex + 12) % 12) + 1;
      satCounter = [1, 3, 7, 10].includes(satDist);
    }
    const rahuCounter = rahu && rahu.rasiIndex !== undefined && rahu.rasiIndex !== null && marsRasi === rahu.rasiIndex;
    const ketuCounter = ketu && ketu.rasiIndex !== undefined && ketu.rasiIndex !== null && marsRasi === ketu.rasiIndex;
    if (satCounter || rahuCounter || ketuCounter) {
      cancelReasons.push("Mars countered by Saturn/Rahu/Ketu");
    }

    // 5. Motion & Combustion (Vakri / Astangata)
    const isRetro = !!mars.isRetrograde || !!mars.isRetro || (typeof mars.stateTag === "string" && mars.stateTag.includes("R"));
    const isCombust = !!mars.isCombust || !!mars.isComb || (typeof mars.stateTag === "string" && mars.stateTag.includes("C"));
    if (isRetro || isCombust) {
      cancelReasons.push("Mars is Retrograde/Combust");
    }
  }

  // Deduplicate cancelReasons
  const uniqueCancelReasons = Array.from(new Set(cancelReasons));
  const cancelReason = uniqueCancelReasons.length > 0 ? uniqueCancelReasons.join("; ") : null;

  let desc = "No Manglik Dosha (Clean)";
  if (rawDosha) {
    if (cancelReason) {
      desc = `Cancelled by rule: ${cancelReason}`;
    } else {
      const places = [];
      if (rawInLagna) places.push(`house ${houseFromLagna} from Lagna (LH${houseFromLagna})`);
      if (rawInMoon) places.push(`house ${houseFromMoon} from Moon/Janma Rasi (RH${houseFromMoon})`);
      desc = `Kuja Dosha present (Mars in ${places.join(" & ")})`;
    }
  }

  return {
    rawDosha,
    hasDosha: rawDosha && !cancelReason,
    isExempted: rawDosha && !!cancelReason,
    inLagna: rawInLagna && !cancelReason,
    inMoon: rawInMoon && !cancelReason,
    rawInLagna,
    rawInMoon,
    houseFromLagna,
    houseFromMoon,
    houseFromVenus,
    marsRasi,
    cancelReason,
    cancelReasons: uniqueCancelReasons,
    desc
  };
}

export function formatKujaDoshaTag(k, detailed = false) {
  if (!k || !k.hasDosha) {
    if (k && k.isExempted) {
      if (detailed) {
        const rawTags = [];
        if (k.rawInLagna && k.houseFromLagna) rawTags.push(`LH${k.houseFromLagna}`);
        if (k.rawInMoon && k.houseFromMoon) rawTags.push(`RH${k.houseFromMoon}`);
        return rawTags.length > 0 ? `Cancelled (${rawTags.join(", ")})` : "Cancelled";
      }
      return "Cancelled";
    }
    return "Clean";
  }
  const tags = [];
  if (k.inLagna || (k.hasDosha && k.rawInLagna)) tags.push(`LH${k.houseFromLagna}`);
  if (k.inMoon || (k.hasDosha && k.rawInMoon)) tags.push(`RH${k.houseFromMoon}`);
  const tagStr = tags.length > 0 ? tags.join(", ") : (k.houseFromMoon ? `RH${k.houseFromMoon}` : `LH${k.houseFromLagna}`);
  return `Dosha(${tagStr})`;
}

// -------------------------------------------------------------------------
// Classical Kuja Dosha Synastry Evaluation (Samyam & Malefic Counterbalance)
// -------------------------------------------------------------------------
export function checkKujaDoshaSynastry(groomKuja, brideKuja, groomChart, brideChart, groomName = "Groom", brideName = "Bride") {
  if (!groomKuja || !brideKuja) {
    return {
      verdict: "Unknown",
      pillClass: "dosha-pill-clean",
      details: "Incomplete Kuja Dosha data.",
      hasAffliction: false,
      isClean: false,
      isSamyam: false,
      isPartnerNeutralized: false
    };
  }

  // Case 1: Both Clean (neither has raw dosha)
  if (!groomKuja.rawDosha && !brideKuja.rawDosha) {
    return {
      verdict: "Clean (No Dosha)",
      pillClass: "dosha-pill-clean",
      details: "Neither native has Kuja Dosha.",
      hasAffliction: false,
      isClean: true,
      isSamyam: false,
      isPartnerNeutralized: false
    };
  }

  // Case 2: Neither has active dosha, but at least one had raw dosha cancelled by single-chart rules (Dosha Bhanga)
  if (!groomKuja.hasDosha && !brideKuja.hasDosha) {
    let details = "";
    if (groomKuja.isExempted && brideKuja.isExempted) {
      details = `Both charts have Kuja Dosha cancelled by classical rules (${groomName}: ${groomKuja.cancelReason}; ${brideName}: ${brideKuja.cancelReason}).`;
    } else if (groomKuja.isExempted) {
      details = `${groomName}'s Kuja Dosha is cancelled by classical rule: ${groomKuja.cancelReason}. ${brideName} is clean.`;
    } else {
      details = `${brideName}'s Kuja Dosha is cancelled by classical rule: ${brideKuja.cancelReason}. ${groomName} is clean.`;
    }
    return {
      verdict: "Cancelled by Rule",
      pillClass: "dosha-pill-parihara",
      details,
      hasAffliction: false,
      isClean: true,
      isSamyam: false,
      isPartnerNeutralized: false
    };
  }

  // Case 3: Mutual Kuja Dosha (Kuja Dosha Samyam)
  if (groomKuja.hasDosha && brideKuja.hasDosha) {
    const isSameLagnaHouse = groomKuja.rawInLagna && brideKuja.rawInLagna && groomKuja.houseFromLagna === brideKuja.houseFromLagna;
    const isSameMoonHouse = groomKuja.rawInMoon && brideKuja.rawInMoon && groomKuja.houseFromMoon === brideKuja.houseFromMoon;
    let details = "";
    if (isSameLagnaHouse || isSameMoonHouse) {
      details = `Both ${groomName} (${formatKujaDoshaTag(groomKuja)}) and ${brideName} (${formatKujaDoshaTag(brideKuja)}) have Kuja Dosha in symmetrical houses. Perfect mutual cancellation (Sama Kuja Dosha Samyam) applies.`;
    } else {
      details = `Both ${groomName} (${formatKujaDoshaTag(groomKuja)}) and ${brideName} (${formatKujaDoshaTag(brideKuja)}) have Kuja Dosha; mutual cancellation applies (Kuja Dosha Samyam).`;
    }
    return {
      verdict: "Samyam (Neutralized)",
      pillClass: "dosha-pill-parihara",
      details,
      hasAffliction: false,
      isClean: false,
      isSamyam: true,
      isPartnerNeutralized: false
    };
  }

  // Case 4: One has active dosha, the other does not. Check for partner malefic counterbalance (Muhurtha Chintamani)
  // "Saptame chashtame vaapi mande va yadi samsthitah, Rahau vaapi ketau vaapi kuja dosha vinashanam."
  const afflicted = groomKuja.hasDosha
    ? { kuja: groomKuja, name: groomName, chart: groomChart }
    : { kuja: brideKuja, name: brideName, chart: brideChart };
  const partner = groomKuja.hasDosha
    ? { kuja: brideKuja, name: brideName, chart: brideChart }
    : { kuja: groomKuja, name: groomName, chart: groomChart };

  if (partner.chart && partner.chart.planetsList) {
    const pLagna = partner.chart.lagnaRasi;
    const pMoonPlanet = partner.chart.planetsList.find(p => p.name && p.name.toLowerCase() === "moon");
    const pMoon = (pMoonPlanet && pMoonPlanet.rasiIndex !== undefined)
      ? pMoonPlanet.rasiIndex
      : (partner.chart.moonLong !== undefined && partner.chart.moonLong !== null ? Math.floor(partner.chart.moonLong / 30) : null);

    // Get partner's Saturn, Rahu, Ketu, Mars houses
    const getPartnerHouseList = (pName) => {
      const p = partner.chart.planetsList.find(pl => pl.name && pl.name.toLowerCase() === pName);
      if (!p || p.rasiIndex === undefined || p.rasiIndex === null) return [];
      const houses = [];
      if (pLagna !== undefined && pLagna !== null) houses.push(((p.rasiIndex - pLagna + 12) % 12) + 1);
      if (pMoon !== null && pMoon !== undefined) houses.push(((p.rasiIndex - pMoon + 12) % 12) + 1);
      return houses;
    };

    const partnerMalefics = [
      { name: "Saturn", houses: getPartnerHouseList("saturn") },
      { name: "Rahu", houses: getPartnerHouseList("rahu") },
      { name: "Ketu", houses: getPartnerHouseList("ketu") },
      { name: "Mars", houses: getPartnerHouseList("mars") }
    ];

    const activeAfflictedHouses = [];
    if (afflicted.kuja.rawInLagna && afflicted.kuja.houseFromLagna) activeAfflictedHouses.push(afflicted.kuja.houseFromLagna);
    if (afflicted.kuja.rawInMoon && afflicted.kuja.houseFromMoon) activeAfflictedHouses.push(afflicted.kuja.houseFromMoon);

    let partnerCounterReason = null;

    // Check matching house first (e.g. 7th with 7th, 8th with 8th, 4th with 4th, etc.)
    for (const h of activeAfflictedHouses) {
      for (const m of partnerMalefics) {
        if (m.houses.includes(h)) {
          partnerCounterReason = `${partner.name}'s ${m.name} in House ${h}`;
          break;
        }
      }
      if (partnerCounterReason) break;
    }

    // Classical Muhurtha Chintamani rule: If partner has Saturn, Rahu, or Ketu in 7th or 8th house
    if (!partnerCounterReason && (activeAfflictedHouses.includes(7) || activeAfflictedHouses.includes(8))) {
      for (const m of partnerMalefics.filter(pm => pm.name !== "Mars")) {
        const match7or8 = m.houses.find(h => h === 7 || h === 8);
        if (match7or8) {
          partnerCounterReason = `${partner.name}'s ${m.name} in House ${match7or8}`;
          break;
        }
      }
    }

    if (partnerCounterReason) {
      return {
        verdict: "Neutralized by Partner",
        pillClass: "dosha-pill-parihara",
        details: `${afflicted.name}'s Kuja Dosha (${formatKujaDoshaTag(afflicted.kuja)}) is neutralized by ${partnerCounterReason} (Muhurtha Chintamani Parihara).`,
        hasAffliction: false,
        isClean: false,
        isSamyam: false,
        isPartnerNeutralized: true
      };
    }
  }

  // Case 5: Unbalanced Kuja Dosha
  const afflictedTag = formatKujaDoshaTag(afflicted.kuja);
  let warningNote = "";
  if (afflicted.kuja.houseFromLagna === 8 || afflicted.kuja.houseFromMoon === 8) {
    warningNote = " Severe 8th house placement (Mangalya Sthana affliction).";
  }
  return {
    verdict: "Unbalanced Dosha",
    pillClass: "dosha-pill-danger",
    details: `${afflicted.name} has Kuja Dosha (${afflictedTag}); ${partner.name} is Clean without neutralizing malefic.${warningNote} Astrologer discretion needed.`,
    hasAffliction: true,
    isClean: false,
    isSamyam: false,
    isPartnerNeutralized: false
  };
}
export const evaluateKujaDoshaSynastry = checkKujaDoshaSynastry;

export function calculateVashyaScore(gRasi, bRasi) {
  if (gRasi === bRasi) {
    return { pts: 2, remark: "Same Sign - Mutual Harmony & Amenability (2/2)" };
  }
  // Check if Bride's sign is Vashya to Groom's sign (Groom controls Bride)
  const bVashyaToG = (VASHYA_MAP[gRasi] || []).includes(bRasi);
  // Check if Groom's sign is Vashya to Bride's sign (Bride controls Groom)
  const gVashyaToB = (VASHYA_MAP[bRasi] || []).includes(gRasi);

  if (bVashyaToG && gVashyaToB) {
    return { pts: 2, remark: "Mutual Vashya - High Attraction & Magnetic Harmony (2/2)" };
  }
  if (bVashyaToG) {
    return { pts: 2, remark: "Bride's Sign is Vashya to Groom - Favorable Amenability (2/2)" };
  }
  if (gVashyaToB) {
    return { pts: 1, remark: "Groom's Sign is Vashya to Bride - Moderate Amenability (1/2)" };
  }
  return { pts: 0, remark: "No Vashya Relationship - Independent/Neutral (0/2)" };
}

export function calculateGrahaMaitri(gLord, bLord) {
  if (gLord === bLord) return { pts: 5, remark: "Same Rasi Lord - Perfect Psychological Bond (5/5)" };
  const relG2B = (GRAHA_FRIENDSHIP[gLord] && GRAHA_FRIENDSHIP[gLord][bLord]) ?? 0;
  const relB2G = (GRAHA_FRIENDSHIP[bLord] && GRAHA_FRIENDSHIP[bLord][gLord]) ?? 0;

  if (relG2B === 1 && relB2G === 1) return { pts: 5, remark: "Mutual Friends - Strong Mental Harmony (5/5)" };
  if ((relG2B === 1 && relB2G === 0) || (relG2B === 0 && relB2G === 1)) return { pts: 4, remark: "Friend & Neutral - Good Compatibility (4/5)" };
  if (relG2B === 0 && relB2G === 0) return { pts: 3, remark: "Mutual Neutrals - Average Compatibility (3/5)" };
  if ((relG2B === 1 && relB2G === -1) || (relG2B === -1 && relB2G === 1)) return { pts: 1, remark: "Friend & Enemy - Partial Compatibility (1/5)" };
  if ((relG2B === 0 && relB2G === -1) || (relG2B === -1 && relB2G === 0)) return { pts: 0.5, remark: "Neutral & Enemy - Low Compatibility (0.5/5)" };
  return { pts: 0, remark: "Mutual Enemies - Incompatible Views (0/5)" };
}

// -------------------------------------------------------------------------
// Vimshottari Dasha, Dasha Sandhi & Papa Samyam Evaluations
// -------------------------------------------------------------------------
export function getVimshottariDashaDetails(nakInfo, dateStr, timeStr) {
  if (!nakInfo || !dateStr) return null;

  const startLord = nakInfo.lord;
  let startIdx = DASHA_SEQUENCE.findIndex(d => d.lord.toLowerCase() === startLord.toLowerCase());
  if (startIdx === -1) startIdx = 0;

  const firstSpanYears = DASHA_SEQUENCE[startIdx].years;
  const balanceYears = firstSpanYears * (nakInfo.fractionRemaining ?? 0.5);
  const elapsedYears = firstSpanYears - balanceYears;

  const YEAR_MS = 365.2425 * 24 * 3600 * 1000;
  const nowMs = Date.now();

  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm, ss] = (timeStr || "12:00:00").split(":").map(Number);
  const birthDateObj = new Date(Date.UTC(y, m - 1, d, hh, mm, ss || 0));
  let mdStartMs = birthDateObj.getTime();

  for (let mi = 0; mi < 18; mi++) {
    const seqIdx = (startIdx + mi) % 9;
    const mItem = DASHA_SEQUENCE[seqIdx];
    const isBirthMD = (mi === 0);
    const mFullYears = mItem.years;
    const mActualYears = isBirthMD ? balanceYears : mFullYears;
    const mdEndMs = mdStartMs + (mActualYears * YEAR_MS);

    if (nowMs >= mdStartMs && nowMs < mdEndMs) {
      let adStartMs = mdStartMs;
      const nominalElapsedYears = isBirthMD ? elapsedYears : 0;
      let cumNominalYears = 0;

      for (let ai = 0; ai < 9; ai++) {
        const aIdx = (seqIdx + ai) % 9;
        const aItem = DASHA_SEQUENCE[aIdx];
        const aNominalYears = (mFullYears * aItem.years) / 120;
        const nomADStart = cumNominalYears;
        const nomADEnd = cumNominalYears + aNominalYears;
        cumNominalYears = nomADEnd;

        if (isBirthMD && nomADEnd <= nominalElapsedYears) {
          continue;
        }

        let thisADYears = aNominalYears;
        if (isBirthMD && nomADStart < nominalElapsedYears && nomADEnd > nominalElapsedYears) {
          thisADYears = nomADEnd - nominalElapsedYears;
        }

        const adEndMs = adStartMs + (thisADYears * YEAR_MS);

        if (nowMs >= adStartMs && nowMs < adEndMs) {
          let pdStartMs = adStartMs;
          const pdRatio = thisADYears / aNominalYears;

          for (let pi = 0; pi < 9; pi++) {
            const pIdx = (aIdx + pi) % 9;
            const pItem = DASHA_SEQUENCE[pIdx];
            const pdNominalYears = (mFullYears * aItem.years * pItem.years) / (120 * 120);
            const pdActualYears = pdNominalYears * pdRatio;
            const pdEndMs = pdStartMs + (pdActualYears * YEAR_MS);

            if (nowMs >= pdStartMs && nowMs < pdEndMs) {
              const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
              const endD = new Date(pdEndMs);
              const endFormatted = `${String(endD.getDate()).padStart(2, '0')}-${months[endD.getMonth()]}-${endD.getFullYear()}`;
              const sMD = PLANET_SHORT_NAMES[mItem.lord] || mItem.lord.slice(0, 2);
              const sAD = PLANET_SHORT_NAMES[aItem.lord] || aItem.lord.slice(0, 2);
              const sPD = PLANET_SHORT_NAMES[pItem.lord] || pItem.lord.slice(0, 2);
              return {
                mdLord: mItem.lord,
                adLord: aItem.lord,
                pdLord: pItem.lord,
                shortMD: sMD,
                shortAD: sAD,
                shortPD: sPD,
                mdStartMs,
                mdEndMs,
                pdEndMs,
                endFormatted,
                shortStr: `${sMD}-${sAD}-${sPD} (${endFormatted})`,
                str: `${mItem.lord}-${aItem.lord}-${pItem.lord} (Ends: ${endFormatted})`
              };
            }
            pdStartMs = pdEndMs;
          }
          break;
        }
        adStartMs = adEndMs;
      }
      break;
    }
    mdStartMs = mdEndMs;
  }
  return null;
}

export function getCurrentVimshottariDasha(nakInfo, dateStr, timeStr) {
  const details = getVimshottariDashaDetails(nakInfo, dateStr, timeStr);
  return details ? details.str : "";
}

export function checkDashaSandhi(primaryDasha, candDasha) {
  if (!primaryDasha?.mdEndMs || !candDasha?.mdEndMs) {
    return { hasSandhi: false, diffMonths: 999, verdict: "Clear", pillClass: "dosha-pill-clean", desc: "Dasha data not fully available" };
  }
  const diffMs = Math.abs(primaryDasha.mdEndMs - candDasha.mdEndMs);
  const diffMonths = diffMs / (30.4375 * 24 * 3600 * 1000);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const pDate = new Date(primaryDasha.mdEndMs);
  const cDate = new Date(candDasha.mdEndMs);
  const pStr = `${String(pDate.getDate()).padStart(2, '0')}-${months[pDate.getMonth()]}-${pDate.getFullYear()}`;
  const cStr = `${String(cDate.getDate()).padStart(2, '0')}-${months[cDate.getMonth()]}-${cDate.getFullYear()}`;

  if (diffMonths <= 12) {
    const m = Math.round(diffMonths);
    return {
      hasSandhi: true,
      diffMonths,
      verdict: "⚠ Dasha Sandhi",
      pillClass: "dosha-pill-danger",
      desc: `Simultaneous Mahadasha transition within ~${m} months (Primary MD ends: ${pStr}, Candidate MD ends: ${cStr}). Astrological caution advised.`
    };
  } else {
    return {
      hasSandhi: false,
      diffMonths,
      verdict: "✓ Clear (No Sandhi)",
      pillClass: "dosha-pill-clean",
      desc: `Transitions well spaced (Diff: ~${Math.round(diffMonths)} months). Primary: ${pStr}, Candidate: ${cStr}.`
    };
  }
}

export function calculatePapaPoints(chartResult) {
  if (!chartResult || !chartResult.planetsList) {
    return { total: 0, fromLagna: 0, fromMoon: 0, fromVenus: 0 };
  }

  const lagnaRasi = chartResult.lagnaRasi ?? 0;
  const moon = chartResult.planetsList.find(p => p.name.toLowerCase() === "moon");
  const venus = chartResult.planetsList.find(p => p.name.toLowerCase() === "venus");
  const moonRasi = moon ? moon.rasiIndex : Math.floor((chartResult.moonLong || 0) / 30);
  const venusRasi = venus ? venus.rasiIndex : 0;

  const malefics = chartResult.planetsList.filter(p => {
    const n = p.name.toLowerCase();
    return n === "mars" || n === "saturn" || n === "sun" || n === "rahu" || n === "ketu";
  });

  const papaHouses = [1, 2, 4, 7, 8, 12];
  let pointsLagna = 0;
  let pointsMoon = 0;
  let pointsVenus = 0;

  malefics.forEach(p => {
    const name = p.name.toLowerCase();
    const rasi = p.rasiIndex;

    let baseWeight = 1.0;
    if (name === "mars") baseWeight = 1.0;
    else if (name === "saturn") baseWeight = 0.75;
    else if (name === "sun") baseWeight = 0.5;
    else if (name === "rahu" || name === "ketu") baseWeight = 0.5;

    const hL = ((rasi - lagnaRasi + 12) % 12) + 1;
    const hM = ((rasi - moonRasi + 12) % 12) + 1;
    const hV = ((rasi - venusRasi + 12) % 12) + 1;

    if (papaHouses.includes(hL)) {
      const w = (hL === 7 || hL === 8) && (name === "mars" || name === "saturn") ? baseWeight * 1.5 : baseWeight;
      pointsLagna += w;
    }
    if (papaHouses.includes(hM)) {
      const w = (hM === 7 || hM === 8) && (name === "mars" || name === "saturn") ? baseWeight * 1.5 : baseWeight;
      pointsMoon += w * 0.5;
    }
    if (papaHouses.includes(hV)) {
      const w = (hV === 7 || hV === 8) && (name === "mars" || name === "saturn") ? baseWeight * 1.5 : baseWeight;
      pointsVenus += w * 0.5;
    }
  });

  const total = Math.round((pointsLagna + pointsMoon + pointsVenus) * 10) / 10;
  return {
    total,
    fromLagna: Math.round(pointsLagna * 10) / 10,
    fromMoon: Math.round(pointsMoon * 10) / 10,
    fromVenus: Math.round(pointsVenus * 10) / 10
  };
}

export function comparePapaSamyam(groomPapa, bridePapa) {
  const gPts = groomPapa.total;
  const bPts = bridePapa.total;
  const diff = Math.round((gPts - bPts) * 10) / 10;

  if (gPts >= bPts) {
    return {
      gPts,
      bPts,
      diff,
      verdict: "Sama (Balanced)",
      pillClass: "dosha-pill-clean",
      desc: `Groom (${gPts} pts) ≥ Bride (${bPts} pts). Favorable dosha balance.`
    };
  } else if (Math.abs(diff) <= 1.5) {
    return {
      gPts,
      bPts,
      diff,
      verdict: "Sama (Acceptable)",
      pillClass: "dosha-pill-parihara",
      desc: `Groom: ${gPts} pts, Bride: ${bPts} pts (Diff: ${Math.abs(diff)} ≤ 1.5 pts). Tolerable balance.`
    };
  } else {
    return {
      gPts,
      bPts,
      diff,
      verdict: "Vishama (Excess on Bride)",
      pillClass: "dosha-pill-danger",
      desc: `Bride's dosha points (${bPts}) exceed Groom (${gPts}) by ${Math.abs(diff)} pts. Parihara recommended.`
    };
  }
}

// -------------------------------------------------------------------------
// Ashtakuta Calculation Engine (36 Gunas + Amsha Nadi + Amsha Maitri)
// -------------------------------------------------------------------------
export function calculateAshtakuta(groom, bride) {
  const gNak = groom.nakIndex;
  const bNak = bride.nakIndex;
  const gPada = groom.pada;
  const bPada = bride.pada;
  const gRasi = groom.rasiIndex;
  const bRasi = bride.rasiIndex;

  let doshaFlags = {
    nadiDosha: false,
    nadiParihara: false,
    bhakootDosha: false,
    bhakootParihara: false,
    ganaDosha: false,
    ganaParihara: false
  };

  // 1. Nadi Kuta - 8 Points
  const gNadi = NAK_NADI[gNak];
  const bNadi = NAK_NADI[bNak];
  let nadiPts = 0;
  let nadiRemark = "";
  if (gNadi !== bNadi) {
    nadiPts = 8;
    nadiRemark = "Different Nadis - Excellent health & genetic compatibility (8/8)";
  } else {
    doshaFlags.nadiDosha = true;
    nadiPts = 0; // Same Nadi always gets 0 points; classical cancellation does not inflate guna score

    const sameLord = (groom.rasiLord === bride.rasiLord);
    const mutualFriends = (GRAHA_FRIENDSHIP[groom.rasiLord]?.[bride.rasiLord] === 1 &&
      GRAHA_FRIENDSHIP[bride.rasiLord]?.[groom.rasiLord] === 1);
    const sameNakDiffPada = (gNak === bNak && gPada !== bPada);
    const sameNakDiffRasi = (gNak === bNak && gRasi !== bRasi);
    const sameRasiDiffNak = (gRasi === bRasi && gNak !== bNak);

    if (sameLord) {
      doshaFlags.nadiParihara = true;
      nadiRemark = "Rashi Lords are Same. Nadi dosha will be cancelled (0/8)";
    } else if (sameNakDiffRasi) {
      doshaFlags.nadiParihara = true;
      nadiRemark = "Same Nakshatra in different Rasis. Nadi dosha will be cancelled (0/8)";
    } else if (sameNakDiffPada) {
      doshaFlags.nadiParihara = true;
      nadiRemark = "Different Padas in same Nakshatra. Nadi dosha will be cancelled (0/8)";
    } else if (sameRasiDiffNak) {
      doshaFlags.nadiParihara = true;
      nadiRemark = "Different Nakshatras in same Rasi. Nadi dosha will be cancelled (0/8)";
    } else if (mutualFriends) {
      doshaFlags.nadiParihara = true;
      nadiRemark = "Rashi Lords are Friendly. Nadi dosha will be cancelled (0/8)";
    } else {
      doshaFlags.nadiParihara = false;
      nadiRemark = `Same Nadi (${NADI_NAMES[gNadi]}) - Nadi Dosha present (0/8)`;
    }
  }

  // 2. Bhakoot Kuta - 7 Points
  const rasiDistB2G = ((gRasi - bRasi + 12) % 12) + 1;
  const rasiDistG2B = ((bRasi - gRasi + 12) % 12) + 1;
  const distPair = `${rasiDistB2G}/${rasiDistG2B}`;
  let bhakootPts = 0;
  let bhakootRemark = "";

  const auspiciousPairs = [[1, 1], [7, 7], [3, 11], [11, 3], [4, 10], [10, 4]];
  const isAuspiciousPair = auspiciousPairs.some(p => p[0] === rasiDistB2G && p[1] === rasiDistG2B);

  if (isAuspiciousPair) {
    bhakootPts = 7;
    if (rasiDistB2G === 7) bhakootRemark = "Samasaptaka (1/7) - Highly Auspicious, Mutual Harmony (7/7)";
    else if (rasiDistB2G === 3 || rasiDistB2G === 11) bhakootRemark = "Triteeya-Ekadasa (3/11) - Auspicious, Prosperity & Growth (7/7)";
    else if (rasiDistB2G === 4 || rasiDistB2G === 10) bhakootRemark = "Chaturtha-Dasama (4/10) - Auspicious, Family Peace (7/7)";
    else bhakootRemark = "Same Sign (1/1) - Favorable (7/7)";
  } else {
    doshaFlags.bhakootDosha = true;
    bhakootPts = 0; // Dosha present -> 0 points (no extra points upon cancellation)
    const sameLord = (groom.rasiLord === bride.rasiLord);
    const mutualFriends = (GRAHA_FRIENDSHIP[groom.rasiLord]?.[bride.rasiLord] === 1 && GRAHA_FRIENDSHIP[bride.rasiLord]?.[groom.rasiLord] === 1);

    if (sameLord || mutualFriends) {
      doshaFlags.bhakootParihara = true;
      let reason = sameLord ? "Same Rasi Lord" : "Mutual Friendly Rasi Lords";
      bhakootRemark = `Relative signs (${distPair}): Bhakoot Dosha mitigated by classical rule (${reason}) (0/7)`;
    } else {
      if (rasiDistB2G === 6 || rasiDistB2G === 8) {
        bhakootRemark = "Shadastaka (6/8) - Bhakoot Dosha (Adjustment & understanding recommended) (0/7)";
      } else if (rasiDistB2G === 5 || rasiDistB2G === 9) {
        bhakootRemark = "Navapanchama (5/9) - Bhakoot Dosha (Mindfulness recommended) (0/7)";
      } else {
        bhakootRemark = "Dwirdwadasa (2/12) - Bhakoot Dosha (Financial coordination needed) (0/7)";
      }
    }
  }

  // 3. Gana Kuta - 6 Points (Classical 3x3 Matrix + Parihara)
  const gGana = NAK_GANA[gNak];
  const bGana = NAK_GANA[bNak];
  const baseGanaPts = GANA_COMPATIBILITY_MATRIX[gGana][bGana];
  let ganaPts = baseGanaPts;
  let ganaRemark = "";

  if (baseGanaPts === 6) {
    if (gGana === bGana) {
      ganaRemark = `Same Gana (${GANA_NAMES[gGana]}) - Equal Temperament & Mutual Understanding (6/6)`;
    } else {
      ganaRemark = "Groom Deva, Bride Manushya - Good Temperament Match (6/6)";
    }
  } else if (baseGanaPts === 5) {
    ganaRemark = "Groom Manushya, Bride Deva - Favorable Temperament (5/6)";
  } else {
    // baseGanaPts === 0 -> Gana Dosha present
    doshaFlags.ganaDosha = true;

    // Classical Parihara conditions (Pīyūṣadhārā, Muhūrtha Mārtaṇḍa):
    // 1. Same Rasi Lord or Mutual Planetary Friends
    const sameRasiLord = (groom.rasiLord === bride.rasiLord);
    const mutualFriends = (GRAHA_FRIENDSHIP[groom.rasiLord]?.[bride.rasiLord] === 1 &&
      GRAHA_FRIENDSHIP[bride.rasiLord]?.[groom.rasiLord] === 1);
    // 2. Nakshatra distance > 14 (Chaturdaśa-tāraka vyavadhāna)
    const nakDistB2G = ((gNak - bNak + 27) % 27) + 1;
    const isDistanceMitigated = (nakDistB2G > 14);
    // 3. Eka Rasi with different Nakshatra
    const sameRasiDiffNak = (gRasi === bRasi && gNak !== bNak);

    if (sameRasiLord || mutualFriends || isDistanceMitigated || sameRasiDiffNak) {
      doshaFlags.ganaParihara = true;
      let pariharaReason = sameRasiLord ? "same Rasi lord" :
        mutualFriends ? "mutual friendly Rasi lords" :
          sameRasiDiffNak ? "same Rasi" : "Nakshatra distance > 14";
      ganaRemark = `Gana Dosha mitigated by classical rule (${pariharaReason}) (0/6)`;
    } else {
      ganaRemark = "Gana Dosha - Incompatible temperaments (0/6)";
    }
  }

  // 4. Graha Maitri Kuta - 5 Points
  const gmResult = calculateGrahaMaitri(groom.rasiLord, bride.rasiLord);
  const grahaMaitriPts = gmResult.pts;

  // 5. Yoni Kuta - 4 Points (Classical 14x14 Matrix based on Dr. B. V. Raman's Muhurtha Table 2)
  const gYoni = NAK_YONI[gNak];
  const bYoni = NAK_YONI[bNak];
  const yoniPts = YONI_COMPATIBILITY_MATRIX[gYoni][bYoni];
  let yoniRemark = "";
  if (yoniPts === 4) {
    yoniRemark = `Same Yoni (${YONI_NAMES[gYoni]}) - Perfect Biological Harmony (4/4)`;
  } else if (yoniPts === 3) {
    yoniRemark = `Friendly Yonis (${YONI_NAMES[gYoni]} & ${YONI_NAMES[bYoni]}) - Good Affinity (3/4)`;
  } else if (yoniPts === 2) {
    yoniRemark = `Neutral Yonis (${YONI_NAMES[gYoni]} & ${YONI_NAMES[bYoni]}) - Average Compatibility (2/4)`;
  } else if (yoniPts === 1) {
    yoniRemark = `Inimical Yonis (${YONI_NAMES[gYoni]} & ${YONI_NAMES[bYoni]}) - Low Physical Harmony (1/4)`;
  } else {
    yoniRemark = `Sworn Enemy Yonis (${YONI_NAMES[gYoni]} & ${YONI_NAMES[bYoni]}) - Yoni Dosha (0/4)`;
  }

  // 6. Tara Kuta - 3 Points
  const distB2G = ((gNak - bNak + 27) % 27) + 1;
  const taraB2G = (distB2G % 9 === 0) ? 9 : (distB2G % 9);
  const distG2B = ((bNak - gNak + 27) % 27) + 1;
  const taraG2B = (distG2B % 9 === 0) ? 9 : (distG2B % 9);

  const auspiciousTaras = [2, 4, 6, 8, 9];
  const isGoodB2G = auspiciousTaras.includes(taraB2G);
  const isGoodG2B = auspiciousTaras.includes(taraG2B);
  let taraPts = 0;
  const TARA_NAMES = ["", "Janma", "Sampat", "Vipat", "Kshema", "Pratyak", "Sadhana", "Naidhana", "Mitra", "P.Maitri"];

  if (isGoodB2G && isGoodG2B) taraPts = 3;
  else if (isGoodB2G || isGoodG2B) taraPts = 1.5;
  else taraPts = 0;

  // 7. Vashya Kuta - 2 Points
  const vashyaRes = calculateVashyaScore(gRasi, bRasi);
  const vashyaPts = vashyaRes.pts;

  // 8. Varna Kuta - 1 Point
  const gVarnaVal = AK_RASIS[gRasi].varnaVal;
  const bVarnaVal = AK_RASIS[bRasi].varnaVal;
  const VARNA_NAMES = { 4: "Brahmin", 3: "Kshatriya", 2: "Vaishya", 1: "Shudra" };
  const varnaPts = (gVarnaVal >= bVarnaVal) ? 1 : 0;

  const NADI_SIMPLE = ["Aadi", "Madhya", "Antya"];
  const YONI_SIMPLE = [
    "Horse", "Elephant", "Sheep", "Serpent", "Dog", "Cat", "Rat", "Cow",
    "Buffalo", "Tiger", "Deer", "Monkey", "Mongoose", "Lion"
  ];

  // Supplementary Amsha Nadi evaluation (108 Nakshatra Pada classifications)
  const bAmshaNadi = getAmshaNadi(bNak, bPada);
  const gAmshaNadi = getAmshaNadi(gNak, gPada);

  // Supplementary Amsha Maitri evaluation (D9 Navamsha Moon Lords)
  const bD9Rasi = getD9MoonSignIndex(bride);
  const gD9Rasi = getD9MoonSignIndex(groom);
  const bD9Lord = AK_RASIS[bD9Rasi].lord;
  const gD9Lord = AK_RASIS[gD9Rasi].lord;
  const bD9Abbr = PLANET_SHORT_NAMES[bD9Lord] || bD9Lord.slice(0, 2);
  const gD9Abbr = PLANET_SHORT_NAMES[gD9Lord] || gD9Lord.slice(0, 2);
  const amshaMaitriResult = calculateGrahaMaitri(gD9Lord, bD9Lord);

  const kutasInDescendingOrder = [
    {
      id: "nadi",
      name: "Nadi",
      max: 8,
      obtained: nadiPts,
      brideAttr: (nadiPts === 0 && bAmshaNadi) ? `${NADI_SIMPLE[bNadi]} (${bAmshaNadi})` : NADI_SIMPLE[bNadi],
      groomAttr: (nadiPts === 0 && gAmshaNadi) ? `${NADI_SIMPLE[gNadi]} (${gAmshaNadi})` : NADI_SIMPLE[gNadi],
      remark: nadiRemark,
      hasDosha: doshaFlags.nadiDosha,
      isParihara: doshaFlags.nadiParihara
    },
    {
      id: "rashi",
      name: "Rashi",
      max: 7,
      obtained: bhakootPts,
      brideAttr: AK_RASIS[bRasi].name,
      groomAttr: AK_RASIS[gRasi].name,
      remark: bhakootRemark,
      hasDosha: doshaFlags.bhakootDosha,
      isParihara: doshaFlags.bhakootParihara
    },
    {
      id: "gana",
      name: "Gana",
      max: 6,
      obtained: ganaPts,
      brideAttr: GANA_NAMES[bGana],
      groomAttr: GANA_NAMES[gGana],
      remark: ganaRemark,
      hasDosha: doshaFlags.ganaDosha,
      isParihara: doshaFlags.ganaParihara
    },
    {
      id: "maitri",
      name: "Maitri",
      max: 5,
      obtained: grahaMaitriPts,
      brideAttr: (grahaMaitriPts < 3 && bD9Abbr) ? `${AK_RASIS[bRasi].lord} (${bD9Abbr})` : AK_RASIS[bRasi].lord,
      groomAttr: (grahaMaitriPts < 3 && gD9Abbr) ? `${AK_RASIS[gRasi].lord} (${gD9Abbr})` : AK_RASIS[gRasi].lord,
      remark: gmResult.remark
    },
    {
      id: "yoni",
      name: "Yoni",
      max: 4,
      obtained: yoniPts,
      brideAttr: YONI_SIMPLE[bYoni],
      groomAttr: YONI_SIMPLE[gYoni],
      remark: yoniRemark
    },
    {
      id: "tara",
      name: "Tara",
      max: 3,
      obtained: taraPts,
      brideAttr: TARA_NAMES[taraB2G],
      groomAttr: TARA_NAMES[taraG2B]
    },
    {
      id: "vashya",
      name: "Vashya",
      max: 2,
      obtained: vashyaPts,
      brideAttr: AK_RASIS[bRasi].vashya,
      groomAttr: AK_RASIS[gRasi].vashya,
      remark: vashyaRes.remark
    },
    {
      id: "varna",
      name: "Varna",
      max: 1,
      obtained: varnaPts,
      brideAttr: VARNA_NAMES[bVarnaVal],
      groomAttr: VARNA_NAMES[gVarnaVal]
    }
  ];

  const totalObtained = kutasInDescendingOrder.reduce((acc, k) => acc + k.obtained, 0);

  return {
    kutas: kutasInDescendingOrder,
    totalObtained,
    maxTotal: 36,
    doshaFlags,
    amshaNadi: {
      brideNadi: bAmshaNadi,
      groomNadi: gAmshaNadi,
      isSame: bAmshaNadi === gAmshaNadi,
      nadiPts
    },
    amshaMaitri: {
      brideD9Lord: bD9Lord,
      groomD9Lord: gD9Lord,
      brideD9Abbr: bD9Abbr,
      groomD9Abbr: gD9Abbr,
      friendshipScore: amshaMaitriResult.pts,
      friendshipRemark: amshaMaitriResult.remark,
      grahaMaitriPts
    }
  };
}

// -------------------------------------------------------------------------
// UI Data Extraction & Mode Handling
// -------------------------------------------------------------------------
export function setMatchMode(mode) {
  currentMatchMode = (mode === "star" || mode === "nak") ? "star" : "birth";
  const isBirth = (currentMatchMode === "birth");

  const toggleBtn = document.getElementById("akBtnToggleGlobalMode");
  if (toggleBtn) {
    toggleBtn.textContent = isBirth ? "📅" : "⭐";
    toggleBtn.title = isBirth
      ? "Mode: Date of Birth (📅). Click to switch to Star Mode (⭐)"
      : "Mode: Star & Pada (⭐). Click to switch to Date Mode (📅)";
  }

  const bBirthForm = document.getElementById("akBrideBirthForm");
  const bNakForm = document.getElementById("akBrideNakForm");
  if (bBirthForm) bBirthForm.style.display = isBirth ? "flex" : "none";
  if (bNakForm) bNakForm.style.display = isBirth ? "none" : "block";

  const gBirthForm = document.getElementById("akGroomBirthForm");
  const gNakForm = document.getElementById("akGroomNakForm");
  if (gBirthForm) gBirthForm.style.display = isBirth ? "flex" : "none";
  if (gNakForm) gNakForm.style.display = isBirth ? "none" : "block";

  const chartsSection = document.getElementById("akChartsSection");
  if (chartsSection) {
    chartsSection.style.display = isBirth ? "block" : "none";
  }
  const chartsGrid = document.getElementById("akChartsGrid");
  if (chartsGrid) {
    chartsGrid.style.display = isBirth ? "grid" : "none";
  }

  updateQuickInfoBadge("bride");
  updateQuickInfoBadge("groom");
  performMatchCalculation();
}

export function getCardData(card) {
  const capCard = card.charAt(0).toUpperCase() + card.slice(1);
  const isBirthMode = (currentMatchMode === "birth");
  const name = document.getElementById(`ak${capCard}Name`)?.value.trim() || (card === "bride" ? "Bride" : "Groom");

  if (isBirthMode) {
    const dateStr = document.getElementById(`ak${capCard}Date`)?.value || "1995-01-01";
    const timeStr = document.getElementById(`ak${capCard}Time`)?.value || "12:00:00";
    const loc = (card === "bride") ? brideLocation : groomLocation;

    const calcParams = {
      name,
      gender: card === "bride" ? "Female" : "Male",
      dateStr,
      timeStr,
      lat: loc.lat,
      lon: loc.lon,
      alt: loc.alt || 500,
      tzOffset: loc.tz || 5.5,
      ayanamshaMode: appSettings ? appSettings.defaultAyanamsha : 1,
      houseSys: "W"
    };

    const calcResult = calculateHoroscope(calcParams);
    const moonLong = calcResult.moonLong;
    const nakInfo = getNakshatraInfo(moonLong);
    const rasiIndex = Math.floor(moonLong / 30);

    return {
      name,
      dateStr,
      timeStr,
      nakIndex: nakInfo.index,
      nakName: nakInfo.name,
      pada: nakInfo.pada,
      rasiIndex,
      rasiName: `${AK_RASIS[rasiIndex].name} (${AK_RASIS[rasiIndex].sanskrit})`,
      rasiLord: AK_RASIS[rasiIndex].lord,
      calcResult,
      isDirect: false
    };
  } else {
    const nakIndex = parseInt(document.getElementById(`ak${capCard}NakSelect`)?.value || "0", 10);
    const pada = parseInt(document.getElementById(`ak${capCard}PadaSelect`)?.value || "1", 10);
    const rasiIndex = Math.floor((nakIndex * 4 + (pada - 1)) / 9) % 12;

    return {
      name,
      dateStr: null,
      timeStr: null,
      nakIndex,
      nakName: AK_NAKSHATRAS[nakIndex].name,
      pada,
      rasiIndex,
      rasiName: `${AK_RASIS[rasiIndex].name} (${AK_RASIS[rasiIndex].sanskrit})`,
      rasiLord: AK_RASIS[rasiIndex].lord,
      calcResult: null,
      isDirect: true
    };
  }
}

export function updateQuickInfoBadge(card) {
  try {
    const data = getCardData(card);
    const capCard = card.charAt(0).toUpperCase() + card.slice(1);
    const nakEl = document.getElementById(`ak${capCard}DisplayNak`);
    const rasiEl = document.getElementById(`ak${capCard}DisplayRasi`);
    if (nakEl) nakEl.textContent = `${data.nakName} - Pada ${data.pada}`;
    if (rasiEl) rasiEl.textContent = `${data.rasiName}`;
  } catch (_) { }
}

export function populateAshtakutaProfileDropdowns() {
  const gSel = document.getElementById("akGroomProfileSelect");
  const bSel = document.getElementById("akBrideProfileSelect");
  if (!gSel || !bSel) return;

  const currentG = gSel.value;
  const currentB = bSel.value;

  gSel.innerHTML = `<option value="">-- Choose saved profile --</option>`;
  bSel.innerHTML = `<option value="">-- Choose saved profile --</option>`;

  const profiles = getSavedProfiles();

  profiles.forEach((p, idx) => {
    const gender = (p.gender || "").trim().toLowerCase();
    const isMale = gender === "male";
    const isFemale = gender === "female";
    const isUnspecified = !isMale && !isFemale;

    // Groom dropdown: Male or unspecified profiles
    if (isMale || isUnspecified) {
      const optG = document.createElement("option");
      optG.value = idx;
      optG.textContent = `${p.name} (${p.gender || "Native"}, ${p.dateStr})`;
      gSel.appendChild(optG);
    }

    // Bride dropdown: Female or unspecified profiles
    if (isFemale || isUnspecified) {
      const optB = document.createElement("option");
      optB.value = idx;
      optB.textContent = `${p.name} (${p.gender || "Native"}, ${p.dateStr})`;
      bSel.appendChild(optB);
    }
  });

  if (currentG) gSel.value = currentG;
  if (currentB) bSel.value = currentB;
}

export function loadProfileIntoCard(card, profileIdx) {
  if (profileIdx === "") return;
  const profiles = getSavedProfiles();
  const p = profiles[parseInt(profileIdx, 10)];
  if (!p) return;

  const capCard = card.charAt(0).toUpperCase() + card.slice(1);
  const nameInput = document.getElementById(`ak${capCard}Name`);
  const dateInput = document.getElementById(`ak${capCard}Date`);
  const timeInput = document.getElementById(`ak${capCard}Time`);
  const cityInput = document.getElementById(`ak${capCard}CityInput`);

  if (nameInput) nameInput.value = p.name || "";
  if (dateInput) dateInput.value = p.dateStr || "";
  if (timeInput) timeInput.value = p.timeStr || "12:00:00";

  if (p.location && p.location.lat !== undefined) {
    if (card === "bride") brideLocation = { ...p.location };
    else groomLocation = { ...p.location };
    if (cityInput) cityInput.value = p.location.name || p.location.label || "";
  } else if (p.cityKey && CITIES[p.cityKey]) {
    if (card === "bride") brideLocation = { ...CITIES[p.cityKey] };
    else groomLocation = { ...CITIES[p.cityKey] };
    if (cityInput) cityInput.value = CITIES[p.cityKey].name;
  } else if (p.cityName) {
    const found = Object.keys(CITIES).find(k => CITIES[k].name.toLowerCase() === p.cityName.toLowerCase());
    if (found) {
      if (card === "bride") brideLocation = { ...CITIES[found] };
      else groomLocation = { ...CITIES[found] };
    }
    if (cityInput) cityInput.value = p.cityName;
  }

  setMatchMode("birth");
  updateQuickInfoBadge(card);
  performMatchCalculation();
}

export function swapGroomAndBride() {
  const gName = document.getElementById("akGroomName")?.value;
  const gDate = document.getElementById("akGroomDate")?.value;
  const gTime = document.getElementById("akGroomTime")?.value;
  const gNak = document.getElementById("akGroomNakSelect")?.value;
  const gPada = document.getElementById("akGroomPadaSelect")?.value;
  const gRasi = document.getElementById("akGroomRasiSelect")?.value;

  const bName = document.getElementById("akBrideName")?.value;
  const bDate = document.getElementById("akBrideDate")?.value;
  const bTime = document.getElementById("akBrideTime")?.value;
  const bNak = document.getElementById("akBrideNakSelect")?.value;
  const bPada = document.getElementById("akBridePadaSelect")?.value;
  const bRasi = document.getElementById("akBrideRasiSelect")?.value;

  // Swap locations
  const tempLoc = { ...brideLocation };
  brideLocation = { ...groomLocation };
  groomLocation = tempLoc;

  document.getElementById("akGroomName").value = bName || "";
  document.getElementById("akGroomDate").value = bDate || "";
  document.getElementById("akGroomTime").value = bTime || "";
  if (document.getElementById("akGroomCityInput")) document.getElementById("akGroomCityInput").value = groomLocation.name || "Hyderabad";
  if (document.getElementById("akGroomNakSelect")) document.getElementById("akGroomNakSelect").value = bNak || "0";
  if (document.getElementById("akGroomPadaSelect")) document.getElementById("akGroomPadaSelect").value = bPada || "1";
  if (document.getElementById("akGroomRasiSelect")) document.getElementById("akGroomRasiSelect").value = bRasi || "0";

  document.getElementById("akBrideName").value = gName || "";
  document.getElementById("akBrideDate").value = gDate || "";
  document.getElementById("akBrideTime").value = gTime || "";
  if (document.getElementById("akBrideCityInput")) document.getElementById("akBrideCityInput").value = brideLocation.name || "Vijayawada";
  if (document.getElementById("akBrideNakSelect")) document.getElementById("akBrideNakSelect").value = gNak || "0";
  if (document.getElementById("akBridePadaSelect")) document.getElementById("akBridePadaSelect").value = gPada || "1";
  if (document.getElementById("akBrideRasiSelect")) document.getElementById("akBrideRasiSelect").value = gRasi || "0";

  if (document.getElementById("akGroomProfileSelect")) document.getElementById("akGroomProfileSelect").value = "";
  if (document.getElementById("akBrideProfileSelect")) document.getElementById("akBrideProfileSelect").value = "";

  updateQuickInfoBadge("bride");
  updateQuickInfoBadge("groom");

  const resSec = document.getElementById("akResultsSection");
  if (resSec && resSec.style.display !== "none") {
    performMatchCalculation();
  }
}

export function resetMatchView() {
  brideLocation = { ...CITIES.vijayawada };
  groomLocation = { ...CITIES.hyderabad };

  document.getElementById("akBrideName").value = "Bride";
  document.getElementById("akBrideDate").value = "1998-08-20";
  document.getElementById("akBrideTime").value = "10:15:00";
  if (document.getElementById("akBrideCityInput")) document.getElementById("akBrideCityInput").value = "Vijayawada";

  document.getElementById("akGroomName").value = "Groom";
  document.getElementById("akGroomDate").value = "1995-05-15";
  document.getElementById("akGroomTime").value = "06:30:00";
  if (document.getElementById("akGroomCityInput")) document.getElementById("akGroomCityInput").value = "Hyderabad";

  document.getElementById("akBrideProfileSelect").value = "";
  document.getElementById("akGroomProfileSelect").value = "";

  setMatchMode("birth");
  updateQuickInfoBadge("bride");
  updateQuickInfoBadge("groom");

  currentBrideVarga = { num: 1, name: "Rashi", label: "D1 (Rashi)" };
  currentGroomVarga = { num: 1, name: "Rashi", label: "D1 (Rashi)" };
  currentMatchVarga = currentBrideVarga;
  lastCalculatedBrideData = null;
  lastCalculatedGroomData = null;

  ["bride", "groom"].forEach(person => {
    const vDropdown = document.getElementById(`${person}VargaDropdown`);
    if (vDropdown) {
      vDropdown.style.display = "none";
      vDropdown.querySelectorAll(".varga-opt-btn").forEach(b => {
        if (b.dataset.varga === "1") b.classList.add("active");
        else b.classList.remove("active");
      });
    }
    const vLabel = document.getElementById(`${person}VargaActiveLabel`);
    if (vLabel) vLabel.textContent = "D1 (Rashi)";
  });

  const chartsSection = document.getElementById("akChartsSection");
  if (chartsSection) chartsSection.style.display = "none";

  const resSec = document.getElementById("akResultsSection");
  if (resSec) resSec.style.display = "none";

  const noteCard = document.getElementById("akSupplementaryNoteCard");
  if (noteCard) noteCard.style.display = "none";
  const noteContent = document.getElementById("akNoteCardContent");
  if (noteContent) noteContent.innerHTML = "";
}

// -------------------------------------------------------------------------
// Render Comparative Kundali Charts (D1 - D60 Divisional Charts)
// -------------------------------------------------------------------------
export function renderBrideChart(brideData = lastCalculatedBrideData, varga = currentBrideVarga) {
  if (!brideData || !brideData.calcResult) return;
  currentBrideVarga = varga;
  renderVargaChart("akBrideSouthGrid", brideData, varga.num, varga.name);
  const bDateVal = brideData.birthDate || document.getElementById("akBrideDate")?.value;
  const bAge = calculateAge(bDateVal);
  const ageStr = bAge !== null ? `(${bAge})` : "";
  const bTitle = document.getElementById("akBrideChartTitle");
  if (bTitle) bTitle.textContent = `👧 Bride${ageStr} — D${varga.num} ${varga.name} Chart`;
  const vLabel = document.getElementById("brideVargaActiveLabel");
  if (vLabel) vLabel.textContent = varga.label;
}

export function renderGroomChart(groomData = lastCalculatedGroomData, varga = currentGroomVarga) {
  if (!groomData || !groomData.calcResult) return;
  currentGroomVarga = varga;
  renderVargaChart("akGroomSouthGrid", groomData, varga.num, varga.name);
  const gDateVal = groomData.birthDate || document.getElementById("akGroomDate")?.value;
  const gAge = calculateAge(gDateVal);
  const ageStr = gAge !== null ? `(${gAge})` : "";
  const gTitle = document.getElementById("akGroomChartTitle");
  if (gTitle) gTitle.textContent = `👦 Groom${ageStr} — D${varga.num} ${varga.name} Chart`;
  const vLabel = document.getElementById("groomVargaActiveLabel");
  if (vLabel) vLabel.textContent = varga.label;
}

export function renderComparativeCharts(brideData, groomData) {
  const chartsSection = document.getElementById("akChartsSection");
  const chartsGrid = document.getElementById("akChartsGrid");
  const isDateMode = (currentMatchMode === "birth" && brideData && groomData && brideData.calcResult && groomData.calcResult);

  if (chartsSection) chartsSection.style.display = isDateMode ? "block" : "none";
  if (chartsGrid) chartsGrid.style.display = isDateMode ? "grid" : "none";

  if (!isDateMode) return;

  renderBrideChart(brideData, currentBrideVarga);
  renderGroomChart(groomData, currentGroomVarga);
}

// -------------------------------------------------------------------------
// Perform Match Calculation & Render Results
// -------------------------------------------------------------------------
export function performMatchCalculation() {
  try {
    const brideData = getCardData("bride");
    const groomData = getCardData("groom");
    lastCalculatedBrideData = brideData;
    lastCalculatedGroomData = groomData;

    const match = calculateAshtakuta(groomData, brideData);
    const score = match.totalObtained;
    const pct = Math.round((score / 36) * 100);

    // Show Results Section
    const resSec = document.getElementById("akResultsSection");
    if (resSec) resSec.style.display = "block";

    // 1. Update Top Bride & Groom Summary Details
    const bDateVal = document.getElementById("akBrideDate")?.value || brideData.birthDate;
    const gDateVal = document.getElementById("akGroomDate")?.value || groomData.birthDate;
    const bAge = calculateAge(bDateVal);
    const gAge = calculateAge(gDateVal);

    const sBBadge = document.getElementById("akSummaryBrideBadge");
    const sGBadge = document.getElementById("akSummaryGroomBadge");
    if (sBBadge) sBBadge.textContent = bAge !== null ? `👧 Bride(${bAge})` : `👧 Bride`;
    if (sGBadge) sGBadge.textContent = gAge !== null ? `👦 Groom(${gAge})` : `👦 Groom`;

    const thBride = document.getElementById("akTableBrideHeader");
    const thGroom = document.getElementById("akTableGroomHeader");
    if (thBride) thBride.textContent = bAge !== null ? `👧 Bride(${bAge})` : `Bride`;
    if (thGroom) thGroom.textContent = gAge !== null ? `👦 Groom(${gAge})` : `Groom`;

    const sBName = document.getElementById("akSummaryBrideName");
    const sBNak = document.getElementById("akSummaryBrideNak");
    const sBRasi = document.getElementById("akSummaryBrideRasi");
    const sBKuja = document.getElementById("akSummaryBrideKuja");
    const sBPapa = document.getElementById("akSummaryBridePapa");
    const sBDasha = document.getElementById("akSummaryBrideDasha");
    const sBSandhi = document.getElementById("akSummaryBrideSandhi");

    const sGName = document.getElementById("akSummaryGroomName");
    const sGNak = document.getElementById("akSummaryGroomNak");
    const sGRasi = document.getElementById("akSummaryGroomRasi");
    const sGKuja = document.getElementById("akSummaryGroomKuja");
    const sGPapa = document.getElementById("akSummaryGroomPapa");
    const sGDasha = document.getElementById("akSummaryGroomDasha");
    const sGSandhi = document.getElementById("akSummaryGroomSandhi");

    if (sBName) sBName.textContent = brideData.name;
    if (sBNak) sBNak.textContent = `${brideData.nakName}-${brideData.pada}`;
    if (sBRasi) sBRasi.textContent = AK_RASIS[brideData.rasiIndex].name;

    if (sGName) sGName.textContent = groomData.name;
    if (sGNak) sGNak.textContent = `${groomData.nakName}-${groomData.pada}`;
    if (sGRasi) sGRasi.textContent = AK_RASIS[groomData.rasiIndex].name;

    if (currentMatchMode === "birth" && brideData.calcResult && groomData.calcResult) {
      // Kuja Dosha & Synastry Cancellation
      const bKuja = checkKujaDosha(brideData.calcResult);
      const gKuja = checkKujaDosha(groomData.calcResult);
      const kujaSynastry = checkKujaDoshaSynastry(gKuja, bKuja, groomData.calcResult, brideData.calcResult, groomData.name, brideData.name);

      const renderKuja = (k) => {
        if (!k.hasDosha) {
          if (k.isExempted) {
            const rawTags = [];
            if (k.rawInLagna && k.houseFromLagna) rawTags.push(`LH${k.houseFromLagna}`);
            if (k.rawInMoon && k.houseFromMoon) rawTags.push(`RH${k.houseFromMoon}`);
            const rawStr = rawTags.length > 0 ? ` (${rawTags.join(", ")})` : "";
            return `<span style="color: #16a34a; font-weight: 700; cursor: help;" title="${k.cancelReason || 'Cancelled by rule'}">Cancelled${rawStr}</span>`;
          }
          return `<span style="color: #16a34a; font-weight: 700;">Clean</span>`;
        }
        const tag = formatKujaDoshaTag(k);
        if (kujaSynastry.isSamyam) {
          return `<span style="color: #2563eb; font-weight: 700; cursor: help;" title="${kujaSynastry.details}">${tag} <span style="font-size:0.71rem; color:#16a34a;">(Samyam)</span></span>`;
        }
        if (kujaSynastry.isPartnerNeutralized) {
          return `<span style="color: #16a34a; font-weight: 700; cursor: help;" title="${kujaSynastry.details}">${tag} <span style="font-size:0.71rem;">(Neutralized)</span></span>`;
        }
        return `<span style="color: #dc2626; font-weight: 700; cursor: help;" title="${k.desc || ''}">${tag}</span>`;
      };
      if (sBKuja) sBKuja.innerHTML = renderKuja(bKuja);
      if (sGKuja) sGKuja.innerHTML = renderKuja(gKuja);

      // Papa Samyam
      const bPapa = calculatePapaPoints(brideData.calcResult);
      const gPapa = calculatePapaPoints(groomData.calcResult);
      const pComp = comparePapaSamyam(gPapa, bPapa);

      if (sBPapa) {
        sBPapa.innerHTML = `<strong>${bPapa.total} pts</strong> <span style="font-size:0.71rem; color:var(--text-muted);">(L:${bPapa.fromLagna} M:${bPapa.fromMoon})</span>`;
      }
      if (sGPapa) {
        const diffColor = pComp.diff >= 0 ? "#16a34a" : "#dc2626";
        const diffTag = pComp.diff >= 0 ? "(Sama)" : `(${Math.abs(pComp.diff)} diff)`;
        sGPapa.innerHTML = `<strong>${gPapa.total} pts</strong> <span style="font-size:0.71rem; color:${diffColor}; font-weight:700;">${diffTag}</span>`;
      }

      // Vimshottari Dasha: MD-AD-PD <End Date>
      const bNakInfo = {
        index: brideData.nakIndex,
        lord: NAKSHATRAS[brideData.nakIndex].lord,
        fractionRemaining: (1 - ((brideData.calcResult.moonLong % (360 / 27)) / (360 / 27)))
      };
      const gNakInfo = {
        index: groomData.nakIndex,
        lord: NAKSHATRAS[groomData.nakIndex].lord,
        fractionRemaining: (1 - ((groomData.calcResult.moonLong % (360 / 27)) / (360 / 27)))
      };
      const bDasha = getVimshottariDashaDetails(bNakInfo, brideData.dateStr, brideData.timeStr);
      const gDasha = getVimshottariDashaDetails(gNakInfo, groomData.dateStr, groomData.timeStr);

      if (sBDasha) sBDasha.innerHTML = bDasha ? `<strong>${bDasha.shortMD}-${bDasha.shortAD}-${bDasha.shortPD}</strong> <span style="color:var(--text-muted); font-size:0.71rem;">${bDasha.endFormatted}</span>` : "--";
      if (sGDasha) sGDasha.innerHTML = gDasha ? `<strong>${gDasha.shortMD}-${gDasha.shortAD}-${gDasha.shortPD}</strong> <span style="color:var(--text-muted); font-size:0.71rem;">${gDasha.endFormatted}</span>` : "--";

      // Dasha Sandhi
      const sandhi = checkDashaSandhi(bDasha, gDasha);
      const sandhiHtml = sandhi.hasSandhi
        ? `<span style="color: #dc2626; font-weight: 700;">⚠ Sandhi (${Math.round(sandhi.diffMonths || 0)}m)</span>`
        : `<span style="color: #16a34a; font-weight: 700;">✓ Clear</span>`;

      if (sBSandhi) sBSandhi.innerHTML = sandhiHtml;
      if (sGSandhi) sGSandhi.innerHTML = sandhiHtml;

    } else {
      // Star Mode
      if (sBKuja) sBKuja.innerHTML = `<span style="color: var(--text-muted); font-weight: normal;">--</span>`;
      if (sGKuja) sGKuja.innerHTML = `<span style="color: var(--text-muted); font-weight: normal;">--</span>`;
      if (sBPapa) sBPapa.innerHTML = `<span style="color: var(--text-muted); font-weight: normal;">--</span>`;
      if (sGPapa) sGPapa.innerHTML = `<span style="color: var(--text-muted); font-weight: normal;">--</span>`;
      if (sBDasha) sBDasha.innerHTML = `<span style="color: var(--text-muted); font-weight: normal;">--</span>`;
      if (sGDasha) sGDasha.innerHTML = `<span style="color: var(--text-muted); font-weight: normal;">--</span>`;
      if (sBSandhi) sBSandhi.innerHTML = `<span style="color: var(--text-muted); font-weight: normal;">--</span>`;
      if (sGSandhi) sGSandhi.innerHTML = `<span style="color: var(--text-muted); font-weight: normal;">--</span>`;
    }

    // 2. Update Center Score Circle & Verdict
    const scoreEl = document.getElementById("akScoreTotal");
    const percentEl = document.getElementById("akScorePercent");
    const circleEl = document.getElementById("akScoreCircle");
    const verdictTitleEl = document.getElementById("akVerdictTitle");

    if (scoreEl) scoreEl.textContent = score % 1 === 0 ? score : score.toFixed(1);
    if (percentEl) percentEl.textContent = `(${pct}%)`;

    if (score >= 28) {
      if (circleEl) { circleEl.style.borderColor = "#16a34a"; circleEl.style.color = "#16a34a"; }
      if (verdictTitleEl) { verdictTitleEl.textContent = "Excellent"; verdictTitleEl.style.color = "#15803d"; }
    } else if (score >= 18) {
      if (circleEl) { circleEl.style.borderColor = "#d97706"; circleEl.style.color = "#d97706"; }
      if (verdictTitleEl) { verdictTitleEl.textContent = "Acceptable"; verdictTitleEl.style.color = "#b45309"; }
    } else {
      if (circleEl) { circleEl.style.borderColor = "#dc2626"; circleEl.style.color = "#dc2626"; }
      if (verdictTitleEl) { verdictTitleEl.textContent = "Incompatible"; verdictTitleEl.style.color = "#b91c1c"; }
    }

    // 3. Populate Ashtakuta Report Table
    const tBody = document.getElementById("akKutaTableBody");
    if (tBody) {
      tBody.innerHTML = "";
      match.kutas.forEach(k => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td class="col-kuta">${k.name}</td>
          <td class="col-bride">${k.brideAttr}</td>
          <td class="col-groom">${k.groomAttr}</td>
          <td class="col-max">${k.max}</td>
          <td class="col-score">${k.obtained % 1 === 0 ? k.obtained : k.obtained.toFixed(1)}</td>
        `;
        tBody.appendChild(tr);
      });
    }

    const tPercentCell = document.getElementById("akTablePercentCell");
    const tScoreCell = document.getElementById("akTableTotalScoreCell");
    if (tPercentCell) tPercentCell.textContent = `${pct}%`;
    if (tScoreCell) tScoreCell.textContent = score % 1 === 0 ? score : score.toFixed(1);

    // Render Dosha & Classical Cancellation (Parihara) Notes right below the table
    const pariharaNotesEl = document.getElementById("akTablePariharaNotes");
    if (pariharaNotesEl) {
      let notesHtml = "";
      const df = match.doshaFlags;

      if (df) {
        if (df.nadiDosha) {
          const bg = df.nadiParihara ? "rgba(22, 163, 74, 0.08)" : "rgba(220, 38, 38, 0.08)";
          const border = df.nadiParihara ? "#16a34a" : "#dc2626";
          const icon = df.nadiParihara ? "🛡️" : "⚠️";
          const title = df.nadiParihara ? "Nadi Dosha Cancelled (Parihara)" : "Nadi Dosha Present";
          notesHtml += `
            <div style="background: ${bg}; border-left: 3.5px solid ${border}; padding: 6px 10px; border-radius: 4px; font-size: 0.77rem; line-height: 1.35; margin-bottom: 5px;">
              <strong style="color: ${border};">${icon} ${title}:</strong> ${match.kutas.find(k => k.id === 'nadi')?.remark || ''}
            </div>
          `;
        }
        if (df.bhakootDosha) {
          const bg = df.bhakootParihara ? "rgba(22, 163, 74, 0.08)" : "rgba(220, 38, 38, 0.08)";
          const border = df.bhakootParihara ? "#16a34a" : "#dc2626";
          const icon = df.bhakootParihara ? "🛡️" : "⚠️";
          const title = df.bhakootParihara ? "Bhakoot Dosha Cancelled (Parihara)" : "Bhakoot Dosha Present";
          notesHtml += `
            <div style="background: ${bg}; border-left: 3.5px solid ${border}; padding: 6px 10px; border-radius: 4px; font-size: 0.77rem; line-height: 1.35; margin-bottom: 5px;">
              <strong style="color: ${border};">${icon} ${title}:</strong> ${match.kutas.find(k => k.id === 'rashi')?.remark || ''}
            </div>
          `;
        }
        if (df.ganaDosha) {
          const bg = df.ganaParihara ? "rgba(22, 163, 74, 0.08)" : "rgba(220, 38, 38, 0.08)";
          const border = df.ganaParihara ? "#16a34a" : "#dc2626";
          const icon = df.ganaParihara ? "🛡️" : "⚠️";
          const title = df.ganaParihara ? "Gana Dosha Cancelled (Parihara)" : "Gana Dosha Present";
          notesHtml += `
            <div style="background: ${bg}; border-left: 3.5px solid ${border}; padding: 6px 10px; border-radius: 4px; font-size: 0.77rem; line-height: 1.35; margin-bottom: 5px;">
              <strong style="color: ${border};">${icon} ${title}:</strong> ${match.kutas.find(k => k.id === 'gana')?.remark || ''}
            </div>
          `;
        }
      }

      if (currentMatchMode === "birth" && brideData.calcResult && groomData.calcResult) {
        const bKuja = checkKujaDosha(brideData.calcResult);
        const gKuja = checkKujaDosha(groomData.calcResult);
        const kujaSynastry = checkKujaDoshaSynastry(gKuja, bKuja, groomData.calcResult, brideData.calcResult, groomData.name, brideData.name);

        if (bKuja.rawDosha || gKuja.rawDosha) {
          const isAfflicted = kujaSynastry.hasAffliction;
          const bg = !isAfflicted ? "rgba(22, 163, 74, 0.08)" : "rgba(220, 38, 38, 0.08)";
          const border = !isAfflicted ? "#16a34a" : "#dc2626";
          const icon = !isAfflicted ? "🛡️" : "⚠️";
          const title = !isAfflicted ? `Kuja Dosha: ${kujaSynastry.verdict}` : `Kuja Dosha: Unbalanced Affliction`;
          notesHtml += `
            <div style="background: ${bg}; border-left: 3.5px solid ${border}; padding: 6px 10px; border-radius: 4px; font-size: 0.77rem; line-height: 1.35; margin-bottom: 5px;">
              <strong style="color: ${border};">${icon} ${title}:</strong> ${kujaSynastry.details}
            </div>
          `;
        }
      }
      pariharaNotesEl.innerHTML = notesHtml;
    }

    // 4. Render Side-by-Side Comparative Kundali Charts (Date Mode only)
    renderComparativeCharts(brideData, groomData);

    // 5. Update Supplementary Analysis Note Card (Amsha Nadi when Nadi=0; Amsha Maitri when Maitri weak < 3)
    const noteCard = document.getElementById("akSupplementaryNoteCard");
    const noteContent = document.getElementById("akNoteCardContent");
    if (noteCard && noteContent) {
      const showAmshaNadi = Boolean(match.amshaNadi && match.amshaNadi.nadiPts === 0);
      const showAmshaMaitri = Boolean(match.amshaMaitri && match.amshaMaitri.grahaMaitriPts < 3);

      if (showAmshaNadi || showAmshaMaitri) {
        noteCard.style.display = "block";
        let html = "";
        if (showAmshaNadi) {
          const an = match.amshaNadi;
          const statusStr = an.isSame ? "Same Amsha Nadi" : "Different Amsha Nadis";
          const statusColor = an.isSame ? "#dc2626" : "#16a34a";
          html += `
            <div class="ak-note-item" style="background: var(--bg-surface-subtle, rgba(0,0,0,0.02)); border: 1px solid var(--border-color); border-left: 3.5px solid #d97706; border-radius: var(--radius-sm, 6px); padding: 8px 12px; margin-bottom: ${showAmshaMaitri ? '8px' : '0'};">
              <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 3px;">
                <strong style="color: var(--primary, #d97706); font-size: 0.85rem;">☸️ Amsha Nadi (108 Pada System):</strong>
                <span style="font-size: 0.78rem; font-weight: 700; color: ${statusColor};">${statusStr}</span>
              </div>
              <div style="font-size: 0.82rem; line-height: 1.45;">Bride: <strong>${an.brideNadi}</strong> | Groom: <strong>${an.groomNadi}</strong> — ${an.isSame ? "Both natives share the same Amsha Nadi." : "Natives have different Amsha Nadis (Favorable genetic harmony)."}</div>
              <div style="color: var(--text-muted); font-size: 0.74rem; margin-top: 2px;">* Supplementary reference based on 108 Nakshatra Padas. Reference only; does not modify the D1 Nadi Kuta score (${an.nadiPts}/8).</div>
            </div>
          `;
        }
        if (showAmshaMaitri) {
          const am = match.amshaMaitri;
          html += `
            <div class="ak-note-item" style="background: var(--bg-surface-subtle, rgba(0,0,0,0.02)); border: 1px solid var(--border-color); border-left: 3.5px solid #2563eb; border-radius: var(--radius-sm, 6px); padding: 8px 12px;">
              <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 3px;">
                <strong style="color: #2563eb; font-size: 0.85rem;">☸️ Amsha Maitri (D9 Navamsha Moon Lords):</strong>
                <span style="font-size: 0.78rem; font-weight: 700; color: #2563eb;">Score: ${am.friendshipScore}/5</span>
              </div>
              <div style="font-size: 0.82rem; line-height: 1.45;">Bride D9 Moon Lord: <strong>${am.brideD9Lord} (${am.brideD9Abbr})</strong> | Groom D9 Moon Lord: <strong>${am.groomD9Lord} (${am.groomD9Abbr})</strong></div>
              <div style="font-size: 0.82rem; line-height: 1.45;">Relationship Classification: <em>${am.friendshipRemark}</em></div>
              <div style="color: var(--text-muted); font-size: 0.74rem; margin-top: 2px;">* Supplementary reference evaluating planetary friendship of D9 Moon-sign lords. Does not modify the D1 Graha Maitri score (${am.grahaMaitriPts}/5).</div>
            </div>
          `;
        }
        noteContent.innerHTML = html;
      } else {
        noteCard.style.display = "none";
        noteContent.innerHTML = "";
      }
    }
  } catch (err) {
    console.error("Match calculation error:", err);
  }
}

// -------------------------------------------------------------------------
// View Initialization
// -------------------------------------------------------------------------
let akInitialized = false;

export function initAshtakutaView() {
  populateAshtakutaProfileDropdowns();
  if (akInitialized) return;
  akInitialized = true;

  // Setup OpenStreetMap City Location Search for Bride and Groom
  const bCityInput = document.getElementById("akBrideCityInput");
  const bCityDropdown = document.getElementById("akBrideCityDropdown");
  if (bCityInput && bCityDropdown) {
    setupLocationSearch(bCityInput, bCityDropdown, (loc) => {
      brideLocation = loc;
      updateQuickInfoBadge("bride");
      performMatchCalculation();
    });
  }

  const gCityInput = document.getElementById("akGroomCityInput");
  const gCityDropdown = document.getElementById("akGroomCityDropdown");
  if (gCityInput && gCityDropdown) {
    setupLocationSearch(gCityInput, gCityDropdown, (loc) => {
      groomLocation = loc;
      updateQuickInfoBadge("groom");
      performMatchCalculation();
    });
  }

  // Populate Nakshatra & Rasi Selectors for direct override mode
  const gNakSel = document.getElementById("akGroomNakSelect");
  const bNakSel = document.getElementById("akBrideNakSelect");
  const gRasiSel = document.getElementById("akGroomRasiSelect");
  const bRasiSel = document.getElementById("akBrideRasiSelect");

  if (gNakSel && bNakSel) {
    gNakSel.innerHTML = "";
    bNakSel.innerHTML = "";
    AK_NAKSHATRAS.forEach((n, idx) => {
      const optG = document.createElement("option");
      optG.value = idx;
      optG.textContent = `${idx + 1}. ${n.name}`;
      gNakSel.appendChild(optG);

      const optB = document.createElement("option");
      optB.value = idx;
      optB.textContent = `${idx + 1}. ${n.name}`;
      bNakSel.appendChild(optB);
    });
  }

  if (gRasiSel && bRasiSel) {
    gRasiSel.innerHTML = "";
    bRasiSel.innerHTML = "";
    AK_RASIS.forEach((r, idx) => {
      const optG = document.createElement("option");
      optG.value = idx;
      optG.textContent = `${idx + 1}. ${r.name} (${r.sanskrit})`;
      gRasiSel.appendChild(optG);

      const optB = document.createElement("option");
      optB.value = idx;
      optB.textContent = `${idx + 1}. ${r.name} (${r.sanskrit})`;
      bRasiSel.appendChild(optB);
    });
  }

  function syncDirectRasi(card) {
    const nakVal = parseInt(document.getElementById(`ak${card}NakSelect`).value, 10);
    const padaVal = parseInt(document.getElementById(`ak${card}PadaSelect`).value, 10);
    const padaIdx = nakVal * 4 + (padaVal - 1);
    const rasiIdx = Math.floor(padaIdx / 9) % 12;
    const rasiSel = document.getElementById(`ak${card}RasiSelect`);
    if (rasiSel) rasiSel.value = rasiIdx;
    updateQuickInfoBadge(card.toLowerCase());
  }

  gNakSel?.addEventListener("change", () => {
    syncDirectRasi("Groom");
    updateQuickInfoBadge("groom");
    performMatchCalculation();
  });
  document.getElementById("akGroomPadaSelect")?.addEventListener("change", () => {
    syncDirectRasi("Groom");
    updateQuickInfoBadge("groom");
    performMatchCalculation();
  });
  bNakSel?.addEventListener("change", () => {
    syncDirectRasi("Bride");
    updateQuickInfoBadge("bride");
    performMatchCalculation();
  });
  document.getElementById("akBridePadaSelect")?.addEventListener("change", () => {
    syncDirectRasi("Bride");
    updateQuickInfoBadge("bride");
    performMatchCalculation();
  });

  // Mode toggle
  document.getElementById("akBtnToggleGlobalMode")?.addEventListener("click", () => {
    setMatchMode(currentMatchMode === "birth" ? "star" : "birth");
  });

  document.querySelectorAll(".ak-mode-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.mode;
      setMatchMode(mode === "birth" ? "birth" : "star");
    });
  });

  // Birth details change listeners
  ["akBrideName", "akBrideDate", "akBrideTime", "akBrideCityInput", "akGroomName", "akGroomDate", "akGroomTime", "akGroomCityInput"].forEach(id => {
    const el = document.getElementById(id);
    el?.addEventListener("change", () => {
      updateQuickInfoBadge("bride");
      updateQuickInfoBadge("groom");
      performMatchCalculation();
    });
    el?.addEventListener("input", () => {
      if (id === "akBrideName" || id === "akGroomName") {
        performMatchCalculation();
      }
    });
  });

  // Profile Selectors
  document.getElementById("akGroomProfileSelect")?.addEventListener("change", (e) => {
    loadProfileIntoCard("groom", e.target.value);
  });
  document.getElementById("akBrideProfileSelect")?.addEventListener("change", (e) => {
    loadProfileIntoCard("bride", e.target.value);
  });

  // Swap Button
  document.getElementById("akBtnSwap")?.addEventListener("click", swapGroomAndBride);

  // Calculate Button
  document.getElementById("akBtnCalculate")?.addEventListener("click", performMatchCalculation);

  // Reset Button
  document.getElementById("akBtnReset")?.addEventListener("click", resetMatchView);

  // Print Button
  document.getElementById("btnPrintMelanam")?.addEventListener("click", () => {
    window.print();
  });

  // Initialize Independent Divisional Chart (Varga) Selectors for Bride and Groom
  function setupVargaDropdown(btnId, dropdownId, labelId, onSelect) {
    const btn = document.getElementById(btnId);
    const dropdown = document.getElementById(dropdownId);
    const label = document.getElementById(labelId);
    if (!btn || !dropdown) return;

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      dropdown.style.display = dropdown.style.display === "block" ? "none" : "block";
    });

    dropdown.querySelectorAll(".varga-opt-btn").forEach(optBtn => {
      optBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const vNum = parseInt(optBtn.dataset.varga, 10);
        const vName = optBtn.dataset.name;
        const vLabel = optBtn.dataset.label;
        const vargaObj = { num: vNum, name: vName, label: vLabel };

        dropdown.querySelectorAll(".varga-opt-btn").forEach(b => b.classList.remove("active"));
        optBtn.classList.add("active");
        dropdown.style.display = "none";
        if (label) label.textContent = vLabel;

        onSelect(vargaObj);
      });
    });
  }

  setupVargaDropdown("btnBrideVargaGear", "brideVargaDropdown", "brideVargaActiveLabel", (varga) => {
    currentBrideVarga = varga;
    if (lastCalculatedBrideData) renderBrideChart(lastCalculatedBrideData, currentBrideVarga);
  });

  setupVargaDropdown("btnGroomVargaGear", "groomVargaDropdown", "groomVargaActiveLabel", (varga) => {
    currentGroomVarga = varga;
    if (lastCalculatedGroomData) renderGroomChart(lastCalculatedGroomData, currentGroomVarga);
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest("#brideVargaMenuWrap")) {
      const bDropdown = document.getElementById("brideVargaDropdown");
      if (bDropdown) bDropdown.style.display = "none";
    }
    if (!e.target.closest("#groomVargaMenuWrap")) {
      const gDropdown = document.getElementById("groomVargaDropdown");
      if (gDropdown) gDropdown.style.display = "none";
    }
  });

  // Initial badge refresh & set initial mode
  setMatchMode("birth");
}

// -------------------------------------------------------------------------
// Self Initialization for match.html
// -------------------------------------------------------------------------
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initSidebarToggle();
    initSettingsModal();
    initChartTooltips();
    loadSettings();
    initAshtakutaView();
  });
}
