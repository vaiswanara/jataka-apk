// =========================================================================
// e-JATAKA Astro Suite - Shadbala (Six-Fold Strength System) Engine
// =========================================================================
// Implements classical Parashara Shadbala algorithms:
// 1. Sthana Bala (Positional): Uchcha, Saptavargaja, Ojhayugma, Kendradi, Drekkana
// 2. Dig Bala (Directional): Angular potency relative to Cardinal Houses
// 3. Kala Bala (Temporal): Natonnatha, Paksha, Tribhaga, Dina, Hora, Ayana
// 4. Chesta Bala (Motional): Retrograde / Speed-based motion potency
// 5. Naisargika Bala (Natural): Classical inherent planetary luminance constants
// 6. Drik Bala (Aspectual): Net benefic vs malefic aspectual virupas
//
// Minimum Requirements (Parashara Standard):
// Sun: 6.50 Rupas (390 Virupas) | Moon: 6.00 Rupas (360 Virupas)
// Mars: 5.00 Rupas (300 Virupas) | Mercury: 7.00 Rupas (420 Virupas)
// Jupiter: 6.50 Rupas (390 Virupas) | Venus: 5.50 Rupas (330 Virupas)
// Saturn: 5.00 Rupas (300 Virupas)
// =========================================================================

export const SHADBALA_PLANETS = [
  { id: 0, name: "Sun", vedic: "Surya", symbol: "☉", color: "#ea580c", reqRupas: 6.5, avgSpeed: 0.98, deepExalt: 10.0 },
  { id: 1, name: "Moon", vedic: "Chandra", symbol: "☽", color: "#0284c7", reqRupas: 6.0, avgSpeed: 13.17, deepExalt: 33.0 },
  { id: 2, name: "Mars", vedic: "Kuja", symbol: "♂", color: "#dc2626", reqRupas: 5.0, avgSpeed: 0.52, deepExalt: 298.0 },
  { id: 3, name: "Mercury", vedic: "Budha", symbol: "☿", color: "#16a34a", reqRupas: 7.0, avgSpeed: 1.38, deepExalt: 165.0 },
  { id: 4, name: "Jupiter", vedic: "Guru", symbol: "♃", color: "#d97706", reqRupas: 6.5, avgSpeed: 0.08, deepExalt: 95.0 },
  { id: 5, name: "Venus", vedic: "Shukra", symbol: "♀", color: "#9333ea", reqRupas: 5.5, avgSpeed: 1.20, deepExalt: 357.0 },
  { id: 6, name: "Saturn", vedic: "Shani", symbol: "♄", color: "#475569", reqRupas: 5.0, avgSpeed: 0.03, deepExalt: 200.0 }
];

// Fixed Naisargika Bala (in Virupas / Shashtiamsas)
const NAISARGIKA_BALA = {
  0: 60.00, // Sun
  1: 51.43, // Moon
  5: 42.85, // Venus
  4: 34.28, // Jupiter
  3: 25.71, // Mercury
  2: 17.14, // Mars
  6: 8.57   // Saturn
};

// Sign Lord mapping (0=Aries .. 11=Pisces)
const SIGN_LORDS = [
  2, // 0 Aries -> Mars
  5, // 1 Taurus -> Venus
  3, // 2 Gemini -> Mercury
  1, // 3 Cancer -> Moon
  0, // 4 Leo -> Sun
  3, // 5 Virgo -> Mercury
  5, // 6 Libra -> Venus
  2, // 7 Scorpio -> Mars
  4, // 8 Sagittarius -> Jupiter
  6, // 9 Capricorn -> Saturn
  6, // 10 Aquarius -> Saturn
  4  // 11 Pisces -> Jupiter
];

// Naisargika Maitri (Permanent Relationship)
// +1 = Friend, 0 = Neutral, -1 = Enemy
function getNaisargikaRelationship(p1, p2) {
  if (p1 === p2) return 0;
  switch (p1) {
    case 0: // Sun
      return (p2 === 1 || p2 === 2 || p2 === 4) ? 1 : ((p2 === 5 || p2 === 6) ? -1 : 0);
    case 1: // Moon
      return (p2 === 0 || p2 === 3) ? 1 : 0;
    case 2: // Mars
      return (p2 === 0 || p2 === 1 || p2 === 4) ? 1 : (p2 === 3 ? -1 : 0);
    case 3: // Mercury
      return (p2 === 0 || p2 === 5) ? 1 : (p2 === 1 ? -1 : 0);
    case 4: // Jupiter
      return (p2 === 0 || p2 === 1 || p2 === 2) ? 1 : ((p2 === 3 || p2 === 5) ? -1 : 0);
    case 5: // Venus
      return (p2 === 3 || p2 === 6) ? 1 : ((p2 === 0 || p2 === 1) ? -1 : 0);
    case 6: // Saturn
      return (p2 === 3 || p2 === 5) ? 1 : ((p2 === 0 || p2 === 1 || p2 === 2) ? -1 : 0);
    default:
      return 0;
  }
}

// Tatkalika Maitri (Temporary Relationship)
// Planets in 2nd, 3rd, 4th, 10th, 11th, 12th from planet are Friends (+1), others Enemies (-1)
function getTatkalikaRelationship(sign1, sign2) {
  if (sign1 === sign2) return -1;
  const diff = (sign2 - sign1 + 12) % 12;
  return (diff === 1 || diff === 2 || diff === 3 || diff === 9 || diff === 10 || diff === 11) ? 1 : -1;
}

// Saptavargaja Strength from Panchadha Maitri (in Virupas)
function getPanchadhaVirupas(planetId, lordId, sign1, sign2) {
  if (planetId === lordId) {
    return 30.0; // Own Sign (Swakshetra)
  }
  const perm = getNaisargikaRelationship(planetId, lordId);
  const temp = getTatkalikaRelationship(sign1, sign2);
  const score = perm + temp;
  if (score >= 2) return 22.5; // Great Friend (Adhi Mitra)
  if (score === 1) return 15.0; // Friend (Mitra)
  if (score === 0) return 7.5;  // Neutral (Sama)
  if (score === -1) return 3.75;// Enemy (Shatru)
  return 1.875;                 // Great Enemy (Adhi Shatru)
}

// 7 Divisional Varga Sign Calculators (D1, D2, D3, D7, D9, D12, D30)
function getVargaSign(varga, long) {
  const normLong = ((long % 360) + 360) % 360;
  const sign0 = Math.floor(normLong / 30);
  const deg = normLong % 30;
  const isOdd = (sign0 % 2 === 0); // 0=Aries (Odd), 1=Taurus (Even), 2=Gemini (Odd)...

  switch (varga) {
    case 1: // D1 Rasi
      return sign0;
    case 2: { // D2 Hora
      if (isOdd) {
        return deg < 15 ? 4 : 3; // Leo : Cancer
      } else {
        return deg < 15 ? 3 : 4; // Cancer : Leo
      }
    }
    case 3: { // D3 Drekkana
      const dIdx = Math.floor(deg / 10);
      const jump = dIdx === 0 ? 0 : (dIdx === 1 ? 4 : 8);
      return (sign0 + jump) % 12;
    }
    case 7: { // D7 Saptamsha
      const part = Math.floor(deg / (30 / 7));
      const startSign = isOdd ? sign0 : (sign0 + 6) % 12;
      return (startSign + part) % 12;
    }
    case 9: { // D9 Navamsha
      const part = Math.floor(deg / (30 / 9));
      let startOffset = 0;
      if (sign0 % 3 === 0) startOffset = 0;      // Movable (Aries, Cancer, Libra, Capricorn)
      else if (sign0 % 3 === 1) startOffset = 8; // Fixed (Taurus, Leo, Scorpio, Aquarius) -> 9th
      else startOffset = 4;                      // Dual (Gemini, Virgo, Sagittarius, Pisces) -> 5th
      return ((sign0 + startOffset) % 12 + part) % 12;
    }
    case 12: { // D12 Dwadashamsha
      const part = Math.floor(deg / 2.5);
      return (sign0 + part) % 12;
    }
    case 30: { // D30 Trimshamsha
      if (isOdd) {
        if (deg < 5.0) return 0;   // Aries (Mars)
        if (deg < 10.0) return 10; // Aquarius (Saturn)
        if (deg < 18.0) return 8;  // Sagittarius (Jupiter)
        if (deg < 25.0) return 2;  // Gemini (Mercury)
        return 6;                  // Libra (Venus)
      } else {
        if (deg < 5.0) return 1;   // Taurus (Venus)
        if (deg < 12.0) return 5;  // Virgo (Mercury)
        if (deg < 20.0) return 11; // Pisces (Jupiter)
        if (deg < 25.0) return 9;  // Capricorn (Saturn)
        return 7;                  // Scorpio (Mars)
      }
    }
    default:
      return sign0;
  }
}

// Moolatrikona zones
function isMoolatrikona(planetId, long) {
  const normLong = ((long % 360) + 360) % 360;
  const sign = Math.floor(normLong / 30);
  const deg = normLong % 30;
  switch (planetId) {
    case 0: return sign === 4 && deg <= 20; // Sun: Leo 0-20
    case 1: return sign === 1 && deg >= 3 && deg <= 30; // Moon: Taurus 3-30
    case 2: return sign === 0 && deg <= 12; // Mars: Aries 0-12
    case 3: return sign === 5 && deg >= 15 && deg <= 20; // Mercury: Virgo 15-20
    case 4: return sign === 8 && deg <= 10; // Jupiter: Sag 0-10
    case 5: return sign === 6 && deg <= 15; // Venus: Libra 0-15
    case 6: return sign === 10 && deg <= 20; // Saturn: Aqu 0-20
    default: return false;
  }
}

// Calculate Drik Bala (Aspectual Strength)
function calculateAspectVal(aspectAngle, aspectorId) {
  const d = ((aspectAngle % 360) + 360) % 360;
  let val = 0;

  if (d > 30 && d <= 60) {
    val = (d - 30) / 2;
  } else if (d > 60 && d <= 90) {
    val = (d - 60) + 15;
  } else if (d > 90 && d <= 120) {
    val = 45 - (d - 90) / 2;
  } else if (d > 120 && d <= 150) {
    val = 30 - (d - 120);
  } else if (d > 150 && d <= 180) {
    val = (d - 150) * 2;
  }

  // Special Aspects
  if (aspectorId === 2) { // Mars (4th=90, 8th=210)
    if (Math.abs(d - 90) <= 15) val = Math.max(val, 60 - Math.abs(d - 90) * 2);
    if (Math.abs(d - 210) <= 15) val = Math.max(val, 60 - Math.abs(d - 210) * 2);
  } else if (aspectorId === 4) { // Jupiter (5th=120, 9th=240)
    if (Math.abs(d - 120) <= 15) val = Math.max(val, 60 - Math.abs(d - 120) * 2);
    if (Math.abs(d - 240) <= 15) val = Math.max(val, 60 - Math.abs(d - 240) * 2);
  } else if (aspectorId === 6) { // Saturn (3rd=60, 10th=270)
    if (Math.abs(d - 60) <= 15) val = Math.max(val, 60 - Math.abs(d - 60) * 2);
    if (Math.abs(d - 270) <= 15) val = Math.max(val, 60 - Math.abs(d - 270) * 2);
  }

  return val;
}

/**
 * Main Shadbala Calculation Function
 * @param {Object} data - Contains planetsList, rawPlanets, houses, jd, moonLong, panchangData
 * @returns {Array} List of 7 planetary Shadbala profiles ranked by strength ratio
 */
export function calculateShadbala(data) {
  if (!data) return [];

  const rawPlanets = data.rawPlanets || [];
  const planetsList = data.planetsList || [];
  const ascendantLong = (data.houses && typeof data.houses.ascendant === "number")
    ? data.houses.ascendant
    : (data.lagnaRasi * 30 + (data.lagnaDeg || 0));
  const ascendantRasi = Math.floor(ascendantLong / 30);

  // Extract planet longitudes and speeds
  const planetInfo = {};
  SHADBALA_PLANETS.forEach(p => {
    let long = 0;
    let speed = p.avgSpeed;
    let isRetro = false;

    // Check planetsList first
    const pl = planetsList.find(item => item.name.toLowerCase() === p.name.toLowerCase());
    if (pl) {
      long = pl.longitude;
      isRetro = Boolean(pl.isRetro);
      if (typeof pl.speed === "number") speed = pl.speed;
    } else {
      // Check rawPlanets
      const rp = rawPlanets.find(item => (item.id === p.id) || (item.name && item.name.toLowerCase() === p.name.toLowerCase()));
      if (rp) {
        long = rp.longitude;
        if (typeof rp.speed === "number") speed = rp.speed;
        isRetro = Boolean(rp.is_retrograde || speed < 0);
      }
    }

    const rasi = Math.floor(long / 30);
    const degInRasi = long % 30;
    planetInfo[p.id] = { id: p.id, name: p.name, long, speed, isRetro, rasi, degInRasi };
  });

  const sunLong = planetInfo[0]?.long || 0;
  const moonLong = planetInfo[1]?.long || data.moonLong || 0;

  // Day vs Night Birth
  const sunSign = Math.floor(sunLong / 30);
  const sunHouseFromLagna = ((sunSign - ascendantRasi + 12) % 12) + 1;
  const isDayBirth = (sunHouseFromLagna >= 7 && sunHouseFromLagna <= 12);

  // Moon-Sun Elongation for Paksha Bala
  const moonSunElong = ((moonLong - sunLong + 360) % 360);
  const isWaxing = moonSunElong < 180;

  const results = [];

  SHADBALA_PLANETS.forEach(p => {
    const cur = planetInfo[p.id];
    const long = cur.long;
    const rasi = cur.rasi;
    const degInRasi = cur.degInRasi;
    const isRetro = cur.isRetro;
    const speed = cur.speed;

    // -------------------------------------------------------------
    // 1. STHANA BALA (Positional Strength)
    // -------------------------------------------------------------
    // 1a. Uchcha Bala (Exaltation)
    const deepDeb = (p.deepExalt + 180.0) % 360.0;
    let debArc = ((long - deepDeb + 360.0) % 360.0);
    if (debArc > 180.0) debArc = 360.0 - debArc;
    const uchchaBala = debArc / 3.0; // 0 to 60 Virupas

    // 1b. Saptavargaja Bala (7 Divisional Charts: D1, D2, D3, D7, D9, D12, D30)
    const vargas = [1, 2, 3, 7, 9, 12, 30];
    let saptavargaBala = 0;

    vargas.forEach(v => {
      const vSign = getVargaSign(v, long);
      const vLord = SIGN_LORDS[vSign];
      const lordRasiD1 = planetInfo[vLord]?.rasi ?? 0;

      if (v === 1 && isMoolatrikona(p.id, long)) {
        saptavargaBala += 45.0; // Moolatrikona in D1
      } else {
        const virupas = getPanchadhaVirupas(p.id, vLord, rasi, lordRasiD1);
        saptavargaBala += virupas;
      }
    });

    // 1c. Ojhayugmarasyamsa Bala (Odd-Even Sign Strength in D1 & D9)
    const d9Sign = getVargaSign(9, long);
    const isD1Even = (rasi % 2 !== 0); // 0=Aries (Odd), 1=Taurus (Even)
    const isD9Even = (d9Sign % 2 !== 0);
    const isFemale = (p.id === 1 || p.id === 5); // Moon, Venus

    let ojhayugmaBala = 0;
    if (isFemale) {
      if (isD1Even) ojhayugmaBala += 15.0;
      if (isD9Even) ojhayugmaBala += 15.0;
    } else {
      if (!isD1Even) ojhayugmaBala += 15.0;
      if (!isD9Even) ojhayugmaBala += 15.0;
    }

    // 1d. Kendradi Bala (Angles, Succedent, Cadent)
    const bhava = ((rasi - ascendantRasi + 12) % 12) + 1;
    let kendradiBala = 15.0; // Default Apoklima (3, 6, 9, 12)
    if (bhava === 1 || bhava === 4 || bhava === 7 || bhava === 10) {
      kendradiBala = 60.0; // Kendra
    } else if (bhava === 2 || bhava === 5 || bhava === 8 || bhava === 11) {
      kendradiBala = 30.0; // Panapara
    }

    // 1e. Drekkana Bala
    let drekkanaBala = 0;
    const decanateIdx = Math.floor(degInRasi / 10); // 0, 1, 2
    if (p.id === 0 || p.id === 2 || p.id === 4) { // Male: Sun, Mars, Jupiter
      if (decanateIdx === 0) drekkanaBala = 15.0;
    } else if (p.id === 3 || p.id === 6) { // Neutral: Mercury, Saturn
      if (decanateIdx === 1) drekkanaBala = 15.0;
    } else { // Female: Moon, Venus
      if (decanateIdx === 2) drekkanaBala = 15.0;
    }

    const sthanaBala = uchchaBala + saptavargaBala + ojhayugmaBala + kendradiBala + drekkanaBala;

    // -------------------------------------------------------------
    // 2. DIG BALA (Directional Strength)
    // -------------------------------------------------------------
    let powerAngle = 0;
    if (p.id === 0 || p.id === 2) {
      powerAngle = (ascendantLong + 270.0) % 360.0; // 10th House (South / Zenith)
    } else if (p.id === 1 || p.id === 5) {
      powerAngle = (ascendantLong + 90.0) % 360.0;  // 4th House (North / Nadir)
    } else if (p.id === 3 || p.id === 4) {
      powerAngle = ascendantLong;                   // 1st House (East / Ascendant)
    } else if (p.id === 6) {
      powerAngle = (ascendantLong + 180.0) % 360.0; // 7th House (West / Descendant)
    }

    let digArc = Math.abs(long - powerAngle);
    if (digArc > 180.0) digArc = 360.0 - digArc;
    const digBala = (180.0 - digArc) / 3.0; // 0 to 60 Virupas

    // -------------------------------------------------------------
    // 3. KALA BALA (Temporal Strength)
    // -------------------------------------------------------------
    // 3a. Natonnatha Bala (Day/Night)
    let natonnathaBala = 30.0;
    if (p.id === 3) {
      natonnathaBala = 60.0; // Mercury always gets 60
    } else if (p.id === 0 || p.id === 4 || p.id === 5) { // Sun, Jupiter, Venus
      natonnathaBala = isDayBirth ? 60.0 : 15.0;
    } else { // Moon, Mars, Saturn
      natonnathaBala = !isDayBirth ? 60.0 : 15.0;
    }

    // 3b. Paksha Bala (Lunar Phase)
    let pakshaBala = 30.0;
    const isBenefic = (p.id === 4 || p.id === 5 || (p.id === 1 && isWaxing) || p.id === 3);
    if (isBenefic) {
      pakshaBala = moonSunElong / 6.0; // 0 to 60 (peak at 360 / 6 = 60 at Full Moon)
    } else {
      pakshaBala = (360.0 - moonSunElong) / 6.0;
    }
    pakshaBala = Math.max(5.0, Math.min(60.0, pakshaBala));

    // 3c. Tribhaga Bala
    let tribhagaBala = (p.id === 4) ? 60.0 : 15.0; // Jupiter always gets 60

    // 3d. Varsha/Masa/Dina/Hora Lord Bala (General baseline estimate)
    const periodicBala = 45.0;

    // 3e. Ayana Bala (Equinoctial / Solstitial distance)
    let solstitialDiff = Math.abs(long - 90.0);
    if (solstitialDiff > 180.0) solstitialDiff = 360.0 - solstitialDiff;
    const ayanaBala = 30.0 + (solstitialDiff / 6.0); // 30 to 60

    const kalaBala = natonnathaBala + pakshaBala + tribhagaBala + periodicBala + ayanaBala;

    // -------------------------------------------------------------
    // 4. CHESTA BALA (Motional Strength)
    // -------------------------------------------------------------
    let chestaBala = 30.0;
    if (p.id === 0) {
      chestaBala = ayanaBala; // Sun's Chesta is based on Ayana
    } else if (p.id === 1) {
      chestaBala = pakshaBala; // Moon's Chesta is based on Paksha
    } else {
      if (isRetro) {
        chestaBala = 60.0; // Vakra (Retrograde)
      } else if (Math.abs(speed) < 0.2 * p.avgSpeed) {
        chestaBala = 15.0; // Vikala (Stationary)
      } else if (speed > 1.25 * p.avgSpeed) {
        chestaBala = 45.0; // Sighra (Fast)
      } else if (speed < 0.6 * p.avgSpeed) {
        chestaBala = 20.0; // Manda (Slow)
      } else {
        chestaBala = 30.0; // Normal
      }
    }

    // -------------------------------------------------------------
    // 5. NAISARGIKA BALA (Natural Strength)
    // -------------------------------------------------------------
    const naisargikaBala = NAISARGIKA_BALA[p.id] || 0.0;

    // -------------------------------------------------------------
    // 6. DRIK BALA (Aspectual Strength)
    // -------------------------------------------------------------
    let netAspect = 0;
    SHADBALA_PLANETS.forEach(other => {
      if (other.id !== p.id) {
        const otherLong = planetInfo[other.id]?.long || 0;
        const aspectAngle = (long - otherLong + 360.0) % 360.0;
        const aspectVal = calculateAspectVal(aspectAngle, other.id);

        const isOtherBenefic = (other.id === 4 || other.id === 5 || other.id === 3 || (other.id === 1 && isWaxing));
        if (isOtherBenefic) {
          netAspect += aspectVal;
        } else {
          netAspect -= (aspectVal * 0.75); // Malefics deduct
        }
      }
    });
    const drikBala = netAspect / 4.0;

    // -------------------------------------------------------------
    // TOTALS & ISHTA/KASHTA PHALA
    // -------------------------------------------------------------
    const totalVirupas = Math.max(0, sthanaBala + digBala + kalaBala + chestaBala + naisargikaBala + drikBala);
    const totalRupas = totalVirupas / 60.0;
    const reqRupas = p.reqRupas;
    const ratio = (totalRupas / reqRupas);
    const ratioPct = Math.round(ratio * 100);

    // Status: Strong (>=100%), Moderate (85-99%), Deficient (<85%)
    let status = "Deficient";
    let statusClass = "badge-danger";
    if (ratio >= 1.0) {
      status = "Strong";
      statusClass = "badge-success";
    } else if (ratio >= 0.85) {
      status = "Moderate";
      statusClass = "badge-warning";
    }

    // Ishta Phala & Kashta Phala (0 - 60 scale)
    const ishtaPhala = Math.sqrt(Math.max(0, uchchaBala * chestaBala));
    const kashtaPhala = Math.sqrt(Math.max(0, (60.0 - uchchaBala) * (60.0 - chestaBala)));

    results.push({
      id: p.id,
      name: p.name,
      vedic: p.vedic,
      symbol: p.symbol,
      color: p.color,
      isRetro,
      sthanaBala,
      uchchaBala,
      saptavargaBala,
      ojhayugmaBala,
      kendradiBala,
      drekkanaBala,
      digBala,
      kalaBala,
      chestaBala,
      naisargikaBala,
      drikBala,
      totalVirupas,
      totalRupas,
      reqRupas,
      reqVirupas: reqRupas * 60,
      ratio,
      ratioPct,
      status,
      statusClass,
      ishtaPhala,
      kashtaPhala,
      rank: 1 // Assigned below
    });
  });

  // Assign Ranks (1 to 7) based on ratioPct / totalRupas descending
  const sorted = [...results].sort((a, b) => b.ratio - a.ratio);
  sorted.forEach((item, idx) => {
    item.rank = idx + 1;
  });

  return results;
}

/**
 * Render Shadbala Tab UI in English
 * @param {Array} shadbalaData - List of 7 calculated planet profiles
 */
export function renderShadbalaUI(shadbalaData) {
  if (!Array.isArray(shadbalaData) || shadbalaData.length === 0) return;

  // 1. Render Top Summary KPI Cards (Sorted by Rank)
  const cardsContainer = document.getElementById("shadbalaSummaryCards");
  if (cardsContainer) {
    const sortedByRank = [...shadbalaData].sort((a, b) => a.rank - b.rank);
    cardsContainer.innerHTML = sortedByRank.map(p => {
      const progressWidth = Math.min(100, Math.round(p.ratio * 100));
      const badgeBg = p.status === "Strong"
        ? "#dcfce7; color: #15803d; border: 1px solid #86efac;"
        : (p.status === "Moderate"
          ? "#fef3c7; color: #b45309; border: 1px solid #fde68a;"
          : "#fee2e2; color: #b91c1c; border: 1px solid #fca5a5;");

      return `
        <div class="chart-card" style="padding: 14px 16px; border-radius: 10px; border-top: 3px solid ${p.color}; position: relative; background: var(--bg-surface); display: flex; flex-direction: column; justify-content: space-between;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 1.3rem; color: ${p.color};">${p.symbol}</span>
              <div>
                <h4 style="margin: 0; font-size: 0.95rem; font-weight: 700; color: var(--text-main); display: flex; align-items: center; gap: 4px;">
                  ${p.name}
                  ${p.isRetro ? '<span style="font-size: 0.65rem; padding: 1px 4px; background: #fee2e2; color: #dc2626; border-radius: 4px; font-weight: 700;">(R)</span>' : ''}
                </h4>
                <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: 500;">${p.vedic}</span>
              </div>
            </div>
            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 2px;">
              <span style="font-size: 0.75rem; font-weight: 800; background: var(--bg-surface-subtle); color: var(--text-main); padding: 2px 7px; border-radius: 12px; border: 1px solid var(--border-color);">
                Rank #${p.rank}
              </span>
              <span style="font-size: 0.68rem; font-weight: 700; padding: 2px 6px; border-radius: 4px; ${badgeBg}">
                ${p.status}
              </span>
            </div>
          </div>

          <div style="margin: 6px 0 10px 0;">
            <div style="display: flex; justify-content: space-between; align-items: baseline;">
              <span style="font-size: 1.25rem; font-weight: 800; color: var(--primary);">
                ${p.totalRupas.toFixed(2)} <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-muted);">Rupas</span>
              </span>
              <span style="font-size: 0.8rem; font-weight: 700; color: ${p.ratio >= 1.0 ? '#16a34a' : '#d97706'};">
                ${p.ratioPct}%
              </span>
            </div>
            <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 2px;">
              Req: ${p.reqRupas.toFixed(2)} Rupas (${p.reqVirupas} Virupas)
            </div>
          </div>

          <div style="width: 100%; height: 6px; background: var(--bg-surface-subtle); border-radius: 3px; overflow: hidden;">
            <div style="width: ${progressWidth}%; height: 100%; background: ${p.color}; border-radius: 3px;"></div>
          </div>
        </div>
      `;
    }).join("");
  }

  // 2. Render Main Detailed Shadbala Table
  const tableBody = document.getElementById("shadbalaTableBody");
  if (tableBody) {
    tableBody.innerHTML = shadbalaData.map(p => {
      const statusBadge = p.status === "Strong"
        ? `<span style="background: #dcfce7; color: #15803d; font-weight: 700; font-size: 0.75rem; padding: 2px 8px; border-radius: 4px; border: 1px solid #86efac;">Strong</span>`
        : (p.status === "Moderate"
          ? `<span style="background: #fef3c7; color: #b45309; font-weight: 700; font-size: 0.75rem; padding: 2px 8px; border-radius: 4px; border: 1px solid #fde68a;">Moderate</span>`
          : `<span style="background: #fee2e2; color: #b91c1c; font-weight: 700; font-size: 0.75rem; padding: 2px 8px; border-radius: 4px; border: 1px solid #fca5a5;">Deficient</span>`);

      return `
        <tr>
          <td>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 1.15rem; color: ${p.color};">${p.symbol}</span>
              <div>
                <strong>${p.name}</strong>
                ${p.isRetro ? '<span style="font-size: 0.65rem; color: #dc2626; font-weight: 800; margin-left: 2px;">(R)</span>' : ''}
                <div style="font-size: 0.72rem; color: var(--text-muted);">${p.vedic}</div>
              </div>
            </div>
          </td>
          <td>${p.sthanaBala.toFixed(1)}</td>
          <td>${p.digBala.toFixed(1)}</td>
          <td>${p.kalaBala.toFixed(1)}</td>
          <td>${p.chestaBala.toFixed(1)}</td>
          <td>${p.naisargikaBala.toFixed(1)}</td>
          <td style="color: ${p.drikBala >= 0 ? 'inherit' : '#dc2626'};">${p.drikBala >= 0 ? '+' : ''}${p.drikBala.toFixed(1)}</td>
          <td style="font-weight: 700; color: var(--text-main);">${p.totalVirupas.toFixed(1)}</td>
          <td style="font-weight: 800; color: var(--primary); font-size: 0.95rem;">${p.totalRupas.toFixed(2)}</td>
          <td style="color: var(--text-muted); font-size: 0.85rem;">${p.reqRupas.toFixed(2)}</td>
          <td style="font-weight: 700; color: ${p.ratio >= 1.0 ? '#16a34a' : '#d97706'};">${p.ratioPct}%</td>
          <td>${statusBadge}</td>
          <td style="font-weight: 800; color: var(--text-main);">#${p.rank}</td>
        </tr>
      `;
    }).join("");
  }

  // 3. Render Ishta / Kashta Phala Sub-Table
  const ishtaBody = document.getElementById("ishtaKashtaTableBody");
  if (ishtaBody) {
    ishtaBody.innerHTML = shadbalaData.map(p => {
      const isBeneficOutcome = p.ishtaPhala >= p.kashtaPhala;
      return `
        <tr>
          <td>
            <div style="display: flex; align-items: center; gap: 6px;">
              <span style="color: ${p.color}; font-weight: 700;">${p.symbol}</span>
              <strong>${p.name}</strong>
            </div>
          </td>
          <td>${p.uchchaBala.toFixed(1)}</td>
          <td>${p.chestaBala.toFixed(1)}</td>
          <td style="font-weight: 700; color: #16a34a;">${p.ishtaPhala.toFixed(2)}</td>
          <td style="font-weight: 700; color: #dc2626;">${p.kashtaPhala.toFixed(2)}</td>
          <td>
            <span style="font-size: 0.75rem; font-weight: 600; color: ${isBeneficOutcome ? '#16a34a' : '#b45309'};">
              ${isBeneficOutcome ? 'Benefic Preponderance' : 'Struggle / Obstacle Tendency'}
            </span>
          </td>
        </tr>
      `;
    }).join("");
  }
}

