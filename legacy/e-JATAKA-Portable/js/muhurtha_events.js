/**
 * e-JATAKA - Muhurtha Event Specific Rules, Dosha Apavadas & Window Scanner
 * 
 * Classical References:
 * - Muhurtha by Dr. B. V. Raman
 * - Kalaprakasika (Chapters XII, XIII, XIV, XV)
 * - Muhurtha Chintamani & Brihat Samhita
 */

export const MUHURTHA_EVENTS = {
  general: {
    id: "general",
    name: "General Auspicious (సాధారణ ముహూర్తం)",
    icon: "🌟",
    targetHouse: null,
    targetHouseName: "",
    ruleDescription: "General auspicious activities, meetings, journeys, and general ventures.",
    classicalRef: "B. V. Raman, Muhurtha, Ch. V"
  },
  marriage: {
    id: "marriage",
    name: "Vivaha / Marriage (వివాహం)",
    icon: "💍",
    targetHouse: 7, // 7th house must be empty!
    targetHouseName: "7th House (Jamitra)",
    ruleDescription: "Jamitra Shuddhi: The 7th house from electional Lagna must be completely empty/unoccupied by any planet. Malefic or benefic occupation in 7th destroys marital bliss.",
    classicalRef: "Kalaprakasika Ch. XIII & Muhurtha Chintamani"
  },
  upanayanam: {
    id: "upanayanam",
    name: "Upanayanam / Sacred Thread (ఉపనయనం)",
    icon: "🪢",
    targetHouse: 8, // 8th house must be empty!
    targetHouseName: "8th House (Ayush Bhava)",
    ruleDescription: "Ayush Shuddhi: The 8th house from electional Lagna must be completely vacant. Planets in 8th harm longevity and spiritual education.",
    classicalRef: "B. V. Raman, Muhurtha, Ch. XII & Kalaprakasika Ch. XIV"
  },
  grihapravesha: {
    id: "grihapravesha",
    name: "Grihapravesha / House Warming (గృహప్రవేశం)",
    icon: "🏡",
    targetHouse: 4, // 4th house must be empty!
    targetHouseName: "4th House (Sukha / Vastu Bhava)",
    ruleDescription: "Vastu Sukha Shuddhi: The 4th house from electional Lagna must be vacant. Sthira (Fixed) signs (Taurus, Leo, Scorpio, Aquarius) are strongly praised.",
    classicalRef: "B. V. Raman, Muhurtha, Ch. XV & Brihat Samhita"
  },
  grihaarambham: {
    id: "grihaarambham",
    name: "Grihaarambham / Foundation Laying (గృహారంభం)",
    icon: "🏗️",
    targetHouse: 12, // 12th house must be empty!
    targetHouseName: "12th House (Vyaya Bhava)",
    ruleDescription: "Vyaya Shuddhi: The 12th house from electional Lagna must be completely unoccupied. Planets in 12th cause financial drain, loss, and construction obstacles.",
    classicalRef: "Kalaprakasika Ch. XV & Vastu Vidya"
  }
};

export const RASI_NAMES_SHORT = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const PLANET_NAMES = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];

/**
 * Maps all 9 planets into 12 houses from electional Lagna
 */
export function getPlanetaryHouseDistribution(lagnaRasi, rawPlanets = [], moonLong = 0) {
  const houseOccupants = {};
  for (let h = 1; h <= 12; h++) {
    houseOccupants[h] = [];
  }

  // 1. Process rawPlanets
  rawPlanets.forEach(p => {
    const name = p.name || "";
    if (!name) return;
    const rasi = Math.floor((p.longitude || 0) / 30.0);
    const house = ((rasi - lagnaRasi + 12) % 12) + 1;
    houseOccupants[house].push({
      name,
      longitude: p.longitude || 0,
      isCombust: Boolean(p.is_combust),
      isRetrograde: Boolean(p.is_retrograde)
    });
  });

  // 2. Ensure Moon is included if missing
  const moonRasi = Math.floor((moonLong || 0) / 30.0);
  const moonHouse = ((moonRasi - lagnaRasi + 12) % 12) + 1;
  const hasMoon = houseOccupants[moonHouse].some(pl => pl.name.toLowerCase() === "moon");
  if (!hasMoon && moonLong > 0) {
    houseOccupants[moonHouse].push({
      name: "Moon",
      longitude: moonLong,
      isCombust: false,
      isRetrograde: false
    });
  }

  return houseOccupants;
}

/**
 * Evaluates Event-Specific Bhava Shuddhi
 */
export function evaluateEventBhavaShuddhi(eventId, lagnaRasi, rawPlanets = [], moonLong = 0) {
  const ev = MUHURTHA_EVENTS[eventId] || MUHURTHA_EVENTS.general;
  const houseMap = getPlanetaryHouseDistribution(lagnaRasi, rawPlanets, moonLong);

  if (!ev.targetHouse) {
    return {
      eventId: ev.id,
      eventName: ev.name,
      icon: ev.icon,
      isPure: true,
      targetHouse: null,
      targetHouseName: "None",
      occupants: [],
      status: "Pure (No specific house restriction)",
      explanation: "General auspicious rules apply.",
      extraNotes: []
    };
  }

  const occupants = houseMap[ev.targetHouse] || [];
  const isPure = occupants.length === 0;
  const occupantNames = occupants.map(p => p.name).join(", ");

  let status = isPure ? "Pure (Clean)" : "Afflicted";
  let explanation = "";
  const extraNotes = [];

  switch (ev.id) {
    case "marriage": {
      if (isPure) {
        explanation = `✅ 7th House (Jamitra) is completely empty and pure. Marital bliss and longevity assured.`;
      } else {
        explanation = `⚠️ Jamitra Dosha: 7th House is occupied by ${occupantNames}. Classical canons require 7th house to be completely vacant for Vivaha.`;
      }
      // Extra Marriage checks: Venus/Jupiter combustion
      const venus = rawPlanets.find(p => (p.name || "").toLowerCase() === "venus");
      const jupiter = rawPlanets.find(p => (p.name || "").toLowerCase() === "jupiter");
      if (venus && venus.is_combust) {
        extraNotes.push("⚠️ Shukra Moudhya (Venus Combustion): Inauspicious for marriage.");
      }
      if (jupiter && jupiter.is_combust) {
        extraNotes.push("⚠️ Guru Moudhya (Jupiter Combustion): Inauspicious for marriage.");
      }
      break;
    }
    case "upanayanam": {
      if (isPure) {
        explanation = `✅ 8th House (Ayush) is completely empty and pure. Longevity and intellectual vigor protected.`;
      } else {
        explanation = `⚠️ Ashta Dosha: 8th House is occupied by ${occupantNames}. 8th house must be empty for sacred thread investiture.`;
      }
      const jupHouse = Object.keys(houseMap).find(h => houseMap[h].some(p => p.name.toLowerCase() === "jupiter"));
      if (jupHouse && [1, 4, 5, 7, 9, 10].includes(Number(jupHouse))) {
        extraNotes.push(`✨ Guru in House #${jupHouse} gives excellent spiritual grasp for Vedic learning.`);
      }
      break;
    }
    case "grihapravesha": {
      if (isPure) {
        explanation = `✅ 4th House (Sukha / Vastu) is completely empty and pure. Domestic peace and prosperity assured.`;
      } else {
        explanation = `⚠️ Vastu Bhava Affliction: 4th House is occupied by ${occupantNames}. 4th house must be empty for Grihapravesha.`;
      }
      // Fixed (Sthira) signs: Taurus (1), Leo (4), Scorpio (7), Aquarius (10)
      const isFixedLagna = [1, 4, 7, 10].includes(lagnaRasi);
      if (isFixedLagna) {
        extraNotes.push(`✨ Sthira Lagna (Fixed Sign) active: Highly recommended for enduring peace in the new residence.`);
      } else {
        extraNotes.push(`ℹ️ Moveable or Dual Lagna: Sthira (Fixed) sign is traditionally preferred.`);
      }
      break;
    }
    case "grihaarambham": {
      if (isPure) {
        explanation = `✅ 12th House (Vyaya) is completely empty and pure. Construction proceeds smoothly without financial hemorrhage.`;
      } else {
        explanation = `⚠️ Vyaya Bhava Affliction: 12th House is occupied by ${occupantNames}. 12th house must be empty for laying foundation stone.`;
      }
      const isFixedLagna = [1, 4, 7, 10].includes(lagnaRasi);
      if (isFixedLagna) {
        extraNotes.push(`✨ Sthira Lagna (Fixed Sign): Best for structural stability and building durability.`);
      }
      break;
    }
  }

  return {
    eventId: ev.id,
    eventName: ev.name,
    icon: ev.icon,
    isPure,
    targetHouse: ev.targetHouse,
    targetHouseName: ev.targetHouseName,
    occupants,
    status,
    explanation,
    extraNotes
  };
}

/**
 * Evaluates Classical Dosha Apavadas & Protective Yogas (దోష పరిహారాలు)
 */
export function evaluateDoshaApavadas(lagnaRasi, rawPlanets = [], activeMuhurthaIdx = 0, isPushkara = false) {
  const houseMap = getPlanetaryHouseDistribution(lagnaRasi, rawPlanets);
  const apavadas = [];

  // 1. Guru in Kendra (1, 4, 7, 10) - Supreme Classical Protector
  // "Yatha simham samasadhya vanagaja vinasyati, tatha brihaspatav lagne sarva dosha vinasyati"
  const jupHouseStr = Object.keys(houseMap).find(h => houseMap[h].some(p => p.name.toLowerCase() === "jupiter"));
  const jupHouse = jupHouseStr ? Number(jupHouseStr) : 0;
  if ([1, 4, 7, 10].includes(jupHouse)) {
    const isLagna = jupHouse === 1;
    apavadas.push({
      id: "guru_kendra",
      name: isLagna ? "Guru in Lagna (బృహస్పతి లగ్న రక్ష)" : `Guru in Kendra ${jupHouse}.`,
      icon: "👑",
      power: "Supreme (మహా రక్ష)",
      explanation: isLagna
        ? "Jupiter in Lagna destroys hundreds of afflictions, neutralizing minor and medium doshas per Sage Parashara."
        : `Jupiter placed in angular House #${jupHouse} provides sovereign protection against adverse combinations.`
    });
  }

  // 2. Upachaya Malefics (Sun, Mars, Saturn, Rahu, Ketu in 3, 6, 11)
  const malefics = ["sun", "mars", "saturn", "rahu", "ketu"];
  const upachayaHouses = [3, 6, 11];
  const upachayaFound = [];
  upachayaHouses.forEach(h => {
    houseMap[h].forEach(p => {
      if (malefics.includes(p.name.toLowerCase())) {
        upachayaFound.push(`${p.name} in H${h}`);
      }
    });
  });

  if (upachayaFound.length >= 2) {
    apavadas.push({
      id: "upachaya_malefics",
      name: "Upachaya Malefic Shield (ఉపచయ స్థాన బల రక్ష)",
      icon: "🛡️",
      power: "Strong (ఉత్తమ రక్ష)",
      explanation: `Natural malefics fortified in growth houses (${upachayaFound.join(", ")}) conquer obstructions and protect the Muhurtha.`
    });
  }

  // 3. Benefics in Kendra or Trikona (Venus/Mercury in 1, 4, 5, 7, 9, 10)
  const beneficsInGood = [];
  [1, 4, 5, 7, 9, 10].forEach(h => {
    houseMap[h].forEach(p => {
      const pLow = p.name.toLowerCase();
      if ((pLow === "venus" || pLow === "mercury") && !p.isCombust) {
        beneficsInGood.push(`${p.name} in H${h}`);
      }
    });
  });

  if (beneficsInGood.length > 0) {
    apavadas.push({
      id: "benefics_kendra_trikona",
      name: "Benefics in Auspicious Houses (శుభ గ్రహ బలం)",
      icon: "✨",
      power: "Favorable (శుభ రక్ష)",
      explanation: `Bright benefics (${beneficsInGood.join(", ")}) infuse the election with auspicious growth and harmony.`
    });
  }

  // 4. Pushkaraamsha / Pushkara Navamsha Lagna
  if (isPushkara) {
    apavadas.push({
      id: "pushkara_amsha",
      name: "Pushkaraamsha Kavacha (పుష్కరాంశ రక్ష)",
      icon: "💎",
      power: "Supreme (మహా రక్ష)",
      explanation: "Lagna rising in sacred Pushkara degree bestows celestial vitality and neutralizes inherent weakness in the Rasi."
    });
  }

  // 5. Abhijit Muhurtha (8th diurnal slot - midday)
  if (activeMuhurthaIdx === 7) {
    apavadas.push({
      id: "abhijit_muhurtha",
      name: "Abhijit Muhurtha Victory (అభిజిత్ ముహూర్తం)",
      icon: "☀️",
      power: "Strong (ఉత్తమ రక్ష)",
      explanation: "Lord Shiva's victorious midday Muhurtha cleanses weekday flaws and neutralizes minor tithi blemish."
    });
  }

  return apavadas;
}

/**
 * Calculates Muhurtha Purity Score (0 - 100%)
 */
export function calculateMuhurthaPurityScore(doshaResults, bhavaShuddhi, apavadas = [], activeFilters = null) {
  let score = 100;

  const { sectionA = [], sectionB = [], sectionC = [] } = doshaResults;

  // Retrieve active limb / dosha / rules filters if available
  const filters = activeFilters || (typeof localStorage !== "undefined" ? (() => {
    try {
      const raw = localStorage.getItem("ejataka_panchang_limb_filters");
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  })() : null);

  // Section A: Mahadoshas (Filtered by user preference)
  const presentA = sectionA.filter(d => {
    if (d.status !== "Present") return false;
    if (filters && filters.ekavimshati && filters.ekavimshati[d.id] === false) {
      return false; // Ignored if user unchecked this Ekavimshati Mahadosha
    }
    return true;
  });
  // Apavada Allowances (Filtered by user preference)
  const allowGuruKendra = !filters?.apavadas || filters.apavadas.allow_guru_kendra !== false;
  const allowPushkara = !filters?.apavadas || filters.apavadas.allow_pushkara !== false;
  const allowUpachaya = !filters?.apavadas || filters.apavadas.allow_upachaya !== false;

  const apavadaShield = allowGuruKendra && apavadas.some(a => a.power.includes("Supreme"));

  presentA.forEach(_ => {
    score -= apavadaShield ? 10 : 25;
  });

  // Section B: Time Restrictions (Filtered by user preference)
  const overlappingB = sectionB.filter(r => {
    if (!r.overlaps) return false;
    if (filters && filters.otherRules && filters.otherRules[r.id] === false) {
      return false; // Ignored if user unchecked this time restriction
    }
    return true;
  });
  overlappingB.forEach(_ => {
    score -= 15;
  });

  // Section C: Other Rules (Filtered by user preference)
  const afflictedC = sectionC.filter(c => {
    if (!c.isAfflicted) return false;
    if (filters && filters.otherRules && filters.otherRules[c.id] === false) {
      return false; // Ignored if user unchecked this other rule
    }
    return true;
  });
  afflictedC.forEach(_ => {
    score -= 8;
  });

  // Event Bhava Shuddhi violation
  if (bhavaShuddhi && !bhavaShuddhi.isPure && bhavaShuddhi.targetHouse) {
    if (!filters || !filters.otherRules || filters.otherRules.bhava_shuddhi !== false) {
      score -= 30; // Heavy penalty if target house is occupied!
    }
  }

  // Apavada Bonuses (Filtered by user preference)
  if (apavadaShield) score += 12;
  if (allowPushkara && apavadas.some(a => a.id === "pushkara_amsha")) score += 8;
  if (allowUpachaya && apavadas.some(a => a.id === "upachaya_malefics")) score += 5;

  score = Math.max(0, Math.min(100, Math.round(score)));

  let grade = "Uttama";
  let gradeTelugu = "ఉత్తమ శ్రేష్ఠ ముహూర్తం";
  let stars = "⭐⭐⭐⭐⭐";
  let color = "#15803d";
  let badgeBg = "#dcfce7";

  if (score >= 80) {
    grade = "Uttama (Auspicious)";
    gradeTelugu = "ఉత్తమ శ్రేష్ఠ ముహూర్తం";
    stars = "⭐⭐⭐⭐⭐";
    color = "#15803d";
    badgeBg = "#dcfce7";
  } else if (score >= 60) {
    grade = "Madhyama (Moderate)";
    gradeTelugu = "మధ్యమ ముహూర్తం";
    stars = "⭐⭐⭐";
    color = "#b45309";
    badgeBg = "#fef3c7";
  } else {
    grade = "Varjya (Inauspicious)";
    gradeTelugu = "వర్జ్య ముహూర్తం (నిషేధం)";
    stars = "⚠️";
    color = "#dc2626";
    badgeBg = "#fee2e2";
  }

  return {
    score,
    grade,
    gradeTelugu,
    stars,
    color,
    badgeBg,
    presentMahadoshasCount: presentA.length,
    overlappingRestrictionsCount: overlappingB.length,
    isBhavaPure: bhavaShuddhi ? bhavaShuddhi.isPure : true
  };
}

/**
 * Renders the Event-Specific Bhava Shuddhi & Apavada Banner in MUH subtab
 */
export function renderEventShuddhiAndApavadas(containerId, eventId, bhavaShuddhi, apavadas = [], purityScore = null) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const ev = MUHURTHA_EVENTS[eventId] || MUHURTHA_EVENTS.general;

  const html = `
    <div style="background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 10px 14px; margin-bottom: 12px; display: flex; flex-direction: column; gap: 8px;">
      
      <!-- Top Row: Event Selection + Purity Score -->
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <label for="muhEventSelect" style="font-size: 12px; font-weight: 700; color: var(--text-muted); margin: 0; white-space: nowrap;">
            <span>🎯</span> Event / కార్యం:
          </label>
          <select id="muhEventSelect" class="form-control" style="font-size: 12px; height: 30px; font-weight: 700; color: var(--primary); padding: 2px 8px; min-width: 210px; cursor: pointer;">
            <option value="general" ${eventId === 'general' ? 'selected' : ''}>🌟 General (సాధారణ ముహూర్తం)</option>
            <option value="marriage" ${eventId === 'marriage' ? 'selected' : ''}>💍 Vivaha / Marriage (వివాహం) [7th Empty]</option>
            <option value="upanayanam" ${eventId === 'upanayanam' ? 'selected' : ''}>🪢 Upanayanam (ఉపనయనం) [8th Empty]</option>
            <option value="grihapravesha" ${eventId === 'grihapravesha' ? 'selected' : ''}>🏡 Grihapravesha (గృహప్రవేశం) [4th Empty]</option>
            <option value="grihaarambham" ${eventId === 'grihaarambham' ? 'selected' : ''}>🏗️ Grihaarambham (గృహారంభం) [12th Empty]</option>
          </select>
        </div>

        ${purityScore ? `
          <div style="display: flex; align-items: center; gap: 6px;">
            <span style="font-size: 11px; font-weight: 600; color: var(--text-muted);">Purity Score:</span>
            <span class="badge" style="background: ${purityScore.badgeBg}; color: ${purityScore.color}; border: 1px solid ${purityScore.color}40; font-size: 12px; font-weight: 800; padding: 3px 8px;">
              ${purityScore.stars} ${purityScore.score}% (${purityScore.grade})
            </span>
          </div>
        ` : ''}
      </div>

      <!-- Middle: Bhava Shuddhi Status for Event -->
      ${bhavaShuddhi && bhavaShuddhi.targetHouse ? `
        <div style="background: ${bhavaShuddhi.isPure ? '#f0fdf4' : '#fef2f2'}; border-left: 3px solid ${bhavaShuddhi.isPure ? '#16a34a' : '#dc2626'}; padding: 6px 10px; border-radius: 3px; font-size: 0.82rem;">
          <div style="font-weight: 700; color: ${bhavaShuddhi.isPure ? '#16a34a' : '#dc2626'}; display: flex; justify-content: space-between; align-items: center;">
            <span>${bhavaShuddhi.icon} ${bhavaShuddhi.targetHouseName} Shuddhi:</span>
            <span>${bhavaShuddhi.status}</span>
          </div>
          <div style="color: var(--text-main); margin-top: 2px;">
            ${bhavaShuddhi.explanation}
          </div>
          ${bhavaShuddhi.extraNotes && bhavaShuddhi.extraNotes.length ? `
            <div style="margin-top: 4px; padding-top: 4px; border-top: 1px dashed var(--border-color); font-size: 0.76rem; color: var(--text-muted); display: flex; flex-direction: column; gap: 2px;">
              ${bhavaShuddhi.extraNotes.map(n => `<div>${n}</div>`).join('')}
            </div>
          ` : ''}
        </div>
      ` : ''}

      <!-- Bottom: Active Dosha Apavadas (Protective Yogas) -->
      ${apavadas && apavadas.length ? `
        <div style="background: #eff6ff; border-left: 3px solid #3b82f6; padding: 6px 10px; border-radius: 3px; font-size: 0.82rem;">
          <div style="font-weight: 700; color: #1d4ed8; margin-bottom: 3px; display: flex; align-items: center; gap: 5px;">
            <span>🛡️ Active Protective Yogas (దోష పరిహారాలు / రక్షక యోగాలు):</span>
          </div>
          <div style="display: flex; flex-direction: column; gap: 3px;">
            ${apavadas.map(a => `
              <div style="font-size: 0.78rem; color: var(--text-main); display: flex; align-items: flex-start; gap: 4px;">
                <span>${a.icon}</span>
                <span><strong>${a.name} [${a.power}]:</strong> ${a.explanation}</span>
              </div>
            `).join('')}
          </div>
        </div>
      ` : `
        <div style="font-size: 0.75rem; color: var(--text-muted); font-style: italic;">
          ℹ️ No major Apavada (Guru Kendra, Upachaya malefic shield) active at this moment. Standard dosha thresholds apply.
        </div>
      `}

    </div>
  `;

  container.innerHTML = html;
}

/**
 * Renders the Traditional Muhurtha Patrika (Certificate / Card View)
 */
export function renderMuhurthaPatrika(containerId, data) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const {
    eventTitle = "శుభ ముహూర్తం",
    eventIcon = "✨",
    dateTimeStr = "--",
    city = "Hyderabad",
    tithi = "--",
    vara = "--",
    nakshatra = "--",
    yoga = "--",
    karana = "--",
    lagna = "--",
    lagnaSpan = "--",
    coreLagna = "--",
    lagnaTyajyam = "--",
    pushkaraStatus = "--",
    panchakam = "--",
    activeMuhurtha = "--",
    bhavaShuddhi = null,
    apavadas = [],
    purityScore = null,
    doshaSummary = ""
  } = data;

  const scoreText = purityScore ? `${purityScore.score}% (${purityScore.grade})` : "--";

  const html = `
    <div class="muhurtha-patrika-card" style="background: #fff; color: #1e293b; border: 2px solid #b45309; border-radius: 8px; padding: 24px; max-width: 780px; margin: 0 auto; box-shadow: 0 4px 15px rgba(0,0,0,0.06); font-family: 'Segoe UI', Tahoma, sans-serif;">
      
      <!-- Top Decorative Sanskrit Header -->
      <div style="text-align: center; border-bottom: 2px double #b45309; padding-bottom: 12px; margin-bottom: 16px;">
        <div style="font-size: 1.5rem; color: #b45309; font-weight: 800; letter-spacing: 1px;">
          🕉️ శ్రీ శుభముహూర్త నిర్ణయ పత్రిక 🕉️
        </div>
        <div style="font-size: 0.85rem; color: #78350f; font-weight: 600; margin-top: 2px;">
          e-JATAKA Classical Electional Astrology Reference
        </div>
        <div style="font-size: 1.15rem; font-weight: 800; color: #b45309; margin-top: 8px; background: #fef3c7; display: inline-block; padding: 4px 18px; border-radius: 20px; border: 1px solid #fde68a;">
          ${eventIcon} ${eventTitle}
        </div>
      </div>

      <!-- Core Metadata Row -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 16px; background: #fffbeb; padding: 12px; border-radius: 6px; border: 1px solid #fde68a;">
        <div><strong>📅 ముహూర్త కాలం:</strong> ${dateTimeStr}</div>
        <div><strong>📍 స్థలం (City):</strong> ${city}</div>
        <div><strong>⚖️ లగ్నం (Ascendant):</strong> ${lagna}</div>
        <div><strong>✨ లగ్న ప్రమాణం:</strong> ${lagnaSpan}</div>
      </div>

      <!-- 5 Angas of Panchangam Table -->
      <div style="margin-bottom: 16px;">
        <h4 style="margin: 0 0 8px 0; font-size: 0.92rem; font-weight: 700; color: #78350f; border-bottom: 1px solid #fde68a; padding-bottom: 4px;">
          📜 పంచాంగ శుద్ధి (Five Limbs)
        </h4>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px;">
          <div style="background: #fafaf9; border: 1px solid #e7e5e4; padding: 6px 8px; border-radius: 4px;">
            <div style="font-size: 10px; color: #78716c; font-weight: 700;">తిథి</div>
            <div style="font-weight: 700; font-size: 12px; color: #1c1917;">${tithi}</div>
          </div>
          <div style="background: #fafaf9; border: 1px solid #e7e5e4; padding: 6px 8px; border-radius: 4px;">
            <div style="font-size: 10px; color: #78716c; font-weight: 700;">వారం</div>
            <div style="font-weight: 700; font-size: 12px; color: #1c1917;">${vara}</div>
          </div>
          <div style="background: #fafaf9; border: 1px solid #e7e5e4; padding: 6px 8px; border-radius: 4px;">
            <div style="font-size: 10px; color: #78716c; font-weight: 700;">నక్షత్రం</div>
            <div style="font-weight: 700; font-size: 12px; color: #1c1917;">${nakshatra}</div>
          </div>
          <div style="background: #fafaf9; border: 1px solid #e7e5e4; padding: 6px 8px; border-radius: 4px;">
            <div style="font-size: 10px; color: #78716c; font-weight: 700;">యోగం</div>
            <div style="font-weight: 700; font-size: 12px; color: #1c1917;">${yoga}</div>
          </div>
          <div style="background: #fafaf9; border: 1px solid #e7e5e4; padding: 6px 8px; border-radius: 4px;">
            <div style="font-size: 10px; color: #78716c; font-weight: 700;">కరణం</div>
            <div style="font-weight: 700; font-size: 12px; color: #1c1917;">${karana}</div>
          </div>
        </div>
      </div>

      <!-- Muhurtha Special Parameters -->
      <div style="margin-bottom: 16px;">
        <h4 style="margin: 0 0 8px 0; font-size: 0.92rem; font-weight: 700; color: #78350f; border-bottom: 1px solid #fde68a; padding-bottom: 4px;">
          ⏱️ ముహూర్త విశేషాలు (Electional Factors)
        </h4>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; font-size: 0.85rem;">
          <div><strong>ముహూర్తం:</strong> ${activeMuhurtha}</div>
          <div><strong>పంచకం:</strong> ${panchakam}</div>
          <div><strong>లగ్న త్యాజ్యం:</strong> ${lagnaTyajyam}</div>
          <div><strong>పుష్కరాంశ స్థితి:</strong> ${pushkaraStatus}</div>
        </div>
      </div>

      <!-- Bhava Shuddhi & Apavada Section -->
      ${bhavaShuddhi ? `
        <div style="margin-bottom: 16px; background: ${bhavaShuddhi.isPure ? '#f0fdf4' : '#fef2f2'}; border: 1px solid ${bhavaShuddhi.isPure ? '#86efac' : '#fca5a5'}; padding: 10px 12px; border-radius: 6px;">
          <div style="font-weight: 700; color: ${bhavaShuddhi.isPure ? '#166534' : '#991b1b'}; margin-bottom: 2px;">
            ${bhavaShuddhi.icon} ${bhavaShuddhi.targetHouseName} Shuddhi: ${bhavaShuddhi.status}
          </div>
          <div style="font-size: 0.82rem; color: #1e293b;">
            ${bhavaShuddhi.explanation}
          </div>
        </div>
      ` : ''}

      <!-- Apavadas Protection -->
      ${apavadas && apavadas.length ? `
        <div style="margin-bottom: 16px; background: #eff6ff; border: 1px solid #bfdbfe; padding: 10px 12px; border-radius: 6px; font-size: 0.82rem;">
          <div style="font-weight: 700; color: #1e40af; margin-bottom: 4px;">
            🛡️ దోష పరిహారాలు & రక్షక యోగాలు (Apavadas Active):
          </div>
          ${apavadas.map(a => `<div>${a.icon} <strong>${a.name}:</strong> ${a.explanation}</div>`).join('')}
        </div>
      ` : ''}

      <!-- Final Verdict Box -->
      <div style="background: #f8fafc; border: 2px dashed #94a3b8; padding: 12px; border-radius: 6px; text-align: center; margin-top: 14px;">
        <div style="font-size: 0.85rem; color: #64748b; font-weight: 600;">ముహూర్త పరిశుద్ధత & ఫల నిర్ణయం (Final Muhurtha Verdict)</div>
        <div style="font-size: 1.15rem; font-weight: 800; color: ${purityScore ? purityScore.color : '#15803d'}; margin-top: 4px;">
          ${purityScore ? purityScore.stars : ''} ${purityScore ? purityScore.gradeTelugu : 'శుభ ముహూర్తం'} (${scoreText})
        </div>
        <div style="font-size: 0.78rem; color: #475569; margin-top: 3px;">
          ${doshaSummary || 'సర్వతోభద్ర పరిశుద్ధమైన శుభ సమయంగా నిర్ణయించడమైనది.'}
        </div>
      </div>

      <!-- Action Button (Print / Export) -->
      <div style="text-align: center; margin-top: 18px;" class="no-print">
        <button type="button" class="btn btn-primary" onclick="window.print()" style="padding: 8px 24px; font-weight: 700; font-size: 0.9rem; cursor: pointer; display: inline-flex; align-items: center; gap: 8px;">
          <span>🖨️</span> Print / Save as PDF
        </button>
      </div>

    </div>
  `;

  container.innerHTML = html;
}

/**
 * Evaluates Maasa Suitability by Event
 */
export function evaluateMasaSuitability(masaStr, eventId = "general") {
  const s = (masaStr || "").toLowerCase().replace(/[^a-z]/g, "");

  if (eventId === "marriage") {
    // Vivaha Maasa Shuddhi:
    // Auspicious: Magha, Phalguna, Vaishakha, Jyeshtha, Margashira, Kartika
    // Strictly Prohibited: Chaitra (prohibited for marriage), Ashadha (Devashayana), Bhadrapada (Pitri Paksha), Pushya (Dhanurmasa / Shunya masa)
    if (/^(magha|magh|phalguna|phalgun|palguna|vaishakha|vaishakh|vaisakha|jyeshtha|jyeshta|margashira|margasira|kartika|karthika)$/.test(s)) {
      return { isAuspicious: true, status: "Auspicious Masa", note: "Prescribed month for Vivaha" };
    }
    if (/^(chaitra|ashadha|bhadrapada|pushya|pausha)$/.test(s)) {
      return { isAuspicious: false, status: "Inauspicious Masa", note: "Prohibited month for Vivaha" };
    }
    return { isAuspicious: false, status: "Medium / Unfavorable Masa", note: "Avoided for Vivaha" };
  }

  if (eventId === "grihapravesha") {
    // Grihapravesha does not require Uttarayana; both Uttarayana & Dakshinayana auspicious months are approved:
    // Auspicious: Vaishakha, Jyeshtha, Shravana, Kartika, Margashira, Magha, Phalguna
    // Prohibited: Chaitra, Ashadha, Bhadrapada, Ashwayuja, Pushya
    if (/^(vaishakha|vaisakha|jyeshtha|jyeshta|shravana|sravana|kartika|karthika|margashira|margasira|magha|magh|phalguna|phalgun)$/.test(s)) {
      return { isAuspicious: true, status: "Auspicious Masa", note: "Prescribed month for Grihapravesha" };
    }
    return { isAuspicious: false, status: "Inauspicious Masa", note: "Avoided for Grihapravesha" };
  }

  if (eventId === "upanayanam") {
    // Strictly require Uttarayana: Makara to Mithuna (Magha, Phalguna, Chaitra, Vaishakha, Jyeshtha)
    if (/^(magha|phalguna|chaitra|vaishakha|jyeshtha)$/.test(s)) {
      return { isAuspicious: true, status: "Auspicious Uttarayana Masa", note: "Prescribed month for Upanayanam" };
    }
    return { isAuspicious: false, status: "Inauspicious Dakshinayana Masa", note: "Avoided for Upanayanam" };
  }

  if (eventId === "grihaarambham") {
    // Auspicious: Vaishakha, Sravana, Margashira, Magha, Phalguna
    if (/^(vaishakha|shravana|sravana|margashira|magha|phalguna)$/.test(s)) {
      return { isAuspicious: true, status: "Auspicious Masa", note: "Prescribed month for Grihaarambham" };
    }
    return { isAuspicious: false, status: "Inauspicious Masa", note: "Avoided for Grihaarambham" };
  }

  // General Auspicious Masas
  const isAusp = /^(vaishakha|shravana|ashwayuja|margashira|magha|phalguna)$/.test(s);
  return { isAuspicious: isAusp, status: isAusp ? "Auspicious Masa" : "Regular Masa", note: "" };
}

/**
 * Evaluates Guru and Shukra Moudhya (Combustion / Astangata)
 */
export function evaluateMoudhya(planets = [], rowRemark = "") {
  let isSukraCombust = false;
  let isGuruCombust = false;

  planets.forEach(p => {
    const pName = (p.name || "").toLowerCase();
    if (pName === "venus" && p.is_combust) isSukraCombust = true;
    if (pName === "jupiter" && p.is_combust) isGuruCombust = true;
  });

  const remarkLow = (rowRemark || "").toLowerCase();
  if (remarkLow.includes("sukra") || remarkLow.includes("sukrasta")) isSukraCombust = true;
  if (remarkLow.includes("guru") || remarkLow.includes("guru asta")) isGuruCombust = true;

  const isMoudhya = isSukraCombust || isGuruCombust;
  const moudhyaType = (isSukraCombust && isGuruCombust)
    ? "Sukra & Guru Moudhya (Both Combust)"
    : isSukraCombust ? "Shukra Moudhya (Venus Combust)" : isGuruCombust ? "Guru Moudhya (Jupiter Combust)" : "None";

  return { isMoudhya, isSukraCombust, isGuruCombust, moudhyaType };
}

/**
 * Evaluates Panchanga Shuddhi (Tithi, Vara, Nakshatra, Yoga, Karana)
 */
export function evaluatePanchangaShuddhi(tithiIdx, varaIdx, nakIdx, yogaIdx, karanaIdx, eventId = "general", customFilters = null) {
  // 1. TITHI
  // Rikta: 4, 9, 14, 19, 24, 29
  const isRikta = [4, 9, 14, 19, 24, 29].includes(tithiIdx);
  const isAmavasya = (tithiIdx === 30);
  const isAshtami = (tithiIdx === 8 || tithiIdx === 23);

  // For Marriage: Krishna Paksha Ashtami to Amavasya (23 to 30) is strictly avoided
  const isDeepKrishna = (eventId === "marriage" && tithiIdx >= 23);

  let tithiPure = !isRikta && !isAmavasya && !isAshtami && !isDeepKrishna;
  let tithiNote = isRikta
    ? "Rikta Tithi (Inauspicious)"
    : isAmavasya ? "Amavasya (Prohibited)"
      : isAshtami ? "Ashtami (Avoided)"
        : isDeepKrishna ? "Krishna Paksha Ashtami to Amavasya (Avoided for Vivaha)"
          : "Pure Tithi";

  // 2. VARA (WEEKDAY)
  // Sunday=0, Monday=1, Tuesday=2, Wednesday=3, Thursday=4, Friday=5, Saturday=6
  const isCruelVara = (varaIdx === 2 || varaIdx === 6); // Tuesday, Saturday
  let varaPure = (eventId === "general") ? true : !isCruelVara;
  let varaNote = varaIdx === 2 ? "Mangalavara / Tuesday (Krodha Vara - Avoided)" : varaIdx === 6 ? "Sanivara / Saturday (Manda Vara - Avoided)" : "Auspicious Weekday";

  // 3. NAKSHATRA
  // Marriage auspicious nakshatras: Rohini (4), Mrigashira (5), Uttara Phalguni (12), Hasta (13), Chitra (14), Swati (15), Anuradha (17), Uttarashadha (21), Shravana (22), Dhanishta (23), Shatabhisha (24), Uttarabhadra (26), Revati (27)
  const marriageNakshatras = [4, 5, 12, 13, 14, 15, 17, 21, 22, 23, 24, 26, 27];
  const inauspiciousNaks = [2, 3, 6, 9, 10, 11, 16, 18, 19, 20, 25]; // Bharani, Krittika, Ardra, Ashlesha, Magha, PPha, Vishakha, Jyeshtha, Moola, PSha, PBha

  let nakPure = true;
  let nakNote = "Pure Nakshatra";
  if (eventId === "marriage") {
    nakPure = marriageNakshatras.includes(nakIdx);
    nakNote = nakPure ? "Prescribed Vivaha Nakshatra" : "Not a prescribed Vivaha Nakshatra";
  } else {
    nakPure = !inauspiciousNaks.includes(nakIdx);
    nakNote = nakPure ? "Auspicious Nakshatra" : "Inauspicious Nakshatra";
  }

  // 4. YOGA
  const inauspiciousYogas = [1, 6, 9, 10, 13, 15, 17, 18, 19, 27];
  let yogaPure = !inauspiciousYogas.includes(yogaIdx);
  let yogaNote = (yogaIdx === 17 || yogaIdx === 27) ? "Mahapata Yoga (Vyatipata/Vaidhriti - Prohibited)" : yogaPure ? "Auspicious Yoga" : "Inauspicious Yoga";

  // 5. KARANA
  const isVishti = ((karanaIdx - 2) % 7 === 6 && karanaIdx >= 2 && karanaIdx <= 57);
  let karanaPure = !isVishti;
  let karanaNote = isVishti ? "Vishti (Bhadra) Karana (Prohibited)" : "Auspicious Karana";

  // Custom User Filter Overrides
  const limbFilters = customFilters || (typeof localStorage !== "undefined" ? (() => {
    try {
      const raw = localStorage.getItem("ejataka_panchang_limb_filters");
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  })() : null);

  if (limbFilters) {
    if (limbFilters.tithi && limbFilters.tithi[tithiIdx] === false) {
      tithiPure = false;
      tithiNote = "Custom Filter: Excluded Tithi";
    }
    if (limbFilters.vaara && limbFilters.vaara[varaIdx] === false) {
      varaPure = false;
      varaNote = "Custom Filter: Excluded Weekday";
    }
    if (limbFilters.nakshatra && limbFilters.nakshatra[nakIdx] === false) {
      nakPure = false;
      nakNote = "Custom Filter: Excluded Nakshatra";
    }
    if (limbFilters.yoga && limbFilters.yoga[yogaIdx] === false) {
      yogaPure = false;
      yogaNote = "Custom Filter: Excluded Yoga";
    }
    if (limbFilters.karana) {
      const k11 = ((karanaIdx - 1) % 11) + 1;
      if (limbFilters.karana[k11] === false) {
        karanaPure = false;
        karanaNote = "Custom Filter: Excluded Karana";
      }
    }
  }

  const isAllPure = tithiPure && varaPure && nakPure && yogaPure && karanaPure;

  return {
    isAllPure,
    tithiPure, tithiNote,
    varaPure, varaNote,
    nakPure, nakNote,
    yogaPure, yogaNote,
    karanaPure, karanaNote
  };
}

/**
 * Evaluates Balavanta Lagna (Strong Ascendant)
 */
export function evaluateBalavantaLagna(lagnaRasi, lagnaDeg, rawPlanets = [], eventId = "general") {
  const houseMap = getPlanetaryHouseDistribution(lagnaRasi, rawPlanets);
  const malefics = ["sun", "mars", "saturn", "rahu", "ketu"];
  const benefics = ["jupiter", "venus", "mercury"];

  // 1. Is 8th house clean of malefics?
  const eighthHousePlanets = houseMap[8] || [];
  const hasMaleficIn8th = eighthHousePlanets.some(p => malefics.includes(p.name.toLowerCase()));

  // 2. Benefics in Kendra or Trikona
  let beneficCount = 0;
  [1, 4, 5, 7, 9, 10].forEach(h => {
    houseMap[h].forEach(p => {
      if (benefics.includes(p.name.toLowerCase()) && !p.isCombust) beneficCount++;
    });
  });

  // 3. Lagna Kartari (Malefics in 12 and 2)
  const prev12 = houseMap[12] || [];
  const next2 = houseMap[2] || [];
  const isKartari = prev12.some(p => malefics.includes(p.name.toLowerCase())) &&
    next2.some(p => malefics.includes(p.name.toLowerCase()));

  // 4. Fixed Lagna (Sthira)
  const isFixedLagna = [1, 4, 7, 10].includes(lagnaRasi); // Taurus, Leo, Scorpio, Aquarius

  let isStrong = !isKartari && !hasMaleficIn8th && (beneficCount >= 1 || isFixedLagna);
  let verdict = isStrong ? "Balavanta Lagna (Strong Ascendant)" : "Weak / Afflicted Lagna";
  let reasons = [];
  if (isKartari) reasons.push("Lagna in Kartari");
  if (hasMaleficIn8th) reasons.push("Malefic in 8th House");
  if (beneficCount > 0) reasons.push(`${beneficCount} Benefic(s) in Kendra/Trikona`);
  if (isFixedLagna) reasons.push("Sthira Lagna (Fixed)");

  return {
    isStrong,
    verdict,
    isKartari,
    hasMaleficIn8th,
    isFixedLagna,
    beneficCount,
    reasons
  };
}

/**
 * Scans candidate Muhurtha windows within loaded records
 */
export function scanAuspiciousWindows(records = [], eventId = "general", timeSlot = "morning", maxDays = 15, options = {}) {
  const results = [];
  const rejectionLog = [];
  const ev = MUHURTHA_EVENTS[eventId] || MUHURTHA_EVENTS.general;

  const {
    panchangamLib = null,
    lat = 17.385,
    lon = 78.487,
    ayanMode = 1,
    evaluatorFunc = null,
    filterPreferences = {}
  } = options;

  // Retrieve user custom filters from options or localStorage
  const userFilters = options.limbFilters || (typeof localStorage !== "undefined" ? (() => {
    try {
      const raw = localStorage.getItem("ejataka_panchang_limb_filters");
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  })() : null);

  const otherRules = userFilters?.otherRules || {};

  const filters = {
    enforceMasa: filterPreferences.enforceMasa !== false && otherRules.masa_shuddhi !== false,
    enforceMoudhya: filterPreferences.enforceMoudhya !== false && otherRules.moudhya_combustion !== false,
    enforceTithi: filterPreferences.enforceTithi !== false,
    enforceVara: filterPreferences.enforceVara !== false,
    enforceNakshatra: filterPreferences.enforceNakshatra !== false,
    enforceYogaKarana: filterPreferences.enforceYogaKarana !== false,
    enforceBalavantaLagna: filterPreferences.enforceBalavantaLagna !== false && otherRules.balavanta_lagna !== false,
    enforceBhavaShuddhi: filterPreferences.enforceBhavaShuddhi !== false && otherRules.bhava_shuddhi !== false,
    minScore: filterPreferences.minScore !== undefined ? filterPreferences.minScore : (eventId === "general" ? 75 : 80),
    userFilters
  };

  let startHour = 6;
  let endHour = 12;
  if (timeSlot === "afternoon") { startHour = 12; endHour = 17; }
  else if (timeSlot === "evening") { startHour = 17; endHour = 21; }
  else if (timeSlot === "allday") { startHour = 6; endHour = 21; }

  const targetRecords = records.slice(0, maxDays);

  targetRecords.forEach((row) => {
    const dateStr = row.date;
    const dayShort = row.dayShort || "";
    const pData = (row.calc && row.calc.pData) ? row.calc.pData : (row.calc || {});
    const masa = row.masa || pData.masa_name || "";
    const rawVara = (row.calc && row.calc.varaIndex !== undefined) ? row.calc.varaIndex : (pData.vara_index !== undefined ? pData.vara_index : 0);
    const tithiIdx = pData.tithi_index || 1;
    const nakIdx = pData.nakshatra_index || pData.nak_index || 1;
    const yogaIdx = pData.yoga_index || 1;
    const karanaIdx = pData.karana_index || 1;

    // 1. Check Maasa Shuddhi
    if (filters.enforceMasa && eventId !== "general") {
      const masaSuitability = evaluateMasaSuitability(masa, eventId);
      if (!masaSuitability.isAuspicious) {
        rejectionLog.push(`${dateStr}: Inauspicious Masa (${masa} - ${masaSuitability.note})`);
        return;
      }
    }

    // 2. Check Guru & Shukra Moudhya (Combustion)
    if (filters.enforceMoudhya && eventId !== "general") {
      const moudhya = evaluateMoudhya(pData.planets || [], row.remark || "");
      if (moudhya.isMoudhya) {
        rejectionLog.push(`${dateStr}: Prohibited due to ${moudhya.moudhyaType}`);
        return;
      }
    }

    // 3. Check Panchanga Shuddhi
    const panShuddhi = evaluatePanchangaShuddhi(tithiIdx, rawVara, nakIdx, yogaIdx, karanaIdx, eventId, userFilters);
    let panFailed = false;
    const reasons = [];

    if (filters.enforceTithi && !panShuddhi.tithiPure) {
      panFailed = true;
      reasons.push(panShuddhi.tithiNote);
    }
    if (filters.enforceVara && !panShuddhi.varaPure) {
      panFailed = true;
      reasons.push(panShuddhi.varaNote);
    }
    if (filters.enforceNakshatra && !panShuddhi.nakPure) {
      panFailed = true;
      reasons.push(panShuddhi.nakNote);
    }
    if (filters.enforceYogaKarana && (!panShuddhi.yogaPure || !panShuddhi.karanaPure)) {
      panFailed = true;
      if (!panShuddhi.yogaPure) reasons.push(panShuddhi.yogaNote);
      if (!panShuddhi.karanaPure) reasons.push(panShuddhi.karanaNote);
    }

    if (panFailed) {
      rejectionLog.push(`${dateStr}: ${reasons.join(", ")}`);
      return;
    }

    // Check Tarabala (if natal birth star provided and enabled)
    if (options.janmaNakshatraIdx && (!userFilters?.tarabala || userFilters.tarabala.enforce_tarabala !== false)) {
      const tara = ((nakIdx - options.janmaNakshatraIdx + 27) % 9) + 1;
      if (tara === 3 || tara === 5 || tara === 7) {
        rejectionLog.push(`${dateStr}: Adverse Tarabala (${tara === 3 ? 'Vipat' : tara === 5 ? 'Pratyak' : 'Naidhana'})`);
        return;
      }
    }

    // Date parsing for Julian Day calculation
    const parts = dateStr.split("-").map(Number);
    const year = parts[0] || 2026;
    const month = parts[1] || 11;
    const day = parts[2] || 1;

    // 4. Sample discrete time points across the window every 30 minutes
    for (let h = startHour; h < endHour; h++) {
      for (let m = 0; m < 60; m += 30) {
        const totalMins = h * 60 + m;

        let lagnaRasi = 0;
        let lagnaDeg = 0;
        let rawPlanets = [];
        let moonLong = 0;
        let sunLong = 0;

        if (panchangamLib && panchangamLib.calculate_houses && panchangamLib.calculate_planets) {
          try {
            const hourFloat = h + (m / 60.0);
            const jd = panchangamLib.p_julday(year, month, day, hourFloat, 1);
            const houses = panchangamLib.calculate_houses(jd, lat, lon, 'W', ayanMode);
            const asc = houses.ascendant;
            lagnaRasi = Math.floor(asc / 30.0);
            lagnaDeg = asc % 30.0;

            const pls = panchangamLib.calculate_planets(jd, ayanMode);
            rawPlanets = pls.map(p => ({
              name: p.name,
              longitude: p.longitude,
              is_combust: p.is_combust,
              is_retrograde: p.is_retrograde,
              speed: p.speed
            }));

            const sunObj = rawPlanets.find(p => p.name.toLowerCase() === "sun");
            const moonObj = rawPlanets.find(p => p.name.toLowerCase() === "moon");
            sunLong = sunObj ? sunObj.longitude : 210.0;
            moonLong = moonObj ? moonObj.longitude : 45.0;
          } catch (_) { }
        } else {
          // Fallback if library reference omitted
          rawPlanets = (pData.planets || []).map(p => ({
            name: p.name,
            longitude: p.longitude,
            is_combust: p.is_combust
          }));
        }

        // Check Lagna filter (if user unchecked specific rising sign, e.g. Scorpio/Vrishchika)
        if (userFilters && userFilters.lagna && userFilters.lagna[lagnaRasi] === false) {
          continue;
        }

        // Check Chandrabala (if natal Moon rasi provided and enabled)
        if (options.janmaRasiIdx !== undefined && (!userFilters?.tarabala || userFilters.tarabala.enforce_chandrabala !== false)) {
          const transitMoonRasi = Math.floor(moonLong / 30.0);
          const houseFromJanma = ((transitMoonRasi - options.janmaRasiIdx + 12) % 12) + 1;
          if (houseFromJanma === 6 || houseFromJanma === 8 || houseFromJanma === 12) {
            continue;
          }
        }

        // 5. Check Balavanta Lagna
        const balavanta = evaluateBalavantaLagna(lagnaRasi, lagnaDeg, rawPlanets, eventId);
        // Exclude lagnas with Kartari or Malefics in 8th (if enabled)
        if (filters.enforceBalavantaLagna && (balavanta.isKartari || balavanta.hasMaleficIn8th)) {
          continue;
        }

        // 6. Check Event-Specific Bhava Shuddhi
        const bhavaShuddhi = evaluateEventBhavaShuddhi(eventId, lagnaRasi, rawPlanets, moonLong);
        if (filters.enforceBhavaShuddhi && ev.targetHouse && !bhavaShuddhi.isPure) {
          continue;
        }

        // 7. Check Apavadas
        const apavadas = evaluateDoshaApavadas(lagnaRasi, rawPlanets, 0, false);

        // 8. Full 3-Section Evaluation
        let doshaResults = { sectionA: [], sectionB: [], sectionC: [] };
        if (typeof evaluatorFunc === "function") {
          const scanCtx = {
            currentTotalMins: totalMins,
            lagnaRasi,
            lagnaDeg,
            sunLong,
            moonLong,
            rawPlanets,
            dynamicAngas: {
              tithiIndex: tithiIdx,
              nakshatraIndex: nakIdx,
              yogaIndex: yogaIdx,
              karanaIndex: karanaIdx
            },
            sunriseMins: pData.sunrise_mins || 373,
            sunsetMins: pData.sunset_mins || 1066,
            varaIndex: rawVara,
            pData,
            tyajyaStart: 0,
            tyajyaEnd: 0,
            allowApproximation: true
          };
          doshaResults = evaluatorFunc(scanCtx);
        }

        // 9. Calculate Final Classical Score
        const purityScore = calculateMuhurthaPurityScore(doshaResults, bhavaShuddhi, apavadas, userFilters);

        // Accept only high purity slots meeting the configured minScore threshold
        const effectiveMinScore = (userFilters && userFilters.minScore !== undefined) ? userFilters.minScore : filters.minScore;
        if (purityScore.score >= effectiveMinScore) {
          const h12 = h % 12 || 12;
          const ampm = h >= 12 ? "PM" : "AM";
          const timeFormatted = `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`;

          results.push({
            date: dateStr,
            dayShort,
            time: timeFormatted,
            totalMins,
            h,
            m,
            lagnaName: RASI_NAMES_SHORT[lagnaRasi],
            lagnaDeg: lagnaDeg.toFixed(1),
            score: purityScore.score,
            grade: purityScore.grade,
            gradeTelugu: purityScore.gradeTelugu,
            stars: purityScore.stars,
            bhavaShuddhi,
            apavadas,
            balavanta,
            tithi: row.paksaTithi || pData.tithi_name || "--",
            nakshatra: row.nakshatra || pData.nak_name || "--",
            masa
          });
        }
      }
    }
  });

  // Sort by score descending, then date
  results.sort((a, b) => b.score - a.score);

  return {
    results: results.slice(0, 15),
    rejectionLog,
    totalScannedDays: targetRecords.length
  };
}

/**
 * Renders the Finder / Scanner results table in msubtab-finder
 */
export function renderFinderResults(containerId, scanData, onSelectSlot) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const results = Array.isArray(scanData) ? scanData : (scanData?.results || []);
  const rejectionLog = scanData?.rejectionLog || [];

  if (!results || results.length === 0) {
    container.innerHTML = `
      <div style="background: var(--bg-surface); border: 1px dashed var(--border-color); border-radius: 8px; padding: 20px 16px; text-align: center; color: var(--text-main);">
        <div style="font-size: 1.1rem; font-weight: 700; color: #b45309; margin-bottom: 6px;">
          ℹ️ No Auspicious Muhurthas in this Date Range
        </div>
        <div style="font-size: 0.85rem; color: var(--text-muted); max-width: 650px; margin: 0 auto; line-height: 1.5;">
          The scanned dates do not contain pristine election windows meeting all classical Shuddhi criteria (Masa Shuddhi, Panchanga Shuddhi, Balavanta Lagna, and Guru/Shukra non-combustion).
        </div>
        ${rejectionLog.length > 0 ? `
          <div style="margin-top: 14px; text-align: left; background: var(--bg-surface-subtle); padding: 10px 14px; border-radius: 6px; font-size: 0.78rem; border: 1px solid var(--border-color); max-height: 160px; overflow-y: auto;">
            <div style="font-weight: 700; color: var(--text-muted); margin-bottom: 4px;">Classical Filter Summary:</div>
            ${rejectionLog.slice(0, 10).map(r => `<div style="color: #dc2626; margin-bottom: 2px;">• ${r}</div>`).join('')}
            ${rejectionLog.length > 10 ? `<div style="color: var(--text-muted); margin-top: 4px;">...and ${rejectionLog.length - 10} more dates.</div>` : ''}
          </div>
        ` : ''}
        <div style="margin-top: 14px; font-size: 0.82rem; color: var(--primary); font-weight: 700;">
          💡 Tip: Try extending the search to <strong>Next 30 Days</strong> or choosing <strong>Shukla Paksha</strong> dates!
        </div>
      </div>
    `;
    return;
  }

  let html = `
    <div style="display: flex; flex-direction: column; gap: 8px;">
      <div style="font-size: 0.82rem; font-weight: 700; color: var(--text-muted); display: flex; justify-content: space-between; align-items: center;">
        <span>Found ${results.length} Auspicious Muhurtha Windows:</span>
        <span style="font-size: 0.75rem; color: #15803d;">Panchanga Shuddhi & Balavanta Lagna Verified ✓</span>
      </div>

      <div style="display: flex; flex-direction: column; gap: 8px; max-height: 460px; overflow-y: auto; padding-right: 4px;">
        ${results.map((r) => `
          <div style="background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: 6px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; border-left: 4px solid #16a34a;">
            
            <!-- Left Info -->
            <div style="display: flex; flex-direction: column; gap: 2px;">
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <span style="font-weight: 800; font-size: 0.95rem; color: var(--text-main);">
                  📅 ${r.date} (${r.dayShort})
                </span>
                <span style="font-weight: 700; font-size: 0.95rem; color: var(--primary);">
                  ⏱️ ${r.time}
                </span>
                <span class="badge" style="background: #dcfce7; color: #166534; border: 1px solid #86efac; font-size: 11px; font-weight: 800; padding: 2px 7px;">
                  ${r.stars} ${r.score}% (${r.gradeTelugu})
                </span>
              </div>

              <div style="font-size: 0.8rem; color: var(--text-muted); display: flex; gap: 12px; flex-wrap: wrap; margin-top: 3px;">
                <span><strong>⚖️ Lagna:</strong> <span style="color: var(--text-main); font-weight: 700;">${r.lagnaName} (${r.lagnaDeg}°)</span></span>
                <span><strong>Masa:</strong> ${r.masa}</span>
                <span><strong>Tithi:</strong> ${r.tithi}</span>
                <span><strong>Nakshatra:</strong> ${r.nakshatra}</span>
              </div>

              <div style="font-size: 0.78rem; display: flex; gap: 10px; flex-wrap: wrap; margin-top: 2px;">
                <span style="color: #16a34a; font-weight: 700;">✓ ${r.bhavaShuddhi.targetHouse ? `${r.bhavaShuddhi.targetHouseName} Empty (Pure)` : 'Bhava Pure'}</span>
                <span style="color: #0284c7; font-weight: 600;">✓ ${r.balavanta.verdict}</span>
              </div>

              ${r.apavadas && r.apavadas.length ? `
                <div style="font-size: 0.75rem; color: #2563eb; margin-top: 2px;">
                  🛡️ ${r.apavadas.map(a => a.name).join(", ")}
                </div>
              ` : ''}
            </div>

            <!-- Right Action Button -->
            <div>
              <button type="button" class="btn btn-sm btn-select-muhurtha" data-date="${r.date}" data-hour="${r.h}" data-min="${r.m}"
                style="padding: 6px 14px; font-weight: 700; font-size: 0.82rem; background: var(--primary); color: #fff; border: 1px solid var(--primary); border-radius: 4px; cursor: pointer; display: flex; align-items: center; gap: 4px;">
                <span>⚡</span> Select this Muhurtha
              </button>
            </div>

          </div>
        `).join('')}
      </div>
    </div>
  `;

  container.innerHTML = html;

  if (typeof onSelectSlot === "function") {
    container.querySelectorAll(".btn-select-muhurtha").forEach(btn => {
      btn.addEventListener("click", () => {
        const date = btn.dataset.date;
        const hour = Number(btn.dataset.hour);
        const min = Number(btn.dataset.min);
        onSelectSlot(date, hour, min);
      });
    });
  }
}

// =========================================================================
// 8. TARABALAM & CHANDRABALAM ENGINE (వ్యక్తిగత తారాబలం & చంద్రబలం)
// =========================================================================

export const TELUGU_NAKSHATRAS_LIST = [
  "Ashwini (అశ్విని)",
  "Bharani (భరణి)",
  "Krittika (కృత్తిక)",
  "Rohini (రోహిణి)",
  "Mrigashira (మృగశిర)",
  "Ardra (ఆర్ద్ర)",
  "Punarvasu (పునర్వసు)",
  "Pushya (పుష్యమి)",
  "Ashlesha (ఆశ్లేష)",
  "Magha (మఖ)",
  "Purva Phalguni (పుబ్బ / పూర్వఫల్గుణి)",
  "Uttara Phalguni (ఉత్తర / ఉత్తరఫల్గుణి)",
  "Hasta (హస్త)",
  "Chitra (చిత్త)",
  "Swati (స్వాతి)",
  "Vishakha (విశాఖ)",
  "Anuradha (అనూరాధ)",
  "Jyeshtha (జ్యేష్ఠ)",
  "Moola (మూల)",
  "Purvashadha (పూర్వాషాఢ)",
  "Uttarashadha (ఉత్తరాషాఢ)",
  "Shravana (శ్రవణం)",
  "Dhanishta (ధనిష్ఠ)",
  "Shatabhisha (శతభిషం)",
  "Purvabhadra (పూర్వాభాద్ర)",
  "Uttarabhadra (ఉత్తరాభాద్ర)",
  "Revati (రేవతి)"
];

export const TELUGU_RASIS_LIST = [
  "♈ Mesha (మేషం - Aries)",
  "♉ Vrishabha (వృషభం - Taurus)",
  "♊ Mithuna (మిథునం - Gemini)",
  "♋ Karkataka (కర్కాటకం - Cancer)",
  "♌ Simha (సింహం - Leo)",
  "♍ Kanya (కన్య - Virgo)",
  "♎ Tula (తుల - Libra)",
  "♏ Vrishchika (వృశ్చికం - Scorpio)",
  "♐ Dhanus (ధనుస్సు - Sagittarius)",
  "♑ Makara (మకరం - Capricorn)",
  "♒ Kumbha (కుంభం - Aquarius)",
  "♓ Meena (మీనం - Pisces)"
];

/**
 * Calculates Janma Rasi (0..11) from Janma Nakshatra (1..27) and Pada (1..4)
 * Formula: 108 padas distributed across 12 signs (9 padas per sign)
 */
export function calculateJanmaRasi(nakIdx, pada) {
  const n = Math.max(1, Math.min(27, parseInt(nakIdx, 10) || 1));
  const p = Math.max(1, Math.min(4, parseInt(pada, 10) || 1));
  const totalPada = (n - 1) * 4 + (p - 1); // 0 to 107
  const rasiIdx = Math.floor(totalPada / 9); // 0 to 11
  return {
    rasiIdx,
    rasiName: TELUGU_RASIS_LIST[rasiIdx] || "Mesha (మేషం)",
    pada: p
  };
}

export const TARA_DEFINITIONS = [
  {
    num: 1,
    name: "Janma Tara (జన్మ తార)",
    type: "neutral",
    isAuspicious: false,
    qualityTelugu: "మధ్యమం / ప్రథమ పర్యాయంలో వర్జ్యం",
    description: "శరీర క్లేశం, ఆరోగ్య రక్షణ అవసరం. ప్రథమ పర్యాయం వర్జ్యం, ద్వితీయ/తృతీయ పర్యాయాలలో శుభప్రదం.",
    remedy: "శాక దానం (కూరగాయలు దానం చేయాలి)"
  },
  {
    num: 2,
    name: "Sampat Tara (సంపత్ తార)",
    type: "auspicious",
    isAuspicious: true,
    qualityTelugu: "ఉత్తమం / శ్రేష్ఠం",
    description: "ధనలాభం, సంపద, సమస్త కార్యసిద్ధి మరియు ఐశ్వర్య ప్రదం.",
    remedy: null
  },
  {
    num: 3,
    name: "Vipat Tara (విపత్ తార)",
    type: "inauspicious",
    isAuspicious: false,
    qualityTelugu: "వర్జ్యం / దోషం",
    description: "విపత్తులు, కార్య విఘ్నాలు మరియు ఆకస్మిక అడ్డంకులు కలుగుతాయి.",
    remedy: "గుడ దానం (బెల్లం దానం చేయాలి)"
  },
  {
    num: 4,
    name: "Kshema Tara (క్షేమ తార)",
    type: "auspicious",
    isAuspicious: true,
    qualityTelugu: "ఉత్తమం / క్షేమప్రదం",
    description: "క్షేమం, శుభాలు, ఆరోగ్య అభివృద్ధి మరియు ఆపదలు తొలగుతాయి.",
    remedy: null
  },
  {
    num: 5,
    name: "Pratyak Tara (ప్రత్యక్ తార)",
    type: "inauspicious",
    isAuspicious: false,
    qualityTelugu: "వర్జ్యం / దోషం",
    description: "ప్రతికూలతలు, విరోధం, నష్టాలు మరియు శత్రు బాధలు.",
    remedy: "లవణ దానం (ఉప్పు దానం చేయాలి)"
  },
  {
    num: 6,
    name: "Sadhana Tara (సాధన తార)",
    type: "auspicious",
    isAuspicious: true,
    qualityTelugu: "ఉత్తమం / కార్యసాధన",
    description: "కార్యసాధన, జయం, ఉద్యోగ వ్యాపారాలలో విశేష అనుకూలత.",
    remedy: null
  },
  {
    num: 7,
    name: "Naidhana / Vadha Tara (నైధన / వధ తార)",
    type: "inauspicious",
    isAuspicious: false,
    qualityTelugu: "అత్యంత వర్జ్యం / మహా దోషం",
    description: "మహా కష్టాలు, వినాశనం. సర్వ శుభకార్యాలకు పూర్తిగా నిషేధం.",
    remedy: "స్వర్ణ / తిల దానం (బంగారం లేదా నల్ల నువ్వులు దానం చేయాలి)"
  },
  {
    num: 8,
    name: "Mitra Tara (మిత్ర తార)",
    type: "auspicious",
    isAuspicious: true,
    qualityTelugu: "ఉత్తమం / మిత్రలాభం",
    description: "స్నేహం, సుఖం, ఆనందం మరియు అనుకూల వాతావరణం.",
    remedy: null
  },
  {
    num: 9,
    name: "Parama Mitra Tara (పరమ మిత్ర తార)",
    type: "auspicious",
    isAuspicious: true,
    qualityTelugu: "అత్యుత్తమం / మహోత్కృష్టం",
    description: "విశేష భాగ్యోదయం, మహోన్నత విజయం మరియు సంపూర్ణ కార్యసిద్ధి.",
    remedy: null
  }
];

/**
 * Evaluates Tarabalam from Janma Nakshatra to Transit Nakshatra (1..27)
 */
export function evaluateTarabalam(janmaNakIdx, transitNakIdx) {
  const j = parseInt(janmaNakIdx, 10);
  const t = parseInt(transitNakIdx, 10);
  if (!j || !t || j < 1 || j > 27 || t < 1 || t > 27) {
    return {
      isValid: false,
      taraNum: 0,
      taraName: "--",
      paryaya: 1,
      isAuspicious: false,
      qualityTelugu: "--",
      description: "దయచేసి జన్మ నక్షత్రం ఎంచుకోండి.",
      remedy: null
    };
  }

  const diff = (t - j + 27) % 27; // 0 to 26
  const count = diff + 1; // 1 to 27
  const taraNum = ((count - 1) % 9) + 1; // 1 to 9
  const paryaya = Math.floor((count - 1) / 9) + 1; // 1, 2, or 3
  const def = TARA_DEFINITIONS[taraNum - 1];

  let isAuspicious = def.isAuspicious;
  let qualityTelugu = def.qualityTelugu;

  // Janma Tara paryaya nuances:
  // 1st paryaya: Inauspicious
  // 2nd paryaya: Medium / acceptable
  // 3rd paryaya: Very auspicious
  if (taraNum === 1) {
    if (paryaya === 1) {
      isAuspicious = false;
      qualityTelugu = "ప్రథమ జన్మ తార (వర్జ్యం / దోషం)";
    } else if (paryaya === 2) {
      isAuspicious = true;
      qualityTelugu = "ద్వితీయ జన్మ తార (మధ్యమం / శుభం)";
    } else {
      isAuspicious = true;
      qualityTelugu = "తృతీయ జన్మ తార (శుభప్రదం)";
    }
  }

  const paryayaTelugu = paryaya === 1 ? "ప్రథమ పర్యాయం (1-9)" : (paryaya === 2 ? "ద్వితీయ పర్యాయం (10-18)" : "తృతీయ పర్యాయం (19-27)");

  return {
    isValid: true,
    count,
    taraNum,
    taraName: def.name,
    paryaya,
    paryayaTelugu,
    isAuspicious,
    qualityTelugu,
    description: def.description,
    remedy: isAuspicious ? null : def.remedy
  };
}

export const CHANDRA_HOUSE_DEFINITIONS = [
  { house: 1, isAuspicious: true, balamType: "మధ్యమం / జన్మ చంద్రుడు", desc: "శరీర సుఖం, మనోవికాసం (శుక్లపక్షంలో శుభం, కృష్ణపక్షంలో కొద్దిగా మధ్యమం)" },
  { house: 2, isAuspicious: true, balamType: "శుభం / ధనవృద్ధి", desc: "ధన లాభం, కుటుంబ సౌఖ్యం, వాక్ శుద్ధి" },
  { house: 3, isAuspicious: true, balamType: "పూర్ణ బలం / అత్యుత్తమం", desc: "విజయ ప్రాప్తి, ధైర్యం, సర్వకార్య జయం" },
  { house: 4, isAuspicious: false, balamType: "వర్జ్యం / చతుర్థ చంద్రుడు", desc: "మనశ్శాంతి లోపం, బంధు విరోధం, ప్రయాణ బడలిక" },
  { house: 5, isAuspicious: true, balamType: "శుభం / బుద్ధికుశలత", desc: "సంతాన సౌఖ్యం, కార్యసిద్ధి, మనోల్లాసం" },
  { house: 6, isAuspicious: true, balamType: "పూర్ణ బలం / అత్యుత్తమం", desc: "శత్రుజయం, రోగ నివారణ, కార్య విజయం" },
  { house: 7, isAuspicious: true, balamType: "పూర్ణ బలం / అత్యుత్తమం", desc: "కళత్ర సౌఖ్యం, భాగస్వామ్య లాభం, ప్రయాణ శుభం" },
  { house: 8, isAuspicious: false, balamType: "అత్యంత వర్జ్యం / చంద్రాష్టమం", desc: "తీవ్ర దోషం! మనోవేదన, ప్రాణ/ధన హాని, ఆకస్మిక విపత్తులు (శుభకార్యాలకు పూర్తిగా నిషేధం)" },
  { house: 9, isAuspicious: true, balamType: "శుభం / భాగ్యవృద్ధి", desc: "ధర్మ సిద్ధి, భాగ్యోదయం, గురుకృప" },
  { house: 10, isAuspicious: true, balamType: "పూర్ణ బలం / అత్యుత్తమం", desc: "ఉద్యోగ లాభం, అధికార ప్రాప్తి, కీర్తి ప్రతిష్ఠలు" },
  { house: 11, isAuspicious: true, balamType: "పూర్ణ బలం / అత్యుత్తమం", desc: "సర్వ లాభం, కోరికల ఈడేరిక, అఖండ శుభం" },
  { house: 12, isAuspicious: false, balamType: "వర్జ్యం / వ్యయ చంద్రుడు", desc: "ధనవ్యయం, వృథా ప్రయాస, నష్టాలు" }
];

/**
 * Evaluates Chandrabalam from Janma Rasi (0..11) to Transit Moon Rasi (0..11)
 */
export function evaluateChandrabalam(janmaRasiIdx, transitMoonRasiIdx) {
  const j = parseInt(janmaRasiIdx, 10);
  const t = parseInt(transitMoonRasiIdx, 10);
  if (isNaN(j) || isNaN(t) || j < 0 || j > 11 || t < 0 || t > 11) {
    return {
      isValid: false,
      house: 0,
      isAuspicious: false,
      isChandrashtama: false,
      balamType: "--",
      description: "దయచేసి జన్మ రాశిని పరిశీలించండి."
    };
  }

  const house = ((t - j + 12) % 12) + 1; // 1 to 12
  const def = CHANDRA_HOUSE_DEFINITIONS[house - 1];

  return {
    isValid: true,
    house,
    isAuspicious: def.isAuspicious,
    isChandrashtama: house === 8,
    balamType: def.balamType,
    description: def.desc
  };
}

/**
 * Renders an interactive Natal Alignment (Tarabalam & Chandrabalam) Card
 * into the specified container element.
 * 
 * Options:
 *  - prefix: string (e.g. "panchang" or "insp")
 *  - transitNakIdx: number (1..27)
 *  - transitMoonRasiIdx: number (0..11)
 *  - transitNakName: string (optional)
 *  - transitMoonRasiName: string (optional)
 */
export function renderNatalAlignmentCard(containerId, options = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const prefix = options.prefix || "natal";
  const transitNakIdx = Math.max(1, Math.min(27, parseInt(options.transitNakIdx, 10) || 1));
  const transitMoonRasiIdx = Math.max(0, Math.min(11, parseInt(options.transitMoonRasiIdx, 10) || 0));

  const transitNakName = options.transitNakName || TELUGU_NAKSHATRAS_LIST[transitNakIdx - 1] || `Nakshatra #${transitNakIdx}`;
  const transitMoonRasiName = options.transitMoonRasiName || TELUGU_RASIS_LIST[transitMoonRasiIdx] || `Rasi #${transitMoonRasiIdx + 1}`;

  // Retrieve user's stored Nakshatra & Pada preference
  const savedNak = localStorage.getItem(`ejataka_janma_nak_${prefix}`) || localStorage.getItem("ejataka_janma_nak") || "1";
  const savedPada = localStorage.getItem(`ejataka_janma_pada_${prefix}`) || localStorage.getItem("ejataka_janma_pada") || "1";

  // Build the Card HTML Structure
  const html = `
    <div class="natal-alignment-card" style="background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: 8px; padding: 12px 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); display: flex; flex-direction: column; gap: 10px;">
      
      <!-- Top Title Bar -->
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span style="font-size: 1.15rem;">👤</span>
          <div>
            <h4 style="margin: 0; font-size: 0.95rem; font-weight: 700; color: var(--text-main);">
              వ్యక్తిగత తారాబలం &amp; చంద్రబలం (Natal Compatibility &amp; Lunar Strength)
            </h4>
            <span style="font-size: 0.76rem; color: var(--text-muted);">
              జన్మ నక్షత్రం, పాదం ఎంచుకోవడం ద్వారా ముహూర్త కాలానికి తారాబలం &amp; చంద్రబలాన్ని గణన చేయండి
            </span>
          </div>
        </div>

        <!-- Quick Transit Moon Context -->
        <div style="display: flex; align-items: center; gap: 10px; font-size: 0.8rem; background: var(--bg-surface-subtle); padding: 4px 10px; border-radius: 4px; border: 1px solid var(--border-color);">
          <span><strong>గోచార చంద్రుడు:</strong></span>
          <span style="color: var(--primary); font-weight: 700;">⭐ ${transitNakName}</span>
          <span style="color: var(--text-muted);">|</span>
          <span style="color: #0284c7; font-weight: 700;">🌙 ${transitMoonRasiName}</span>
        </div>
      </div>

      <!-- Controls: Janma Nakshatram & Paadam Dropdowns + Auto Derived Rasi -->
      <div style="display: flex; align-items: center; flex-wrap: wrap; gap: 14px; background: var(--bg-surface-subtle); padding: 10px 14px; border-radius: 6px; border: 1px solid var(--border-color);">
        
        <!-- Nakshatra Select -->
        <div style="display: flex; align-items: center; gap: 6px;">
          <label for="${prefix}_janma_nak" style="font-size: 0.82rem; font-weight: 700; color: var(--text-main); margin: 0; white-space: nowrap;">
            జన్మ నక్షత్రం:
          </label>
          <select id="${prefix}_janma_nak" class="form-control" style="font-size: 0.82rem; height: 32px; font-weight: 600; padding: 2px 8px; min-width: 190px; cursor: pointer;">
            ${TELUGU_NAKSHATRAS_LIST.map((name, i) => `
              <option value="${i + 1}" ${Number(savedNak) === (i + 1) ? 'selected' : ''}>
                ${i + 1}. ${name}
              </option>
            `).join('')}
          </select>
        </div>

        <!-- Pada Select -->
        <div style="display: flex; align-items: center; gap: 6px;">
          <label for="${prefix}_janma_pada" style="font-size: 0.82rem; font-weight: 700; color: var(--text-main); margin: 0; white-space: nowrap;">
            పాదం:
          </label>
          <select id="${prefix}_janma_pada" class="form-control" style="font-size: 0.82rem; height: 32px; font-weight: 700; padding: 2px 8px; width: 85px; cursor: pointer;">
            <option value="1" ${Number(savedPada) === 1 ? 'selected' : ''}>1వ పాదం</option>
            <option value="2" ${Number(savedPada) === 2 ? 'selected' : ''}>2వ పాదం</option>
            <option value="3" ${Number(savedPada) === 3 ? 'selected' : ''}>3వ పాదం</option>
            <option value="4" ${Number(savedPada) === 4 ? 'selected' : ''}>4వ పాదం</option>
          </select>
        </div>

        <!-- Auto Derived Janma Rasi -->
        <div style="display: flex; align-items: center; gap: 6px;">
          <span style="font-size: 0.82rem; font-weight: 700; color: var(--text-muted);">
            జన్మ రాశి:
          </span>
          <span id="${prefix}_janma_rasi_display" class="badge" style="font-size: 0.85rem; font-weight: 800; padding: 4px 10px; background: #e0e7ff; color: #3730a3; border: 1px solid #c7d2fe;">
            --
          </span>
        </div>

      </div>

      <!-- Results Grid: Tarabalam & Chandrabalam Analysis -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px; margin-top: 2px;">
        
        <!-- Box 1: Tarabalam -->
        <div id="${prefix}_tarabala_card" style="border: 1px solid var(--border-color); border-radius: 6px; padding: 10px 14px; background: var(--bg-surface); display: flex; flex-direction: column; gap: 6px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="font-size: 0.84rem; font-weight: 800; color: var(--text-main); display: flex; align-items: center; gap: 5px;">
              <span>⭐</span> తారాబలం (Tarabalam)
            </span>
            <span id="${prefix}_tara_badge" class="badge" style="font-size: 0.78rem; font-weight: 800; padding: 3px 8px;">
              --
            </span>
          </div>

          <div style="font-size: 0.82rem; color: var(--text-main);" id="${prefix}_tara_info">
            --
          </div>

          <div style="font-size: 0.76rem; color: var(--text-muted); line-height: 1.4;" id="${prefix}_tara_desc">
            --
          </div>

          <div id="${prefix}_tara_remedy_box" style="display: none; font-size: 0.75rem; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 4px 8px; border-radius: 4px; margin-top: 2px;">
            --
          </div>
        </div>

        <!-- Box 2: Chandrabalam -->
        <div id="${prefix}_chandrabala_card" style="border: 1px solid var(--border-color); border-radius: 6px; padding: 10px 14px; background: var(--bg-surface); display: flex; flex-direction: column; gap: 6px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="font-size: 0.84rem; font-weight: 800; color: var(--text-main); display: flex; align-items: center; gap: 5px;">
              <span>🌙</span> చంద్రబలం (Chandrabalam)
            </span>
            <span id="${prefix}_chandra_badge" class="badge" style="font-size: 0.78rem; font-weight: 800; padding: 3px 8px;">
              --
            </span>
          </div>

          <div style="font-size: 0.82rem; color: var(--text-main);" id="${prefix}_chandra_info">
            --
          </div>

          <div style="font-size: 0.76rem; color: var(--text-muted); line-height: 1.4;" id="${prefix}_chandra_desc">
            --
          </div>

          <div id="${prefix}_chandra_alert_box" style="display: none; font-size: 0.75rem; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 4px 8px; border-radius: 4px; margin-top: 2px; font-weight: 700;">
            --
          </div>
        </div>

      </div>

      <!-- Overall Compatibility Summary Bar -->
      <div id="${prefix}_verdict_bar" style="padding: 8px 12px; border-radius: 6px; font-size: 0.82rem; font-weight: 700; display: flex; align-items: center; gap: 8px;">
        --
      </div>

    </div>
  `;

  container.innerHTML = html;

  // Function to re-calculate and refresh card outputs
  function updateCardOutputs() {
    const nakSelect = document.getElementById(`${prefix}_janma_nak`);
    const padaSelect = document.getElementById(`${prefix}_janma_pada`);
    if (!nakSelect || !padaSelect) return;

    const jNak = parseInt(nakSelect.value, 10);
    const jPada = parseInt(padaSelect.value, 10);

    // Save preferences
    localStorage.setItem(`ejataka_janma_nak_${prefix}`, String(jNak));
    localStorage.setItem(`ejataka_janma_pada_${prefix}`, String(jPada));
    localStorage.setItem("ejataka_janma_nak", String(jNak));
    localStorage.setItem("ejataka_janma_pada", String(jPada));

    // 1. Calculate Janma Rasi
    const janmaRasiInfo = calculateJanmaRasi(jNak, jPada);
    const rasiDisplay = document.getElementById(`${prefix}_janma_rasi_display`);
    if (rasiDisplay) {
      rasiDisplay.textContent = janmaRasiInfo.rasiName;
    }

    // 2. Evaluate Tarabalam
    const taraRes = evaluateTarabalam(jNak, transitNakIdx);
    const taraBadge = document.getElementById(`${prefix}_tara_badge`);
    const taraInfo = document.getElementById(`${prefix}_tara_info`);
    const taraDesc = document.getElementById(`${prefix}_tara_desc`);
    const remedyBox = document.getElementById(`${prefix}_tara_remedy_box`);
    const taraCard = document.getElementById(`${prefix}_tarabala_card`);

    if (taraBadge && taraInfo && taraDesc && remedyBox && taraCard) {
      if (taraRes.isAuspicious) {
        taraBadge.style.background = "#dcfce7";
        taraBadge.style.color = "#166534";
        taraBadge.style.border = "1px solid #86efac";
        taraBadge.textContent = `✓ ${taraRes.qualityTelugu}`;
        taraCard.style.borderLeft = "4px solid #16a34a";
        remedyBox.style.display = "none";
      } else {
        const isNaidhana = taraRes.taraNum === 7;
        taraBadge.style.background = isNaidhana ? "#fee2e2" : "#fef3c7";
        taraBadge.style.color = isNaidhana ? "#991b1b" : "#92400e";
        taraBadge.style.border = isNaidhana ? "1px solid #fca5a5" : "1px solid #fcd34d";
        taraBadge.textContent = `⚠️ ${taraRes.qualityTelugu}`;
        taraCard.style.borderLeft = isNaidhana ? "4px solid #dc2626" : "4px solid #d97706";
        if (taraRes.remedy) {
          remedyBox.style.display = "block";
          remedyBox.innerHTML = `🛡️ <strong>దోష పరిహారం:</strong> ${taraRes.remedy}`;
        } else {
          remedyBox.style.display = "none";
        }
      }

      taraInfo.innerHTML = `<strong>${taraRes.taraName}</strong> (${taraRes.paryayaTelugu}) &mdash; <span style="font-size: 0.76rem; color: var(--text-muted);">దూరం: ${taraRes.count}వ నక్షత్రం</span>`;
      taraDesc.textContent = taraRes.description;
    }

    // 3. Evaluate Chandrabalam
    const chandraRes = evaluateChandrabalam(janmaRasiInfo.rasiIdx, transitMoonRasiIdx);
    const chandraBadge = document.getElementById(`${prefix}_chandra_badge`);
    const chandraInfo = document.getElementById(`${prefix}_chandra_info`);
    const chandraDesc = document.getElementById(`${prefix}_chandra_desc`);
    const chandraAlert = document.getElementById(`${prefix}_chandra_alert_box`);
    const chandraCard = document.getElementById(`${prefix}_chandrabala_card`);

    if (chandraBadge && chandraInfo && chandraDesc && chandraAlert && chandraCard) {
      if (chandraRes.isAuspicious) {
        chandraBadge.style.background = "#dcfce7";
        chandraBadge.style.color = "#166534";
        chandraBadge.style.border = "1px solid #86efac";
        chandraBadge.textContent = `✓ ${chandraRes.balamType}`;
        chandraCard.style.borderLeft = "4px solid #16a34a";
        chandraAlert.style.display = "none";
      } else {
        chandraBadge.style.background = chandraRes.isChandrashtama ? "#fee2e2" : "#fef3c7";
        chandraBadge.style.color = chandraRes.isChandrashtama ? "#991b1b" : "#92400e";
        chandraBadge.style.border = chandraRes.isChandrashtama ? "1px solid #fca5a5" : "1px solid #fcd34d";
        chandraBadge.textContent = `⛔ ${chandraRes.balamType}`;
        chandraCard.style.borderLeft = chandraRes.isChandrashtama ? "4px solid #dc2626" : "4px solid #d97706";
        chandraAlert.style.display = "block";
        chandraAlert.innerHTML = chandraRes.isChandrashtama
          ? `⛔ <strong>చంద్రాష్టమ హెచ్చరిక:</strong> జన్మరాశి నుండి చంద్రుడు 8వ రాశిలో సంచరిస్తున్నాడు. సమస్త శుభకార్యాలు వర్జ్యం!`
          : `⚠️ <strong>చంద్రబల లోపం:</strong> జన్మరాశి నుండి చంద్రుడు ${chandraRes.house}వ స్థానంలో ఉన్నాడు.`;
      }

      chandraInfo.innerHTML = `<strong>జన్మరాశి నుండి ${chandraRes.house}వ స్థానం</strong> &mdash; <span style="font-size: 0.76rem; color: var(--text-muted);">${transitMoonRasiName}</span>`;
      chandraDesc.textContent = chandraRes.description;
    }

    // 4. Overall Compatibility Verdict
    const verdictBar = document.getElementById(`${prefix}_verdict_bar`);
    if (verdictBar) {
      if (chandraRes.isChandrashtama) {
        verdictBar.style.background = "#fef2f2";
        verdictBar.style.color = "#991b1b";
        verdictBar.style.border = "1px solid #fecaca";
        verdictBar.innerHTML = `⛔ <strong>తీవ్ర దోషం:</strong> చంద్రాష్టమం కారణంగా ఈ సమయం ఎట్టి పరిస్థితుల్లోనూ అనుకూలం కాదు. శుభకార్యాలకు పూర్తిగా వర్జ్యం.`;
      } else if (taraRes.isAuspicious && chandraRes.isAuspicious) {
        verdictBar.style.background = "#f0fdf4";
        verdictBar.style.color = "#166534";
        verdictBar.style.border = "1px solid #bbf7d0";
        verdictBar.innerHTML = `✨ <strong>శుభ సమన్వయం:</strong> తారాబలం మరియు చంద్రబలం రెండూ సంపూర్ణంగా అనుకూలిస్తున్నాయి (పూర్ణ బలవంతం). ముహూర్తానికి అత్యుత్తమ కాలం!`;
      } else if (taraRes.isAuspicious && !chandraRes.isAuspicious) {
        verdictBar.style.background = "#fffbeb";
        verdictBar.style.color = "#92400e";
        verdictBar.style.border = "1px solid #fde68a";
        verdictBar.innerHTML = `⚠️ <strong>మధ్యమం:</strong> తారాబలం బాగుంది కానీ చంద్రబలం (${chandraRes.house}వ ఇల్లు) లోపించింది. విద్వాంసుల సలహాతో లేదా ప్రత్యామ్నాయ లగ్నంతో పరిశీలించండి.`;
      } else if (!taraRes.isAuspicious && chandraRes.isAuspicious) {
        verdictBar.style.background = "#fffbeb";
        verdictBar.style.color = "#92400e";
        verdictBar.style.border = "1px solid #fde68a";
        verdictBar.innerHTML = `⚠️ <strong>దోష పరిహారంతో అనుమతి:</strong> చంద్రబలం అనుకూలంగా ఉంది, కానీ తారాబలంలో లోపం (${taraRes.qualityTelugu}) కలదు. సూచించిన పరిహార దానం (${taraRes.remedy || 'దానం'}) చేసి ఆచరించవచ్చు.`;
      } else {
        verdictBar.style.background = "#fef2f2";
        verdictBar.style.color = "#991b1b";
        verdictBar.style.border = "1px solid #fecaca";
        verdictBar.innerHTML = `⛔ <strong>ప్రతికూలం:</strong> తారాబలం మరియు చంద్రబలం రెండూ లోపించాయి. ఈ ముహూర్త సమయాన్ని విరమించి వేరొక శుభ సమయాన్ని ఎంచుకోవాలి.`;
      }
    }
  }

  // Bind Listeners
  const nakSelect = document.getElementById(`${prefix}_janma_nak`);
  const padaSelect = document.getElementById(`${prefix}_janma_pada`);
  if (nakSelect) nakSelect.onchange = updateCardOutputs;
  if (padaSelect) padaSelect.onchange = updateCardOutputs;

  // Initial Calculation
  updateCardOutputs();
}




