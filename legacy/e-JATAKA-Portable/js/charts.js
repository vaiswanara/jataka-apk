// =========================================================================
// e-JATAKA Astro Suite - Chart Rendering (South Indian Grid & Melana Charts)
// =========================================================================

import * as panchangam from "panchangam";
import { RASIS } from "./constants.js";
import { formatDMS, formatShortDeg } from "./calculations.js";

// Fixed South Indian cell mapping:
// Row 1: [11: Pisces ][0: Aries    ][1: Taurus   ][2: Gemini   ]
// Row 2: [10: Aquarius][Center 2x2               ][3: Cancer   ]
// Row 3: [9: Capricorn][Center 2x2               ][4: Leo      ]
// Row 4: [8: Sagittar ][7: Scorpio ][6: Libra    ][5: Virgo    ]
const CELL_POSITIONS = [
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

export function renderSouthGrid(containerId, lagnaRasiIndex, itemsByRasi, title, subtitle = "", showDegrees = false) {
  if (typeof document === "undefined") return;
  const container = document.getElementById(containerId);
  if (!container) return;

  let cellsHtml = "";
  CELL_POSITIONS.forEach(({ rasi, col, row }) => {
    const isLagna = rasi === lagnaRasiIndex;
    const planets = itemsByRasi[rasi] || [];

    let planetsBadges = "";
    planets.forEach(p => {
      let itemClass = "planet-item";
      if (p.isLagna) itemClass += " is-lagna-planet";

      const stateHtml = p.stateTag ? `<sup class="planet-state-sup">${p.stateTag}</sup>` : "";
      const degString = showDegrees && p.degText ? `<span class="p-deg">${p.degText}</span>` : "";

      const ttData = encodeURIComponent(JSON.stringify({
        title: p.fullTitle || p.label,
        deg: p.exactDeg || p.degText || "",
        rasi: p.rasiName || "",
        nakshatra: p.nakshatra || "",
        pada: p.pada || "",
        nakLord: p.nakLord || "",
        dignity: p.dignity || "",
        motion: p.motion || "",
        combust: p.combust || "",
        vargaInfo: p.vargaInfo || ""
      }));

      planetsBadges += `
        <div class="${itemClass}" data-tt="${ttData}">
          <span>${p.label}${stateHtml}</span>${degString}
        </div>
      `;
    });

    // Adaptive font scaling based on number of planets in this specific cell
    const count = planets.length;
    let scale = 1.0;
    let cellGap = "3px 6px";
    const basePx = showDegrees ? 17 : 20;

    if (showDegrees) {
      if (count >= 7) { scale = 0.48; cellGap = "1px 2px"; }
      else if (count >= 6) { scale = 0.54; cellGap = "1px 3px"; }
      else if (count >= 5) { scale = 0.62; cellGap = "2px 3px"; }
      else if (count >= 4) { scale = 0.72; cellGap = "2px 4px"; }
      else if (count >= 3) { scale = 0.82; cellGap = "2px 5px"; }
      else if (count === 2) { scale = 0.94; cellGap = "3px 6px"; }
      else { scale = 1.08; cellGap = "3px 6px"; }
    } else {
      // Clean D1 / Varga matching charts without degrees (Su, Mo, Ju, etc.)
      // Dynamically scales to ensure planets are prominent and large when few,
      // and automatically downscaled so that all planets fit cleanly when many.
      if (count >= 8) { scale = 0.50; cellGap = "1px 2px"; }
      else if (count >= 7) { scale = 0.56; cellGap = "1px 3px"; }
      else if (count >= 6) { scale = 0.62; cellGap = "2px 3px"; }
      else if (count >= 5) { scale = 0.70; cellGap = "2px 4px"; }
      else if (count >= 4) { scale = 0.78; cellGap = "2px 5px"; }
      else if (count >= 3) { scale = 0.88; cellGap = "3px 6px"; }
      else if (count === 2) { scale = 1.04; cellGap = "4px 8px"; }
      else { scale = 1.22; cellGap = "4px 8px"; }
    }

    cellsHtml += `
      <div class="rasi-cell ${isLagna ? 'is-lagna' : ''}" style="grid-column: ${col}; grid-row: ${row};">
        <div class="rasi-planets-list" style="font-size: calc(var(--planet-font-size, ${basePx}px) * ${scale}); gap: ${cellGap};">
          ${planetsBadges}
        </div>
      </div>
    `;
  });

  const centerHtml = `
    <div class="chart-center-box">
      <div class="center-heading" style="font-size: 16px; font-weight: 800; letter-spacing: 2px; color: var(--primary); text-transform: uppercase;">${title}</div>
    </div>
  `;

  container.innerHTML = cellsHtml + centerHtml;
}

export function renderMelanaD1Chart(containerId, personData, defaultTitle) {
  if (typeof document === "undefined") return;
  const container = document.getElementById(containerId);
  if (!container) return;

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

  const d1Items = Array.from({ length: 12 }, () => []);
  let lagnaRasi = 0;

  if (personData.calcResult && personData.calcResult.planetsList) {
    lagnaRasi = personData.calcResult.lagnaRasi;
    const lagnaDeg = personData.calcResult.lagnaDeg;
    d1Items[lagnaRasi].push({
      isLagna: true,
      label: "Asc",
      stateTag: "",
      degText: formatShortDeg(lagnaDeg),
      fullTitle: "Ascendant (Lagna)",
      exactDeg: formatDMS(lagnaDeg),
      rasiName: RASIS[lagnaRasi].name
    });

    personData.calcResult.planetsList.forEach(p => {
      d1Items[p.rasiIndex].push({
        isLagna: false,
        label: p.abbr,
        stateTag: p.stateTag,
        degText: formatShortDeg(p.degInRasi),
        fullTitle: VEDIC_NAMES[p.name] || p.name,
        exactDeg: formatDMS(p.degInRasi),
        rasiName: RASIS[p.rasiIndex].name
      });
    });
  } else {
    // Direct nakshatra mode
    lagnaRasi = personData.rasiIndex;
    d1Items[personData.rasiIndex].push({
      isLagna: false,
      label: "Mo",
      stateTag: "",
      degText: "",
      fullTitle: "Moon (Chandra)",
      exactDeg: "",
      rasiName: RASIS[personData.rasiIndex].name
    });
  }

  renderSouthGrid(containerId, lagnaRasi, d1Items, defaultTitle, "", false);
}

// Global Planet Tooltip Handler
export function initChartTooltips() {
  const planetTooltip = document.getElementById("planetTooltip");
  if (!planetTooltip) return;

  document.addEventListener("mouseover", (e) => {
    const item = e.target.closest(".planet-item");
    if (!item) return;

    try {
      const dataStr = item.getAttribute("data-tt");
      if (!dataStr) return;
      const data = JSON.parse(decodeURIComponent(dataStr));

      let html = `<div style="font-weight: 700; border-bottom: 1px solid var(--border-color); padding-bottom: 4px; margin-bottom: 4px; color: var(--primary);">${data.title}</div>`;
      if (data.deg) html += `<div><strong>Deg:</strong> ${data.deg}</div>`;
      if (data.rasi) html += `<div><strong>Sign:</strong> ${data.rasi}</div>`;
      if (data.nakshatra) html += `<div><strong>Star:</strong> ${data.nakshatra} (P${data.pada})</div>`;
      if (data.nakLord) html += `<div><strong>Lord:</strong> ${data.nakLord}</div>`;
      if (data.dignity) html += `<div><strong>Dignity:</strong> ${data.dignity}</div>`;
      if (data.motion) html += `<div><strong>Motion:</strong> ${data.motion}</div>`;
      if (data.combust) html += `<div><strong>State:</strong> ${data.combust}</div>`;

      planetTooltip.innerHTML = html;
      planetTooltip.classList.add("visible");
      positionTooltip(item, planetTooltip);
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
}

function positionTooltip(el, tt) {
  const rect = el.getBoundingClientRect();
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

// -------------------------------------------------------------------------
// Divisional Chart (Varga) Rendering
// -------------------------------------------------------------------------
export function renderVargaChart(containerId, targetData, vargaNum, vargaName) {
  if (!targetData || !containerId) return 0;

  if (vargaNum === 1 || !targetData.calcResult) {
    renderMelanaD1Chart(containerId, targetData, `${targetData.name.toUpperCase()} D1`);
    return targetData.calcResult?.lagnaRasi ?? targetData.rasiIndex ?? 0;
  }

  const calc = targetData.calcResult;
  let vargaLagnaRasi = 0;
  try {
    const vLagna = panchangam.calculate_varga(calc.lagnaLong, vargaNum, undefined);
    if (vLagna && vLagna.sign) {
      vargaLagnaRasi = ((vLagna.sign - 1) % 12 + 12) % 12;
    }
  } catch (e) {
    console.warn("Varga Lagna error:", e);
  }
  if (!RASIS[vargaLagnaRasi]) vargaLagnaRasi = 0;

  const vargaItems = Array.from({ length: 12 }, () => []);
  vargaItems[vargaLagnaRasi].push({
    isLagna: true,
    label: "Asc",
    stateTag: "",
    degText: "",
    fullTitle: "Ascendant (Lagna)",
    exactDeg: formatDMS(calc.lagnaDeg),
    rasiName: RASIS[vargaLagnaRasi].name
  });

  if (calc.planetsList) {
    calc.planetsList.forEach(p => {
      let vRasi = 0;
      try {
        const vp = panchangam.calculate_varga(p.longitude, vargaNum, undefined);
        if (vp && vp.sign) {
          vRasi = ((vp.sign - 1) % 12 + 12) % 12;
        }
      } catch (e) {
        console.warn("Varga planet error:", e);
      }
      if (!vargaItems[vRasi]) vRasi = 0;
      vargaItems[vRasi].push({
        isLagna: false,
        label: p.abbr,
        stateTag: p.stateTag,
        degText: "",
        fullTitle: p.name,
        exactDeg: formatDMS(p.degInRasi),
        rasiName: RASIS[vRasi].name
      });
    });
  }

  renderSouthGrid(containerId, vargaLagnaRasi, vargaItems, `${targetData.name.toUpperCase()} ${vargaName}`, "", false);
  return vargaLagnaRasi;
}
