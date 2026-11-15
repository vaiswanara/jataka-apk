// =========================================================================
// e-JATAKA Astro Suite - Jataka (Horoscope) View Controller
// =========================================================================

import * as panchangam from "panchangam";

import {

  CITIES,
  RASIS,
  PLANET_ABBR,
  PLANET_SHORT_NAMES,
  NAKSHATRAS,
  DASHA_SEQUENCE
} from "./constants.js";

import {
  formatDMS,
  formatShortDeg,
  getNavamshaRasiIndex,
  getNakshatraInfo,
  calculateHoroscope
} from "./calculations.js";

import {
  calculateShadbala,
  renderShadbalaUI
} from "./shadbala.js";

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
  getPrintSettings
} from "./common.js";

// Initialize Theme
initTheme();

// Initialize Settings Modal
initSettingsModal();

// Tooltip positioning
let tooltipEl = document.getElementById("chartTooltip");

    // State
    let currentCalculation = null;
    let activeVarga = {
      num: 9,
      label: "D9 (Navamsha)",
      name: "Navamsha"
    };


    // City Selection Toggle
    const citySelect = document.getElementById("presetCity");
    const customCoordsRow = document.getElementById("customCoordsRow");
    citySelect?.addEventListener("change", () => {
      if (citySelect.value === "custom") {
        customCoordsRow.style.display = "grid";
      } else {
        customCoordsRow.style.display = "none";
      }
    });

    // Tab Navigation
    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        document.querySelectorAll(".tab-pane").forEach(p => p.classList.remove("active"));
        btn.classList.add("active");
        const target = document.getElementById(btn.dataset.tab);
        if (target) target.classList.add("active");
      });
    });

    // Print / PDF - Opens Professional A4 Jataka Patrika Preview Modal
    document.getElementById("btnPrint")?.addEventListener("click", () => {
      openPatrikaModal();
    });

    // Show Degrees Checkbox listener
    const chkDegrees = document.getElementById("chkShowDegrees");
    chkDegrees?.addEventListener("change", () => {
      if (currentCalculation) {
        updateChartsOnly(currentCalculation);
      }
    });


    function updateChartsOnly(data) {
      const showDegrees = document.getElementById("chkShowDegrees").checked;
      const { params, lagnaRasi, lagnaDeg, planetsList } = data;

      const VEDIC_NAMES = {
        "Sun": "Sun (Surya)",
        "Moon": "Moon (Chandra)",
        "Mars": "Mars (Mangal)",
        "Mercury": "Mercury (Budha)",
        "Jupiter": "Jupiter (Guru)",
        "Venus": "Venus (Shukra)",
        "Saturn": "Saturn (Shani)",
        "Rahu": "Rahu",
        "Ketu": "Ketu"
      };

      const lagnaNak = getNakshatraInfo(data.lagnaLong);

      // 1. D1 Rasi Chart
      const d1Items = Array.from({ length: 12 }, () => []);
      d1Items[lagnaRasi].push({
        isLagna: true,
        label: "Asc",
        stateTag: "",
        degText: formatShortDeg(lagnaDeg),
        fullTitle: "Ascendant (Lagna)",
        exactDeg: formatDMS(lagnaDeg),
        rasiName: RASIS[lagnaRasi].name,
        nakshatra: lagnaNak.name,
        pada: lagnaNak.pada,
        nakLord: lagnaNak.lord,
        dignity: "Lagna Cusp",
        motion: "Direct",
        combust: "",
        vargaInfo: "D1 Rasi"
      });

      planetsList.forEach(p => {
        d1Items[p.rasiIndex].push({
          isLagna: false,
          label: p.abbr,
          stateTag: p.stateTag,
          degText: formatShortDeg(p.degInRasi),
          fullTitle: VEDIC_NAMES[p.name] || p.name,
          exactDeg: formatDMS(p.degInRasi),
          rasiName: RASIS[p.rasiIndex].name,
          nakshatra: p.nakshatra,
          pada: p.pada,
          nakLord: p.nakLord,
          dignity: p.dignity,
          motion: p.isNode ? "Retrograde (Always)" : (p.isRetro ? "Retrograde (R)" : "Direct"),
          combust: p.isComb ? "Combust (C)" : "",
          vargaInfo: "D1 Rasi"
        });
      });
      renderSouthGrid("d1SouthGrid", lagnaRasi, d1Items, "Rashi", "", showDegrees);

      // 2. Right Divisional Chart (Switchable: D1, D2, D3, D7, D9, D10, D12, D30, D60)
      let vargaLagnaRasi = data.d9LagnaRasi || 0;
      try {
        const vLagna = panchangam.calculate_varga(data.lagnaLong, activeVarga.num, undefined);
        if (vLagna && vLagna.sign) {
          vargaLagnaRasi = ((vLagna.sign - 1) % 12 + 12) % 12;
        }
      } catch (e) {
        console.warn("Varga Lagna notice:", e);
      }
      if (!RASIS[vargaLagnaRasi]) vargaLagnaRasi = 0;

      const vargaItems = Array.from({ length: 12 }, () => []);
      vargaItems[vargaLagnaRasi].push({
        isLagna: true,
        label: "Asc",
        stateTag: "",
        degText: "",
        fullTitle: "Ascendant (Lagna)",
        exactDeg: formatDMS(lagnaDeg),
        rasiName: RASIS[vargaLagnaRasi].name,
        nakshatra: lagnaNak.name,
        pada: lagnaNak.pada,
        nakLord: lagnaNak.lord,
        dignity: "Lagna Cusp",
        motion: "Direct",
        combust: "",
        vargaInfo: `${activeVarga.label} in ${RASIS[vargaLagnaRasi].name}`
      });

      planetsList.forEach(p => {
        let vRasi = p.navamshaRasi !== undefined ? p.navamshaRasi : 0;
        try {
          const vp = panchangam.calculate_varga(p.longitude, activeVarga.num, undefined);
          if (vp && vp.sign) {
            vRasi = ((vp.sign - 1) % 12 + 12) % 12;
          }
        } catch (e) {
          console.warn("Varga Planet notice:", e);
        }
        if (!vargaItems[vRasi]) vRasi = 0;
        vargaItems[vRasi].push({

          isLagna: false,
          label: p.abbr,
          stateTag: p.stateTag,
          degText: "",
          fullTitle: VEDIC_NAMES[p.name] || p.name,
          exactDeg: formatDMS(p.degInRasi),
          rasiName: RASIS[vRasi].name,
          nakshatra: p.nakshatra,
          pada: p.pada,
          nakLord: p.nakLord,
          dignity: p.dignity,
          motion: p.isNode ? "Retrograde (Always)" : (p.isRetro ? "Retrograde (R)" : "Direct"),
          combust: p.isComb ? "Combust (C)" : "",
          vargaInfo: `${activeVarga.label} in ${RASIS[vRasi].name}`
        });
      });

      renderSouthGrid("d9SouthGrid", vargaLagnaRasi, vargaItems, activeVarga.name, "", false);
    }

    // Populate UI with Calculated Horoscope
    function updateUI(data) {
      currentCalculation = data;
      const { params, lagnaRasi, lagnaDeg, planetsList, dasha, moonLong, panchangData } = data;

      // Banner Updates
      document.getElementById("bannerName").textContent = params.name;
      document.getElementById("bannerGender").textContent = `(${params.gender})`;

      const bannerGotram = document.getElementById("bannerGotram");
      if (bannerGotram) {
        if (params.gotram) {
          bannerGotram.textContent = `• Gotram: ${params.gotram}`;
          bannerGotram.style.display = "inline";
        } else {
          bannerGotram.style.display = "none";
        }
      }

      const bannerCategory = document.getElementById("bannerCategory");
      if (bannerCategory) {
        if (params.category && params.category !== "General") {
          bannerCategory.textContent = params.category;
          bannerCategory.style.display = "inline-block";
        } else {
          bannerCategory.style.display = "none";
        }
      }
      document.getElementById("bannerDate").textContent = params.dateStr;
      document.getElementById("bannerTime").textContent = `${params.timeStr} (UTC${params.tzOffset >= 0 ? '+' : ''}${params.tzOffset})`;
      document.getElementById("bannerPlace").textContent = params.cityName;
      const lagnaD = Math.floor(lagnaDeg);
      const lagnaM = Math.floor((lagnaDeg - lagnaD) * 60);
      document.getElementById("bannerLagna").textContent = `${lagnaD}° ${String(lagnaM).padStart(2, '0')}'`;

      const moonNak = getNakshatraInfo(moonLong);
      document.getElementById("bannerMoon").textContent = `${moonNak.name}-${moonNak.pada}`;
      const AYANAMSHA_LABELS = {
        1: "Lahiri (Chitrapaksha)",
        5: "Krishnamurti (KP)",
        3: "Raman",
        27: "True Chitrapaksha",
        0: "Fagan-Bradley"
      };
      document.getElementById("bannerAyanamsha").textContent = AYANAMSHA_LABELS[params.ayanamshaMode] || "Lahiri";

      // Render Charts
      updateChartsOnly(data);

      // 3. Planetary Positions Table
      const pTbody = document.getElementById("planetsTableBody");
      pTbody.innerHTML = "";

      // Add Lagna row
      const lagnaTr = document.createElement("tr");
      lagnaTr.innerHTML = `
        <td><strong>Ascendant (Lagna)</strong></td>
        <td><strong>${formatDMS(data.lagnaLong)}</strong></td>
        <td><strong>${RASIS[lagnaRasi].name}</strong></td>
        <td>${RASIS[lagnaRasi].lord}</td>
        <td>${getNakshatraInfo(data.lagnaLong).name}</td>
        <td>${getNakshatraInfo(data.lagnaLong).pada}</td>
        <td>Ascendant Cusp</td>
        <td>Direct</td>
        <td><span style="color: var(--text-muted);">-</span></td>
      `;
      pTbody.appendChild(lagnaTr);

      planetsList.forEach(p => {
        const tr = document.createElement("tr");
        let dignityClass = "";
        if (p.dignity === "Exalted") dignityClass = "style='color: var(--success); font-weight: 700;'";
        if (p.dignity === "Debilitated") dignityClass = "style='color: var(--danger); font-weight: 700;'";

        let motionHtml = "Direct";
        if (p.isNode) {
          motionHtml = `<span style="color: var(--text-muted);">Retrograde (Always)</span>`;
        } else if (p.isRetro) {
          motionHtml = `<strong style="color: var(--danger);">Retrograde (R)</strong>`;
        }

        let combustHtml = `<span style="color: var(--text-muted);">-</span>`;
        if (p.isComb) {
          combustHtml = `<strong style="color: var(--danger);">Combust (C)</strong>`;
        }

        const supTag = p.stateTag ? `<sup class="planet-state-sup">${p.stateTag}</sup>` : "";

        tr.innerHTML = `
          <td><strong>${p.name}</strong>${supTag}</td>
          <td>${formatDMS(p.longitude)}</td>
          <td>${RASIS[p.rasiIndex].name}</td>
          <td>${RASIS[p.rasiIndex].lord}</td>
          <td>${p.nakshatra}</td>
          <td>${p.pada}</td>
          <td ${dignityClass}>${p.dignity}</td>
          <td>${motionHtml}</td>
          <td>${combustHtml}</td>
        `;
        pTbody.appendChild(tr);
      });

      // 4. Vimshottari Dasha (Full Hierarchy & Tree View)
      if (moonNak) {
        const dashaData = calculateFullDashaStructure(moonNak, data.birthMs);
        data.dashaData = dashaData;

        if (dashaData.currentActiveMD) {
          document.getElementById("currentMahaLord").textContent = dashaData.currentActiveMD.lord;
          document.getElementById("currentMahaEnd").textContent = `Ends: ${new Date(dashaData.currentActiveMD.endMs).toLocaleDateString()}`;
        }
        if (dashaData.currentActiveAD) {
          document.getElementById("currentAntarLord").textContent = `${dashaData.currentActiveAD.mdLord} - ${dashaData.currentActiveAD.lord}`;
          document.getElementById("currentAntarEnd").textContent = `Ends: ${new Date(dashaData.currentActiveAD.endMs).toLocaleDateString()}`;
        }
        if (dashaData.currentActivePD) {
          document.getElementById("currentPratyantarLord").textContent = `${dashaData.currentActivePD.adLord} - ${dashaData.currentActivePD.lord}`;
          document.getElementById("currentPratyantarEnd").textContent = `Ends: ${new Date(dashaData.currentActivePD.endMs).toLocaleDateString()}`;
        }
        document.getElementById("balanceDashaAtBirth").textContent = dashaData.balanceText;
        const balSub = document.getElementById("balanceDashaSub");
        if (balSub) balSub.textContent = `Janma Nakshatra: ${moonNak.name}-${moonNak.pada} (${moonNak.lord})`;

        renderDashaTreeView(dashaData);
      }

      // 5. Graha Drishti (Aspects on Signs & Other Planets)
      updateGrahaDrishti(data);

      // Shadbala (Six-Fold Strength System)
      updateShadbala(data);

      // 6. Ashtakavarga (SAV South Indian Chakra & BAV Matrix)
      updateAshtakavarga(data);

      // 7. Yogas (Vedic Planetary Combinations)
      updateYogas(data);

      // 8. Birth Panchanga Cards
      if (panchangData) {
        const moonNak = getNakshatraInfo(moonLong);
        const elTithi = document.getElementById("panchTithi");
        if (elTithi) elTithi.textContent = `${panchangData.tithi_name} (#${panchangData.tithi_index})`;
        const elVara = document.getElementById("panchVara");
        if (elVara) elVara.textContent = panchangData.vara_name;
        const elNak = document.getElementById("panchNakshatra");
        if (elNak) elNak.textContent = `${panchangData.nakshatra_name}`;
        const elNakLord = document.getElementById("panchNakshatraLord");
        if (elNakLord) elNakLord.textContent = `Pada ${moonNak.pada} | Ruler: ${moonNak.lord}`;
        const elYoga = document.getElementById("panchYoga");
        if (elYoga) elYoga.textContent = panchangData.yoga_name;
        const elKarana = document.getElementById("panchKarana");
        if (elKarana) elKarana.textContent = panchangData.karana_name;
        const elSunTimes = document.getElementById("panchSunTimes");
        if (elSunTimes) elSunTimes.textContent = `${new Date(panchangData.sunrise).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} / ${new Date(panchangData.sunset).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      }
    }

    // ==========================================================================
    // Full Vimshottari Dasha Calculation Engine (Maha, Antar, Pratyantar)
    // ==========================================================================
    function calculateFullDashaStructure(moonNak, birthMs) {
      const startLord = moonNak.lord;
      let startIdx = DASHA_SEQUENCE.findIndex(d => d.lord.toLowerCase() === startLord.toLowerCase());
      if (startIdx === -1) startIdx = 0;

      const firstSpanYears = DASHA_SEQUENCE[startIdx].years;
      const balanceYears = firstSpanYears * moonNak.fractionRemaining;
      const elapsedYears = firstSpanYears - balanceYears;

      const YEAR_MS = 365.2425 * 24 * 3600 * 1000;
      const nowMs = Date.now();

      let mdStartMs = birthMs;
      let mdAgeYears = 0;
      const mahadashas = [];

      let currentActiveMD = null;
      let currentActiveAD = null;
      let currentActivePD = null;

      for (let m = 0; m < 9; m++) {
        const seqIdx = (startIdx + m) % 9;
        const mItem = DASHA_SEQUENCE[seqIdx];
        const isBirthMD = (m === 0);
        const mFullYears = mItem.years;
        const mActualYears = isBirthMD ? balanceYears : mFullYears;
        const mdEndMs = mdStartMs + (mActualYears * YEAR_MS);
        const mdAgeEnd = mdAgeYears + mActualYears;
        const isCurrentMD = (nowMs >= mdStartMs && nowMs < mdEndMs);

        // Antardashas
        const antardashas = [];
        let adStartMs = mdStartMs;
        let adAgeYears = mdAgeYears;

        const nominalElapsedYears = isBirthMD ? elapsedYears : 0;
        let cumNominalYears = 0;

        for (let a = 0; a < 9; a++) {
          const aIdx = (seqIdx + a) % 9;
          const aItem = DASHA_SEQUENCE[aIdx];
          const aNominalYears = (mFullYears * aItem.years) / 120;
          const nomADStart = cumNominalYears;
          const nomADEnd = cumNominalYears + aNominalYears;
          cumNominalYears = nomADEnd;

          if (isBirthMD && nomADEnd <= nominalElapsedYears) {
            continue; // Completed before birth
          }

          let thisADYears = aNominalYears;
          if (isBirthMD && nomADStart < nominalElapsedYears && nomADEnd > nominalElapsedYears) {
            thisADYears = nomADEnd - nominalElapsedYears;
          }

          const adEndMs = adStartMs + (thisADYears * YEAR_MS);
          const adAgeEnd = adAgeYears + thisADYears;
          const isCurrentAD = (nowMs >= adStartMs && nowMs < adEndMs);

          // Pratyantardashas
          const pratyantardashas = [];
          let pdStartMs = adStartMs;
          const pdRatio = thisADYears / aNominalYears;

          for (let p = 0; p < 9; p++) {
            const pIdx = (aIdx + p) % 9;
            const pItem = DASHA_SEQUENCE[pIdx];
            const pdNominalYears = (mFullYears * aItem.years * pItem.years) / (120 * 120);
            const pdActualYears = pdNominalYears * pdRatio;
            const pdEndMs = pdStartMs + (pdActualYears * YEAR_MS);
            const isCurrentPD = (nowMs >= pdStartMs && nowMs < pdEndMs);

            const pdObj = {
              lord: pItem.lord,
              startMs: pdStartMs,
              endMs: pdEndMs,
              years: pdActualYears,
              isCurrent: isCurrentPD
            };
            pratyantardashas.push(pdObj);
            if (isCurrentPD) {
              currentActivePD = { ...pdObj, mdLord: mItem.lord, adLord: aItem.lord };
            }
            pdStartMs = pdEndMs;
          }

          const adObj = {
            lord: aItem.lord,
            startMs: adStartMs,
            endMs: adEndMs,
            years: thisADYears,
            ageStart: adAgeYears,
            ageEnd: adAgeEnd,
            isCurrent: isCurrentAD,
            pratyantardashas
          };
          antardashas.push(adObj);
          if (isCurrentAD) {
            currentActiveAD = { ...adObj, mdLord: mItem.lord };
          }

          adStartMs = adEndMs;
          adAgeYears = adAgeEnd;
        }

        const mdObj = {
          lord: mItem.lord,
          startMs: mdStartMs,
          endMs: mdEndMs,
          years: mActualYears,
          nominalYears: mFullYears,
          ageStart: mdAgeYears,
          ageEnd: mdAgeEnd,
          isBirthMD,
          isCurrent: isCurrentMD,
          antardashas
        };
        mahadashas.push(mdObj);
        if (isCurrentMD) {
          currentActiveMD = mdObj;
        }

        mdStartMs = mdEndMs;
        mdAgeYears = mdAgeEnd;
      }

      const balanceWholeYears = Math.floor(balanceYears);
      const balanceMonths = Math.floor((balanceYears - balanceWholeYears) * 12);
      const balanceDays = Math.floor((((balanceYears - balanceWholeYears) * 12) - balanceMonths) * 30.4375);

      return {
        mahadashas,
        currentActiveMD,
        currentActiveAD,
        currentActivePD,
        balanceText: `${startLord}: ${balanceWholeYears}y ${balanceMonths}m ${balanceDays}d`,
        balanceYears
      };
    }

    // Helper: format duration nicely (e.g., 2y 4m 15d)
    function formatDashaDuration(yearsFloat) {
      if (yearsFloat <= 0) return "0d";
      const y = Math.floor(yearsFloat);
      const remM = (yearsFloat - y) * 12;
      const m = Math.floor(remM);
      const d = Math.round((remM - m) * 30.4375);
      const parts = [];
      if (y > 0) parts.push(`${y}y`);
      if (m > 0) parts.push(`${m}m`);
      if (d > 0 || parts.length === 0) parts.push(`${d}d`);
      return parts.join(" ");
    }

    // Renders the Interactive Hierarchical Tree View in UI (#dashaTreeContainer)
    function renderDashaTreeView(dashaData) {
      const container = document.getElementById("dashaTreeContainer");
      if (!container) return;
      container.innerHTML = "";

      const nowMs = Date.now();

      dashaData.mahadashas.forEach((md, mIdx) => {
        const isCurrentMD = md.isCurrent;
        const isPastMD = (nowMs >= md.endMs);
        let mdStatus = isCurrentMD ? "Active (Current)" : (isPastMD ? "Completed" : "Upcoming");
        let mdStatusClass = isCurrentMD ? "status-active" : (isPastMD ? "status-completed" : "status-upcoming");

        const node = document.createElement("div");
        node.className = "dasha-tree-node";

        // Mahadasha Row
        const mdRow = document.createElement("div");
        mdRow.className = `dasha-node-row ${isCurrentMD ? 'is-active-period' : ''}`;
        mdRow.innerHTML = `
          <div class="dasha-node-left">
            <span class="dasha-toggle-btn ${isCurrentMD ? 'expanded' : ''}" data-target="ad-sub-${mIdx}">▶</span>
            <span class="dasha-level-badge badge-md">Maha</span>
            <span class="dasha-node-name">🪐 ${md.lord} Mahadasha</span>
            <span style="font-size: 0.74rem; color: var(--text-muted); font-weight: 600;">(${md.nominalYears} Years)</span>
          </div>
          <div class="dasha-node-middle">
            <span><strong>${new Date(md.startMs).toLocaleDateString()}</strong> &nbsp;➔&nbsp; <strong>${new Date(md.endMs).toLocaleDateString()}</strong></span>
            <span>Age: ${md.ageStart.toFixed(1)} – ${md.ageEnd.toFixed(1)}y</span>
          </div>
          <div class="dasha-node-right">
            <span class="dasha-status-pill ${mdStatusClass}">${mdStatus}</span>
          </div>
        `;

        // Antardasha Sub-tree container
        const adSubTree = document.createElement("div");
        adSubTree.id = `ad-sub-${mIdx}`;
        adSubTree.className = `dasha-sub-tree ${isCurrentMD ? 'open' : ''}`;

        md.antardashas.forEach((ad, aIdx) => {
          const isCurrentAD = ad.isCurrent;
          const isPastAD = (nowMs >= ad.endMs);
          let adStatus = isCurrentAD ? "Active" : (isPastAD ? "Completed" : "Upcoming");
          let adStatusClass = isCurrentAD ? "status-active" : (isPastAD ? "status-completed" : "status-upcoming");

          const adNode = document.createElement("div");
          adNode.style.borderBottom = "1px solid var(--border-color)";

          const adRow = document.createElement("div");
          adRow.className = `dasha-node-row ${isCurrentAD ? 'is-active-period' : ''}`;
          adRow.innerHTML = `
            <div class="dasha-node-left">
              <span class="dasha-toggle-btn ${isCurrentAD ? 'expanded' : ''}" data-target="pd-sub-${mIdx}-${aIdx}">▶</span>
              <span class="dasha-level-badge badge-ad">Antar</span>
              <span class="dasha-node-name">${md.lord} — ${ad.lord} (Bhukti)</span>
              <span style="font-size: 0.72rem; color: var(--text-muted);">(${formatDashaDuration(ad.years)})</span>
            </div>
            <div class="dasha-node-middle">
              <span>${new Date(ad.startMs).toLocaleDateString()} &nbsp;➔&nbsp; ${new Date(ad.endMs).toLocaleDateString()}</span>
              <span>Age: ${ad.ageStart.toFixed(1)} – ${ad.ageEnd.toFixed(1)}y</span>
            </div>
            <div class="dasha-node-right">
              <span class="dasha-status-pill ${adStatusClass}">${adStatus}</span>
            </div>
          `;

          // Pratyantardasha Sub-tree container
          const pdSubTree = document.createElement("div");
          pdSubTree.id = `pd-sub-${mIdx}-${aIdx}`;
          pdSubTree.className = `dasha-sub-tree dasha-pratyantar-tree ${isCurrentAD ? 'open' : ''}`;

          ad.pratyantardashas.forEach(pd => {
            const isCurrentPD = pd.isCurrent;
            const isPastPD = (nowMs >= pd.endMs);
            let pdStatus = isCurrentPD ? "Active" : (isPastPD ? "Done" : "Next");
            let pdStatusClass = isCurrentPD ? "status-active" : (isPastPD ? "status-completed" : "status-upcoming");

            const pdRow = document.createElement("div");
            pdRow.className = `dasha-node-row ${isCurrentPD ? 'is-active-period' : ''}`;
            pdRow.style.padding = "6px 14px 6px 64px";
            pdRow.innerHTML = `
              <div class="dasha-node-left">
                <span class="dasha-level-badge badge-pd">PD</span>
                <span style="font-weight: 600; color: var(--text-main); font-size: 0.8rem;">${md.lord} — ${ad.lord} — ${pd.lord}</span>
                <span style="font-size: 0.7rem; color: var(--text-muted);">(${formatDashaDuration(pd.years)})</span>
              </div>
              <div class="dasha-node-middle" style="font-size: 0.75rem;">
                <span>${new Date(pd.startMs).toLocaleDateString()} &nbsp;➔&nbsp; ${new Date(pd.endMs).toLocaleDateString()}</span>
              </div>
              <div class="dasha-node-right">
                <span class="dasha-status-pill ${pdStatusClass}" style="font-size: 0.65rem; padding: 1px 6px;">${pdStatus}</span>
              </div>
            `;
            pdSubTree.appendChild(pdRow);
          });

          adRow.addEventListener("click", (e) => {
            const btn = adRow.querySelector(".dasha-toggle-btn");
            const isOpen = pdSubTree.classList.contains("open");
            pdSubTree.classList.toggle("open", !isOpen);
            if (btn) btn.classList.toggle("expanded", !isOpen);
          });

          adNode.appendChild(adRow);
          adNode.appendChild(pdSubTree);
          adSubTree.appendChild(adNode);
        });

        mdRow.addEventListener("click", (e) => {
          const btn = mdRow.querySelector(".dasha-toggle-btn");
          const isOpen = adSubTree.classList.contains("open");
          adSubTree.classList.toggle("open", !isOpen);
          if (btn) btn.classList.toggle("expanded", !isOpen);
        });

        node.appendChild(mdRow);
        node.appendChild(adSubTree);
        container.appendChild(node);
      });
    }

    // Tree View Toolbar Buttons
    const btnExpandAllDashas = document.getElementById("btnExpandAllDashas");
    if (btnExpandAllDashas) {
      btnExpandAllDashas.addEventListener("click", () => {
        document.querySelectorAll(".dasha-sub-tree").forEach(el => el.classList.add("open"));
        document.querySelectorAll(".dasha-toggle-btn").forEach(btn => btn.classList.add("expanded"));
      });
    }

    const btnCollapseAllDashas = document.getElementById("btnCollapseAllDashas");
    if (btnCollapseAllDashas) {
      btnCollapseAllDashas.addEventListener("click", () => {
        document.querySelectorAll(".dasha-sub-tree").forEach(el => el.classList.remove("open"));
        document.querySelectorAll(".dasha-toggle-btn").forEach(btn => btn.classList.remove("expanded"));
      });
    }

    const btnScrollToCurrentDasha = document.getElementById("btnScrollToCurrentDasha");
    if (btnScrollToCurrentDasha) {
      btnScrollToCurrentDasha.addEventListener("click", () => {
        document.querySelectorAll(".dasha-sub-tree").forEach(el => el.classList.remove("open"));
        document.querySelectorAll(".dasha-toggle-btn").forEach(btn => btn.classList.remove("expanded"));

        const activeRows = document.querySelectorAll(".dasha-node-row.is-active-period");
        activeRows.forEach(row => {
          let parent = row.closest(".dasha-sub-tree");
          while (parent) {
            parent.classList.add("open");
            const toggle = parent.previousElementSibling && parent.previousElementSibling.querySelector(".dasha-toggle-btn");
            if (toggle) toggle.classList.add("expanded");
            parent = parent.parentElement.closest(".dasha-sub-tree");
          }
        });

        if (activeRows.length > 0) {
          activeRows[activeRows.length - 1].scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    }

    // Graha Drishti (Planetary Aspects on Signs & Other Planets)
    function updateGrahaDrishti(data) {
      const tbody = document.getElementById("drishtiTableBody");
      if (!tbody) return;
      tbody.innerHTML = "";

      const { planetsList, lagnaRasi } = data;
      const planetsByRasi = Array.from({ length: 12 }, () => []);
      planetsList.forEach(p => {
        planetsByRasi[p.rasiIndex].push(p.name);
      });

      planetsList.forEach(p => {
        const pName = p.name.toLowerCase();
        let aspectHouses = [7];
        if (pName === "mars") {
          aspectHouses = [4, 7, 8];
        } else if (pName === "jupiter") {
          aspectHouses = [5, 7, 9];
        } else if (pName === "saturn") {
          aspectHouses = [3, 7, 10];
        } else if (pName === "rahu" || pName === "ketu") {
          aspectHouses = [5, 7, 9];
        }

        const placedBhavaFromLagna = ((p.rasiIndex - lagnaRasi + 12) % 12) + 1;
        const placedText = `${RASIS[p.rasiIndex].name} (H${placedBhavaFromLagna})`;

        const aspectedSigns = [];
        const aspectedPlanets = [];

        aspectHouses.forEach(h => {
          const targetRasi = (p.rasiIndex + (h - 1)) % 12;
          const targetBhavaFromLagna = ((targetRasi - lagnaRasi + 12) % 12) + 1;
          aspectedSigns.push(`${RASIS[targetRasi].name} (H${targetBhavaFromLagna})`);

          const planetsInTarget = planetsByRasi[targetRasi];
          if (planetsInTarget && planetsInTarget.length > 0) {
            planetsInTarget.forEach(pl => {
              if (pl !== p.name && !aspectedPlanets.includes(pl)) {
                aspectedPlanets.push(pl);
              }
            });
          }
        });

        const supTag = p.stateTag ? `<sup class="planet-state-sup">${p.stateTag}</sup>` : "";
        const aspectHousesStr = aspectHouses.map(h => `${h}th`).join(", ");
        const aspectedSignsStr = aspectedSigns.join(", ");
        const aspectedPlanetsStr = aspectedPlanets.length > 0
          ? `<strong>${aspectedPlanets.join(", ")}</strong>`
          : `<span style="color: var(--text-muted); font-style: italic;">None</span>`;

        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><strong>${p.name}</strong>${supTag}</td>
          <td>${placedText}</td>
          <td><span style="font-weight: 600; color: var(--primary);">${aspectHousesStr}</span></td>
          <td>${aspectedSignsStr}</td>
          <td>${aspectedPlanetsStr}</td>
        `;
        tbody.appendChild(tr);
      });
    }

    // Shadbala (Six-Fold Strength System)
    let cachedShadbalaData = null;

    function updateShadbala(data) {
      try {
        const results = calculateShadbala(data);
        cachedShadbalaData = results;
        renderShadbalaUI(results);
      } catch (err) {
        console.error("Shadbala calculation error:", err);
      }
    }

    // Ashtakavarga: Interactive Sarvashtakavarga (SAV) & Bhinna Ashtakavarga (BAV)
    let cachedAshtakavargaData = null;
    let activeAshtakaMode = "sav"; // "sav" or 0..6 (Sun..Saturn)

    const ASHTAKA_PLANETS = [
      { id: 0, name: "Sun", vedic: "Surya", abbr: "Su" },
      { id: 1, name: "Moon", vedic: "Chandra", abbr: "Ch" },
      { id: 2, name: "Mars", vedic: "Kuja", abbr: "Ku" },
      { id: 3, name: "Mercury", vedic: "Budha", abbr: "Bu" },
      { id: 4, name: "Jupiter", vedic: "Guru", abbr: "Gu" },
      { id: 5, name: "Venus", vedic: "Shukra", abbr: "Sk" },
      { id: 6, name: "Saturn", vedic: "Shani", abbr: "Sh" }
    ];

    function updateAshtakavarga(data) {
      if (!data.rawPlanets || !data.houses) return;

      let savTotals = null;
      try {
        const sav = panchangam.calculate_ashtakavarga(data.rawPlanets, data.houses.ascendant);
        savTotals = Array.from(sav.totals);
      } catch (err) {
        console.warn("Ashtakavarga SAV notice:", err);
        return;
      }

      const bavObj = {};
      const signColsSum = Array(12).fill(0);
      let grandTotal = 0;

      const bavTbody = document.getElementById("bavTableBody");
      if (bavTbody) bavTbody.innerHTML = "";

      const planetRasiMap = {};
      if (Array.isArray(data.planetsList)) {
        data.planetsList.forEach(p => {
          planetRasiMap[p.name.toLowerCase()] = p.rasiIndex;
        });
      }

      ASHTAKA_PLANETS.forEach(cp => {
        try {
          const pr = panchangam.calculate_prastara_ashtakavarga(cp.id, data.rawPlanets, data.houses.ascendant);
          const colScores = Array(12).fill(0);
          for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 12; c++) {
              colScores[c] += pr.grid[r * 12 + c];
            }
          }
          const rowTotal = colScores.reduce((a, b) => a + b, 0);
          grandTotal += rowTotal;
          for (let c = 0; c < 12; c++) {
            signColsSum[c] += colScores[c];
          }

          const natalRasi = planetRasiMap[cp.name.toLowerCase()] ?? null;

          bavObj[cp.id] = {
            id: cp.id,
            name: cp.name,
            vedic: cp.vedic,
            abbr: cp.abbr,
            scores: colScores,
            total: rowTotal,
            natalRasi: natalRasi
          };

          if (bavTbody) {
            const tr = document.createElement("tr");
            let cells = `<td><strong>${cp.vedic} (${cp.name})</strong></td>`;
            colScores.forEach(score => {
              cells += `<td>${score}</td>`;
            });
            cells += `<td style="font-weight: 700; color: var(--primary);">${rowTotal}</td>`;
            tr.innerHTML = cells;
            bavTbody.appendChild(tr);
          }
        } catch (e) {
          console.warn(`BAV error for ${cp.name}:`, e);
        }
      });

      if (bavTbody) {
        // Total Row (Sarvashtakavarga Totals)
        const totalTr = document.createElement("tr");
        totalTr.style.background = "var(--bg-surface-subtle)";
        totalTr.style.fontWeight = "800";
        let totalCells = `<td><strong>SAV Total</strong></td>`;
        signColsSum.forEach(tot => {
          totalCells += `<td style="color: var(--primary);">${tot}</td>`;
        });
        totalCells += `<td style="color: var(--primary); font-size: 0.95rem;">${grandTotal}</td>`;
        totalTr.innerHTML = totalCells;
        bavTbody.appendChild(totalTr);
      }

      cachedAshtakavargaData = {
        savTotals,
        bav: bavObj,
        lagnaRasi: data.lagnaRasi
      };

      renderAshtakavargaChakra();
    }

    function renderAshtakavargaChakra() {
      if (!cachedAshtakavargaData) return;
      const container = document.getElementById("savSouthGrid");
      if (!container) return;

      const { savTotals, bav, lagnaRasi } = cachedAshtakavargaData;
      const isSav = (activeAshtakaMode === "sav");

      let scores = [];
      let totalBindus = 0;
      let centerTitle = "SAV";
      let centerSubtitle = "(Sarvashtakavarga)";

      if (isSav) {
        scores = savTotals || Array(12).fill(0);
        totalBindus = scores.reduce((a, b) => a + b, 0);
        centerTitle = "SAV";
        centerSubtitle = "(Sarvashtakavarga)";
      } else {
        const pData = bav[activeAshtakaMode];
        if (pData) {
          scores = pData.scores;
          totalBindus = pData.total;
          centerTitle = `BAV - ${pData.abbr}`;
          const inRasiStr = (pData.natalRasi !== null && RASIS[pData.natalRasi]) ? ` in ${RASIS[pData.natalRasi].name}` : '';
          centerSubtitle = `${pData.vedic} (${pData.name})${inRasiStr}`;
        }
      }

      // Update header summary text
      const summaryEl = document.getElementById("ashtakaHeaderSummary");
      if (summaryEl) {
        summaryEl.textContent = `${isSav ? 'Sarva (Total)' : centerSubtitle}: ${totalBindus} Bindus`;
      }

      // Update button active state
      const btnSav = document.getElementById("btnAshtakaSav");
      if (btnSav) btnSav.classList.toggle("active", isSav);

      document.querySelectorAll(".ashtaka-btn-planet").forEach(btn => {
        const pId = btn.getAttribute("data-planet");
        btn.classList.toggle("active", !isSav && String(pId) === String(activeAshtakaMode));
      });

      const cellPositions = [
        { rasi: 11, col: 1, row: 1 },
        { rasi: 0, col: 2, row: 1 },
        { rasi: 1, col: 3, row: 1 },
        { rasi: 2, col: 4, row: 1 },
        { rasi: 3, col: 4, row: 2 },
        { rasi: 4, col: 4, row: 3 },
        { rasi: 5, col: 4, row: 4 },
        { rasi: 6, col: 3, row: 4 },
        { rasi: 7, col: 2, row: 4 },
        { rasi: 8, col: 1, row: 4 },
        { rasi: 9, col: 1, row: 3 },
        { rasi: 10, col: 1, row: 2 }
      ];

      const pData = isSav ? null : bav[activeAshtakaMode];
      let cellsHtml = "";
      cellPositions.forEach(({ rasi, col, row }) => {
        let isHighlighted = false;
        let badgeTag = "";

        if (isSav) {
          // In SAV: Highlight Lagna (Ascendant)
          isHighlighted = (rasi === lagnaRasi);
          if (isHighlighted) badgeTag = " (Asc)";
        } else if (pData && pData.natalRasi !== null && pData.natalRasi !== undefined) {
          // In BAV: Do NOT highlight Lagna; highlight the natal sign where this planet is placed!
          isHighlighted = (rasi === pData.natalRasi);
          if (isHighlighted) badgeTag = ` (${pData.abbr})`;
        }

        const score = scores[rasi] || 0;
        // In SAV: >= 28 is favorable (green); in BAV: >= 4 is favorable (green)
        const isFavorable = isSav ? (score >= 28) : (score >= 4);
        const scoreCls = isFavorable ? "sav-score-favorable" : "sav-score-normal";

        cellsHtml += `
          <div class="rasi-cell ${isHighlighted ? 'is-lagna' : ''}" style="grid-column: ${col}; grid-row: ${row}; flex-direction: column; justify-content: center; align-items: center; gap: 4px; padding: 6px;">
            <span style="font-size: 0.72rem; font-weight: 700; color: ${isHighlighted ? 'var(--primary)' : 'var(--text-subtle)'};">${RASIS[rasi].name.slice(0, 3)}${badgeTag}</span>
            <span class="sav-score-num ${scoreCls}">${score}</span>
          </div>
        `;
      });

      const centerHtml = `
        <div class="chart-center-box" style="display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 10px;">
          <div class="center-heading" style="font-size: 1.15rem; font-weight: 900; letter-spacing: 1.5px; color: var(--primary); text-transform: uppercase;">${centerTitle}</div>
          <div style="font-size: 0.8rem; font-weight: 700; color: var(--text-main); margin-top: 2px;">${centerSubtitle}</div>
          <div style="font-size: 0.72rem; font-weight: 700; color: var(--text-muted); margin-top: 5px; padding: 2px 8px; background: var(--bg-surface-subtle); border-radius: 10px; border: 1px solid var(--border-color);">
            Total: ${totalBindus} Bindus
          </div>
        </div>
      `;

      container.innerHTML = cellsHtml + centerHtml;
    }

    // Attach click events for Ashtakavarga interactive controls
    document.getElementById("btnAshtakaSav")?.addEventListener("click", () => {
      activeAshtakaMode = "sav";
      renderAshtakavargaChakra();
    });

    document.querySelectorAll(".ashtaka-btn-planet").forEach(btn => {
      btn.addEventListener("click", () => {
        activeAshtakaMode = btn.getAttribute("data-planet");
        renderAshtakavargaChakra();
      });
    });

    // ==========================================================================
    // 7. Vedic Yogas Engine (Classical Parashara & Jaimini Combinations)
    // ==========================================================================
    let cachedYogasList = [];
    let activeYogaCategory = "all";
    let yogaSearchQuery = "";

    function updateYogas(data) {
      if (!data) return;
      cachedYogasList = detectAllYogas(data);
      updateYogaCategoryCounts();
      renderYogasGrid();
    }

    function updateYogaCategoryCounts() {
      const counts = {
        all: cachedYogasList.length,
        mahapurusha: 0,
        raja: 0,
        dhana: 0,
        chandra: 0,
        surya: 0,
        other: 0
      };

      cachedYogasList.forEach(y => {
        if (y.category === "mahapurusha") counts.mahapurusha++;
        else if (y.category === "raja") counts.raja++;
        else if (y.category === "dhana") counts.dhana++;
        else if (y.category === "chandra") counts.chandra++;
        else if (y.category === "surya") counts.surya++;
        else counts.other++;
      });

      const totalEl = document.getElementById("yogasTotalCount");
      if (totalEl) totalEl.textContent = counts.all;

      const setBadge = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };

      setBadge("catCountAll", counts.all);
      setBadge("catCountMahapurusha", counts.mahapurusha);
      setBadge("catCountRaja", counts.raja);
      setBadge("catCountDhana", counts.dhana);
      setBadge("catCountChandra", counts.chandra);
      setBadge("catCountSurya", counts.surya);
      setBadge("catCountOther", counts.other);
    }

    function renderYogasGrid() {
      const container = document.getElementById("yogasCardsContainer");
      if (!container) return;

      const q = yogaSearchQuery.toLowerCase();
      const filtered = cachedYogasList.filter(y => {
        // Category check
        let catMatch = false;
        if (activeYogaCategory === "all") catMatch = true;
        else if (activeYogaCategory === "other") {
          catMatch = !["mahapurusha", "raja", "dhana", "chandra", "surya"].includes(y.category);
        } else {
          catMatch = (y.category === activeYogaCategory);
        }
        if (!catMatch) return false;

        // Search query check
        if (!q) return true;
        const text = `${y.nameEn} ${y.nameTe} ${y.reasonEn} ${y.reasonTe} ${y.effectsEn} ${y.effectsTe} ${y.planets.map(p => p.name).join(' ')}`.toLowerCase();
        return text.includes(q);
      });

      if (filtered.length === 0) {
        container.innerHTML = `
          <div class="yoga-empty-state">
            <div style="font-size: 2.2rem; margin-bottom: 8px;">✨</div>
            <div style="font-size: 1rem; font-weight: 700; color: var(--text-main);">No Yogas Found for This Selection</div>
            <div style="font-size: 0.82rem; color: var(--text-muted); margin-top: 4px;">
              ${yogaSearchQuery ? 'Try modifying your search keywords or ' : ''}select "All" to view all active yogas.
            </div>
          </div>
        `;
        return;
      }

      const catIcons = {
        mahapurusha: "⭐",
        raja: "👑",
        dhana: "💎",
        chandra: "🌙",
        surya: "☀️",
        other: "🛡️"
      };

      let html = "";
      filtered.forEach(y => {
        const icon = catIcons[y.category] || "✨";
        const catCls = `cat-${y.category}`;
        const pillCls = `pill-${y.category}`;

        const planetsHtml = y.planets.map(p => `
          <span class="yoga-planet-chip">🪐 <strong>${p.name}</strong> (${p.rasi})</span>
        `).join("");

        const housesHtml = (y.houses || []).map(h => `
          <span class="yoga-house-chip">House ${h}</span>
        `).join("");

        html += `
          <div class="yoga-card ${catCls}">
            <div class="yoga-card-header">
              <div class="yoga-title-group">
                <div class="yoga-name-en">
                  <span>${icon}</span> ${y.nameEn}
                </div>
                <div class="yoga-name-te">${y.nameTe}</div>
              </div>
              <span class="yoga-category-pill ${pillCls}">${y.catLabel}</span>
            </div>

            <div class="yoga-planets-row">
              ${planetsHtml}
              ${housesHtml}
            </div>

            <div class="yoga-reason-box">
              <div class="yoga-reason-label"><span>💡</span> ఎందుకు ఏర్పడింది / Formation Rationale</div>
              <div style="font-weight: 600;">${y.reasonTe}</div>
              <div style="font-size: 0.77rem; color: var(--text-muted); margin-top: 3px;">${y.reasonEn}</div>
            </div>

            <div class="yoga-effects-box">
              <div class="yoga-effects-label"><span>📜</span> ఫలితం / Effects &amp; Significance</div>
              <div>${y.effectsTe}</div>
              <div style="font-size: 0.77rem; color: var(--text-muted); margin-top: 3px;">${y.effectsEn}</div>
            </div>
          </div>
        `;
      });

      container.innerHTML = html;
    }

    function detectAllYogas(data) {
      const yogas = [];
      if (!data || !Array.isArray(data.planetsList)) return yogas;

      const pMap = {};
      data.planetsList.forEach(p => {
        pMap[(p.name || "").toLowerCase()] = p;
      });

      const lagnaRasi = data.lagnaRasi ?? 0;
      const TELUGU_RASIS = ["మేషం", "వృషభం", "మిథునం", "కర్కాటకం", "సింహం", "కన్య", "తుల", "వృశ్చికం", "ధనుస్సు", "మకరం", "కుంభం", "మీనం"];
      const rasiName = (idx) => (RASIS[idx] ? RASIS[idx].name : "");
      const rasiTe = (idx) => TELUGU_RASIS[idx] || "";
      const houseFrom = (rasi, baseRasi) => (((rasi - baseRasi + 12) % 12) + 1);
      const houseOf = (planet) => planet ? houseFrom(planet.rasiIndex, lagnaRasi) : 0;

      // Exaltation & Debilitation & Own Signs
      const exaltSigns = { sun: 0, moon: 1, mars: 9, mercury: 5, jupiter: 3, venus: 11, saturn: 6 };
      const debilSigns = { sun: 6, moon: 7, mars: 3, mercury: 11, jupiter: 9, venus: 5, saturn: 0 };
      const ownSigns = {
        sun: [4],
        moon: [3],
        mars: [0, 7],
        mercury: [2, 5],
        jupiter: [8, 11],
        venus: [1, 6],
        saturn: [9, 10]
      };

      const signLords = [
        "mars", "venus", "mercury", "moon", "sun", "mercury",
        "venus", "mars", "jupiter", "saturn", "saturn", "jupiter"
      ];
      const houseLord = (h) => {
        const s = (lagnaRasi + h - 1) % 12;
        return signLords[s];
      };

      const sun = pMap["sun"];
      const moon = pMap["moon"];
      const mars = pMap["mars"];
      const mercury = pMap["mercury"];
      const jupiter = pMap["jupiter"];
      const venus = pMap["venus"];
      const saturn = pMap["saturn"];

      const isKendra = (h) => [1, 4, 7, 10].includes(h);
      const isTrikona = (h) => [1, 5, 9].includes(h);
      const isUpachaya = (h) => [3, 6, 10, 11].includes(h);
      const isDusthana = (h) => [6, 8, 12].includes(h);

      // -------------------------------------------------------------
      // 1. PANCHA MAHAPURUSHA YOGAS
      // -------------------------------------------------------------
      // Ruchaka (Mars)
      if (mars && isKendra(houseOf(mars)) && (mars.rasiIndex === exaltSigns.mars || ownSigns.mars.includes(mars.rasiIndex))) {
        const isExalt = (mars.rasiIndex === exaltSigns.mars);
        yogas.push({
          id: "ruchaka",
          nameEn: "Ruchaka Yoga",
          nameTe: "రుచక యోగం",
          category: "mahapurusha",
          catLabel: "⭐ Mahapurusha",
          planets: [{ name: "Mars (Kuja)", rasi: rasiName(mars.rasiIndex) }],
          houses: [houseOf(mars)],
          reasonEn: `Mars is placed in ${isExalt ? 'exaltation' : 'own sign'} (${rasiName(mars.rasiIndex)}) in a Kendra (${houseOf(mars)}th house) from Lagna.`,
          reasonTe: `కుజుడు లగ్నం నుండి ${houseOf(mars)}వ కేంద్రంలో ${isExalt ? 'ఉచ్చక్షేత్రమైన' : 'స్వక్షేత్రమైన'} ${rasiTe(mars.rasiIndex)} (${rasiName(mars.rasiIndex)}) లో ఉన్నాడు.`,
          effectsEn: "Endows high courage, bold leadership, victory over adversaries, physical vitality, command over property and military/administrative honor.",
          effectsTe: "అద్భుతమైన ధైర్యసాహసాలు, సేనా/పాలనా నాయకత్వం, శత్రువులపై సంపూర్ణ విజయం, ఆత్మవిశ్వాసం మరియు భూలాభం."
        });
      }

      // Bhadra (Mercury)
      if (mercury && isKendra(houseOf(mercury)) && (mercury.rasiIndex === exaltSigns.mercury || ownSigns.mercury.includes(mercury.rasiIndex))) {
        const isExalt = (mercury.rasiIndex === exaltSigns.mercury);
        yogas.push({
          id: "bhadra",
          nameEn: "Bhadra Yoga",
          nameTe: "భద్ర యోగం",
          category: "mahapurusha",
          catLabel: "⭐ Mahapurusha",
          planets: [{ name: "Mercury (Budha)", rasi: rasiName(mercury.rasiIndex) }],
          houses: [houseOf(mercury)],
          reasonEn: `Mercury is placed in ${isExalt ? 'exaltation' : 'own sign'} (${rasiName(mercury.rasiIndex)}) in a Kendra (${houseOf(mercury)}th house) from Lagna.`,
          reasonTe: `బుధుడు లగ్నం నుండి ${houseOf(mercury)}వ కేంద్రంలో ${isExalt ? 'ఉచ్చక్షేత్రమైన' : 'స్వక్షేత్రమైన'} ${rasiTe(mercury.rasiIndex)} (${rasiName(mercury.rasiIndex)}) లో ఉన్నాడు.`,
          effectsEn: "Sharp intellectual brilliance, eloquence, mercantile acumen, scholarly mastery, dignified long life and royal favor.",
          effectsTe: "తీక్షణమైన మేధస్సు, వాక్చాతుర్యం, వ్యాపార నైపుణ్యం, విద్యా వైదుష్యం మరియు సమాజంలో ఉన్నత గౌరవాలు."
        });
      }

      // Hamsa (Jupiter)
      if (jupiter && isKendra(houseOf(jupiter)) && (jupiter.rasiIndex === exaltSigns.jupiter || ownSigns.jupiter.includes(jupiter.rasiIndex))) {
        const isExalt = (jupiter.rasiIndex === exaltSigns.jupiter);
        yogas.push({
          id: "hamsa",
          nameEn: "Hamsa Yoga",
          nameTe: "హంస యోగం",
          category: "mahapurusha",
          catLabel: "⭐ Mahapurusha",
          planets: [{ name: "Jupiter (Guru)", rasi: rasiName(jupiter.rasiIndex) }],
          houses: [houseOf(jupiter)],
          reasonEn: `Jupiter is placed in ${isExalt ? 'exaltation' : 'own sign'} (${rasiName(jupiter.rasiIndex)}) in a Kendra (${houseOf(jupiter)}th house) from Lagna.`,
          reasonTe: `గురువు లగ్నం నుండి ${houseOf(jupiter)}వ కేంద్రంలో ${isExalt ? 'ఉచ్చక్షేత్రమైన' : 'స్వక్షేత్రమైన'} ${rasiTe(jupiter.rasiIndex)} (${rasiName(jupiter.rasiIndex)}) లో ఉన్నాడు.`,
          effectsEn: "Supreme spiritual wisdom, righteousness, respect from sovereigns and scholars, auspicious fortune and philanthropic fame.",
          effectsTe: "ఉత్తమ విజ్ఞానం, ధార్మిక చింతన, సద్గుణాలు, సమాజంలో విశేష పూజ్యభావం మరియు నిరంతర భాగ్యోన్నతి."
        });
      }

      // Malavya (Venus)
      if (venus && isKendra(houseOf(venus)) && (venus.rasiIndex === exaltSigns.venus || ownSigns.venus.includes(venus.rasiIndex))) {
        const isExalt = (venus.rasiIndex === exaltSigns.venus);
        yogas.push({
          id: "malavya",
          nameEn: "Malavya Yoga",
          nameTe: "మాళవ్య యోగం",
          category: "mahapurusha",
          catLabel: "⭐ Mahapurusha",
          planets: [{ name: "Venus (Shukra)", rasi: rasiName(venus.rasiIndex) }],
          houses: [houseOf(venus)],
          reasonEn: `Venus is placed in ${isExalt ? 'exaltation' : 'own sign'} (${rasiName(venus.rasiIndex)}) in a Kendra (${houseOf(venus)}th house) from Lagna.`,
          reasonTe: `శుక్రుడు లగ్నం నుండి ${houseOf(venus)}వ కేంద్రంలో ${isExalt ? 'ఉచ్చక్షేత్రమైన' : 'స్వక్షేత్రమైన'} ${rasiTe(venus.rasiIndex)} (${rasiName(venus.rasiIndex)}) లో ఉన్నాడు.`,
          effectsEn: "Luxurious lifestyle, artistic and cultural excellence, marital bliss, fine vehicles, wealth and charming persona.",
          effectsTe: "విలాసవంతమైన జీవితం, కళా నైపుణ్యాలు, సౌందర్య ఆకర్షణ, వాహన సౌఖ్యం మరియు సకల భోగభాగ్యాలు."
        });
      }

      // Sasa (Saturn)
      if (saturn && isKendra(houseOf(saturn)) && (saturn.rasiIndex === exaltSigns.saturn || ownSigns.saturn.includes(saturn.rasiIndex))) {
        const isExalt = (saturn.rasiIndex === exaltSigns.saturn);
        yogas.push({
          id: "sasa",
          nameEn: "Sasa Yoga",
          nameTe: "శశ యోగం",
          category: "mahapurusha",
          catLabel: "⭐ Mahapurusha",
          planets: [{ name: "Saturn (Shani)", rasi: rasiName(saturn.rasiIndex) }],
          houses: [houseOf(saturn)],
          reasonEn: `Saturn is placed in ${isExalt ? 'exaltation' : 'own sign'} (${rasiName(saturn.rasiIndex)}) in a Kendra (${houseOf(saturn)}th house) from Lagna.`,
          reasonTe: `శని లగ్నం నుండి ${houseOf(saturn)}వ కేంద్రంలో ${isExalt ? 'ఉచ్చక్షేత్రమైన' : 'స్వక్షేత్రమైన'} ${rasiTe(saturn.rasiIndex)} (${rasiName(saturn.rasiIndex)}) లో ఉన్నాడు.`,
          effectsEn: "Leadership over large populations, perseverance, authority, judicial fairness, strategic depth and lasting worldly success.",
          effectsTe: "ప్రజా నాయకత్వం, అపార సహనం, కష్టపడే స్వభావం, అధికారం మరియు దీర్ఘకాలిక తిరుగులేని విజయం."
        });
      }

      // -------------------------------------------------------------
      // 2. MAJOR RAJA YOGAS
      // -------------------------------------------------------------
      // Gaja Kesari Yoga
      if (jupiter && moon) {
        const jupFromMoon = houseFrom(jupiter.rasiIndex, moon.rasiIndex);
        if ([1, 4, 7, 10].includes(jupFromMoon)) {
          yogas.push({
            id: "gajakesari",
            nameEn: "Gaja Kesari Yoga",
            nameTe: "గజకేసరి యోగం",
            category: "raja",
            catLabel: "👑 Raja Yoga",
            planets: [
              { name: "Jupiter (Guru)", rasi: rasiName(jupiter.rasiIndex) },
              { name: "Moon (Chandra)", rasi: rasiName(moon.rasiIndex) }
            ],
            houses: [houseOf(jupiter), houseOf(moon)],
            reasonEn: `Jupiter is in a Kendra (${jupFromMoon}th house) from Moon in ${rasiName(moon.rasiIndex)}.`,
            reasonTe: `గురువు చంద్రుని (${rasiTe(moon.rasiIndex)}) నుండి ${jupFromMoon}వ కేంద్ర స్థానంలో (${rasiTe(jupiter.rasiIndex)}) ఉన్నాడు.`,
            effectsEn: "Enduring fame, eminent intellectual prowess, noble virtues, overcoming obstacles like a lion among elephants, and sustained prosperity.",
            effectsTe: "గజములలో సింహం వలె శత్రువులపై ఆధిక్యం, చిరకాల కీర్తి ప్రతిష్టలు, విస్తృత మేధస్సు, ఉన్నత గౌరవం మరియు సంపద."
          });
        }
      }

      // Budhaditya Yoga
      if (sun && mercury && sun.rasiIndex === mercury.rasiIndex) {
        yogas.push({
          id: "budhaditya",
          nameEn: "Budhaditya Yoga",
          nameTe: "బుధాదిత్య యోగం",
          category: "raja",
          catLabel: "👑 Raja Yoga",
          planets: [
            { name: "Sun (Surya)", rasi: rasiName(sun.rasiIndex) },
            { name: "Mercury (Budha)", rasi: rasiName(mercury.rasiIndex) }
          ],
          houses: [houseOf(sun)],
          reasonEn: `Sun and Mercury are conjunct in ${rasiName(sun.rasiIndex)} (${houseOf(sun)}th house from Lagna).`,
          reasonTe: `సూర్యుడు మరియు బుధుడు కలిసి ${houseOf(sun)}వ స్థానమైన ${rasiTe(sun.rasiIndex)} (${rasiName(sun.rasiIndex)}) లో యుతి చెందారు.`,
          effectsEn: "High intelligence, administrative ability, eloquence, analytical skill, respect from superiors and scholarly distinction.",
          effectsTe: "కుశాగ్ర బుద్ధి, పరిపాలనా సామర్థ్యం, గణిత/శాస్త్ర వైదుష్యం, ఉన్నత వర్గాల మన్ననలు మరియు వృత్తి గౌరవం."
        });
      }

      // Dharma-Karmadhipati Yoga (9th & 10th lords)
      const l9Key = houseLord(9);
      const l10Key = houseLord(10);
      const l9Planet = pMap[l9Key];
      const l10Planet = pMap[l10Key];
      if (l9Planet && l10Planet && l9Key !== l10Key) {
        const isConj = (l9Planet.rasiIndex === l10Planet.rasiIndex);
        const isOpp = (houseFrom(l10Planet.rasiIndex, l9Planet.rasiIndex) === 7);
        const isParivartana = (ownSigns[l9Key]?.includes(l10Planet.rasiIndex) && ownSigns[l10Key]?.includes(l9Planet.rasiIndex));
        if (isConj || isOpp || isParivartana) {
          yogas.push({
            id: "dharmakarma",
            nameEn: "Dharma-Karmadhipati Yoga",
            nameTe: "ధర్మ-కర్మాధిపతి యోగం",
            category: "raja",
            catLabel: "👑 Major Raja Yoga",
            planets: [
              { name: `9th Lord ${l9Planet.name}`, rasi: rasiName(l9Planet.rasiIndex) },
              { name: `10th Lord ${l10Planet.name}`, rasi: rasiName(l10Planet.rasiIndex) }
            ],
            houses: [houseOf(l9Planet), houseOf(l10Planet)],
            reasonEn: `9th lord (${l9Planet.name}) and 10th lord (${l10Planet.name}) are related by ${isParivartana ? 'mutual exchange (Parivartana)' : isConj ? 'conjunction' : 'mutual aspect'}.`,
            reasonTe: `9వ భాగ్యాధిపతి (${l9Planet.name}) మరియు 10వ కర్మాధిపతి (${l10Planet.name}) ${isParivartana ? 'పరివర్తన' : isConj ? 'యుతి' : 'దృష్టి'} సంబంధం కలిగి ఉన్నారు.`,
            effectsEn: "One of the highest classical Raja Yogas. Bestows righteous leadership, high status, fame, ethical executive authority and lasting success.",
            effectsTe: "అత్యున్నత రాజయోగం. ధర్మబద్ధమైన వృత్తి, సమాజంలో ఉన్నత అధికార పదవులు, కీర్తి ప్రతిష్టలు, అఖండ భాగ్యోన్నతి."
          });
        }
      }

      // Kendra-Trikonadhipati Raja Yoga (General 1/4/7/10 with 5/9)
      const kendraLords = [houseLord(1), houseLord(4), houseLord(7), houseLord(10)];
      const trikonaLords = [houseLord(5), houseLord(9)];
      const checkedPairs = new Set();
      kendraLords.forEach(kKey => {
        trikonaLords.forEach(tKey => {
          if (kKey && tKey && kKey !== tKey) {
            const pairId = [kKey, tKey].sort().join("-");
            if (pairId === [l9Key, l10Key].sort().join("-")) return;
            if (checkedPairs.has(pairId)) return;
            const pK = pMap[kKey];
            const pT = pMap[tKey];
            if (pK && pT && pK.rasiIndex === pT.rasiIndex) {
              checkedPairs.add(pairId);
              yogas.push({
                id: `kt-${pairId}`,
                nameEn: "Kendra-Trikona Raja Yoga",
                nameTe: "కేంద్ర-త్రికోణాధిపతి రాజయోగం",
                category: "raja",
                catLabel: "👑 Raja Yoga",
                planets: [
                  { name: pK.name, rasi: rasiName(pK.rasiIndex) },
                  { name: pT.name, rasi: rasiName(pT.rasiIndex) }
                ],
                houses: [houseOf(pK)],
                reasonEn: `Kendra lord (${pK.name}) and Trikona lord (${pT.name}) are conjunct in ${houseOf(pK)}th house (${rasiName(pK.rasiIndex)}).`,
                reasonTe: `కేంద్రాధిపతి (${pK.name}) మరియు త్రికోణాధిపతి (${pT.name}) కలిసి ${houseOf(pK)}వ స్థానంలో యుతి చెందారు.`,
                effectsEn: "Brings fortune, authority, recognition, upward career mobility, and harmonious life circumstances.",
                effectsTe: "జీవితంలో నిరంతర పురోగతి, అదృష్టం, అధికార గౌరవాలు మరియు శుభ ఫలితాలు."
              });
            }
          }
        });
      });

      // Amala Yoga (Benefic in 10th from Lagna or Moon)
      const benefics = ["jupiter", "venus", "mercury"];
      for (const bKey of benefics) {
        const bp = pMap[bKey];
        if (bp) {
          const hFromLagna = houseOf(bp);
          const hFromMoon = moon ? houseFrom(bp.rasiIndex, moon.rasiIndex) : 0;
          if (hFromLagna === 10 || hFromMoon === 10) {
            const fromStr = (hFromLagna === 10) ? "Lagna" : "Moon";
            yogas.push({
              id: "amala",
              nameEn: "Amala Yoga",
              nameTe: "అమల యోగం",
              category: "raja",
              catLabel: "👑 Raja Yoga",
              planets: [{ name: bp.name, rasi: rasiName(bp.rasiIndex) }],
              houses: [hFromLagna],
              reasonEn: `Natural benefic ${bp.name} occupies the 10th house from ${fromStr} in ${rasiName(bp.rasiIndex)}.`,
              reasonTe: `సహజ శుభగ్రహమైన ${bp.name} ${fromStr === 'Lagna' ? 'లగ్నం' : 'చంద్రుని'} నుండి 10వ కర్మ స్థానంలో ఉన్నాడు.`,
              effectsEn: "Stainless reputation, spotless moral character, sustained professional authority, widespread public goodwill.",
              effectsTe: "నిష్కళంకమైన కీర్తి, సదాచార ప్రవర్తన, వృత్తిపరమైన స్థిరత్వం, ప్రజలలో విశేష గౌరవం."
            });
            break;
          }
        }
      }

      // Saraswati Yoga (Jup, Ven, Mer in Kendras/Trikonas/2nd)
      if (jupiter && venus && mercury) {
        const validH = [1, 2, 4, 5, 7, 9, 10];
        if (validH.includes(houseOf(jupiter)) && validH.includes(houseOf(venus)) && validH.includes(houseOf(mercury))) {
          yogas.push({
            id: "saraswati",
            nameEn: "Saraswati Yoga",
            nameTe: "సరస్వతీ యోగం",
            category: "raja",
            catLabel: "👑 Raja Yoga",
            planets: [
              { name: "Jupiter", rasi: rasiName(jupiter.rasiIndex) },
              { name: "Venus", rasi: rasiName(venus.rasiIndex) },
              { name: "Mercury", rasi: rasiName(mercury.rasiIndex) }
            ],
            houses: [houseOf(jupiter), houseOf(venus), houseOf(mercury)],
            reasonEn: `Jupiter, Venus, and Mercury are all placed in Kendra, Trikona, or 2nd houses.`,
            reasonTe: `విద్యాకారకులైన గురు, శుక్ర, బుధులు కేంద్ర/త్రికోణ/2వ స్థానాల్లో శుభస్థితిలో ఉన్నారు.`,
            effectsEn: "Exceptional mastery in learning, scholarship, eloquence, poetry, music, literature, and celebrated intellect.",
            effectsTe: "సకల విద్యా ప్రావీణ్యం, పాండిత్యం, వాగ్వైభవం, సంగీత/సాహిత్య/కళా నైపుణ్యం మరియు లోక ఖ్యాతి."
          });
        }
      }

      // -------------------------------------------------------------
      // 3. DHANA YOGAS
      // -------------------------------------------------------------
      // Chandra Mangala Yoga
      if (moon && mars) {
        const isConj = (moon.rasiIndex === mars.rasiIndex);
        const isOpp = (houseFrom(mars.rasiIndex, moon.rasiIndex) === 7);
        if (isConj || isOpp) {
          yogas.push({
            id: "chandramangala",
            nameEn: "Chandra Mangala Yoga",
            nameTe: "చంద్ర మంగళ యోగం",
            category: "dhana",
            catLabel: "💎 Dhana Yoga",
            planets: [
              { name: "Moon (Chandra)", rasi: rasiName(moon.rasiIndex) },
              { name: "Mars (Kuja)", rasi: rasiName(mars.rasiIndex) }
            ],
            houses: [houseOf(moon), houseOf(mars)],
            reasonEn: `Moon and Mars are in mutual ${isConj ? 'conjunction in ' + rasiName(moon.rasiIndex) : '7th aspect (opposition)'}.`,
            reasonTe: `చంద్రుడు మరియు కుజుడు పరస్పరం ${isConj ? 'యుతి' : '7వ సమసప్తక దృష్టి'} సంబంధం కలిగి ఉన్నారు.`,
            effectsEn: "Sharp mercantile and financial instinct, accumulation of wealth through initiative, enterprise, land/real estate success.",
            effectsTe: "వ్యాపార చతురత, ఆర్థిక సంపద, భూ లాభాలు, శ్రమతో కూడిన స్థిరాస్తుల సంపాదన."
          });
        }
      }

      // Lakshmi Yoga
      if (l9Planet && !isDusthana(houseOf(pMap[houseLord(1)]))) {
        const h9 = houseOf(l9Planet);
        const isStrong = (l9Planet.rasiIndex === exaltSigns[l9Key] || ownSigns[l9Key]?.includes(l9Planet.rasiIndex));
        if ((isKendra(h9) || isTrikona(h9)) && isStrong) {
          yogas.push({
            id: "lakshmi",
            nameEn: "Lakshmi Yoga",
            nameTe: "లక్ష్మీ యోగం",
            category: "dhana",
            catLabel: "💎 Dhana Yoga",
            planets: [{ name: `9th Lord ${l9Planet.name}`, rasi: rasiName(l9Planet.rasiIndex) }],
            houses: [h9],
            reasonEn: `9th lord (${l9Planet.name}) is exalted or in own sign in a Kendra/Trikona (${h9}th house), and Lagna lord is well-placed.`,
            reasonTe: `9వ భాగ్యాధిపతి (${l9Planet.name}) కేంద్ర/త్రికోణమైన ${h9}వ స్థానంలో స్వ/ఉచ్చ స్థితిలో బలపడి ఉన్నాడు.`,
            effectsEn: "Abundant wealth, royal grace, virtuous personality, philanthropic nature and protection from financial distress.",
            effectsTe: "నిరంతర ధనధాన్య వృద్ధి, రాజాశ్రయం, ఉన్నత వ్యక్తిత్వం మరియు సంపూర్ణ ఆర్థిక రక్షణ."
          });
        }
      }

      // Dhana Yoga (2nd & 11th connection)
      const l2Key = houseLord(2);
      const l11Key = houseLord(11);
      const l2Planet = pMap[l2Key];
      const l11Planet = pMap[l11Key];
      if (l2Planet && l11Planet && l2Key !== l11Key) {
        const isConj = (l2Planet.rasiIndex === l11Planet.rasiIndex);
        const isOpp = (houseFrom(l11Planet.rasiIndex, l2Planet.rasiIndex) === 7);
        const isParivartana = (ownSigns[l2Key]?.includes(l11Planet.rasiIndex) && ownSigns[l11Key]?.includes(l2Planet.rasiIndex));
        if (isConj || isOpp || isParivartana) {
          yogas.push({
            id: "dhana_2_11",
            nameEn: "Dhana Yoga (2nd & 11th)",
            nameTe: "మహా ధన యోగం",
            category: "dhana",
            catLabel: "💎 Dhana Yoga",
            planets: [
              { name: `2nd Lord ${l2Planet.name}`, rasi: rasiName(l2Planet.rasiIndex) },
              { name: `11th Lord ${l11Planet.name}`, rasi: rasiName(l11Planet.rasiIndex) }
            ],
            houses: [houseOf(l2Planet), houseOf(l11Planet)],
            reasonEn: `2nd lord (${l2Planet.name}) and 11th lord (${l11Planet.name}) are related by ${isParivartana ? 'mutual exchange' : isConj ? 'conjunction' : 'mutual aspect'}.`,
            reasonTe: `2వ ధనాధిపతి (${l2Planet.name}) మరియు 11వ లాభాధిపతి (${l11Planet.name}) ${isParivartana ? 'పరివర్తన' : isConj ? 'యుతి' : 'దృష్టి'} సంబంధం కలిగి ఉన్నారు.`,
            effectsEn: "Magnificent wealth generation, multiple income avenues, business success, sound fiscal accumulation.",
            effectsTe: "విశేష ధనలాభం, వ్యాపార విస్తరణ, స్థిరాస్తులు, ఆర్థిక స్వాలంబన."
          });
        }
      }

      // Vasumathi Yoga
      let upachayaBeneficsCount = 0;
      const vBenefics = [];
      benefics.forEach(k => {
        const p = pMap[k];
        if (p && isUpachaya(houseOf(p))) {
          upachayaBeneficsCount++;
          vBenefics.push(p);
        }
      });
      if (upachayaBeneficsCount >= 2) {
        yogas.push({
          id: "vasumathi",
          nameEn: "Vasumathi Yoga",
          nameTe: "వసుమతి యోగం",
          category: "dhana",
          catLabel: "💎 Dhana Yoga",
          planets: vBenefics.map(p => ({ name: p.name, rasi: rasiName(p.rasiIndex) })),
          houses: vBenefics.map(p => houseOf(p)),
          reasonEn: `Benefics (${vBenefics.map(p => p.name).join(', ')}) placed in Upachaya houses (3, 6, 10, 11).`,
          reasonTe: `ఉపచయ స్థానాలైన (3, 6, 10, 11) లో శుభగ్రహాలు (${vBenefics.map(p => p.name).join(', ')}) స్థితి చెందాయి.`,
          effectsEn: "Immense financial independence, unhindered prosperity, freedom from dependency on others.",
          effectsTe: "ఎవరిపైనా ఆధారపడకుండా స్వతంత్ర అపార ధనసంపదను ఆర్జించే యోగం."
        });
      }

      // -------------------------------------------------------------
      // 4. CHANDRA YOGAS
      // -------------------------------------------------------------
      if (moon) {
        const h2Planets = [];
        const h12Planets = [];
        const nonNodesSun = ["mars", "mercury", "jupiter", "venus", "saturn"];

        nonNodesSun.forEach(k => {
          const p = pMap[k];
          if (p) {
            const h = houseFrom(p.rasiIndex, moon.rasiIndex);
            if (h === 2) h2Planets.push(p);
            if (h === 12) h12Planets.push(p);
          }
        });

        if (h2Planets.length > 0 && h12Planets.length > 0) {
          // Durudhara
          yogas.push({
            id: "durudhara",
            nameEn: "Durudhara Yoga",
            nameTe: "దురుధర యోగం",
            category: "chandra",
            catLabel: "🌙 Chandra Yoga",
            planets: [
              { name: "Moon", rasi: rasiName(moon.rasiIndex) },
              ...h2Planets.map(p => ({ name: p.name + " (2nd)", rasi: rasiName(p.rasiIndex) })),
              ...h12Planets.map(p => ({ name: p.name + " (12th)", rasi: rasiName(p.rasiIndex) }))
            ],
            houses: [houseOf(moon)],
            reasonEn: `Planets are placed on both sides of Moon (${h2Planets.map(p => p.name).join(', ')} in 2nd, and ${h12Planets.map(p => p.name).join(', ')} in 12th).`,
            reasonTe: `చంద్రుని ఇరువైపులా (2వ స్థానంలో ${h2Planets.map(p => p.name).join(', ')} మరియు 12వ స్థానంలో ${h12Planets.map(p => p.name).join(', ')}) గ్రహాల స్థితి ఉంది.`,
            effectsEn: "Balanced and prosperous life, generous nature, ownership of vehicles, luxuries, and elevated social stature.",
            effectsTe: "సకల భోగభాగ్యాలు, విశాల హృదయం, వాహన సౌఖ్యం, సమాజంలో ప్రముఖ స్థానం."
          });
        } else if (h2Planets.length > 0) {
          // Sunapha
          yogas.push({
            id: "sunapha",
            nameEn: "Sunapha Yoga",
            nameTe: "సునఫా యోగం",
            category: "chandra",
            catLabel: "🌙 Chandra Yoga",
            planets: h2Planets.map(p => ({ name: p.name, rasi: rasiName(p.rasiIndex) })),
            houses: [houseOf(moon)],
            reasonEn: `Planet(s) (${h2Planets.map(p => p.name).join(', ')}) placed in the 2nd house from Moon.`,
            reasonTe: `చంద్రుని నుండి 2వ స్థానంలో ${h2Planets.map(p => p.name).join(', ')} స్థితి చెందారు.`,
            effectsEn: "Self-earned prosperity, intelligent reasoning, dignified lifestyle and respect among contemporaries.",
            effectsTe: "స్వయంకృషితో సంపాదించిన సంపద, వివేకం, గౌరవప్రదమైన జీవనం."
          });
        } else if (h12Planets.length > 0) {
          // Anapha
          yogas.push({
            id: "anapha",
            nameEn: "Anapha Yoga",
            nameTe: "అనఫా యోగం",
            category: "chandra",
            catLabel: "🌙 Chandra Yoga",
            planets: h12Planets.map(p => ({ name: p.name, rasi: rasiName(p.rasiIndex) })),
            houses: [houseOf(moon)],
            reasonEn: `Planet(s) (${h12Planets.map(p => p.name).join(', ')}) placed in the 12th house from Moon.`,
            reasonTe: `చంద్రుని నుండి 12వ స్థానంలో ${h12Planets.map(p => p.name).join(', ')} స్థితి చెందారు.`,
            effectsEn: "Sound health, philanthropic mindset, mental serenity, contentment and respectable character.",
            effectsTe: "ఆరోగ్యవంతమైన శరీరం, దానగుణం, ప్రశాంతమైన మనస్తత్వం, తృప్తికరమైన జీవనం."
          });
        } else {
          // Check Kemadruma Bhanga
          let hasKendraPlanet = false;
          ["mars", "mercury", "jupiter", "venus", "saturn"].forEach(k => {
            const p = pMap[k];
            if (p && (isKendra(houseOf(p)) || isKendra(houseFrom(p.rasiIndex, moon.rasiIndex)))) {
              hasKendraPlanet = true;
            }
          });
          if (hasKendraPlanet) {
            yogas.push({
              id: "kemadruma_bhanga",
              nameEn: "Kemadruma Bhanga Yoga",
              nameTe: "కేమద్రుమ భంగ రాజయోగం",
              category: "chandra",
              catLabel: "🌙 Chandra Yoga",
              planets: [{ name: "Moon", rasi: rasiName(moon.rasiIndex) }],
              houses: [houseOf(moon)],
              reasonEn: `2nd and 12th from Moon are empty, but planetary presence in Kendra cancels Kemadruma dosha, turning it into a Raja Yoga.`,
              reasonTe: `చంద్రుని ఇరువైపులా గ్రహాలు లేకున్నా, కేంద్రాలలో గ్రహాల ప్రభావం వల్ల కేమద్రుమ దోషం రద్దయి రాజయోగంగా మారింది.`,
              effectsEn: "Overcomes early financial setbacks to achieve surprising wealth, resilience, self-reliance and recognition.",
              effectsTe: "ప్రారంభ ఆటంకాలను అధిగమించి ఆకస్మిక ధనలాభం, కీర్తి మరియు జీవితంలో ఉన్నత స్థితి."
            });
          }
        }

        // Chandradhi Yoga (Benefics in 6, 7, 8 from Moon)
        const adhiBenefics = [];
        benefics.forEach(k => {
          const p = pMap[k];
          if (p) {
            const h = houseFrom(p.rasiIndex, moon.rasiIndex);
            if ([6, 7, 8].includes(h)) adhiBenefics.push(p);
          }
        });
        if (adhiBenefics.length >= 1) {
          yogas.push({
            id: "chandradhi",
            nameEn: "Chandradhi Yoga",
            nameTe: "చంద్రాధి యోగం",
            category: "chandra",
            catLabel: "🌙 Chandra Yoga",
            planets: adhiBenefics.map(p => ({ name: p.name, rasi: rasiName(p.rasiIndex) })),
            houses: [houseOf(moon)],
            reasonEn: `Benefics (${adhiBenefics.map(p => p.name).join(', ')}) placed in 6th, 7th, or 8th house from Moon.`,
            reasonTe: `చంద్రుని నుండి 6, 7, 8 స్థానాల్లో శుభగ్రహాలు (${adhiBenefics.map(p => p.name).join(', ')}) స్థితి చెందాయి.`,
            effectsEn: "Ministerial status, authority, victory over opposition, prosperity, longevity, and high societal trust.",
            effectsTe: "అధికార హోదా, ఉన్నత పదవులు, ఆరోగ్యం, శత్రు జయం, దీర్ఘాయుష్షు మరియు సంపద."
          });
        }
      }

      // -------------------------------------------------------------
      // 5. SURYA YOGAS
      // -------------------------------------------------------------
      if (sun) {
        const s2Planets = [];
        const s12Planets = [];
        const nonMoonNodes = ["mars", "mercury", "jupiter", "venus", "saturn"];

        nonMoonNodes.forEach(k => {
          const p = pMap[k];
          if (p) {
            const h = houseFrom(p.rasiIndex, sun.rasiIndex);
            if (h === 2) s2Planets.push(p);
            if (h === 12) s12Planets.push(p);
          }
        });

        if (s2Planets.length > 0 && s12Planets.length > 0) {
          // Ubhayachari
          yogas.push({
            id: "ubhayachari",
            nameEn: "Ubhayachari Yoga",
            nameTe: "ఉభయచరి యోగం",
            category: "surya",
            catLabel: "☀️ Surya Yoga",
            planets: [
              ...s2Planets.map(p => ({ name: p.name + " (2nd)", rasi: rasiName(p.rasiIndex) })),
              ...s12Planets.map(p => ({ name: p.name + " (12th)", rasi: rasiName(p.rasiIndex) }))
            ],
            houses: [houseOf(sun)],
            reasonEn: `Planets occupy both 2nd (${s2Planets.map(p => p.name).join(', ')}) and 12th (${s12Planets.map(p => p.name).join(', ')}) from Sun.`,
            reasonTe: `సూర్యుని ఇరువైపులా (2వ మరియు 12వ స్థానాల్లో) గ్రహాల స్థితి ఉంది.`,
            effectsEn: "Royal recognition, articulate speech, administrative prowess, great enthusiasm and worldly comforts.",
            effectsTe: "ప్రభుత్వ గౌరవాలు, మధుర సంభాషణ, ప్రముఖ పదవులు, నిరంతర సౌభాగ్యం."
          });
        } else if (s2Planets.length > 0) {
          // Vesi
          yogas.push({
            id: "vesi",
            nameEn: "Vesi Yoga",
            nameTe: "వేశి యోగం",
            category: "surya",
            catLabel: "☀️ Surya Yoga",
            planets: s2Planets.map(p => ({ name: p.name, rasi: rasiName(p.rasiIndex) })),
            houses: [houseOf(sun)],
            reasonEn: `Planet(s) (${s2Planets.map(p => p.name).join(', ')}) placed in 2nd house from Sun.`,
            reasonTe: `సూర్యుని నుండి 2వ స్థానంలో ${s2Planets.map(p => p.name).join(', ')} స్థితి చెందారు.`,
            effectsEn: "Truthfulness, steady prosperity, resolute disposition, honorable conduct.",
            effectsTe: "నిజాయితీ గల మాట, దృఢ సంకల్పం, సుఖమయ జీవితం, స్థిరమైన ఆదాయం."
          });
        } else if (s12Planets.length > 0) {
          // Vosi
          yogas.push({
            id: "vosi",
            nameEn: "Vosi Yoga",
            nameTe: "వోశి యోగం",
            category: "surya",
            catLabel: "☀️ Surya Yoga",
            planets: s12Planets.map(p => ({ name: p.name, rasi: rasiName(p.rasiIndex) })),
            houses: [houseOf(sun)],
            reasonEn: `Planet(s) (${s12Planets.map(p => p.name).join(', ')}) placed in 12th house from Sun.`,
            reasonTe: `సూర్యుని నుండి 12వ స్థానంలో ${s12Planets.map(p => p.name).join(', ')} స్థితి చెందారు.`,
            effectsEn: "Charitable inclination, sharp intellect, industrious energy and esteem from mentors.",
            effectsTe: "సమర్థత, దాతృత్వం, పరిశోధనాత్మక ఆలోచనలు, ఉన్నతుల మన్ననలు."
          });
        }
      }

      // -------------------------------------------------------------
      // 6. VIPAREETA RAJA YOGAS & AUSPICIOUS COMBINATIONS
      // -------------------------------------------------------------
      const l6Key = houseLord(6);
      const l8Key = houseLord(8);
      const l12Key = houseLord(12);
      const l6Planet = pMap[l6Key];
      const l8Planet = pMap[l8Key];
      const l12Planet = pMap[l12Key];

      // Harsha Yoga (6th lord in 6, 8, 12)
      if (l6Planet && isDusthana(houseOf(l6Planet))) {
        yogas.push({
          id: "harsha",
          nameEn: "Harsha Yoga",
          nameTe: "హర్ష యోగం (విపరీత రాజయోగం)",
          category: "other",
          catLabel: "🛡️ Vipareeta Raja",
          planets: [{ name: `6th Lord ${l6Planet.name}`, rasi: rasiName(l6Planet.rasiIndex) }],
          houses: [houseOf(l6Planet)],
          reasonEn: `6th lord (${l6Planet.name}) is placed in a Dusthana (${houseOf(l6Planet)}th house in ${rasiName(l6Planet.rasiIndex)}).`,
          reasonTe: `6వ అధిపతి (${l6Planet.name}) ${houseOf(l6Planet)}వ దుస్థానంలో ఉండటం వల్ల హర్ష యోగం ఏర్పడింది.`,
          effectsEn: "Invincibility over opponents, strong physical immunity, joyous spirit and overcoming crises effortlessly.",
          effectsTe: "రోగ నిరోధకత, శత్రువులపై సంపూర్ణ ఆధిక్యత, సంతోషకరమైన మనస్తత్వం, ఆపదల నుండి విముక్తి."
        });
      }

      // Sarala Yoga (8th lord in 6, 8, 12)
      if (l8Planet && isDusthana(houseOf(l8Planet))) {
        yogas.push({
          id: "sarala",
          nameEn: "Sarala Yoga",
          nameTe: "సరళ యోగం (విపరీత రాజయోగం)",
          category: "other",
          catLabel: "🛡️ Vipareeta Raja",
          planets: [{ name: `8th Lord ${l8Planet.name}`, rasi: rasiName(l8Planet.rasiIndex) }],
          houses: [houseOf(l8Planet)],
          reasonEn: `8th lord (${l8Planet.name}) is placed in a Dusthana (${houseOf(l8Planet)}th house in ${rasiName(l8Planet.rasiIndex)}).`,
          reasonTe: `8వ అధిపతి (${l8Planet.name}) ${houseOf(l8Planet)}వ దుస్థానంలో ఉండి సరళ యోగం కలిగించాడు.`,
          effectsEn: "Fearlessness, long life, deep scholarly intellect, sudden windfalls and resolute victory in adversity.",
          effectsTe: "దీర్ఘాయుష్షు, నిర్భయత్వం, పరిశోధనా శక్తి, ఆకస్మిక ధనలాభాలు, కష్టాలలో విజయాలు."
        });
      }

      // Vimala Yoga (12th lord in 6, 8, 12)
      if (l12Planet && isDusthana(houseOf(l12Planet))) {
        yogas.push({
          id: "vimala",
          nameEn: "Vimala Yoga",
          nameTe: "విమల యోగం (విపరీత రాజయోగం)",
          category: "other",
          catLabel: "🛡️ Vipareeta Raja",
          planets: [{ name: `12th Lord ${l12Planet.name}`, rasi: rasiName(l12Planet.rasiIndex) }],
          houses: [houseOf(l12Planet)],
          reasonEn: `12th lord (${l12Planet.name}) is placed in a Dusthana (${houseOf(l12Planet)}th house in ${rasiName(l12Planet.rasiIndex)}).`,
          reasonTe: `12వ అధిపతి (${l12Planet.name}) ${houseOf(l12Planet)}వ దుస్థానంలో ఉండి విమల యోగం కలిగించాడు.`,
          effectsEn: "Virtuous nature, prudent expenditures, contentment, independence and noble reputation.",
          effectsTe: "సద్వ్యయం, స్వతంత్ర ప్రవర్తన, పుణ్యకార్యాలు, మానసిక ప్రశాంతత."
        });
      }

      // Guru-Mangala Yoga
      if (jupiter && mars) {
        const isConj = (jupiter.rasiIndex === mars.rasiIndex);
        const isOpp = (houseFrom(mars.rasiIndex, jupiter.rasiIndex) === 7);
        if (isConj || isOpp) {
          yogas.push({
            id: "gurumangala",
            nameEn: "Guru-Mangala Yoga",
            nameTe: "గురు-మంగళ యోగం",
            category: "other",
            catLabel: "🛡️ Auspicious Yoga",
            planets: [
              { name: "Jupiter (Guru)", rasi: rasiName(jupiter.rasiIndex) },
              { name: "Mars (Kuja)", rasi: rasiName(mars.rasiIndex) }
            ],
            houses: [houseOf(jupiter), houseOf(mars)],
            reasonEn: `Jupiter and Mars are in mutual ${isConj ? 'conjunction in ' + rasiName(jupiter.rasiIndex) : '7th aspect (opposition)'}.`,
            reasonTe: `ధర్మకారకుడైన గురువు మరియు పరాక్రమకారకుడైన కుజుడు ${isConj ? 'యుతి' : 'దృష్టి'} సంబంధం కలిగి ఉన్నారు.`,
            effectsEn: "Righteous valor, energetic intellect, land and construction assets, executive authority and fearlessness.",
            effectsTe: "ధర్మబద్ధమైన శౌర్యం, పరాక్రమం, భూమి/భవన లాభాలు, ఉన్నత పరిపాలనా దక్షత."
          });
        }
      }

      // Neechabhanga Raja Yoga
      const classicalKeys = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"];
      classicalKeys.forEach(k => {
        const p = pMap[k];
        if (p && p.rasiIndex === debilSigns[k]) {
          const debilSign = p.rasiIndex;
          const dispositorKey = signLords[debilSign];
          const dispPlanet = pMap[dispositorKey];
          let isNeechabhanga = false;
          let nbReason = "";

          if (dispPlanet && (isKendra(houseOf(dispPlanet)) || (moon && isKendra(houseFrom(dispPlanet.rasiIndex, moon.rasiIndex))))) {
            isNeechabhanga = true;
            nbReason = `రాశినాథుడైన ${dispPlanet.name} కేంద్రంలో బలంగా ఉండటం`;
          } else if (p.navamshaRasi === exaltSigns[k]) {
            isNeechabhanga = true;
            nbReason = `${p.name} నవాంశ (D9) లో ఉచ్ఛస్థితి పొందడం`;
          }

          if (isNeechabhanga) {
            yogas.push({
              id: `neechabhanga_${k}`,
              nameEn: `Neechabhanga Raja Yoga (${p.name})`,
              nameTe: `నీచభంగ రాజయోగం (${p.name})`,
              category: "other",
              catLabel: "🛡️ Raja Yoga",
              planets: [{ name: `${p.name} in ${rasiName(p.rasiIndex)}`, rasi: rasiName(p.rasiIndex) }],
              houses: [houseOf(p)],
              reasonEn: `${p.name} is debilitated in ${rasiName(p.rasiIndex)}, but cancellation occurred (${nbReason}).`,
              reasonTe: `నీచపడిన ${p.name} యొక్క నీచత్వం రద్దయి రాజయోగంగా మారింది (${nbReason}).`,
              effectsEn: "Transformational rise in status; turns early hurdles into great triumphant accomplishments, respect and prosperity.",
              effectsTe: "జీవిత ప్రారంభంలో సవాళ్లు ఎదురైనా, ఆ తర్వాత అద్భుతమైన విజయం, కీర్తి మరియు సమాజంలో విశేష స్థానం."
            });
          }
        }
      });

      // Parivartana Yogas (Mutual sign exchange)
      for (let i = 0; i < classicalKeys.length; i++) {
        for (let j = i + 1; j < classicalKeys.length; j++) {
          const pA = pMap[classicalKeys[i]];
          const pB = pMap[classicalKeys[j]];
          if (pA && pB) {
            const aInBOwn = ownSigns[classicalKeys[j]]?.includes(pA.rasiIndex);
            const bInAOwn = ownSigns[classicalKeys[i]]?.includes(pB.rasiIndex);
            if (aInBOwn && bInAOwn) {
              const hA = houseOf(pA);
              const hB = houseOf(pB);
              const isGoodHouses = !isDusthana(hA) && !isDusthana(hB);
              yogas.push({
                id: `parivartana_${classicalKeys[i]}_${classicalKeys[j]}`,
                nameEn: isGoodHouses ? "Maha Parivartana Yoga" : "Parivartana Yoga",
                nameTe: isGoodHouses ? "మహా పరివర్తన యోగం" : "పరివర్తన యోగం",
                category: isGoodHouses ? "raja" : "other",
                catLabel: isGoodHouses ? "👑 Maha Parivartana" : "🛡️ Parivartana",
                planets: [
                  { name: pA.name, rasi: rasiName(pA.rasiIndex) },
                  { name: pB.name, rasi: rasiName(pB.rasiIndex) }
                ],
                houses: [hA, hB],
                reasonEn: `${pA.name} and ${pB.name} are in mutual reception (exchanging signs ${rasiName(pA.rasiIndex)} & ${rasiName(pB.rasiIndex)}).`,
                reasonTe: `${pA.name} మరియు ${pB.name} పరస్పరం రాశులను (${rasiTe(pA.rasiIndex)} & ${rasiTe(pB.rasiIndex)}) మార్పిడి చేసుకున్నారు.`,
                effectsEn: isGoodHouses ? "Immense royal fortune, elevated status, flourishing wealth and destiny." : "Struggles converted to eventual triumph through personal grit and resourcefulness.",
                effectsTe: isGoodHouses ? "అఖండ అదృష్టం, ఉన్నత స్థాయి హోదా, స్థిరమైన భాగ్యోన్నతి." : "పట్టుదలతో సమస్యలను అధిగమించి సాధించే విజయం."
              });
            }
          }
        }
      }

      // Check Rust WASM engine for any additional yogas
      if (typeof panchangam !== "undefined" && typeof panchangam.find_active_yogas === "function" && data.rawPlanets && data.houses) {
        try {
          const rustYogas = panchangam.find_active_yogas(data.rawPlanets, data.houses.ascendant);
          if (Array.isArray(rustYogas)) {
            rustYogas.forEach(ry => {
              const ryName = (ry.name || "").toLowerCase().replace(/[^a-z]/g, "");
              const exists = yogas.some(y => y.nameEn.toLowerCase().replace(/[^a-z]/g, "") === ryName);
              if (!exists && ry.name) {
                yogas.push({
                  id: "wasm_" + ryName,
                  nameEn: ry.name,
                  nameTe: ry.name,
                  category: "raja",
                  catLabel: "👑 Auspicious Yoga",
                  planets: [],
                  houses: [],
                  reasonEn: ry.description || "Planetary combination detected from astrological engine.",
                  reasonTe: ry.description || "గ్రహ సంయోగం వల్ల ఏర్పడిన శుభ యోగం.",
                  effectsEn: "Auspicious planetary alignment conferring strength and protection.",
                  effectsTe: "జన్మకుండలిలో అనుకూల ప్రభావం చూపించే శుభ యోగం."
                });
              }
            });
          }
        } catch (e) {
          console.warn("Notice: Rust find_active_yogas check:", e);
        }
      }

      return yogas;
    }

    // Attach Event Listeners for Yogas Filtering & Search
    document.querySelectorAll(".yoga-filter-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".yoga-filter-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeYogaCategory = btn.getAttribute("data-cat") || "all";
        renderYogasGrid();
      });
    });

    document.getElementById("yogaSearchInput")?.addEventListener("input", (e) => {
      yogaSearchQuery = (e.target.value || "").trim();
      renderYogasGrid();
    });

    // ==========================================================================
    // Printing & Patrika Settings Configuration
    // ==========================================================================
    const PRINT_SETTINGS_KEY = "ejataka_print_settings";
    let printSettings = {
      kendraName: "SRI VENKATESWARA JYOTISHALAYAM",
      astrologerName: "Consultant Astrologer",
      invocations: "|| Om Sri Ganeshayanamah ||  •  || Om Namo Bhagavate Vasudevaya ||  •  || Sri Gurubhyonamah ||",
      contact: "e-JATAKA Vedic Astrology Suite • Certified Drik Ganita Calculations",
      tagline: "Drik Ganita Siddhanta • Vedic Sidereal Astrology Report (A4 Client Edition)",
      defaultPages: "3"
    };

    function loadPrintSettings() {
      try {
        const saved = JSON.parse(localStorage.getItem(PRINT_SETTINGS_KEY));
        if (saved) {
          if (saved.kendraName) printSettings.kendraName = saved.kendraName;
          if (saved.astrologerName) printSettings.astrologerName = saved.astrologerName;
          if (saved.invocations) printSettings.invocations = saved.invocations;
          if (saved.contact) printSettings.contact = saved.contact;
          if (saved.tagline) printSettings.tagline = saved.tagline;
          if (saved.defaultPages) printSettings.defaultPages = saved.defaultPages;
        }
      } catch (_) { }
    }
    loadPrintSettings();

    // ==========================================================================
    // Jataka Patrika (A4 Professional Client Report) Generation & Print Logic
    // ==========================================================================
    function updatePatrikaView(data) {
      if (!data) return;
      const { params, lagnaRasi, lagnaDeg, d9LagnaRasi, planetsList, moonLong, panchangData } = data;
      const moonNak = getNakshatraInfo(moonLong);
      const moonRasi = Math.floor(moonLong / 30);
      const lagnaNak = getNakshatraInfo(data.lagnaLong);

      // Astrologer / Kendra Titles & Invocations from Print Settings
      const displayCenter = document.getElementById("patrikaCenterDisplay");
      const displayCenterP2 = document.getElementById("patrikaCenterDisplayP2");
      const displayCenterP3 = document.getElementById("patrikaCenterDisplayP3");
      if (displayCenter) displayCenter.textContent = printSettings.kendraName;
      if (displayCenterP2) displayCenterP2.textContent = printSettings.kendraName;
      if (displayCenterP3) displayCenterP3.textContent = printSettings.kendraName;

      const invocEl = document.getElementById("patrikaInvocationDisplay");
      if (invocEl) invocEl.textContent = printSettings.invocations;

      const tagEl = document.getElementById("patrikaTaglineDisplay");
      if (tagEl) tagEl.textContent = printSettings.tagline;

      const signEl = document.getElementById("patrikaAstrologerSignLabel");
      if (signEl) signEl.textContent = printSettings.astrologerName;

      ["p1FooterContact", "p2FooterContact", "p3FooterContact"].forEach(id => {
        const cEl = document.getElementById(id);
        if (cEl) cEl.textContent = printSettings.contact;
      });

      // Page 1: Bio Table
      const el = (id) => document.getElementById(id);
      if (el("p1Name")) el("p1Name").textContent = params.name;
      if (el("p1Gender")) el("p1Gender").textContent = params.gender;
      if (el("p1Lagna")) el("p1Lagna").textContent = `${RASIS[lagnaRasi].name} (${formatDMS(lagnaDeg)})`;
      if (el("p1Date")) el("p1Date").textContent = params.dateStr;
      if (el("p1Time")) el("p1Time").textContent = params.timeStr;
      if (el("p1LagnaLord")) el("p1LagnaLord").textContent = `${RASIS[lagnaRasi].lord}`;
      if (el("p1Place")) el("p1Place").textContent = params.cityName;
      if (el("p1Coords")) el("p1Coords").textContent = `${params.lat.toFixed(3)}°N, ${params.lon.toFixed(3)}°E`;
      if (el("p1MoonSign")) el("p1MoonSign").textContent = `${RASIS[moonRasi].name}`;

      const AYANAMSHA_LABELS = {
        1: "Lahiri (Chitrapaksha)",
        5: "Krishnamurti (KP)",
        3: "Raman",
        27: "True Chitrapaksha",
        0: "Fagan-Bradley"
      };
      if (el("p1Ayanamsha")) el("p1Ayanamsha").textContent = AYANAMSHA_LABELS[params.ayanamshaMode] || "Lahiri";
      if (el("p1Tz")) el("p1Tz").textContent = `UTC${params.tzOffset >= 0 ? '+' : ''}${params.tzOffset}`;
      if (el("p1Nakshatra")) el("p1Nakshatra").textContent = `${moonNak.name} - ${moonNak.pada} (${moonNak.lord})`;

      // Render D1 & D9 Patrika Charts (Guaranteed 1.2px solid borders)
      renderPatrikaChart("patrikaD1Grid", lagnaRasi, lagnaDeg, planetsList, false, "RASHI (D1)");
      renderPatrikaChart("patrikaD9Grid", d9LagnaRasi, lagnaDeg, planetsList, true, "NAVAMSHA (D9)");

      // Render Planetary Sphutas Table on Page 1
      const pBody = el("patrikaPlanetsBody");
      if (pBody) {
        pBody.innerHTML = "";
        // Lagna Row
        const lagnaTr = document.createElement("tr");
        lagnaTr.innerHTML = `
          <td><strong>Ascendant (Lagna)</strong></td>
          <td><strong>${formatDMS(data.lagnaLong)}</strong></td>
          <td>${RASIS[lagnaRasi].name}</td>
          <td>${RASIS[lagnaRasi].lord}</td>
          <td>${lagnaNak.name}</td>
          <td>${lagnaNak.pada}</td>
          <td>Lagna Cusp</td>
          <td>Direct</td>
          <td>-</td>
        `;
        pBody.appendChild(lagnaTr);

        const VEDIC_NAMES = {
          "Sun": "Sun (Surya)",
          "Moon": "Moon (Chandra)",
          "Mars": "Mars (Mangal)",
          "Mercury": "Mercury (Budha)",
          "Jupiter": "Jupiter (Guru)",
          "Venus": "Venus (Shukra)",
          "Saturn": "Saturn (Shani)",
          "Rahu": "Rahu",
          "Ketu": "Ketu"
        };

        planetsList.forEach(p => {
          const tr = document.createElement("tr");
          const vName = VEDIC_NAMES[p.name] || p.name;
          const motion = p.isNode ? "Retrograde" : (p.isRetro ? "Retrograde (R)" : "Direct");
          const combust = p.isComb ? "Combust (C)" : "-";
          tr.innerHTML = `
            <td><strong>${vName}</strong>${p.stateTag ? ' <sup>' + p.stateTag + '</sup>' : ''}</td>
            <td>${formatDMS(p.longitude)}</td>
            <td>${RASIS[p.rasiIndex].name}</td>
            <td>${RASIS[p.rasiIndex].lord}</td>
            <td>${p.nakshatra}</td>
            <td>${p.pada}</td>
            <td>${p.dignity}</td>
            <td>${motion}</td>
            <td>${combust}</td>
          `;
          pBody.appendChild(tr);
        });
      }

      // Page 2: Header & Panchanga
      if (el("p2NativeName")) el("p2NativeName").textContent = params.name;
      if (el("p2Dob")) el("p2Dob").textContent = `${params.dateStr} (${params.timeStr})`;

      if (panchangData) {
        if (el("p2Tithi")) el("p2Tithi").textContent = `${panchangData.tithi_name} (#${panchangData.tithi_index})`;
        if (el("p2Vara")) el("p2Vara").textContent = panchangData.vara_name;
        if (el("p2Nak")) el("p2Nak").textContent = `${panchangData.nakshatra_name} (Pada ${moonNak.pada})`;
        if (el("p2Yoga")) el("p2Yoga").textContent = panchangData.yoga_name;
        if (el("p2Karana")) el("p2Karana").textContent = panchangData.karana_name;
        if (el("p2SunTimes")) el("p2SunTimes").textContent = `${new Date(panchangData.sunrise).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} / ${new Date(panchangData.sunset).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      }

      // Page 2: Ashtakavarga Matrix Table
      renderPatrikaBavTable(data);

      // Compute full dasha data if not already present
      const dashaData = data.dashaData || calculateFullDashaStructure(moonNak, data.birthMs);

      // Page 2: Vimshottari Mahadasha Summary Schedule
      renderPatrikaDashaTable(dashaData);

      // Page 3: Full Mahadasha & Antardasha Schedule
      renderPatrikaPage3DashaSchedule(dashaData, params);
    }

    function renderPatrikaChart(containerId, lagnaRasiIndex, lagnaDeg, planetsList, isNavamsha, centerTitle) {
      const container = document.getElementById(containerId);
      if (!container) return;

      const cellPositions = [
        { rasi: 11, col: 1, row: 1 },
        { rasi: 0, col: 2, row: 1 },
        { rasi: 1, col: 3, row: 1 },
        { rasi: 2, col: 4, row: 1 },
        { rasi: 3, col: 4, row: 2 },
        { rasi: 4, col: 4, row: 3 },
        { rasi: 5, col: 4, row: 4 },
        { rasi: 6, col: 3, row: 4 },
        { rasi: 7, col: 2, row: 4 },
        { rasi: 8, col: 1, row: 4 },
        { rasi: 9, col: 1, row: 3 },
        { rasi: 10, col: 1, row: 2 }
      ];

      const itemsByRasi = Array.from({ length: 12 }, () => []);

      // Lagna
      itemsByRasi[lagnaRasiIndex].push({
        isLagna: true,
        label: "Asc",
        stateTag: "",
        degText: isNavamsha ? "" : formatShortDeg(lagnaDeg)
      });

      planetsList.forEach(p => {
        const targetRasi = isNavamsha ? p.navamshaRasi : p.rasiIndex;
        itemsByRasi[targetRasi].push({
          isLagna: false,
          label: p.abbr,
          stateTag: p.stateTag,
          degText: isNavamsha ? "" : formatShortDeg(p.degInRasi)
        });
      });

      let cellsHtml = "";
      cellPositions.forEach(({ rasi, col, row }) => {
        const isLagna = rasi === lagnaRasiIndex;
        const planets = itemsByRasi[rasi] || [];

        let planetsBadges = "";
        planets.forEach(p => {
          let itemClass = "patrika-planet-badge";
          if (p.isLagna) itemClass += " is-lagna-planet";
          const sup = p.stateTag ? `<sup>${p.stateTag}</sup>` : "";
          const deg = p.degText ? `<span class="p-deg">${p.degText}</span>` : "";
          planetsBadges += `<div class="${itemClass}"><span>${p.label}${sup}</span>${deg}</div>`;
        });

        const count = planets.length;
        let scale = count >= 5 ? 0.72 : (count >= 3 ? 0.84 : 0.95);

        cellsHtml += `
          <div class="patrika-cell ${isLagna ? 'is-lagna' : ''}" style="grid-column: ${col}; grid-row: ${row};">
            <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 1px 3px; font-size: calc(7.2pt * ${scale}); font-weight: 700; line-height: 1.15; padding: 1px;">
              ${planetsBadges}
            </div>
          </div>
        `;
      });

      const centerHtml = `
        <div class="patrika-center-box">
          <div style="font-size: 8pt; font-weight: 900; letter-spacing: 0.5px; color: #b45309; text-transform: uppercase;">${centerTitle}</div>
        </div>
      `;

      container.innerHTML = cellsHtml + centerHtml;
    }

    function renderPatrikaBavTable(data) {
      const tbody = document.getElementById("patrikaBavBody");
      if (!tbody || !data.rawPlanets || !data.houses) return;
      tbody.innerHTML = "";

      const CLASSICAL_PLANETS = [
        { id: 0, name: "Sun (Surya)" },
        { id: 1, name: "Moon (Chandra)" },
        { id: 2, name: "Mars (Mangal)" },
        { id: 3, name: "Mercury (Budha)" },
        { id: 4, name: "Jupiter (Guru)" },
        { id: 5, name: "Venus (Shukra)" },
        { id: 6, name: "Saturn (Shani)" }
      ];

      const signColsSum = Array(12).fill(0);
      let grandTotal = 0;

      CLASSICAL_PLANETS.forEach(cp => {
        try {
          const pr = panchangam.calculate_prastara_ashtakavarga(cp.id, data.rawPlanets, data.houses.ascendant);
          const colScores = Array(12).fill(0);
          for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 12; c++) {
              colScores[c] += pr.grid[r * 12 + c];
            }
          }
          const rowTotal = colScores.reduce((a, b) => a + b, 0);
          grandTotal += rowTotal;
          for (let c = 0; c < 12; c++) {
            signColsSum[c] += colScores[c];
          }

          const tr = document.createElement("tr");
          let cells = `<td><strong>${cp.name}</strong></td>`;
          colScores.forEach(score => {
            cells += `<td style="text-align: center;">${score}</td>`;
          });
          cells += `<td style="text-align: center; font-weight: 800; color: #b45309;">${rowTotal}</td>`;
          tr.innerHTML = cells;
          tbody.appendChild(tr);
        } catch (e) {
          console.warn(e);
        }
      });

      // Total SAV Row
      const totalTr = document.createElement("tr");
      totalTr.style.background = "#e2e8f0";
      totalTr.style.fontWeight = "800";
      let totalCells = `<td><strong>SAV Total</strong></td>`;
      signColsSum.forEach(tot => {
        totalCells += `<td style="text-align: center; color: #b45309;">${tot}</td>`;
      });
      totalCells += `<td style="text-align: center; color: #b45309; font-size: 7.5pt;">${grandTotal}</td>`;
      totalTr.innerHTML = totalCells;
      tbody.appendChild(totalTr);
    }

    // Render Page 2 Vimshottari Mahadasha Summary Table
    function renderPatrikaDashaTable(dashaData) {
      const tbody = document.getElementById("patrikaDashaBody");
      if (!tbody || !dashaData) return;
      tbody.innerHTML = "";

      const balEl = document.getElementById("p2DashaBalance");
      if (balEl) balEl.textContent = dashaData.balanceText;

      const nowMs = Date.now();

      dashaData.mahadashas.forEach((md, i) => {
        const isCurrent = md.isCurrent;
        const isPast = (nowMs >= md.endMs);
        let statusText = isCurrent ? "Active (Current)" : (isPast ? "Completed" : "Upcoming");

        const tr = document.createElement("tr");
        if (isCurrent) tr.style.background = "#fef3c7";

        tr.innerHTML = `
          <td>${i + 1}</td>
          <td><strong>${md.lord}</strong></td>
          <td>${new Date(md.startMs).toLocaleDateString()}</td>
          <td>${new Date(md.endMs).toLocaleDateString()}</td>
          <td>${md.ageStart.toFixed(1)} – ${md.ageEnd.toFixed(1)} yrs</td>
          <td style="${isCurrent ? 'color: #b45309; font-weight: 800;' : ''}">${statusText}</td>
        `;
        tbody.appendChild(tr);
      });
    }

    // Render Page 3 Dedicated Comprehensive Mahadasha & Antardasha Schedule
    function renderPatrikaPage3DashaSchedule(dashaData, params) {
      const grid = document.getElementById("patrikaDasha3ColGrid");
      if (!grid || !dashaData) return;
      grid.innerHTML = "";

      const el = (id) => document.getElementById(id);
      if (el("p3NativeName")) el("p3NativeName").textContent = params.name;
      if (el("p3Dob")) el("p3Dob").textContent = `${params.dateStr} (${params.timeStr})`;
      if (el("p3DashaBalance")) el("p3DashaBalance").textContent = dashaData.balanceText;

      const mahas = dashaData.mahadashas;
      const columns = [
        mahas.slice(0, 3), // Col 1: MD 1, 2, 3
        mahas.slice(3, 6), // Col 2: MD 4, 5, 6
        mahas.slice(6, 9)  // Col 3: MD 7, 8, 9
      ];

      columns.forEach(colMDs => {
        const colDiv = document.createElement("div");
        colDiv.style.display = "flex";
        colDiv.style.flexDirection = "column";

        colMDs.forEach(md => {
          let rowsHtml = "";
          md.antardashas.forEach(ad => {
            const isAct = ad.isCurrent;
            rowsHtml += `
              <tr class="${isAct ? 'is-active-row' : ''}">
                <td><strong>${md.lord.slice(0, 2)}-${ad.lord.slice(0, 2)}</strong> (${ad.lord})${isAct ? ' ★' : ''}</td>
                <td>${new Date(ad.endMs).toLocaleDateString()}</td>
                <td style="text-align: right;">${ad.ageEnd.toFixed(1)}y</td>
              </tr>
            `;
          });

          const card = document.createElement("div");
          card.className = "patrika-dasha-col-card";
          card.innerHTML = `
            <div class="patrika-dasha-col-head">
              <span>🪐 ${md.lord.toUpperCase()} (${md.nominalYears} YRS)</span>
              <span style="font-size: 5.5pt; color: #475569;">${new Date(md.startMs).toLocaleDateString()} – ${new Date(md.endMs).toLocaleDateString()}</span>
            </div>
            <table class="patrika-ad-table">
              <thead>
                <tr>
                  <th>Bhukti (Antardasha)</th>
                  <th>End Date</th>
                  <th style="text-align: right;">Age</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          `;
          colDiv.appendChild(card);
        });

        grid.appendChild(colDiv);
      });
    }

    // Toggle Pages Visibility and update page numbering
    function applyPatrikaPageMode(mode) {
      const p1 = document.getElementById("patrikaPage1");
      const p2 = document.getElementById("patrikaPage2");
      const p3 = document.getElementById("patrikaPage3");

      const p1Footer = document.getElementById("p1FooterPageLabel");
      const p2Header = document.getElementById("p2HeaderPageLabel");
      const p2Footer = document.getElementById("p2FooterPageLabel");
      const p3Header = document.getElementById("p3HeaderPageLabel");
      const p3Footer = document.getElementById("p3FooterPageLabel");

      if (mode === "1") {
        if (p1) p1.style.display = "block";
        if (p2) p2.style.display = "none";
        if (p3) p3.style.display = "none";
        if (p1Footer) p1Footer.textContent = "Page 1 of 1";
      } else if (mode === "2") {
        if (p1) p1.style.display = "block";
        if (p2) p2.style.display = "block";
        if (p3) p3.style.display = "none";
        if (p1Footer) p1Footer.textContent = "Page 1 of 2";
        if (p2Header) p2Header.textContent = "Page 2 of 2";
        if (p2Footer) p2Footer.textContent = "Page 2 of 2";
      } else {
        // mode === "3" (Complete Report)
        if (p1) p1.style.display = "block";
        if (p2) p2.style.display = "block";
        if (p3) p3.style.display = "block";
        if (p1Footer) p1Footer.textContent = "Page 1 of 3";
        if (p2Header) p2Header.textContent = "Page 2 of 3";
        if (p2Footer) p2Footer.textContent = "Page 2 of 3";
        if (p3Header) p3Header.textContent = "Page 3 of 3";
        if (p3Footer) p3Footer.textContent = "Page 3 of 3";
      }
    }

    // Open & Close Patrika Preview Modal
    function openPatrikaModal() {
      if (!currentCalculation) return;
      updatePatrikaView(currentCalculation);

      const modal = document.getElementById("patrikaPreviewModal");
      const wrapper = document.getElementById("patrikaPreviewWrapper");
      const container = document.getElementById("jatakaPatrikaPrintContainer");
      const astroInput = document.getElementById("patrikaAstrologerName");
      const pageModeEl = document.getElementById("patrikaPageMode");

      if (astroInput) astroInput.value = printSettings.kendraName;
      if (pageModeEl) {
        const defaultMode = printSettings.defaultPages || "3";
        pageModeEl.value = defaultMode;
        applyPatrikaPageMode(defaultMode);
      }

      if (wrapper && container) {
        wrapper.innerHTML = container.innerHTML;
      }

      if (modal) {
        modal.style.display = "flex";
        const scrollBox = document.getElementById("patrikaScrollContainer");
        if (scrollBox) scrollBox.scrollTop = 0;
      }
    }

    function closePatrikaModal() {
      const modal = document.getElementById("patrikaPreviewModal");
      if (modal) modal.style.display = "none";
    }

    // Modal controls listeners
    const btnClosePatrikaModal = document.getElementById("btnClosePatrikaModal");
    if (btnClosePatrikaModal) btnClosePatrikaModal.addEventListener("click", closePatrikaModal);

    const btnExecutePrint = document.getElementById("btnExecutePrint");
    if (btnExecutePrint) {
      btnExecutePrint.addEventListener("click", () => {
        window.print();
      });
    }

    const patrikaAstrologerName = document.getElementById("patrikaAstrologerName");
    if (patrikaAstrologerName) {
      patrikaAstrologerName.addEventListener("input", () => {
        const val = patrikaAstrologerName.value.trim() || "SRI VENKATESWARA JYOTISHALAYAM";
        printSettings.kendraName = val;
        localStorage.setItem(PRINT_SETTINGS_KEY, JSON.stringify(printSettings));
        ["patrikaCenterDisplay", "patrikaCenterDisplayP2", "patrikaCenterDisplayP3"].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.textContent = val;
        });

        const wrapper = document.getElementById("patrikaPreviewWrapper");
        const container = document.getElementById("jatakaPatrikaPrintContainer");
        if (wrapper && container) wrapper.innerHTML = container.innerHTML;
      });
    }

    const patrikaPageMode = document.getElementById("patrikaPageMode");
    if (patrikaPageMode) {
      patrikaPageMode.addEventListener("change", () => {
        const mode = patrikaPageMode.value;
        applyPatrikaPageMode(mode);

        const wrapper = document.getElementById("patrikaPreviewWrapper");
        const container = document.getElementById("jatakaPatrikaPrintContainer");
        if (wrapper && container) wrapper.innerHTML = container.innerHTML;
      });
    }

    // Application Settings loaded from common.js
    loadSettings();

    // Location Mode Management & OpenStreetMap Search
    const defaultCityData = CITIES[appSettings.defaultCityKey] || CITIES["hyderabad"];
    let activeLocation = { ...defaultCityData };

    function updateActiveLocBadge() {
      const nameEl = document.getElementById("activeLocName");
      const coordsEl = document.getElementById("activeLocCoords");
      if (nameEl) nameEl.textContent = activeLocation.name;
      if (coordsEl) coordsEl.textContent = `${activeLocation.lat.toFixed(3)}°N, ${activeLocation.lon.toFixed(3)}°E, UTC${activeLocation.tz >= 0 ? '+' : ''}${activeLocation.tz}`;
    }

    const pillPreset = document.getElementById("pillPreset");
    const pillSearch = document.getElementById("pillSearch");
    const pillManual = document.getElementById("pillManual");
    const locPresetMode = document.getElementById("locPresetMode");
    const locSearchMode = document.getElementById("locSearchMode");
    const locManualMode = document.getElementById("locManualMode");

    function setLocPill(activePill, activeMode) {
      [pillPreset, pillSearch, pillManual].filter(Boolean).forEach(p => p.classList.remove("active"));
      [locPresetMode, locSearchMode, locManualMode].filter(Boolean).forEach(m => m.style.display = "none");
      activePill.classList.add("active");
      activeMode.style.display = "block";
    }

    pillPreset?.addEventListener("click", () => setLocPill(pillPreset, locPresetMode));
    pillSearch?.addEventListener("click", () => {
      if (pillSearch && locSearchMode) setLocPill(pillSearch, locSearchMode);
      document.getElementById("citySearchInput")?.focus();
    });
    pillManual?.addEventListener("click", () => setLocPill(pillManual, locManualMode));

    // By default point to Search Map mode
    if (pillSearch && locSearchMode) setLocPill(pillSearch, locSearchMode);

    // Preset dropdown change
    const presetSelect = document.getElementById("presetCity");
    presetSelect?.addEventListener("change", () => {
      const k = presetSelect.value;
      if (CITIES[k]) {
        activeLocation = {
          name: CITIES[k].name,
          lat: CITIES[k].lat,
          lon: CITIES[k].lon,
          alt: CITIES[k].alt,
          tz: CITIES[k].tz,
          label: CITIES[k].label
        };
        document.getElementById("customCityName").value = CITIES[k].name;
        document.getElementById("customLat").value = CITIES[k].lat;
        document.getElementById("customLon").value = CITIES[k].lon;
        document.getElementById("customTz").value = CITIES[k].tz;
        updateActiveLocBadge();
      }
    });

    // Manual input bindings
    ["customCityName", "customLat", "customLon", "customTz", "customAlt"].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", () => {
          const name = document.getElementById("customCityName").value.trim() || "Custom";
          const lat = parseFloat(document.getElementById("customLat").value) || 17.3850;
          const lon = parseFloat(document.getElementById("customLon").value) || 78.4867;
          const tz = parseFloat(document.getElementById("customTz").value) || 5.5;
          const alt = parseFloat(document.getElementById("customAlt").value) || 500;
          activeLocation = {
            name,
            lat,
            lon,
            alt,
            tz,
            label: `${name} (${lat.toFixed(3)}°N, ${lon.toFixed(3)}°E)`
          };
          updateActiveLocBadge();
        });
      }
    });

    // OpenStreetMap Search (Auto-populates on 4+ letters)
    const searchInput = document.getElementById("citySearchInput");
    const btnSearchCity = document.getElementById("btnSearchCity");
    const searchDropdown = document.getElementById("searchResultsDropdown");
    const searchStatus = document.getElementById("searchStatusMsg");

    // Initialize search input with active location name
    if (searchInput) searchInput.value = activeLocation.name || "Hyderabad";

    function selectLocationResult(cleanName, lat, lon, tz, alt) {
      activeLocation = {
        name: cleanName,
        lat,
        lon,
        alt: alt || 100,
        tz,
        label: `${cleanName} (${lat.toFixed(3)}°N, ${lon.toFixed(3)}°E)`
      };

      searchInput.value = cleanName;
      document.getElementById("customCityName").value = cleanName;
      document.getElementById("customLat").value = lat.toFixed(4);
      document.getElementById("customLon").value = lon.toFixed(4);
      document.getElementById("customTz").value = tz;
      updateActiveLocBadge();

      searchDropdown.style.display = "none";
      searchStatus.textContent = `Selected: ${cleanName} (${lat.toFixed(3)}°N, ${lon.toFixed(3)}°E, UTC${tz >= 0 ? '+' : ''}${tz})`;
      searchStatus.style.color = "var(--success)";
    }

    async function performCitySearch() {
      const q = searchInput.value.trim();
      if (!q || q.length < 4) {
        searchDropdown.style.display = "none";
        searchStatus.textContent = "";
        return;
      }

      searchStatus.textContent = "Searching location...";
      searchStatus.style.color = "var(--text-muted)";
      searchDropdown.innerHTML = "";

      // 1. Offline Matching Presets (Instant)
      const qLower = q.toLowerCase();
      const offlineMatches = Object.keys(CITIES).filter(k => {
        return CITIES[k].name.toLowerCase().includes(qLower);
      }).map(k => CITIES[k]);

      let resultsCount = 0;

      offlineMatches.forEach(item => {
        resultsCount++;
        const div = document.createElement("div");
        div.style.padding = "8px 10px";
        div.style.borderBottom = "1px solid var(--border-color)";
        div.style.cursor = "pointer";
        div.style.fontSize = "0.8rem";
        div.innerHTML = `<strong>${item.name}</strong> <span style="font-size: 0.7rem; background: var(--bg-surface-subtle); padding: 1px 4px; border-radius: 3px; color: var(--primary); margin-left: 4px;">Preset</span> <div style="font-size: 0.72rem; color: var(--text-muted);">${item.label}</div>`;

        div.addEventListener("click", () => {
          selectLocationResult(item.name, item.lat, item.lon, item.tz, item.alt || 100);
        });
        searchDropdown.appendChild(div);
      });

      // 2. Online OpenStreetMap Geocoding
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=6&addressdetails=1`);
        if (!res.ok) throw new Error("Search service error");
        const data = await res.json();

        if (Array.isArray(data)) {
          data.forEach(item => {
            const lat = parseFloat(item.lat);
            const lon = parseFloat(item.lon);
            const cleanName = item.name || item.display_name.split(',')[0];

            // Skip if identical to an offline match already added
            if (offlineMatches.some(m => m.name.toLowerCase() === cleanName.toLowerCase())) return;
            resultsCount++;

            // Compute timezone (India is +5.5, otherwise lookup or approximate from longitude)
            let tz = 5.5;
            if (item.address && item.address.country_code) {
              const cc = item.address.country_code.toLowerCase();
              if (cc === "in" || cc === "lk") tz = 5.5;
              else if (cc === "np") tz = 5.75;
              else if (cc === "bd") tz = 6.0;
              else if (cc === "pk") tz = 5.0;
              else if (cc === "ae" || cc === "om") tz = 4.0;
              else if (cc === "sa" || cc === "qa" || cc === "kw") tz = 3.0;
              else if (cc === "sg" || cc === "my" || cc === "hk" || cc === "tw" || cc === "cn" || cc === "ph") tz = 8.0;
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
            div.style.padding = "8px 10px";
            div.style.borderBottom = "1px solid var(--border-color)";
            div.style.cursor = "pointer";
            div.style.fontSize = "0.8rem";
            div.innerHTML = `<strong>${cleanName}</strong> <div style="font-size: 0.72rem; color: var(--text-muted);">${item.display_name}</div>`;

            div.addEventListener("click", () => {
              selectLocationResult(cleanName, lat, lon, tz, 100);
            });
            searchDropdown.appendChild(div);
          });
        }
      } catch (err) {
        if (resultsCount === 0) {
          searchStatus.innerHTML = `<span style="color: var(--danger);">Search unavailable offline. Switch to Presets or Manual.</span>`;
          return;
        }
      }

      if (resultsCount === 0) {
        searchStatus.textContent = "No locations found. Try another town/city or enter manually.";
        searchStatus.style.color = "var(--danger)";
        searchDropdown.style.display = "none";
      } else {
        searchStatus.textContent = `Found ${resultsCount} location(s). Click to select:`;
        searchStatus.style.color = "var(--text-muted)";
        searchDropdown.style.display = "block";
      }
    }

    // Auto-search as user types 4+ letters
    let searchDebounceTimer = null;
    searchInput?.addEventListener("input", () => {
      clearTimeout(searchDebounceTimer);
      const q = searchInput.value.trim();
      if (q.length < 4) {
        searchDropdown.style.display = "none";
        searchStatus.textContent = q.length > 0 ? "Type at least 4 letters..." : "";
        searchStatus.style.color = "var(--text-muted)";
        return;
      }
      searchStatus.textContent = "Searching location...";
      searchStatus.style.color = "var(--text-muted)";
      searchDebounceTimer = setTimeout(() => {
        performCitySearch();
      }, 350);
    });

    if (btnSearchCity) {
      btnSearchCity.addEventListener("click", performCitySearch);
    }
    searchInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        clearTimeout(searchDebounceTimer);
        performCitySearch();
      }
    });

    // Close dropdown on click outside
    document.addEventListener("click", (e) => {
      if (searchInput && searchDropdown && !searchInput.contains(e.target) && !searchDropdown.contains(e.target)) {
        searchDropdown.style.display = "none";
      }
    });

    // Form Submit Handler
    const chartForm = document.getElementById("chartForm");
    chartForm.addEventListener("submit", (e) => {
      e.preventDefault();

      const name = document.getElementById("nativeName").value.trim() || "Jataka";
      const gender = document.getElementById("nativeGender").value;
      const dateStr = document.getElementById("birthDate").value;
      const timeStr = document.getElementById("birthTime").value;
      const ayanMode = appSettings.defaultAyanamsha;
      const houseSys = document.getElementById("houseSystem").value || "W";

      // Sync active navigated datetime with user's base input
      currentNavDateTime = new Date(`${dateStr}T${timeStr}`);
      if (isNaN(currentNavDateTime.getTime())) {
        currentNavDateTime = new Date();
      }

      const gotram = document.getElementById("nativeGotram")?.value.trim() || "";
      const category = document.getElementById("nativeCategory")?.value || "General";
      const phone = document.getElementById("nativePhone")?.value.trim() || "";
      const notes = document.getElementById("nativeNotes")?.value.trim() || "";

      const params = {
        name,
        gender,
        dateStr,
        timeStr,
        gotram,
        category,
        phone,
        notes,
        lat: activeLocation.lat,
        lon: activeLocation.lon,
        alt: activeLocation.alt,
        tzOffset: activeLocation.tz,
        cityName: activeLocation.label,
        ayanamshaMode: ayanMode,
        houseSys
      };

      const result = calculateHoroscope(params);
      updateUI(result);
      loadSavedProfiles();
    });

    // Planet Font Size Controls
    let currentPlanetFontSize = 16;
    const fontSizeDisplay = document.getElementById("fontSizeDisplay");
    const btnDecreaseFont = document.getElementById("btnDecreaseFont");
    const btnIncreaseFont = document.getElementById("btnIncreaseFont");

    function setPlanetFontSize(size) {
      currentPlanetFontSize = Math.max(12, Math.min(26, size));
      document.documentElement.style.setProperty("--planet-font-size", `${currentPlanetFontSize}px`);
      if (fontSizeDisplay) fontSizeDisplay.textContent = `${currentPlanetFontSize}px`;
      localStorage.setItem("ejataka_planet_font_size", currentPlanetFontSize);
    }

    if (btnDecreaseFont) {
      btnDecreaseFont.addEventListener("click", () => setPlanetFontSize(currentPlanetFontSize - 1));
    }
    if (btnIncreaseFont) {
      btnIncreaseFont.addEventListener("click", () => setPlanetFontSize(currentPlanetFontSize + 1));
    }

    const savedFontSize = parseInt(localStorage.getItem("ejataka_planet_font_size"), 10);
    if (!isNaN(savedFontSize)) {
      setPlanetFontSize(savedFontSize);
    }

    // Trigger download of any JSON object to disk
    function downloadJsonFile(obj, filename) {
      const jsonStr = JSON.stringify(obj, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json" });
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

    // Export all saved horoscopes to JSON file
    function exportAllHoroscopes() {
      let profiles = [];
      try {
        profiles = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
      } catch (_) { }

      if (profiles.length === 0) {
        alert("No saved horoscopes to export.");
        return;
      }

      const backupData = {
        app: "e-JATAKA",
        version: "1.0",
        exportedAt: getIstTimestamp(),
        count: profiles.length,
        horoscopes: profiles
      };

      const dateStr = getIstDateString();
      downloadJsonFile(backupData, `ejataka_horoscopes_backup_${dateStr}.json`);
    }

    // Download a single horoscope to JSON file
    function downloadSingleHoroscope(p) {
      const cleanName = (p.name || "native").toLowerCase().replace(/[^a-z0-9]+/g, "_");
      const datePart = (p.dateStr || "chart").replace(/[^0-9\-]+/g, "");
      const singleData = {
        app: "e-JATAKA",
        version: "1.0",
        type: "single_horoscope",
        savedAt: getIstTimestamp(),
        horoscope: p
      };
      downloadJsonFile(singleData, `${cleanName}_${datePart}_horoscope.json`);
    }

    // Handle importing JSON file (supports single or multi-horoscope files)
    function handleImportFile(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target.result);
          let newProfiles = [];

          if (Array.isArray(parsed)) {
            newProfiles = parsed;
          } else if (parsed.horoscopes && Array.isArray(parsed.horoscopes)) {
            newProfiles = parsed.horoscopes;
          } else if (parsed.horoscope && typeof parsed.horoscope === "object") {
            newProfiles = [parsed.horoscope];
          } else if (parsed.name && parsed.dateStr) {
            newProfiles = [parsed];
          } else {
            throw new Error("Unrecognized JSON horoscope format");
          }

          let existing = [];
          try {
            existing = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
          } catch (_) { }

          let addedCount = 0;
          newProfiles.forEach(np => {
            if (!np.name || !np.dateStr) return;
            const isDup = existing.some(ep =>
              ep.name.trim().toLowerCase() === np.name.trim().toLowerCase() &&
              ep.dateStr === np.dateStr &&
              ep.timeStr === np.timeStr
            );
            if (!isDup) {
              existing.unshift(np);
              addedCount++;
            }
          });

          localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
          loadSavedProfiles();

          // If a single profile was imported, automatically load it into view
          if (newProfiles.length === 1) {
            const first = newProfiles[0];
            document.getElementById("nativeName").value = first.name;
            document.getElementById("nativeGender").value = first.gender || "Male";
            document.getElementById("birthDate").value = first.dateStr;
            document.getElementById("birthTime").value = first.timeStr;
            if (first.location && first.location.lat !== undefined) {
              activeLocation = { ...first.location };
            }
            updateActiveLocBadge();
            chartForm.dispatchEvent(new Event("submit"));
          }

          alert(`Successfully imported ${addedCount} horoscope(s) into your saved list!`);
        } catch (err) {
          alert(`Failed to import JSON file: ${err.message}`);
        } finally {
          e.target.value = "";
        }
      };
      reader.readAsText(file);
    }

    // Helper: calculate age in years from date string
    function calculateAge(dateStr) {
      if (!dateStr) return "";
      const b = new Date(dateStr);
      if (isNaN(b.getTime())) return "";
      const today = new Date();
      let age = today.getFullYear() - b.getFullYear();
      const m = today.getMonth() - b.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < b.getDate())) {
        age--;
      }
      return age >= 0 ? `${age}y` : "";
    }

    // Local Storage Profile Manager State
    let activeProfileCategory = "all";
    let activeProfileSort = "recent";

    function loadSavedProfiles(filterText = "") {
      const listEl = document.getElementById("savedProfilesList");
      if (!listEl) return;
      listEl.innerHTML = "";
      let profiles = [];
      try {
        profiles = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
      } catch (_) { }

      // Update Total Profiles count badge
      const countBadge = document.getElementById("savedProfilesCountBadge");
      if (countBadge) countBadge.textContent = profiles.length;

      const pillsContainer = document.getElementById("profileCategoryPills");

      if (profiles.length === 0) {
        if (pillsContainer) pillsContainer.innerHTML = "";
        listEl.innerHTML = `<span style="font-size: 0.75rem; color: var(--text-subtle); display: block; padding: 12px 6px; text-align: center;">No saved horoscopes yet.</span>`;
        return;
      }

      // Render Category & Starred Filter Pills dynamically (only show non-zero categories!)
      if (pillsContainer) {
        pillsContainer.innerHTML = "";

        // Count profiles per category and starred count
        const counts = {};
        let starredCount = 0;
        profiles.forEach(p => {
          if (p.isFavorite) starredCount++;
          const cat = p.category && p.category.trim() && p.category.trim() !== "General" ? p.category.trim() : null;
          if (cat) counts[cat] = (counts[cat] || 0) + 1;
        });

        // If currently active category has 0 profiles and isn't "all", reset to "all"
        if (activeProfileCategory === "favorite" && starredCount === 0) {
          activeProfileCategory = "all";
        } else if (activeProfileCategory !== "all" && activeProfileCategory !== "favorite" && !counts[activeProfileCategory]) {
          activeProfileCategory = "all";
        }

        // 1. "All" pill (always shown when profiles exist)
        const allBtn = document.createElement("button");
        allBtn.type = "button";
        allBtn.className = `btn btn-sm loc-pill ${activeProfileCategory === "all" ? "active" : ""}`;
        allBtn.dataset.cat = "all";
        allBtn.style.cssText = "padding: 2px 8px; font-size: 10px; border-radius: 12px; white-space: nowrap;";
        allBtn.textContent = `All (${profiles.length})`;
        pillsContainer.appendChild(allBtn);

        // 2. "⭐ Starred" pill (only if at least 1 profile is starred)
        if (starredCount > 0) {
          const starBtn = document.createElement("button");
          starBtn.type = "button";
          starBtn.className = `btn btn-sm loc-pill ${activeProfileCategory === "favorite" ? "active" : ""}`;
          starBtn.dataset.cat = "favorite";
          starBtn.style.cssText = "padding: 2px 8px; font-size: 10px; border-radius: 12px; white-space: nowrap; color: #d97706;";
          starBtn.textContent = `⭐ Starred (${starredCount})`;
          pillsContainer.appendChild(starBtn);
        }

        // 3. Category pills (only categories that actually have profiles > 0)
        const categoryOrder = ["Family", "Client", "Friend", "Student", "Supporter", "Match", "Research"];
        const activeCategories = Object.keys(counts).sort((a, b) => {
          const idxA = categoryOrder.indexOf(a);
          const idxB = categoryOrder.indexOf(b);
          if (idxA !== -1 && idxB !== -1) return idxA - idxB;
          if (idxA !== -1) return -1;
          if (idxB !== -1) return 1;
          return a.localeCompare(b);
        });

        activeCategories.forEach(cat => {
          const catBtn = document.createElement("button");
          catBtn.type = "button";
          catBtn.className = `btn btn-sm loc-pill ${activeProfileCategory.toLowerCase() === cat.toLowerCase() ? "active" : ""}`;
          catBtn.dataset.cat = cat;
          catBtn.style.cssText = "padding: 2px 8px; font-size: 10px; border-radius: 12px; white-space: nowrap;";
          catBtn.textContent = `${cat} (${counts[cat]})`;
          pillsContainer.appendChild(catBtn);
        });
      }

      const searchVal = document.getElementById("searchSavedProfilesInput")?.value || "";
      const query = (typeof filterText === "string" && filterText !== "")
        ? filterText.trim().toLowerCase()
        : searchVal.trim().toLowerCase();

      // Keep track of the original index in storage for each profile
      let indexed = profiles.map((p, idx) => ({ p, originalIdx: idx }));

      // 1. Text Search Filter across Name, Gotram, Location, Phone, Notes, Date, Gender, Category
      if (query) {
        indexed = indexed.filter(({ p }) => {
          const name = (p.name || "").toLowerCase();
          const gender = (p.gender || "").toLowerCase();
          const date = (p.dateStr || "").toLowerCase();
          const loc = ((p.location && p.location.name) || (p.cityKey && CITIES[p.cityKey] ? CITIES[p.cityKey].name : "")).toLowerCase();
          const gotram = (p.gotram || "").toLowerCase();
          const phone = (p.phone || "").toLowerCase();
          const notes = (p.notes || "").toLowerCase();
          const cat = (p.category || "").toLowerCase();
          return name.includes(query) || gender.includes(query) || date.includes(query) || loc.includes(query) || gotram.includes(query) || phone.includes(query) || notes.includes(query) || cat.includes(query);
        });
      }

      // 2. Category / Starred Filter Pill
      if (activeProfileCategory === "favorite") {
        indexed = indexed.filter(({ p }) => !!p.isFavorite);
      } else if (activeProfileCategory !== "all") {
        indexed = indexed.filter(({ p }) => (p.category || "General").toLowerCase() === activeProfileCategory.toLowerCase());
      }

      // 3. Sorting (Pinned Starred Favorites always at top)
      indexed.sort((a, b) => {
        const favA = a.p.isFavorite ? 1 : 0;
        const favB = b.p.isFavorite ? 1 : 0;
        if (favA !== favB) return favB - favA;

        if (activeProfileSort === "az") {
          return (a.p.name || "").localeCompare(b.p.name || "");
        } else if (activeProfileSort === "age") {
          return (a.p.dateStr || "").localeCompare(b.p.dateStr || "");
        }
        return a.originalIdx - b.originalIdx;
      });

      if (indexed.length === 0) {
        listEl.innerHTML = `<span style="font-size: 0.75rem; color: var(--text-muted); display: block; padding: 10px 4px; text-align: center;">No matching profiles found.</span>`;
        return;
      }

      // Identify currently active calculation
      const curName = currentCalculation?.params?.name || "";
      const curDate = currentCalculation?.params?.dateStr || "";
      const curTime = currentCalculation?.params?.timeStr || "";

      indexed.forEach(({ p, originalIdx }) => {
        const item = document.createElement("div");
        const isActive = curName && p.name === curName && p.dateStr === curDate && p.timeStr === curTime;
        item.className = `profile-item ${isActive ? 'active-profile' : ''} ${p.isFavorite ? 'is-favorite' : ''}`;

        const locName = (p.location && p.location.name) || (p.cityKey && CITIES[p.cityKey] ? CITIES[p.cityKey].name : "");
        const genderTag = p.gender ? (p.gender === 'Female' ? '♀' : '♂') : '';
        const ageTag = calculateAge(p.dateStr);

        // Tooltip metadata lines
        const tooltipLines = [
          `Name: ${p.name} (${p.gender || 'Native'})`,
          `DOB: ${p.dateStr} ${p.timeStr || ''}`,
          `Place: ${locName || 'N/A'}`
        ];
        if (p.gotram) tooltipLines.push(`Gotram: ${p.gotram}`);
        if (p.category && p.category !== "General") tooltipLines.push(`Category: ${p.category}`);
        if (p.phone) tooltipLines.push(`Phone: ${p.phone}`);
        if (p.notes) tooltipLines.push(`Notes: ${p.notes}`);
        if (p.moonNak) tooltipLines.push(`Moon: ${p.moonNak} (${p.moonRasi || ''})`);

        item.title = tooltipLines.join("\n");

        item.innerHTML = `
          <button type="button" class="profile-star-btn ${p.isFavorite ? 'starred' : ''}" data-idx="${originalIdx}" title="${p.isFavorite ? 'Unpin / Unstar' : 'Pin / Star as Favorite'}">
            ${p.isFavorite ? '⭐' : '☆'}
          </button>
          <div style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; margin: 0 4px;">
            <div style="display: flex; align-items: center; gap: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              <strong style="color: var(--text-main); font-size: 0.8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${p.name}</strong>
              ${isActive ? '<span class="badge badge-primary" style="font-size: 8px; padding: 0 3px;">Active</span>' : ''}
              ${p.category && p.category !== 'General' ? `<span class="badge" style="font-size: 8px; padding: 0 3px; background: var(--bg-surface-elevated); border: 1px solid var(--border-color);">${p.category}</span>` : ''}
            </div>
            <div style="font-size: 0.71rem; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              ${p.dateStr}${ageTag ? ' (' + ageTag + ')' : ''}${genderTag ? ' • ' + genderTag : ''}${locName ? ' • ' + locName : ''}${p.gotram ? ' • ' + p.gotram : ''}
            </div>
          </div>
          <div style="display: flex; gap: 3px; align-items: center;">
            <button type="button" class="dl-disk-btn" title="Download .json file to disk" data-idx="${originalIdx}" style="background: transparent; border: none; cursor: pointer; font-size: 13px; padding: 2px 4px; border-radius: 3px; color: var(--text-muted);">📥</button>
            <button type="button" class="del-btn" title="Delete" data-idx="${originalIdx}">&times;</button>
          </div>
        `;

        item.addEventListener("click", (e) => {
          if (e.target.closest(".del-btn") || e.target.closest(".dl-disk-btn") || e.target.closest(".profile-star-btn")) return;
          // Load Profile fields
          document.getElementById("nativeName").value = p.name;
          document.getElementById("nativeGender").value = p.gender || "Male";
          document.getElementById("birthDate").value = p.dateStr;
          document.getElementById("birthTime").value = p.timeStr;

          // Load Client Meta Details
          const gotramEl = document.getElementById("nativeGotram");
          const catEl = document.getElementById("nativeCategory");
          const phoneEl = document.getElementById("nativePhone");
          const notesEl = document.getElementById("nativeNotes");
          if (gotramEl) gotramEl.value = p.gotram || "";
          if (catEl) catEl.value = p.category || "General";
          if (phoneEl) phoneEl.value = p.phone || "";
          if (notesEl) notesEl.value = p.notes || "";

          // Auto expand client details if any client detail exists
          const clientDetailsSection = document.getElementById("clientDetailsSection");
          const clientDetailsArrow = document.getElementById("clientDetailsArrow");
          if (clientDetailsSection && (p.gotram || p.phone || p.notes || (p.category && p.category !== "General"))) {
            clientDetailsSection.style.display = "flex";
            if (clientDetailsArrow) clientDetailsArrow.textContent = "▴";
          }

          // Restore Location properly
          if (p.location && p.location.lat !== undefined) {
            activeLocation = { ...p.location };
          } else if (p.cityKey && CITIES[p.cityKey]) {
            activeLocation = { ...CITIES[p.cityKey] };
          }

          // Update Location UI
          if (searchInput) searchInput.value = activeLocation.name;
          if (document.getElementById("presetCity")) {
            const foundKey = Object.keys(CITIES).find(k => CITIES[k].name.toLowerCase() === activeLocation.name.toLowerCase());
            if (foundKey) document.getElementById("presetCity").value = foundKey;
          }
          if (document.getElementById("customCityName")) {
            document.getElementById("customCityName").value = activeLocation.name;
            document.getElementById("customLat").value = activeLocation.lat;
            document.getElementById("customLon").value = activeLocation.lon;
            document.getElementById("customTz").value = activeLocation.tz;
            document.getElementById("customAlt").value = activeLocation.alt || 500;
          }
          updateActiveLocBadge();

          if (searchStatus) {
            searchStatus.textContent = `Selected: ${activeLocation.name} (${activeLocation.lat.toFixed(3)}°N, ${activeLocation.lon.toFixed(3)}°E, UTC${activeLocation.tz >= 0 ? '+' : ''}${activeLocation.tz})`;
            searchStatus.style.color = "var(--success)";
          }

          chartForm.dispatchEvent(new Event("submit"));
        });
        listEl.appendChild(item);
      });

      // Attach Star / Favorite Toggle Listeners
      listEl.querySelectorAll(".profile-star-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.idx, 10);
          if (profiles[idx]) {
            profiles[idx].isFavorite = !profiles[idx].isFavorite;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
            loadSavedProfiles();
          }
        });
      });

      // Attach Individual Disk Download Listeners
      listEl.querySelectorAll(".dl-disk-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.idx, 10);
          if (profiles[idx]) {
            downloadSingleHoroscope(profiles[idx]);
          }
        });
      });

      // Attach Delete Listeners
      listEl.querySelectorAll(".del-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.idx, 10);
          profiles.splice(idx, 1);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
          loadSavedProfiles();
        });
      });
    }

    // Save Current Profile
    document.getElementById("btnSaveCurrent")?.addEventListener("click", () => {
      const nameInput = document.getElementById("nativeName");
      // If no calculation exists or name input was modified, calculate first
      if (!currentCalculation || (nameInput && nameInput.value.trim() && nameInput.value.trim() !== currentCalculation.params.name)) {
        chartForm?.dispatchEvent(new Event("submit", { cancelable: true }));
      }
      if (!currentCalculation) return;
      const { params } = currentCalculation;
      let profiles = [];
      try {
        profiles = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
      } catch (_) { }

      const matchingCityKey = Object.keys(CITIES).find(k => CITIES[k].name.toLowerCase() === activeLocation.name.toLowerCase()) || "";
      const gotram = document.getElementById("nativeGotram")?.value.trim() || "";
      const category = document.getElementById("nativeCategory")?.value || "General";
      const phone = document.getElementById("nativePhone")?.value.trim() || "";
      const notes = document.getElementById("nativeNotes")?.value.trim() || "";

      // Astrological Moon info for quick summary
      let moonNak = "";
      let moonRasi = "";
      if (currentCalculation?.moonLong !== undefined) {
        const mInfo = getNakshatraInfo(currentCalculation.moonLong);
        moonNak = `${mInfo.name}-${mInfo.pada}`;
      }
      if (currentCalculation?.planetsList) {
        const moonP = currentCalculation.planetsList.find(p => p.id === "Mo" || p.name === "Moon");
        if (moonP && moonP.rasiName) moonRasi = moonP.rasiName;
      }

      // Check if a profile with the same name already exists
      const existingIdx = profiles.findIndex(p => p.name && p.name.trim().toLowerCase() === params.name.trim().toLowerCase());

      const newProfile = {
        name: params.name,
        gender: params.gender,
        dateStr: params.dateStr,
        timeStr: params.timeStr,
        gotram,
        category,
        phone,
        notes,
        moonNak,
        moonRasi,
        isFavorite: existingIdx !== -1 ? !!profiles[existingIdx].isFavorite : false,
        location: {
          name: activeLocation.name,
          lat: activeLocation.lat,
          lon: activeLocation.lon,
          alt: activeLocation.alt,
          tz: activeLocation.tz,
          label: activeLocation.label
        },
        cityKey: matchingCityKey,
        savedAt: getIstTimestamp()
      };

      if (existingIdx !== -1) {
        const confirmUpdate = confirm(
          `A profile with the name "${params.name}" already exists in your saved horoscopes.\n\n` +
          `• Click OK to UPDATE the existing profile with current details.\n` +
          `• Click Cancel to KEEP the existing profile and change the name.`
        );

        if (!confirmUpdate) {
          if (nameInput) {
            nameInput.focus();
            nameInput.select();
            nameInput.style.outline = "2px solid #ef4444";
            nameInput.style.borderColor = "#ef4444";
            setTimeout(() => {
              nameInput.style.outline = "";
              nameInput.style.borderColor = "";
            }, 3500);
          }
          return;
        }

        // Update existing profile in place
        profiles[existingIdx] = newProfile;
      } else {
        // New profile: insert at the top
        profiles.unshift(newProfile);
        profiles = profiles.slice(0, 100);
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
      loadSavedProfiles();
    });

    // "New" Profile Button - Reset form to enter a new horoscope profile
    document.getElementById("btnNewProfile")?.addEventListener("click", () => {
      const nameInput = document.getElementById("nativeName");
      const genderInput = document.getElementById("nativeGender");
      const bDateInput = document.getElementById("birthDate");
      const bTimeInput = document.getElementById("birthTime");
      const gotramEl = document.getElementById("nativeGotram");
      const catEl = document.getElementById("nativeCategory");
      const phoneEl = document.getElementById("nativePhone");
      const notesEl = document.getElementById("nativeNotes");

      const curDate = getIstDateString();
      const curTime = getIstTimestamp().slice(11, 19);

      if (nameInput) {
        nameInput.value = "";
        nameInput.placeholder = "Enter Full Name";
        nameInput.focus();
      }
      if (genderInput) genderInput.value = "Male";
      if (bDateInput) bDateInput.value = curDate;
      if (bTimeInput) bTimeInput.value = curTime;
      if (gotramEl) gotramEl.value = "";
      if (catEl) catEl.value = "General";
      if (phoneEl) phoneEl.value = "";
      if (notesEl) notesEl.value = "";

      // Reset to default location
      const defCity = CITIES[appSettings.defaultCityKey] || CITIES["hyderabad"];
      activeLocation = { ...defCity };
      const sInput = document.getElementById("citySearchInput");
      if (sInput) sInput.value = defCity.name;
      const pCity = document.getElementById("presetCity");
      if (pCity) pCity.value = appSettings.defaultCityKey || "hyderabad";
      const cName = document.getElementById("customCityName");
      if (cName) cName.value = defCity.name;
      const cLat = document.getElementById("customLat");
      if (cLat) cLat.value = defCity.lat;
      const cLon = document.getElementById("customLon");
      if (cLon) cLon.value = defCity.lon;
      const cTz = document.getElementById("customTz");
      if (cTz) cTz.value = defCity.tz;
      const cAlt = document.getElementById("customAlt");
      if (cAlt) cAlt.value = defCity.alt || 500;
      updateActiveLocBadge();
    });

    // Hook up Export & Import buttons in sidebar and settings
    const btnExportAllProfiles = document.getElementById("btnExportAllProfiles");
    const btnImportProfiles = document.getElementById("btnImportProfiles");
    const horoscopeFileInput = document.getElementById("horoscopeFileInput");
    const btnModalExportJson = document.getElementById("btnModalExportJson");
    const btnModalImportJson = document.getElementById("btnModalImportJson");

    if (btnExportAllProfiles) btnExportAllProfiles.addEventListener("click", exportAllHoroscopes);
    if (btnModalExportJson) btnModalExportJson.addEventListener("click", exportAllHoroscopes);

    if (btnImportProfiles && horoscopeFileInput) {
      btnImportProfiles.addEventListener("click", () => horoscopeFileInput.click());
    }
    if (btnModalImportJson && horoscopeFileInput) {
      btnModalImportJson.addEventListener("click", () => horoscopeFileInput.click());
    }
    if (horoscopeFileInput) {
      horoscopeFileInput.addEventListener("change", handleImportFile);
    }

    // Toggle Client Meta Details section
    const toggleClientDetails = document.getElementById("toggleClientDetails");
    const clientDetailsSection = document.getElementById("clientDetailsSection");
    const clientDetailsArrow = document.getElementById("clientDetailsArrow");
    toggleClientDetails?.addEventListener("click", () => {
      if (!clientDetailsSection) return;
      const isHidden = clientDetailsSection.style.display === "none";
      clientDetailsSection.style.display = isHidden ? "flex" : "none";
      if (clientDetailsArrow) clientDetailsArrow.textContent = isHidden ? "▴" : "▾";
    });

    // Sort Profiles Select
    document.getElementById("profileSortSelect")?.addEventListener("change", (e) => {
      activeProfileSort = e.target.value;
      loadSavedProfiles();
    });

    // Category / Starred Filter Pills
    document.getElementById("profileCategoryPills")?.addEventListener("click", (e) => {
      const pill = e.target.closest("button[data-cat]");
      if (!pill) return;
      document.querySelectorAll("#profileCategoryPills button").forEach(b => b.classList.remove("active"));
      pill.classList.add("active");
      activeProfileCategory = pill.dataset.cat;
      loadSavedProfiles();
    });

    // Search filter input and clear button for saved profiles
    const searchSavedProfilesInput = document.getElementById("searchSavedProfilesInput");
    const btnClearProfileSearch = document.getElementById("btnClearProfileSearch");

    searchSavedProfilesInput?.addEventListener("input", (e) => {
      const val = e.target.value;
      if (btnClearProfileSearch) {
        btnClearProfileSearch.style.display = val ? "block" : "none";
      }
      loadSavedProfiles(val);
    });

    btnClearProfileSearch?.addEventListener("click", () => {
      if (searchSavedProfilesInput) {
        searchSavedProfilesInput.value = "";
        searchSavedProfilesInput.focus();
      }
      btnClearProfileSearch.style.display = "none";
      loadSavedProfiles("");
    });

    // React to Settings saved
    window.addEventListener("ejataka_settings_saved", () => {
      const newCityKey = appSettings.defaultCityKey;
      const presetCityEl = document.getElementById("presetCity");
      if (CITIES[newCityKey]) {
        if (presetCityEl) presetCityEl.value = newCityKey;
        activeLocation = { ...CITIES[newCityKey] };
        const sInput = document.getElementById("citySearchInput");
        if (sInput) sInput.value = activeLocation.name;
        if (document.getElementById("customCityName")) {
          document.getElementById("customCityName").value = activeLocation.name;
          document.getElementById("customLat").value = activeLocation.lat;
          document.getElementById("customLon").value = activeLocation.lon;
          document.getElementById("customTz").value = activeLocation.tz;
          document.getElementById("customAlt").value = activeLocation.alt || 500;
        }
        updateActiveLocBadge();
      }

      printSettings = getPrintSettings();
      if (currentCalculation) {
        updatePatrikaView(currentCalculation);
      }
      chartForm?.dispatchEvent(new Event("submit"));
    });

    // Chart Planet Hover Tooltip Handler
    const planetTooltip = document.getElementById("planetTooltip");

    document.addEventListener("mouseover", (e) => {
      const item = e.target.closest(".planet-item");
      if (!item || !item.dataset.tt) return;

      try {
        const d = JSON.parse(decodeURIComponent(item.dataset.tt));
        let stateTagHtml = "";
        if (d.motion && d.motion.includes("Retrograde") && d.combust) {
          stateTagHtml = `<span class="tt-tag">Retro & Combust (RC)</span>`;
        } else if (d.motion && d.motion.includes("Retrograde")) {
          stateTagHtml = `<span class="tt-tag">Retrograde (R)</span>`;
        } else if (d.combust) {
          stateTagHtml = `<span class="tt-tag">Combust (C)</span>`;
        } else if (d.dignity && (d.dignity === "Exalted" || d.dignity === "Debilitated")) {
          stateTagHtml = `<span class="tt-tag" style="background: rgba(180,83,9,0.12); color: var(--primary);">${d.dignity}</span>`;
        }

        let html = `
          <div class="tt-head">
            <span>${d.title}</span>
            ${stateTagHtml}
          </div>
          <div class="tt-deg-row">
            <span class="tt-deg">${d.deg}</span>
            <span class="tt-rasi">• ${d.rasi}</span>
          </div>
        `;

        if (d.nakshatra) {
          html += `<div class="tt-nak">⭐ <strong>${d.nakshatra}</strong>${d.pada ? ' - Pada ' + d.pada : ''}${d.nakLord ? ' (Lord: ' + d.nakLord + ')' : ''}</div>`;
        }

        if (d.vargaInfo && !d.vargaInfo.startsWith("D1")) {
          html += `<div class="tt-varga-badge" style="font-size: 0.72rem; color: var(--primary); font-weight: 700; margin-top: 3px;">📐 ${d.vargaInfo}</div>`;
        }

        if (d.dignity && d.dignity !== "Neutral" && d.dignity !== "Lagna Cusp") {
          html += `<div class="tt-status">Dignity: <strong>${d.dignity}</strong></div>`;
        }

        if (planetTooltip) {
          planetTooltip.innerHTML = html;
          planetTooltip.classList.add("visible");
          positionTooltip(item);
        }
      } catch (err) {
        console.warn("Tooltip error:", err);
      }
    });

    document.addEventListener("mouseout", (e) => {
      const item = e.target.closest(".planet-item");
      if (item && planetTooltip) {
        planetTooltip.classList.remove("visible");
      }
    });

    function positionTooltip(el) {
      if (!planetTooltip) return;
      const rect = el.getBoundingClientRect();
      const tt = planetTooltip;

      let left = rect.left + rect.width / 2 - tt.offsetWidth / 2;
      let top = rect.top - tt.offsetHeight - 8;

      if (left < 10) left = 10;
      if (left + tt.offsetWidth > window.innerWidth - 10) {
        left = window.innerWidth - tt.offsetWidth - 10;
      }
      if (top < 10) {
        top = rect.bottom + 8;
      }

      tt.style.left = `${left}px`;
      tt.style.top = `${top}px`;
    }

    // Divisional Chart (Varga) Menu Controls
    const btnVargaMenu = document.getElementById("btnVargaMenu");
    const vargaDropdownMenu = document.getElementById("vargaDropdownMenu");
    if (btnVargaMenu && vargaDropdownMenu) {
      btnVargaMenu.addEventListener("click", (e) => {
        e.stopPropagation();
        vargaDropdownMenu.style.display = vargaDropdownMenu.style.display === "block" ? "none" : "block";
      });

      document.querySelectorAll(".varga-opt-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const vargaNum = parseInt(btn.dataset.varga, 10);
          activeVarga = {
            num: vargaNum,
            label: btn.dataset.label,
            name: btn.dataset.name
          };
          document.querySelectorAll(".varga-opt-btn").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          document.getElementById("vargaCurrentLabel").textContent = activeVarga.label;
          document.getElementById("vargaChartTitle").textContent = `${activeVarga.label} Chart`;
          vargaDropdownMenu.style.display = "none";
          if (currentCalculation) {
            updateChartsOnly(currentCalculation);
          }
        });
      });

      document.addEventListener("click", (e) => {
        if (!btnVargaMenu.contains(e.target) && !vargaDropdownMenu.contains(e.target)) {
          vargaDropdownMenu.style.display = "none";
        }
      });
    }

    // Time Travel Controls (Minute, 10 Minutes, Hour, Day, Month, Year, 10 Years)
    let currentNavDateTime = null;

    function stepTime(direction) {
      const birthDateInput = document.getElementById("birthDate");
      const birthTimeInput = document.getElementById("birthTime");
      const stepSelect = document.getElementById("timeTravelStep");
      if (!stepSelect) return;

      if (!currentNavDateTime || isNaN(currentNavDateTime.getTime())) {
        const bDate = birthDateInput ? birthDateInput.value : "";
        const bTime = birthTimeInput ? birthTimeInput.value : "";
        currentNavDateTime = (bDate && bTime) ? new Date(`${bDate}T${bTime}`) : new Date();
      }

      const dt = new Date(currentNavDateTime);
      const step = stepSelect.value;

      switch (step) {
        case "1m":
          dt.setMinutes(dt.getMinutes() + direction * 1);
          break;
        case "10m":
          dt.setMinutes(dt.getMinutes() + direction * 10);
          break;
        case "1h":
          dt.setHours(dt.getHours() + direction * 1);
          break;
        case "1d":
          dt.setDate(dt.getDate() + direction * 1);
          break;
        case "1M":
          dt.setMonth(dt.getMonth() + direction * 1);
          break;
        case "1y":
          dt.setFullYear(dt.getFullYear() + direction * 1);
          break;
        case "10y":
          dt.setFullYear(dt.getFullYear() + direction * 10);
          break;
      }

      currentNavDateTime = dt;

      const yyyy = dt.getFullYear();
      const mm = String(dt.getMonth() + 1).padStart(2, "0");
      const dd = String(dt.getDate()).padStart(2, "0");
      const navDateStr = `${yyyy}-${mm}-${dd}`;

      const hh = String(dt.getHours()).padStart(2, "0");
      const minStr = String(dt.getMinutes()).padStart(2, "0");
      const ssStr = String(dt.getSeconds()).padStart(2, "0");
      const navTimeStr = `${hh}:${minStr}:${ssStr}`;

      // CRITICAL: We NEVER overwrite birthDateInput.value or birthTimeInput.value during time travel!
      // The user's input panel data remains pure and unmodified.
      const name = document.getElementById("nativeName")?.value.trim() || "Jataka";
      const gender = document.getElementById("nativeGender")?.value || "Male";
      const ayanMode = appSettings.defaultAyanamsha;
      const houseSys = document.getElementById("houseSystem")?.value || "W";

      const params = {
        name,
        gender,
        dateStr: navDateStr,
        timeStr: navTimeStr,
        lat: activeLocation.lat,
        lon: activeLocation.lon,
        alt: activeLocation.alt,
        tzOffset: activeLocation.tz,
        cityName: activeLocation.label,
        ayanamshaMode: ayanMode,
        houseSys
      };

      const result = calculateHoroscope(params);
      updateUI(result);
    }

    const btnTimeBackward = document.getElementById("btnTimeBackward");
    const btnTimeForward = document.getElementById("btnTimeForward");
    const btnTimeNow = document.getElementById("btnTimeNow");
    const btnTimeBirth = document.getElementById("btnTimeBirth");

    if (btnTimeBackward) btnTimeBackward.addEventListener("click", () => stepTime(-1));
    if (btnTimeForward) btnTimeForward.addEventListener("click", () => stepTime(1));
    if (btnTimeNow) {
      btnTimeNow.addEventListener("click", () => {
        const now = new Date();
        currentNavDateTime = now;
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, "0");
        const dd = String(now.getDate()).padStart(2, "0");
        const navDateStr = `${yyyy}-${mm}-${dd}`;

        const hh = String(now.getHours()).padStart(2, "0");
        const minStr = String(now.getMinutes()).padStart(2, "0");
        const ssStr = String(now.getSeconds()).padStart(2, "0");
        const navTimeStr = `${hh}:${minStr}:${ssStr}`;

        // CRITICAL: We DO NOT modify birthDate or birthTime inputs in the side panel!
        const name = document.getElementById("nativeName")?.value.trim() || "Jataka";
        const gender = document.getElementById("nativeGender")?.value || "Male";
        const ayanMode = appSettings.defaultAyanamsha;
        const houseSys = document.getElementById("houseSystem")?.value || "W";

        const params = {
          name,
          gender,
          dateStr: navDateStr,
          timeStr: navTimeStr,
          lat: activeLocation.lat,
          lon: activeLocation.lon,
          alt: activeLocation.alt,
          tzOffset: activeLocation.tz,
          cityName: activeLocation.label,
          ayanamshaMode: ayanMode,
          houseSys
        };

        const result = calculateHoroscope(params);
        updateUI(result);
      });
    }

    if (btnTimeBirth) {
      btnTimeBirth.addEventListener("click", () => {
        // Reset navigation to native birth date & time entered in the side panel
        chartForm.dispatchEvent(new Event("submit"));
      });
    }

    // ==========================================================================
    // Top Navigation (JATAKA vs PANCHANGA) & Panchangam Suite Logic
    // ==========================================================================

    const SAMVATSARAS = [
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

    const TELUGU_TITHIS = [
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

    const TELUGU_NAKSHATRAS = [
      "", "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira",
      "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha",
      "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra",
      "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Moola",
      "Purvashadha", "Uttarashadha", "Shravana", "Dhanishta",
      "Shatabhisha", "Purvabhadra", "Uttarabhadra", "Revati"
    ];

    const TELUGU_YOGAS = [
      "", "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana",
      "Atiganda", "Sukarma", "Dhriti", "Shoola", "Ganda",
      "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra",
      "Siddhi", "Vyatipata", "Variyan", "Parigha", "Shiva",
      "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma",
      "Indra", "Vaidhriti"
    ];

    const TELUGU_KARANAS = [
      "", "Bava", "Balava", "Kaulava", "Taitila", "Garaja",
      "Vanija", "Vishti", "Shakuni", "Chatushpada",
      "Naga", "Kimstughna"
    ];

    const TELUGU_VARAS = [
      { name: "Sunday (Ravivara)", lord: "Sun" },
      { name: "Monday (Somavara)", lord: "Moon" },
      { name: "Tuesday (Mangalavara)", lord: "Mars" },
      { name: "Wednesday (Budhavara)", lord: "Mercury" },
      { name: "Thursday (Guruvara)", lord: "Jupiter" },
      { name: "Friday (Shukravara)", lord: "Venus" },
      { name: "Saturday (Shanivara)", lord: "Saturn" }
    ];

    function formatTime12(dateOrMs) {
      if (!dateOrMs) return "--";
      const d = new Date(dateOrMs);
      if (isNaN(d.getTime())) return "--";
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });
    }

    // View Switching
    function switchAppView(viewId) {
      const isJataka = viewId === "view-jataka";
      const isPanchanga = viewId === "view-panchanga";
      const isAshtakuta = viewId === "view-ashtakuta";

      const jMain = document.getElementById("view-jataka");
      const pMain = document.getElementById("view-panchanga");
      const akMain = document.getElementById("view-ashtakuta");
      const tabJ = document.getElementById("menuTabJataka");
      const tabP = document.getElementById("menuTabPanchanga");
      const tabAK = document.getElementById("menuTabAshtakuta");

      if (jMain) jMain.style.display = isJataka ? "grid" : "none";
      if (pMain) pMain.style.display = isPanchanga ? "grid" : "none";
      if (akMain) akMain.style.display = isAshtakuta ? "grid" : "none";

      if (tabJ) {
        tabJ.classList.toggle("active", isJataka);
        tabJ.setAttribute("aria-selected", isJataka ? "true" : "false");
      }
      if (tabP) {
        tabP.classList.toggle("active", isPanchanga);
        tabP.setAttribute("aria-selected", isPanchanga ? "true" : "false");
      }
      if (tabAK) {
        tabAK.classList.toggle("active", isAshtakuta);
        tabAK.setAttribute("aria-selected", isAshtakuta ? "true" : "false");
      }

      const jTime = document.getElementById("jatakaTimeTravelBar");
      const pTime = document.getElementById("panchangQuickStepBar");
      const btnPrintJ = document.getElementById("btnPrint");
      const btnPrintP = document.getElementById("btnPrintPanchang");

      if (jTime) jTime.style.display = isJataka ? "flex" : "none";
      if (pTime) pTime.style.display = isPanchanga ? "flex" : "none";
      if (btnPrintJ) btnPrintJ.style.display = isJataka ? "inline-flex" : "none";
      if (btnPrintP) btnPrintP.style.display = isPanchanga ? "inline-flex" : "none";

    }

    document.getElementById("menuTabJataka")?.addEventListener("click", () => switchAppView("view-jataka"));

    // Set default System Date & System Time & Name for Jataka Tab input panel (IST)
    const curDate = getIstDateString();
    const curTime = getIstTimestamp().slice(11, 19);
    const bDateEl = document.getElementById("birthDate");
    const bTimeEl = document.getElementById("birthTime");
    const nameEl = document.getElementById("nativeName");
    const bNameEl = document.getElementById("bannerName");
    if (bDateEl && !bDateEl.value) bDateEl.value = curDate;
    if (bTimeEl && !bTimeEl.value) bTimeEl.value = curTime;
    if (nameEl && !nameEl.value) nameEl.value = "Jataka";
    if (bNameEl && !bNameEl.textContent) bNameEl.textContent = "Jataka";

    // Apply Default Location configured in Settings
    const initPresetEl = document.getElementById("presetCity");
    if (appSettings.defaultCityKey && CITIES[appSettings.defaultCityKey]) {
      const defCity = CITIES[appSettings.defaultCityKey];
      activeLocation = {
        name: defCity.name,
        lat: defCity.lat,
        lon: defCity.lon,
        alt: defCity.alt,
        tz: defCity.tz,
        label: defCity.label
      };
      if (initPresetEl) initPresetEl.value = appSettings.defaultCityKey;
      const sInput = document.getElementById("citySearchInput");
      if (sInput) sInput.value = defCity.name;
      const cName = document.getElementById("customCityName");
      const cLat = document.getElementById("customLat");
      const cLon = document.getElementById("customLon");
      const cTz = document.getElementById("customTz");
      const cAlt = document.getElementById("customAlt");
      if (cName) cName.value = defCity.name;
      if (cLat) cLat.value = defCity.lat;
      if (cLon) cLon.value = defCity.lon;
      if (cTz) cTz.value = defCity.tz;
      if (cAlt) cAlt.value = defCity.alt || 500;
      updateActiveLocBadge();
    }

    initSidebarToggle();
    initChartTooltips();

    // Initialize with default chart on load
    loadSavedProfiles();
    chartForm?.dispatchEvent(new Event("submit", { cancelable: true }));


  
