// =========================================================================
// e-JATAKA Astro Suite - Common UI, Theme, Sidebar & LocalStorage Helpers
// =========================================================================

import { CITIES } from "./constants.js";

export const STORAGE_KEY = "ejataka_saved_profiles";
export const SETTINGS_KEY = "ejataka_app_settings";

export let appSettings = {
  defaultAyanamsha: 1, // Lahiri (Chitrapaksha)
  defaultCityKey: "hyderabad"
};

// -------------------------------------------------------------------------
// Theme Management
// -------------------------------------------------------------------------
export function initTheme() {
  const themeBtn = document.getElementById("btnThemeToggle");
  const themeIcon = document.getElementById("themeIcon");

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    if (themeIcon) {
      themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
    }
    localStorage.setItem("ejataka_theme", theme);
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "light";
      applyTheme(current === "dark" ? "light" : "dark");
    });
  }

  const savedTheme = localStorage.getItem("ejataka_theme") || "light";
  applyTheme(savedTheme);
}

export function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const themeIcon = document.getElementById("themeIcon");
  if (themeIcon) {
    themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
  }
  localStorage.setItem("ejataka_theme", theme);
}

// -------------------------------------------------------------------------
// Sidebar Hide/Show Toggle Management (<< collapse, >> expand)
// -------------------------------------------------------------------------
export function initSidebarToggle() {
  let isSidebarCollapsed = localStorage.getItem("ejataka_sidebar_collapsed") === "true";

  function updateSidebarToggleUI() {
    if (isSidebarCollapsed) {
      document.body.classList.add("sidebar-collapsed");
    } else {
      document.body.classList.remove("sidebar-collapsed");
    }
    localStorage.setItem("ejataka_sidebar_collapsed", isSidebarCollapsed);
  }

  function toggleSidebar() {
    isSidebarCollapsed = !isSidebarCollapsed;
    updateSidebarToggleUI();
  }

  ["btnCollapseJataka", "btnCollapsePanchanga", "btnCollapseMatch", "btnExpandSidebar"].forEach(id => {
    document.getElementById(id)?.addEventListener("click", toggleSidebar);
  });

  updateSidebarToggleUI();
}

// -------------------------------------------------------------------------
// Settings Management
// -------------------------------------------------------------------------
export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
    if (saved) {
      if (saved.defaultAyanamsha !== undefined) appSettings.defaultAyanamsha = parseInt(saved.defaultAyanamsha, 10);
      if (saved.defaultCityKey) appSettings.defaultCityKey = saved.defaultCityKey;
    }
  } catch (_) { }
  return appSettings;
}

export function saveSettings(newSettings) {
  appSettings = { ...appSettings, ...newSettings };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(appSettings));
  return appSettings;
}

export const PRINT_SETTINGS_KEY = "ejataka_print_settings";
export const PANCHANG_DISPLAY_STORAGE_KEY = "ejataka_panchang_display_columns";

export const PANCHANG_COLUMN_KEYS = [
  "date", "vaara", "yearName", "ayana", "rutu", "masa", "paksaTithi", "tithiEndTime",
  "nakshatra", "nakshatraEndTime", "yoga", "yogaEndTime", "karana",
  "karanaEndTime", "sunrise", "sunset", "remarks"
];

export const DEFAULT_PRINT_SETTINGS = {
  kendraName: "SRI VENKATESWARA JYOTISHALAYAM",
  astrologerName: "Consultant Astrologer",
  invocations: "|| Om Sri Ganeshayanamah ||  •  || Om Namo Bhagavate Vasudevaya ||  •  || Sri Gurubhyonamah ||",
  contact: "e-JATAKA Vedic Astrology Suite • Certified Drik Ganita Calculations",
  tagline: "Drik Ganita Siddhanta • Vedic Sidereal Astrology Report (A4 Client Edition)",
  defaultPages: "3"
};

export function getPrintSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(PRINT_SETTINGS_KEY));
    if (saved && typeof saved === "object") {
      return { ...DEFAULT_PRINT_SETTINGS, ...saved };
    }
  } catch (_) { }
  return { ...DEFAULT_PRINT_SETTINGS };
}

export function savePrintSettings(settings) {
  try {
    localStorage.setItem(PRINT_SETTINGS_KEY, JSON.stringify(settings));
  } catch (_) { }
}

export function getPanchangColumnVisibility() {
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

export function savePanchangColumnVisibility(visibilityMap) {
  try {
    localStorage.setItem(PANCHANG_DISPLAY_STORAGE_KEY, JSON.stringify(visibilityMap));
  } catch (_) { }
}

export function applyPanchangColumnVisibilityStyle(visibilityMap) {
  let styleEl = document.getElementById("panchangColumnVisibilityStyle");
  if (!styleEl && document.querySelector(".panchang-range-table")) {
    styleEl = document.createElement("style");
    styleEl.id = "panchangColumnVisibilityStyle";
    document.head.appendChild(styleEl);
  }
  if (!styleEl) return;
  const map = visibilityMap || getPanchangColumnVisibility();
  const hiddenKeys = PANCHANG_COLUMN_KEYS.filter(k => map[k] === false);
  if (hiddenKeys.length > 0) {
    const rules = hiddenKeys.map(k => `th[data-col="${k}"], td[data-col="${k}"] { display: none !important; }`).join("\n");
    styleEl.textContent = rules;
  } else {
    styleEl.textContent = "";
  }
}

// -------------------------------------------------------------------------
// Panchanga Limb Auspiciousness Filters
// -------------------------------------------------------------------------
export const PANCHANG_LIMB_FILTERS_KEY = "ejataka_panchang_limb_filters";

export const DEFAULT_LIMB_FILTERS = {
  masa: {
    chaitra: false,
    vaisakha: true,
    jyeshtha: true,
    ashadha: false,
    shravana: true,
    bhadrapada: false,
    ashwayuja: false,
    kartika: true,
    margashirsha: true,
    pausha: false,
    magha: true,
    phalguna: true,
    adhika: false
  },
  vaara: {
    0: true,  // Sunday
    1: true,  // Monday
    2: false, // Tuesday
    3: true,  // Wednesday
    4: true,  // Thursday
    5: true,  // Friday
    6: false  // Saturday
  },
  tithi: {
    1: false, 2: true, 3: true, 4: false, 5: true, 6: false, 7: true, 8: false, 9: false, 10: true, 11: false, 12: false, 13: true, 14: false, 15: false,
    16: false, 17: true, 18: true, 19: false, 20: true, 21: false, 22: true, 23: false, 24: false, 25: true, 26: false, 27: false, 28: true, 29: false, 30: false
  },
  nakshatra: {
    1: false, 2: false, 3: false, 4: true, 5: true, 6: false, 7: true, 8: true, 9: false, 10: false, 11: false, 12: true, 13: true, 14: true, 15: true, 16: false, 17: true, 18: false, 19: false, 20: false, 21: true, 22: true, 23: true, 24: true, 25: false, 26: true, 27: true
  },
  yoga: {
    1: false, 2: true, 3: true, 4: true, 5: true, 6: false, 7: true, 8: true, 9: false, 10: false, 11: true, 12: true, 13: false, 14: true, 15: false, 16: true, 17: false, 18: true, 19: false, 20: true, 21: true, 22: true, 23: true, 24: true, 25: true, 26: true, 27: false
  },
  karana: {
    1: true, // Bava
    2: true, // Balava
    3: true, // Kaulava
    4: true, // Taitila
    5: true, // Garija
    6: true, // Vanija
    7: false, // Vishti (Bhadra)
    8: false, // Shakuni
    9: false, // Chatushpada
    10: false, // Naga
    11: false  // Kimstughna
  },
  ekavimshati: {
    1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true, 8: true, 9: true, 10: true,
    11: true, 12: true, 13: true, 14: true, 15: true, 16: true, 17: true, 18: true, 19: true, 20: true, 21: true
  },
  otherRules: {
    masa_shuddhi: true,
    moudhya_combustion: true,
    balavanta_lagna: true,
    bhava_shuddhi: true,
    rahu_kalam: true,
    yamagandam: true,
    durmuhurtham: true,
    varjyam: true,
    lagna_tyajyam: true,
    sankranti_period: true,
    grahana_period: true,
    shadashtaka: true,
    dwirdwadasa: true,
    dagdha_tithi: true,
    yamaghanta_yoga: true,
    hutasana_yoga: true,
    panchaka_dosha: true
  },
  lagna: {
    0: true, 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true, 8: true, 9: true, 10: true, 11: true
  },
  tarabala: {
    enforce_tarabala: true,
    enforce_chandrabala: true,
    enforce_tribala: true
  },
  apavadas: {
    allow_guru_kendra: true,
    allow_pushkara: true,
    allow_upachaya: true,
    allow_abhijit: true
  },
  banadosha: {
    roga: true,
    agni: true,
    raja: true,
    chora: true,
    mrityu: true
  },
  minScore: 75
};

export function getPanchangaLimbFilters() {
  try {
    const raw = localStorage.getItem(PANCHANG_LIMB_FILTERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        masa: { ...DEFAULT_LIMB_FILTERS.masa, ...(parsed.masa || {}) },
        vaara: { ...DEFAULT_LIMB_FILTERS.vaara, ...(parsed.vaara || {}) },
        tithi: { ...DEFAULT_LIMB_FILTERS.tithi, ...(parsed.tithi || {}) },
        nakshatra: { ...DEFAULT_LIMB_FILTERS.nakshatra, ...(parsed.nakshatra || {}) },
        yoga: { ...DEFAULT_LIMB_FILTERS.yoga, ...(parsed.yoga || {}) },
        karana: { ...DEFAULT_LIMB_FILTERS.karana, ...(parsed.karana || {}) },
        ekavimshati: { ...DEFAULT_LIMB_FILTERS.ekavimshati, ...(parsed.ekavimshati || {}) },
        otherRules: { ...DEFAULT_LIMB_FILTERS.otherRules, ...(parsed.otherRules || {}) },
        lagna: { ...DEFAULT_LIMB_FILTERS.lagna, ...(parsed.lagna || {}) },
        tarabala: { ...DEFAULT_LIMB_FILTERS.tarabala, ...(parsed.tarabala || {}) },
        apavadas: { ...DEFAULT_LIMB_FILTERS.apavadas, ...(parsed.apavadas || {}) },
        banadosha: { ...DEFAULT_LIMB_FILTERS.banadosha, ...(parsed.banadosha || {}) },
        minScore: parsed.minScore !== undefined ? parsed.minScore : DEFAULT_LIMB_FILTERS.minScore
      };
    }
  } catch (_) { }
  return JSON.parse(JSON.stringify(DEFAULT_LIMB_FILTERS));
}

export function savePanchangaLimbFilters(filters) {
  try {
    localStorage.setItem(PANCHANG_LIMB_FILTERS_KEY, JSON.stringify(filters));
  } catch (_) { }
}

export function initSettingsModal() {
  function setup() {
    const settingsModal = document.getElementById("settingsModal");
    const btnSettings = document.getElementById("btnSettings");
    const btnCloseSettings = document.getElementById("btnCloseSettings");
    const btnCancelSettings = document.getElementById("btnCancelSettings");
    const btnSaveSettings = document.getElementById("btnSaveSettings");
    const settingDefaultCity = document.getElementById("settingDefaultCity");
    const settingDefaultAyanamsha = document.getElementById("settingDefaultAyanamsha");

    if (!settingsModal || !btnSettings) return;
    if (settingsModal.dataset.initialized === "true") return;
    settingsModal.dataset.initialized = "true";

    function openSettingsModal() {
      // 1. General Tab
      if (settingDefaultCity) {
        settingDefaultCity.innerHTML = Object.keys(CITIES).map(k => {
          return `<option value="${k}" ${k === appSettings.defaultCityKey ? 'selected' : ''}>${CITIES[k].name}</option>`;
        }).join("");
      }
      if (settingDefaultAyanamsha) {
        settingDefaultAyanamsha.value = appSettings.defaultAyanamsha;
      }

      // 2. Display Tab (Panchang columns)
      const vis = getPanchangColumnVisibility();
      PANCHANG_COLUMN_KEYS.forEach(k => {
        const chk = settingsModal.querySelector(`.panchang-col-toggle-checkbox[data-col="${k}"]`);
        if (chk) {
          chk.checked = vis[k] !== false;
          const card = chk.closest(".column-toggle-card");
          if (card) {
            if (chk.checked) card.classList.remove("col-unchecked");
            else card.classList.add("col-unchecked");
          }
        }
      });

      // 3. Printing Tab
      const printSettings = getPrintSettings();
      const pKendra = document.getElementById("settingPrintKendraName");
      const pAstro = document.getElementById("settingPrintAstrologerName");
      const pInvoc = document.getElementById("settingPrintInvocations");
      const pContact = document.getElementById("settingPrintContact");
      const pDefPages = document.getElementById("settingPrintDefaultPages");
      if (pKendra) pKendra.value = printSettings.kendraName || DEFAULT_PRINT_SETTINGS.kendraName;
      if (pAstro) pAstro.value = printSettings.astrologerName || DEFAULT_PRINT_SETTINGS.astrologerName;
      if (pInvoc) pInvoc.value = printSettings.invocations || DEFAULT_PRINT_SETTINGS.invocations;
      if (pContact) pContact.value = printSettings.contact || DEFAULT_PRINT_SETTINGS.contact;
      if (pDefPages) pDefPages.value = printSettings.defaultPages || DEFAULT_PRINT_SETTINGS.defaultPages;

      // 4. Backup & Data Tab
      const chkAuto = document.getElementById("chkAutoDownloadJson");
      if (chkAuto) {
        chkAuto.checked = localStorage.getItem("ejataka_auto_download_json") !== "false";
      }

      // 5. Filters Tab
      const currentFilters = getPanchangaLimbFilters();
      settingsModal.querySelectorAll(".filter-limb-checkbox").forEach(chk => {
        const type = chk.dataset.filterType;
        const key = chk.dataset.key;
        if (currentFilters[type] && currentFilters[type][key] !== undefined) {
          chk.checked = currentFilters[type][key] === true;
        }
      });
      const minScoreSelect = document.getElementById("filterMinScoreSelect");
      if (minScoreSelect && currentFilters.minScore !== undefined) {
        minScoreSelect.value = String(currentFilters.minScore);
      }

      // Filters Quick Actions
      const btnResetClassical = document.getElementById("btnFilterResetClassical");
      if (btnResetClassical && !btnResetClassical.dataset.bound) {
        btnResetClassical.dataset.bound = "true";
        btnResetClassical.addEventListener("click", () => {
          settingsModal.querySelectorAll(".filter-limb-checkbox").forEach(chk => {
            const type = chk.dataset.filterType;
            const key = chk.dataset.key;
            if (DEFAULT_LIMB_FILTERS[type] && DEFAULT_LIMB_FILTERS[type][key] !== undefined) {
              chk.checked = DEFAULT_LIMB_FILTERS[type][key] === true;
            }
          });
          const mScore = document.getElementById("filterMinScoreSelect");
          if (mScore) mScore.value = "75";
        });
      }

      const btnSelectAllFilters = document.getElementById("btnFilterSelectAll");
      if (btnSelectAllFilters && !btnSelectAllFilters.dataset.bound) {
        btnSelectAllFilters.dataset.bound = "true";
        btnSelectAllFilters.addEventListener("click", () => {
          settingsModal.querySelectorAll(".filter-limb-checkbox").forEach(chk => {
            chk.checked = true;
          });
        });
      }

      // Reset view to General Tab
      settingsModal.querySelectorAll(".settings-tab-btn").forEach(b => b.classList.remove("active"));
      settingsModal.querySelectorAll(".settings-tab-pane").forEach(p => p.style.display = "none");
      const generalBtn = settingsModal.querySelector('.settings-tab-btn[data-tab="settings-tab-general"]');
      const generalPane = document.getElementById("settings-tab-general");
      if (generalBtn) generalBtn.classList.add("active");
      if (generalPane) generalPane.style.display = "block";

      settingsModal.style.display = "flex";
    }

    function closeSettingsModal() {
      settingsModal.style.display = "none";
    }

    btnSettings.addEventListener("click", openSettingsModal);
    if (btnCloseSettings) btnCloseSettings.addEventListener("click", closeSettingsModal);
    if (btnCancelSettings) btnCancelSettings.addEventListener("click", closeSettingsModal);

    settingsModal.addEventListener("click", (e) => {
      if (e.target === settingsModal) closeSettingsModal();
    });

    // Tab switching
    settingsModal.querySelectorAll(".settings-tab-btn").forEach(tBtn => {
      tBtn.addEventListener("click", () => {
        settingsModal.querySelectorAll(".settings-tab-btn").forEach(b => b.classList.remove("active"));
        settingsModal.querySelectorAll(".settings-tab-pane").forEach(p => p.style.display = "none");
        tBtn.classList.add("active");
        const target = document.getElementById(tBtn.dataset.tab);
        if (target) target.style.display = "block";
      });
    });

    // Display Tab Quick Actions & Checkboxes
    settingsModal.querySelectorAll(".panchang-col-toggle-checkbox").forEach(chk => {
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
        const chk = settingsModal.querySelector(`.panchang-col-toggle-checkbox[data-col="${k}"]`);
        if (chk) {
          chk.checked = true;
          chk.closest(".column-toggle-card")?.classList.remove("col-unchecked");
        }
      });
    });

    document.getElementById("btnDisplayEssential")?.addEventListener("click", () => {
      const essential = new Set(["date", "paksaTithi", "tithiEndTime", "vaara", "nakshatra", "nakshatraEndTime", "sunrise", "sunset", "remarks"]);
      PANCHANG_COLUMN_KEYS.forEach(k => {
        const chk = settingsModal.querySelector(`.panchang-col-toggle-checkbox[data-col="${k}"]`);
        if (chk) {
          chk.checked = essential.has(k);
          if (chk.checked) chk.closest(".column-toggle-card")?.classList.remove("col-unchecked");
          else chk.closest(".column-toggle-card")?.classList.add("col-unchecked");
        }
      });
    });

    document.getElementById("btnDisplayResetDefault")?.addEventListener("click", () => {
      PANCHANG_COLUMN_KEYS.forEach(k => {
        const chk = settingsModal.querySelector(`.panchang-col-toggle-checkbox[data-col="${k}"]`);
        if (chk) {
          chk.checked = true;
          chk.closest(".column-toggle-card")?.classList.remove("col-unchecked");
        }
      });
    });

    // Backup & Data Export / Import Handlers
    document.getElementById("btnModalExportJson")?.addEventListener("click", () => {
      const profiles = getSavedProfiles();
      if (!profiles || profiles.length === 0) {
        alert("No saved profiles to export.");
        return;
      }
      const backupData = {
        app: "e-JATAKA",
        version: "2.0",
        exportedAt: getIstTimestamp(),
        count: profiles.length,
        horoscopes: profiles
      };
      const dateStr = getIstDateString();
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ejataka_profiles_backup_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });

    let importInput = document.getElementById("commonSettingsImportFileInput");
    if (!importInput) {
      importInput = document.createElement("input");
      importInput.type = "file";
      importInput.id = "commonSettingsImportFileInput";
      importInput.accept = ".json";
      importInput.style.display = "none";
      document.body.appendChild(importInput);
    }

    document.getElementById("btnModalImportJson")?.addEventListener("click", () => {
      importInput.click();
    });

    importInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const json = JSON.parse(event.target.result);
          const importedList = Array.isArray(json) ? json : (json.horoscopes || json.profiles || []);
          if (!Array.isArray(importedList) || importedList.length === 0) {
            alert("No valid profiles found in the selected file.");
            return;
          }
          const existing = getSavedProfiles();
          let addedCount = 0;
          importedList.forEach(p => {
            if (p && p.name) {
              existing.push(p);
              addedCount++;
            }
          });
          saveProfiles(existing);
          alert(`✓ Successfully imported ${addedCount} profile(s)!`);
          window.dispatchEvent(new CustomEvent("ejataka_profiles_updated"));
        } catch (err) {
          alert("Error parsing JSON file. Please ensure it is a valid e-JATAKA file.");
        }
        importInput.value = "";
      };
      reader.readAsText(file);
    });

    // Save Settings
    if (btnSaveSettings) {
      btnSaveSettings.addEventListener("click", () => {
        // 1. General
        if (settingDefaultCity) appSettings.defaultCityKey = settingDefaultCity.value;
        if (settingDefaultAyanamsha) appSettings.defaultAyanamsha = parseInt(settingDefaultAyanamsha.value, 10);
        saveSettings(appSettings);

        // 2. Printing
        const newKendra = (document.getElementById("settingPrintKendraName")?.value || "").trim() || DEFAULT_PRINT_SETTINGS.kendraName;
        const newAstro = (document.getElementById("settingPrintAstrologerName")?.value || "").trim() || DEFAULT_PRINT_SETTINGS.astrologerName;
        const newInvoc = (document.getElementById("settingPrintInvocations")?.value || "").trim() || DEFAULT_PRINT_SETTINGS.invocations;
        const newContact = (document.getElementById("settingPrintContact")?.value || "").trim() || DEFAULT_PRINT_SETTINGS.contact;
        const newDefPages = document.getElementById("settingPrintDefaultPages")?.value || DEFAULT_PRINT_SETTINGS.defaultPages;

        const printSettings = {
          kendraName: newKendra,
          astrologerName: newAstro,
          invocations: newInvoc,
          contact: newContact,
          tagline: DEFAULT_PRINT_SETTINGS.tagline,
          defaultPages: newDefPages
        };
        savePrintSettings(printSettings);

        // 3. Display
        const newVis = {};
        let anyChecked = false;
        PANCHANG_COLUMN_KEYS.forEach(k => {
          const chk = settingsModal.querySelector(`.panchang-col-toggle-checkbox[data-col="${k}"]`);
          const isChecked = chk ? chk.checked : true;
          newVis[k] = isChecked;
          if (isChecked) anyChecked = true;
        });
        if (anyChecked) {
          savePanchangColumnVisibility(newVis);
          applyPanchangColumnVisibilityStyle(newVis);
        }

        // 4. Backup & Data
        const chkAuto = document.getElementById("chkAutoDownloadJson");
        if (chkAuto) {
          localStorage.setItem("ejataka_auto_download_json", chkAuto.checked ? "true" : "false");
        }

        // 5. Filters
        const savedLimbFilters = {
          masa: {},
          vaara: {},
          tithi: {},
          nakshatra: {},
          yoga: {},
          karana: {},
          ekavimshati: {},
          otherRules: {},
          lagna: {},
          tarabala: {},
          apavadas: {},
          banadosha: {},
          minScore: 75
        };
        settingsModal.querySelectorAll(".filter-limb-checkbox").forEach(chk => {
          const type = chk.dataset.filterType;
          const key = chk.dataset.key;
          if (savedLimbFilters[type]) {
            savedLimbFilters[type][key] = chk.checked;
          }
        });
        const minScoreSelect = document.getElementById("filterMinScoreSelect");
        if (minScoreSelect) {
          savedLimbFilters.minScore = parseInt(minScoreSelect.value, 10) || 75;
        }
        savePanchangaLimbFilters(savedLimbFilters);

        closeSettingsModal();
        window.dispatchEvent(new CustomEvent("ejataka_settings_saved", {
          detail: { settings: appSettings, print: printSettings, display: newVis, limbFilters: savedLimbFilters }
        }));
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
}

// -------------------------------------------------------------------------
// Saved Profiles Management
// -------------------------------------------------------------------------
export function getSavedProfiles() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch (_) {
    return [];
  }
}

export function saveProfiles(profilesList) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profilesList));
}

export function addSavedProfile(profile) {
  const profiles = getSavedProfiles();
  if (!profile.savedAt) profile.savedAt = getIstTimestamp();
  profiles.unshift(profile);
  saveProfiles(profiles);
}

export function deleteSavedProfile(index) {
  const profiles = getSavedProfiles();
  if (index >= 0 && index < profiles.length) {
    profiles.splice(index, 1);
    saveProfiles(profiles);
  }
}

// -------------------------------------------------------------------------
// Indian Standard Time (IST - UTC+05:30) Timestamp Helpers
// -------------------------------------------------------------------------
/**
 * Returns timestamp in Indian Standard Time (IST, UTC+05:30)
 * Format: YYYY-MM-DDTHH:mm:ss.sss+05:30
 */
export function getIstTimestamp(date = new Date()) {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istDate = new Date(date.getTime() + istOffsetMs);
  const pad = (n, len = 2) => String(n).padStart(len, "0");

  const yyyy = istDate.getUTCFullYear();
  const mm = pad(istDate.getUTCMonth() + 1);
  const dd = pad(istDate.getUTCDate());
  const hh = pad(istDate.getUTCHours());
  const min = pad(istDate.getUTCMinutes());
  const ss = pad(istDate.getUTCSeconds());
  const ms = pad(istDate.getUTCMilliseconds(), 3);

  return `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}.${ms}+05:30`;
}

/**
 * Returns current date string in IST: YYYY-MM-DD
 */
export function getIstDateString(date = new Date()) {
  return getIstTimestamp(date).slice(0, 10);
}

// -------------------------------------------------------------------------
// OpenStreetMap Geocoding & City Search Helper
// -------------------------------------------------------------------------
/**
 * Setup OpenStreetMap / Nominatim Location Search with Offline Preset Fallback
 * @param {HTMLInputElement} inputEl - The search input element
 * @param {HTMLElement} dropdownEl - The dropdown menu element
 * @param {Function} onSelect - Callback receiving { name, lat, lon, alt, tz, label }
 */
export function setupLocationSearch(inputEl, dropdownEl, onSelect) {
  if (!inputEl || !dropdownEl) return;
  let debounceTimer = null;

  async function performSearch() {
    const q = inputEl.value.trim();
    if (!q || q.length < 3) {
      dropdownEl.style.display = "none";
      dropdownEl.innerHTML = "";
      return;
    }

    dropdownEl.innerHTML = `<div style="padding: 6px 10px; font-size: 0.72rem; color: var(--text-muted);">Searching location...</div>`;
    dropdownEl.style.display = "block";

    const qLower = q.toLowerCase();
    const offlineMatches = Object.keys(CITIES).filter(k => {
      return CITIES[k].name.toLowerCase().includes(qLower) || k.includes(qLower);
    }).map(k => CITIES[k]);

    let resultsCount = 0;
    dropdownEl.innerHTML = "";

    offlineMatches.forEach(item => {
      resultsCount++;
      const div = document.createElement("div");
      div.className = "loc-search-item";
      div.innerHTML = `<strong>${item.name}</strong> <span style="font-size: 0.68rem; background: var(--bg-surface-subtle); padding: 1px 4px; border-radius: 3px; color: var(--primary); margin-left: 4px;">Preset</span><div style="font-size: 0.70rem; color: var(--text-muted);">${item.label || item.name}</div>`;
      div.addEventListener("click", () => {
        inputEl.value = item.name;
        dropdownEl.style.display = "none";
        if (typeof onSelect === "function") {
          onSelect({
            name: item.name,
            lat: item.lat,
            lon: item.lon,
            tz: item.tz || 5.5,
            alt: item.alt || 500,
            label: item.label || item.name
          });
        }
      });
      dropdownEl.appendChild(div);
    });

    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=6&addressdetails=1`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          data.forEach(item => {
            const lat = parseFloat(item.lat);
            const lon = parseFloat(item.lon);
            const cleanName = item.name || item.display_name.split(',')[0];
            if (offlineMatches.some(m => m.name.toLowerCase() === cleanName.toLowerCase())) return;
            resultsCount++;

            let tz = 5.5;
            if (item.address && item.address.country_code) {
              const cc = item.address.country_code.toLowerCase();
              if (cc === "in" || cc === "lk") tz = 5.5;
              else if (cc === "np") tz = 5.75;
              else if (cc === "bd") tz = 6.0;
              else if (cc === "pk") tz = 5.0;
              else if (cc === "ae" || cc === "om") tz = 4.0;
              else if (cc === "sa" || cc === "qa" || cc === "kw") tz = 3.0;
              else if (["sg", "my", "hk", "tw", "cn", "ph"].includes(cc)) tz = 8.0;
              else if (cc === "jp" || cc === "kr") tz = 9.0;
              else if (cc === "gb") tz = 0.0;
              else if (["de", "fr", "it", "es", "nl", "ch", "at", "be", "se", "no", "dk"].includes(cc)) tz = 1.0;
              else if (cc === "au") tz = lon > 140 ? 10.0 : (lon > 125 ? 9.5 : 8.0);
              else if (cc === "nz") tz = 12.0;
              else if (cc === "us" || cc === "ca") {
                if (lon < -115) tz = -8.0;
                else if (lon < -100) tz = -7.0;
                else if (lon < -85) tz = -6.0;
                else tz = -5.0;
              } else {
                tz = Math.round((lon / 15.0) * 2) / 2;
              }
            } else if (lat >= 6 && lat <= 38 && lon >= 68 && lon <= 98) {
              tz = 5.5;
            } else {
              tz = Math.round((lon / 15.0) * 2) / 2;
            }

            const div = document.createElement("div");
            div.className = "loc-search-item";
            div.innerHTML = `<strong>${cleanName}</strong><div style="font-size: 0.70rem; color: var(--text-muted);">${item.display_name}</div>`;
            div.addEventListener("click", () => {
              inputEl.value = cleanName;
              dropdownEl.style.display = "none";
              if (typeof onSelect === "function") {
                onSelect({
                  name: cleanName,
                  lat,
                  lon,
                  tz,
                  alt: 100,
                  label: `${cleanName} (${lat.toFixed(3)}°N, ${lon.toFixed(3)}°E)`
                });
              }
            });
            dropdownEl.appendChild(div);
          });
        }
      }
    } catch (_) { }

    if (resultsCount === 0) {
      dropdownEl.innerHTML = `<div style="padding: 6px 10px; font-size: 0.72rem; color: var(--danger, #ef4444);">No locations found.</div>`;
    }
    dropdownEl.style.display = "block";
  }

  inputEl.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(performSearch, 300);
  });

  inputEl.addEventListener("focus", () => {
    if (inputEl.value.trim().length >= 3 && dropdownEl.children.length > 0) {
      dropdownEl.style.display = "block";
    }
  });

  inputEl.addEventListener("blur", () => {
    const val = inputEl.value.trim().toLowerCase();
    if (!val) return;
    const found = Object.values(CITIES).find(c => c.name.toLowerCase() === val || (c.label && c.label.toLowerCase().includes(val)));
    if (found && typeof onSelect === "function") {
      onSelect({
        name: found.name,
        lat: found.lat,
        lon: found.lon,
        tz: found.tz || 5.5,
        alt: found.alt || 500,
        label: found.label || found.name
      });
    }
  });

  document.addEventListener("click", (e) => {
    if (!inputEl.contains(e.target) && !dropdownEl.contains(e.target)) {
      dropdownEl.style.display = "none";
    }
  });
}


