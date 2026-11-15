// =========================================================================
// e-JATAKA Astro Suite - Panchanga View Controller
// =========================================================================

import * as panchangam from "panchangam";

import {
  CITIES,
  RASIS,
  PLANET_ABBR,
  PLANET_SHORT_NAMES,
  NAKSHATRAS,
  SAMVATSARAS,
  TELUGU_TITHIS,
  TELUGU_NAKSHATRAS,
  TELUGU_YOGAS,
  TELUGU_KARANAS,
  TELUGU_VARAS
} from "./constants.js";


import {
  formatDMS,
  formatShortDeg,
  getNakshatraInfo,
  calculateHoroscope,
  formatTime12
} from "./calculations.js";

import {
  evaluateAllSections,
  renderMuhurthaRightColumn
} from "./muhurtha_doshas.js";

import {
  MUHURTHA_EVENTS,
  evaluateEventBhavaShuddhi,
  evaluateDoshaApavadas,
  calculateMuhurthaPurityScore,
  renderEventShuddhiAndApavadas,
  renderMuhurthaPatrika,
  scanAuspiciousWindows,
  renderFinderResults,
  renderNatalAlignmentCard
} from "./muhurtha_events.js";

import {
  renderSouthGrid,
  initChartTooltips
} from "./charts.js";

import {
  initTheme,
  initSidebarToggle,
  initSettingsModal,
  loadSettings,
  saveSettings,
  appSettings,
  STORAGE_KEY,
  SETTINGS_KEY,
  getIstTimestamp,
  getIstDateString,
  getPanchangaLimbFilters
} from "./common.js";


// Initialize Theme
initTheme();

// Initialize Settings Modal
initSettingsModal();

// =========================================================================
// Panchangam Table Column Display Settings (Show/Hide)
// =========================================================================
const PANCHANG_COLUMN_KEYS = [
  "date", "vaara", "yearName", "ayana", "rutu", "masa", "paksaTithi", "tithiEndTime",
  "nakshatra", "nakshatraEndTime", "yoga", "yogaEndTime", "karana",
  "karanaEndTime", "sunrise", "sunset", "remarks"
];
const PANCHANG_DISPLAY_STORAGE_KEY = "ejataka_panchang_display_columns";

function getPanchangColumnVisibility() {
  try {
    const saved = JSON.parse(localStorage.getItem(PANCHANG_DISPLAY_STORAGE_KEY));
    if (saved && typeof saved === "object") {
      const result = {};
      PANCHANG_COLUMN_KEYS.forEach(k => {
        result[k] = saved[k] !== undefined ? Boolean(saved[k]) : true;
      });
      return result;
    }
  } catch (_) { }
  const defaultCols = {};
  PANCHANG_COLUMN_KEYS.forEach(k => { defaultCols[k] = true; });
  return defaultCols;
}

function savePanchangColumnVisibility(visibilityMap) {
  try {
    localStorage.setItem(PANCHANG_DISPLAY_STORAGE_KEY, JSON.stringify(visibilityMap));
  } catch (_) { }
}

function applyPanchangColumnVisibility(visibilityMap) {
  let styleEl = document.getElementById("panchangColumnVisibilityStyle");
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "panchangColumnVisibilityStyle";
    document.head.appendChild(styleEl);
  }
  const hiddenKeys = PANCHANG_COLUMN_KEYS.filter(k => visibilityMap[k] === false);
  if (hiddenKeys.length === 0) {
    styleEl.textContent = "";
    return;
  }
  const rules = hiddenKeys.map(k => `#panchangRangeTable th[data-col="${k}"], #panchangRangeTable td[data-col="${k}"] { display: none !important; }`);
  styleEl.textContent = rules.join("\n");
}

function syncPanchangDisplayCheckboxes(visibilityMap) {
  const map = visibilityMap || getPanchangColumnVisibility();
  PANCHANG_COLUMN_KEYS.forEach(k => {
    const chk = document.querySelector(`.panchang-col-toggle-checkbox[data-col="${k}"]`);
    if (chk) {
      chk.checked = map[k] !== false;
      const card = chk.closest(".column-toggle-card");
      if (card) {
        if (chk.checked) {
          card.classList.remove("col-unchecked");
        } else {
          card.classList.add("col-unchecked");
        }
      }
    }
  });
}

function getPanchangExportColumns() {
  const vis = getPanchangColumnVisibility();
  const allDefs = [
    { key: "date", header: "Date", getVal: r => `"${r.date}"` },
    { key: "vaara", header: "Vaara", getVal: r => `"${r.vaara}"` },
    { key: "yearName", header: "Year Name", getVal: r => `"${r.samvatName}"` },
    { key: "ayana", header: "Aayana", getVal: r => `"${r.ayana}"` },
    { key: "rutu", header: "Rutu", getVal: r => `"${r.rutu}"` },
    { key: "masa", header: "Masa", getVal: r => `"${r.masa}"` },
    { key: "paksaTithi", header: "Paksa-Tithi", getVal: r => `"${r.paksaTithi}"` },
    { key: "tithiEndTime", header: "TithiEndTime", getVal: r => `"${r.tithiEndTime}"` },
    { key: "nakshatra", header: "Nakshatra", getVal: r => `"${r.nakshatra}"` },
    { key: "nakshatraEndTime", header: "Nakshatra EndTime", getVal: r => `"${r.nakshatraEndTime}"` },
    { key: "yoga", header: "Yoga", getVal: r => `"${r.yoga}"` },
    { key: "yogaEndTime", header: "YogaEndTime", getVal: r => `"${r.yogaEndTime}"` },
    { key: "karana", header: "Karana", getVal: r => `"${r.karana}"` },
    { key: "karanaEndTime", header: "Karana EndTime", getVal: r => `"${r.karanaEndTime}"` },
    { key: "sunrise", header: "Sun Rise", getVal: r => `"${r.sunrise}"` },
    { key: "sunset", header: "Sun Set", getVal: r => `"${r.sunset}"` },
    { key: "remarks", header: "Remarks", getVal: r => `"${r.remark || '-'}"` }
  ];
  const filtered = allDefs.filter(d => vis[d.key] !== false);
  return filtered.length > 0 ? filtered : allDefs;
}

function initPanchangDisplaySettings() {
  const currentVis = getPanchangColumnVisibility();
  applyPanchangColumnVisibility(currentVis);
  syncPanchangDisplayCheckboxes(currentVis);

  const btnSettings = document.getElementById("btnSettings");
  btnSettings?.addEventListener("click", () => {
    syncPanchangDisplayCheckboxes(getPanchangColumnVisibility());
  });

  document.querySelectorAll(".panchang-col-toggle-checkbox").forEach(chk => {
    chk.addEventListener("change", () => {
      const card = chk.closest(".column-toggle-card");
      if (card) {
        if (chk.checked) card.classList.remove("col-unchecked");
        else card.classList.add("col-unchecked");
      }
    });
  });

  document.getElementById("btnDisplaySelectAll")?.addEventListener("click", () => {
    PANCHANG_COLUMN_KEYS.forEach(k => {
      const chk = document.querySelector(`.panchang-col-toggle-checkbox[data-col="${k}"]`);
      if (chk) {
        chk.checked = true;
        chk.closest(".column-toggle-card")?.classList.remove("col-unchecked");
      }
    });
  });

  document.getElementById("btnDisplayEssential")?.addEventListener("click", () => {
    const essential = new Set(["date", "paksaTithi", "tithiEndTime", "vaara", "nakshatra", "nakshatraEndTime", "sunrise", "sunset", "remarks"]);
    PANCHANG_COLUMN_KEYS.forEach(k => {
      const chk = document.querySelector(`.panchang-col-toggle-checkbox[data-col="${k}"]`);
      if (chk) {
        chk.checked = essential.has(k);
        if (chk.checked) chk.closest(".column-toggle-card")?.classList.remove("col-unchecked");
        else chk.closest(".column-toggle-card")?.classList.add("col-unchecked");
      }
    });
  });

  document.getElementById("btnDisplayResetDefault")?.addEventListener("click", () => {
    PANCHANG_COLUMN_KEYS.forEach(k => {
      const chk = document.querySelector(`.panchang-col-toggle-checkbox[data-col="${k}"]`);
      if (chk) {
        chk.checked = true;
        chk.closest(".column-toggle-card")?.classList.remove("col-unchecked");
      }
    });
  });

  const btnSaveSettings = document.getElementById("btnSaveSettings");
  btnSaveSettings?.addEventListener("click", () => {
    const newVis = {};
    let anyChecked = false;
    PANCHANG_COLUMN_KEYS.forEach(k => {
      const chk = document.querySelector(`.panchang-col-toggle-checkbox[data-col="${k}"]`);
      const isChecked = chk ? chk.checked : true;
      newVis[k] = isChecked;
      if (isChecked) anyChecked = true;
    });

    if (!anyChecked) {
      alert("Please keep at least one column selected to display in the table.");
      return;
    }

    savePanchangColumnVisibility(newVis);
    applyPanchangColumnVisibility(newVis);
  });
}

// Initialize Panchang column display preferences
initPanchangDisplaySettings();

// Tooltip positioning
let tooltipEl = document.getElementById("chartTooltip");

// Panchang Range and Date Navigation Helpers
let currentPanchangTableRows = [];
let currentPanchangCalc = null;
let activePanchangStartDate = null;
let activePanchangEndDate = null;

function setPanchangDateRange(daysCount) {
  const sInput = document.getElementById("panchangStartDate");
  const eInput = document.getElementById("panchangEndDate");
  if (!sInput || !eInput) return;
  const now = new Date();
  const sy = now.getFullYear();
  const sm = String(now.getMonth() + 1).padStart(2, "0");
  const sd = String(now.getDate()).padStart(2, "0");
  sInput.value = `${sy}-${sm}-${sd}`;

  const endD = new Date(now);
  endD.setDate(endD.getDate() + (daysCount - 1));
  const ey = endD.getFullYear();
  const em = String(endD.getMonth() + 1).padStart(2, "0");
  const ed = String(endD.getDate()).padStart(2, "0");
  eInput.value = `${ey}-${em}-${ed}`;

  activePanchangStartDate = sInput.value;
  activePanchangEndDate = eInput.value;

  generatePanchangRangeTable(activePanchangStartDate, activePanchangEndDate);
}

function stepPanchangDateRange(direction, step) {
  const sInput = document.getElementById("panchangStartDate");
  const eInput = document.getElementById("panchangEndDate");
  if (!sInput || !eInput) return;

  if (!activePanchangStartDate) activePanchangStartDate = sInput.value;
  if (!activePanchangEndDate) activePanchangEndDate = eInput.value;

  let sDate = activePanchangStartDate ? new Date(activePanchangStartDate + "T00:00:00") : new Date();
  let eDate = activePanchangEndDate ? new Date(activePanchangEndDate + "T00:00:00") : new Date();
  if (isNaN(sDate.getTime())) sDate = new Date();
  if (isNaN(eDate.getTime())) eDate = new Date();

  switch (step) {
    case "1d":
      sDate.setDate(sDate.getDate() + direction * 1);
      eDate.setDate(eDate.getDate() + direction * 1);
      break;
    case "1M":
      sDate.setMonth(sDate.getMonth() + direction * 1);
      eDate.setMonth(eDate.getMonth() + direction * 1);
      break;
    case "1y":
      sDate.setFullYear(sDate.getFullYear() + direction * 1);
      eDate.setFullYear(eDate.getFullYear() + direction * 1);
      break;
    case "10y":
      sDate.setFullYear(sDate.getFullYear() + direction * 10);
      eDate.setFullYear(eDate.getFullYear() + direction * 10);
      break;
    default:
      sDate.setDate(sDate.getDate() + direction * 1);
      eDate.setDate(eDate.getDate() + direction * 1);
      break;
  }

  const sy = sDate.getFullYear(), sm = String(sDate.getMonth() + 1).padStart(2, "0"), sd = String(sDate.getDate()).padStart(2, "0");
  const ey = eDate.getFullYear(), em = String(eDate.getMonth() + 1).padStart(2, "0"), ed = String(eDate.getDate()).padStart(2, "0");
  activePanchangStartDate = `${sy}-${sm}-${sd}`;
  activePanchangEndDate = `${ey}-${em}-${ed}`;

  // CRITICAL: We NEVER overwrite sInput.value or eInput.value during time navigation!
  // The user's input panel data remains pure and unmodified.

  generatePanchangRangeTable(activePanchangStartDate, activePanchangEndDate);

  const muhuratPane = document.getElementById("ptab-muhurats");
  if (muhuratPane && muhuratPane.classList.contains("active")) {
    syncMuhuratTabUI();
    const dateSelect = document.getElementById("muhuratDateSelect");
    if (dateSelect && dateSelect.options.length > 0) {
      dateSelect.selectedIndex = direction > 0 ? 0 : dateSelect.options.length - 1;
      dateSelect.dispatchEvent(new Event("change"));
    }
  }
}

function stepPanchangTime(direction) {
  const stepSelect = document.getElementById("panchangTimeTravelStep");
  const step = stepSelect ? stepSelect.value : "1d";

  const muhuratPane = document.getElementById("ptab-muhurats");
  const isMuhuratActive = muhuratPane && muhuratPane.classList.contains("active");
  const dateSelect = document.getElementById("muhuratDateSelect");

  if (step === "1m" || step === "10m" || step === "1h") {
    if (!isMuhuratActive) {
      const muhuratTabBtn = document.querySelector("#panchangTabsNav button[data-tab='ptab-muhurats']");
      if (muhuratTabBtn) muhuratTabBtn.click();
    }

    if (!currentMuhuratProfileRecords || currentMuhuratProfileRecords.length === 0) {
      syncMuhuratTabUI();
    }

    let selectedDate = dateSelect ? dateSelect.value : null;
    let row = currentMuhuratProfileRecords ? currentMuhuratProfileRecords.find(r => r.date === selectedDate) : null;
    if (!row && currentMuhuratProfileRecords && currentMuhuratProfileRecords.length > 0) {
      row = currentMuhuratProfileRecords[0];
      selectedDate = row.date;
      if (dateSelect) dateSelect.value = selectedDate;
    } else if (!row && currentPanchangTableRows && currentPanchangTableRows.length > 0) {
      row = currentPanchangTableRows.find(r => r.date === selectedDate) || currentPanchangTableRows[0];
      selectedDate = row.date;
      if (dateSelect) dateSelect.value = selectedDate;
    }
    if (!row) return;

    if (!currentMuhuratActiveTime) {
      const now = new Date();
      currentMuhuratActiveTime = { hour: now.getHours(), min: now.getMinutes(), sec: now.getSeconds(), isCustom: true, isLive: true };
    }

    let { hour, min, sec } = currentMuhuratActiveTime;
    let totalMinutes = hour * 60 + min;

    switch (step) {
      case "1m":
        totalMinutes += direction * 1;
        break;
      case "10m":
        totalMinutes += direction * 10;
        break;
      case "1h":
        totalMinutes += direction * 60;
        break;
    }

    if (totalMinutes < 0) {
      totalMinutes = (24 * 60) + (totalMinutes % (24 * 60));
    } else if (totalMinutes >= 24 * 60) {
      totalMinutes = totalMinutes % (24 * 60);
    }

    const newHour = Math.floor(totalMinutes / 60);
    const newMin = totalMinutes % 60;

    currentMuhuratActiveTime = { hour: newHour, min: newMin, sec: 0, isCustom: true, isLive: false };
    renderMuhuratDateDetails(row.date, currentMuhuratActiveTime);
    return;
  }

  // If step is 1d, 1M, 1y, 10y:
  // Ensure we keep an active time (e.g. current time of day) rather than reverting to sunrise
  if (!currentMuhuratActiveTime) {
    const now = new Date();
    currentMuhuratActiveTime = { hour: now.getHours(), min: now.getMinutes(), sec: now.getSeconds(), isCustom: true, isLive: true };
  }

  // In Muhurtams tab, if step is 1d, navigate within current loaded profile dates if available
  if (isMuhuratActive && step === "1d" && dateSelect && dateSelect.options.length > 1) {
    const nextIdx = dateSelect.selectedIndex + direction;
    if (nextIdx >= 0 && nextIdx < dateSelect.options.length) {
      dateSelect.selectedIndex = nextIdx;
      renderMuhuratDateDetails(dateSelect.value, currentMuhuratActiveTime);
      return;
    }
  }

  stepPanchangDateRange(direction, step);
}

// Connect Quick Range Buttons
document.getElementById("btnRangeToday")?.addEventListener("click", () => setPanchangDateRange(1));
document.getElementById("btnRange7Days")?.addEventListener("click", () => setPanchangDateRange(7));
document.getElementById("btnRange15Days")?.addEventListener("click", () => setPanchangDateRange(15));
document.getElementById("btnRange30Days")?.addEventListener("click", () => setPanchangDateRange(30));

// Connect Header Time Travel Stepper Buttons (Minute, 10 min, Hour, Day...Year)
document.getElementById("btnPanchangBackward")?.addEventListener("click", () => stepPanchangTime(-1));
document.getElementById("btnPanchangForward")?.addEventListener("click", () => stepPanchangTime(1));
document.getElementById("btnPanchangToday")?.addEventListener("click", () => {
  const now = new Date();
  currentMuhuratActiveTime = { hour: now.getHours(), min: now.getMinutes(), sec: now.getSeconds(), isCustom: true, isLive: true };

  const sy = now.getFullYear();
  const sm = String(now.getMonth() + 1).padStart(2, "0");
  const sd = String(now.getDate()).padStart(2, "0");
  const todayStr = `${sy}-${sm}-${sd}`;

  let daysSpan = 30;
  const sInput = document.getElementById("panchangStartDate");
  const eInput = document.getElementById("panchangEndDate");
  const baseStart = activePanchangStartDate || sInput?.value;
  const baseEnd = activePanchangEndDate || eInput?.value;
  if (baseStart && baseEnd) {
    const s = new Date(baseStart);
    const e = new Date(baseEnd);
    if (!isNaN(s.getTime()) && !isNaN(e.getTime()) && e >= s) {
      daysSpan = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
    }
  }

  const endD = new Date(now);
  endD.setDate(endD.getDate() + (daysSpan - 1));
  const ey = endD.getFullYear();
  const em = String(endD.getMonth() + 1).padStart(2, "0");
  const ed = String(endD.getDate()).padStart(2, "0");
  const endStr = `${ey}-${em}-${ed}`;

  activePanchangStartDate = todayStr;
  activePanchangEndDate = endStr;

  // DO NOT overwrite sInput.value or eInput.value in the input panel!
  generatePanchangRangeTable(activePanchangStartDate, activePanchangEndDate);

  const muhuratPane = document.getElementById("ptab-muhurats");
  if (muhuratPane && muhuratPane.classList.contains("active")) {
    syncMuhuratTabUI();
  }
});

// Panchang Location Pills (Preset, Search, Manual)
const pPillPreset = document.getElementById("pPillPreset");
const pPillSearch = document.getElementById("pPillSearch");
const pPillManual = document.getElementById("pPillManual");
const pLocPresetMode = document.getElementById("pLocPresetMode");
const pLocSearchMode = document.getElementById("pLocSearchMode");
const pLocManualMode = document.getElementById("pLocManualMode");

function setPanchangLocMode(mode) {
  if (pPillPreset) pPillPreset.classList.toggle("active", mode === "preset");
  if (pPillSearch) pPillSearch.classList.toggle("active", mode === "search");
  if (pPillManual) pPillManual.classList.toggle("active", mode === "manual");

  if (pLocPresetMode) pLocPresetMode.style.display = mode === "preset" ? "block" : "none";
  if (pLocSearchMode) pLocSearchMode.style.display = mode === "search" ? "block" : "none";
  if (pLocManualMode) pLocManualMode.style.display = mode === "manual" ? "block" : "none";
}

pPillPreset?.addEventListener("click", () => setPanchangLocMode("preset"));
pPillSearch?.addEventListener("click", () => setPanchangLocMode("search"));
pPillManual?.addEventListener("click", () => setPanchangLocMode("manual"));

document.getElementById("pPresetCity")?.addEventListener("change", () => {
  generatePanchangRangeTable();
});

document.getElementById("panchangAyanamsha")?.addEventListener("change", () => {
  generatePanchangRangeTable();
});

// Search Map in Panchang
const pCitySearchInput = document.getElementById("pCitySearchInput");
const pSearchResultsDropdown = document.getElementById("pSearchResultsDropdown");
const pSearchStatusMsg = document.getElementById("pSearchStatusMsg");
let pSearchDebounceTimer = null;

if (pCitySearchInput) {
  pCitySearchInput.addEventListener("input", (e) => {
    clearTimeout(pSearchDebounceTimer);
    const query = e.target.value.trim();
    if (query.length < 3) {
      if (pSearchResultsDropdown) pSearchResultsDropdown.style.display = "none";
      if (pSearchStatusMsg) pSearchStatusMsg.textContent = "";
      return;
    }

    if (pSearchStatusMsg) pSearchStatusMsg.textContent = "Searching...";
    pSearchDebounceTimer = setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5&addressdetails=1`;
        const resp = await fetch(url, { headers: { "Accept-Language": "en" } });
        if (!resp.ok) throw new Error("Network error");
        const data = await resp.json();

        if (!data || data.length === 0) {
          if (pSearchStatusMsg) pSearchStatusMsg.textContent = "No locations found";
          if (pSearchResultsDropdown) pSearchResultsDropdown.style.display = "none";
          return;
        }

        pSearchResultsDropdown.innerHTML = "";
        data.forEach(item => {
          const div = document.createElement("div");
          div.className = "search-item";
          div.style.cssText = "padding: 8px 12px; cursor: pointer; border-bottom: 1px solid var(--border-color); font-size: 0.8rem;";
          div.textContent = item.display_name;
          div.addEventListener("click", () => {
            pCitySearchInput.value = item.display_name;
            pSearchResultsDropdown.style.display = "none";
            pSearchStatusMsg.textContent = "Selected: " + item.display_name;

            const lat = parseFloat(item.lat);
            const lon = parseFloat(item.lon);
            const tz = Math.round((lon / 15) * 2) / 2;

            if (document.getElementById("pCustomLat")) document.getElementById("pCustomLat").value = lat.toFixed(4);
            if (document.getElementById("pCustomLon")) document.getElementById("pCustomLon").value = lon.toFixed(4);
            if (document.getElementById("pCustomTz")) document.getElementById("pCustomTz").value = tz;
            if (document.getElementById("pCustomCityName")) document.getElementById("pCustomCityName").value = item.display_name.split(",")[0];

            setPanchangLocMode("manual");
            generatePanchangRangeTable();
          });
          pSearchResultsDropdown.appendChild(div);
        });
        pSearchResultsDropdown.style.display = "block";
        pSearchStatusMsg.textContent = "";
      } catch (err) {
        console.warn("Geocoding notice:", err);
        if (pSearchStatusMsg) pSearchStatusMsg.textContent = "Offline or search unavailable, use Presets";
      }
    }, 400);
  });
}

// Sync from Jataka Form
document.getElementById("btnSyncWithJataka")?.addEventListener("click", () => {
  const bDate = document.getElementById("birthDate")?.value;
  if (bDate) {
    const sInput = document.getElementById("panchangStartDate");
    const eInput = document.getElementById("panchangEndDate");
    if (sInput) sInput.value = bDate;
    if (eInput) {
      const d = new Date(bDate + "T00:00:00");
      d.setDate(d.getDate() + 29);
      const ey = d.getFullYear(), em = String(d.getMonth() + 1).padStart(2, "0"), ed = String(d.getDate()).padStart(2, "0");
      eInput.value = `${ey}-${em}-${ed}`;
    }
  }
  const bPreset = document.getElementById("presetCity")?.value;
  if (bPreset && document.getElementById("pPresetCity")) {
    document.getElementById("pPresetCity").value = bPreset;
    setPanchangLocMode("preset");
  }
  generatePanchangRangeTable();
});

// Panchang Form Submit & Generate Table Button
document.getElementById("panchangForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  activePanchangStartDate = document.getElementById("panchangStartDate")?.value || null;
  activePanchangEndDate = document.getElementById("panchangEndDate")?.value || null;
  generatePanchangRangeTable(activePanchangStartDate, activePanchangEndDate);
});
document.getElementById("btnGeneratePanchangTable")?.addEventListener("click", (e) => {
  e.preventDefault();
  activePanchangStartDate = document.getElementById("panchangStartDate")?.value || null;
  activePanchangEndDate = document.getElementById("panchangEndDate")?.value || null;
  generatePanchangRangeTable(activePanchangStartDate, activePanchangEndDate);
});

// Panchang Internal Sub-Tabs
const panchangTabsNav = document.getElementById("panchangTabsNav");
if (panchangTabsNav) {
  panchangTabsNav.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      panchangTabsNav.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll("#view-panchanga .tab-pane").forEach(p => p.classList.remove("active"));
      btn.classList.add("active");
      const target = document.getElementById(btn.dataset.tab);
      if (target) target.classList.add("active");
      if (btn.dataset.tab === "ptab-muhurats") {
        syncMuhuratTabUI();
      }
    });
  });
}

// Muhurat Card Internal Sub-Sub Tabs (e.g. PAN and MUH)
function switchMuhuratSubTab(targetTabId) {
  const nav = document.getElementById("muhuratSubTabsNav");
  if (!nav) return;
  nav.querySelectorAll(".subtab-btn").forEach(btn => {
    const isTarget = btn.dataset.subtab === targetTabId;
    btn.classList.toggle("active", isTarget);
    if (isTarget) {
      btn.style.background = "var(--bg-surface)";
      btn.style.color = "var(--primary)";
      btn.style.borderColor = "var(--border-color)";
    } else {
      btn.style.background = "transparent";
      btn.style.color = "var(--text-muted)";
      btn.style.borderColor = "transparent";
    }
  });
  document.querySelectorAll(".muhurat-subtab-pane").forEach(pane => {
    const isTarget = pane.id === targetTabId;
    pane.classList.toggle("active", isTarget);
    pane.style.display = isTarget ? "flex" : "none";
  });
}

const muhuratSubTabsNav = document.getElementById("muhuratSubTabsNav");
if (muhuratSubTabsNav) {
  muhuratSubTabsNav.querySelectorAll(".subtab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      switchMuhuratSubTab(btn.dataset.subtab);
    });
  });
}

// =========================================================================
// Masa Filter & Unified Panchangam Table Filter Engine
// =========================================================================
const MASA_DEFINITIONS = [
  { id: "Chaitra", name: "Chaitra", category: "medium", badgeColor: "#fef9c3", badgeText: "#713f12", aliases: ["chaitra", "chait"] },
  { id: "Vaishakha", name: "Vaishakha", category: "auspicious", badgeColor: "#dcfce7", badgeText: "#14532d", aliases: ["vaishakha", "vaishakh", "vaisakha"] },
  { id: "Jyeshtha", name: "Jyeshtha", category: "medium", badgeColor: "#fef9c3", badgeText: "#713f12", aliases: ["jyeshtha", "jyeshta", "jyeshth"] },
  { id: "Ashadha", name: "Ashadha", category: "inauspicious", badgeColor: "#fee2e2", badgeText: "#7f1d1d", aliases: ["ashadha", "asadha", "ashadh"] },
  { id: "Shravana", name: "Shravana", category: "auspicious", badgeColor: "#dcfce7", badgeText: "#14532d", aliases: ["shravana", "sravana", "shravan", "sravan"] },
  { id: "Bhadrapada", name: "Bhadrapada", category: "inauspicious", badgeColor: "#fee2e2", badgeText: "#7f1d1d", aliases: ["bhadrapada", "bhadrapad", "bhadra"] },
  { id: "Ashwayuja", name: "Ashwayuja", category: "auspicious", badgeColor: "#dcfce7", badgeText: "#14532d", aliases: ["ashwayuja", "aswayuja", "ashwina", "aswina", "ashvin"] },
  { id: "Kartika", name: "Kartika", category: "medium", badgeColor: "#fef9c3", badgeText: "#713f12", aliases: ["kartika", "karthika", "kartik"] },
  { id: "Margashira", name: "Margashira", category: "auspicious", badgeColor: "#dcfce7", badgeText: "#14532d", aliases: ["margashira", "margasira", "margashirsha"] },
  { id: "Pushya", name: "Pushya", category: "inauspicious", badgeColor: "#fee2e2", badgeText: "#7f1d1d", aliases: ["pushya", "poshya", "pausha", "paush"] },
  { id: "Magha", name: "Magha", category: "auspicious", badgeColor: "#dcfce7", badgeText: "#14532d", aliases: ["magha", "magh"] },
  { id: "Phalguna", name: "Phalguna", category: "auspicious", badgeColor: "#dcfce7", badgeText: "#14532d", aliases: ["phalguna", "phalgun", "palguna"] }
];

let currentSelectedMasaIds = new Set();
let currentMasaFilterLabel = "All Masas";
let isFavorableOnlyActive = false;
let isSelectedOnlyActive = false;
let selectedPanchangDates = new Set();

function updateSelectedDatesUI() {
  const rowCheckboxes = document.querySelectorAll("#panchangRangeTableBody .panchang-row-checkbox");
  let visibleCount = 0;
  let visibleCheckedCount = 0;

  rowCheckboxes.forEach(chk => {
    const d = chk.dataset.date;
    chk.checked = selectedPanchangDates.has(d);
    const tr = chk.closest("tr");
    if (tr && tr.style.display !== "none") {
      visibleCount++;
      if (chk.checked) visibleCheckedCount++;
    }
  });

  const headerChk = document.getElementById("chkSelectAllHeader");
  if (headerChk) {
    if (visibleCount === 0 || visibleCheckedCount === 0) {
      headerChk.checked = false;
      headerChk.indeterminate = false;
    } else if (visibleCheckedCount === visibleCount) {
      headerChk.checked = true;
      headerChk.indeterminate = false;
    } else {
      headerChk.checked = false;
      headerChk.indeterminate = true;
    }
  }
}

function updateFavorableToggleButton() {
  const btn = document.getElementById("btnToggleFavorableDates");
  if (!btn) return;
  if (isFavorableOnlyActive) {
    btn.style.background = "#dcfce7";
    btn.style.borderColor = "#86efac";
    btn.style.color = "#14532d";
    btn.style.fontWeight = "700";
    btn.setAttribute("aria-pressed", "true");
    btn.title = "Favorable dates filter active. Click to show all dates.";
  } else {
    btn.style.background = "var(--bg-surface-elevated)";
    btn.style.borderColor = "var(--border-color)";
    btn.style.color = "var(--text-main)";
    btn.style.fontWeight = "normal";
    btn.setAttribute("aria-pressed", "false");
    btn.title = "Display only dates with favorable Shuddhi classifications (Auspicious & Medium)";
  }
}

function updateSelectedToggleButton() {
  const btn = document.getElementById("btnToggleSelectedDates");
  if (!btn) return;
  if (isSelectedOnlyActive) {
    btn.style.background = "#e0e7ff";
    btn.style.borderColor = "#a5b4fc";
    btn.style.color = "#3730a3";
    btn.style.fontWeight = "700";
    btn.setAttribute("aria-pressed", "true");
    btn.title = "Selected dates filter active. Click to show all dates.";
  } else {
    btn.style.background = "var(--bg-surface-elevated)";
    btn.style.borderColor = "var(--border-color)";
    btn.style.color = "var(--text-main)";
    btn.style.fontWeight = "normal";
    btn.setAttribute("aria-pressed", "false");
    btn.title = "Display only selected dates";
  }
}

function isMasaSelected(rowMasa, selectedMasaIds) {
  if (!selectedMasaIds || selectedMasaIds.size === 0) return true;
  const s = (rowMasa || "").toLowerCase().replace(/[^a-z]/g, "");
  for (const id of selectedMasaIds) {
    const def = MASA_DEFINITIONS.find(m => m.id === id);
    if (def && def.aliases.some(a => s.includes(a) || a.includes(s))) {
      return true;
    }
  }
  return false;
}

function applyPanchangTableFilters() {
  const term = document.getElementById("tableFilterInput")?.value.toLowerCase().trim() || "";
  const rows = document.querySelectorAll("#panchangRangeTableBody tr");
  let visibleCount = 0;

  rows.forEach(r => {
    const text = r.textContent.toLowerCase();
    const matchesSearch = !term || text.includes(term);
    const rowMasa = r.dataset.masa || "";
    const matchesMasa = isMasaSelected(rowMasa, currentSelectedMasaIds);
    const matchesFavorable = !isFavorableOnlyActive || (r.dataset.favorable === "true");
    const matchesSelected = !isSelectedOnlyActive || selectedPanchangDates.has(r.dataset.date);
    const visible = matchesSearch && matchesMasa && matchesFavorable && matchesSelected;
    r.style.display = visible ? "" : "none";
    if (visible) visibleCount++;
  });

  const rangeSub = document.getElementById("tableRangeSub");
  if (rangeSub) {
    const filterNotes = [];
    if (isFavorableOnlyActive) {
      filterNotes.push("Favorable Dates Only");
    }
    if (isSelectedOnlyActive) {
      filterNotes.push("Selected Dates Only");
    }
    if (currentMasaFilterLabel && currentMasaFilterLabel !== "All Masas") {
      filterNotes.push(`Masa: ${currentMasaFilterLabel}`);
    }
    if (term) {
      filterNotes.push(`Search: "${term}"`);
    }
    if (filterNotes.length > 0) {
      rangeSub.textContent = `Showing ${visibleCount} of ${rows.length} rows (${filterNotes.join(" • ")})`;
    } else {
      rangeSub.textContent = `Showing all ${rows.length} calculated days`;
    }
  }

  // Keep checkbox selection state synchronized with current visibility
  updateSelectedDatesUI();
}

function syncMasaCheckboxUI() {
  document.querySelectorAll(".chk-masa-item").forEach(chk => {
    chk.checked = currentSelectedMasaIds.has(chk.value);
  });
  const lbl = document.getElementById("masaFilterLabel");
  if (lbl) lbl.textContent = currentMasaFilterLabel;
}

function initMasaFilter() {
  const listContainer = document.getElementById("masaCheckboxList");
  if (listContainer) {
    listContainer.innerHTML = MASA_DEFINITIONS.map(m => `
          <label style="display: flex; align-items: center; gap: 5px; font-size: 11px; cursor: pointer; padding: 2px 4px; border-radius: 4px; border: 1px solid var(--border-color); background: var(--bg-surface-subtle);" title="${m.category.toUpperCase()} Masa">
            <input type="checkbox" class="chk-masa-item" value="${m.id}" style="accent-color: var(--primary); cursor: pointer;">
            <span style="flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--text-main); font-weight: 500;">${m.name}</span>
            <span style="font-size: 8.5px; padding: 1px 4px; border-radius: 2px; background: ${m.badgeColor}; color: ${m.badgeText}; font-weight: 700; text-transform: uppercase;">${m.category[0].toUpperCase()}</span>
          </label>
        `).join("");

    listContainer.querySelectorAll(".chk-masa-item").forEach(chk => {
      chk.addEventListener("change", () => {
        if (chk.checked) {
          currentSelectedMasaIds.add(chk.value);
        } else {
          currentSelectedMasaIds.delete(chk.value);
        }
        if (currentSelectedMasaIds.size === 0 || currentSelectedMasaIds.size === MASA_DEFINITIONS.length) {
          currentSelectedMasaIds.clear();
          currentMasaFilterLabel = "All Masas";
        } else {
          currentMasaFilterLabel = `${currentSelectedMasaIds.size} Selected`;
        }
        syncMasaCheckboxUI();
        applyPanchangTableFilters();
      });
    });
  }

  const btnToggle = document.getElementById("btnMasaFilter");
  const menu = document.getElementById("masaFilterMenu");
  if (btnToggle && menu) {
    btnToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      menu.style.display = (menu.style.display === "none" || !menu.style.display) ? "block" : "none";
    });
    document.addEventListener("click", (e) => {
      if (!menu.contains(e.target) && !btnToggle.contains(e.target)) {
        menu.style.display = "none";
      }
    });
  }

  // Presets
  document.getElementById("btnPresetAllMasa")?.addEventListener("click", () => {
    currentSelectedMasaIds.clear();
    currentMasaFilterLabel = "All Masas";
    syncMasaCheckboxUI();
    applyPanchangTableFilters();
  });

  document.getElementById("btnMasaResetAll")?.addEventListener("click", () => {
    currentSelectedMasaIds.clear();
    currentMasaFilterLabel = "All Masas";
    syncMasaCheckboxUI();
    applyPanchangTableFilters();
  });

  document.getElementById("btnPresetAuspiciousMasa")?.addEventListener("click", () => {
    currentSelectedMasaIds.clear();
    MASA_DEFINITIONS.filter(m => m.category === "auspicious").forEach(m => currentSelectedMasaIds.add(m.id));
    currentMasaFilterLabel = "Auspicious (6)";
    syncMasaCheckboxUI();
    applyPanchangTableFilters();
  });

  document.getElementById("btnPresetMediumMasa")?.addEventListener("click", () => {
    currentSelectedMasaIds.clear();
    MASA_DEFINITIONS.filter(m => m.category === "medium").forEach(m => currentSelectedMasaIds.add(m.id));
    currentMasaFilterLabel = "Medium (3)";
    syncMasaCheckboxUI();
    applyPanchangTableFilters();
  });

  document.getElementById("btnPresetInauspiciousMasa")?.addEventListener("click", () => {
    currentSelectedMasaIds.clear();
    MASA_DEFINITIONS.filter(m => m.category === "inauspicious").forEach(m => currentSelectedMasaIds.add(m.id));
    currentMasaFilterLabel = "Inauspicious (3)";
    syncMasaCheckboxUI();
    applyPanchangTableFilters();
  });
}

// Initialize Masa Filter on startup
initMasaFilter();

// Table Search Filter Input ("Search in table...")
const tableFilterInput = document.getElementById("tableFilterInput");
tableFilterInput?.addEventListener("input", () => {
  applyPanchangTableFilters();
});
tableFilterInput?.addEventListener("keyup", () => {
  applyPanchangTableFilters();
});

// Toggle Favorable Dates Only
document.getElementById("btnToggleFavorableDates")?.addEventListener("click", () => {
  isFavorableOnlyActive = !isFavorableOnlyActive;
  updateFavorableToggleButton();
  applyPanchangTableFilters();
});

// Toggle Selected Dates Only
document.getElementById("btnToggleSelectedDates")?.addEventListener("click", () => {
  isSelectedOnlyActive = !isSelectedOnlyActive;
  updateSelectedToggleButton();
  applyPanchangTableFilters();
});

// Header Checkbox (Select / Deselect Visible Dates)
document.getElementById("chkSelectAllHeader")?.addEventListener("change", (e) => {
  const isChecked = e.target.checked;
  const rows = document.querySelectorAll("#panchangRangeTableBody tr");
  if (isChecked) {
    rows.forEach(r => {
      if (r.style.display !== "none" && r.dataset.date) {
        selectedPanchangDates.add(r.dataset.date);
      }
    });
  } else {
    rows.forEach(r => {
      if (r.style.display !== "none" && r.dataset.date) {
        selectedPanchangDates.delete(r.dataset.date);
      }
    });
  }
  if (isSelectedOnlyActive) {
    applyPanchangTableFilters();
  } else {
    updateSelectedDatesUI();
  }
});

// Export Selected Dates CSV
document.getElementById("btnExportSelectedPanchangCsv")?.addEventListener("click", () => {
  if (!currentPanchangTableRows || currentPanchangTableRows.length === 0) {
    alert("No Panchangam data available to export.");
    return;
  }
  if (!selectedPanchangDates || selectedPanchangDates.size === 0) {
    alert("No dates selected. Please select one or more dates using the checkboxes to export.");
    return;
  }

  const selectedRows = currentPanchangTableRows.filter(r => selectedPanchangDates.has(r.date));
  if (selectedRows.length === 0) {
    alert("No matching records found for the selected dates.");
    return;
  }

  const exportCols = getPanchangExportColumns();
  let csvContent = "\uFEFF" + exportCols.map(c => c.header).join(",") + "\n";
  selectedRows.forEach(r => {
    const row = exportCols.map(c => c.getVal(r));
    csvContent += row.join(",") + "\n";
  });
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `panchangam_selected_${selectedRows.length}_dates.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});

// Export CSV
document.getElementById("btnExportPanchangCsv")?.addEventListener("click", () => {
  if (!currentPanchangTableRows || currentPanchangTableRows.length === 0) {
    alert("No Panchangam data available to export.");
    return;
  }
  const exportCols = getPanchangExportColumns();
  let csvContent = "\uFEFF" + exportCols.map(c => c.header).join(",") + "\n";
  currentPanchangTableRows.forEach(r => {
    const row = exportCols.map(c => c.getVal(r));
    csvContent += row.join(",") + "\n";
  });
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const sDate = currentPanchangTableRows[0].date;
  const eDate = currentPanchangTableRows[currentPanchangTableRows.length - 1].date;
  a.href = url;
  a.download = `panchangam_${sDate}_to_${eDate}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});

// Print Panchang Table
document.getElementById("btnPrintPanchangTable")?.addEventListener("click", () => {
  window.print();
});

// Print Sheet Tab Trigger
function triggerPanchangPrint() {
  const sheetTabBtn = document.querySelector("#panchangTabsNav [data-tab='ptab-table']");
  if (sheetTabBtn) sheetTabBtn.click();
  window.print();
}
document.getElementById("btnPrintPanchang")?.addEventListener("click", triggerPanchangPrint);

// =========================================================================
// Panchanga Profile Management (Persistent Offline Storage & JSON Portability)
// =========================================================================
const PANCHANGA_PROFILES_KEY = "ejataka_panchanga_profiles";
const PANCHANGA_SCHEMA_VERSION = "1.0";
let activePanchangaProfile = null;
let isPanchangaDirty = false;

function setPanchangDirty(dirty) {
  isPanchangaDirty = !!dirty;
  const badge = document.getElementById("panchangProfileDirtyBadge");
  if (badge) {
    badge.style.display = isPanchangaDirty ? "inline-block" : "none";
  }
}

function getSavedPanchangProfiles() {
  try {
    const raw = localStorage.getItem(PANCHANGA_PROFILES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error("Error reading saved Panchanga profiles from localStorage:", err);
    return [];
  }
}

function savePanchangProfiles(profiles) {
  try {
    localStorage.setItem(PANCHANGA_PROFILES_KEY, JSON.stringify(profiles));
    return true;
  } catch (err) {
    console.error("Error saving Panchanga profiles to localStorage:", err);
    if (err.name === "QuotaExceededError" || err.code === 22) {
      alert("Storage quota exceeded! Unable to save profile to browser storage.\nPlease export some profiles to JSON or delete older profiles to free up space.");
    } else {
      alert(`Failed to save profile: ${err.message || err}`);
    }
    return false;
  }
}

// Serialize WASM-backed DailyPanchang pData into a pure, plain JSON object
function serializePanchangPData(p) {
  if (!p) return null;
  return {
    sunrise: typeof p.sunrise === "number" ? p.sunrise : 0,
    sunset: typeof p.sunset === "number" ? p.sunset : 0,
    tithi_index: p.tithi_index || 1,
    tithi_name: p.tithi_name || "",
    tithi_start_time: p.tithi_start_time || null,
    tithi_end_time: p.tithi_end_time || null,
    nakshatra_index: p.nakshatra_index || 1,
    nakshatra_name: p.nakshatra_name || "",
    nakshatra_start_time: p.nakshatra_start_time || null,
    nakshatra_end_time: p.nakshatra_end_time || null,
    yoga_index: p.yoga_index || 1,
    yoga_name: p.yoga_name || "",
    yoga_start_time: p.yoga_start_time || null,
    yoga_end_time: p.yoga_end_time || null,
    karana_index: p.karana_index || 1,
    karana_name: p.karana_name || "",
    karana_start_time: p.karana_start_time || null,
    karana_end_time: p.karana_end_time || null,
    vara_name: p.vara_name || "",
    ayanamsha_value: typeof p.ayanamsha_value === "number" ? p.ayanamsha_value : 0,
    ascendant: typeof p.ascendant === "number" ? p.ascendant : 0,
    muhurats: p.muhurats ? {
      rahu_kalam: p.muhurats.rahu_kalam ? { start: p.muhurats.rahu_kalam.start, end: p.muhurats.rahu_kalam.end } : null,
      yamaganda: p.muhurats.yamaganda ? { start: p.muhurats.yamaganda.start, end: p.muhurats.yamaganda.end } : null,
      gulika: p.muhurats.gulika ? { start: p.muhurats.gulika.start, end: p.muhurats.gulika.end } : null,
      brahma_muhurta: p.muhurats.brahma_muhurta ? { start: p.muhurats.brahma_muhurta.start, end: p.muhurats.brahma_muhurta.end } : null,
      abhijit_muhurta: p.muhurats.abhijit_muhurta ? { start: p.muhurats.abhijit_muhurta.start, end: p.muhurats.abhijit_muhurta.end } : null
    } : null,
    planets: Array.isArray(p.planets) ? p.planets.map(pl => ({
      name: pl.name,
      id: pl.id,
      longitude: pl.longitude,
      latitude: pl.latitude,
      distance: pl.distance,
      speed: pl.speed,
      is_retrograde: !!pl.is_retrograde,
      is_combust: !!pl.is_combust,
      dignity: pl.dignity || "Neutral"
    })) : []
  };
}

// Create a plain JSON serializable record snapshot from an active row
function createProfileRecordSnapshot(row) {
  return {
    date: row.date,
    dayShort: row.dayShort,
    samvatName: row.samvatName,
    ayana: row.ayana,
    rutu: row.rutu,
    masa: row.masa,
    paksaTithi: row.paksaTithi,
    tithiEndTime: row.tithiEndTime,
    vaara: row.vaara,
    nakshatra: row.nakshatra,
    nakshatraEndTime: row.nakshatraEndTime,
    yoga: row.yoga,
    yogaEndTime: row.yogaEndTime,
    karana: row.karana,
    karanaEndTime: row.karanaEndTime,
    sunrise: row.sunrise,
    sunset: row.sunset,
    remark: row.remark,
    isFavorable: !!row.isFavorable,
    effectiveDateClass: row.effectiveDateClass || "",
    effectiveMasaClass: row.effectiveMasaClass || "",
    effectiveTithiClass: row.effectiveTithiClass || "",
    effectiveVaaraClass: row.effectiveVaaraClass || "",
    effectiveNakClass: row.effectiveNakClass || "",
    effectiveYogaClass: row.effectiveYogaClass || "",
    effectiveKaranaClass: row.effectiveKaranaClass || "",
    dateTitle: row.dateTitle || "",
    masaTitle: row.masaTitle || "",
    tithiTitle: row.tithiTitle || "",
    vaaraTitle: row.vaaraTitle || "",
    nakshatraTitle: row.nakshatraTitle || "",
    yogaTitle: row.yogaTitle || "",
    karanaTitle: row.karanaTitle || "",
    calc: {
      year: row.calc.year,
      month: row.calc.month,
      day: row.calc.day,
      cityName: row.calc.cityName,
      lat: row.calc.lat,
      lon: row.calc.lon,
      alt: row.calc.alt,
      ayanMode: row.calc.ayanMode,
      pData: serializePanchangPData(row.calc.pData)
    }
  };
}

// Reusable table row DOM creator for both generation and profile restoration
function createPanchangRowDOM(rowData, i) {
  const tr = document.createElement("tr");
  if (i === 0) tr.classList.add("panchang-row-selected");
  tr.title = `Click to view ${rowData.date} details in other tabs`;
  tr.dataset.masa = rowData.masa;
  tr.dataset.date = rowData.date;
  tr.dataset.favorable = rowData.isFavorable ? "true" : "false";

  const isUttarayana = rowData.ayana === "Uttarayana";
  const isCombust = rowData.remark && rowData.remark !== "-";
  const remarkHtml = isCombust
    ? `<span class="badge" style="background: #fff7ed; color: #c2410c; border: 1px solid #fdba74; font-size: 15px; font-weight: 700; padding: 3px 8px;">${rowData.remark}</span>`
    : `<span style="color: var(--text-muted); text-align: center;">-</span>`;

  tr.innerHTML = `
        <td style="text-align: center; vertical-align: middle; padding: 4px 6px;" onclick="event.stopPropagation();">
          <input type="checkbox" class="panchang-row-checkbox" data-date="${rowData.date}" ${selectedPanchangDates.has(rowData.date) ? 'checked' : ''} style="cursor: pointer; width: 18px; height: 18px; accent-color: var(--primary); vertical-align: middle;">
        </td>
        <td data-col="date" class="${rowData.effectiveDateClass || ''}" ${rowData.dateTitle ? `title="${rowData.dateTitle}"` : ''} style="${!rowData.effectiveDateClass ? 'font-weight: 700; color: var(--primary);' : ''} white-space: nowrap;">
          <strong>${rowData.date}</strong>
        </td>
        <td data-col="vaara" class="${rowData.effectiveVaaraClass || ''}" ${rowData.vaaraTitle ? `title="${rowData.vaaraTitle}"` : ''}>${rowData.vaara}</td>
        <td data-col="yearName"><strong>${rowData.samvatName}</strong></td>
        <td data-col="ayana"><span class="badge ${isUttarayana ? 'badge-primary' : 'badge-warning'}" style="font-size: 15px; padding: 3px 8px;">${rowData.ayana}</span></td>
        <td data-col="rutu">${rowData.rutu}</td>
        <td data-col="masa" class="${rowData.effectiveMasaClass || ''}" ${rowData.masaTitle ? `title="${rowData.masaTitle}"` : ''}><strong>${rowData.masa}</strong></td>
        <td data-col="paksaTithi" class="${rowData.effectiveTithiClass || ''}" ${rowData.tithiTitle ? `title="${rowData.tithiTitle}"` : ''}><strong>${rowData.paksaTithi}</strong></td>
        <td data-col="tithiEndTime" style="color: var(--text-muted);">${rowData.tithiEndTime}</td>
        <td data-col="nakshatra" class="${rowData.effectiveNakClass || ''}" ${rowData.nakshatraTitle ? `title="${rowData.nakshatraTitle}"` : ''}><strong>${rowData.nakshatra}</strong></td>
        <td data-col="nakshatraEndTime" style="color: var(--text-muted);">${rowData.nakshatraEndTime}</td>
        <td data-col="yoga" class="${rowData.effectiveYogaClass || ''}" ${rowData.yogaTitle ? `title="${rowData.yogaTitle}"` : ''}>${rowData.yoga}</td>
        <td data-col="yogaEndTime" style="color: var(--text-muted);">${rowData.yogaEndTime}</td>
        <td data-col="karana" class="${rowData.effectiveKaranaClass || ''}" ${rowData.karanaTitle ? `title="${rowData.karanaTitle}"` : ''}>${rowData.karana}</td>
        <td data-col="karanaEndTime" style="color: var(--text-muted);">${rowData.karanaEndTime}</td>
        <td data-col="sunrise" style="color: #ea580c; font-weight: 700;">${rowData.sunrise}</td>
        <td data-col="sunset" style="color: #4338ca; font-weight: 700;">${rowData.sunset}</td>
        <td data-col="remarks" style="text-align: center;">${remarkHtml}</td>
      `;

  const rowChk = tr.querySelector(".panchang-row-checkbox");
  rowChk?.addEventListener("change", (e) => {
    e.stopPropagation();
    if (rowChk.checked) {
      selectedPanchangDates.add(rowData.date);
    } else {
      selectedPanchangDates.delete(rowData.date);
    }
    setPanchangDirty(true);
    if (isSelectedOnlyActive) {
      applyPanchangTableFilters();
    } else {
      updateSelectedDatesUI();
    }
  });

  tr.addEventListener("click", () => {
    const tbody = document.getElementById("panchangRangeTableBody");
    if (tbody) {
      tbody.querySelectorAll("tr").forEach(r => r.classList.remove("panchang-row-selected"));
    }
    tr.classList.add("panchang-row-selected");
    renderPanchangUI(rowData.calc);
  });

  return tr;
}

// Update top bar Active Profile Name and Profile Type Badge
function updateActiveProfileBadges() {
  const nameEl = document.getElementById("activePanchangProfileName");
  const typeBadge = document.getElementById("activePanchangProfileTypeBadge");

  if (activePanchangaProfile) {
    if (nameEl) {
      nameEl.textContent = activePanchangaProfile.name;
      nameEl.title = activePanchangaProfile.description ? `${activePanchangaProfile.name} - ${activePanchangaProfile.description}` : activePanchangaProfile.name;
    }
    if (typeBadge) {
      typeBadge.style.display = "inline-block";
      const count = activePanchangaProfile.records ? activePanchangaProfile.records.length : 0;
      if (activePanchangaProfile.profileType === "selected") {
        typeBadge.textContent = `⭐ Selected Dates (${count})`;
        typeBadge.style.background = "#fef3c7";
        typeBadge.style.color = "#92400e";
        typeBadge.style.borderColor = "#fde047";
      } else {
        typeBadge.textContent = `📊 Complete Table (${count})`;
        typeBadge.style.background = "#e0e7ff";
        typeBadge.style.color = "#3730a3";
        typeBadge.style.borderColor = "#c7d2fe";
      }
    }
  } else {
    if (nameEl) {
      nameEl.textContent = "(Unsaved Session)";
      nameEl.title = "Currently opened Panchanga profile";
    }
    if (typeBadge) {
      typeBadge.style.display = "none";
    }
  }
}

// Build current profile payload from session state with explicit Profile Type (Complete vs Selected)
function buildCurrentProfilePayload(name, desc, profileType = "complete", existingId = null, existingCreatedAt = null) {
  const startInput = document.getElementById("panchangStartDate");
  const endInput = document.getElementById("panchangEndDate");
  let sDate = startInput ? startInput.value : "";
  let eDate = endInput ? endInput.value : "";
  const ayanMode = parseInt(document.getElementById("panchangAyanamsha")?.value || "1", 10);

  let cityName = "Hyderabad";
  let lat = 17.3850;
  let lon = 78.4867;
  let alt = 542;
  const isManual = pPillManual && pPillManual.classList.contains("active");
  if (isManual) {
    lat = parseFloat(document.getElementById("pCustomLat")?.value || "17.3850");
    lon = parseFloat(document.getElementById("pCustomLon")?.value || "78.4867");
    alt = parseFloat(document.getElementById("pCustomAlt")?.value || "500");
    cityName = document.getElementById("pCustomCityName")?.value || "Custom Location";
  } else {
    const pPresetCity = document.getElementById("pPresetCity");
    if (pPresetCity && CITIES[pPresetCity.value]) {
      const c = CITIES[pPresetCity.value];
      lat = c.lat;
      lon = c.lon;
      alt = c.alt;
      cityName = c.name;
    }
  }

  // Filter rows according to profileType: complete vs selected
  let recordsSource = currentPanchangTableRows;
  if (profileType === "selected") {
    recordsSource = currentPanchangTableRows.filter(r => selectedPanchangDates.has(r.date));
    if (recordsSource.length > 0) {
      sDate = recordsSource[0].date;
      eDate = recordsSource[recordsSource.length - 1].date;
    }
  }

  // Create deep independent snapshot of the plain JSON records
  const recordsSnapshot = recordsSource.map(r => createProfileRecordSnapshot(r));
  const nowIso = getIstTimestamp();

  return {
    id: existingId || ("panchang_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7)),
    name: name.trim(),
    description: (desc || "").trim(),
    profileType: profileType === "selected" ? "selected" : "complete",
    createdAt: existingCreatedAt || nowIso,
    updatedAt: nowIso,
    schemaVersion: PANCHANGA_SCHEMA_VERSION,
    startDate: sDate,
    endDate: eDate,
    totalDays: recordsSnapshot.length,
    cityName,
    lat,
    lon,
    alt,
    isManualLocation: isManual,
    presetCityKey: (!isManual && document.getElementById("pPresetCity")) ? document.getElementById("pPresetCity").value : null,
    ayanMode,
    selectedDates: Array.from(selectedPanchangDates),
    selectedMasaIds: Array.from(currentSelectedMasaIds),
    masaFilterLabel: currentMasaFilterLabel,
    isFavorableOnlyActive: !!isFavorableOnlyActive,
    isSelectedOnlyActive: !!isSelectedOnlyActive,
    searchQuery: document.getElementById("tableFilterInput")?.value || "",
    records: recordsSnapshot
  };
}

function updateSaveProfileModalSummary() {
  const summaryBox = document.getElementById("savePanchangSummaryBox");
  const scopeRadio = document.querySelector('input[name="panchangProfileScope"]:checked');
  const scope = scopeRadio ? scopeRadio.value : "complete";

  const lblComplete = document.getElementById("labelScopeComplete");
  const lblSelected = document.getElementById("labelScopeSelected");
  if (lblComplete && lblSelected) {
    if (scope === "selected") {
      lblSelected.style.borderColor = "var(--primary)";
      lblSelected.style.background = "var(--bg-surface-elevated)";
      lblComplete.style.borderColor = "var(--border-color)";
    } else {
      lblComplete.style.borderColor = "var(--primary)";
      lblComplete.style.background = "var(--bg-surface-elevated)";
      lblSelected.style.borderColor = "var(--border-color)";
    }
  }

  const sDate = document.getElementById("panchangStartDate")?.value || "";
  const eDate = document.getElementById("panchangEndDate")?.value || "";
  const cityName = activePanchangaProfile ? activePanchangaProfile.cityName : (document.getElementById("pCustomCityName")?.value || document.getElementById("pPresetCity")?.selectedOptions[0]?.text || "Hyderabad");
  const selCount = selectedPanchangDates.size;
  const totalCount = currentPanchangTableRows ? currentPanchangTableRows.length : 0;

  if (summaryBox) {
    if (scope === "selected") {
      summaryBox.innerHTML = `
            <div style="color: var(--primary); font-weight: 700; margin-bottom: 4px;">⭐ Profile Type: Selected Dates Profile</div>
            <div><strong>Saved Records:</strong> ${selCount} date(s) selected from table</div>
            <div><strong>Location:</strong> ${cityName}</div>
            <div style="font-size: 10.5px; color: var(--text-muted); margin-top: 4px;">
              ${selCount === 0 ? '<span style="color: var(--danger); font-weight: 700;">⚠️ No dates currently selected. Please select at least 1 date.</span>' : 'This will save an independent copy of only the selected dates.'}
            </div>
          `;
    } else {
      summaryBox.innerHTML = `
            <div style="color: var(--primary); font-weight: 700; margin-bottom: 4px;">📊 Profile Type: Complete Table Profile</div>
            <div><strong>Date Range:</strong> ${sDate} to ${eDate} (${totalCount} days)</div>
            <div><strong>Selected Dates:</strong> ${selCount} date(s) selected</div>
            <div><strong>Location:</strong> ${cityName}</div>
            <div style="font-size: 10.5px; color: var(--text-muted); margin-top: 4px;">This will save all ${totalCount} calculated days in the current table.</div>
          `;
    }
  }
}

function openSaveProfileModal() {
  if (!currentPanchangTableRows || currentPanchangTableRows.length === 0) {
    alert("No Panchangam data available to save. Please generate or load Panchangam data first.");
    return;
  }
  const nameInput = document.getElementById("savePanchangProfileName");
  const descInput = document.getElementById("savePanchangProfileDesc");
  const compCountEl = document.getElementById("scopeCompleteCount");
  const selCountEl = document.getElementById("scopeSelectedCount");

  const sDate = document.getElementById("panchangStartDate")?.value || "";
  const eDate = document.getElementById("panchangEndDate")?.value || "";
  const totalCount = currentPanchangTableRows.length;
  const selCount = selectedPanchangDates.size;

  if (compCountEl) compCountEl.textContent = `All ${totalCount} calculated dates`;
  if (selCountEl) selCountEl.textContent = `${selCount} date(s) selected`;

  // Set initial radio state
  const completeRadio = document.querySelector('input[name="panchangProfileScope"][value="complete"]');
  const selectedRadio = document.querySelector('input[name="panchangProfileScope"][value="selected"]');
  if (activePanchangaProfile && activePanchangaProfile.profileType === "selected" && selCount > 0) {
    if (selectedRadio) selectedRadio.checked = true;
  } else {
    if (completeRadio) completeRadio.checked = true;
  }

  if (nameInput) {
    nameInput.value = activePanchangaProfile ? activePanchangaProfile.name : `Panchanga_${sDate}_to_${eDate}`;
  }
  if (descInput) {
    descInput.value = activePanchangaProfile ? (activePanchangaProfile.description || "") : "";
  }

  updateSaveProfileModalSummary();

  const modal = document.getElementById("modalSavePanchangProfile");
  if (modal) modal.style.display = "flex";
  setTimeout(() => nameInput?.focus(), 50);
}

function closeSaveProfileModal() {
  const modal = document.getElementById("modalSavePanchangProfile");
  if (modal) modal.style.display = "none";
}

function handleSavePanchangProfile() {
  const nameInput = document.getElementById("savePanchangProfileName");
  const descInput = document.getElementById("savePanchangProfileDesc");
  const scopeRadio = document.querySelector('input[name="panchangProfileScope"]:checked');
  const scope = scopeRadio ? scopeRadio.value : "complete";
  const name = nameInput ? nameInput.value.trim() : "";
  const desc = descInput ? descInput.value.trim() : "";

  if (!name) {
    alert("Profile name is required. Please enter a profile name.");
    nameInput?.focus();
    return;
  }

  if (scope === "selected" && selectedPanchangDates.size === 0) {
    alert("Please select at least one date using the checkboxes before saving a Selected Dates profile.");
    return;
  }

  const existingProfiles = getSavedPanchangProfiles();
  const existingSameName = existingProfiles.find(p => p.name.trim().toLowerCase() === name.toLowerCase());

  let profileId = null;
  let createdAt = null;

  if (existingSameName) {
    const overwrite = confirm(`A profile named "${name}" already exists.\n\nDo you want to overwrite it with current session data?`);
    if (!overwrite) {
      nameInput?.focus();
      return;
    }
    profileId = existingSameName.id;
    createdAt = existingSameName.createdAt;
  } else if (activePanchangaProfile && activePanchangaProfile.name.trim().toLowerCase() === name.toLowerCase()) {
    profileId = activePanchangaProfile.id;
    createdAt = activePanchangaProfile.createdAt;
  }

  const profilePayload = buildCurrentProfilePayload(name, desc, scope, profileId, createdAt);

  let updatedList;
  if (existingSameName) {
    updatedList = existingProfiles.map(p => p.id === existingSameName.id ? profilePayload : p);
  } else {
    updatedList = [profilePayload, ...existingProfiles];
  }

  const saved = savePanchangProfiles(updatedList);
  if (saved) {
    activePanchangaProfile = profilePayload;
    updateActiveProfileBadges();
    setPanchangDirty(false);
    closeSaveProfileModal();
    alert(`Panchanga profile "${name}" (${scope === "selected" ? "Selected Dates" : "Complete Table"}) saved successfully!`);
  }
}

function handleUpdatePanchangProfile() {
  if (!currentPanchangTableRows || currentPanchangTableRows.length === 0) {
    alert("No Panchangam data available to update.");
    return;
  }

  if (!activePanchangaProfile) {
    alert("No saved profile is currently open.\n\nPlease use 'Save Profile' to save this session as a new profile.");
    openSaveProfileModal();
    return;
  }

  const isSelectedType = activePanchangaProfile.profileType === "selected";
  const typeLabel = isSelectedType ? "Selected Dates Profile" : "Complete Table Profile";

  if (isSelectedType && selectedPanchangDates.size === 0) {
    alert("Cannot update Selected Dates profile: No dates are currently selected.\n\nPlease select at least one date or use Save Profile to save as a complete table.");
    return;
  }

  const detailMsg = isSelectedType
    ? `Update "${activePanchangaProfile.name}" with currently selected dates (${selectedPanchangDates.size} dates)?`
    : `Update "${activePanchangaProfile.name}" with complete table (${currentPanchangTableRows.length} dates)?`;

  const confirmUpdate = confirm(`Update Profile: "${activePanchangaProfile.name}"\nType: ${typeLabel}\n\n${detailMsg}\n\nThis will update the saved profile while preserving its profile type.`);
  if (!confirmUpdate) return;

  const existingProfiles = getSavedPanchangProfiles();
  const profilePayload = buildCurrentProfilePayload(
    activePanchangaProfile.name,
    activePanchangaProfile.description,
    activePanchangaProfile.profileType,
    activePanchangaProfile.id,
    activePanchangaProfile.createdAt
  );

  const updatedList = existingProfiles.map(p => p.id === activePanchangaProfile.id ? profilePayload : p);
  const saved = savePanchangProfiles(updatedList);
  if (saved) {
    activePanchangaProfile = profilePayload;
    updateActiveProfileBadges();
    setPanchangDirty(false);
    alert(`Profile "${profilePayload.name}" updated successfully!`);
  }
}

// Rename Profile Functionality
function openRenameProfileModal(targetId = null) {
  const profiles = getSavedPanchangProfiles();
  const profileToRename = targetId
    ? profiles.find(p => p.id === targetId)
    : activePanchangaProfile;

  if (!profileToRename) {
    alert("Please open or select a profile to rename.");
    return;
  }

  const idInput = document.getElementById("renamePanchangProfileId");
  const nameInput = document.getElementById("renamePanchangProfileInput");
  if (idInput) idInput.value = profileToRename.id;
  if (nameInput) nameInput.value = profileToRename.name;

  const modal = document.getElementById("modalRenamePanchangProfile");
  if (modal) modal.style.display = "flex";
  setTimeout(() => {
    nameInput?.focus();
    nameInput?.select();
  }, 50);
}

function closeRenameProfileModal() {
  const modal = document.getElementById("modalRenamePanchangProfile");
  if (modal) modal.style.display = "none";
}

function handleRenamePanchangProfile() {
  const idInput = document.getElementById("renamePanchangProfileId");
  const nameInput = document.getElementById("renamePanchangProfileInput");
  const targetId = idInput ? idInput.value : null;
  const newName = nameInput ? nameInput.value.trim() : "";

  if (!newName) {
    alert("Please enter a valid profile name.");
    nameInput?.focus();
    return;
  }

  const profiles = getSavedPanchangProfiles();
  const profileToRename = profiles.find(p => p.id === targetId);
  if (!profileToRename) {
    alert("Profile not found.");
    closeRenameProfileModal();
    return;
  }

  // Check if new name is already taken by another profile (case-insensitive)
  const duplicate = profiles.find(p => p.id !== targetId && p.name.trim().toLowerCase() === newName.toLowerCase());
  if (duplicate) {
    alert(`A profile named "${newName}" already exists. Please choose a different name.`);
    nameInput?.focus();
    return;
  }

  // Update name and timestamp without recalculating records
  profileToRename.name = newName;
  profileToRename.updatedAt = getIstTimestamp();

  const saved = savePanchangProfiles(profiles);
  if (saved) {
    if (activePanchangaProfile && activePanchangaProfile.id === targetId) {
      activePanchangaProfile.name = newName;
      activePanchangaProfile.updatedAt = profileToRename.updatedAt;
      updateActiveProfileBadges();
    }
    closeRenameProfileModal();
    renderSavedProfilesList(document.getElementById("searchSavedPanchangProfilesInput")?.value || "");
    alert(`Profile successfully renamed to "${newName}".`);
  }
}

// Duplicate Profile Functionality (Independent Copy)
function duplicatePanchangProfile(profileId) {
  const profiles = getSavedPanchangProfiles();
  const orig = profiles.find(p => p.id === profileId);
  if (!orig) {
    alert("Profile not found.");
    return;
  }

  const defaultName = `${orig.name} (Copy)`;
  const newName = prompt(`Duplicate profile "${orig.name}".\n\nEnter a name for the new independent profile:`, defaultName);
  if (!newName || !newName.trim()) return;

  const trimmedName = newName.trim();
  const duplicate = profiles.find(p => p.name.trim().toLowerCase() === trimmedName.toLowerCase());
  if (duplicate) {
    alert(`A profile named "${trimmedName}" already exists. Please choose a unique name.`);
    return;
  }

  // Deep clone object independently
  const cloned = JSON.parse(JSON.stringify(orig));
  cloned.id = "panchang_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7);
  cloned.name = trimmedName;
  cloned.createdAt = getIstTimestamp();
  cloned.updatedAt = getIstTimestamp();

  const updatedProfiles = [cloned, ...profiles];
  const saved = savePanchangProfiles(updatedProfiles);
  if (saved) {
    renderSavedProfilesList(document.getElementById("searchSavedPanchangProfilesInput")?.value || "");
    alert(`Profile duplicated successfully as "${trimmedName}"!`);
  }
}

function openSavedProfilesModal() {
  const modal = document.getElementById("modalOpenPanchangProfile");
  if (modal) modal.style.display = "flex";
  renderSavedProfilesList();
  const searchInput = document.getElementById("searchSavedPanchangProfilesInput");
  if (searchInput) searchInput.value = "";
}

function closeSavedProfilesModal() {
  const modal = document.getElementById("modalOpenPanchangProfile");
  if (modal) modal.style.display = "none";
}

function renderSavedProfilesList(filterText = "") {
  const container = document.getElementById("savedPanchangProfilesListContainer");
  if (!container) return;
  container.innerHTML = "";

  const profiles = getSavedPanchangProfiles();
  const term = (filterText || "").toLowerCase().trim();
  const filtered = term
    ? profiles.filter(p => p.name.toLowerCase().includes(term) || (p.description && p.description.toLowerCase().includes(term)) || (p.cityName && p.cityName.toLowerCase().includes(term)) || (p.profileType && p.profileType.toLowerCase().includes(term)))
    : profiles;

  if (filtered.length === 0) {
    container.innerHTML = `
          <div style="text-align: center; padding: 40px 10px; color: var(--text-muted); font-size: 0.85rem;">
            ${term ? "No profiles match your search." : "No saved Panchanga profiles yet. Click 'Save Profile' to save your current session."}
          </div>
        `;
    return;
  }

  filtered.forEach(p => {
    const item = document.createElement("div");
    item.style.cssText = "background: var(--bg-surface-subtle); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 12px 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px; transition: all 0.15s ease;";
    const isCurrentActive = activePanchangaProfile && activePanchangaProfile.id === p.id;
    if (isCurrentActive) {
      item.style.borderColor = "var(--primary)";
      item.style.background = "var(--primary-light)";
    }

    const dateCreated = p.createdAt ? new Date(p.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "N/A";
    const dateUpdated = p.updatedAt ? new Date(p.updatedAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "Recently";
    const recordCount = p.records ? p.records.length : (p.totalDays || 0);
    const selCount = (p.selectedDates && p.selectedDates.length) ? p.selectedDates.length : 0;
    const isSelectedType = p.profileType === "selected";

    const typeBadgeHtml = isSelectedType
      ? `<span class="badge" style="background: #fef3c7; color: #92400e; border: 1px solid #fde047; font-size: 10px; font-weight: 700; padding: 1px 7px; border-radius: 8px;">⭐ Selected Dates</span>`
      : `<span class="badge" style="background: #e0e7ff; color: #3730a3; border: 1px solid #c7d2fe; font-size: 10px; font-weight: 700; padding: 1px 7px; border-radius: 8px;">📊 Complete Table</span>`;

    item.innerHTML = `
          <div style="flex: 1; min-width: 0;">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <strong style="color: var(--text-main); font-size: 13.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${p.name}</strong>
              ${typeBadgeHtml}
              ${isCurrentActive ? '<span class="badge badge-primary" style="font-size: 9px; padding: 1px 6px;">Currently Active</span>' : ''}
            </div>
            ${p.description ? `<div style="font-size: 11.5px; color: var(--text-muted); font-style: italic; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 2px;">${p.description}</div>` : ''}
            <div style="font-size: 11px; color: var(--text-muted); margin-top: 4px; display: flex; gap: 12px; flex-wrap: wrap;">
              <span>📅 ${p.startDate || 'N/A'} to ${p.endDate || 'N/A'} (<strong>${recordCount}</strong> dates)</span>
              <span>☑️ ${selCount} checked</span>
              <span>📍 ${p.cityName || 'Hyderabad'}</span>
              <span>🕒 Created: ${dateCreated} | Updated: ${dateUpdated}</span>
            </div>
          </div>
          <div style="display: flex; gap: 4px; align-items: center; flex-wrap: wrap;">
            <button type="button" class="btn btn-xs btn-primary btn-open-profile" data-id="${p.id}" style="padding: 3px 10px; font-size: 11.5px; font-weight: 600;">
              Open
            </button>
            <button type="button" class="btn btn-xs btn-rename-profile" data-id="${p.id}" title="Rename profile" style="padding: 3px 6px; font-size: 11px;">
              ✏️
            </button>
            <button type="button" class="btn btn-xs btn-duplicate-profile" data-id="${p.id}" title="Duplicate profile (make copy)" style="padding: 3px 6px; font-size: 11px;">
              📋
            </button>
            <button type="button" class="btn btn-xs btn-export-profile" data-id="${p.id}" title="Export profile to JSON" style="padding: 3px 6px; font-size: 11px;">
              📑
            </button>
            <button type="button" class="btn btn-xs btn-delete-profile" data-id="${p.id}" data-name="${p.name}" title="Delete profile" style="padding: 3px 6px; font-size: 11px; color: var(--danger); border-color: var(--border-color);">
              🗑️
            </button>
          </div>
        `;

    item.querySelector(".btn-open-profile")?.addEventListener("click", () => {
      if (isPanchangaDirty) {
        const proceed = confirm(`You have unsaved changes in your current session.\n\nClick 'OK' to discard unsaved changes and open "${p.name}", or 'Cancel' to keep your current session.`);
        if (!proceed) return;
      }
      const success = restorePanchangProfile(p);
      if (success) {
        closeSavedProfilesModal();
      }
    });

    item.querySelector(".btn-rename-profile")?.addEventListener("click", () => {
      openRenameProfileModal(p.id);
    });

    item.querySelector(".btn-duplicate-profile")?.addEventListener("click", () => {
      duplicatePanchangProfile(p.id);
    });

    item.querySelector(".btn-export-profile")?.addEventListener("click", () => {
      exportPanchangProfileJson(p);
    });

    item.querySelector(".btn-delete-profile")?.addEventListener("click", () => {
      deletePanchangProfile(p.id, p.name);
    });

    container.appendChild(item);
  });
}

function deletePanchangProfile(profileId, profileName) {
  const confirmed = confirm(`Are you sure you want to permanently delete profile "${profileName}"?\n\nThis action cannot be undone.`);
  if (!confirmed) return;

  const profiles = getSavedPanchangProfiles();
  const updated = profiles.filter(p => p.id !== profileId);
  const saved = savePanchangProfiles(updated);

  if (saved) {
    if (activePanchangaProfile && activePanchangaProfile.id === profileId) {
      activePanchangaProfile = null;
      updateActiveProfileBadges();
      setPanchangDirty(true);
    }
    renderSavedProfilesList(document.getElementById("searchSavedPanchangProfilesInput")?.value || "");
    alert(`Profile "${profileName}" has been deleted.`);
  }
}

// Trigger download of any JSON object to disk
function downloadJsonFile(obj, filename) {
  const jsonStr = JSON.stringify(obj, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 250);
}

function exportPanchangProfileJson(profile) {
  if (!profile) {
    if (!currentPanchangTableRows || currentPanchangTableRows.length === 0) {
      alert("No Panchangam data available to export.");
      return;
    }
    const name = activePanchangaProfile ? activePanchangaProfile.name : "panchanga_session";
    const desc = activePanchangaProfile ? activePanchangaProfile.description : "";
    const scope = activePanchangaProfile ? activePanchangaProfile.profileType : "complete";
    profile = buildCurrentProfilePayload(name, desc, scope, activePanchangaProfile ? activePanchangaProfile.id : null);
  }

  const exportData = {
    app: "e-JATAKA",
    type: "panchanga_profile",
    profileType: profile.profileType || "complete",
    schemaVersion: PANCHANGA_SCHEMA_VERSION,
    exportedAt: getIstTimestamp(),
    profile: profile
  };

  const cleanName = (profile.name || "panchanga_profile").toLowerCase().replace(/[^a-z0-9_-]+/g, "_");
  downloadJsonFile(exportData, `${cleanName}_panchanga_profile.json`);
}

function handleImportPanchangProfileFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const parsed = JSON.parse(event.target.result);

      // Support bulk backup import
      if (parsed.profiles && Array.isArray(parsed.profiles)) {
        const existingProfiles = getSavedPanchangProfiles();
        let importedCount = 0;
        parsed.profiles.forEach(p => {
          if (p && p.records && Array.isArray(p.records)) {
            if (!p.id) p.id = "panchang_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7);
            const exIdx = existingProfiles.findIndex(ep => ep.id === p.id || ep.name.trim().toLowerCase() === p.name.trim().toLowerCase());
            if (exIdx >= 0) {
              existingProfiles[exIdx] = p;
            } else {
              existingProfiles.push(p);
            }
            importedCount++;
          }
        });
        savePanchangProfiles(existingProfiles);
        renderSavedProfilesList();
        alert(`Successfully imported and merged ${importedCount} Panchanga profile(s) from backup!`);
        return;
      }

      let targetProfile = null;
      if (parsed.profile && parsed.profile.records && Array.isArray(parsed.profile.records)) {
        targetProfile = parsed.profile;
      } else if (parsed.records && Array.isArray(parsed.records)) {
        targetProfile = parsed;
      } else {
        throw new Error("Invalid format: JSON does not contain valid Panchanga profile records.");
      }

      if (!targetProfile.name) {
        targetProfile.name = file.name.replace(/\.json$/i, "").replace(/_panchanga_profile$/i, "");
      }
      if (!targetProfile.profileType) {
        targetProfile.profileType = "complete";
      }

      const existingProfiles = getSavedPanchangProfiles();
      const existingSameName = existingProfiles.find(p => p.name.trim().toLowerCase() === targetProfile.name.trim().toLowerCase());

      if (existingSameName) {
        const overwrite = confirm(`A profile named "${targetProfile.name}" already exists.\n\nClick 'OK' to overwrite the existing profile, or 'Cancel' to import as "${targetProfile.name} (Imported)".`);
        if (overwrite) {
          targetProfile.id = existingSameName.id;
          targetProfile.updatedAt = getIstTimestamp();
          const updatedList = existingProfiles.map(p => p.id === existingSameName.id ? targetProfile : p);
          savePanchangProfiles(updatedList);
        } else {
          targetProfile.id = "panchang_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7);
          targetProfile.name = `${targetProfile.name} (Imported)`;
          targetProfile.updatedAt = getIstTimestamp();
          savePanchangProfiles([targetProfile, ...existingProfiles]);
        }
      } else {
        if (!targetProfile.id) {
          targetProfile.id = "panchang_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7);
        }
        targetProfile.updatedAt = getIstTimestamp();
        savePanchangProfiles([targetProfile, ...existingProfiles]);
      }

      renderSavedProfilesList();

      const openNow = confirm(`Profile "${targetProfile.name}" (${targetProfile.profileType === "selected" ? "Selected Dates" : "Complete Table"}) successfully imported!\n\nDo you want to open it right now?`);
      if (openNow) {
        if (isPanchangaDirty) {
          const proceed = confirm(`You have unsaved changes in your current session.\n\nClick 'OK' to discard unsaved changes and open the imported profile.`);
          if (!proceed) return;
        }
        restorePanchangProfile(targetProfile);
        closeSavedProfilesModal();
      }
    } catch (err) {
      console.error("Error importing profile:", err);
      alert(`Failed to import profile: ${err.message}`);
    }
  };
  reader.readAsText(file);
}

function restorePanchangProfile(profile) {
  if (!profile || !Array.isArray(profile.records) || profile.records.length === 0) {
    alert("Cannot restore profile: Invalid or empty profile records.");
    return false;
  }

  try {
    // 1. Restore Location & calculation inputs
    if (profile.startDate) document.getElementById("panchangStartDate").value = profile.startDate;
    if (profile.endDate) document.getElementById("panchangEndDate").value = profile.endDate;
    if (profile.ayanMode !== undefined) document.getElementById("panchangAyanamsha").value = profile.ayanMode;

    if (profile.isManualLocation) {
      if (pPillManual) pPillManual.click();
      if (document.getElementById("pCustomLat")) document.getElementById("pCustomLat").value = profile.lat;
      if (document.getElementById("pCustomLon")) document.getElementById("pCustomLon").value = profile.lon;
      if (document.getElementById("pCustomAlt")) document.getElementById("pCustomAlt").value = profile.alt;
      if (document.getElementById("pCustomCityName")) document.getElementById("pCustomCityName").value = profile.cityName;
    } else {
      if (pPillPreset) pPillPreset.click();
      const pPresetCity = document.getElementById("pPresetCity");
      if (pPresetCity && profile.presetCityKey && CITIES[profile.presetCityKey]) {
        pPresetCity.value = profile.presetCityKey;
      } else if (pPresetCity) {
        const key = Object.keys(CITIES).find(k => CITIES[k].name === profile.cityName);
        if (key) pPresetCity.value = key;
      }
    }

    // 2. Restore active profile state & badges
    activePanchangaProfile = profile;
    updateActiveProfileBadges();

    // 3. Restore data structures
    currentPanchangTableRows = profile.records;
    selectedPanchangDates = new Set(profile.selectedDates || []);

    // 4. Restore filters
    currentSelectedMasaIds = new Set(profile.selectedMasaIds || []);
    currentMasaFilterLabel = profile.masaFilterLabel || "All Masas";
    syncMasaCheckboxUI();

    isFavorableOnlyActive = !!profile.isFavorableOnlyActive;
    updateFavorableToggleButton();

    isSelectedOnlyActive = !!profile.isSelectedOnlyActive;
    updateSelectedToggleButton();

    const searchInput = document.getElementById("tableFilterInput");
    if (searchInput) searchInput.value = profile.searchQuery || "";

    // 5. Restore table rows DOM without recalculating!
    const tbody = document.getElementById("panchangRangeTableBody");
    if (tbody) {
      tbody.innerHTML = "";
      profile.records.forEach((row, i) => {
        const tr = createPanchangRowDOM(row, i);
        tbody.appendChild(tr);
      });
    }

    // 6. Apply filters & sync checkbox UI
    applyPanchangTableFilters();

    // 7. Update heading & subtitle
    const rangeHeading = document.getElementById("tableRangeHeading");
    const rangeSub = document.getElementById("tableRangeSub");
    const typeTitle = profile.profileType === "selected" ? "⭐ Selected Dates Profile" : "📊 Complete Table Profile";
    if (rangeHeading) {
      rangeHeading.textContent = `📅 Daily Panchangam Details Table (${typeTitle}: ${profile.records.length} Days)`;
    }
    if (rangeSub && (!currentMasaFilterLabel || currentMasaFilterLabel === "All Masas")) {
      rangeSub.textContent = `Profile: ${profile.name} • Location: ${profile.cityName} • Ayanamsha: ${document.getElementById("panchangAyanamsha")?.selectedOptions[0]?.text || 'Lahiri'}`;
    }

    // 8. Render first day's detail sub-tabs immediately from restored data without recalculating!
    if (profile.records[0] && profile.records[0].calc) {
      renderPanchangUI(profile.records[0].calc);
    }

    // 9. Reset dirty state
    setPanchangDirty(false);
    return true;
  } catch (err) {
    console.error("Error restoring profile:", err);
    alert(`Failed to restore profile "${profile.name}": ${err.message}`);
    return false;
  }
}

// Panchanga Profile Bar Button Listeners
document.getElementById("btnSavePanchangProfile")?.addEventListener("click", openSaveProfileModal);
document.getElementById("btnOpenPanchangProfile")?.addEventListener("click", openSavedProfilesModal);
document.getElementById("btnUpdatePanchangProfile")?.addEventListener("click", handleUpdatePanchangProfile);
document.getElementById("btnRenamePanchangProfile")?.addEventListener("click", () => openRenameProfileModal());
document.getElementById("btnExportPanchangProfile")?.addEventListener("click", () => exportPanchangProfileJson());
document.getElementById("btnImportPanchangProfile")?.addEventListener("click", () => {
  document.getElementById("importPanchangProfileInput")?.click();
});
document.getElementById("btnImportFromOpenModal")?.addEventListener("click", () => {
  document.getElementById("importPanchangProfileInput")?.click();
});

document.getElementById("importPanchangProfileInput")?.addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (file) {
    handleImportPanchangProfileFile(file);
  }
  e.target.value = "";
});

// Backup & Data Modal Handlers (in Settings)
document.getElementById("btnModalExportJson")?.addEventListener("click", () => {
  const profiles = getSavedPanchangProfiles();
  const backupData = {
    app: "e-JATAKA",
    type: "panchanga_profiles_backup",
    version: "2.0",
    schemaVersion: PANCHANGA_SCHEMA_VERSION,
    exportedAt: getIstTimestamp(),
    count: profiles.length,
    profiles: profiles
  };
  const dateStr = getIstDateString();
  downloadJsonFile(backupData, `ejataka_panchanga_profiles_backup_${dateStr}.json`);
});

document.getElementById("btnModalImportJson")?.addEventListener("click", () => {
  document.getElementById("importPanchangProfileInput")?.click();
});

// Save Modal Listeners
document.getElementById("btnCloseSavePanchangModal")?.addEventListener("click", closeSaveProfileModal);
document.getElementById("btnCancelSavePanchangModal")?.addEventListener("click", closeSaveProfileModal);
document.getElementById("btnConfirmSavePanchangProfile")?.addEventListener("click", handleSavePanchangProfile);
document.querySelectorAll('input[name="panchangProfileScope"]').forEach(radio => {
  radio.addEventListener("change", updateSaveProfileModalSummary);
});
document.getElementById("savePanchangProfileName")?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    handleSavePanchangProfile();
  }
});

// Rename Modal Listeners
document.getElementById("btnCloseRenamePanchangModal")?.addEventListener("click", closeRenameProfileModal);
document.getElementById("btnCancelRenamePanchangModal")?.addEventListener("click", closeRenameProfileModal);
document.getElementById("btnConfirmRenamePanchangProfile")?.addEventListener("click", handleRenamePanchangProfile);
document.getElementById("renamePanchangProfileInput")?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    handleRenamePanchangProfile();
  }
});

// Open Modal Listeners
document.getElementById("btnCloseOpenPanchangModal")?.addEventListener("click", closeSavedProfilesModal);
document.getElementById("btnCloseOpenPanchangModalFooter")?.addEventListener("click", closeSavedProfilesModal);
document.getElementById("searchSavedPanchangProfilesInput")?.addEventListener("input", (e) => {
  renderSavedProfilesList(e.target.value);
});

// Header Checkbox & Filter Changes mark session dirty
document.getElementById("chkSelectAllHeader")?.addEventListener("change", () => {
  setPanchangDirty(true);
});

// =========================================================================
// Muhurthams Tab Controller (Profile Selection, Date Picker & D1 Chart)
// =========================================================================
let currentMuhuratProfileRecords = [];

function populateMuhuratProfileDropdown() {
  const select = document.getElementById("muhuratProfileSelect");
  if (!select) return;

  const currentVal = select.value;
  select.innerHTML = "";

  // 1. Current Active Session Option
  const activeOpt = document.createElement("option");
  activeOpt.value = "__active__";
  if (activePanchangaProfile) {
    const typeLabel = activePanchangaProfile.profileType === "selected" ? "Selected Dates" : "Complete Table";
    activeOpt.textContent = `[Active] ${activePanchangaProfile.name} (${typeLabel})`;
  } else {
    const rowCount = currentPanchangTableRows ? currentPanchangTableRows.length : 0;
    activeOpt.textContent = `Current Active Table (${rowCount} dates)`;
  }
  select.appendChild(activeOpt);

  // 2. Saved Profiles from localStorage
  const savedProfiles = getSavedPanchangProfiles();
  savedProfiles.forEach(p => {
    const opt = document.createElement("option");
    opt.value = p.id;
    const typeLabel = p.profileType === "selected" ? "Selected" : "Full";
    const count = p.records ? p.records.length : (p.totalDays || 0);
    opt.textContent = `${p.name} [${typeLabel}: ${count}d]`;
    select.appendChild(opt);
  });

  // Restore value if still valid
  if (currentVal && Array.from(select.options).some(o => o.value === currentVal)) {
    select.value = currentVal;
  } else {
    select.value = "__active__";
  }
}

function populateMuhuratDateDropdown(profileId) {
  const select = document.getElementById("muhuratDateSelect");
  if (!select) return;

  const currentVal = select.value;
  select.innerHTML = "";

  let records = [];
  if (profileId === "__active__") {
    records = currentPanchangTableRows || [];
  } else {
    const profiles = getSavedPanchangProfiles();
    const found = profiles.find(p => p.id === profileId);
    records = (found && found.records) ? found.records : [];
  }

  currentMuhuratProfileRecords = records;

  if (records.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "No dates available in this profile";
    select.appendChild(opt);
    return;
  }

  records.forEach((r) => {
    const opt = document.createElement("option");
    opt.value = r.date;
    const favIcon = r.isFavorable ? "⭐ " : "";
    opt.textContent = `${favIcon}${r.date} (${r.dayShort}) - ${r.paksaTithi}, ${r.nakshatra}`;
    select.appendChild(opt);
  });

  // Restore previous date if present, or select first date
  if (currentVal && records.some(r => r.date === currentVal)) {
    select.value = currentVal;
  } else if (records.length > 0) {
    select.value = records[0].date;
  }

  if (select.value) {
    renderMuhuratDateDetails(select.value, currentMuhuratActiveTime);
  }
}

let currentMuhuratActiveTime = null;
let activeMuhurthaEventId = "marriage";

function formatMins12(m) {
  const normalized = ((m % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')} ${ampm}`;
}

function parseTimeString(timeStr) {
  if (!timeStr) return { hour: 6, min: 0, sec: 0 };
  const str = timeStr.trim();
  const isPM = str.toUpperCase().includes("PM");
  const isAM = str.toUpperCase().includes("AM");
  const numParts = str.replace(/[^0-9:]/g, "").split(":");
  let h = parseInt(numParts[0] || "6", 10);
  let m = parseInt(numParts[1] || "0", 10);
  let s = parseInt(numParts[2] || "0", 10);
  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;
  return { hour: h, min: m, sec: s };
}

function formatTime12Display(hour, min, sec = 0) {
  const ampm = hour >= 12 ? "PM" : "AM";
  const h12 = (hour % 12) || 12;
  const mStr = String(min).padStart(2, "0");
  const sStr = String(sec).padStart(2, "0");
  return `${String(h12).padStart(2, "0")}:${mStr}:${sStr} ${ampm}`;
}

function calculateHoroscopeForMuhurat(row, timeObj) {
  const [yearStr, monthStr, dayStr] = row.date.split("-");
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);
  const hour = timeObj.hour;
  const min = timeObj.min;
  const sec = timeObj.sec || 0;

  const lat = (row.calc && row.calc.lat !== undefined) ? row.calc.lat : 17.385;
  const lon = (row.calc && row.calc.lon !== undefined) ? row.calc.lon : 78.487;
  const ayanMode = (row.calc && row.calc.ayanMode !== undefined) ? row.calc.ayanMode : 1;
  const houseSys = "W"; // Whole Sign default for Vedic Rasi Chart

  // Local timezone offset in hours. Standard IST is 5.5 hours (+05:30).
  const tzOffset = 5.5;
  let utHour = hour + (min / 60.0) + (sec / 3600.0) - tzOffset;
  let dayOffset = 0;
  if (utHour < 0) {
    utHour += 24.0;
    dayOffset = -1;
  } else if (utHour >= 24.0) {
    utHour -= 24.0;
    dayOffset = 1;
  }

  const jd = panchangam.p_julday(year, month, day + dayOffset, utHour, 1);
  const houses = panchangam.calculate_houses(jd, lat, lon, houseSys, ayanMode);
  const lagnaLong = houses.ascendant;
  const lagnaRasi = Math.floor(lagnaLong / 30);
  const lagnaDeg = lagnaLong % 30;
  const lagnaNak = getNakshatraInfo(lagnaLong);

  const rawPlanets = panchangam.calculate_planets(jd, ayanMode);
  const items = Array.from({ length: 12 }, () => []);

  const timeFormatted = formatTime12Display(hour, min, sec);
  items[lagnaRasi].push({
    isLagna: true,
    label: "Asc",
    stateTag: "",
    degText: formatShortDeg(lagnaDeg),
    fullTitle: `Ascendant (Lagna at ${timeFormatted})`,
    exactDeg: formatDMS(lagnaDeg),
    rasiName: RASIS[lagnaRasi].name,
    nakshatra: lagnaNak.name,
    pada: lagnaNak.pada,
    nakLord: lagnaNak.lord,
    dignity: "Lagna Cusp",
    motion: "Direct",
    combust: "",
    vargaInfo: "Muhurtham Chart"
  });

  let sunLong = 0;
  let moonLong = 0;

  if (Array.isArray(rawPlanets)) {
    rawPlanets.forEach(p => {
      if (p.name === "Sun" || p.id === 0) sunLong = p.longitude;
      if (p.name === "Moon" || p.id === 1) moonLong = p.longitude;

      const rasiIdx = Math.floor(p.longitude / 30);
      const nak = getNakshatraInfo(p.longitude);
      let stateTag = "";
      if (p.is_retrograde && p.name !== "Rahu" && p.name !== "Ketu") stateTag = "(R)";
      if (p.is_combust) stateTag += "(C)";

      items[rasiIdx].push({
        isLagna: false,
        label: (PLANET_ABBR[(p.name || "").toLowerCase()] || PLANET_SHORT_NAMES[p.name] || p.name.slice(0, 2)),
        stateTag: stateTag,
        degText: formatShortDeg(p.longitude % 30),
        fullTitle: `${p.name} ${stateTag} (${p.dignity || "Neutral"})`,
        exactDeg: formatDMS(p.longitude % 30),
        rasiName: RASIS[rasiIdx].name,
        nakshatra: nak.name,
        pada: nak.pada,
        nakLord: nak.lord,
        dignity: p.dignity || "Neutral",
        motion: p.is_retrograde ? "Retrograde (R)" : "Direct",
        combust: p.is_combust ? "Combust (C)" : "",
        vargaInfo: "Muhurtham Chart"
      });
    });
  }

  // Dynamic calculation of the 5 Angas at this exact moment:
  const diff = (moonLong - sunLong + 360.0) % 360.0;
  const tithiIndex = Math.floor(diff / 12.0) + 1; // 1 to 30
  const isShukla = tithiIndex <= 15;
  const paksaStr = isShukla ? "Shukla" : "Krishna";
  const teluguPaksha = isShukla ? "శుక్ల" : "కృష్ణ";
  const tName = TELUGU_TITHIS[tithiIndex] || TITHI_NAMES[tithiIndex] || `Tithi #${tithiIndex}`;
  const dynamicTithi = `${teluguPaksha} ${tName} (#${tithiIndex})`;

  const moonNak = getNakshatraInfo(moonLong);
  const nakName = TELUGU_NAKSHATRAS[moonNak.index + 1] || moonNak.name;
  const dynamicNak = `${nakName} (పాద ${moonNak.pada})`;

  const yogaIndex = Math.floor(((sunLong + moonLong) % 360.0) / (360.0 / 27.0)) + 1;
  const yogaName = TELUGU_YOGAS[yogaIndex] || `Yoga #${yogaIndex}`;
  const dynamicYoga = `${yogaName} (#${yogaIndex})`;

  const karanaIndex = Math.floor(diff / 6.0) + 1;
  let karanaName = "";
  if (karanaIndex === 1) karanaName = "Kimstughna";
  else if (karanaIndex === 58) karanaName = "Shakuni";
  else if (karanaIndex === 59) karanaName = "Chatushpada";
  else if (karanaIndex === 60) karanaName = "Naga";
  else {
    const cycling = ["Bava", "Balava", "Kaulava", "Taitila", "Garaja", "Vanija", "Vishti"];
    karanaName = cycling[(karanaIndex - 2) % 7];
  }
  const dynamicKarana = `${karanaName} (#${karanaIndex})`;

  return {
    jd,
    lagnaRasi,
    lagnaDeg,
    items,
    sunLong,
    moonLong,
    rawPlanets,
    dynamicAngas: {
      tithi: dynamicTithi,
      tithiIndex: tithiIndex,
      paksaTithi: tName,
      nakshatra: dynamicNak,
      nakshatraIndex: moonNak.index + 1,
      nakLord: moonNak.lord,
      yoga: dynamicYoga,
      yogaIndex: yogaIndex,
      karana: dynamicKarana,
      karanaIndex: karanaIndex
    }
  };
}

function renderMuhuratDateDetails(dateStr, customTime = null) {
  if (!currentMuhuratProfileRecords || currentMuhuratProfileRecords.length === 0) {
    if (currentPanchangTableRows && currentPanchangTableRows.length > 0) {
      currentMuhuratProfileRecords = currentPanchangTableRows;
    } else {
      return;
    }
  }
  let row = currentMuhuratProfileRecords.find(r => r.date === dateStr);
  if (!row && currentPanchangTableRows && currentPanchangTableRows.length > 0) {
    row = currentPanchangTableRows.find(r => r.date === dateStr) || currentPanchangTableRows[0];
  }
  if (!row || !row.calc || !row.calc.pData) return;

  const pData = row.calc.pData;

  // Determine effective time: preserve active time, or default to current real-time
  if (!customTime) {
    if (currentMuhuratActiveTime) {
      customTime = currentMuhuratActiveTime;
    } else {
      const now = new Date();
      customTime = {
        hour: now.getHours(),
        min: now.getMinutes(),
        sec: now.getSeconds(),
        isCustom: true,
        isLive: true
      };
      currentMuhuratActiveTime = customTime;
    }
  }

  // Compute exact astrological chart and angas at this active time
  const calculated = calculateHoroscopeForMuhurat(row, customTime);
  const lagnaRasi = calculated.lagnaRasi;
  const lagnaDeg = calculated.lagnaDeg;
  const chartItems = calculated.items;
  const timeFormatted = formatTime12Display(customTime.hour, customTime.min, customTime.sec);

  // 1. Header & Date Format
  const formattedEl = document.getElementById("muhuratDateFormatted");
  if (formattedEl) formattedEl.textContent = `${row.date} (${row.dayShort})`;

  const dayHeaderEl = document.getElementById("muhuratDayHeader");
  if (dayHeaderEl) dayHeaderEl.textContent = `📅 ${row.date} - ${row.vaara} (${timeFormatted})`;

  // 2. Dynamic Angas Display for Active Time
  if (document.getElementById("muhuratTithiVal")) {
    document.getElementById("muhuratTithiVal").textContent = calculated.dynamicAngas.tithi;
  }
  if (document.getElementById("muhuratTithiTime")) {
    document.getElementById("muhuratTithiTime").textContent = row.tithiEndTime ? `Ends: ${row.tithiEndTime}` : "Full Day";
  }

  if (document.getElementById("muhuratVaraVal")) document.getElementById("muhuratVaraVal").textContent = row.vaara;
  if (document.getElementById("muhuratVaraLord")) document.getElementById("muhuratVaraLord").textContent = `Lord: ${pData.vara_name || ''}`;

  if (document.getElementById("muhuratNakVal")) {
    document.getElementById("muhuratNakVal").textContent = calculated.dynamicAngas.nakshatra;
  }
  if (document.getElementById("muhuratNakTime")) {
    document.getElementById("muhuratNakTime").textContent = row.nakshatraEndTime ? `Ends: ${row.nakshatraEndTime}` : "Full Day";
  }

  if (document.getElementById("muhuratYogaVal")) {
    document.getElementById("muhuratYogaVal").textContent = calculated.dynamicAngas.yoga;
  }
  if (document.getElementById("muhuratYogaTime")) {
    document.getElementById("muhuratYogaTime").textContent = row.yogaEndTime ? `Ends: ${row.yogaEndTime}` : "Full Day";
  }

  if (document.getElementById("muhuratKaranaVal")) {
    document.getElementById("muhuratKaranaVal").textContent = calculated.dynamicAngas.karana;
  }
  if (document.getElementById("muhuratKaranaTime")) {
    document.getElementById("muhuratKaranaTime").textContent = row.karanaEndTime ? `Ends: ${row.karanaEndTime}` : "Full Day";
  }

  if (document.getElementById("muhuratSunVal")) document.getElementById("muhuratSunVal").textContent = `${row.sunrise} / ${row.sunset}`;

  const dinaMs = (pData.sunset > pData.sunrise) ? (pData.sunset - pData.sunrise) : 43200000;
  const dinaHrs = Math.floor(dinaMs / 3600000);
  const dinaMins = Math.floor((dinaMs % 3600000) / 60000);
  if (document.getElementById("muhuratDinaMana")) document.getElementById("muhuratDinaMana").textContent = `Dina: ${dinaHrs}h ${dinaMins}m`;

  // 3. Calendar Context
  if (document.getElementById("muhuratMasaVal")) document.getElementById("muhuratMasaVal").textContent = row.masa;
  if (document.getElementById("muhuratRutuVal")) document.getElementById("muhuratRutuVal").textContent = row.rutu;
  if (document.getElementById("muhuratAyanaVal")) document.getElementById("muhuratAyanaVal").textContent = row.ayana;
  if (document.getElementById("muhuratSamvatVal")) document.getElementById("muhuratSamvatVal").textContent = row.samvatName;
  if (document.getElementById("muhuratRemarkVal")) {
    const rem = row.remark && row.remark !== "-" ? `⚠️ Astangata / Combust: ${row.remark}` : "✨ Graha Sthiti: Normal";
    document.getElementById("muhuratRemarkVal").textContent = rem;
  }

  // 4. Badges (Shuddhi & City)
  const shuddhiBadge = document.getElementById("muhuratShuddhiBadge");
  if (shuddhiBadge) {
    if (row.effectiveDateClass === "shuddhi-auspicious") {
      shuddhiBadge.textContent = "Auspicious Date";
      shuddhiBadge.style.background = "#dcfce7";
      shuddhiBadge.style.color = "#14532d";
      shuddhiBadge.style.borderColor = "#86efac";
    } else if (row.effectiveDateClass === "shuddhi-medium") {
      shuddhiBadge.textContent = "Medium Date";
      shuddhiBadge.style.background = "#fef9c3";
      shuddhiBadge.style.color = "#713f12";
      shuddhiBadge.style.borderColor = "#fde047";
    } else if (row.effectiveDateClass === "shuddhi-inauspicious") {
      shuddhiBadge.textContent = "Inauspicious Date";
      shuddhiBadge.style.background = "#fee2e2";
      shuddhiBadge.style.color = "#7f1d1d";
      shuddhiBadge.style.borderColor = "#fca5a5";
    } else {
      shuddhiBadge.textContent = "Unclassified";
      shuddhiBadge.style.background = "var(--bg-surface-subtle)";
      shuddhiBadge.style.color = "var(--text-main)";
      shuddhiBadge.style.borderColor = "var(--border-color)";
    }
  }

  const cityBadge = document.getElementById("muhuratCityBadge");
  if (cityBadge) cityBadge.textContent = `📍 ${row.calc.cityName || 'Hyderabad'}`;

  // 5. Active Time Indicators
  const timeDisplay = document.getElementById("muhuratActiveTimeDisplay");
  const timeBadge = document.getElementById("muhuratTimeStatusBadge");
  const modeTag = customTime.isSunrise ? "(Sunrise)" : (customTime.isLive ? "(Real-Time Now)" : "(Selected Time)");

  if (timeDisplay) timeDisplay.textContent = `${timeFormatted} ${modeTag}`;
  if (timeBadge) {
    timeBadge.textContent = `⏱️ ${timeFormatted}`;
    timeBadge.style.color = "var(--primary)";
    timeBadge.style.fontWeight = "700";
  }

  const timeTitle = `D1 Rashi Chart (${timeFormatted})`;
  const timeSub = `⏱️ Muhurtham: ${timeFormatted} | Lagna: ${formatDMS(lagnaDeg)} in ${RASIS[lagnaRasi].name}`;

  // 6. Update Banner Planets and Degrees
  if (document.getElementById("pBannerSunSign")) {
    const sunRasi = Math.floor(calculated.sunLong / 30);
    document.getElementById("pBannerSunSign").textContent = `${RASIS[sunRasi].name} (${formatDMS(calculated.sunLong % 30)})`;
  }
  if (document.getElementById("pBannerMoonSign")) {
    const moonRasi = Math.floor(calculated.moonLong / 30);
    document.getElementById("pBannerMoonSign").textContent = `${RASIS[moonRasi].name} (${formatDMS(calculated.moonLong % 30)})`;
  }

  // 7. Render D1 Rashi Chart on Left
  renderSouthGrid("muhuratSouthGrid", lagnaRasi, chartItems, "D1 Rashi Chart", timeTitle, true);

  const lagnaBadge = document.getElementById("muhuratLagnaBadge");
  if (lagnaBadge) lagnaBadge.textContent = `Lagna: ${RASIS[lagnaRasi].name} (${formatShortDeg(lagnaDeg)})`;

  const chartSub = document.getElementById("muhuratChartSubtitle");
  if (chartSub) chartSub.textContent = timeSub;

  // 8. Update Inauspicious & Auspicious Timings below
  renderPanchangUI(row.calc);

  // 9. Update MUH (Muhurtha Details) Sub-Tab
  updateMuhurthaTabDetails(row, customTime, lagnaRasi, lagnaDeg, pData, calculated);
}

// 30 Classical Vedic Muhurthas
const MUHURTHA_NAMES_30 = [
  "Rudra", "Ahi", "Mitra", "Pitru", "Vasu",
  "Varah", "Vishvedeva", "Vidhi", "Satmukhi", "Puruhut",
  "Vahini", "Naktankara", "Varuna", "Aryama", "Bhaga",
  "Girish", "Ajpad", "Ahir", "Budhnya", "Pushya",
  "Ashwini", "Yama", "Agni", "Vidhatra", "Kanda",
  "Aditi Jiva/Amrit", "Vishnu", "Yumigadyuti", "Brahma", "Samudram"
];

function updateMuhurthaTabDetails(row, customTime, lagnaRasi, lagnaDeg, pData, calculated) {
  function timeStrToMinutes(str) {
    if (!str) return 373;
    const isPM = str.toUpperCase().includes("PM");
    const isAM = str.toUpperCase().includes("AM");
    const parts = str.replace(/[^0-9:]/g, "").split(":");
    let h = parseInt(parts[0] || "6", 10);
    let m = parseInt(parts[1] || "0", 10);
    if (isPM && h < 12) h += 12;
    if (isAM && h === 12) h = 0;
    return h * 60 + m;
  }

  const currentTotalMins = customTime.hour * 60 + customTime.min;
  const timeFormatted = formatMins12(currentTotalMins);
  const lat = (row.calc && row.calc.lat !== undefined) ? row.calc.lat : 17.385;
  const lon = (row.calc && row.calc.lon !== undefined) ? row.calc.lon : 78.487;
  const ayanMode = (row.calc && row.calc.ayanMode !== undefined) ? row.calc.ayanMode : 1;
  const houseSys = 'W';

  // 1. Lagna Position & Exact Rising Span (Local Rasi-Mana)
  const deg = Math.floor(lagnaDeg);
  const min = Math.floor((lagnaDeg % 1) * 60);
  const degFormatted = `${deg}°${min.toString().padStart(2, '0')}'`;
  const pct = Math.min(100, Math.max(0, Math.round((lagnaDeg / 30) * 100)));

  const posEl = document.getElementById("muhLagnaPositionVal");
  if (posEl) {
    posEl.textContent = `${degFormatted} (${pct}%)`;
  }

  function normAngleDiff(a, b) {
    let diff = (a - b) % 360.0;
    if (diff > 180.0) diff -= 360.0;
    if (diff < -180.0) diff += 360.0;
    return diff;
  }

  // Exact numerical root finder using Secant method for local sign entry and exit (oblique ascension Rasi-Mana)
  let isLagnaRisingValid = false;
  let startMins = currentTotalMins - Math.round((lagnaDeg / 30) * 120);
  let endMins = currentTotalMins + Math.round(((30 - lagnaDeg) / 30) * 120);
  let lagnaDuration = endMins - startMins;

  if (typeof panchangam !== "undefined" && panchangam.calculate_houses && calculated && calculated.jd) {
    try {
      const cJd = calculated.jd;
      const getAsc = (t) => panchangam.calculate_houses(t, lat, lon, houseSys, ayanMode).ascendant;
      const targetEntry = (lagnaRasi * 30.0) % 360.0;
      const targetExit = ((lagnaRasi + 1) * 30.0) % 360.0;

      // 1. Solve Entry (searching backwards from cJd)
      let t0_entry = cJd;
      let d0_entry = normAngleDiff(getAsc(t0_entry), targetEntry);
      let t1_entry = cJd - (lagnaDeg / 360.0) - 0.002;
      let d1_entry = normAngleDiff(getAsc(t1_entry), targetEntry);
      let jdEntry = t1_entry;
      let resEntry = Math.abs(d1_entry);

      for (let iter = 0; iter < 10; iter++) {
        if (Math.abs(d1_entry) < 0.0001) {
          jdEntry = t1_entry;
          resEntry = Math.abs(d1_entry);
          break;
        }
        const deltaD = d1_entry - d0_entry;
        const deltaT = t1_entry - t0_entry;
        if (Math.abs(deltaD) < 1e-9) break;
        const vel = deltaD / deltaT;
        const tNext = t1_entry - (d1_entry / vel);
        t0_entry = t1_entry;
        d0_entry = d1_entry;
        t1_entry = tNext;
        d1_entry = normAngleDiff(getAsc(t1_entry), targetEntry);
        jdEntry = t1_entry;
        resEntry = Math.abs(d1_entry);
      }

      // 2. Solve Exit (searching forwards from cJd)
      let t0_exit = cJd;
      let d0_exit = normAngleDiff(getAsc(t0_exit), targetExit);
      let t1_exit = cJd + ((30.0 - lagnaDeg) / 360.0) + 0.002;
      let d1_exit = normAngleDiff(getAsc(t1_exit), targetExit);
      let jdExit = t1_exit;
      let resExit = Math.abs(d1_exit);

      for (let iter = 0; iter < 10; iter++) {
        if (Math.abs(d1_exit) < 0.0001) {
          jdExit = t1_exit;
          resExit = Math.abs(d1_exit);
          break;
        }
        const deltaD = d1_exit - d0_exit;
        const deltaT = t1_exit - t0_exit;
        if (Math.abs(deltaD) < 1e-9) break;
        const vel = deltaD / deltaT;
        const tNext = t1_exit - (d1_exit / vel);
        t0_exit = t1_exit;
        d0_exit = d1_exit;
        t1_exit = tNext;
        d1_exit = normAngleDiff(getAsc(t1_exit), targetExit);
        jdExit = t1_exit;
        resExit = Math.abs(d1_exit);
      }

      const durDays = jdExit - jdEntry;
      const durMinsCalc = durDays * 1440.0;

      // Residual & Transition validation checks
      if (resEntry < 0.001 && resExit < 0.001 && durMinsCalc >= 45 && durMinsCalc <= 240 && jdEntry <= cJd && jdExit >= cJd) {
        const offsetStartMins = Math.round((jdEntry - cJd) * 1440.0);
        const offsetEndMins = Math.round((jdExit - cJd) * 1440.0);
        startMins = currentTotalMins + offsetStartMins;
        endMins = currentTotalMins + offsetEndMins;
        lagnaDuration = endMins - startMins;
        isLagnaRisingValid = true;
      }
    } catch (_) { }
  }

  const lagnaStartStr = formatMins12(startMins);
  const lagnaEndStr = formatMins12(endMins);

  const spanEl = document.getElementById("muhLagnaSpanVal");
  if (spanEl) spanEl.textContent = `${lagnaStartStr} - ${lagnaEndStr}`;

  // 2. Core Middle Lagna Span (+30m to start, -30m to end)
  const coreStartStr = formatMins12(startMins + 30);
  const coreEndStr = formatMins12(endMins - 30);
  const lagnaName = RASIS[lagnaRasi] ? RASIS[lagnaRasi].name : "Taurus";

  const coreTitleEl = document.getElementById("muhCoreLagnaTitle");
  if (coreTitleEl) coreTitleEl.textContent = `⚖️ ${lagnaName} Lagna:`;

  const coreSpanEl = document.getElementById("muhCoreLagnaSpan");
  if (coreSpanEl) coreSpanEl.textContent = `${coreStartStr} to ${coreEndStr}`;

  // 3. Lagna Tyajyamu (Classical Rasi Visha Ghatika starting points per B. V. Raman Muhurtha Ch. VI p. 38 & Kalaprakasika Ch. XII)
  // Starting ghatikas: Mesha:50, Vrishabha:40, Mithuna:30, Kataka:20, Simha:10, Kanya:20, Tula:30, Vrischika:40, Dhanus:50, Makara:10, Kumbha:20, Meena:30
  const RASI_TYAJYA_START_GHATIKAS = [50, 40, 30, 20, 10, 20, 30, 40, 50, 10, 20, 30];
  const tyajyaStartGhatika = RASI_TYAJYA_START_GHATIKAS[lagnaRasi] !== undefined ? RASI_TYAJYA_START_GHATIKAS[lagnaRasi] : 30;
  // Start and end calculated independently from sign-entry instant (avoiding double-rounding drift per Requirement A.7)
  const calcTyajyaStartMins = startMins + Math.round((lagnaDuration * tyajyaStartGhatika) / 60.0);
  const calcTyajyaEndMins = startMins + Math.round((lagnaDuration * (tyajyaStartGhatika + 4.0)) / 60.0);
  const tyajyaStart = formatMins12(calcTyajyaStartMins);
  const tyajyaEnd = formatMins12(calcTyajyaEndMins);
  const tyajyaEl = document.getElementById("muhLagnaTyajyamVal");
  if (tyajyaEl) {
    tyajyaEl.textContent = isLagnaRisingValid ? `${tyajyaStart} - ${tyajyaEnd}` : `${tyajyaStart} - ${tyajyaEnd} (Est)`;
  }

  // 4. Pushkaraamsha & Pushkara Status
  // Pushkara degrees: Fire: 21, 24 | Earth: 14, 23 | Air: 18, 24 | Water: 8, 19
  const pushkaraDegs = [[21, 24], [14, 23], [18, 24], [8, 19]][lagnaRasi % 4] || [14];
  let nearestPush = pushkaraDegs[0];
  let minDiff = Math.abs(lagnaDeg - pushkaraDegs[0]);
  pushkaraDegs.forEach(pd => {
    const diff = Math.abs(lagnaDeg - pd);
    if (diff < minDiff) { minDiff = diff; nearestPush = pd; }
  });

  const isPushkara = minDiff < 1.0;
  const pushTimeEl = document.getElementById("muhPushkaraamshaTime");
  if (pushTimeEl) pushTimeEl.textContent = `${formatMins12(startMins + 45)} - ${formatMins12(startMins + 75)}`;

  const pushStatusEl = document.getElementById("muhPushkaraStatus");
  if (pushStatusEl) {
    if (isPushkara) {
      pushStatusEl.textContent = `Yes (Active at ${nearestPush}°)`;
      pushStatusEl.style.color = "#15803d";
    } else {
      pushStatusEl.textContent = `No (Nearest: ${nearestPush}°, Diff: ${minDiff.toFixed(2)}°)`;
      pushStatusEl.style.color = "var(--text-main)";
    }
  }

  // 5. Active Muhurtha (Exact 1 of 30 Muhurthas based on Sunrise/Sunset)
  const sunriseMins = timeStrToMinutes(row.sunrise || "06:13 AM");
  const sunsetMins = timeStrToMinutes(row.sunset || "05:46 PM");

  let muhurthaIdx = 0;
  let muhStartMins = 0;
  let muhEndMins = 0;

  if (currentTotalMins >= sunriseMins && currentTotalMins < sunsetMins) {
    // Daytime: 15 Muhurthas (index 0 to 14)
    const dayDuration = sunsetMins - sunriseMins;
    const muhDuration = dayDuration / 15.0;
    const elapsed = currentTotalMins - sunriseMins;
    let idx = Math.floor(elapsed / muhDuration);
    if (idx > 14) idx = 14;
    if (idx < 0) idx = 0;
    muhurthaIdx = idx;
    muhStartMins = Math.round(sunriseMins + idx * muhDuration);
    muhEndMins = Math.round(sunriseMins + (idx + 1) * muhDuration);
  } else {
    // Nighttime: 15 Muhurthas (index 15 to 29)
    const nightDuration = 1440 - (sunsetMins - sunriseMins);
    const muhDuration = nightDuration / 15.0;
    let elapsed = 0;
    if (currentTotalMins >= sunsetMins) {
      elapsed = currentTotalMins - sunsetMins;
    } else {
      elapsed = (1440 - sunsetMins) + currentTotalMins;
    }
    let idx = Math.floor(elapsed / muhDuration);
    if (idx > 14) idx = 14;
    if (idx < 0) idx = 0;
    muhurthaIdx = 15 + idx;
    muhStartMins = Math.round(sunsetMins + idx * muhDuration);
    muhEndMins = Math.round(sunsetMins + (idx + 1) * muhDuration);
  }

  const muhName = MUHURTHA_NAMES_30[muhurthaIdx] || "Samudram";
  const muhurthaNameEl = document.getElementById("muhActiveMuhurthaVal");
  const muhurthaTimeEl = document.getElementById("muhActiveMuhurthaTime");
  if (muhurthaNameEl) muhurthaNameEl.textContent = muhName;
  if (muhurthaTimeEl) muhurthaTimeEl.textContent = `${formatMins12(muhStartMins)} to ${formatMins12(muhEndMins)}`;

  // 6. Panchakam: (Tithi + Vara + Nakshatra + Lagna) % 9
  // Classical 1-based indexing per Sage Parashara & B. V. Raman Ch. VII: Sunday=1..Saturday=7, Mesha=1..Meena=12
  const tithiIdx = (row.calc && row.calc.tithiIndex) ? row.calc.tithiIndex : (pData.tithi_index || 19);
  const rawVara = (row.calc && row.calc.varaIndex !== undefined) ? row.calc.varaIndex : ((pData && pData.vara_index !== undefined) ? pData.vara_index : 4);
  const varaIdx = rawVara + 1; // Convert 0-indexed weekday (0=Sun) to classical 1-based (1=Sun..7=Sat)
  const nakIdx = (row.calc && row.calc.nakIndex) ? row.calc.nakIndex : (pData.nak_index || 4);
  const lIdx = lagnaRasi + 1;

  const total = tithiIdx + varaIdx + nakIdx + lIdx;
  const rem = total % 9;

  let panchakaName = "Subha (Good)";
  let isBad = false;
  if (rem === 1) { panchakaName = "Mrityu (Bad)"; isBad = true; }
  else if (rem === 2) { panchakaName = "Agni (Bad)"; isBad = true; }
  else if (rem === 4) { panchakaName = "Raja (Bad)"; isBad = true; }
  else if (rem === 6) { panchakaName = "Chora (Bad)"; isBad = true; }
  else if (rem === 8) { panchakaName = "Roga (Bad)"; isBad = true; }
  else { panchakaName = "Subha (Good)"; isBad = false; }

  const pVal = document.getElementById("muhPanchakamVal");
  if (pVal) {
    pVal.textContent = panchakaName;
    pVal.style.color = isBad ? "#dc2626" : "#059669";
  }

  const pTot = document.getElementById("muhPanchakamTotal");
  if (pTot) {
    pTot.textContent = `#${total}`;
  }

  // Exact Astronomical Solar Ingress Calculation (16 Ghatikas before & after)
  let exactIngress = null;
  if (typeof panchangam !== "undefined" && panchangam.calculate_planets && calculated && calculated.jd) {
    try {
      const getSun = (t) => {
        const pls = panchangam.calculate_planets(t, ayanMode);
        const s = pls.find(p => p.name.toLowerCase() === "sun") || pls[0];
        return { long: s.longitude, speed: s.speed || 0.9856 };
      };
      const sunNow = getSun(calculated.jd);
      const curDegInSign = sunNow.long % 30.0;
      const targetCusp = curDegInSign >= 15.0
        ? Math.floor(sunNow.long / 30.0) * 30.0 + 30.0
        : Math.floor(sunNow.long / 30.0) * 30.0;
      let jdIter = calculated.jd;
      let convergedIngress = false;
      let finalRes = 999.0;

      for (let iter = 0; iter < 6; iter++) {
        const pos = getSun(jdIter);
        let diff = targetCusp - pos.long;
        if (diff > 180) diff -= 360;
        if (diff < -180) diff += 360;
        finalRes = Math.abs(diff);
        if (finalRes < 0.00001) {
          convergedIngress = true;
          break;
        }
        const dt = diff / pos.speed;
        jdIter += dt;
      }

      if (convergedIngress || finalRes < 0.0001) {
        const elapsedDays = calculated.jd - jdIter;
        const elapsedMinutes = Math.abs(elapsedDays * 1440.0);
        const ingressOffsetMins = Math.round((jdIter - calculated.jd) * 1440.0);
        const ingressTimeTotalMins = currentTotalMins + ingressOffsetMins;
        const windowStartMins = ingressTimeTotalMins - 384;
        const windowEndMins = ingressTimeTotalMins + 384;

        exactIngress = {
          isValid: true,
          ingressJd: jdIter,
          targetCusp: (targetCusp % 360 + 360) % 360,
          elapsedMinutes: Math.round(elapsedMinutes),
          isWithin16Ghatikas: elapsedMinutes <= 384.0,
          isUpcoming: jdIter > calculated.jd,
          windowStartStr: formatMins12(windowStartMins),
          windowEndStr: formatMins12(windowEndMins)
        };
      } else {
        exactIngress = { isValid: false, reason: "Ingress residual exceeded threshold" };
      }
    } catch (err) {
      exactIngress = { isValid: false, reason: err.message };
    }
  }

  // 7. Refactored Muhurtha Evaluation (3 Sections: A. 21 Mahadoshas, B. Time Restrictions, C. Other Rules)
  const varaIndex = (row.calc && row.calc.varaIndex !== undefined) ? row.calc.varaIndex : (pData ? pData.vara_index : 4);

  const ctx = {
    currentTotalMins,
    lagnaRasi,
    lagnaDeg,
    sunLong: calculated ? calculated.sunLong : 0,
    moonLong: calculated ? calculated.moonLong : 0,
    rawPlanets: calculated ? calculated.rawPlanets : [],
    dynamicAngas: calculated ? calculated.dynamicAngas : {},
    sunriseMins,
    sunsetMins,
    varaIndex,
    pData,
    tyajyaStart: calcTyajyaStartMins,
    tyajyaEnd: calcTyajyaEndMins,
    isLagnaRisingValid,
    exactIngress
  };

  const muhurthaEvalResults = evaluateAllSections(ctx, formatMins12);
  renderMuhurthaRightColumn("muhActiveDoshasContainer", muhurthaEvalResults);

  // 8. Event-Specific Bhava Shuddhi & Dosha Apavadas Evaluation
  const bhavaShuddhi = evaluateEventBhavaShuddhi(
    activeMuhurthaEventId,
    lagnaRasi,
    calculated ? calculated.rawPlanets : [],
    calculated ? calculated.moonLong : 0
  );

  const activeApavadas = evaluateDoshaApavadas(
    lagnaRasi,
    calculated ? calculated.rawPlanets : [],
    muhurthaIdx,
    isPushkara
  );

  // 8a. Clean Tarabalam & Chandrabalam Calculation & Display
  const userNak = parseInt(document.getElementById("muhJanmaNakSelect")?.value || localStorage.getItem("ejataka_janma_nak") || "1", 10);
  const userPada = parseInt(document.getElementById("muhJanmaPadaSelect")?.value || localStorage.getItem("ejataka_janma_pada") || "1", 10);

  const transitNakIdx = (calculated && calculated.moonLong !== undefined)
    ? (Math.floor((calculated.moonLong % 360) / (360 / 27)) + 1)
    : (pData && pData.nakshatra_index ? pData.nakshatra_index : 1);
  const transitMoonRasiIdx = (calculated && calculated.moonLong !== undefined)
    ? Math.floor((calculated.moonLong % 360) / 30.0)
    : 0;

  // Tarabalam
  const TARA_NAMES_ENG = ["Janma", "Sampat", "Vipat", "Kshema", "Pratyak", "Sadhana", "Naidhana", "Mitra", "Parama Mitra"];
  const diffNak = (transitNakIdx - userNak + 27) % 27;
  const taraNum = (diffNak % 9) + 1; // 1 to 9
  const paryaya = Math.floor(diffNak / 9) + 1;
  const taraName = TARA_NAMES_ENG[taraNum - 1] || "Janma";
  const isTaraGood = (taraNum === 2 || taraNum === 4 || taraNum === 6 || taraNum === 8 || taraNum === 9 || (taraNum === 1 && paryaya > 1));
  const taraColor = isTaraGood ? "#16a34a" : (taraNum === 7 ? "#dc2626" : "#d97706");
  const taraEl = document.getElementById("muhTarabalamVal");
  if (taraEl) {
    taraEl.innerHTML = `<span style="color: ${taraColor};">${taraName}</span>`;
  }

  // Chandrabalam
  const userQuarter = (userNak - 1) * 4 + (userPada - 1);
  const userRasi = Math.floor(userQuarter / 9);
  const chandraHouse = ((transitMoonRasiIdx - userRasi + 12) % 12) + 1;
  const isChandraGood = (chandraHouse === 2 || chandraHouse === 3 || chandraHouse === 5 || chandraHouse === 6 || chandraHouse === 7 || chandraHouse === 9 || chandraHouse === 10 || chandraHouse === 11 || (chandraHouse === 1 && !pData.is_krishna_paksha));
  const chandraColor = chandraHouse === 8 ? "#dc2626" : (isChandraGood ? "#16a34a" : "#d97706");
  const chandraEl = document.getElementById("muhChandrabalamVal");
  if (chandraEl) {
    chandraEl.innerHTML = `<span style="color: ${chandraColor};">${chandraHouse}${chandraHouse === 8 ? ' (Chandrashtama)' : ''}</span>`;
  }

  // 8b. Shuddhi & Protective Yogas Display
  const shuddhiLabelEl = document.getElementById("muhShuddhiLabel");
  const shuddhiValEl = document.getElementById("muhShuddhiVal");
  if (shuddhiValEl) {
    if (activeMuhurthaEventId === "marriage") {
      if (shuddhiLabelEl) shuddhiLabelEl.textContent = "💍 Shudhi:";
      if (bhavaShuddhi.isPure) {
        shuddhiValEl.style.color = "#16a34a";
        shuddhiValEl.textContent = "Jamitra Shuddhi : Pure (Clean)";
      } else {
        shuddhiValEl.style.color = "#dc2626";
        shuddhiValEl.textContent = "Jamitri Dosha : Afflicted";
      }
    } else if (activeMuhurthaEventId === "upanayanam") {
      if (shuddhiLabelEl) shuddhiLabelEl.textContent = "🪢 Shudhi:";
      if (bhavaShuddhi.isPure) {
        shuddhiValEl.style.color = "#16a34a";
        shuddhiValEl.textContent = "Ayush Shuddhi : Pure (Clean)";
      } else {
        shuddhiValEl.style.color = "#dc2626";
        shuddhiValEl.textContent = "Ayush Dosha : Afflicted";
      }
    } else if (activeMuhurthaEventId === "grihapravesha") {
      if (shuddhiLabelEl) shuddhiLabelEl.textContent = "🏡 Shudhi:";
      if (bhavaShuddhi.isPure) {
        shuddhiValEl.style.color = "#16a34a";
        shuddhiValEl.textContent = "Vastu Shuddhi : Pure (Clean)";
      } else {
        shuddhiValEl.style.color = "#dc2626";
        shuddhiValEl.textContent = "Vastu Dosha : Afflicted";
      }
    } else if (activeMuhurthaEventId === "grihaarambham") {
      if (shuddhiLabelEl) shuddhiLabelEl.textContent = "🏗️ Shudhi:";
      if (bhavaShuddhi.isPure) {
        shuddhiValEl.style.color = "#16a34a";
        shuddhiValEl.textContent = "Vyaya Shuddhi : Pure (Clean)";
      } else {
        shuddhiValEl.style.color = "#dc2626";
        shuddhiValEl.textContent = "Vyaya Dosha : Afflicted";
      }
    } else {
      if (shuddhiLabelEl) shuddhiLabelEl.textContent = "🌟 Shudhi:";
      shuddhiValEl.style.color = "#16a34a";
      shuddhiValEl.textContent = "Pure (Clean)";
    }
  }

  const protValEl = document.getElementById("muhProtectiveYogasVal");
  if (protValEl) {
    if (activeApavadas && activeApavadas.length > 0) {
      protValEl.style.color = "#16a34a";
      protValEl.textContent = `Yes (${activeApavadas.map(a => a.name).join(", ")})`;
    } else {
      protValEl.style.color = "var(--text-muted)";
      protValEl.textContent = "No";
    }
  }

  // Re-attach listener on the event select dropdown
  const eventSelectEl = document.getElementById("muhEventSelect");
  if (eventSelectEl) {
    eventSelectEl.value = activeMuhurthaEventId;
    eventSelectEl.onchange = (e) => {
      activeMuhurthaEventId = e.target.value;
      const select = document.getElementById("muhuratDateSelect");
      if (select && select.value) {
        renderMuhuratDateDetails(select.value, currentMuhuratActiveTime);
      }
    };
  }

  // 9. Update Muhurtha Patrika (Printable Traditional Card)
  const tithiName = (pData && pData.tithi_name) || (row.paksaTithi) || "Shukla Pratipat";
  const varaName = VARA_NAMES[varaIndex % 7] || "Thursday";
  const nakName = (pData && pData.nak_name) || (row.nakshatra) || "Rohini";
  const yogaName = (pData && pData.yoga_name) || "Siddha";
  const karanaName = (pData && pData.karana_name) || "Bava";
  const eventMeta = MUHURTHA_EVENTS[activeMuhurthaEventId] || MUHURTHA_EVENTS.general;

  renderMuhurthaPatrika("muhuratPatrikaContainer", {
    eventTitle: eventMeta.name,
    eventIcon: eventMeta.icon,
    dateTimeStr: `${row.date} (${row.dayShort}) at ${timeFormatted}`,
    city: (row.calc && row.calc.cityName) || "Hyderabad",
    tithi: tithiName,
    vara: varaName,
    nakshatra: nakName,
    yoga: yogaName,
    karana: karanaName,
    lagna: `${RASIS[lagnaRasi].name} (${formatShortDeg(lagnaDeg)})`,
    lagnaSpan: `${lagnaStartStr} - ${lagnaEndStr}`,
    coreLagna: `${coreStartStr} to ${coreEndStr}`,
    lagnaTyajyam: `${tyajyaStart} - ${tyajyaEnd}`,
    pushkaraStatus: isPushkara ? `Yes (Active at ${nearestPush}°)` : `No (Nearest ${nearestPush}°)`,
    panchakam: `${panchakaName} (#${total})`,
    activeMuhurtha: `${muhName} (${formatMins12(muhStartMins)} to ${formatMins12(muhEndMins)})`,
    bhavaShuddhi,
    apavadas: activeApavadas,
    purityScore,
    doshaSummary: purityScore.gradeTelugu
  });
}

function initMuhuratNatalInputs() {
  const nakSelect = document.getElementById("muhJanmaNakSelect");
  const padaSelect = document.getElementById("muhJanmaPadaSelect");
  if (!nakSelect || !padaSelect) return;

  const NAK_LIST_ENG = [
    "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
    "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
    "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
    "Moola", "Purvashadha", "Uttarashadha", "Shravana", "Dhanishta", "Shatabhisha",
    "Purvabhadra", "Uttarabhadra", "Revati"
  ];

  const savedNak = localStorage.getItem("ejataka_janma_nak") || "1";
  const savedPada = localStorage.getItem("ejataka_janma_pada") || "1";

  if (nakSelect.options.length === 0) {
    nakSelect.innerHTML = NAK_LIST_ENG.map((name, i) => `
      <option value="${i + 1}" ${Number(savedNak) === (i + 1) ? 'selected' : ''}>
        ${i + 1}. ${name}
      </option>
    `).join('');
  } else if (!nakSelect.value) {
    nakSelect.value = savedNak;
  }

  padaSelect.value = savedPada;

  const onNatalChange = () => {
    localStorage.setItem("ejataka_janma_nak", nakSelect.value);
    localStorage.setItem("ejataka_janma_pada", padaSelect.value);
    const select = document.getElementById("muhuratDateSelect");
    if (select && select.value) {
      renderMuhuratDateDetails(select.value, currentMuhuratActiveTime);
    }
  };

  nakSelect.onchange = onNatalChange;
  padaSelect.onchange = onNatalChange;
}

function syncMuhuratTabUI() {
  initMuhuratNatalInputs();
  populateMuhuratProfileDropdown();
  const profileSelect = document.getElementById("muhuratProfileSelect");
  const selectedProfileId = profileSelect ? profileSelect.value : "__active__";
  populateMuhuratDateDropdown(selectedProfileId);
}

document.getElementById("muhuratProfileSelect")?.addEventListener("change", (e) => {
  populateMuhuratDateDropdown(e.target.value);
});

document.getElementById("muhuratDateSelect")?.addEventListener("change", (e) => {
  renderMuhuratDateDetails(e.target.value, currentMuhuratActiveTime);
});

document.getElementById("btnSetToNow")?.addEventListener("click", () => {
  const now = new Date();
  currentMuhuratActiveTime = {
    hour: now.getHours(),
    min: now.getMinutes(),
    sec: now.getSeconds(),
    isCustom: true,
    isLive: true
  };
  const select = document.getElementById("muhuratDateSelect");
  if (select && select.value) {
    renderMuhuratDateDetails(select.value, currentMuhuratActiveTime);
  }
});

document.getElementById("btnResetToSunrise")?.addEventListener("click", () => {
  const select = document.getElementById("muhuratDateSelect");
  if (select && select.value) {
    let row = currentMuhuratProfileRecords ? currentMuhuratProfileRecords.find(r => r.date === select.value) : null;
    if (!row && currentPanchangTableRows) row = currentPanchangTableRows.find(r => r.date === select.value);
    const baseSunrise = parseTimeString(row ? row.sunrise : "06:12 AM");
    currentMuhuratActiveTime = { ...baseSunrise, isCustom: true, isSunrise: true, isLive: false };
    renderMuhuratDateDetails(select.value, currentMuhuratActiveTime);
  }
});

// Muhurtha Window Scanner Button Listener
document.getElementById("btnRunMuhurthaScan")?.addEventListener("click", () => {
  const eventSelect = document.getElementById("finderEventSelect");
  const daysSelect = document.getElementById("finderDaysSelect");
  const slotSelect = document.getElementById("finderSlotSelect");

  const eventId = eventSelect ? eventSelect.value : "marriage";
  const maxDays = daysSelect ? Number(daysSelect.value) : 15;
  const slot = slotSelect ? slotSelect.value : "morning";

  const records = currentMuhuratProfileRecords && currentMuhuratProfileRecords.length > 0
    ? currentMuhuratProfileRecords
    : (currentPanchangTableRows || []);

  const firstRowCalc = (records[0] && records[0].calc) ? records[0].calc : {};
  const lat = firstRowCalc.lat !== undefined ? firstRowCalc.lat : 17.385;
  const lon = firstRowCalc.lon !== undefined ? firstRowCalc.lon : 78.487;
  const ayanMode = firstRowCalc.ayanMode !== undefined ? firstRowCalc.ayanMode : 1;

  const scanData = scanAuspiciousWindows(
    records,
    eventId,
    slot,
    maxDays,
    {
      panchangamLib: typeof panchangam !== "undefined" ? panchangam : null,
      lat,
      lon,
      ayanMode,
      evaluatorFunc: (scanCtx) => evaluateAllSections(scanCtx, formatMins12)
    }
  );

  renderFinderResults("finderResultsContainer", scanData, (date, h, m) => {
    // When user clicks "Select this Muhurtha":
    activeMuhurthaEventId = eventId;
    currentMuhuratActiveTime = {
      hour: h,
      min: m,
      sec: 0,
      isCustom: true,
      isLive: false
    };
    const dateSelect = document.getElementById("muhuratDateSelect");
    if (dateSelect) {
      dateSelect.value = date;
    }
    renderMuhuratDateDetails(date, currentMuhuratActiveTime);
    switchMuhuratSubTab("msubtab-muh");
  });
});

// Standard English Tithi Names
const TITHI_NAMES = [
  "",
  "Pratipat", "Dvitiya", "Tritiya", "Chaturthi", "Panchami",
  "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
  "Ekadashi", "Dvadashi", "Trayodashi", "Chaturdashi", "Purnima",
  "Pratipat", "Dvitiya", "Tritiya", "Chaturthi", "Panchami",
  "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
  "Ekadashi", "Dvadashi", "Trayodashi", "Chaturdashi", "Amavasya"
];

const VARA_NAMES = [
  "Sunday", "Monday", "Tuesday",
  "Wednesday", "Thursday", "Friday",
  "Saturday"
];

// =========================================================================
// Panchanga Shuddhi Classification Engine (Exact Match to Astrologer Rules Sheet & Custom Filters)
// Categories: "shuddhi-auspicious", "shuddhi-medium", "shuddhi-inauspicious", or "" (unclassified)
// =========================================================================

function getActiveLimbFilters() {
  try {
    return getPanchangaLimbFilters();
  } catch (_) {
    return null;
  }
}

// 1. TITHI CLASSIFICATION
// Auspicious: Dwitiya (2,17), Tritiya (3,18), Panchami (5,20), Sapthami (7,22), Dasami (10,25), Trayodasi (13,28)
// Inauspicious: Pratipat (1,16), Chaturthi (4,19), Shashthi (6,21), Ashtami (8,23), Navami (9,24),
//               Ekadasi (11,26), Dwadasi (12,27), Chaturdasi (14,29), Pournimasya (15), Amavasya (30)
function getTithiShuddhi(tithiIdx, tithiStr) {
  const activeFilters = getActiveLimbFilters();
  if (typeof tithiIdx === "number" && tithiIdx >= 1 && tithiIdx <= 30) {
    if (activeFilters && activeFilters.tithi && activeFilters.tithi[tithiIdx] !== undefined) {
      return activeFilters.tithi[tithiIdx] ? "shuddhi-auspicious" : "shuddhi-inauspicious";
    }
    const auspiciousIndices = [2, 3, 5, 7, 10, 13, 17, 18, 20, 22, 25, 28];
    const inauspiciousIndices = [1, 4, 6, 8, 9, 11, 12, 14, 15, 16, 19, 21, 23, 24, 26, 27, 29, 30];
    if (auspiciousIndices.includes(tithiIdx)) return "shuddhi-auspicious";
    if (inauspiciousIndices.includes(tithiIdx)) return "shuddhi-inauspicious";
  }
  if (typeof tithiStr === "string") {
    const s = tithiStr.toLowerCase().replace(/^(shukla|krishna)[-\s]*/, "").trim();
    if (/^(dwitiya|dvitiya|vidiya)$/.test(s)) return "shuddhi-auspicious";
    if (/^(tritiya|thadiya)$/.test(s)) return "shuddhi-auspicious";
    if (/^panchami$/.test(s)) return "shuddhi-auspicious";
    if (/^(sapthami|saptami)$/.test(s)) return "shuddhi-auspicious";
    if (/^(dasami|dashami)$/.test(s)) return "shuddhi-auspicious";
    if (/^(trayodasi|trayodashi)$/.test(s)) return "shuddhi-auspicious";

    if (/^(pratipat|prathama)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(chaturthi|chavithi)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(shashthi|shashti)$/.test(s)) return "shuddhi-inauspicious";
    if (/^ashtami$/.test(s)) return "shuddhi-inauspicious";
    if (/^navami$/.test(s)) return "shuddhi-inauspicious";
    if (/^(ekadasi|ekadashi)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(dwadasi|dvadashi)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(chaturdasi|chaturdashi)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(pournimasya|pournami|purnima)$/.test(s)) return "shuddhi-inauspicious";
    if (/^amavasya$/.test(s)) return "shuddhi-inauspicious";
  }
  return "";
}

// 2. VAARA (WEEKDAY) CLASSIFICATION
// Medium: Sunday, Monday
// Auspicious: Wednesday, Thursday, Friday
// Inauspicious: Tuesday, Saturday
function getVaaraShuddhi(dayIdx, vaaraStr) {
  const activeFilters = getActiveLimbFilters();
  if (typeof dayIdx === "number" && dayIdx >= 0 && dayIdx <= 6) {
    if (activeFilters && activeFilters.vaara && activeFilters.vaara[dayIdx] !== undefined) {
      const isAllowed = activeFilters.vaara[dayIdx];
      if (!isAllowed) return "shuddhi-inauspicious";
      if (dayIdx === 0 || dayIdx === 1) return "shuddhi-medium";
      return "shuddhi-auspicious";
    }
    if (dayIdx === 0 || dayIdx === 1) return "shuddhi-medium";
    if (dayIdx === 3 || dayIdx === 4 || dayIdx === 5) return "shuddhi-auspicious";
    if (dayIdx === 2 || dayIdx === 6) return "shuddhi-inauspicious";
  }
  if (typeof vaaraStr === "string") {
    const s = vaaraStr.toLowerCase();
    if (s.includes("sun") || s.includes("ravi") || s.includes("mon") || s.includes("soma")) return "shuddhi-medium";
    if (s.includes("wed") || s.includes("budh") || s.includes("thu") || s.includes("guru") || s.includes("fri") || s.includes("shukra")) return "shuddhi-auspicious";
    if (s.includes("tue") || s.includes("mangal") || s.includes("sat") || s.includes("shani")) return "shuddhi-inauspicious";
  }
  return "";
}

// 3. NAKSHATRA CLASSIFICATION
// Auspicious (16): Aswi (1), Rohi (4), Mrig (5), Puna (7), Push (8), UPha (12), Hast (13), Chit (14),
//                  Swat (15), Anu (17), USha (21), Srav (22), Dhan (23), Sata (24), UBha (26), Reva (27)
// Inauspicious (11): Bhar (2), Krit (3), Ardr (6), Asre (9), Magh (10), PPha (11), Visa (16), Jye (18),
//                    Mool (19), PSha (20), PBha (25)
function getNakshatraShuddhi(nakIdx, nakStr) {
  const activeFilters = getActiveLimbFilters();
  if (typeof nakIdx === "number" && nakIdx >= 1 && nakIdx <= 27) {
    if (activeFilters && activeFilters.nakshatra && activeFilters.nakshatra[nakIdx] !== undefined) {
      return activeFilters.nakshatra[nakIdx] ? "shuddhi-auspicious" : "shuddhi-inauspicious";
    }
    const auspicious = [1, 4, 5, 7, 8, 12, 13, 14, 15, 17, 21, 22, 23, 24, 26, 27];
    const inauspicious = [2, 3, 6, 9, 10, 11, 16, 18, 19, 20, 25];
    if (auspicious.includes(nakIdx)) return "shuddhi-auspicious";
    if (inauspicious.includes(nakIdx)) return "shuddhi-inauspicious";
  }
  if (typeof nakStr === "string") {
    const s = nakStr.toLowerCase().replace(/[^a-z]/g, "");
    if (/^(aswi|ashwini|aswini)$/.test(s) || s.startsWith("aswi") || s.startsWith("ashwini")) return "shuddhi-auspicious";
    if (/^(rohi|rohini)$/.test(s) || s.startsWith("rohi")) return "shuddhi-auspicious";
    if (/^(mrig|mrigashira|mrigasira)$/.test(s) || s.startsWith("mrig")) return "shuddhi-auspicious";
    if (/^(puna|punarvasu)$/.test(s) || s.startsWith("puna")) return "shuddhi-auspicious";
    if (/^(push|pushya|pushyami)$/.test(s) || s.startsWith("push")) return "shuddhi-auspicious";
    if (/^(upha|uttaraphalguni|uttara)$/.test(s) || s.startsWith("upha") || s.startsWith("uttaraphal")) return "shuddhi-auspicious";
    if (/^(hast|hasta)$/.test(s) || s.startsWith("hast")) return "shuddhi-auspicious";
    if (/^(chit|chitra)$/.test(s) || s.startsWith("chit")) return "shuddhi-auspicious";
    if (/^(swat|swati)$/.test(s) || s.startsWith("swat")) return "shuddhi-auspicious";
    if (/^(anu|anuradha)$/.test(s) || s.startsWith("anu")) return "shuddhi-auspicious";
    if (/^(usha|uttarashadha|uttaraashadha)$/.test(s) || s.startsWith("usha") || s.startsWith("uttarash")) return "shuddhi-auspicious";
    if (/^(srav|shravana|sravana)$/.test(s) || s.startsWith("srav") || s.startsWith("shrav")) return "shuddhi-auspicious";
    if (/^(dhan|dhanishta)$/.test(s) || s.startsWith("dhan")) return "shuddhi-auspicious";
    if (/^(sata|shatabhisha|satabhisha)$/.test(s) || s.startsWith("sata") || s.startsWith("shatab")) return "shuddhi-auspicious";
    if (/^(ubha|uttarabhadra|uttarabhadrapada)$/.test(s) || s.startsWith("ubha") || s.startsWith("uttarabhad")) return "shuddhi-auspicious";
    if (/^(reva|revati)$/.test(s) || s.startsWith("reva")) return "shuddhi-auspicious";

    if (/^(bhar|bharani)$/.test(s) || s.startsWith("bhar")) return "shuddhi-inauspicious";
    if (/^(krit|krittika|krithika)$/.test(s) || s.startsWith("krit")) return "shuddhi-inauspicious";
    if (/^(ardr|ardra|arudra)$/.test(s) || s.startsWith("ardr") || s.startsWith("arud")) return "shuddhi-inauspicious";
    if (/^(asre|ashlesha|aslesha)$/.test(s) || s.startsWith("asre") || s.startsWith("ashle") || s.startsWith("asle")) return "shuddhi-inauspicious";
    if (/^(magh|magha|makha)$/.test(s) || s.startsWith("magh") || s.startsWith("makh")) return "shuddhi-inauspicious";
    if (/^(ppha|purvaphalguni|pubba)$/.test(s) || s.startsWith("ppha") || s.startsWith("purvaphal")) return "shuddhi-inauspicious";
    if (/^(visa|vishakha|visakha)$/.test(s) || s.startsWith("visa") || s.startsWith("visha")) return "shuddhi-inauspicious";
    if (/^(jye|jyeshtha|jyeshta)$/.test(s) || s.startsWith("jye")) return "shuddhi-inauspicious";
    if (/^(mool|moola|mula)$/.test(s) || s.startsWith("mool") || s.startsWith("mula")) return "shuddhi-inauspicious";
    if (/^(psha|purvashadha|purvaashadha)$/.test(s) || s.startsWith("psha") || s.startsWith("purvash")) return "shuddhi-inauspicious";
    if (/^(pbha|purvabhadra|purvabhadrapada)$/.test(s) || s.startsWith("pbha") || s.startsWith("purvabhad")) return "shuddhi-inauspicious";
  }
  return "";
}

// 4. YOGA CLASSIFICATION
// Auspicious (17): Priti (2), Ayushman (3), Soubhagya/Saubhagya (4), Sobhana/Shobhana (5), Sukarman/Sukarma (7),
//                  Dhriti (8), Vriddhi (11), Dhruva (12), Harshana (14), Siddhi (16), Siva/Shiva (20),
//                  Siddha (21), Sadhya (22), Subha/Shubha (23), Sukla/Shukla (24), Brahma (25), Indra (26)
// Inauspicious (10): Vishkambha (1), Atiganda (6), Soola/Shoola (9), Ganda (10), Vyaghata (13), Vajra (15),
//                    Vyatipata (17), Variyan (18), Parigha (19), Vaidhriti (27)
function getYogaShuddhi(yogaIdx, yogaStr) {
  const activeFilters = getActiveLimbFilters();
  if (typeof yogaIdx === "number" && yogaIdx >= 1 && yogaIdx <= 27) {
    if (activeFilters && activeFilters.yoga && activeFilters.yoga[yogaIdx] !== undefined) {
      return activeFilters.yoga[yogaIdx] ? "shuddhi-auspicious" : "shuddhi-inauspicious";
    }
    const auspicious = [2, 3, 4, 5, 7, 8, 11, 12, 14, 16, 20, 21, 22, 23, 24, 25, 26];
    const inauspicious = [1, 6, 9, 10, 13, 15, 17, 18, 19, 27];
    if (auspicious.includes(yogaIdx)) return "shuddhi-auspicious";
    if (inauspicious.includes(yogaIdx)) return "shuddhi-inauspicious";
  }
  if (typeof yogaStr === "string") {
    const s = yogaStr.toLowerCase().replace(/[^a-z]/g, "");
    if (/^(priti)$/.test(s)) return "shuddhi-auspicious";
    if (/^(ayushman)$/.test(s)) return "shuddhi-auspicious";
    if (/^(soubhagya|saubhagya)$/.test(s)) return "shuddhi-auspicious";
    if (/^(sobhana|shobhana)$/.test(s)) return "shuddhi-auspicious";
    if (/^(sukarman|sukarma)$/.test(s)) return "shuddhi-auspicious";
    if (/^(dhriti)$/.test(s)) return "shuddhi-auspicious";
    if (/^(vriddhi)$/.test(s)) return "shuddhi-auspicious";
    if (/^(dhruva)$/.test(s)) return "shuddhi-auspicious";
    if (/^(harshana)$/.test(s)) return "shuddhi-auspicious";
    if (/^(siddhi)$/.test(s)) return "shuddhi-auspicious";
    if (/^(siva|shiva)$/.test(s)) return "shuddhi-auspicious";
    if (/^(siddha)$/.test(s)) return "shuddhi-auspicious";
    if (/^(sadhya)$/.test(s)) return "shuddhi-auspicious";
    if (/^(subha|shubha)$/.test(s)) return "shuddhi-auspicious";
    if (/^(sukla|shukla)$/.test(s)) return "shuddhi-auspicious";
    if (/^(brahma)$/.test(s)) return "shuddhi-auspicious";
    if (/^(indra)$/.test(s)) return "shuddhi-auspicious";

    if (/^(vishkambha)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(atiganda)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(soola|shoola)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(ganda)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(vyaghata)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(vajra)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(vyatipata)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(variyan)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(parigha)$/.test(s)) return "shuddhi-inauspicious";
    if (/^(vaidhriti)$/.test(s)) return "shuddhi-inauspicious";
  }
  return "";
}

// 5. KARANA CLASSIFICATION
// Auspicious (6): Bava (1), Balava (2), Kaulava (3), Taitula/Taitila (4), Garija/Garaja (5), Vanija (6)
// Inauspicious (5): Vishti (7), Sakuna/Shakuni (8), Chatushpada (9), Naga (10), Kimstughna (11)
function getKaranaShuddhi(karanaIdx, karanaStr) {
  const activeFilters = getActiveLimbFilters();
  if (typeof karanaIdx === "number" && karanaIdx >= 1 && karanaIdx <= 11) {
    if (activeFilters && activeFilters.karana && activeFilters.karana[karanaIdx] !== undefined) {
      return activeFilters.karana[karanaIdx] ? "shuddhi-auspicious" : "shuddhi-inauspicious";
    }
    if (karanaIdx <= 6) return "shuddhi-auspicious";
    return "shuddhi-inauspicious";
  }
  if (typeof karanaStr === "string") {
    const s = karanaStr.toLowerCase().replace(/[^a-z]/g, "");
    if (/^(bava|balava|kaulava|taitula|taitila|garija|garaja|vanija)$/.test(s)) return "shuddhi-auspicious";
    if (/^(vishti|bhadra|sakuna|shakuni|chatushpada|naga|kimstughna)$/.test(s)) return "shuddhi-inauspicious";
  }
  return "";
}

function getShuddhiTitle(cls) {
  if (cls === "shuddhi-auspicious") return "Panchanga Shuddhi: Auspicious (Shubha)";
  if (cls === "shuddhi-medium") return "Panchanga Shuddhi: Medium (Madhyama)";
  if (cls === "shuddhi-inauspicious") return "Panchanga Shuddhi: Inauspicious (Ashubha)";
  return "";
}

// 6. MASA CLASSIFICATION
// Auspicious: Vaishakha, Shravana, Ashwayuja / Ashwina, Margashira, Magha, Phalguna
// Medium: Chaitra, Jyeshtha, Kartika
// Inauspicious: Ashadha, Bhadrapada, Pushya
function getMasaShuddhi(masaStr) {
  if (typeof masaStr !== "string") return "";
  const s = masaStr.toLowerCase().replace(/[^a-z]/g, "");
  const activeFilters = getActiveLimbFilters();

  let masaKey = null;
  if (/^(chaitra|chait)$/.test(s) || s.startsWith("chait")) masaKey = "chaitra";
  else if (/^(vaishakha|vaishakh|vaisakha)$/.test(s) || s.startsWith("vaishak") || s.startsWith("vaisak")) masaKey = "vaisakha";
  else if (/^(jyeshtha|jyeshta|jyeshth)$/.test(s) || s.startsWith("jyesht")) masaKey = "jyeshtha";
  else if (/^(ashadha|asadha|ashadh)$/.test(s) || s.startsWith("ashadh") || s.startsWith("asadh")) masaKey = "ashadha";
  else if (/^(shravana|sravana|shravan|sravan)$/.test(s) || s.startsWith("shravan") || s.startsWith("sravan")) masaKey = "shravana";
  else if (/^(bhadrapada|bhadrapad|bhadra)$/.test(s) || s.startsWith("bhadrap")) masaKey = "bhadrapada";
  else if (/^(ashwayuja|aswayuja|ashwina|aswina|ashvin)$/.test(s) || s.startsWith("ashway") || s.startsWith("asway") || s.startsWith("ashwin")) masaKey = "ashwayuja";
  else if (/^(kartika|karthika|kartik)$/.test(s) || s.startsWith("kartik") || s.startsWith("karthik")) masaKey = "kartika";
  else if (/^(margashira|margasira|margashirsha|margasirsha)$/.test(s) || s.startsWith("margas")) masaKey = "margashirsha";
  else if (/^(pushya|poshya|pausha|paush)$/.test(s) || s.startsWith("pushy") || s.startsWith("paush")) masaKey = "pausha";
  else if (/^(magha|magh)$/.test(s) || s.startsWith("magh")) masaKey = "magha";
  else if (/^(phalguna|phalgun|palguna)$/.test(s) || s.startsWith("phalgun") || s.startsWith("palgun")) masaKey = "phalguna";
  else if (s.includes("adhik")) masaKey = "adhika";

  if (activeFilters && activeFilters.masa && masaKey && activeFilters.masa[masaKey] !== undefined) {
    if (!activeFilters.masa[masaKey]) return "inauspicious";
    if (masaKey === "chaitra" || masaKey === "jyeshtha" || masaKey === "kartika") return "medium";
    return "auspicious";
  }

  // Default Classical
  if (masaKey === "vaisakha" || masaKey === "shravana" || masaKey === "ashwayuja" || masaKey === "margashirsha" || masaKey === "magha" || masaKey === "phalguna") return "auspicious";
  if (masaKey === "chaitra" || masaKey === "jyeshtha" || masaKey === "kartika") return "medium";
  if (masaKey === "ashadha" || masaKey === "bhadrapada" || masaKey === "pausha" || masaKey === "adhika") return "inauspicious";

  return "";
}

// 7. DATE-LEVEL CLASSIFICATION ENGINE
// Rules:
// A. Sukra Asta (Venus combust) or Guru Asta (Jupiter combust) -> No date color.
// B. Masa Inauspicious or Unclassified -> No date color.
// C. Any of 5 Angas Inauspicious -> No date color.
// D. Any of 5 Angas Unclassified -> Do not assume Auspicious -> No date color.
// E. All 5 Angas Auspicious:
//    - If Masa is Auspicious -> Auspicious (light green #dcfce7)
//    - If Masa is Medium -> Medium (light yellow #fef9c3) (Masa caps at Medium)
// F. All 5 Angas Auspicious/Medium (>=1 Medium and 0 Inauspicious):
//    - If Masa is Auspicious or Medium -> Medium (light yellow #fef9c3)
function getDateClassification(tithiCls, vaaraCls, nakCls, yogaCls, karanaCls, masaCls, isSukraAsta, isGuruAsta) {
  if (isSukraAsta || isGuruAsta) {
    const astaName = (isSukraAsta && isGuruAsta) ? "Sukra & Guru Asta (Both Combust)" : isSukraAsta ? "Sukra Asta (Venus Combust)" : "Guru Asta (Jupiter Combust)";
    return { cls: "", reason: astaName };
  }

  if (masaCls === "inauspicious") {
    return { cls: "", reason: "Inauspicious Masa" };
  }
  if (masaCls !== "auspicious" && masaCls !== "medium") {
    return { cls: "", reason: "Unclassified Masa" };
  }

  const elements = [tithiCls, vaaraCls, nakCls, yogaCls, karanaCls];

  // Prevent unclassified from being treated as favorable
  if (elements.some(e => !e || (e !== "shuddhi-auspicious" && e !== "shuddhi-medium" && e !== "shuddhi-inauspicious"))) {
    return { cls: "", reason: "Unclassified Panchanga element(s)" };
  }

  // Any inauspicious element -> date uncolored
  if (elements.some(e => e === "shuddhi-inauspicious")) {
    return { cls: "", reason: "Inauspicious Panchanga element(s)" };
  }

  const allAuspicious = elements.every(e => e === "shuddhi-auspicious");
  const allAuspiciousOrMedium = elements.every(e => e === "shuddhi-auspicious" || e === "shuddhi-medium");

  if (allAuspicious) {
    if (masaCls === "auspicious") {
      return { cls: "shuddhi-auspicious", reason: "All 5 Angas Auspicious + Auspicious Masa" };
    } else if (masaCls === "medium") {
      return { cls: "shuddhi-medium", reason: "All 5 Angas Auspicious, but Masa is Medium" };
    }
  }

  if (allAuspiciousOrMedium) {
    return { cls: "shuddhi-medium", reason: "Auspicious/Medium Angas + Favorable Masa" };
  }

  return { cls: "", reason: "" };
}

// Core Range Table Generation Routine
function generatePanchangRangeTable(overrideStart, overrideEnd) {
  const startInput = document.getElementById("panchangStartDate");
  const endInput = document.getElementById("panchangEndDate");
  if (!startInput || !endInput) return;

  let startVal = overrideStart || activePanchangStartDate || startInput.value;
  let endVal = overrideEnd || activePanchangEndDate || endInput.value;
  if (!startVal) {
    const now = new Date();
    startVal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    if (!overrideStart) startInput.value = startVal;
  }
  if (!endVal) {
    const sD = new Date(startVal + "T00:00:00");
    sD.setDate(sD.getDate() + 29);
    endVal = `${sD.getFullYear()}-${String(sD.getMonth() + 1).padStart(2, "0")}-${String(sD.getDate()).padStart(2, "0")}`;
    if (!overrideEnd) endInput.value = endVal;
  }

  let startDate = new Date(startVal + "T00:00:00");
  let endDate = new Date(endVal + "T00:00:00");
  if (isNaN(startDate.getTime())) startDate = new Date();
  if (isNaN(endDate.getTime())) endDate = new Date(startDate);
  if (endDate < startDate) {
    const tmp = startDate;
    startDate = endDate;
    endDate = tmp;
    const tmpVal = startVal;
    startVal = endVal;
    endVal = tmpVal;
    if (!overrideStart && !overrideEnd) {
      startInput.value = startVal;
      endInput.value = endVal;
    }
  }

  const diffDays = Math.round((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;
  const totalDays = Math.min(diffDays, 366);

  let lat = 17.3850;
  let lon = 78.4867;
  let alt = 542;
  let cityName = "Hyderabad";

  const isManual = pPillManual && pPillManual.classList.contains("active");
  if (isManual) {
    lat = parseFloat(document.getElementById("pCustomLat")?.value || "17.3850");
    lon = parseFloat(document.getElementById("pCustomLon")?.value || "78.4867");
    alt = parseFloat(document.getElementById("pCustomAlt")?.value || "500");
    cityName = document.getElementById("pCustomCityName")?.value || "Custom Location";
  } else {
    const pPresetCity = document.getElementById("pPresetCity");
    if (pPresetCity && CITIES[pPresetCity.value]) {
      const c = CITIES[pPresetCity.value];
      lat = c.lat;
      lon = c.lon;
      alt = c.alt;
      cityName = c.name;
    }
  }

  const ayanMode = parseInt(document.getElementById("panchangAyanamsha")?.value || "1", 10);
  const tbody = document.getElementById("panchangRangeTableBody");
  if (!tbody) return;
  tbody.innerHTML = "";

  currentPanchangTableRows = [];
  let firstDayCalc = null;

  const rutuList = [
    "Vasanta", "Grishma", "Varsha",
    "Sharad", "Hemanta", "Shishira"
  ];
  const chandraMasaList = [
    "Chaitra", "Vaishakha", "Jyeshtha",
    "Ashadha", "Sravana", "Bhadrapada",
    "Ashwayuja", "Kartika", "Margasira",
    "Pushya", "Magha", "Phalguna"
  ];

  let curr = new Date(startDate);
  for (let i = 0; i < totalDays; i++) {
    const y = curr.getFullYear();
    const m = curr.getMonth() + 1;
    const d = curr.getDate();
    const weekdayIdx = curr.getDay();

    const loc = new panchangam.Location(lat, lon, alt);
    let pData = null;
    try {
      pData = panchangam.calculate_daily_panchang(y, m, d, loc, ayanMode);
    } catch (err) {
      console.error("calculate_daily_panchang error:", err);
      loc.free();
      break;
    }
    loc.free();

    // 1. Date
    const dateStr = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dayShort = curr.toLocaleDateString("en-US", { weekday: 'short' });

    // 2. Year Name (60-year Jovian Cycle)
    let samvatIdx = ((y - 1987) % 60 + 60) % 60;
    if (m < 4 || (m === 4 && d < 9)) {
      samvatIdx = (samvatIdx - 1 + 60) % 60;
    }
    const samvatName = SAMVATSARAS[samvatIdx] || "Parabhava";

    // Sun & Moon Longitudes
    const sunLong = pData.planets && pData.planets[0] ? pData.planets[0].longitude : 0;
    const sunRasiIdx = Math.floor(sunLong / 30);

    // 3. Aayana (Uthara / Dakshina)
    const isUttarayana = (sunRasiIdx >= 9 || sunRasiIdx <= 2);
    const ayana = isUttarayana ? "Uttarayana" : "Dakshinayana";

    // 4. Rutu
    const rutu = rutuList[Math.floor(sunRasiIdx / 2)] || "Sharad";

    // 5. Masa
    const masa = chandraMasaList[sunRasiIdx] || "Chaitra";

    // 6. Paksa-Tithi (eg: Shukla-Pratipat, Krishna-Panchami)
    const isShukla = pData.tithi_index <= 15;
    const pakshaStr = isShukla ? "Shukla" : "Krishna";
    const tithiBase = TITHI_NAMES[pData.tithi_index] || pData.tithi_name;
    const paksaTithi = (pData.tithi_index === 15) ? "Shukla-Purnima" : (pData.tithi_index === 30) ? "Krishna-Amavasya" : `${pakshaStr}-${tithiBase}`;

    // 7. TithiEndTime
    const tithiEndTime = pData.tithi_end_time ? formatTime12(pData.tithi_end_time) : "Full Day";

    // 8. Vaara
    const vaara = VARA_NAMES[weekdayIdx];

    // 9. Nakshatra
    const nakshatra = TELUGU_NAKSHATRAS[pData.nakshatra_index] || pData.nakshatra_name;

    // 10. Nakshatra EndTime
    const nakshatraEndTime = pData.nakshatra_end_time ? formatTime12(pData.nakshatra_end_time) : "Full Day";

    // 11. Yoga
    const yoga = TELUGU_YOGAS[pData.yoga_index] || pData.yoga_name;

    // 12. YogaEndTime
    const yogaEndTime = pData.yoga_end_time ? formatTime12(pData.yoga_end_time) : "Full Day";

    // 13. Karana
    const karanaIdx = ((pData.karana_index - 1) % 11) + 1;
    const karana = TELUGU_KARANAS[karanaIdx] || pData.karana_name;

    // 14. Karana EndTime
    const karanaEndTime = pData.karana_end_time ? formatTime12(pData.karana_end_time) : "Full Day";

    // 15. Sun Rise
    const sunrise = formatTime12(pData.sunrise);

    // 16. Sun Set
    const sunset = formatTime12(pData.sunset);

    // Sukra Asta and Guru Asta check from exact ephemeris calculation
    let isSukraCombust = false;
    let isGuruCombust = false;
    if (pData.planets && Array.isArray(pData.planets)) {
      const ven = pData.planets.find(p => p.name === "Venus");
      const jup = pData.planets.find(p => p.name === "Jupiter");
      if (ven && ven.is_combust) isSukraCombust = true;
      if (jup && jup.is_combust) isGuruCombust = true;
    }

    const isCombust = isSukraCombust || isGuruCombust;
    const remark = (isSukraCombust && isGuruCombust) ? "Sukra-Guru Asta"
      : isSukraCombust ? "Sukrasta"
        : isGuruCombust ? "Guru Asta"
          : "-";

    const tithiClass = getTithiShuddhi(pData.tithi_index, paksaTithi);
    const vaaraClass = getVaaraShuddhi(weekdayIdx, vaara);
    const nakshatraClass = getNakshatraShuddhi(pData.nakshatra_index, nakshatra);
    const yogaClass = getYogaShuddhi(pData.yoga_index, yoga);
    const karanaClass = getKaranaShuddhi(karanaIdx, karana);

    const tithiTitle = getShuddhiTitle(tithiClass);
    const vaaraTitle = getShuddhiTitle(vaaraClass);
    const nakshatraTitle = getShuddhiTitle(nakshatraClass);
    const yogaTitle = getShuddhiTitle(yogaClass);
    const karanaTitle = getShuddhiTitle(karanaClass);

    const masaShuddhi = getMasaShuddhi(masa);
    const masaClass = masaShuddhi === "auspicious" ? "shuddhi-auspicious"
      : masaShuddhi === "medium" ? "shuddhi-medium"
        : masaShuddhi === "inauspicious" ? "shuddhi-inauspicious"
          : "";
    const masaTitle = masaShuddhi ? `Masa Classification: ${masaShuddhi.charAt(0).toUpperCase() + masaShuddhi.slice(1)}` : "";

    const dateResult = getDateClassification(
      tithiClass,
      vaaraClass,
      nakshatraClass,
      yogaClass,
      karanaClass,
      masaShuddhi,
      isSukraCombust,
      isGuruCombust
    );

    const dateClass = dateResult.cls;
    const dateTitle = dateResult.cls
      ? `Date Classification: ${dateResult.cls === 'shuddhi-auspicious' ? 'Auspicious' : 'Medium'} (${dateResult.reason})`
      : (dateResult.reason ? `Unfavorable: ${dateResult.reason}` : '');

    // When Venus or Jupiter is combust, suppress ALL cell colors in this row
    const effectiveDateClass = isCombust ? "" : dateClass;
    const effectiveMasaClass = isCombust ? "" : masaClass;
    const effectiveTithiClass = isCombust ? "" : tithiClass;
    const effectiveVaaraClass = isCombust ? "" : vaaraClass;
    const effectiveNakClass = isCombust ? "" : nakshatraClass;
    const effectiveYogaClass = isCombust ? "" : yogaClass;
    const effectiveKaranaClass = isCombust ? "" : karanaClass;

    // Favorable classification flag: Light green (#dcfce7) or Light yellow (#fef9c3)
    // Explicitly excludes combust dates and dates with no date-level classification color
    const isFavorableDate = !isCombust && (dateClass === "shuddhi-auspicious" || dateClass === "shuddhi-medium");

    const rowData = {
      date: dateStr,
      dayShort,
      samvatName,
      ayana,
      rutu,
      masa,
      paksaTithi,
      tithiEndTime,
      vaara,
      nakshatra,
      nakshatraEndTime,
      yoga,
      yogaEndTime,
      karana,
      karanaEndTime,
      sunrise,
      sunset,
      remark,
      isFavorable: isFavorableDate,
      effectiveDateClass,
      effectiveMasaClass,
      effectiveTithiClass,
      effectiveVaaraClass,
      effectiveNakClass,
      effectiveYogaClass,
      effectiveKaranaClass,
      dateTitle,
      masaTitle,
      tithiTitle,
      vaaraTitle,
      nakshatraTitle,
      yogaTitle,
      karanaTitle,
      calc: { pData, year: y, month: m, day: d, cityName, lat, lon, alt, ayanMode }
    };

    currentPanchangTableRows.push(rowData);
    if (!firstDayCalc) firstDayCalc = rowData.calc;

    const tr = createPanchangRowDOM(rowData, i);
    tbody.appendChild(tr);
    curr.setDate(curr.getDate() + 1);
  }

  // Mark session as unsaved and dirty after generating fresh calculation
  activePanchangaProfile = null;
  const profileNameEl = document.getElementById("activePanchangProfileName");
  if (profileNameEl) {
    profileNameEl.textContent = "(Unsaved Session)";
    profileNameEl.title = "Currently opened Panchanga profile";
  }
  setPanchangDirty(true);

  // Prune selected dates that no longer exist in the newly generated range
  const validDates = new Set(currentPanchangTableRows.map(r => r.date));
  for (const d of Array.from(selectedPanchangDates)) {
    if (!validDates.has(d)) {
      selectedPanchangDates.delete(d);
    }
  }

  // Apply any active Masa / Search filters
  applyPanchangTableFilters();

  // Update Table Headers & Subtitle
  const rangeHeading = document.getElementById("tableRangeHeading");
  const rangeSub = document.getElementById("tableRangeSub");
  if (rangeHeading) {
    rangeHeading.textContent = `📅 Daily Panchangam Details Table (${totalDays} Days: ${startVal} to ${endVal})`;
  }
  if (rangeSub && (!currentMasaFilterLabel || currentMasaFilterLabel === "All Masas")) {
    rangeSub.textContent = `Location: ${cityName} (${lat.toFixed(3)}°N, ${lon.toFixed(3)}°E) • Ayanamsha: ${document.getElementById("panchangAyanamsha")?.selectedOptions[0]?.text || 'Lahiri'}`;
  }

  if (firstDayCalc) {
    renderPanchangUI(firstDayCalc);
  }

  const muhuratPane = document.getElementById("ptab-muhurats");
  if (muhuratPane && muhuratPane.classList.contains("active")) {
    syncMuhuratTabUI();
  }
}

// Alias for single-day recomputation if needed
function calculateAndRenderPanchang() {
  generatePanchangRangeTable();
}

function renderPanchangUI(calc) {
  const { pData, year, month, day, cityName, lat, lon, ayanMode } = calc;
  if (!pData) return;

  const dateObj = new Date(year, month - 1, day);
  const weekdayIdx = dateObj.getDay();

  // Telugu Samvatsaram (60-year Jovian Cycle: 1987 = Prabhava 0, 2026 = Parabhava 39)
  let samvatIdx = ((year - 1987) % 60 + 60) % 60;
  if (month < 4 || (month === 4 && day < 9)) {
    samvatIdx = (samvatIdx - 1 + 60) % 60;
  }
  const samvatName = SAMVATSARAS[samvatIdx] || "Parabhava";

  // Sun & Moon Rasis at Sunrise
  const sunLong = pData.planets && pData.planets[0] ? pData.planets[0].longitude : 0;
  const moonLong = pData.planets && pData.planets[1] ? pData.planets[1].longitude : 0;
  const sunRasiIdx = Math.floor(sunLong / 30);
  const moonRasiIdx = Math.floor(moonLong / 30);

  // Ayana & Ritu
  const isUttarayana = (sunRasiIdx >= 9 || sunRasiIdx <= 2);
  const ayanaName = isUttarayana ? "Uttarayana" : "Dakshinayana";
  const rituList = ["Vasanta", "Grishma", "Varsha", "Sharad", "Hemanta", "Shishira"];
  const rituName = rituList[Math.floor(sunRasiIdx / 2)] || "Sharad";

  const chandraMasaList = ["Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Sravana", "Bhadrapada", "Ashwayuja", "Kartika", "Margasira", "Pushya", "Magha", "Phalguna"];
  const chandraMasaName = chandraMasaList[sunRasiIdx] || "Ashwayuja";
  const sauraMasaName = `${RASIS[sunRasiIdx].name} Masa`;
  const pakshaName = pData.tithi_index <= 15 ? "Shukla Paksha" : "Krishna Paksha";

  // Dina Mana & Ratri Mana
  const dinaMs = pData.sunset - pData.sunrise;
  const dinaHrs = Math.floor(dinaMs / 3600000);
  const dinaMins = Math.floor((dinaMs % 3600000) / 60000);
  const ratriMs = 86400000 - dinaMs;
  const ratriHrs = Math.floor(ratriMs / 3600000);
  const ratriMins = Math.floor((ratriMs % 3600000) / 60000);

  // Update Banner
  if (document.getElementById("pBannerSamvat")) {
    document.getElementById("pBannerSamvat").textContent = `Sri ${samvatName} Nama Samvatsara`;
  }
  if (document.getElementById("pBannerAyanaRitu")) {
    document.getElementById("pBannerAyanaRitu").textContent = `| ${ayanaName} | ${rituName} Ritu`;
  }
  if (document.getElementById("pBannerDate")) {
    document.getElementById("pBannerDate").textContent = dateObj.toLocaleDateString("en-US", { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' });
  }
  if (document.getElementById("pBannerPlace")) {
    document.getElementById("pBannerPlace").textContent = `${cityName} (${lat.toFixed(3)}°N, ${lon.toFixed(3)}°E)`;
  }
  if (document.getElementById("pBannerSunrise")) {
    document.getElementById("pBannerSunrise").textContent = formatTime12(pData.sunrise);
  }
  if (document.getElementById("pBannerSunset")) {
    document.getElementById("pBannerSunset").textContent = formatTime12(pData.sunset);
  }
  if (document.getElementById("pBannerDinamana")) {
    document.getElementById("pBannerDinamana").textContent = `${dinaHrs}h ${dinaMins}m`;
  }
  if (document.getElementById("pBannerSunSign")) {
    document.getElementById("pBannerSunSign").textContent = `${RASIS[sunRasiIdx].name} (${formatDMS(sunLong % 30)})`;
  }
  if (document.getElementById("pBannerMoonSign")) {
    document.getElementById("pBannerMoonSign").textContent = `${RASIS[moonRasiIdx].name} (${formatDMS(moonLong % 30)})`;
  }

  // Update 5 Angas Cards
  // 1. Tithi
  const tEndStr = pData.tithi_end_time ? formatTime12(pData.tithi_end_time) : "Full Day";
  if (document.getElementById("cardTithiBadge")) document.getElementById("cardTithiBadge").textContent = `#${pData.tithi_index} ${pData.tithi_index <= 15 ? 'Shukla' : 'Krishna'}`;
  if (document.getElementById("cardTithiName")) document.getElementById("cardTithiName").textContent = pData.tithi_name;
  if (document.getElementById("cardTithiTelugu")) document.getElementById("cardTithiTelugu").textContent = TELUGU_TITHIS[pData.tithi_index] || pData.tithi_name;
  if (document.getElementById("cardTithiTiming")) document.getElementById("cardTithiTiming").textContent = `Ends at: ${tEndStr}`;

  // 2. Vara
  const vInfo = TELUGU_VARAS[weekdayIdx] || { name: pData.vara_name, lord: "---" };
  if (document.getElementById("cardVaraBadge")) document.getElementById("cardVaraBadge").textContent = pData.vara_name;
  if (document.getElementById("cardVaraName")) document.getElementById("cardVaraName").textContent = vInfo.name;
  if (document.getElementById("cardVaraLord")) document.getElementById("cardVaraLord").textContent = `Lord: ${vInfo.lord}`;

  // 3. Nakshatra
  const nEndStr = pData.nakshatra_end_time ? formatTime12(pData.nakshatra_end_time) : "Full Day";
  const moonNak = getNakshatraInfo(moonLong);
  if (document.getElementById("cardNakBadge")) document.getElementById("cardNakBadge").textContent = `#${pData.nakshatra_index}`;
  if (document.getElementById("cardNakName")) document.getElementById("cardNakName").textContent = TELUGU_NAKSHATRAS[pData.nakshatra_index] || pData.nakshatra_name;
  if (document.getElementById("cardNakLord")) document.getElementById("cardNakLord").textContent = `Pada ${moonNak.pada} | Lord: ${moonNak.lord}`;
  if (document.getElementById("cardNakTiming")) document.getElementById("cardNakTiming").textContent = `Ends at: ${nEndStr}`;

  // 4. Yoga
  const yEndStr = pData.yoga_end_time ? formatTime12(pData.yoga_end_time) : "Full Day";
  if (document.getElementById("cardYogaBadge")) document.getElementById("cardYogaBadge").textContent = `Yoga #${pData.yoga_index}`;
  if (document.getElementById("cardYogaName")) document.getElementById("cardYogaName").textContent = TELUGU_YOGAS[pData.yoga_index] || pData.yoga_name;
  if (document.getElementById("cardYogaTiming")) document.getElementById("cardYogaTiming").textContent = `Ends at: ${yEndStr}`;

  // 5. Karana
  const kEndStr = pData.karana_end_time ? formatTime12(pData.karana_end_time) : "Full Day";
  if (document.getElementById("cardKaranaBadge")) document.getElementById("cardKaranaBadge").textContent = `Karana #${pData.karana_index}`;
  if (document.getElementById("cardKaranaName")) document.getElementById("cardKaranaName").textContent = TELUGU_KARANAS[((pData.karana_index - 1) % 11) + 1] || pData.karana_name;
  if (document.getElementById("cardKaranaTiming")) document.getElementById("cardKaranaTiming").textContent = `Ends at: ${kEndStr}`;

  // 6. Sun Times
  if (document.getElementById("cardSunTimes")) document.getElementById("cardSunTimes").textContent = `${formatTime12(pData.sunrise)} / ${formatTime12(pData.sunset)}`;
  if (document.getElementById("cardDayNightMana")) document.getElementById("cardDayNightMana").textContent = `Dina: ${dinaHrs}h ${dinaMins}m | Ratri: ${ratriHrs}h ${ratriMins}m`;
  if (document.getElementById("cardAyanamshaVal")) document.getElementById("cardAyanamshaVal").textContent = `Ayanamsha: ${formatDMS(pData.ayanamsha_value)}`;

  // Update Muhurtams
  const m = pData.muhurats;
  if (m) {
    if (m.rahu_kalam && document.getElementById("mRahuKalam")) {
      document.getElementById("mRahuKalam").textContent = `${formatTime12(m.rahu_kalam.start)} – ${formatTime12(m.rahu_kalam.end)}`;
    }
    if (m.yamaganda && document.getElementById("mYamagandam")) {
      document.getElementById("mYamagandam").textContent = `${formatTime12(m.yamaganda.start)} – ${formatTime12(m.yamaganda.end)}`;
    }
    if (m.gulika && document.getElementById("mGulika")) {
      document.getElementById("mGulika").textContent = `${formatTime12(m.gulika.start)} – ${formatTime12(m.gulika.end)}`;
    }
    if (m.abhijit_muhurta && document.getElementById("mAbhijit")) {
      document.getElementById("mAbhijit").textContent = `${formatTime12(m.abhijit_muhurta.start)} – ${formatTime12(m.abhijit_muhurta.end)}`;
    }
    if (m.brahma_muhurta && document.getElementById("mBrahma")) {
      document.getElementById("mBrahma").textContent = `${formatTime12(m.brahma_muhurta.start)} – ${formatTime12(m.brahma_muhurta.end)}`;
    }
  }

  // Durmuhurtham calculation (Standard 15 Muhurta daytime divisions)
  const durSlots = {
    0: [14],
    1: [8, 12],
    2: [4, 11],
    3: [5],
    4: [6, 12],
    5: [4, 9],
    6: [2, 3]
  };
  const slots = durSlots[weekdayIdx] || [8];
  const slotDurationMs = dinaMs / 15;
  const durText = slots.map(s => {
    const sStart = pData.sunrise + (s - 1) * slotDurationMs;
    const sEnd = pData.sunrise + s * slotDurationMs;
    return `${formatTime12(sStart)} – ${formatTime12(sEnd)}`;
  }).join(", ");
  if (document.getElementById("mDurmuhurtham")) {
    document.getElementById("mDurmuhurtham").textContent = durText || "--";
  }

  // Varjyam (Tyajyam) & Amrita Kalam
  const nStart = pData.nakshatra_start_time || pData.sunrise;
  const nEnd = pData.nakshatra_end_time || (nStart + 86400000);
  const nSpan = nEnd - nStart;
  const varjyamStart = nStart + nSpan * 0.58;
  const varjyamEnd = varjyamStart + (96 * 60 * 1000);
  if (document.getElementById("mVarjyam")) {
    document.getElementById("mVarjyam").textContent = `${formatTime12(varjyamStart)} – ${formatTime12(varjyamEnd)}`;
  }

  const amritaStart = varjyamEnd + (42 * 60 * 1000);
  const amritaEnd = amritaStart + (96 * 60 * 1000);
  if (document.getElementById("mAmrita")) {
    document.getElementById("mAmrita").textContent = `${formatTime12(amritaStart)} – ${formatTime12(amritaEnd)}`;
  }

  // Vijaya & Godhuli
  const vijayaStart = pData.sunrise + (10 * slotDurationMs);
  const vijayaEnd = pData.sunrise + (11 * slotDurationMs);
  if (document.getElementById("mVijaya")) {
    document.getElementById("mVijaya").textContent = `${formatTime12(vijayaStart)} – ${formatTime12(vijayaEnd)}`;
  }
  if (document.getElementById("mGodhuli")) {
    document.getElementById("mGodhuli").textContent = `${formatTime12(pData.sunset - 14 * 60000)} – ${formatTime12(pData.sunset + 14 * 60000)}`;
  }

  // Calendar & Festivals
  if (document.getElementById("calSamvatsara")) document.getElementById("calSamvatsara").textContent = `Sri ${samvatName} Nama Samvatsara`;
  if (document.getElementById("calAyana")) document.getElementById("calAyana").textContent = ayanaName;
  if (document.getElementById("calRitu")) document.getElementById("calRitu").textContent = `${rituName} Ritu`;
  if (document.getElementById("calChandraMasa")) document.getElementById("calChandraMasa").textContent = chandraMasaName;
  if (document.getElementById("calSauraMasa")) document.getElementById("calSauraMasa").textContent = sauraMasaName;
  if (document.getElementById("calPaksha")) document.getElementById("calPaksha").textContent = pakshaName;
  if (document.getElementById("calKaliYuga")) document.getElementById("calKaliYuga").textContent = `${5126 + (year - 2025)}`;

  // Festivals detection
  const festContainer = document.getElementById("calFestivalsList");
  if (festContainer) {
    festContainer.innerHTML = "";
    const fests = [];
    const tIdx = pData.tithi_index;

    if (tIdx === 11 || tIdx === 26) fests.push({ title: "Ekadashi Vratam", desc: "Auspicious day for fasting and spiritual observances" });
    if (tIdx === 12 || tIdx === 27) fests.push({ title: "Dvadashi Parana", desc: "Completion of Ekadashi fasting, Parana time" });
    if (tIdx === 13 || tIdx === 28) fests.push({ title: "Pradosha Vratam", desc: "Auspicious evening twilight worship for Lord Shiva" });
    if (tIdx === 14 && tIdx > 15) fests.push({ title: "Masa Shivaratri", desc: "Monthly Shivaratri worship and meditation" });
    if (tIdx === 15) fests.push({ title: "Purnima / Sri Satyanarayana Vrata", desc: "Full Moon day, sacred for Sri Satyanarayana Puja and holy bath" });
    if (tIdx === 30) fests.push({ title: "Amavasya", desc: "New Moon day, sacred for ancestral tarpanam, prayers, and charity" });
    if (tIdx === 4 && tIdx <= 15) fests.push({ title: "Vinayaka Chaturthi", desc: "Lord Ganesha Puja and modaka offering" });
    if (tIdx === 19) fests.push({ title: "Sankashtahara Chaturthi", desc: "Sankata Hara Ganesha Vrata, Moonrise puja" });
    if (tIdx === 8 && tIdx > 15 && chandraMasaName.includes("Sravana")) fests.push({ title: "Sri Krishna Janmashtami", desc: "Celebration of Lord Sri Krishna's auspicious appearance" });
    if (tIdx === 9 && tIdx <= 15 && chandraMasaName.includes("Chaitra")) fests.push({ title: "Sri Rama Navami", desc: "Celebration of Sri Rama and Sita Kalyanam" });

    if (fests.length === 0) {
      fests.push({ title: "Daily Auspicious Day", desc: "Favorable day for regular spiritual practices, study, and daily affairs" });
    }

    fests.forEach(f => {
      const item = document.createElement("div");
      item.style.cssText = "padding: 10px 14px; border-radius: var(--radius-sm); background: var(--bg-surface-subtle); border-left: 3px solid var(--primary);";
      item.innerHTML = `
            <div style="font-weight: 700; color: var(--text-main); font-size: 0.9rem;">${f.title}</div>
            <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 2px;">${f.desc}</div>
          `;
      festContainer.appendChild(item);
    });
  }

  // Sunrise Chart & Planets Table
  const sunriseLagnaDeg = pData.ascendant || 0;
  const sunriseLagnaRasi = Math.floor(sunriseLagnaDeg / 30);
  const lagnaNak = getNakshatraInfo(sunriseLagnaDeg);

  const sunriseItems = Array.from({ length: 12 }, () => []);
  sunriseItems[sunriseLagnaRasi].push({
    isLagna: true,
    label: "Asc",
    stateTag: "",
    degText: formatShortDeg(sunriseLagnaDeg % 30),
    fullTitle: "Ascendant (Lagna at Sunrise)",
    exactDeg: formatDMS(sunriseLagnaDeg % 30),
    rasiName: RASIS[sunriseLagnaRasi].name,
    nakshatra: lagnaNak.name,
    pada: lagnaNak.pada,
    nakLord: lagnaNak.lord,
    dignity: "Lagna Cusp",
    motion: "Direct",
    combust: "",
    vargaInfo: "Sunrise Gochara"
  });

  const pTableBody = document.getElementById("panchangPlanetsTableBody");
  if (pTableBody) pTableBody.innerHTML = "";

  // Add Lagna row in table
  if (pTableBody) {
    const lTr = document.createElement("tr");
    lTr.innerHTML = `
          <td><strong>Ascendant (Lagna)</strong></td>
          <td><strong>${formatDMS(sunriseLagnaDeg)}</strong></td>
          <td><strong>${RASIS[sunriseLagnaRasi].name}</strong></td>
          <td>${RASIS[sunriseLagnaRasi].lord}</td>
          <td>${lagnaNak.name}</td>
          <td>${lagnaNak.pada}</td>
          <td>Lagna Cusp</td>
          <td>Direct</td>
          <td><span style="color: var(--text-muted);">-</span></td>
        `;
    pTableBody.appendChild(lTr);
  }

  const pList = pData.planets || [];
  pList.forEach(p => {
    const rasiIdx = Math.floor(p.longitude / 30);
    const degInRasi = p.longitude % 30;
    const nak = getNakshatraInfo(p.longitude);

    let stateTag = "";
    if (p.is_retrograde && p.is_combust) stateTag = "RC";
    else if (p.is_retrograde) stateTag = "R";
    else if (p.is_combust) stateTag = "C";

    sunriseItems[rasiIdx].push({
      isLagna: false,
      label: p.name.substring(0, 2),
      stateTag: stateTag,
      degText: formatShortDeg(degInRasi),
      fullTitle: p.name,
      exactDeg: formatDMS(degInRasi),
      rasiName: RASIS[rasiIdx].name,
      nakshatra: nak.name,
      pada: nak.pada,
      nakLord: nak.lord,
      dignity: p.dignity || "Neutral",
      motion: p.is_retrograde ? "Retrograde (R)" : "Direct",
      combust: p.is_combust ? "Combust (C)" : "",
      vargaInfo: "Sunrise Gochara"
    });

    if (pTableBody) {
      const tr = document.createElement("tr");
      let dignityClass = "";
      if (p.dignity === "Exalted") dignityClass = "style='color: var(--success); font-weight: 700;'";
      if (p.dignity === "Debilitated") dignityClass = "style='color: var(--danger); font-weight: 700;'";

      let motionHtml = "Direct";
      if (p.name === "Rahu" || p.name === "Ketu") {
        motionHtml = `<span style="color: var(--text-muted);">Retrograde (Always)</span>`;
      } else if (p.is_retrograde) {
        motionHtml = `<strong style="color: var(--danger);">Retrograde (R)</strong>`;
      }

      let combustHtml = `<span style="color: var(--text-muted);">-</span>`;
      if (p.is_combust) combustHtml = `<strong style="color: var(--danger);">Combust (C)</strong>`;

      const supTag = stateTag ? `<sup class="planet-state-sup">${stateTag}</sup>` : "";

      tr.innerHTML = `
            <td><strong>${p.name}</strong>${supTag}</td>
            <td>${formatDMS(p.longitude)}</td>
            <td>${RASIS[rasiIdx].name}</td>
            <td>${RASIS[rasiIdx].lord}</td>
            <td>${nak.name}</td>
            <td>${nak.pada}</td>
            <td ${dignityClass}>${p.dignity || "Neutral"}</td>
            <td>${motionHtml}</td>
            <td>${combustHtml}</td>
          `;
      pTableBody.appendChild(tr);
    }
  });

  // Render Gochara South Grid (in Sunrise Chart tab only)
  renderSouthGrid("panchangSouthGrid", sunriseLagnaRasi, sunriseItems, "Sunrise Gochara Chart", "Planetary Positions at Sunrise", true);

  // Printable Sheet Content
  const sheetArea = document.getElementById("sheetContentArea");
  if (sheetArea) {
    sheetArea.innerHTML = `
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; font-size: 0.88rem;">
            <div style="background: var(--bg-surface-subtle); padding: 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
              <div style="font-weight: 700; color: var(--primary); margin-bottom: 6px;">Pancha Angas</div>
              <div><strong>Tithi:</strong> ${TELUGU_TITHIS[pData.tithi_index] || pData.tithi_name} (Ends: ${tEndStr})</div>
              <div><strong>Vara:</strong> ${vInfo.name} (Lord: ${vInfo.lord})</div>
              <div><strong>Nakshatra:</strong> ${TELUGU_NAKSHATRAS[pData.nakshatra_index] || pData.nakshatra_name} (Ends: ${nEndStr})</div>
              <div><strong>Yoga:</strong> ${pData.yoga_name} (Ends: ${yEndStr})</div>
              <div><strong>Karana:</strong> ${pData.karana_name} (Ends: ${kEndStr})</div>
            </div>
            <div style="background: var(--bg-surface-subtle); padding: 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
              <div style="font-weight: 700; color: var(--primary); margin-bottom: 6px;">Timing &amp; Muhurtams</div>
              <div><strong>Sunrise:</strong> ${formatTime12(pData.sunrise)} &nbsp;|&nbsp; <strong>Sunset:</strong> ${formatTime12(pData.sunset)}</div>
              <div><strong>Rahu Kalam:</strong> ${m && m.rahu_kalam ? `${formatTime12(m.rahu_kalam.start)} – ${formatTime12(m.rahu_kalam.end)}` : '--'}</div>
              <div><strong>Yamagandam:</strong> ${m && m.yamaganda ? `${formatTime12(m.yamaganda.start)} – ${formatTime12(m.yamaganda.end)}` : '--'}</div>
              <div><strong>Durmuhurtham:</strong> ${durText || '--'}</div>
              <div><strong>Abhijit Muhurta:</strong> ${m && m.abhijit_muhurta ? `${formatTime12(m.abhijit_muhurta.start)} – ${formatTime12(m.abhijit_muhurta.end)}` : '--'}</div>
            </div>
          </div>
          <div style="font-size: 0.8rem; color: var(--text-muted); text-align: center; border-top: 1px dashed var(--border-color); padding-top: 8px;">
            e-JATAKA Drik Ganita Panchangam • ${cityName} • Ayanamsha: ${formatDMS(pData.ayanamsha_value)}
          </div>
        `;
  }
}

// Set Initial Panchang Date Range (30 Days default starting today)
setPanchangDateRange(30);

// Set default System Date & System Time & Name for Jataka Tab input panel
const now = new Date();

// Apply Default Location configured in Settings
const initPresetEl = document.getElementById("presetCity");
if (appSettings.defaultCityKey && CITIES[appSettings.defaultCityKey]) {
  const defCity = CITIES[appSettings.defaultCityKey];
  if (initPresetEl) initPresetEl.value = appSettings.defaultCityKey;
  const pCitySelect = document.getElementById("pPresetCity");
  if (pCitySelect) pCitySelect.value = appSettings.defaultCityKey;
}

initSidebarToggle();
initChartTooltips();

// Initialize Panchanga view
populateMuhuratProfileDropdown();
generatePanchangRangeTable();
syncMuhuratTabUI();
switchMuhuratSubTab("msubtab-muh");

// Re-evaluate Panchanga Shuddhi whenever user modifies filters in Settings Modal
window.addEventListener("ejataka_settings_saved", () => {
  generatePanchangRangeTable();
});

