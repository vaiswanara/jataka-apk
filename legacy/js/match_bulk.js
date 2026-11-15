// =========================================================================
// e-JATAKA Astro Suite - Bulk Marriage Match (1-to-Many Comparative Melana)
// =========================================================================

import * as panchangam from "panchangam";
import {
  CITIES, RASIS, AK_NAKSHATRAS, AK_RASIS, NAK_NADI, NADI_NAMES,
  NAK_GANA, GANA_NAMES, YONI_NAMES, NAK_YONI, SWORN_ENEMY_PAIRS,
  GRAHA_FRIENDSHIP, PLANET_SHORT_NAMES, DASHA_SEQUENCE
} from "./constants.js";
import {
  getNakshatraInfo, getAmshaNadi, getD9MoonSignIndex, calculateHoroscope,
  formatDMS, formatShortDeg, calculateAge
} from "./calculations.js";
import {
  calculateAshtakuta, checkKujaDosha, checkKujaDoshaSynastry, calculateVashyaScore, calculateGrahaMaitri,
  getVimshottariDashaDetails, getCurrentVimshottariDasha, checkDashaSandhi,
  calculatePapaPoints, comparePapaSamyam, formatKujaDoshaTag
} from "./match.js";

export {
  getVimshottariDashaDetails, getCurrentVimshottariDasha, checkDashaSandhi,
  calculatePapaPoints, comparePapaSamyam
};
import { renderSouthGrid, renderMelanaD1Chart, renderVargaChart, initChartTooltips } from "./charts.js";
export { renderVargaChart };
import {
  initTheme, initSidebarToggle, initSettingsModal, loadSettings, appSettings,
  getSavedProfiles, setupLocationSearch
} from "./common.js";

const VARNA_NAMES = { 4: "Brahmin", 3: "Kshatriya", 2: "Vaishya", 1: "Shudra" };

// Format Date, 12-hour Time with AM/PM and Place (e.g. 16-Feb-2025, 12:15 AM, Bangalore)
export function formatShortDateTimePlace(dateStr, timeStr, cityName) {
  if (!dateStr) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const parts = dateStr.split("-");
  let formattedDate = dateStr;
  if (parts.length === 3) {
    const y = parts[0];
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    formattedDate = `${String(d).padStart(2, '0')}-${months[m] || 'Jan'}-${y}`;
  }

  let formattedTime = "";
  if (timeStr) {
    const tParts = timeStr.split(":");
    let h = parseInt(tParts[0], 10) || 0;
    const min = String(tParts[1] ?? "00").padStart(2, '0');
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12;
    if (h === 0) h = 12;
    formattedTime = `${String(h).padStart(2, '0')}:${min} ${ampm}`;
  }

  const loc = CITIES[cityName] || (cityName ? { name: cityName.charAt(0).toUpperCase() + cityName.slice(1) } : null);
  const placeName = loc ? loc.name : (cityName || "");
  const timeAndPlace = [formattedTime, placeName].filter(Boolean).join(", ");
  return timeAndPlace ? `${formattedDate}, ${timeAndPlace}` : formattedDate;
}



// -------------------------------------------------------------------------
// South Indian Dasa Kuta: Rajju Kuta Classification & Matching
// -------------------------------------------------------------------------
export const RAJJU_NAMES = {
  siro: "Siro (Head)",
  kantha: "Kantha (Neck)",
  nabhi: "Nabhi (Navel)",
  kati: "Kati / Ooru (Thigh)",
  padha: "Padha (Feet)"
};

export const NAK_RAJJU = [
  "padha",  // 0 Ashwini
  "kati",   // 1 Bharani
  "nabhi",  // 2 Krittika
  "kantha", // 3 Rohini
  "siro",   // 4 Mrigashira
  "kantha", // 5 Ardra
  "nabhi",  // 6 Punarvasu
  "kati",   // 7 Pushya
  "padha",  // 8 Ashlesha
  "padha",  // 9 Magha
  "kati",   // 10 Purva Phalguni
  "nabhi",  // 11 Uttara Phalguni
  "kantha", // 12 Hasta
  "siro",   // 13 Chitra
  "kantha", // 14 Swati
  "nabhi",  // 15 Vishakha
  "kati",   // 16 Anuradha
  "padha",  // 17 Jyeshtha
  "padha",  // 18 Moola
  "kati",   // 19 Purva Ashadha
  "nabhi",  // 20 Uttara Ashadha
  "kantha", // 21 Shravana
  "siro",   // 22 Dhanishta
  "kantha", // 23 Shatabhisha
  "nabhi",  // 24 Purva Bhadrapada
  "kati",   // 25 Uttara Bhadrapada
  "padha"   // 26 Revati
];

export function calculateRajjuKuta(gNak, bNak) {
  const gKey = NAK_RAJJU[gNak] || "padha";
  const bKey = NAK_RAJJU[bNak] || "padha";
  const gRajju = RAJJU_NAMES[gKey];
  const bRajju = RAJJU_NAMES[bKey];

  if (gKey !== bKey) {
    return {
      hasDosha: false,
      gRajju,
      bRajju,
      verdict: "Favorable (Clean)",
      pillClass: "dosha-pill-clean",
      desc: `Different Rajjus (${bRajju} & ${gRajju}) — Auspicious longevity, harmony & protection.`
    };
  } else {
    let impact = "";
    if (gKey === "siro") impact = "Husband's longevity affected";
    else if (gKey === "kantha") impact = "Wife's mangalya / longevity affected";
    else if (gKey === "nabhi") impact = "Progeny & children affected";
    else if (gKey === "kati") impact = "Prosperity & financial decline";
    else impact = "Instability & aimless travels";

    return {
      hasDosha: true,
      gRajju,
      bRajju,
      verdict: `Dosha: ${gRajju}`,
      pillClass: "dosha-pill-danger",
      desc: `Same Rajju (${gRajju}) — Eka Rajju Dosha present (${impact}).`
    };
  }
}

// -------------------------------------------------------------------------
// South Indian Dasa Kuta: Stree Deergha
// -------------------------------------------------------------------------
export function calculateStreeDeergha(gNak, bNak) {
  const dist = ((gNak - bNak + 27) % 27) + 1;
  if (dist > 13) {
    return {
      dist,
      grade: "Uttama (> 13 Stars)",
      pillClass: "dosha-pill-clean",
      desc: `Distance: ${dist} Stars. Promotes prosperity, long life, and continuous happiness.`
    };
  } else if (dist >= 9) {
    return {
      dist,
      grade: "Madhyama (9-13 Stars)",
      pillClass: "dosha-pill-parihara",
      desc: `Distance: ${dist} Stars. Acceptable distance according to classical rules.`
    };
  } else {
    return {
      dist,
      grade: "Adhama (< 9 Stars)",
      pillClass: "dosha-pill-danger",
      desc: `Distance: ${dist} Stars. Short distance; requires strong Rasi Lord compatibility.`
    };
  }
}

// -------------------------------------------------------------------------
// South Indian Dasa Kuta: Mahendra Kuta
// -------------------------------------------------------------------------
export function calculateMahendraKuta(gNak, bNak) {
  const dist = ((gNak - bNak + 27) % 27) + 1;
  const auspiciousCounts = [4, 7, 10, 13, 16, 19, 22, 25];
  const isPresent = auspiciousCounts.includes(dist);

  if (isPresent) {
    return {
      isPresent: true,
      dist,
      verdict: "Present (Uttama)",
      pillClass: "dosha-pill-clean",
      desc: `Distance: ${dist}th Star. Mahendra Kuta is fully present. Promotes deep affection, blessed progeny, and enduring prosperity.`
    };
  } else {
    return {
      isPresent: false,
      dist,
      verdict: "Absent (Neutral)",
      pillClass: "dosha-pill-parihara",
      desc: `Distance: ${dist}th Star. Mahendra Kuta not formed (formed by 4, 7, 10, 13, 16, 19, 22, 25). Neutral / no special affliction.`
    };
  }
}

// -------------------------------------------------------------------------
// South Indian Dasa Kuta: Vedha Kuta (Affliction Avoidance)
// -------------------------------------------------------------------------
export const VEDHA_PAIRS = {
  0: [17],
  1: [16],
  2: [15],
  3: [14],
  4: [13, 22],
  5: [21],
  6: [20],
  7: [19],
  8: [18],
  9: [26],
  10: [25],
  11: [24],
  12: [23],
  13: [4, 22],
  14: [3],
  15: [2],
  16: [1],
  17: [0],
  18: [8],
  19: [7],
  20: [6],
  21: [5],
  22: [4, 13],
  23: [12],
  24: [11],
  25: [10],
  26: [9]
};

export function calculateVedhaKuta(gNak, bNak) {
  const afflictions = VEDHA_PAIRS[bNak] || [];
  const hasVedha = afflictions.includes(gNak);

  if (hasVedha) {
    return {
      hasVedha: true,
      verdict: "⚠ Vedha Dosha",
      pillClass: "dosha-pill-danger",
      desc: `Vedha (piercing affliction) exists between ${AK_NAKSHATRAS[bNak]?.name} and ${AK_NAKSHATRAS[gNak]?.name}. Classical caution against alliance.`
    };
  } else {
    return {
      hasVedha: false,
      verdict: "✓ Clean (No Vedha)",
      pillClass: "dosha-pill-clean",
      desc: "No mutual Vedha between Bride and Groom stars. Favorable concord."
    };
  }
}



// Floating Toast Notification Helper
export function showToast(message) {
  const toast = document.getElementById("bulkToast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

// State
let primaryRole = "bride"; // "bride" or "groom"
export let primaryLocation = { ...CITIES.vijayawada };
let candidates = [
  { id: 1, name: "Groom 1", date: "1995-05-15", time: "06:30:00", city: "hyderabad", location: { ...CITIES.hyderabad }, notes: "" },
  { id: 2, name: "Groom 2", date: "1994-11-22", time: "14:20:00", city: "visakhapatnam", location: { ...CITIES.visakhapatnam }, notes: "" },
  { id: 3, name: "Groom 3", date: "1996-02-10", time: "09:45:00", city: "vijayawada", location: { ...CITIES.vijayawada }, notes: "" }
];
let nextCandidateId = 4;
let lastCalculatedResults = null;
let currentFilter = "all";
let isDualChartActive = true;
let currentModalCandidate = null;
let currentModalPrimary = null;
let currentActiveVarga = { num: 1, name: "Rashi", label: "D1 (Rashi)" };

// -------------------------------------------------------------------------
// City Dropdown Helper
// -------------------------------------------------------------------------
function populateCityDropdown(selectEl, defaultKey) {
  if (!selectEl) return;
  selectEl.innerHTML = "";
  Object.keys(CITIES).forEach(key => {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = CITIES[key].name;
    if (key === defaultKey) opt.selected = true;
    selectEl.appendChild(opt);
  });
}

// -------------------------------------------------------------------------
// Populate Saved Profiles Dropdown
// -------------------------------------------------------------------------
function populateProfileDropdown(selectEl, targetGender) {
  if (!selectEl) return;
  const currentVal = selectEl.value;
  selectEl.innerHTML = `<option value="">-- Choose saved profile --</option>`;
  const profiles = getSavedProfiles();

  profiles.forEach((p, idx) => {
    const g = (p.gender || "").toLowerCase();
    const isTarget = targetGender ? g === targetGender.toLowerCase() || (!g || g === "native") : true;
    if (isTarget) {
      const opt = document.createElement("option");
      opt.value = idx;
      opt.textContent = `${p.name} (${p.gender || "Native"}, ${p.dateStr || ""})`;
      selectEl.appendChild(opt);
    }
  });

  if (currentVal) selectEl.value = currentVal;
}

// -------------------------------------------------------------------------
// Calculate Single Native Horoscope (Date Mode)
// -------------------------------------------------------------------------
function computeNativeData(name, gender, dateStr, timeStr, locOrCity) {
  let loc = CITIES.vijayawada;
  if (locOrCity && typeof locOrCity === "object" && locOrCity.lat !== undefined) {
    loc = locOrCity;
  } else if (typeof locOrCity === "string") {
    loc = CITIES[locOrCity] || CITIES[locOrCity.toLowerCase()] || Object.values(CITIES).find(c => c.name.toLowerCase() === locOrCity.toLowerCase()) || CITIES.vijayawada;
  }

  const calcParams = {
    name,
    gender: gender === "bride" ? "Female" : "Male",
    dateStr: dateStr || "1998-01-01",
    timeStr: timeStr || "12:00:00",
    lat: loc.lat,
    lon: loc.lon,
    alt: loc.alt || 500,
    tzOffset: loc.tz || 5.5,
    ayanamshaMode: appSettings ? appSettings.defaultAyanamsha : 1,
    houseSys: "W"
  };

  try {
    const calcResult = calculateHoroscope(calcParams);
    const moonLong = calcResult.moonLong;
    const nakInfo = getNakshatraInfo(moonLong);
    const rasiIndex = Math.floor(moonLong / 30);
    const kujaInfo = checkKujaDosha(calcResult);
    const amshaNadi = getAmshaNadi(nakInfo.index, nakInfo.pada);

    return {
      name: name || (gender === "bride" ? "Bride" : "Groom"),
      gender,
      dateStr,
      timeStr,
      cityKey: typeof locOrCity === "string" ? locOrCity : (loc.key || loc.name?.toLowerCase()),
      cityName: loc.name || loc.label || "Custom Location",
      location: loc,
      nakIndex: nakInfo.index,
      nakName: nakInfo.name,
      pada: nakInfo.pada,
      amshaNadi,
      rasiIndex,
      rasiName: AK_RASIS[rasiIndex].name,
      rasiLord: AK_RASIS[rasiIndex].lord,
      lagnaRasi: calcResult.lagnaRasi,
      lagnaName: RASIS[calcResult.lagnaRasi].name,
      kujaInfo,
      calcResult,
      rajjuKey: NAK_RAJJU[nakInfo.index] || "padha",
      rajjuName: RAJJU_NAMES[NAK_RAJJU[nakInfo.index] || "padha"],
      papaPoints: calculatePapaPoints(calcResult),
      dashaInfo: getVimshottariDashaDetails(nakInfo, dateStr, timeStr),
      isDirect: false
    };
  } catch (err) {
    console.error("Horoscope computation error:", err);
    return null;
  }
}

// -------------------------------------------------------------------------
// Render Candidate Input Cards in Sidebar
// -------------------------------------------------------------------------
function renderCandidateCards() {
  const container = document.getElementById("bulkCandidatesList");
  if (!container) return;

  const candidateGender = (primaryRole === "bride") ? "groom" : "bride";
  const candidateTitlePrefix = (primaryRole === "bride") ? "Groom" : "Bride";
  const countBadge = document.getElementById("candidateCountBadge");
  if (countBadge) countBadge.textContent = candidates.length;

  container.innerHTML = "";

  candidates.forEach((c, idx) => {
    const cardEl = document.createElement("div");
    cardEl.className = "bulk-candidate-card";
    cardEl.dataset.id = c.id;

    const cAge = calculateAge(c.date);
    const roleName = candidateGender === 'groom' ? 'Groom' : 'Bride';
    const roleIcon = candidateGender === 'groom' ? '👦' : '👧';
    const ageTag = cAge !== null ? `(${cAge})` : '';

    cardEl.innerHTML = `
      <div class="bulk-candidate-card-header">
        <strong style="color: ${candidateGender === 'groom' ? '#2563eb' : '#db2777'};">
          <span>${roleIcon}</span>
          <span>#${idx + 1}: ${c.name || `${candidateTitlePrefix} ${idx + 1}`} (${roleName}${ageTag})</span>
        </strong>
        ${candidates.length > 1 ? `<button type="button" class="btn-remove-candidate" data-id="${c.id}" title="Remove Candidate">✕ Remove</button>` : ''}
      </div>

      <div class="form-group" style="margin-bottom: 5px;">
        <select class="form-control candidate-saved-profile" data-id="${c.id}" style="font-size: 0.74rem; padding: 2px 5px;">
          <option value="">-- Choose saved profile --</option>
        </select>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin-bottom: 5px;">
        <div>
          <label style="font-size: 0.68rem; color: var(--text-muted); display: block;">Full Name</label>
          <input type="text" class="form-control candidate-name" data-id="${c.id}" value="${c.name}" style="font-size: 0.76rem; padding: 3px 5px;">
        </div>
        <div>
          <label style="font-size: 0.68rem; color: var(--text-muted); display: block;">Birth Date</label>
          <input type="date" class="form-control candidate-date" data-id="${c.id}" value="${c.date}" style="font-size: 0.74rem; padding: 3px 3px;">
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 5px;">
        <div>
          <label style="font-size: 0.68rem; color: var(--text-muted); display: block;">Birth Time</label>
          <input type="time" class="form-control candidate-time" data-id="${c.id}" step="1" value="${c.time}" style="font-size: 0.74rem; padding: 3px 3px;">
        </div>
        <div>
          <label style="font-size: 0.68rem; color: var(--text-muted); display: block;">Birth Place</label>
          <div style="position: relative;">
            <input type="text" class="form-control candidate-city-input" data-id="${c.id}" value="${c.location?.name || (c.city && CITIES[c.city] ? CITIES[c.city].name : (c.city || 'Hyderabad'))}" placeholder="Search city..." autocomplete="off" style="font-size: 0.76rem; padding: 3px 5px 3px 18px;">
            <span style="position: absolute; left: 4px; top: 50%; transform: translateY(-50%); font-size: 9px; color: var(--text-muted); pointer-events: none;">🔍</span>
            <div id="candidateCityDropdown_${c.id}" class="loc-search-dropdown"></div>
          </div>
        </div>
      </div>

      <div class="candidate-live-pill" id="livePill_${c.id}" style="margin-top: 5px; font-size: 0.7rem; color: var(--text-muted); background: var(--bg-surface-subtle); padding: 3px 6px; border-radius: 4px; border: 1px solid var(--border-color); display: none;">
      </div>
    `;

    container.appendChild(cardEl);

    // Populate Saved Profiles dropdown
    const profSel = cardEl.querySelector(".candidate-saved-profile");
    populateProfileDropdown(profSel, candidateGender === "groom" ? "male" : "female");
  });

  // Attach event listeners to candidate controls
  attachCandidateEvents();
}

// -------------------------------------------------------------------------
// Candidate Card Event Handlers
// -------------------------------------------------------------------------
function attachCandidateEvents() {
  // Remove candidate
  document.querySelectorAll(".btn-remove-candidate").forEach(btn => {
    btn.onclick = (e) => {
      const id = parseInt(e.currentTarget.dataset.id, 10);
      candidates = candidates.filter(c => c.id !== id);
      renderCandidateCards();
      runBulkMatchCalculations();
    };
  });

  // OpenStreetMap Location Search for candidates
  document.querySelectorAll(".candidate-city-input").forEach(inp => {
    const id = parseInt(inp.dataset.id, 10);
    const dropdown = document.getElementById(`candidateCityDropdown_${id}`);
    if (dropdown) {
      setupLocationSearch(inp, dropdown, (loc) => {
        const cand = candidates.find(c => c.id === id);
        if (cand) {
          cand.location = loc;
          cand.city = loc.name;
        }
        runBulkMatchCalculations();
      });
    }
  });

  // Saved profile selection
  document.querySelectorAll(".candidate-saved-profile").forEach(sel => {
    sel.onchange = (e) => {
      const id = parseInt(e.currentTarget.dataset.id, 10);
      const val = e.currentTarget.value;
      if (val === "") return;
      const profiles = getSavedProfiles();
      const p = profiles[parseInt(val, 10)];
      if (!p) return;

      const cand = candidates.find(c => c.id === id);
      if (cand) {
        cand.name = p.name || `Candidate ${id}`;
        cand.date = p.dateStr || "1995-01-01";
        cand.time = p.timeStr || "12:00:00";
        if (p.location && p.location.lat !== undefined) {
          cand.location = { ...p.location };
          cand.city = p.location.name || p.location.label || "";
        } else if (p.cityKey && CITIES[p.cityKey]) {
          cand.location = { ...CITIES[p.cityKey] };
          cand.city = p.cityKey;
        } else if (p.cityName) {
          const found = Object.keys(CITIES).find(k => CITIES[k].name.toLowerCase() === p.cityName.toLowerCase());
          if (found) {
            cand.location = { ...CITIES[found] };
            cand.city = found;
          } else {
            cand.city = p.cityName;
          }
        }
      }
      renderCandidateCards();
      runBulkMatchCalculations();
    };
  });

  // Input changes
  document.querySelectorAll(".candidate-name").forEach(inp => {
    inp.oninput = (e) => {
      const id = parseInt(e.currentTarget.dataset.id, 10);
      const cand = candidates.find(c => c.id === id);
      if (cand) cand.name = e.currentTarget.value;
      runBulkMatchCalculations();
    };
  });

  document.querySelectorAll(".candidate-date, .candidate-time").forEach(el => {
    el.onchange = (e) => {
      const id = parseInt(e.currentTarget.dataset.id, 10);
      const cand = candidates.find(c => c.id === id);
      if (cand) {
        if (e.currentTarget.classList.contains("candidate-date")) cand.date = e.currentTarget.value;
        if (e.currentTarget.classList.contains("candidate-time")) cand.time = e.currentTarget.value;
      }
      runBulkMatchCalculations();
    };
  });
}

// -------------------------------------------------------------------------
// Add Candidate Helper
// -------------------------------------------------------------------------
function addNewCandidate() {
  const candidateGender = (primaryRole === "bride") ? "groom" : "bride";
  const num = candidates.length + 1;
  const citiesList = ["hyderabad", "vijayawada", "visakhapatnam", "tirupati", "bengaluru", "chennai"];
  const randomCityKey = citiesList[(num - 1) % citiesList.length];
  const loc = CITIES[randomCityKey] || CITIES.hyderabad;

  candidates.push({
    id: nextCandidateId++,
    name: `${candidateGender === "groom" ? "Groom" : "Bride"} ${num}`,
    date: "1995-06-15",
    time: "11:30:00",
    city: randomCityKey,
    location: { ...loc },
    notes: ""
  });

  renderCandidateCards();
  runBulkMatchCalculations();
}

// -------------------------------------------------------------------------
// Perform All Matches & Render Comparative Matrix
// -------------------------------------------------------------------------
export function runBulkMatchCalculations() {
  // 1. Get Primary Profile Data
  const pName = document.getElementById("primaryName")?.value.trim() || (primaryRole === "bride" ? "Bride" : "Groom");
  const pDate = document.getElementById("primaryDate")?.value || "1998-08-20";
  const pTime = document.getElementById("primaryTime")?.value || "10:15:00";

  const primaryData = computeNativeData(pName, primaryRole, pDate, pTime, primaryLocation);
  if (!primaryData) return;

  // Update Primary Live Badges
  const pLiveNakRasi = document.getElementById("primaryLiveNakRasi");
  const pLiveLagna = document.getElementById("primaryLiveLagna");
  if (pLiveNakRasi) {
    pLiveNakRasi.textContent = `${primaryData.nakName} (Pada ${primaryData.pada}) • ${primaryData.rasiName}`;
  }
  if (pLiveLagna) {
    pLiveLagna.textContent = `Lagna: ${primaryData.lagnaName} | Lord: ${primaryData.rasiLord} | Kuja: ${formatKujaDoshaTag(primaryData.kujaInfo)}`;
  }

  // Update Banner
  const bannerName = document.getElementById("bannerPrimaryName");
  const bannerDetails = document.getElementById("bannerPrimaryDetails");
  const bannerBadge = document.getElementById("bannerPrimaryRoleBadge");
  const pAge = calculateAge(primaryData.dateStr);
  const pRoleName = primaryRole === 'bride' ? 'Bride' : 'Groom';
  const pIcon = primaryRole === 'bride' ? '👧' : '👦';
  const pAgeTag = pAge !== null ? `(${pAge})` : '';

  if (bannerName) bannerName.textContent = primaryData.name;
  if (bannerBadge) {
    bannerBadge.textContent = `${pIcon} ${pRoleName}${pAgeTag}`;
  }
  if (bannerDetails) {
    bannerDetails.textContent = `${primaryData.dateStr} (${primaryData.timeStr}) • ${primaryData.cityName} | Moon: ${primaryData.nakName} (${primaryData.pada}), ${primaryData.rasiName} | Lagna: ${primaryData.lagnaName}`;
  }

  // 2. Compute for all Candidates
  const results = [];

  candidates.forEach(c => {
    const candidateGender = (primaryRole === "bride") ? "groom" : "bride";
    const cData = computeNativeData(c.name, candidateGender, c.date, c.time, c.location || c.city);
    if (!cData) return;

    // Update Live Pill on Card
    const livePill = document.getElementById(`livePill_${c.id}`);
    if (livePill) {
      livePill.style.display = "block";
      livePill.textContent = `${cData.nakName} (${cData.pada}) • ${cData.rasiName} • Lagna: ${cData.lagnaName}`;
    }

    // Determine groom and bride for Ashtakuta
    const groomData = (primaryRole === "groom") ? primaryData : cData;
    const brideData = (primaryRole === "bride") ? primaryData : cData;

    const match = calculateAshtakuta(groomData, brideData);
    const score = match.totalObtained;
    const pct = Math.round((score / 36) * 100);

    // Kuja Dosha Comparison & Synastry Cancellation (Samyam & Malefic Counter-Balance)
    const pKuja = primaryData.kujaInfo;
    const cKuja = cData.kujaInfo;
    const kujaSynastry = checkKujaDoshaSynastry(
      primaryRole === "groom" ? pKuja : cKuja,
      primaryRole === "bride" ? pKuja : cKuja,
      primaryRole === "groom" ? primaryData.calcResult : cData.calcResult,
      primaryRole === "bride" ? primaryData.calcResult : cData.calcResult,
      primaryRole === "groom" ? primaryData.name : cData.name,
      primaryRole === "bride" ? primaryData.name : cData.name
    );
    const kujaVerdict = kujaSynastry.verdict;
    const kujaPillClass = kujaSynastry.pillClass;
    const kujaDetails = kujaSynastry.details;

    // Supplementary Navamsha D9 Moon Lord compatibility
    const bD9Rasi = getD9MoonSignIndex(brideData);
    const gD9Rasi = getD9MoonSignIndex(groomData);
    const bD9Lord = AK_RASIS[bD9Rasi].lord;
    const gD9Lord = AK_RASIS[gD9Rasi].lord;
    const d9Maitri = calculateGrahaMaitri(gD9Lord, bD9Lord);

    // South Indian Dasa Kutas: Rajju Kuta, Stree Deergha, Mahendra, Vedha
    const rajju = calculateRajjuKuta(groomData.nakIndex, brideData.nakIndex);
    const streeDeergha = calculateStreeDeergha(groomData.nakIndex, brideData.nakIndex);
    const mahendra = calculateMahendraKuta(groomData.nakIndex, brideData.nakIndex);
    const vedha = calculateVedhaKuta(groomData.nakIndex, brideData.nakIndex);

    // Papa Samyam (Malefic Points Comparison)
    const groomPapa = (primaryRole === "groom") ? primaryData.papaPoints : cData.papaPoints;
    const bridePapa = (primaryRole === "bride") ? primaryData.papaPoints : cData.papaPoints;
    const papa = comparePapaSamyam(groomPapa, bridePapa);

    // Dasha Sandhi (Simultaneous transition within 12 months)
    const dashaSandhi = checkDashaSandhi(primaryData.dashaInfo, cData.dashaInfo);

    results.push({
      candidateId: c.id,
      candidate: cData,
      match,
      score,
      pct,
      kujaVerdict,
      kujaPillClass,
      kujaDetails,
      rajju,
      streeDeergha,
      mahendra,
      vedha,
      papa,
      dashaSandhi,
      candidatePapa: cData.papaPoints,
      candidateDasha: cData.dashaInfo,
      d9Maitri,
      bD9Lord,
      gD9Lord,
      userNotes: c.notes || ""
    });
  });

  lastCalculatedResults = { primaryData, results };

  // 3. Render KPI Summary Cards
  renderKpiCards(results);

  // 4. Render Main Melana Matrix Table
  renderMatrixTable(primaryData, results);

  // 5. Apply Active Smart Filter
  applyFilter(currentFilter);
}

// -------------------------------------------------------------------------
// Render KPI Summary Cards (Top Horizontal Bar)
// -------------------------------------------------------------------------
function renderKpiCards(results) {
  const bar = document.getElementById("bulkKpiSummaryBar");
  if (!bar) return;
  bar.innerHTML = "";

  if (results.length === 0) {
    bar.innerHTML = `<div style="color: var(--text-muted); font-size: 0.82rem;">No candidates added. Click '+ Add Candidate' to start.</div>`;
    return;
  }

  // Sorted copy for ranking
  const sorted = [...results].sort((a, b) => b.score - a.score);

  results.forEach(res => {
    const rank = sorted.findIndex(s => s.candidateId === res.candidateId) + 1;
    const rankClass = rank === 1 ? "rank-1" : (rank === 2 ? "rank-2" : "rank-other");

    let scoreBadgeClass = "badge-score-acceptable";
    let verdictText = "Acceptable";
    if (res.score >= 28) {
      scoreBadgeClass = "badge-score-excellent";
      verdictText = "Excellent (Uttama)";
    } else if (res.score < 18) {
      scoreBadgeClass = "badge-score-low";
      verdictText = "Incompatible (Adhama)";
    }

    const dtpStr = formatShortDateTimePlace(res.candidate.dateStr, res.candidate.timeStr, res.candidate.cityName);
    const cAge = calculateAge(res.candidate.dateStr);
    const cRoleName = primaryRole === 'bride' ? 'Groom' : 'Bride';
    const cRoleIcon = primaryRole === 'bride' ? '👦' : '👧';
    const cAgeTag = cAge !== null ? `(${cAge})` : '';

    const card = document.createElement("div");
    card.className = `bulk-kpi-card ${rankClass}`;
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span style="font-weight: 700; font-size: 0.88rem; color: var(--text-main);">
          ${res.candidate.name} <span style="font-size: 0.74rem; font-weight: 600; color: var(--text-muted);">${cRoleIcon} ${cRoleName}${cAgeTag}</span>
        </span>
        <span style="font-size: 0.72rem; font-weight: 700; background: var(--bg-surface-subtle); border: 1px solid var(--border-color); padding: 1px 6px; border-radius: 4px;">
          Rank #${rank}
        </span>
      </div>
      <div style="display: flex; align-items: baseline; gap: 8px; margin: 3px 0 2px 0;">
        <span class="badge-score ${scoreBadgeClass}" style="font-size: 1.1rem; padding: 2px 8px;">
          ${res.score % 1 === 0 ? res.score : res.score.toFixed(1)} / 36
        </span>
        <span style="font-size: 0.76rem; color: var(--text-muted); font-weight: 600;">(${res.pct}%)</span>
      </div>
      <div style="font-size: 0.72rem; color: var(--text-muted); line-height: 1.35;">
        📅 ${dtpStr}
      </div>
      <div style="font-size: 0.75rem; color: var(--text-muted);">
        ${res.candidate.nakName} (${res.candidate.pada}) • ${res.candidate.rasiName}
      </div>
      <div style="display: flex; flex-wrap: wrap; align-items: center; margin-top: 5px; gap: 4px;">
        <span class="dosha-pill ${res.kujaPillClass}" title="${res.kujaDetails}" style="font-size: 0.68rem; padding: 1px 5px;">
          Kuja: ${res.kujaVerdict.split(' ')[0]}
        </span>
        <span class="dosha-pill ${res.rajju.pillClass}" title="${res.rajju.desc}" style="font-size: 0.68rem; padding: 1px 5px;">
          Rajju: ${res.rajju.verdict.split(' ')[0]}
        </span>
        <span class="dosha-pill ${res.papa.pillClass}" title="${res.papa.desc}" style="font-size: 0.68rem; padding: 1px 5px;">
          Papa: ${res.papa.verdict.split(' ')[0]}
        </span>
        <button type="button" class="btn btn-sm btn-view-d1-chart" data-id="${res.candidateId}" title="View Chart for ${res.candidate.name}"
          style="margin-left: auto; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--primary); padding: 2px 7px; border-radius: 4px; font-size: 0.72rem; font-weight: 700; cursor: pointer; box-shadow: var(--shadow-sm); transition: all 0.15s ease;">
          CHART
        </button>
      </div>
    `;
    bar.appendChild(card);
  });

  // Attach click listener for D1 chart buttons on KPI cards
  bar.querySelectorAll(".btn-view-d1-chart").forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const id = parseInt(e.currentTarget.dataset.id, 10);
      const res = results.find(r => r.candidateId === id);
      if (res && res.candidate) {
        openD1Modal(res.candidate);
      }
    };
  });
}

// -------------------------------------------------------------------------
// Janma Kundali & Divisional Chart (Varga) Modal Handler
// -------------------------------------------------------------------------

export function updateModalViews() {
  if (!currentModalCandidate) return;

  const modalCard = document.getElementById("d1ModalCard");
  const modalTitle = document.getElementById("d1ModalTitle");
  const primaryCol = document.getElementById("modalPrimaryCol");
  const candidateCol = document.getElementById("modalCandidateCol");
  const modalChartsContainer = document.getElementById("modalChartsContainer");
  const vargaActiveLabel = document.getElementById("bulkVargaActiveLabel");

  if (vargaActiveLabel) vargaActiveLabel.textContent = currentActiveVarga.label;

  const primaryTarget = currentModalPrimary || lastCalculatedResults?.primaryData;

  if (isDualChartActive && primaryTarget && primaryTarget !== currentModalCandidate) {
    // ---------------------------------------------------------------------
    // Dual View: Bride and Groom side-by-side (prakka-prakkana)
    // ---------------------------------------------------------------------
    if (modalCard) modalCard.style.maxWidth = "890px";
    if (primaryCol) primaryCol.style.display = "flex";
    if (candidateCol) candidateCol.style.display = "flex";
    if (modalChartsContainer) modalChartsContainer.style.gridTemplateColumns = "1fr 1fr";
    if (modalTitle) modalTitle.textContent = "Kundali Comparison";

    // 1. Primary Native Column (Left)
    const pDtp = formatShortDateTimePlace(primaryTarget.dateStr, primaryTarget.timeStr, primaryTarget.cityName || primaryTarget.cityKey);
    const pNakInfo = {
      index: primaryTarget.nakIndex,
      name: primaryTarget.nakName,
      lord: AK_NAKSHATRAS[primaryTarget.nakIndex]?.lord || "Ketu",
      pada: primaryTarget.pada,
      fractionRemaining: primaryTarget.calcResult?.moonLong !== undefined ? (1 - ((primaryTarget.calcResult.moonLong % (360 / 27)) / (360 / 27))) : 0.5
    };
    const pDasha = getCurrentVimshottariDasha(pNakInfo, primaryTarget.dateStr, primaryTarget.timeStr);
    const pBanner = document.getElementById("modalPrimaryInfoBanner");
    const pHeading = document.getElementById("modalPrimaryHeading");
    const pAge = calculateAge(primaryTarget.dateStr);
    const pRole = primaryRole === 'bride' ? 'Bride' : 'Groom';
    const pIcon = primaryRole === 'bride' ? '👧' : '👦';
    const pAgeTag = pAge !== null ? `(${pAge})` : '';

    if (pHeading) {
      pHeading.textContent = `Primary: ${primaryTarget.name} (${pIcon} ${pRole}${pAgeTag})`;
      pHeading.style.color = primaryRole === 'bride' ? '#db2777' : '#2563eb';
    }
    if (pBanner) {
      pBanner.innerHTML = `
        <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:4px;">
          <span>📅 ${pDtp}</span>
          <span><strong>${primaryTarget.nakName} (${primaryTarget.pada}) • ${primaryTarget.rasiName}</strong></span>
        </div>
        ${pDasha ? `<div style="font-size:0.71rem; color:var(--primary); margin-top:2px;">⏳ Dasha: <strong>${pDasha}</strong></div>` : ''}
      `;
    }
    renderVargaChart("modalPrimarySouthGrid", primaryTarget, currentActiveVarga.num, currentActiveVarga.name);

    // 2. Candidate Native Column (Right)
    const cDtp = formatShortDateTimePlace(currentModalCandidate.dateStr, currentModalCandidate.timeStr, currentModalCandidate.cityName || currentModalCandidate.cityKey);
    const cNakInfo = {
      index: currentModalCandidate.nakIndex,
      name: currentModalCandidate.nakName,
      lord: AK_NAKSHATRAS[currentModalCandidate.nakIndex]?.lord || "Ketu",
      pada: currentModalCandidate.pada,
      fractionRemaining: currentModalCandidate.calcResult?.moonLong !== undefined ? (1 - ((currentModalCandidate.calcResult.moonLong % (360 / 27)) / (360 / 27))) : 0.5
    };
    const cDasha = getCurrentVimshottariDasha(cNakInfo, currentModalCandidate.dateStr, currentModalCandidate.timeStr);
    const cBanner = document.getElementById("modalCandidateInfoBanner");
    const cHeading = document.getElementById("modalCandidateHeading");
    const cAge = calculateAge(currentModalCandidate.dateStr);
    const cRole = primaryRole === 'bride' ? 'Groom' : 'Bride';
    const cIcon = primaryRole === 'bride' ? '👦' : '👧';
    const cAgeTag = cAge !== null ? `(${cAge})` : '';

    if (cHeading) {
      cHeading.textContent = `Candidate: ${currentModalCandidate.name} (${cIcon} ${cRole}${cAgeTag})`;
      cHeading.style.color = "var(--primary)";
    }
    if (cBanner) {
      cBanner.innerHTML = `
        <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:4px;">
          <span>📅 ${cDtp}</span>
          <span><strong>${currentModalCandidate.nakName} (${currentModalCandidate.pada}) • ${currentModalCandidate.rasiName}</strong></span>
        </div>
        ${cDasha ? `<div style="font-size:0.71rem; color:var(--primary); margin-top:2px;">⏳ Dasha: <strong>${cDasha}</strong></div>` : ''}
      `;
    }
    renderVargaChart("modalCandidateSouthGrid", currentModalCandidate, currentActiveVarga.num, currentActiveVarga.name);
  } else {
    // ---------------------------------------------------------------------
    // Single View: ONLY Primary Native Chart
    // ---------------------------------------------------------------------
    if (modalCard) modalCard.style.maxWidth = "460px";
    if (primaryCol) primaryCol.style.display = "none";
    if (candidateCol) candidateCol.style.display = "flex";
    if (modalChartsContainer) modalChartsContainer.style.gridTemplateColumns = "1fr";

    const target = primaryTarget || currentModalCandidate;
    const tDtp = formatShortDateTimePlace(target.dateStr, target.timeStr, target.cityName || target.cityKey);
    const tNakInfo = {
      index: target.nakIndex,
      name: target.nakName,
      lord: AK_NAKSHATRAS[target.nakIndex]?.lord || "Ketu",
      pada: target.pada,
      fractionRemaining: target.calcResult?.moonLong !== undefined ? (1 - ((target.calcResult.moonLong % (360 / 27)) / (360 / 27))) : 0.5
    };
    const tDasha = getCurrentVimshottariDasha(tNakInfo, target.dateStr, target.timeStr);
    const cBanner = document.getElementById("modalCandidateInfoBanner");
    const cHeading = document.getElementById("modalCandidateHeading");
    const tAge = calculateAge(target.dateStr);
    const tRole = primaryRole === 'bride' ? 'Bride' : 'Groom';
    const tIcon = primaryRole === 'bride' ? '👧' : '👦';
    const tAgeTag = tAge !== null ? `(${tAge})` : '';

    if (modalTitle) modalTitle.textContent = `${target.name} — Kundali`;
    if (cHeading) {
      cHeading.textContent = `${target.name} (${tIcon} ${tRole}${tAgeTag})`;
      cHeading.style.color = primaryRole === 'bride' ? '#db2777' : '#2563eb';
    }
    if (cBanner) {
      cBanner.innerHTML = `
        <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:4px;">
          <span>📅 ${tDtp}</span>
          <span><strong>${target.nakName} (${target.pada}) • ${target.rasiName}</strong></span>
        </div>
        ${tDasha ? `<div style="font-size:0.71rem; color:var(--primary); margin-top:2px;">⏳ Dasha: <strong>${tDasha}</strong></div>` : ''}
      `;
    }
    renderVargaChart("modalCandidateSouthGrid", target, currentActiveVarga.num, currentActiveVarga.name);
  }
}

export function openD1Modal(targetData) {
  const modal = document.getElementById("d1ChartModal");
  if (!modal || !targetData) return;

  currentModalPrimary = lastCalculatedResults ? lastCalculatedResults.primaryData : null;
  currentActiveVarga = { num: 1, name: "Rashi", label: "D1 (Rashi)" };

  if (targetData === currentModalPrimary) {
    // Primary Reference Native clicked -> Single Chart View (Only Bride or Groom)
    isDualChartActive = false;
    currentModalCandidate = targetData;
  } else {
    // Candidate profile clicked -> Dual Side-by-Side View (Bride & Groom prakka-prakkana)
    isDualChartActive = true;
    currentModalCandidate = targetData;
  }

  const vargaDropdown = document.getElementById("bulkVargaDropdown");
  if (vargaDropdown) {
    vargaDropdown.style.display = "none";
    vargaDropdown.querySelectorAll(".varga-opt-btn").forEach(b => {
      if (b.dataset.varga === "1") b.classList.add("active");
      else b.classList.remove("active");
    });
  }

  updateModalViews();
  modal.style.display = "flex";
}

export function closeD1Modal() {
  const modal = document.getElementById("d1ChartModal");
  if (modal) modal.style.display = "none";
}

export function initD1ChartModal() {
  const modal = document.getElementById("d1ChartModal");
  const btnClose = document.getElementById("btnCloseD1Modal");
  const btnToggleDual = document.getElementById("btnToggleDualView");
  const btnVargaGear = document.getElementById("btnBulkVargaGear");
  const vargaDropdown = document.getElementById("bulkVargaDropdown");

  if (btnClose) btnClose.addEventListener("click", closeD1Modal);

  if (btnToggleDual) {
    btnToggleDual.addEventListener("click", () => {
      isDualChartActive = !isDualChartActive;
      updateModalViews();
    });
  }

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeD1Modal();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && modal.style.display !== "none") {
      closeD1Modal();
    }
  });

  if (btnVargaGear && vargaDropdown) {
    btnVargaGear.onclick = (e) => {
      e.stopPropagation();
      vargaDropdown.style.display = vargaDropdown.style.display === "block" ? "none" : "block";
    };

    vargaDropdown.querySelectorAll(".varga-opt-btn").forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const vNum = parseInt(btn.dataset.varga, 10);
        const vLabel = btn.dataset.label;
        const vName = btn.dataset.name;

        currentActiveVarga = { num: vNum, name: vName, label: vLabel };

        vargaDropdown.querySelectorAll(".varga-opt-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");

        vargaDropdown.style.display = "none";
        updateModalViews();
      };
    });
  }

  document.addEventListener("click", (e) => {
    if (vargaDropdown && btnVargaGear && !btnVargaGear.contains(e.target) && !vargaDropdown.contains(e.target)) {
      vargaDropdown.style.display = "none";
    }
  });

  const btnPrimaryD1 = document.getElementById("btnViewPrimaryD1Chart");
  if (btnPrimaryD1) {
    btnPrimaryD1.addEventListener("click", () => {
      if (lastCalculatedResults && lastCalculatedResults.primaryData) {
        openD1Modal(lastCalculatedResults.primaryData);
      }
    });
  }
}

// -------------------------------------------------------------------------
// Render Comparative Melana Matrix Table
// -------------------------------------------------------------------------
function renderMatrixTable(primaryData, results) {
  const thead = document.getElementById("matrixTableHead");
  const tbody = document.getElementById("matrixTableBody");
  const table = document.getElementById("bulkMatrixTable");
  if (!thead || !tbody) return;

  thead.innerHTML = "";
  tbody.innerHTML = "";

  if (results.length === 0) return;
  if (table) table.dataset.candidatesCount = results.length;

  // 1. Build THEAD
  const pAge = calculateAge(primaryData.dateStr);
  const pRoleName = primaryRole === 'bride' ? 'Bride' : 'Groom';
  const pIcon = primaryRole === 'bride' ? '👧' : '👦';
  const pAgeTag = pAge !== null ? `(${pAge})` : '';

  const headerRow = document.createElement("tr");
  headerRow.innerHTML = `
    <th class="col-param">Astrological Factor / Kuta</th>
    <th class="col-primary">
      <div style="font-size: 0.72rem; text-transform: uppercase; color: #db2777; font-weight: 800;">
        Primary (${pIcon} ${pRoleName}${pAgeTag})
      </div>
      <div style="font-size: 0.95rem; font-weight: 700;">${primaryData.name}</div>
    </th>
    ${results.map((res, i) => {
    const cAge = calculateAge(res.candidate.dateStr);
    const cRoleName = primaryRole === 'bride' ? 'Groom' : 'Bride';
    const cIcon = primaryRole === 'bride' ? '👦' : '👧';
    const cAgeTag = cAge !== null ? `(${cAge})` : '';
    return `
      <th class="col-candidate">
        <div style="font-size: 0.72rem; text-transform: uppercase; color: var(--primary); font-weight: 800;">
          Candidate #${i + 1} (${cIcon} ${cRoleName}${cAgeTag})
        </div>
        <div style="font-size: 0.95rem; font-weight: 700;">${res.candidate.name}</div>
      </th>
    `;
  }).join("")}
  `;
  thead.appendChild(headerRow);

  // 2. Helper to Add Table Rows
  function addRow(paramLabel, primaryVal, getCandidateValHtml, rowClass = "") {
    const tr = document.createElement("tr");
    if (rowClass) tr.className = rowClass;
    tr.innerHTML = `
      <td class="col-param" style="white-space: nowrap;">${paramLabel}</td>
      <td class="col-primary">${primaryVal}</td>
      ${results.map((res, i) => `<td class="col-candidate">${getCandidateValHtml(res, i)}</td>`).join("")}
    `;
    tbody.appendChild(tr);
  }

  function addSectionHeader(title) {
    const tr = document.createElement("tr");
    tr.className = "matrix-section-row";
    tr.innerHTML = `<td colspan="${results.length + 2}">${title}</td>`;
    tbody.appendChild(tr);
  }

  // --- SECTION: OVERALL ASHTAKUTA SCORE & VERDICT ---
  addSectionHeader("📊 Overall Ashtakuta Vivaha Melana Score (Max 36)");

  addRow("Total Score (out of 36)",
    `<span style="color:var(--text-muted); font-size:0.8rem;">(Primary Ref)</span>`,
    res => {
      let badgeClass = "badge-score-acceptable";
      if (res.score >= 28) badgeClass = "badge-score-excellent";
      else if (res.score < 18) badgeClass = "badge-score-low";
      return `
        <span class="badge-score ${badgeClass}">
          ${res.score % 1 === 0 ? res.score : res.score.toFixed(1)} / 36
        </span>
        <span style="font-weight:700; margin-left:4px; font-size:0.8rem;">(${res.pct}%)</span>
      `;
    }
  );

  addRow("Compatibility Grade",
    `--`,
    res => {
      if (res.score >= 28) {
        return `<span style="color:#15803d; font-weight:700;">उत्तम (Excellent Compatibility)</span>`;
      } else if (res.score >= 18) {
        return `<span style="color:#b45309; font-weight:700;">मध्यम (Acceptable Match)</span>`;
      } else {
        return `<span style="color:#b91c1c; font-weight:700;">अधम (Incompatible / Low Score)</span>`;
      }
    }
  );

  // --- SECTION: 8 ASHTAKUTA BREAKDOWN (Nadi to Varna) ---
  addSectionHeader("🕉️ Classical 8 Kutas (Ashtakuta Breakdown)");

  // 1. Nadi
  addRow("Nadi",
    `<strong>${NADI_NAMES[NAK_NADI[primaryData.nakIndex]]} Nadi</strong>`,
    res => {
      const k = res.match.kutas.find(x => x.id === "nadi");
      const pts = k ? k.obtained : 0;
      const ptsColor = pts === 8 ? '#15803d' : '#b91c1c';
      const candNadi = NADI_NAMES[NAK_NADI[res.candidate.nakIndex]];
      const an = res.match.amshaNadi;
      return `
        <div><strong style="color:${ptsColor}; font-size:1.05rem;">${pts}</strong></div>
        <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">
          ${candNadi} Nadi
        </div>
        ${an && an.nadiPts === 0 ? `<div style="font-size:0.72rem; color:${an.isSame ? '#b91c1c' : '#d97706'}; margin-top:2px; font-weight:600;">Amsha: ${an.isSame ? 'Same' : 'Diff (Parihara)'}</div>` : ''}
      `;
    }
  );

  // 2. Rashi
  addRow("Rashi",
    `<strong>${primaryData.rasiName}</strong>`,
    res => {
      const k = res.match.kutas.find(x => x.id === "rashi");
      const pts = k ? k.obtained : 0;
      const ptsColor = pts === 7 ? '#15803d' : '#b91c1c';
      const rasiDist = ((res.candidate.rasiIndex - primaryData.rasiIndex + 12) % 12) + 1;
      return `
        <div><strong style="color:${ptsColor}; font-size:1.05rem;">${pts}</strong></div>
        <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">
          ${res.candidate.rasiName} • Rel: ${rasiDist}/${14 - rasiDist}
        </div>
      `;
    }
  );

  // 3. Gana
  addRow("Gana",
    `<strong>${GANA_NAMES[NAK_GANA[primaryData.nakIndex]]} Gana</strong>`,
    res => {
      const k = res.match.kutas.find(x => x.id === "gana");
      const pts = k ? k.obtained : 0;
      const ptsColor = pts >= 5 ? '#15803d' : (pts >= 3 ? '#b45309' : '#b91c1c');
      return `
        <div><strong style="color:${ptsColor}; font-size:1.05rem;">${pts}</strong></div>
        <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">
          ${GANA_NAMES[NAK_GANA[res.candidate.nakIndex]]} Gana
        </div>
      `;
    }
  );

  // 4. Maitri
  addRow("Maitri",
    `<strong>${primaryData.rasiLord}</strong>`,
    res => {
      const k = res.match.kutas.find(x => x.id === "maitri");
      const pts = k ? k.obtained : 0;
      const ptsColor = pts >= 4 ? '#15803d' : (pts >= 3 ? '#b45309' : '#b91c1c');
      return `
        <div><strong style="color:${ptsColor}; font-size:1.05rem;">${pts}</strong></div>
        <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">
          Lord: <strong>${res.candidate.rasiLord}</strong>
        </div>
      `;
    }
  );

  // 5. Yoni
  addRow("Yoni",
    `<strong>${YONI_NAMES[NAK_YONI[primaryData.nakIndex]]}</strong>`,
    res => {
      const k = res.match.kutas.find(x => x.id === "yoni");
      const pts = k ? k.obtained : 0;
      const ptsColor = pts >= 3 ? '#15803d' : (pts >= 2 ? '#b45309' : '#b91c1c');
      return `
        <div><strong style="color:${ptsColor}; font-size:1.05rem;">${pts}</strong></div>
        <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">
          Yoni: <strong>${YONI_NAMES[NAK_YONI[res.candidate.nakIndex]]}</strong>
        </div>
      `;
    }
  );

  // 6. Tara
  addRow("Tara",
    `--`,
    res => {
      const k = res.match.kutas.find(x => x.id === "tara");
      const pts = k ? k.obtained : 0;
      const ptsColor = pts === 3 ? '#15803d' : (pts === 1.5 ? '#b45309' : '#b91c1c');
      return `
        <div><strong style="color:${ptsColor}; font-size:1.05rem;">${pts % 1 === 0 ? pts : pts.toFixed(1)}</strong></div>
        <div style="font-size:0.73rem; color:var(--text-muted); margin-top:2px;">
          Tara: ${k.brideAttr} / ${k.groomAttr}
        </div>
      `;
    }
  );

  // 7. Vashya
  addRow("Vashya",
    `<strong>${AK_RASIS[primaryData.rasiIndex].vashya}</strong>`,
    res => {
      const k = res.match.kutas.find(x => x.id === "vashya");
      const pts = k ? k.obtained : 0;
      const ptsColor = pts === 2 ? '#15803d' : (pts >= 1 ? '#b45309' : '#b91c1c');
      return `
        <div><strong style="color:${ptsColor}; font-size:1.05rem;">${pts % 1 === 0 ? pts : pts.toFixed(1)}</strong></div>
        <div style="font-size:0.73rem; color:var(--text-muted); margin-top:2px;">
          ${AK_RASIS[res.candidate.rasiIndex].vashya}
        </div>
      `;
    }
  );

  // 8. Varna
  const primaryVarna = VARNA_NAMES[AK_RASIS[primaryData.rasiIndex].varnaVal] || "Brahmin";
  addRow("Varna",
    `<strong>${primaryVarna}</strong>`,
    res => {
      const k = res.match.kutas.find(x => x.id === "varna");
      const pts = k ? k.obtained : 0;
      const ptsColor = pts === 1 ? '#15803d' : '#b91c1c';
      const candVarna = VARNA_NAMES[AK_RASIS[res.candidate.rasiIndex].varnaVal] || "Brahmin";
      return `
        <div><strong style="color:${ptsColor}; font-size:1.05rem;">${pts}</strong></div>
        <div style="font-size:0.73rem; color:var(--text-muted); margin-top:2px;">
          ${candVarna}
        </div>
      `;
    }
  );

  // --- SECTION: AMSHA NADI AND MAITRI ---
  addSectionHeader("☸️ Amsha Nadi and Maitri");

  // 1. Amsha Maitri (D9 Moon Lord Harmony)
  addRow("Amsha Maitri",
    `<strong>${primaryRole === 'bride' ? results[0].bD9Lord : results[0].gD9Lord}</strong>`,
    res => {
      const cLord = primaryRole === 'bride' ? res.gD9Lord : res.bD9Lord;
      const pts = res.d9Maitri.pts;
      const ptsColor = pts >= 4 ? '#15803d' : (pts >= 3 ? '#b45309' : '#b91c1c');
      return `
        <div>Lord: <strong>${cLord}</strong></div>
        <div style="color:${ptsColor}; font-weight:700; font-size:0.78rem; margin-top:2px;">
          ${pts}/5 Pts — ${res.d9Maitri.remark}
        </div>
      `;
    }
  );

  // 2. Amsha Nadi (Supplementary Pada Nadi Kuta)
  addRow("Amsha Nadi",
    `<strong>${primaryData.amshaNadi} Nadi</strong><div style="font-size:0.72rem; color:var(--text-muted); margin-top:1px;">Pada ${primaryData.pada}</div>`,
    res => {
      const an = res.match.amshaNadi;
      const candAmsha = res.candidate.amshaNadi;
      const isSame = an ? an.isSame : (primaryData.amshaNadi === candAmsha);
      const statusColor = isSame ? '#b91c1c' : '#15803d';
      const statusText = isSame ? '⚠ Ek-Amsha (Same)' : '✓ Bhinna (Different - Favorable)';
      const k = res.match.kutas.find(x => x.id === "nadi");
      const hasNadiDosha = k && k.obtained === 0;
      return `
        <div><strong style="color:${statusColor}; font-size:1.05rem;">${candAmsha} Nadi</strong></div>
        <div style="font-size:0.74rem; color:${statusColor}; font-weight:600; margin-top:2px;">
          ${statusText}
        </div>
        ${hasNadiDosha && !isSame ? `<div style="font-size:0.71rem; color:#d97706; margin-top:2px; font-weight:700;">✓ Mitigates Nadi Dosha</div>` : ''}
      `;
    }
  );

  // --- SECTION: CRITICAL DOSHAS & PARIHARAMS ---
  addSectionHeader("🛡️ Critical Dosha & Mitigation (Parihara) Analysis");

  addRow("Kuja (Manglik) Dosha",
    `<div>${primaryData.kujaInfo.hasDosha ? '<span style="color:#dc2626;font-weight:700;">Dosha Present</span>' : '<span style="color:#16a34a;font-weight:700;">Clean</span>'}</div>
     <div style="font-size:0.72rem; color:var(--text-muted);">${primaryData.kujaInfo.desc}</div>`,
    res => `
      <div><span class="dosha-pill ${res.kujaPillClass}">${res.kujaVerdict}</span></div>
      <div style="font-size:0.75rem; margin-top:3px; line-height:1.35;">${res.kujaDetails}</div>
    `
  );

  addRow("Papa Samyam",
    `<div><strong>${primaryData.papaPoints.total} pts</strong></div>
     <div style="font-size:0.72rem; color:var(--text-muted);">L:${primaryData.papaPoints.fromLagna} | M:${primaryData.papaPoints.fromMoon} | V:${primaryData.papaPoints.fromVenus}</div>`,
    res => `
      <div><span class="dosha-pill ${res.papa.pillClass}">${res.papa.verdict}</span></div>
      <div style="font-size:0.75rem; margin-top:2px;">
        Cand: <strong>${res.candidatePapa.total} pts</strong> <span style="font-size:0.72rem; color:var(--text-muted);">(L:${res.candidatePapa.fromLagna} M:${res.candidatePapa.fromMoon} V:${res.candidatePapa.fromVenus})</span>
      </div>
      <div style="font-size:0.72rem; color:var(--text-muted); margin-top:2px; line-height:1.3;">${res.papa.desc}</div>
    `
  );

  addRow("Dasha Sandhi",
    `<div style="font-size:0.74rem; color:var(--text-muted);">${primaryData.dashaInfo?.str || '--'}</div>`,
    res => `
      <div><span class="dosha-pill ${res.dashaSandhi.pillClass}">${res.dashaSandhi.verdict}</span></div>
      <div style="font-size:0.73rem; color:var(--text-muted); margin-top:2px;">${res.candidateDasha?.str || '--'}</div>
      <div style="font-size:0.71rem; color:var(--text-muted); margin-top:2px; line-height:1.3;">${res.dashaSandhi.desc}</div>
    `
  );

  // --- SECTION: SOUTH INDIAN DASA / DWADASHA KUTAS ---
  addSectionHeader("🎗️ South Indian Dasa Kutas (Rajju, Stree Deergha, Mahendra, Vedha)");

  // 1. Rajju Kuta
  addRow("Rajju Kuta",
    `<strong>${primaryData.rajjuName}</strong>`,
    res => {
      const candRajju = res.candidate.rajjuName;
      return `
        <div><span class="dosha-pill ${res.rajju.pillClass}">${res.rajju.verdict}</span></div>
        <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">
          ${candRajju}
        </div>
        <div style="font-size:0.72rem; color:var(--text-muted); margin-top:2px; line-height:1.3;">${res.rajju.desc}</div>
      `;
    }
  );

  // 2. Stree Deergha
  addRow("Stree Deergha",
    `--`,
    res => `
      <div><span class="dosha-pill ${res.streeDeergha.pillClass}">${res.streeDeergha.grade}</span></div>
      <div style="font-size:0.73rem; margin-top:2px; color:var(--text-muted); line-height:1.3;">
        ${res.streeDeergha.desc}
      </div>
    `
  );

  // 3. Mahendra Kuta
  addRow("Mahendra Kuta",
    `--`,
    res => `
      <div><span class="dosha-pill ${res.mahendra.pillClass}">${res.mahendra.verdict}</span></div>
      <div style="font-size:0.72rem; margin-top:2px; color:var(--text-muted); line-height:1.3;">
        ${res.mahendra.desc}
      </div>
    `
  );

  // 4. Vedha Kuta
  addRow("Vedha Kuta",
    `--`,
    res => `
      <div><span class="dosha-pill ${res.vedha.pillClass}">${res.vedha.verdict}</span></div>
      <div style="font-size:0.72rem; margin-top:2px; color:var(--text-muted); line-height:1.3;">
        ${res.vedha.desc}
      </div>
    `
  );

  // --- SECTION: ASTROLOGER'S NOTES ---
  addSectionHeader("📝 Astrologer's Personal Notes & Verdict");

  addRow("Astrologer Remarks",
    `<div style="font-size:0.76rem; color:var(--text-muted);">Notes entered for each candidate will be preserved and printed on the report sheet.</div>`,
    res => {
      return `
        <textarea class="astrologer-note-box" data-id="${res.candidateId}" placeholder="Type astrological observations, 7th house, dasha analysis...">${res.userNotes || ''}</textarea>
      `;
    }
  );

  // Attach listener to textarea to preserve user notes
  document.querySelectorAll(".astrologer-note-box").forEach(ta => {
    ta.oninput = (e) => {
      const id = parseInt(e.currentTarget.dataset.id, 10);
      const cand = candidates.find(c => c.id === id);
      if (cand) cand.notes = e.currentTarget.value;
    };
  });
}

// -------------------------------------------------------------------------
// Switch Primary Role (Bride <-> Groom)
// -------------------------------------------------------------------------
function setPrimaryRole(newRole) {
  if (primaryRole === newRole) return;
  primaryRole = newRole;

  const btnBride = document.getElementById("btnRoleBride");
  const btnGroom = document.getElementById("btnRoleGroom");
  const titleLabel = document.getElementById("primaryTitleLabel");
  const cardBox = document.getElementById("primaryCardBox");
  const bannerBadge = document.getElementById("bannerPrimaryRoleBadge");
  const pNameInput = document.getElementById("primaryName");

  // Automatically update primary default name if it was unchanged from the previous default
  if (pNameInput) {
    const currVal = pNameInput.value.trim().toLowerCase();
    if (newRole === "groom" && (currVal === "bride" || currVal === "")) {
      pNameInput.value = "Groom";
    } else if (newRole === "bride" && (currVal === "groom" || currVal === "")) {
      pNameInput.value = "Bride";
    }
  }

  // Automatically update candidate default names (e.g. Groom 1 -> Bride 1 or Bride 1 -> Groom 1)
  candidates.forEach((c, idx) => {
    if (newRole === "groom") {
      // Primary is Groom -> Candidates are Brides
      if (/^groom(\s*\d*)$/i.test(c.name.trim())) {
        const match = c.name.trim().match(/^groom(\s*\d*)$/i);
        c.name = `Bride${match[1] || ` ${idx + 1}`}`;
      } else if (!c.name || c.name.trim() === "") {
        c.name = `Bride ${idx + 1}`;
      }
    } else {
      // Primary is Bride -> Candidates are Grooms
      if (/^bride(\s*\d*)$/i.test(c.name.trim())) {
        const match = c.name.trim().match(/^bride(\s*\d*)$/i);
        c.name = `Groom${match[1] || ` ${idx + 1}`}`;
      } else if (!c.name || c.name.trim() === "") {
        c.name = `Groom ${idx + 1}`;
      }
    }
  });

  const pDate = document.getElementById("primaryDate")?.value;
  const pAge = calculateAge(pDate);
  const pAgeTag = pAge !== null ? `(${pAge})` : '';

  if (primaryRole === "bride") {
    btnBride?.classList.add("active");
    btnGroom?.classList.remove("active");
    if (titleLabel) {
      titleLabel.textContent = `👧 Primary Profile (Bride${pAgeTag})`;
      titleLabel.style.color = "#db2777";
    }
    if (cardBox) cardBox.style.borderTopColor = "#db2777";
    if (bannerBadge) {
      bannerBadge.textContent = `👧 Bride${pAgeTag}`;
      bannerBadge.style.background = "#fdf2f8";
      bannerBadge.style.color = "#db2777";
      bannerBadge.style.borderColor = "#fbcfe8";
    }
  } else {
    btnGroom?.classList.add("active");
    btnBride?.classList.remove("active");
    if (titleLabel) {
      titleLabel.textContent = `👦 Primary Profile (Groom${pAgeTag})`;
      titleLabel.style.color = "#2563eb";
    }
    if (cardBox) cardBox.style.borderTopColor = "#2563eb";
    if (bannerBadge) {
      bannerBadge.textContent = `👦 Groom${pAgeTag}`;
      bannerBadge.style.background = "#eff6ff";
      bannerBadge.style.color = "#2563eb";
      bannerBadge.style.borderColor = "#bfdbfe";
    }
  }

  // Populate primary saved profiles
  const pSavedSel = document.getElementById("primarySavedProfileSelect");
  populateProfileDropdown(pSavedSel, primaryRole === "bride" ? "female" : "male");

  // Re-render candidates with appropriate opposite labels and names
  renderCandidateCards();
  runBulkMatchCalculations();
}

// -------------------------------------------------------------------------
// Sort Candidates by Score (High to Low)
// -------------------------------------------------------------------------
function sortCandidatesByScore() {
  if (!lastCalculatedResults || !lastCalculatedResults.results) return;
  const scoreMap = new Map();
  lastCalculatedResults.results.forEach(r => scoreMap.set(r.candidateId, r.score));

  candidates.sort((a, b) => {
    const sA = scoreMap.get(a.id) ?? 0;
    const sB = scoreMap.get(b.id) ?? 0;
    return sB - sA;
  });

  renderCandidateCards();
  runBulkMatchCalculations();
}

// -------------------------------------------------------------------------
// Smart Matrix & KPI Filtering
// -------------------------------------------------------------------------
export function applyFilter(filterName) {
  currentFilter = filterName || "all";
  if (!lastCalculatedResults || !lastCalculatedResults.results) return;

  const results = lastCalculatedResults.results;
  const kpiCards = document.querySelectorAll(".bulk-kpi-card");
  let matchCount = 0;

  document.querySelectorAll(".bulk-filter-btn").forEach(btn => {
    if (btn.dataset.filter === currentFilter) btn.classList.add("active");
    else btn.classList.remove("active");
  });

  results.forEach((res, i) => {
    let matches = true;
    if (currentFilter === "score21") {
      matches = res.score >= 21;
    } else if (currentFilter === "kujaClean") {
      matches = !res.candidate.kujaInfo.hasDosha || res.kujaVerdict.includes("Cancel") || res.kujaVerdict.includes("Neutral") || res.kujaVerdict.includes("Clean") || res.kujaVerdict.includes("Samyam");
    } else if (currentFilter === "nadiClean") {
      const k = res.match.kutas.find(x => x.id === "nadi");
      matches = k ? k.obtained > 0 : false;
    } else if (currentFilter === "rajjuClean") {
      matches = !res.rajju.hasDosha;
    } else if (currentFilter === "papaSama") {
      matches = res.papa.verdict.includes("Sama");
    }

    if (matches) matchCount++;

    // Update KPI Card
    if (kpiCards[i]) {
      kpiCards[i].style.display = matches ? "flex" : "none";
    }

    // Update Matrix Table Column
    const ths = document.querySelectorAll("#matrixTableHead th.col-candidate");
    if (ths[i]) ths[i].style.display = matches ? "" : "none";

    const rows = document.querySelectorAll("#matrixTableBody tr");
    rows.forEach(tr => {
      if (tr.classList.contains("matrix-section-row")) {
        const td = tr.querySelector("td");
        if (td) td.colSpan = matchCount + 2;
      } else {
        const tds = tr.querySelectorAll("td.col-candidate");
        if (tds[i]) tds[i].style.display = matches ? "" : "none";
      }
    });
  });

  const filterCountText = document.getElementById("bulkFilterCountText");
  const filterCountAll = document.getElementById("filterCountAll");
  if (filterCountAll) filterCountAll.textContent = results.length;
  if (filterCountText) {
    if (currentFilter === "all") {
      filterCountText.textContent = `Showing all ${results.length} candidates`;
    } else {
      filterCountText.textContent = `Filtered: ${matchCount} of ${results.length} matching`;
    }
  }
}

// -------------------------------------------------------------------------
// WhatsApp Summary Generation
// -------------------------------------------------------------------------
export function generateWhatsAppSummary(primaryData, results) {
  if (!primaryData || !results || results.length === 0) return "";
  const sorted = [...results].sort((a, b) => b.score - a.score);
  const pAge = calculateAge(primaryData.dateStr);
  const pRoleName = primaryRole === 'bride' ? 'Bride' : 'Groom';
  const pIcon = primaryRole === 'bride' ? '👧' : '👦';
  const pAgeTag = pAge !== null ? `(${pAge})` : '';

  let text = `🕉️ *e-JATAKA VIVAHA MELANA REPORT*\n`;
  text += `━━━━━━━━━━━━━━━━━━━━━━━\n`;
  text += `👤 *Primary Reference (${pIcon} ${pRoleName}${pAgeTag}):*\n`;
  text += `• *Name:* ${primaryData.name}\n`;
  text += `• *Birth:* ${formatShortDateTimePlace(primaryData.dateStr, primaryData.timeStr, primaryData.cityName)}\n`;
  text += `• *Star:* ${primaryData.nakName} (${primaryData.pada}) • ${primaryData.rasiName} (Lagna: ${primaryData.lagnaName})\n`;
  text += `• *Kuja Status:* ${primaryData.kujaInfo.hasDosha ? 'Dosha Present' : 'Clean'}\n`;
  text += `━━━━━━━━━━━━━━━━━━━━━━━\n`;
  text += `🏆 *COMPARATIVE CANDIDATE RANKINGS:*\n\n`;

  const medals = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣"];

  sorted.forEach((res, idx) => {
    const medal = medals[idx] || `${idx + 1}️⃣`;
    const scoreStr = res.score % 1 === 0 ? res.score : res.score.toFixed(1);
    const cAge = calculateAge(res.candidate.dateStr);
    const cRoleName = primaryRole === 'bride' ? 'Groom' : 'Bride';
    const cIcon = primaryRole === 'bride' ? '👦' : '👧';
    const cAgeTag = cAge !== null ? `(${cAge})` : '';
    let grade = res.score >= 28 ? "Uttama (Excellent)" : (res.score >= 18 ? "Madhyama (Acceptable)" : "Adhama (Low Score)");
    text += `${medal} *#${idx + 1} ${res.candidate.name} (${cIcon} ${cRoleName}${cAgeTag})*\n`;
    text += `   ⭐ Score: *${scoreStr}/36* (${res.pct}%) — ${grade}\n`;
    text += `   📅 ${formatShortDateTimePlace(res.candidate.dateStr, res.candidate.timeStr, res.candidate.cityName)}\n`;
    text += `   ✨ Star: ${res.candidate.nakName} (${res.candidate.pada}) • ${res.candidate.rasiName}\n`;
    text += `   🛡️ Kuja: ${res.kujaVerdict} | 🎗️ Rajju: ${res.rajju.verdict}\n`;
    text += `   🌟 Mahendra: ${res.mahendra.verdict} | 🚫 Vedha: ${res.vedha.verdict}\n`;
    text += `   ⚖️ Papa: ${res.papa.verdict} | ⏳ Sandhi: ${res.dashaSandhi.verdict}\n`;
    if (res.userNotes) {
      text += `   📝 Note: ${res.userNotes}\n`;
    }
    text += `\n`;
  });

  text += `━━━━━━━━━━━━━━━━━━━━━━━\n`;
  text += `✨ Classical Vedic Ashtakuta & Dasa Kuta Compatibility Assessment.\n`;
  return text;
}

// -------------------------------------------------------------------------
// Export Comparative Matrix to CSV (Including Primary Native Details)
// -------------------------------------------------------------------------
export function exportMatrixToCsv(primaryData, results) {
  if (!primaryData || !results || results.length === 0) return;
  const sorted = [...results].sort((a, b) => b.score - a.score);

  const primaryRoleLabel = primaryRole === 'bride' ? 'Bride (Girl)' : 'Groom (Boy)';
  const kujaStatus = primaryData.kujaInfo?.hasDosha ? 'Dosha Present' : 'Clean';
  const papaTotal = primaryData.papaPoints ? `${primaryData.papaPoints.total} pts (L:${primaryData.papaPoints.fromLagna} M:${primaryData.papaPoints.fromMoon} V:${primaryData.papaPoints.fromVenus})` : '--';

  const metadataRows = [
    `"e-JATAKA VIVAHA MELANA COMPARATIVE MATRIX REPORT"`,
    `"PRIMARY REFERENCE NATIVE:","${primaryData.name.replace(/"/g, '""')}","ROLE:","${primaryRoleLabel}"`,
    `"Birth Details:","${primaryData.dateStr} (${primaryData.timeStr})","Place:","${primaryData.cityName || primaryData.cityKey}"`,
    `"Planetary Positions:","${primaryData.nakName} (Pada ${primaryData.pada})","Rasi:","${primaryData.rasiName} (Lord: ${primaryData.rasiLord})","Lagna:","${primaryData.lagnaName}"`,
    `"Key Astrological Factors:","Kuja Dosha: ${kujaStatus}","Rajju: ${primaryData.rajjuName}","Papa Points: ${papaTotal}"`,
    `"Active Vimshottari Dasha:","${(primaryData.dashaInfo?.str || '--').replace(/"/g, '""')}"`,
    `""`
  ];

  const headers = [
    "Rank", "Candidate Name", "Score (out of 36)", "Percentage", "Grade",
    "Birth Date", "Birth Time", "City", "Nakshatra", "Pada", "Rasi", "Lagna",
    "Kuja Dosha", "Rajju Kuta", "Stree Deergha", "Mahendra Kuta", "Vedha Kuta",
    "Papa Samyam", "Dasha Sandhi", "Amsha Maitri", "Amsha Nadi", "Astrologer Notes"
  ];

  const rows = sorted.map((res, idx) => {
    let grade = res.score >= 28 ? "Uttama" : (res.score >= 18 ? "Madhyama" : "Adhama");
    return [
      idx + 1,
      `"${res.candidate.name.replace(/"/g, '""')}"`,
      res.score,
      `${res.pct}%`,
      grade,
      res.candidate.dateStr,
      res.candidate.timeStr,
      res.candidate.cityName,
      res.candidate.nakName,
      res.candidate.pada,
      res.candidate.rasiName,
      res.candidate.lagnaName,
      `"${res.kujaVerdict}"`,
      `"${res.rajju.verdict}"`,
      `"${res.streeDeergha.grade}"`,
      `"${res.mahendra.verdict}"`,
      `"${res.vedha.verdict}"`,
      `"${res.papa.verdict}"`,
      `"${res.dashaSandhi.verdict}"`,
      `"${res.d9Maitri.pts}/5 (${res.d9Maitri.remark})"`,
      `"${res.candidate.amshaNadi}"`,
      `"${(res.userNotes || "").replace(/"/g, '""')}"`
    ];
  });

  const csvContent = "\uFEFF" + [...metadataRows, headers.join(","), ...rows.map(r => r.join(","))].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `Vivaha_Melana_Comparison_${primaryData.name.replace(/\s+/g, '_')}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast("✓ CSV Matrix exported with Primary Native details!");
}

// -------------------------------------------------------------------------
// CSV Import Modal Handlers
// -------------------------------------------------------------------------
export function initCsvModal() {
  const modal = document.getElementById("csvImportModal");
  const btnOpen = document.getElementById("btnOpenCsvModal");
  const btnClose = document.getElementById("btnCloseCsvModal");
  const btnCancel = document.getElementById("btnCancelCsvImport");
  const btnProcess = document.getElementById("btnProcessCsvImport");
  const fileInput = document.getElementById("csvFileInput");
  const pasteArea = document.getElementById("csvPasteArea");
  const btnSample = document.getElementById("btnDownloadSampleCsv");

  if (btnOpen) btnOpen.onclick = () => { if (modal) modal.style.display = "flex"; };
  const close = () => { if (modal) modal.style.display = "none"; };
  if (btnClose) btnClose.onclick = close;
  if (btnCancel) btnCancel.onclick = close;

  if (btnSample) {
    btnSample.onclick = () => {
      const sample = "Name,Date,Time,City\r\nGroom 1,1995-05-15,06:30,hyderabad\r\nGroom 2,1994-11-22,14:20,visakhapatnam\r\nGroom 3,1996-02-10,09:45,vijayawada";
      const blob = new Blob([sample], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Sample_Candidates.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };
  }

  if (fileInput) {
    fileInput.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (re) => {
        if (pasteArea) pasteArea.value = re.target.result;
      };
      reader.readAsText(file);
    };
  }

  if (btnProcess) {
    btnProcess.onclick = () => {
      const text = pasteArea?.value || "";
      if (!text.trim()) {
        alert("Please paste CSV data or choose a file.");
        return;
      }
      const lines = text.trim().split(/\r?\n/);
      let count = 0;
      lines.forEach((line, idx) => {
        if (!line.trim()) return;
        const parts = line.split(",").map(p => p.trim().replace(/^["']|["']$/g, ""));
        if (idx === 0 && (parts[0].toLowerCase() === "name" || parts[1]?.toLowerCase() === "date")) return;
        const name = parts[0] || `Candidate ${nextCandidateId}`;
        const date = parts[1] || "1995-01-01";
        let time = parts[2] || "12:00:00";
        if (time.length === 5) time += ":00";
        let city = (parts[3] || "hyderabad").toLowerCase();
        if (!CITIES[city]) {
          const matchKey = Object.keys(CITIES).find(k => k.toLowerCase() === city || CITIES[k].name.toLowerCase() === city);
          city = matchKey || "hyderabad";
        }
        candidates.push({
          id: nextCandidateId++,
          name,
          date,
          time,
          city,
          notes: ""
        });
        count++;
      });

      if (count > 0) {
        renderCandidateCards();
        close();
        executeBulkMatch();
        showToast(`✓ Successfully imported ${count} candidates from CSV!`);
      } else {
        alert("No valid candidate rows found. Please check CSV format.");
      }
    };
  }
}

// -------------------------------------------------------------------------
// Match Session Handlers (Save / Load via LocalStorage)
// -------------------------------------------------------------------------
export function initSessionHandlers() {
  const btnSave = document.getElementById("btnSaveSession");
  const btnOpen = document.getElementById("btnOpenSessionsModal");
  const modal = document.getElementById("sessionModal");
  const btnClose = document.getElementById("btnCloseSessionModal");

  const close = () => { if (modal) modal.style.display = "none"; };
  if (btnClose) btnClose.onclick = close;

  if (btnSave) {
    btnSave.onclick = () => {
      const pName = document.getElementById("primaryName")?.value || "Primary";
      const defaultName = `${pName} (${primaryRole === 'bride' ? 'Bride' : 'Groom'}) - ${new Date().toLocaleDateString()}`;
      const sessionName = prompt("Enter a name for this matching session:", defaultName);
      if (!sessionName || !sessionName.trim()) return;

      const sessions = JSON.parse(localStorage.getItem("EJATAKA_BULK_SESSIONS") || "[]");
      const newSession = {
        id: "sess_" + Date.now(),
        name: sessionName.trim(),
        createdAt: Date.now(),
        primaryRole,
        primaryForm: {
          name: document.getElementById("primaryName")?.value || "",
          date: document.getElementById("primaryDate")?.value || "",
          time: document.getElementById("primaryTime")?.value || "",
          city: document.getElementById("primaryCityInput")?.value || "Vijayawada",
          location: primaryLocation
        },
        candidates: JSON.parse(JSON.stringify(candidates))
      };
      sessions.unshift(newSession);
      localStorage.setItem("EJATAKA_BULK_SESSIONS", JSON.stringify(sessions));
      showToast(`✓ Session "${sessionName.trim()}" saved successfully!`);
    };
  }

  if (btnOpen) {
    btnOpen.onclick = () => {
      renderSavedSessionsList();
      if (modal) modal.style.display = "flex";
    };
  }
}

function renderSavedSessionsList() {
  const listEl = document.getElementById("savedSessionsList");
  if (!listEl) return;
  listEl.innerHTML = "";

  const sessions = JSON.parse(localStorage.getItem("EJATAKA_BULK_SESSIONS") || "[]");
  if (sessions.length === 0) {
    listEl.innerHTML = `<div style="color:var(--text-muted); font-size:0.82rem; text-align:center; padding:16px 0;">No saved sessions found. Click '💾 Save' to save current session.</div>`;
    return;
  }

  sessions.forEach(sess => {
    const item = document.createElement("div");
    item.style.cssText = "display: flex; justify-content: space-between; align-items: center; background: var(--bg-surface-subtle); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 8px 12px;";
    const dateStr = new Date(sess.createdAt).toLocaleDateString();
    item.innerHTML = `
      <div>
        <strong style="font-size: 0.86rem; color: var(--text-main); display: block;">${sess.name}</strong>
        <span style="font-size: 0.72rem; color: var(--text-muted);">Saved: ${dateStr} • ${sess.candidates?.length || 0} Candidates • Role: ${sess.primaryRole || 'bride'}</span>
      </div>
      <div style="display: flex; gap: 6px;">
        <button type="button" class="btn btn-sm btn-primary btn-load-sess" data-id="${sess.id}" style="font-size: 0.73rem; padding: 3px 8px;">Load</button>
        <button type="button" class="btn btn-sm btn-secondary btn-del-sess" data-id="${sess.id}" style="font-size: 0.73rem; padding: 3px 6px; color: #dc2626;">🗑️</button>
      </div>
    `;
    listEl.appendChild(item);
  });

  listEl.querySelectorAll(".btn-load-sess").forEach(btn => {
    btn.onclick = (e) => {
      const id = e.currentTarget.dataset.id;
      const sessions = JSON.parse(localStorage.getItem("EJATAKA_BULK_SESSIONS") || "[]");
      const sess = sessions.find(s => s.id === id);
      if (sess) {
        if (sess.primaryRole) setPrimaryRole(sess.primaryRole);
        if (sess.primaryForm) {
          const nameEl = document.getElementById("primaryName");
          const dateEl = document.getElementById("primaryDate");
          const timeEl = document.getElementById("primaryTime");
          const cityEl = document.getElementById("primaryCityInput");
          if (nameEl) nameEl.value = sess.primaryForm.name || "";
          if (dateEl) dateEl.value = sess.primaryForm.date || "";
          if (timeEl) timeEl.value = sess.primaryForm.time || "";
          if (sess.primaryForm.location && sess.primaryForm.location.lat !== undefined) {
            primaryLocation = { ...sess.primaryForm.location };
            if (cityEl) cityEl.value = primaryLocation.name || "Vijayawada";
          } else if (sess.primaryForm.city) {
            const found = Object.values(CITIES).find(c => c.name.toLowerCase() === sess.primaryForm.city.toLowerCase() || c.key === sess.primaryForm.city);
            if (found) primaryLocation = { ...found };
            if (cityEl) cityEl.value = sess.primaryForm.city;
          }
        }
        if (sess.candidates) {
          candidates = JSON.parse(JSON.stringify(sess.candidates));
          nextCandidateId = Math.max(...candidates.map(c => c.id), 0) + 1;
          renderCandidateCards();
        }
        const modal = document.getElementById("sessionModal");
        if (modal) modal.style.display = "none";
        executeBulkMatch();
        showToast(`✓ Session "${sess.name}" loaded successfully!`);
      }
    };
  });

  listEl.querySelectorAll(".btn-del-sess").forEach(btn => {
    btn.onclick = (e) => {
      const id = e.currentTarget.dataset.id;
      if (!confirm("Are you sure you want to delete this saved session?")) return;
      let sessions = JSON.parse(localStorage.getItem("EJATAKA_BULK_SESSIONS") || "[]");
      sessions = sessions.filter(s => s.id !== id);
      localStorage.setItem("EJATAKA_BULK_SESSIONS", JSON.stringify(sessions));
      renderSavedSessionsList();
      showToast("Session deleted.");
    };
  });
}

// -------------------------------------------------------------------------
// Reset Bulk View
// -------------------------------------------------------------------------
function resetBulkView() {
  primaryLocation = { ...CITIES.vijayawada };
  document.getElementById("primaryName").value = "Bride";
  document.getElementById("primaryDate").value = "1998-08-20";
  document.getElementById("primaryTime").value = "10:15:00";
  if (document.getElementById("primaryCityInput")) document.getElementById("primaryCityInput").value = "Vijayawada";
  document.getElementById("primarySavedProfileSelect").value = "";

  candidates = [
    { id: 1, name: "Groom 1", date: "1995-05-15", time: "06:30:00", city: "hyderabad", location: { ...CITIES.hyderabad }, notes: "" },
    { id: 2, name: "Groom 2", date: "1994-11-22", time: "14:20:00", city: "visakhapatnam", location: { ...CITIES.visakhapatnam }, notes: "" },
    { id: 3, name: "Groom 3", date: "1996-02-10", time: "09:45:00", city: "vijayawada", location: { ...CITIES.vijayawada }, notes: "" }
  ];
  nextCandidateId = 4;

  setPrimaryRole("bride");
}

// -------------------------------------------------------------------------
// Initialization
// -------------------------------------------------------------------------
function initBulkMatchView() {
  // Setup Primary City Location Search
  const pCityInput = document.getElementById("primaryCityInput");
  const pCityDropdown = document.getElementById("primaryCityDropdown");
  if (pCityInput && pCityDropdown) {
    setupLocationSearch(pCityInput, pCityDropdown, (loc) => {
      primaryLocation = loc;
      runBulkMatchCalculations();
    });
  }

  // Populate Primary Saved Profile dropdown
  const pSavedSel = document.getElementById("primarySavedProfileSelect");
  populateProfileDropdown(pSavedSel, "female");

  pSavedSel?.addEventListener("change", (e) => {
    const val = e.target.value;
    if (val === "") return;
    const profiles = getSavedProfiles();
    const p = profiles[parseInt(val, 10)];
    if (!p) return;

    document.getElementById("primaryName").value = p.name || "";
    document.getElementById("primaryDate").value = p.dateStr || "";
    document.getElementById("primaryTime").value = p.timeStr || "12:00:00";
    const pCityEl = document.getElementById("primaryCityInput");
    if (p.location && p.location.lat !== undefined) {
      primaryLocation = { ...p.location };
      if (pCityEl) pCityEl.value = p.location.name || p.location.label || "";
    } else if (p.cityKey && CITIES[p.cityKey]) {
      primaryLocation = { ...CITIES[p.cityKey] };
      if (pCityEl) pCityEl.value = CITIES[p.cityKey].name;
    } else if (p.cityName) {
      const found = Object.keys(CITIES).find(k => k.toLowerCase() === p.cityName.toLowerCase() || CITIES[k].name.toLowerCase() === p.cityName.toLowerCase());
      if (found) primaryLocation = { ...CITIES[found] };
      if (pCityEl) pCityEl.value = p.cityName;
    }

    runBulkMatchCalculations();
  });

  // Role buttons
  document.getElementById("btnRoleBride")?.addEventListener("click", () => setPrimaryRole("bride"));
  document.getElementById("btnRoleGroom")?.addEventListener("click", () => setPrimaryRole("groom"));

  // Primary input change listeners
  ["primaryName", "primaryDate", "primaryTime", "primaryCityInput"].forEach(id => {
    const el = document.getElementById(id);
    el?.addEventListener("change", runBulkMatchCalculations);
    el?.addEventListener("input", () => {
      if (id === "primaryName") runBulkMatchCalculations();
    });
  });

  // Add Candidate buttons
  document.getElementById("btnAddCandidateBtn")?.addEventListener("click", addNewCandidate);
  document.getElementById("btnAddCandidateBtnTop")?.addEventListener("click", addNewCandidate);
  document.getElementById("btnAddCandidateBottom")?.addEventListener("click", addNewCandidate);

  // Calculate All
  document.getElementById("btnBulkCalculate")?.addEventListener("click", runBulkMatchCalculations);

  // Reset
  document.getElementById("btnBulkReset")?.addEventListener("click", resetBulkView);

  // Sort by Score
  document.getElementById("btnSortByScore")?.addEventListener("click", sortCandidatesByScore);

  // Export to CSV & WhatsApp Summary
  document.getElementById("btnExportCsv")?.addEventListener("click", () => {
    if (lastCalculatedResults) {
      exportMatrixToCsv(lastCalculatedResults.primaryData, lastCalculatedResults.results);
    } else {
      showToast("Please calculate matches first.");
    }
  });

  document.getElementById("btnShareWhatsApp")?.addEventListener("click", () => {
    if (lastCalculatedResults) {
      const text = generateWhatsAppSummary(lastCalculatedResults.primaryData, lastCalculatedResults.results);
      if (text) {
        navigator.clipboard.writeText(text).then(() => {
          showToast("✓ WhatsApp Comparison Summary copied to clipboard!");
        }).catch(() => {
          showToast("Failed to copy. Please check clipboard permissions.");
        });
      }
    } else {
      showToast("Please calculate matches first.");
    }
  });

  // Smart Filter Bar Listeners
  document.querySelectorAll(".bulk-filter-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const f = e.currentTarget.dataset.filter;
      applyFilter(f);
    });
  });

  // Print buttons
  document.getElementById("btnPrintBulkSheet")?.addEventListener("click", () => window.print());
  document.getElementById("btnPrintMatrixBtn")?.addEventListener("click", () => window.print());

  // Initialize CSV Modal & Session Handlers
  initCsvModal();
  initSessionHandlers();

  // Render initial candidates and run initial calculation
  renderCandidateCards();
  runBulkMatchCalculations();
}

// Self Initialization
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initSidebarToggle();
    initSettingsModal();
    loadSettings();
    initD1ChartModal();
    initChartTooltips();
    initBulkMatchView();
  });
}
