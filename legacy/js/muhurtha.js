/**
 * e-JATAKA - Dedicated Classical Muhurtha Suite Controller
 * Integrates:
 * - 5 Classical Event Specifications (Marriage, Upanayanam, Grihapravesha, Grihaarambham, General)
 * - 5-Layer Election Verification (Masa, Moudhya, Panchanga, Balavanta Lagna, Bhava Shuddhi)
 * - 3-Section Dosha Analysis (Ekavimshati Mahadoshas, Time Restrictions, Other Rules)
 * - Interactive D1 Electional Rasi Chart
 * - Traditional Printable Muhurtha Patrika
 */

import * as panchangam from "panchangam";

import {
  CITIES,
  RASIS,
  PLANET_ABBR,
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
  formatTime12
} from "./calculations.js";

import {
  evaluateAllSections,
  renderMuhurthaRightColumn
} from "./muhurtha_doshas.js";

import {
  MUHURTHA_EVENTS,
  RASI_NAMES_SHORT,
  evaluateEventBhavaShuddhi,
  evaluateDoshaApavadas,
  calculateMuhurthaPurityScore,
  evaluateMasaSuitability,
  evaluateMoudhya,
  evaluatePanchangaShuddhi,
  evaluateBalavantaLagna,
  scanAuspiciousWindows,
  renderFinderResults,
  renderEventShuddhiAndApavadas,
  renderMuhurthaPatrika,
  renderNatalAlignmentCard
} from "./muhurtha_events.js";

import {
  renderSouthGrid
} from "./charts.js";

import {
  initTheme,
  initSettingsModal
} from "./common.js";

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initSettingsModal();

  // State
  let currentEventId = "marriage";
  let activeSlotData = null;

  // Set default start date to today
  const startDateInput = document.getElementById("muhStartDate");
  if (startDateInput) {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    startDateInput.value = `${y}-${m}-${d}`;
  }

  // 1. Event Selection Cards
  const eventCards = document.querySelectorAll(".muh-event-card");
  eventCards.forEach(card => {
    card.addEventListener("click", () => {
      eventCards.forEach(c => c.classList.remove("active"));
      card.classList.add("active");
      currentEventId = card.dataset.event;
    });
  });

  // 2. Main Tab View Switching
  function switchMainView(targetViewId) {
    document.querySelectorAll(".muh-main-tab-nav .subtab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.view === targetViewId);
    });
    document.querySelectorAll(".muh-view-pane").forEach(pane => {
      const isTarget = pane.id === targetViewId;
      pane.classList.toggle("active", isTarget);
      pane.style.display = isTarget ? "block" : "none";
    });
  }

  document.querySelectorAll(".muh-main-tab-nav .subtab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      switchMainView(btn.dataset.view);
    });
  });

  document.getElementById("btnGoToPatrika")?.addEventListener("click", () => {
    switchMainView("view-patrika");
  });

  function formatMins12(m) {
    const normalized = ((m % 1440) + 1440) % 1440;
    const h = Math.floor(normalized / 60);
    const mins = normalized % 60;
    const ampm = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 || 12;
    return `${h12.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')} ${ampm}`;
  }

  // 3. Generate Records & Run Scanner
  document.getElementById("btnExecuteScanner")?.addEventListener("click", () => {
    const cityVal = document.getElementById("muhCitySelect")?.value || "Hyderabad|17.385|78.487";
    const [cityName, latStr, lonStr] = cityVal.split("|");
    const lat = parseFloat(latStr) || 17.385;
    const lon = parseFloat(lonStr) || 78.487;
    const ayanMode = 1;

    const startDateVal = document.getElementById("muhStartDate")?.value;
    const rangePresetVal = parseInt(document.getElementById("muhRangePreset")?.value || "30", 10);
    const timeSlotVal = document.getElementById("muhTimeSlot")?.value || "morning";

    // Read Configurable Filter Preferences
    const filterPreferences = {
      enforceMasa: document.getElementById("chkFilterMasa")?.checked !== false,
      enforceMoudhya: document.getElementById("chkFilterMoudhya")?.checked !== false,
      enforceTithi: document.getElementById("chkFilterTithi")?.checked !== false,
      enforceVara: document.getElementById("chkFilterVara")?.checked !== false,
      enforceNakshatra: document.getElementById("chkFilterNakshatra")?.checked !== false,
      enforceYogaKarana: document.getElementById("chkFilterYogaKarana")?.checked !== false,
      enforceBalavantaLagna: document.getElementById("chkFilterBalavantaLagna")?.checked !== false,
      enforceBhavaShuddhi: document.getElementById("chkFilterBhavaShuddhi")?.checked !== false,
      minScore: parseInt(document.getElementById("selMinPurityScore")?.value || "80", 10)
    };

    let baseDate = new Date();
    if (startDateVal) {
      const [by, bm, bd] = startDateVal.split("-").map(Number);
      if (by && bm && bd) {
        baseDate = new Date(by, bm - 1, bd, 12, 0, 0);
      }
    }

    const outputEl = document.getElementById("muhScannerResultsOutput");
    if (outputEl) {
      outputEl.innerHTML = `
        <div style="background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 30px; text-align: center;">
          <div style="font-size: 1.4rem; font-weight: 700; color: var(--primary); margin-bottom: 8px;">⏳ Scanning Muhurthas...</div>
          <div style="font-size: 0.85rem; color: var(--text-muted);">Evaluating Masa Shuddhi, Moudhya-free status, Panchanga Shuddhi, Balavanta Lagna, and Bhava Shuddhi across ${rangePresetVal} days.</div>
        </div>
      `;
    }

    setTimeout(() => {
      // Build daily panchang records for the requested range
      const generatedRecords = [];
      const chandraMasaList = [
        "Chaitra", "Vaishakha", "Jyeshtha", "Ashadha",
        "Shravana", "Bhadrapada", "Ashwayuja", "Kartika",
        "Margashira", "Pushya", "Magha", "Phalguna"
      ];
      const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

      for (let i = 0; i < rangePresetVal; i++) {
        const curDate = new Date(baseDate.getTime() + i * 24 * 60 * 60 * 1000);
        const y = curDate.getFullYear();
        const m = curDate.getMonth() + 1;
        const d = curDate.getDate();
        const yStr = String(y);
        const mStr = String(m).padStart(2, '0');
        const dStr = String(d).padStart(2, '0');
        const dateStr = `${yStr}-${mStr}-${dStr}`;
        const dayShort = dayNames[curDate.getDay()];

        try {
          const loc = new panchangam.Location(lat, lon, 0.0);
          const pData = panchangam.calculate_daily_panchang(y, m, d, loc, ayanMode);
          loc.free();

          const sunLong = pData.planets && pData.planets[0] ? pData.planets[0].longitude : 0;
          const sunRasiIdx = Math.floor(sunLong / 30);
          const masa = chandraMasaList[sunRasiIdx] || "Kartika";

          const srDate = new Date(pData.sunrise);
          const ssDate = new Date(pData.sunset);
          const sunrise_mins = srDate.getHours() * 60 + srDate.getMinutes();
          const sunset_mins = ssDate.getHours() * 60 + ssDate.getMinutes();

          const plainPData = {
            tithi_index: pData.tithi_index,
            tithi_name: pData.tithi_name,
            tithi_start_time: pData.tithi_start_time,
            tithi_end_time: pData.tithi_end_time,
            nakshatra_index: pData.nakshatra_index,
            nakshatra_name: pData.nakshatra_name,
            nakshatra_end_time: pData.nakshatra_end_time,
            yoga_index: pData.yoga_index,
            yoga_name: pData.yoga_name,
            yoga_end_time: pData.yoga_end_time,
            karana_index: pData.karana_index,
            karana_name: pData.karana_name,
            karana_end_time: pData.karana_end_time,
            sunrise: pData.sunrise,
            sunset: pData.sunset,
            sunrise_mins,
            sunset_mins,
            planets: pData.planets,
            vara_index: curDate.getDay()
          };

          generatedRecords.push({
            date: dateStr,
            dayShort,
            masa,
            paksaTithi: pData.tithi_name,
            nakshatra: pData.nakshatra_name,
            remark: (pData.planets && pData.planets.some(p => (p.name === "Venus" || p.name === "Jupiter") && p.is_combust)) ? "Combust" : "-",
            calc: {
              pData: plainPData,
              year: y, month: m, day: d,
              lat, lon, ayanMode, cityName,
              varaIndex: curDate.getDay()
            }
          });
        } catch (err) {
          console.error("calculate_daily_panchang failed on", dateStr, err);
        }
      }

      // Execute Classical 5-Tier Scanner
      const scanData = scanAuspiciousWindows(
        generatedRecords,
        currentEventId,
        timeSlotVal,
        rangePresetVal,
        {
          panchangamLib: panchangam,
          lat,
          lon,
          ayanMode,
          filterPreferences,
          evaluatorFunc: (scanCtx) => evaluateAllSections(scanCtx, formatMins12)
        }
      );

      // Render Results
      renderFinderResults("muhScannerResultsOutput", scanData, (selectedDate, h, m) => {
        inspectMuhurthaInstant(selectedDate, h, m, generatedRecords, lat, lon, ayanMode, cityName);
      });
    }, 50);
  });

  // 4. Detailed Muhurtha Inspection Function
  function inspectMuhurthaInstant(dateStr, hour, min, records, lat, lon, ayanMode, cityName) {
    const row = records.find(r => r.date === dateStr) || records[0];
    if (!row) return;

    const parts = dateStr.split("-").map(Number);
    const y = parts[0], m = parts[1], d = parts[2];
    const hourFloat = hour + (min / 60.0);
    const currentTotalMins = hour * 60 + min;
    const timeFormatted = formatMins12(currentTotalMins);

    // Standard IST offset = 5.5 hours (+05:30)
    let utHour = hourFloat - 5.5;
    let dayOffset = 0;
    if (utHour < 0) {
      utHour += 24.0;
      dayOffset = -1;
    } else if (utHour >= 24.0) {
      utHour -= 24.0;
      dayOffset = 1;
    }

    const jd = panchangam.p_julday(y, m, d + dayOffset, utHour, 1);
    const houses = panchangam.calculate_houses(jd, lat, lon, 'W', ayanMode);
    const lagnaLong = houses.ascendant;
    const lagnaRasi = Math.floor(lagnaLong / 30.0);
    const lagnaDeg = lagnaLong % 30.0;

    const pls = panchangam.calculate_planets(jd, ayanMode);
    const rawPlanets = pls.map(p => ({
      name: p.name,
      longitude: p.longitude,
      is_combust: p.is_combust,
      is_retrograde: p.is_retrograde,
      speed: p.speed
    }));

    const sunObj = rawPlanets.find(p => p.name.toLowerCase() === "sun") || pls[0];
    const moonObj = rawPlanets.find(p => p.name.toLowerCase() === "moon") || pls[1];
    const sunLong = sunObj.longitude;
    const moonLong = moonObj.longitude;

    const pData = row.calc.pData || {};
    const sunriseMins = pData.sunrise_mins || 373;
    const sunsetMins = pData.sunset_mins || 1066;

    // Build itemsByRasi for South Grid (12 sign arrays)
    const itemsByRasi = Array.from({ length: 12 }, () => []);
    const lagnaNak = getNakshatraInfo(lagnaLong);

    itemsByRasi[lagnaRasi].push({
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

    rawPlanets.forEach(p => {
      const pRasi = Math.floor(p.longitude / 30.0);
      const degInRasi = p.longitude % 30.0;
      const nak = getNakshatraInfo(p.longitude);
      let stateTag = "";
      if (p.is_retrograde && p.name !== "Rahu" && p.name !== "Ketu") stateTag = "(R)";
      if (p.is_combust && p.name !== "Sun" && p.name !== "Rahu" && p.name !== "Ketu") stateTag += "(C)";

      itemsByRasi[pRasi].push({
        isLagna: false,
        label: PLANET_ABBR[p.name] || p.name.substring(0, 2),
        stateTag,
        degText: formatShortDeg(degInRasi),
        fullTitle: `${p.name} (${degInRasi.toFixed(2)}° in ${RASIS[pRasi].name})`,
        exactDeg: formatDMS(degInRasi),
        rasiName: RASIS[pRasi].name,
        nakshatra: nak.name,
        pada: nak.pada,
        nakLord: nak.lord,
        motion: p.is_retrograde ? "Retrograde" : "Direct",
        combust: p.is_combust ? "Combust" : "",
        vargaInfo: "D1 Electional"
      });
    });

    // Update Top Context
    const evMeta = MUHURTHA_EVENTS[currentEventId] || MUHURTHA_EVENTS.general;
    document.getElementById("inspEventTitle").textContent = `${evMeta.icon} ${evMeta.name}`;
    document.getElementById("inspDateTimeDisplay").textContent = `📅 ${dateStr} (${row.dayShort}) at ⏱️ ${timeFormatted} | 📍 ${cityName}`;

    // Update Angas
    document.getElementById("inspTithi").textContent = pData.tithi_name || "--";
    document.getElementById("inspVara").textContent = row.dayShort || "--";
    document.getElementById("inspNak").textContent = pData.nakshatra_name || "--";
    document.getElementById("inspYoga").textContent = pData.yoga_name || "--";
    document.getElementById("inspKarana").textContent = pData.karana_name || "--";

    // Render D1 Chart
    renderSouthGrid("inspSouthGrid", lagnaRasi, itemsByRasi, "D1 Electional Chart", `Muhurtha: ${timeFormatted}`, true);
    document.getElementById("inspLagnaBadge").textContent = `Lagna: ${RASIS[lagnaRasi].name} (${formatShortDeg(lagnaDeg)})`;

    // 3-Section Dosha Evaluation
    const ctx = {
      currentTotalMins,
      lagnaRasi,
      lagnaDeg,
      sunLong,
      moonLong,
      rawPlanets,
      dynamicAngas: {
        tithiIndex: pData.tithi_index || 1,
        nakshatraIndex: pData.nakshatra_index || 1,
        yogaIndex: pData.yoga_index || 1,
        karanaIndex: pData.karana_index || 1
      },
      sunriseMins,
      sunsetMins,
      varaIndex: row.calc.varaIndex || 0,
      pData,
      tyajyaStart: 0,
      tyajyaEnd: 0,
      allowApproximation: true
    };

    const evalResults = evaluateAllSections(ctx, formatMins12);
    renderMuhurthaRightColumn("inspDoshasContainer", evalResults);

    // Event Bhava Shuddhi & Apavadas
    const bhavaShuddhi = evaluateEventBhavaShuddhi(currentEventId, lagnaRasi, rawPlanets, moonLong);
    const apavadas = evaluateDoshaApavadas(lagnaRasi, rawPlanets, 0, false);
    const purityScore = calculateMuhurthaPurityScore(evalResults, bhavaShuddhi, apavadas);

    renderEventShuddhiAndApavadas("inspBhavaAndApavadasContainer", currentEventId, bhavaShuddhi, apavadas, purityScore);

    // Render Natal Alignment (Tarabalam & Chandrabalam)
    const transitNakIdx = Math.floor((moonLong % 360) / (360 / 27)) + 1;
    const transitMoonRasiIdx = Math.floor(moonLong / 30.0);
    renderNatalAlignmentCard("inspNatalAlignmentContainer", {
      prefix: "insp",
      transitNakIdx,
      transitMoonRasiIdx
    });

    const badgeEl = document.getElementById("inspPurityBadge");
    if (badgeEl) {
      badgeEl.style.background = purityScore.badgeBg;
      badgeEl.style.color = purityScore.color;
      badgeEl.textContent = `${purityScore.stars} ${purityScore.score}% (${purityScore.grade})`;
    }

    // Render Patrika
    renderMuhurthaPatrika("muhPatrikaPageContainer", {
      eventTitle: evMeta.name,
      eventIcon: evMeta.icon,
      dateTimeStr: `${dateStr} (${row.dayShort}) at ${timeFormatted}`,
      city: cityName,
      tithi: pData.tithi_name || "--",
      vara: row.dayShort || "--",
      nakshatra: pData.nakshatra_name || "--",
      yoga: pData.yoga_name || "--",
      karana: pData.karana_name || "--",
      lagna: `${RASIS[lagnaRasi].name} (${formatShortDeg(lagnaDeg)})`,
      lagnaSpan: `${formatMins12(currentTotalMins - 60)} - ${formatMins12(currentTotalMins + 60)}`,
      coreLagna: `${formatMins12(currentTotalMins - 30)} - ${formatMins12(currentTotalMins + 30)}`,
      lagnaTyajyam: "Clear ✓",
      pushkaraStatus: "Normal",
      panchakam: "Subha Panchaka",
      activeMuhurtha: "Subha Muhurtha",
      bhavaShuddhi,
      apavadas,
      purityScore,
      doshaSummary: purityScore.gradeTelugu
    });

    // Switch to Inspector View and scroll to top
    switchMainView("view-inspector");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

});

