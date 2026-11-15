/**
 * assets/terminal.js
 * Reusable Terminal Interface for e-JATAKA Vedic Astrology Suite.
 * Encapsulated as an HTML5 Custom Element (<live-terminal>).
 * Phase 2A+: Read-Only Commands (chart, planets, dasha) & Hierarchical Vimshottari Queries (MD, AD, PD).
 */

const RASI_NAMES = [
  { eng: "Aries", san: "Mesha" },
  { eng: "Taurus", san: "Vrishabha" },
  { eng: "Gemini", san: "Mithuna" },
  { eng: "Cancer", san: "Karka" },
  { eng: "Leo", san: "Simha" },
  { eng: "Virgo", san: "Kanya" },
  { eng: "Libra", san: "Tula" },
  { eng: "Scorpio", san: "Vrischika" },
  { eng: "Sagittarius", san: "Dhanus" },
  { eng: "Capricorn", san: "Makara" },
  { eng: "Aquarius", san: "Kumbha" },
  { eng: "Pisces", san: "Meena" }
];

const PLANET_ICONS = {
  sun: "☀️",
  moon: "🌙",
  mars: "♂️",
  mercury: "☿",
  jupiter: "♃",
  venus: "♀️",
  saturn: "🪐",
  rahu: "☊",
  ketu: "☋",
  ascendant: "🚩"
};

// Application's standard planet abbreviation mapping (matching e-JATAKA chart UI)
const PLANET_TOKEN_MAP = {
  su: { abbr: "Su", name: "Sun", icon: "☀️" },
  sun: { abbr: "Su", name: "Sun", icon: "☀️" },
  mo: { abbr: "Mo", name: "Moon", icon: "🌙" },
  moon: { abbr: "Mo", name: "Moon", icon: "🌙" },
  ma: { abbr: "Ma", name: "Mars", icon: "♂️" },
  mars: { abbr: "Ma", name: "Mars", icon: "♂️" },
  me: { abbr: "Me", name: "Mercury", icon: "☿" },
  mercury: { abbr: "Me", name: "Mercury", icon: "☿" },
  ju: { abbr: "Ju", name: "Jupiter", icon: "♃" },
  jupiter: { abbr: "Ju", name: "Jupiter", icon: "♃" },
  ve: { abbr: "Ve", name: "Venus", icon: "♀️" },
  venus: { abbr: "Ve", name: "Venus", icon: "♀️" },
  sa: { abbr: "Sa", name: "Saturn", icon: "🪐" },
  saturn: { abbr: "Sa", name: "Saturn", icon: "🪐" },
  ra: { abbr: "Ra", name: "Rahu", icon: "☊" },
  rahu: { abbr: "Ra", name: "Rahu", icon: "☊" },
  ke: { abbr: "Ke", name: "Ketu", icon: "☋" },
  ketu: { abbr: "Ke", name: "Ketu", icon: "☋" }
};

function resolvePlanetToken(token) {
  if (!token) return null;
  const clean = token.toLowerCase().trim();
  return PLANET_TOKEN_MAP[clean] || null;
}

function formatDegMin(degFloat) {
  if (typeof degFloat !== "number" || isNaN(degFloat)) return "--";
  const d = Math.floor(degFloat);
  const m = Math.floor((degFloat - d) * 60);
  return `${d}° ${String(m).padStart(2, "0")}'`;
}

function formatDateDisplay(ms) {
  if (!ms || isNaN(ms)) return "--";
  try {
    return new Date(ms).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  } catch (_) {
    return new Date(ms).toLocaleDateString();
  }
}

class LiveTerminal extends HTMLElement {
  constructor() {
    super();
    this.history = [];
    this.historyIndex = -1;
    this.isInitialized = false;
  }

  connectedCallback() {
    if (this.isInitialized) return;
    this.isInitialized = true;

    const shadow = this.attachShadow({ mode: "open" });

    shadow.innerHTML = `
      <style>
        :host {
          display: flex;
          flex-direction: column;
          width: 100%;
          height: 100%;
          background-color: var(--bg-surface-elevated, #14141f);
          color: var(--text-main, #f0f0f5);
          font-family: var(--font-mono, "SF Mono", "Cascadia Code", "Consolas", monospace);
          font-size: 13px;
          overflow: hidden;
          box-sizing: border-box;
        }

        *, *::before, *::after {
          box-sizing: inherit;
        }

        .terminal-container {
          display: flex;
          flex-direction: column;
          width: 100%;
          height: 100%;
          min-height: 0;
        }

        .terminal-output {
          flex: 1;
          overflow-y: auto;
          padding: 12px 16px;
          line-height: 1.55;
          word-break: break-word;
          scrollbar-width: thin;
          scrollbar-color: var(--border-color, #334155) transparent;
        }

        .terminal-output::-webkit-scrollbar {
          width: 6px;
        }

        .terminal-output::-webkit-scrollbar-thumb {
          background-color: var(--border-color, #334155);
          border-radius: 3px;
        }

        .cmd-line {
          margin-bottom: 10px;
        }

        .cmd-echo {
          color: var(--text-muted, #8b949e);
          font-size: 12.5px;
          margin-bottom: 4px;
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .cmd-echo .symbol {
          color: var(--primary, #f59e0b);
          font-weight: 700;
        }

        .cmd-output {
          margin-bottom: 12px;
          color: var(--text-main, #f0f0f5);
        }

        .cmd-output.cmd-error {
          color: var(--danger, #ef4444);
        }

        .cmd-output.cmd-system {
          color: var(--text-muted, #94a3b8);
          font-size: 12px;
        }

        .cmd-output.cmd-info {
          color: var(--info, #38bdf8);
        }

        .prompt-bar {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          border-top: 1px solid var(--border-color, rgba(140, 140, 160, 0.2));
          background-color: var(--bg-surface-subtle, rgba(0, 0, 0, 0.15));
          flex-shrink: 0;
        }

        .prompt-symbol {
          color: var(--primary, #f59e0b);
          font-weight: 800;
          font-size: 14px;
          user-select: none;
        }

        .prompt-input {
          flex: 1;
          background: transparent;
          border: none;
          outline: none;
          color: inherit;
          font-family: inherit;
          font-size: 13px;
          padding: 0;
          margin: 0;
        }

        .prompt-input::placeholder {
          color: var(--text-subtle, #64748b);
          opacity: 0.7;
        }

        /* Formatted Tables & Cards */
        .help-table {
          width: 100%;
          border-collapse: collapse;
          margin: 8px 0;
          font-size: 12.5px;
        }

        .help-table td {
          padding: 4px 8px;
          vertical-align: top;
        }

        .help-cmd {
          color: var(--primary, #f59e0b);
          font-weight: 700;
          white-space: nowrap;
          width: 150px;
        }

        .term-card {
          background: rgba(0, 0, 0, 0.15);
          border: 1px solid var(--border-color, rgba(140, 140, 160, 0.25));
          border-radius: 6px;
          padding: 10px 14px;
          margin: 8px 0;
        }

        .term-card-header {
          font-size: 13px;
          font-weight: 700;
          color: var(--primary, #f59e0b);
          margin-bottom: 8px;
          border-bottom: 1px solid var(--border-color, rgba(140, 140, 160, 0.2));
          padding-bottom: 4px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .term-hierarchy-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          font-weight: 700;
          color: var(--text-main, #f0f0f5);
          background: rgba(245, 158, 11, 0.1);
          border: 1px solid var(--border-color, rgba(245, 158, 11, 0.3));
          padding: 3px 8px;
          border-radius: 4px;
          margin-bottom: 8px;
        }

        .term-hierarchy-badge .arrow {
          color: var(--primary, #f59e0b);
        }

        .term-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
          gap: 8px;
          font-size: 12px;
        }

        .term-grid-item {
          background: rgba(255, 255, 255, 0.03);
          padding: 6px 10px;
          border-radius: 4px;
          border-left: 2.5px solid var(--primary, #f59e0b);
        }

        .term-grid-item .label {
          color: var(--text-muted, #94a3b8);
          font-size: 11px;
          display: block;
          margin-bottom: 2px;
        }

        .term-grid-item .val {
          color: var(--text-main, #f0f0f5);
          font-weight: 600;
        }

        .term-table {
          width: 100%;
          border-collapse: collapse;
          margin: 8px 0;
          font-size: 12px;
        }

        .term-table th {
          text-align: left;
          padding: 6px 8px;
          border-bottom: 1.5px solid var(--border-color, #334155);
          color: var(--text-muted, #94a3b8);
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .term-table td {
          padding: 5px 8px;
          border-bottom: 1px solid rgba(140, 140, 160, 0.12);
          vertical-align: middle;
        }

        .term-table tr:hover {
          background: rgba(255, 255, 255, 0.02);
        }

        .badge-exalted {
          color: var(--success, #22c55e);
          font-weight: 700;
        }

        .badge-debilitated {
          color: var(--danger, #ef4444);
          font-weight: 700;
        }

        .badge-retro {
          color: var(--danger, #ef4444);
          font-weight: 700;
        }

        .badge-combust {
          color: #f97316;
          font-weight: 700;
        }

        .dasha-current-row {
          background: rgba(245, 158, 11, 0.08);
          font-weight: 700;
        }
      </style>

      <div class="terminal-container">
        <div class="terminal-output" id="outputArea">
          <div class="cmd-output cmd-system">
            ✨ <b>e-JATAKA Vedic Terminal Interface</b> (Phase 2A Active)<br>
            Type <code style="color: var(--primary, #f59e0b); font-weight: bold;">help</code> to view available commands.
          </div>
        </div>
        <div class="prompt-bar">
          <span class="prompt-symbol">❯</span>
          <input type="text" class="prompt-input" id="cmdInput" autofocus placeholder="Type a command (e.g. chart, planets, dasha, MD Ju, help)..." autocomplete="off" spellcheck="false">
        </div>
      </div>
    `;

    const input = shadow.getElementById("cmdInput");
    const output = shadow.getElementById("outputArea");

    if (!input || !output) return;

    // Command History & Enter Handling
    input.addEventListener("keydown", async (e) => {
      if (e.key === "Enter") {
        const rawCmd = input.value;
        const cmd = rawCmd.trim();
        if (cmd) {
          if (this.history.length === 0 || this.history[this.history.length - 1] !== cmd) {
            this.history.push(cmd);
          }
          this.historyIndex = -1;
          input.value = "";
          await this.executeCommand(cmd);
        }
      } else if (e.key === "ArrowUp") {
        if (this.history.length > 0 && this.historyIndex < this.history.length - 1) {
          e.preventDefault();
          this.historyIndex++;
          input.value = this.history[this.history.length - 1 - this.historyIndex];
          input.setSelectionRange(input.value.length, input.value.length);
        }
      } else if (e.key === "ArrowDown") {
        if (this.historyIndex > 0) {
          e.preventDefault();
          this.historyIndex--;
          input.value = this.history[this.history.length - 1 - this.historyIndex];
          input.setSelectionRange(input.value.length, input.value.length);
        } else if (this.historyIndex === 0) {
          e.preventDefault();
          this.historyIndex = -1;
          input.value = "";
        }
      }
    });

    this.addEventListener("click", () => input.focus());
  }

  focus() {
    const input = this.shadowRoot ? this.shadowRoot.getElementById("cmdInput") : null;
    if (input) input.focus();
  }

  appendOutput(content, type = "normal") {
    const shadow = this.shadowRoot;
    if (!shadow) return;
    const output = shadow.getElementById("outputArea");
    if (!output) return;

    const div = document.createElement("div");
    div.className = `cmd-output${type !== "normal" ? " cmd-" + type : ""}`;

    if (typeof content === "string") {
      if (content.includes("<") && content.includes(">")) {
        div.innerHTML = content;
      } else {
        div.innerHTML = content.replace(/\n/g, "<br>");
      }
    } else if (content instanceof HTMLElement) {
      div.appendChild(content);
    }

    output.appendChild(div);
    output.scrollTop = output.scrollHeight;
  }

  async executeCommand(cmd) {
    const shadow = this.shadowRoot;
    if (!shadow) return;
    const output = shadow.getElementById("outputArea");
    if (!output) return;

    // Echo command using safe text content
    const echoLine = document.createElement("div");
    echoLine.className = "cmd-echo";
    const symbolSpan = document.createElement("span");
    symbolSpan.className = "symbol";
    symbolSpan.textContent = "❯";
    const textSpan = document.createElement("span");
    textSpan.textContent = cmd;
    echoLine.appendChild(symbolSpan);
    echoLine.appendChild(textSpan);
    output.appendChild(echoLine);

    try {
      const response = await this.processCommand(cmd);
      if (response !== null && response !== undefined) {
        this.appendOutput(response);
      }
    } catch (err) {
      this.appendOutput(`❌ Error: ${this.escapeHtml(err.message)}`, "error");
    }

    output.scrollTop = output.scrollHeight;
  }

  escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  getNoChartMessage() {
    return `
      <div style="color: var(--text-muted, #94a3b8); padding: 4px 0;">
        ℹ️ <b>No active horoscope is currently loaded.</b><br>
        Please calculate or open a horoscope in the main e-JATAKA window first.
      </div>
    `;
  }

  renderChartSummary(calc) {
    const params = calc.params || {};
    const name = this.escapeHtml(params.name || "Jataka");
    const gender = this.escapeHtml(params.gender || "Unknown");
    const dateStr = this.escapeHtml(params.dateStr || "--");
    const timeStr = this.escapeHtml(params.timeStr || "--");
    const tzStr = params.tzOffset !== undefined ? `UTC${params.tzOffset >= 0 ? "+" : ""}${params.tzOffset}` : "--";
    const city = this.escapeHtml(params.cityName || "Default Location");
    const latStr = typeof params.lat === "number" ? `${params.lat.toFixed(3)}°N` : "--";
    const lonStr = typeof params.lon === "number" ? `${params.lon.toFixed(3)}°E` : "--";
    const jdStr = typeof calc.jd === "number" ? calc.jd.toFixed(5) : "--";

    // Lagna info
    const lagnaRasi = calc.lagnaRasi !== undefined && RASI_NAMES[calc.lagnaRasi] ? RASI_NAMES[calc.lagnaRasi] : { eng: "--", san: "--" };
    const lagnaDegStr = formatDegMin(calc.lagnaDeg);
    
    let lagnaNakStr = "--";
    if (typeof window.ejataka?.getNakshatraInfo === "function" && typeof calc.lagnaLong === "number") {
      try {
        const ln = window.ejataka.getNakshatraInfo(calc.lagnaLong);
        lagnaNakStr = `${this.escapeHtml(ln.name)} (Pada ${ln.pada}, Lord: ${this.escapeHtml(ln.lord)})`;
      } catch (_) {}
    }

    // Moon info
    let moonStr = "--";
    let moonNakStr = "--";
    if (Array.isArray(calc.planetsList)) {
      const moonP = calc.planetsList.find(p => p.name && p.name.toLowerCase() === "moon");
      if (moonP) {
        const moonRasi = RASI_NAMES[moonP.rasiIndex] || { eng: "--", san: "--" };
        moonStr = `${moonRasi.san} (${moonRasi.eng}) ${formatDegMin(moonP.degInRasi)}`;
        moonNakStr = `${this.escapeHtml(moonP.nakshatra || "--")} (Pada ${moonP.pada || "-"}, Lord: ${this.escapeHtml(moonP.nakLord || "-")})`;
      }
    }

    // Current Dasha info
    let dashaStr = "--";
    if (calc.dasha) {
      dashaStr = `${this.escapeHtml(calc.dasha.mahadasha || "-")} - ${this.escapeHtml(calc.dasha.antardasha || "-")} - ${this.escapeHtml(calc.dasha.pratyantardasha || "-")}`;
    }

    return `
      <div class="term-card">
        <div class="term-card-header">
          <span>🕉️ ACTIVE HOROSCOPE: ${name} (${gender})</span>
          <span style="font-size: 11px; font-weight: normal; color: var(--text-muted, #94a3b8);">JD: ${jdStr}</span>
        </div>
        <div class="term-grid">
          <div class="term-grid-item">
            <span class="label">Date & Time</span>
            <span class="val">${dateStr} ${timeStr} (${tzStr})</span>
          </div>
          <div class="term-grid-item">
            <span class="label">Location</span>
            <span class="val">${city} (${latStr}, ${lonStr})</span>
          </div>
          <div class="term-grid-item">
            <span class="label">🚩 Lagna (Ascendant)</span>
            <span class="val">${lagnaRasi.san} (${lagnaRasi.eng}) ${lagnaDegStr}</span>
          </div>
          <div class="term-grid-item">
            <span class="label">Lagna Nakshatra</span>
            <span class="val">${lagnaNakStr}</span>
          </div>
          <div class="term-grid-item">
            <span class="label">🌙 Chandra Rasi (Moon Sign)</span>
            <span class="val">${moonStr}</span>
          </div>
          <div class="term-grid-item">
            <span class="label">Janma Nakshatra (Birth Star)</span>
            <span class="val">${moonNakStr}</span>
          </div>
          <div class="term-grid-item" style="grid-column: 1 / -1;">
            <span class="label">🌟 Current Vimshottari Dasha</span>
            <span class="val" style="color: var(--primary, #f59e0b);">${dashaStr}</span>
          </div>
        </div>
      </div>
      <div style="font-size: 11.5px; color: var(--text-muted, #94a3b8); margin-top: 4px;">
        💡 Type <code>planets</code> for detailed planetary positions or <code>dasha</code> / <code>MD Ju</code> for Vimshottari periods.
      </div>
    `;
  }

  renderPlanetsTable(calc) {
    if (!Array.isArray(calc.planetsList) || calc.planetsList.length === 0) {
      return this.getNoChartMessage();
    }

    const rows = [];

    // 1. Prepend Lagna row
    if (typeof calc.lagnaLong === "number") {
      const lRasi = RASI_NAMES[calc.lagnaRasi] || { eng: "--", san: "--" };
      let lagnaNak = "--";
      if (typeof window.ejataka?.getNakshatraInfo === "function") {
        try {
          const ln = window.ejataka.getNakshatraInfo(calc.lagnaLong);
          lagnaNak = `${this.escapeHtml(ln.name)} - ${ln.pada}`;
        } catch (_) {}
      }
      rows.push(`
        <tr style="font-weight: 700; background: rgba(245, 158, 11, 0.05);">
          <td>🚩 Lagna (Asc)</td>
          <td><b>${lRasi.san}</b> (${lRasi.eng})</td>
          <td>${formatDegMin(calc.lagnaDeg)}</td>
          <td>${calc.lagnaLong.toFixed(2)}°</td>
          <td>${lagnaNak}</td>
          <td>Direct</td>
          <td><span style="color: var(--text-muted, #94a3b8);">-</span></td>
        </tr>
      `);
    }

    // 2. Planets rows
    calc.planetsList.forEach(p => {
      const pName = this.escapeHtml(p.name || "Unknown");
      const icon = PLANET_ICONS[p.name?.toLowerCase()] || "🪐";
      const rasi = RASI_NAMES[p.rasiIndex] || { eng: "--", san: "--" };
      const degStr = formatDegMin(p.degInRasi);
      const absLong = typeof p.longitude === "number" ? `${p.longitude.toFixed(2)}°` : "--";
      const nakStr = p.nakshatra ? `${this.escapeHtml(p.nakshatra)} - ${p.pada || "-"}` : "--";

      // Motion
      let motionHtml = "Direct";
      if (p.isNode) {
        motionHtml = `<span style="color: var(--text-muted, #94a3b8);">Retro (Node)</span>`;
      } else if (p.isRetro && p.isComb) {
        motionHtml = `<span class="badge-retro">Retro + Combust (RC)</span>`;
      } else if (p.isRetro) {
        motionHtml = `<span class="badge-retro">Retrograde (R)</span>`;
      } else if (p.isComb) {
        motionHtml = `<span class="badge-combust">Combust (C)</span>`;
      }

      // Dignity
      let dignityHtml = this.escapeHtml(p.dignity || "Neutral");
      if (p.dignity === "Exalted") {
        dignityHtml = `<span class="badge-exalted">Exalted</span>`;
      } else if (p.dignity === "Debilitated") {
        dignityHtml = `<span class="badge-debilitated">Debilitated</span>`;
      } else if (p.dignity === "Own") {
        dignityHtml = `<span style="color: var(--primary, #f59e0b); font-weight: 700;">Own Sign</span>`;
      }

      rows.push(`
        <tr>
          <td>${icon} <b>${pName}</b></td>
          <td>${rasi.san} (${rasi.eng})</td>
          <td>${degStr}</td>
          <td>${absLong}</td>
          <td>${nakStr}</td>
          <td>${motionHtml}</td>
          <td>${dignityHtml}</td>
        </tr>
      `);
    });

    return `
      <div style="margin: 4px 0;">
        <div style="font-weight: 700; color: var(--primary, #f59e0b); margin-bottom: 6px;">
          🪐 Planetary Positions &amp; Dignities (Lahiri Sidereal)
        </div>
        <table class="term-table">
          <thead>
            <tr>
              <th>Body</th>
              <th>Sign (Rasi)</th>
              <th>Deg in Sign</th>
              <th>Longitude</th>
              <th>Nakshatra-Pada</th>
              <th>Motion</th>
              <th>Dignity</th>
            </tr>
          </thead>
          <tbody>
            ${rows.join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  renderDashaDetails(calc) {
    if (!calc.dasha) {
      return this.getNoChartMessage();
    }

    const d = calc.dasha;
    const nakName = this.escapeHtml(d.nakshatra_name || "--");
    const nakPada = d.nakshatra_pada || "--";
    const maha = this.escapeHtml(d.mahadasha || "--");
    const antar = this.escapeHtml(d.antardasha || "--");
    const prat = this.escapeHtml(d.pratyantardasha || "--");
    const antarEnd = formatDateDisplay(d.antardasha_end_date);
    const mahaEnd = formatDateDisplay(d.mahadasha_end_date);

    // Calculate full 120-year tree safely (read-only)
    let fullDasha = null;
    let balanceText = "--";
    if (typeof window.ejataka?.calculateFullDashaStructure === "function" && typeof window.ejataka?.getNakshatraInfo === "function" && typeof calc.moonLong === "number") {
      try {
        const moonNak = window.ejataka.getNakshatraInfo(calc.moonLong);
        fullDasha = window.ejataka.calculateFullDashaStructure(moonNak, calc.birthMs);
        if (fullDasha?.balanceText) {
          balanceText = this.escapeHtml(fullDasha.balanceText);
        }
      } catch (_) {}
    }

    let scheduleTableHtml = "";
    if (fullDasha && Array.isArray(fullDasha.mahadashas)) {
      const scheduleRows = fullDasha.mahadashas.map(m => {
        const isCur = Boolean(m.isCurrent);
        const rowClass = isCur ? `class="dasha-current-row"` : "";
        const curMarker = isCur ? `<span style="color: var(--primary, #f59e0b); font-weight: 800;">▶ ACTIVE</span>` : "";
        const mLord = this.escapeHtml(m.lord);
        const mInfo = resolvePlanetToken(m.lord);
        const mIcon = mInfo ? mInfo.icon : "🪐";
        const mAbbr = mInfo ? mInfo.abbr : m.lord.slice(0, 2);
        const mDuration = `${m.actualYears ? m.actualYears.toFixed(1) : m.nominalYears} yrs`;
        const mStart = formatDateDisplay(m.startMs);
        const mEnd = formatDateDisplay(m.endMs);
        return `
          <tr ${rowClass}>
            <td>${mIcon} <b>${mLord}</b> (${mAbbr})</td>
            <td>${mStart}</td>
            <td>${mEnd}</td>
            <td>${mDuration}</td>
            <td>${curMarker}</td>
          </tr>
        `;
      }).join("");

      scheduleTableHtml = `
        <div style="margin-top: 10px;">
          <div style="font-size: 11.5px; font-weight: 700; color: var(--text-muted, #94a3b8); margin-bottom: 4px; text-transform: uppercase;">
            120-Year Mahadasha Schedule
          </div>
          <table class="term-table">
            <thead>
              <tr>
                <th>Mahadasha</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Duration</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${scheduleRows}
            </tbody>
          </table>
        </div>
      `;
    }

    return `
      <div class="term-card">
        <div class="term-card-header">
          <span>🌟 VIMSHOTTARI DASHA DETAILS</span>
          <span style="font-size: 11px; font-weight: normal; color: var(--text-muted, #94a3b8);">Star: <b>${nakName}</b> (${nakPada})</span>
        </div>
        <div class="term-grid">
          <div class="term-grid-item">
            <span class="label">Current Mahadasha</span>
            <span class="val" style="color: var(--primary, #f59e0b); font-size: 13px;">${maha}</span>
          </div>
          <div class="term-grid-item">
            <span class="label">Current Antardasha</span>
            <span class="val" style="color: var(--primary, #f59e0b); font-size: 13px;">${antar}</span>
          </div>
          <div class="term-grid-item">
            <span class="label">Current Pratyantardasha</span>
            <span class="val">${prat}</span>
          </div>
          <div class="term-grid-item">
            <span class="label">Antardasha Ends</span>
            <span class="val">${antarEnd}</span>
          </div>
          <div class="term-grid-item">
            <span class="label">Mahadasha Ends</span>
            <span class="val">${mahaEnd}</span>
          </div>
          <div class="term-grid-item">
            <span class="label">Dasha Balance at Birth</span>
            <span class="val">${balanceText}</span>
          </div>
        </div>
        ${scheduleTableHtml}
      </div>
      <div style="font-size: 11.5px; color: var(--text-muted, #94a3b8); margin-top: 4px;">
        💡 Query hierarchical periods: <code>MD Ju</code>, <code>MD Ju - AD Sa</code>, or <code>MD Ju - AD Sa - PD Me</code>.
      </div>
    `;
  }

  executeDashaQuery(query, calc) {
    const { mdPlanet, adPlanet, pdPlanet } = query;

    // Retrieve Dasha tree safely using existing engine
    let dashaTree = null;
    if (typeof window.ejataka?.calculateFullDashaStructure === "function" && typeof window.ejataka?.getNakshatraInfo === "function" && typeof calc.moonLong === "number") {
      try {
        const moonNak = window.ejataka.getNakshatraInfo(calc.moonLong);
        dashaTree = window.ejataka.calculateFullDashaStructure(moonNak, calc.birthMs);
      } catch (err) {
        return `<div style="color: var(--danger, #ef4444);">❌ Calculation Error: ${this.escapeHtml(err.message)}</div>`;
      }
    }

    if (!dashaTree || !Array.isArray(dashaTree.mahadashas)) {
      return `<div style="color: var(--danger, #ef4444);">❌ Dasha calculation data structure unavailable.</div>`;
    }

    // Find requested Mahadasha
    const mdObj = dashaTree.mahadashas.find(m => m.lord.toLowerCase() === mdPlanet.name.toLowerCase());
    if (!mdObj) {
      return `<div style="color: var(--danger, #ef4444);">❌ Mahadasha for ${this.escapeHtml(mdPlanet.name)} (${this.escapeHtml(mdPlanet.abbr)}) not found in active cycle.</div>`;
    }

    const mdYears = mdObj.actualYears ? mdObj.actualYears.toFixed(2) : mdObj.nominalYears;
    const mdStart = formatDateDisplay(mdObj.startMs);
    const mdEnd = formatDateDisplay(mdObj.endMs);
    const mdActiveBadge = mdObj.isCurrent
      ? `<span style="color: var(--primary, #f59e0b); font-weight: 800; margin-left: 6px;">▶ ACTIVE MAHADASHA</span>`
      : "";

    // ─────────────────────────────────────────────────────────────────────────────
    // LEVEL A: 'MD <Planet>' (e.g. MD Ju)
    // ─────────────────────────────────────────────────────────────────────────────
    if (!adPlanet) {
      const adRows = (mdObj.antardashas || []).map(ad => {
        const isCur = Boolean(ad.isCurrent);
        const rowClass = isCur ? `class="dasha-current-row"` : "";
        const curMarker = isCur ? `<span style="color: var(--primary, #f59e0b); font-weight: 800;">▶ ACTIVE</span>` : "";
        const adInfo = resolvePlanetToken(ad.lord) || { abbr: ad.lord.slice(0, 2), icon: "🪐" };
        const adLord = this.escapeHtml(ad.lord);
        const adStart = formatDateDisplay(ad.startMs);
        const adEnd = formatDateDisplay(ad.endMs);
        const adYears = `${ad.years.toFixed(2)} yrs`;

        return `
          <tr ${rowClass}>
            <td>${adInfo.icon} <b>AD ${adInfo.abbr}</b> (${adLord})</td>
            <td>${adStart}</td>
            <td>${adEnd}</td>
            <td>${adYears}</td>
            <td>${curMarker}</td>
          </tr>
        `;
      }).join("");

      return `
        <div class="term-card">
          <div class="term-card-header">
            <span>${mdPlanet.icon} VIMSHOTTARI MAHADASHA: ${this.escapeHtml(mdPlanet.name)} (${this.escapeHtml(mdPlanet.abbr)})</span>
            ${mdActiveBadge}
          </div>
          <div class="term-grid" style="margin-bottom: 12px;">
            <div class="term-grid-item">
              <span class="label">Mahadasha Start Date</span>
              <span class="val">${mdStart}</span>
            </div>
            <div class="term-grid-item">
              <span class="label">Mahadasha End Date</span>
              <span class="val">${mdEnd}</span>
            </div>
            <div class="term-grid-item">
              <span class="label">Duration</span>
              <span class="val">${mdYears} years</span>
            </div>
          </div>

          <div style="font-size: 11.5px; font-weight: 700; color: var(--text-muted, #94a3b8); margin-bottom: 4px; text-transform: uppercase;">
            Antardashas within ${this.escapeHtml(mdPlanet.name)} Mahadasha (${(mdObj.antardashas || []).length} Periods)
          </div>
          <table class="term-table">
            <thead>
              <tr>
                <th>Antardasha</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Duration</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${adRows}
            </tbody>
          </table>
        </div>
        <div style="font-size: 11.5px; color: var(--text-muted, #94a3b8); margin-top: 4px;">
          💡 Query a specific Antardasha: <code>MD ${this.escapeHtml(mdPlanet.abbr)} - AD &lt;Planet&gt;</code> (e.g. <code>MD ${this.escapeHtml(mdPlanet.abbr)} - AD Sa</code>)
        </div>
      `;
    }

    // Find requested Antardasha
    const adObj = (mdObj.antardashas || []).find(a => a.lord.toLowerCase() === adPlanet.name.toLowerCase());
    if (!adObj) {
      return `<div style="color: var(--danger, #ef4444);">❌ Antardasha of ${this.escapeHtml(adPlanet.name)} (${this.escapeHtml(adPlanet.abbr)}) not found within ${this.escapeHtml(mdPlanet.name)} Mahadasha (may have elapsed prior to birth).</div>`;
    }

    const adStart = formatDateDisplay(adObj.startMs);
    const adEnd = formatDateDisplay(adObj.endMs);
    const adYears = `${adObj.years.toFixed(2)} years`;
    const adActiveBadge = adObj.isCurrent
      ? `<span style="color: var(--primary, #f59e0b); font-weight: 800; margin-left: 6px;">▶ ACTIVE ANTARDASHA</span>`
      : "";

    // ─────────────────────────────────────────────────────────────────────────────
    // LEVEL B: 'MD <Planet> - AD <Planet>' (e.g. MD Ju - AD Sa)
    // ─────────────────────────────────────────────────────────────────────────────
    if (!pdPlanet) {
      const pdRows = (adObj.pratyantardashas || []).map(pd => {
        const isCur = Boolean(pd.isCurrent);
        const rowClass = isCur ? `class="dasha-current-row"` : "";
        const curMarker = isCur ? `<span style="color: var(--primary, #f59e0b); font-weight: 800;">▶ ACTIVE</span>` : "";
        const pdInfo = resolvePlanetToken(pd.lord) || { abbr: pd.lord.slice(0, 2), icon: "🪐" };
        const pdLord = this.escapeHtml(pd.lord);
        const pdStart = formatDateDisplay(pd.startMs);
        const pdEnd = formatDateDisplay(pd.endMs);
        const pdDays = `${(pd.years * 365.25).toFixed(1)} days`;

        return `
          <tr ${rowClass}>
            <td>${pdInfo.icon} <b>PD ${pdInfo.abbr}</b> (${pdLord})</td>
            <td>${pdStart}</td>
            <td>${pdEnd}</td>
            <td>${pdDays}</td>
            <td>${curMarker}</td>
          </tr>
        `;
      }).join("");

      return `
        <div class="term-card">
          <div class="term-hierarchy-badge">
            <span>MD ${this.escapeHtml(mdPlanet.abbr)} (${this.escapeHtml(mdPlanet.name)})</span>
            <span class="arrow">➔</span>
            <span>AD ${this.escapeHtml(adPlanet.abbr)} (${this.escapeHtml(adPlanet.name)})</span>
          </div>

          <div class="term-card-header">
            <span>${adPlanet.icon} SELECTED ANTARDASHA: ${this.escapeHtml(adPlanet.name)} (${this.escapeHtml(adPlanet.abbr)})</span>
            ${adActiveBadge}
          </div>

          <div class="term-grid" style="margin-bottom: 12px;">
            <div class="term-grid-item">
              <span class="label">Parent Mahadasha</span>
              <span class="val">${this.escapeHtml(mdPlanet.name)} (${mdStart} – ${mdEnd})</span>
            </div>
            <div class="term-grid-item">
              <span class="label">Antardasha Start Date</span>
              <span class="val">${adStart}</span>
            </div>
            <div class="term-grid-item">
              <span class="label">Antardasha End Date</span>
              <span class="val">${adEnd}</span>
            </div>
            <div class="term-grid-item">
              <span class="label">Duration</span>
              <span class="val">${adYears}</span>
            </div>
          </div>

          <div style="font-size: 11.5px; font-weight: 700; color: var(--text-muted, #94a3b8); margin-bottom: 4px; text-transform: uppercase;">
            Pratyantardashas within ${this.escapeHtml(adPlanet.name)} Antardasha (9 Sub-Periods)
          </div>
          <table class="term-table">
            <thead>
              <tr>
                <th>Pratyantardasha</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Duration</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${pdRows}
            </tbody>
          </table>
        </div>
        <div style="font-size: 11.5px; color: var(--text-muted, #94a3b8); margin-top: 4px;">
          💡 Query a specific Pratyantardasha: <code>MD ${this.escapeHtml(mdPlanet.abbr)} - AD ${this.escapeHtml(adPlanet.abbr)} - PD &lt;Planet&gt;</code> (e.g. <code>MD ${this.escapeHtml(mdPlanet.abbr)} - AD ${this.escapeHtml(adPlanet.abbr)} - PD Me</code>)
        </div>
      `;
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // LEVEL C: 'MD <Planet> - AD <Planet> - PD <Planet>' (e.g. MD Ju - AD Sa - PD Me)
    // ─────────────────────────────────────────────────────────────────────────────
    const pdObj = (adObj.pratyantardashas || []).find(p => p.lord.toLowerCase() === pdPlanet.name.toLowerCase());
    if (!pdObj) {
      return `<div style="color: var(--danger, #ef4444);">❌ Pratyantardasha of ${this.escapeHtml(pdPlanet.name)} (${this.escapeHtml(pdPlanet.abbr)}) not found within ${this.escapeHtml(adPlanet.name)} Antardasha.</div>`;
    }

    const pdStart = formatDateDisplay(pdObj.startMs);
    const pdEnd = formatDateDisplay(pdObj.endMs);
    const pdDays = `${(pdObj.years * 365.25).toFixed(1)} days`;
    const pdActiveBadge = pdObj.isCurrent
      ? `<span style="color: var(--primary, #f59e0b); font-weight: 800; margin-left: 6px;">▶ ACTIVE PRATYANTARDASHA</span>`
      : "";

    // Boundary check verification
    const isConsistent = pdObj.startMs >= adObj.startMs - 1000 && pdObj.endMs <= adObj.endMs + 1000;

    return `
      <div class="term-card">
        <div class="term-hierarchy-badge">
          <span>MD ${this.escapeHtml(mdPlanet.abbr)} (${this.escapeHtml(mdPlanet.name)})</span>
          <span class="arrow">➔</span>
          <span>AD ${this.escapeHtml(adPlanet.abbr)} (${this.escapeHtml(adPlanet.name)})</span>
          <span class="arrow">➔</span>
          <span style="color: var(--primary, #f59e0b);">PD ${this.escapeHtml(pdPlanet.abbr)} (${this.escapeHtml(pdPlanet.name)})</span>
        </div>

        <div class="term-card-header">
          <span>${pdPlanet.icon} SELECTED PRATYANTARDASHA: ${this.escapeHtml(pdPlanet.name)} (${this.escapeHtml(pdPlanet.abbr)})</span>
          ${pdActiveBadge}
        </div>

        <div class="term-grid">
          <div class="term-grid-item">
            <span class="label">Pratyantardasha Start Date</span>
            <span class="val" style="color: var(--primary, #f59e0b);">${pdStart}</span>
          </div>
          <div class="term-grid-item">
            <span class="label">Pratyantardasha End Date</span>
            <span class="val" style="color: var(--primary, #f59e0b);">${pdEnd}</span>
          </div>
          <div class="term-grid-item">
            <span class="label">Duration</span>
            <span class="val">${pdDays} (${pdObj.years.toFixed(3)} yrs)</span>
          </div>
          <div class="term-grid-item">
            <span class="label">Parent Antardasha</span>
            <span class="val">${this.escapeHtml(adPlanet.name)} (${adStart} – ${adEnd})</span>
          </div>
          <div class="term-grid-item" style="grid-column: 1 / -1;">
            <span class="label">Parent Mahadasha</span>
            <span class="val">${this.escapeHtml(mdPlanet.name)} (${mdStart} – ${mdEnd})</span>
          </div>
        </div>

        <div style="margin-top: 10px; padding: 6px 10px; background: rgba(34, 197, 94, 0.08); border-left: 3px solid var(--success, #22c55e); border-radius: 4px; font-size: 11.5px; color: var(--text-muted, #94a3b8);">
          ${isConsistent ? "✓ Period boundaries verified within parent Antardasha and Mahadasha." : "⚠️ Boundary note: Period computed via nominal balance."}
        </div>
      </div>
    `;
  }

  parseDashaQuery(cmdStr) {
    const clean = cmdStr.trim();
    // Match tokens: MD <planet> [- AD <planet>] [- PD <planet>]
    // Supports hyphens, slashes, colons, arrows, or spaces
    const regex = /^md\s*[:=\s]\s*([a-zA-Z]+)(?:\s*(?:-|\/|>|➔)?\s*ad\s*[:=\s]\s*([a-zA-Z]+))?(?:\s*(?:-|\/|>|➔)?\s*pd\s*[:=\s]\s*([a-zA-Z]+))?$/i;
    const match = clean.match(regex);

    if (!match) {
      if (/^md\s*$/i.test(clean)) {
        return { error: "Please specify a planet abbreviation for Mahadasha. Examples: <code>MD Ju</code>, <code>MD Ju - AD Sa</code>, <code>MD Ju - AD Sa - PD Me</code>." };
      }
      if (/pd\s*[:=\s]/i.test(clean) && !/ad\s*[:=\s]/i.test(clean)) {
        return { error: "Invalid command structure. Antardasha (AD) must precede Pratyantardasha (PD). Example: <code>MD Ju - AD Sa - PD Me</code>." };
      }
      return { error: "Invalid syntax. Expected format:<br>• <code>MD &lt;Planet&gt;</code> (e.g. <code>MD Ju</code>)<br>• <code>MD &lt;Planet&gt; - AD &lt;Planet&gt;</code> (e.g. <code>MD Ju - AD Sa</code>)<br>• <code>MD &lt;Planet&gt; - AD &lt;Planet&gt; - PD &lt;Planet&gt;</code> (e.g. <code>MD Ju - AD Sa - PD Me</code>)" };
    }

    const rawMD = match[1];
    const rawAD = match[2] || null;
    const rawPD = match[3] || null;

    const mdPlanet = resolvePlanetToken(rawMD);
    if (!mdPlanet) {
      return { error: `Invalid planet abbreviation for Mahadasha: '<b>${this.escapeHtml(rawMD)}</b>'. Valid abbreviations: <b>Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke</b>.` };
    }

    let adPlanet = null;
    if (rawAD) {
      adPlanet = resolvePlanetToken(rawAD);
      if (!adPlanet) {
        return { error: `Invalid planet abbreviation for Antardasha: '<b>${this.escapeHtml(rawAD)}</b>'. Valid abbreviations: <b>Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke</b>.` };
      }
    }

    let pdPlanet = null;
    if (rawPD) {
      pdPlanet = resolvePlanetToken(rawPD);
      if (!pdPlanet) {
        return { error: `Invalid planet abbreviation for Pratyantardasha: '<b>${this.escapeHtml(rawPD)}</b>'. Valid abbreviations: <b>Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke</b>.` };
      }
    }

    return { mdPlanet, adPlanet, pdPlanet };
  }

  async processCommand(rawCmd) {
    const trimmed = rawCmd.trim();
    const parts = trimmed.split(/\s+/);
    const action = parts[0].toLowerCase();
    const args = parts.slice(1);

    // ─────────────────────────────────────────────────────────────────────────
    // Hierarchical Vimshottari Dasha Query (MD <P> [- AD <P>] [- PD <P>])
    // ─────────────────────────────────────────────────────────────────────────
    if (/^md\b/i.test(trimmed)) {
      const calc = typeof window.ejataka?.getCurrentCalculation === "function"
        ? window.ejataka.getCurrentCalculation()
        : null;
      if (!calc) {
        return this.getNoChartMessage();
      }

      const query = this.parseDashaQuery(trimmed);
      if (query.error) {
        return `<div style="color: var(--danger, #ef4444);">${query.error}</div>`;
      }

      return this.executeDashaQuery(query, calc);
    }

    switch (action) {
      case "help":
        return `
          <div style="font-family: inherit;">
            <div style="color: var(--primary, #f59e0b); font-weight: 700; margin-bottom: 6px;">
              📖 e-JATAKA Terminal Console (Vimshottari Dasha Suite)
            </div>
            <div style="color: var(--text-muted, #94a3b8); margin-bottom: 8px;">
              Available Commands:
            </div>
            <table class="help-table">
              <tr>
                <td class="help-cmd">chart</td>
                <td>Display the currently active horoscope summary and birth details (read-only).</td>
              </tr>
              <tr>
                <td class="help-cmd">planets</td>
                <td>Display all 9 planetary positions, signs, Nakshatras, motion, and dignities.</td>
              </tr>
              <tr>
                <td class="help-cmd">dasha</td>
                <td>Display current Vimshottari Mahadasha, Antardasha, and 120-year schedule.</td>
              </tr>
              <tr>
                <td class="help-cmd">MD &lt;Planet&gt;</td>
                <td>Query Mahadasha dates and its complete Antardasha table (e.g. <code>MD Ju</code>).</td>
              </tr>
              <tr>
                <td class="help-cmd">MD &lt;P&gt; - AD &lt;P&gt;</td>
                <td>Query specific Antardasha dates and its Pratyantardashas (e.g. <code>MD Ju - AD Sa</code>).</td>
              </tr>
              <tr>
                <td class="help-cmd">MD &lt;P&gt; - AD &lt;P&gt; - PD &lt;P&gt;</td>
                <td>Query specific Pratyantardasha start and end dates (e.g. <code>MD Ju - AD Sa - PD Me</code>).</td>
              </tr>
              <tr>
                <td class="help-cmd">help</td>
                <td>Display this help message and command syntax.</td>
              </tr>
              <tr>
                <td class="help-cmd">clear</td>
                <td>Clear the terminal output screen (alias: <code>cls</code>).</td>
              </tr>
            </table>

            <div style="margin-top: 8px; font-size: 11.5px; color: var(--text-muted, #94a3b8);">
              <b>Planet Abbreviations:</b> <code>Su</code> (Sun), <code>Mo</code> (Moon), <code>Ma</code> (Mars), <code>Me</code> (Mercury), <code>Ju</code> (Jupiter), <code>Ve</code> (Venus), <code>Sa</code> (Saturn), <code>Ra</code> (Rahu), <code>Ke</code> (Ketu).
            </div>

            <div style="margin-top: 10px; padding: 8px 10px; border-left: 3px solid var(--info, #0284c7); background: rgba(2, 132, 199, 0.08); border-radius: 4px; font-size: 12px; color: var(--text-muted, #94a3b8);">
              ℹ️ <b>Upcoming Phase 2B Commands:</b><br>
              Calculation commands (<code>panchang</code>, <code>sunrise</code>, <code>tithi</code>, <code>yogas</code>, <code>bhava</code>, <code>ashtakavarga</code>, etc.) will be enabled in Phase 2B.
            </div>
          </div>
        `;

      case "clear":
      case "cls": {
        const shadow = this.shadowRoot;
        if (shadow) {
          const out = shadow.getElementById("outputArea");
          if (out) out.innerHTML = "";
        }
        return null;
      }

      case "chart":
      case "kundali":
      case "horoscope":
      case "rasi": {
        const calc = typeof window.ejataka?.getCurrentCalculation === "function"
          ? window.ejataka.getCurrentCalculation()
          : null;
        if (!calc) {
          return this.getNoChartMessage();
        }
        return this.renderChartSummary(calc);
      }

      case "planets": {
        const calc = typeof window.ejataka?.getCurrentCalculation === "function"
          ? window.ejataka.getCurrentCalculation()
          : null;
        if (!calc) {
          return this.getNoChartMessage();
        }
        return this.renderPlanetsTable(calc);
      }

      case "dasha": {
        const calc = typeof window.ejataka?.getCurrentCalculation === "function"
          ? window.ejataka.getCurrentCalculation()
          : null;
        if (!calc) {
          return this.getNoChartMessage();
        }
        return this.renderDashaDetails(calc);
      }

      // Recognized future astrology commands (Phase 2B preview notice)
      case "panchang":
      case "panchanga":
      case "sunrise":
      case "sunset":
      case "tithi":
      case "yogas":
      case "yoga":
      case "bhava":
      case "navamsa":
      case "navamsha":
      case "varga":
      case "ashtakavarga":
      case "sav":
      case "drishti":
      case "karakas":
      case "shadbala":
      case "cities":
      case "load":
        return `
          <div style="color: var(--text-muted, #94a3b8);">
            ⚠️ The command <code style="color: var(--primary, #f59e0b); font-weight: 700;">${this.escapeHtml(action)}</code> is recognized.<br>
            It will be activated in Phase 2B.<br>
            Currently enabled commands: <code>chart</code>, <code>planets</code>, <code>dasha</code>, <code>MD &lt;Planet&gt;</code>, <code>help</code>, <code>clear</code>.
          </div>
        `;

      default:
        return `
          <div style="color: var(--danger, #ef4444);">
            Unknown command: <code>${this.escapeHtml(action)}</code>. Type <code>help</code> for available commands.
          </div>
        `;
    }
  }
}

// Guarded Custom Element Registration
if (!customElements.get("live-terminal")) {
  customElements.define("live-terminal", LiveTerminal);
}

export { LiveTerminal };
