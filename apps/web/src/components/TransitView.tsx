import { useState, useMemo } from "react";
import {
  type JatakaCalculationResult,
  computeTransitChart,
} from "../lib/jataka";
import SouthIndianKundali, { type ChartDropdownOption } from "./SouthIndianKundali";
import {
  PLANETS_LIST,
  type PlanetId,
  calculateTransitTableData,
  calculateDoubleTransit,
  calculateDashaSupport,
  type TransitRowData,
} from "../lib/gochara";
import { logger } from "../lib/logger";
import "../styles/transitView.css";

interface TransitViewProps {
  natalResult: JatakaCalculationResult;
  latitude: number;
  longitude: number;
  placeName: string;
}

const TRANSIT_CHART_OPTIONS: ChartDropdownOption[] = [
  { key: "transit", name: "Transit", code: "T1" },
  { key: "natal", name: "Natal", code: "D1" },
];

function formatLocalISODate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function TransitView({
  natalResult,
  latitude,
  longitude,
  placeName,
}: TransitViewProps) {
  // Current transit date state (defaults to today)
  const [transitDateStr, setTransitDateStr] = useState<string>(() => formatLocalISODate(new Date()));

  // Active chart view mode: "transit" (T1) by default or "natal" (D1)
  const [chartViewMode, setChartViewMode] = useState<"transit" | "natal">("transit");
  const [showChartDegrees, setShowChartDegrees] = useState(true);

  // Active planet tab in Gochara Phala
  const [activePlanetId, setActivePlanetId] = useState<PlanetId>("Sun");

  // Section collapse states
  const [isResultsCollapsed, setIsResultsCollapsed] = useState(false);
  const [isDoubleTransitCollapsed, setIsDoubleTransitCollapsed] = useState(false);
  const [isDashaSupportCollapsed, setIsDashaSupportCollapsed] = useState(false);

  // Parse date into a Date object using the current real system time
  const transitDateObj = useMemo(() => {
    const now = new Date();
    try {
      const [year, month, day] = transitDateStr.split("-").map(Number);
      if (year && month && day) {
        return new Date(
          year,
          month - 1,
          day,
          now.getHours(),
          now.getMinutes(),
          now.getSeconds(),
          now.getMilliseconds()
        );
      }
    } catch {
      // Fallback
    }
    return now;
  }, [transitDateStr]);

  // Compute transit chart locally using the Swiss Ephemeris engine
  const transitData = useMemo(() => {
    return computeTransitChart({
      date: transitDateObj,
      latitude,
      longitude,
      ayanamsha: natalResult.ayanamshaMode,
    });
  }, [transitDateObj, latitude, longitude, natalResult.ayanamshaMode]);

  // Calculate table rows and special alerts
  const { rows: transitRows, alerts } = useMemo(() => {
    return calculateTransitTableData({
      natalResult,
      transitPlanets: transitData.planets,
    });
  }, [natalResult, transitData.planets]);

  // Double transit (Marriage Yoga) analysis
  const doubleTransitRows = useMemo(() => {
    return calculateDoubleTransit({
      natalResult,
      transitPlanets: transitData.planets,
    });
  }, [natalResult, transitData.planets]);

  // Dasha support analysis at transit date
  const dashaSupport = useMemo(() => {
    return calculateDashaSupport({
      natalResult,
      transitDate: transitDateObj,
    });
  }, [natalResult, transitDateObj]);

  // Currently selected planet data
  const selectedPlanetRow: TransitRowData | undefined = useMemo(() => {
    return transitRows.find((r) => r.planetId === activePlanetId) || transitRows[0];
  }, [transitRows, activePlanetId]);

  const handleStepDate = (days: number) => {
    try {
      const [year, month, day] = transitDateStr.split("-").map(Number);
      if (year && month && day) {
        const d = new Date(year, month - 1, day, 12, 0, 0);
        d.setDate(d.getDate() + days);
        const nextDate = formatLocalISODate(d);
        setTransitDateStr(nextDate);
        logger.activity("Transit", `Navigated transit date ${days > 0 ? "+" : ""}${days} day(s) to ${nextDate}`);
      }
    } catch {
      // Fallback
    }
  };

  const handleResetToNow = () => {
    const now = new Date();
    const todayStr = formatLocalISODate(now);
    setTransitDateStr(todayStr);
    logger.activity("Transit", `Reset transit date to today (${todayStr})`);
  };

  return (
    <div className="transit-view-wrapper" aria-label="Gochara Transit Analysis">
      {/* Top Transit Title Card (Scrolls normally) */}
      <div className="transit-header-card">
        <div className="transit-title-group">
          <h2>
            <span>🪐</span> Gochara (Transit)
          </h2>
          <span className="transit-place-tag">
            📍 {placeName} ({latitude.toFixed(2)}°, {longitude.toFixed(2)}°)
          </span>
        </div>
      </div>

      {/* Sticky Controller: Date with < and > buttons, and Today button */}
      <div className="transit-sticky-controls-bar">
        <div className="transit-inputs-group">
          <div className="transit-date-navigator">
            <button
              type="button"
              className="transit-step-btn"
              onClick={() => handleStepDate(-1)}
              title="Previous Day (&lt;)"
              aria-label="Previous Day"
            >
              &lt;
            </button>

            <div className="transit-input-pill">
              <input
                id="transit-date-input"
                type="date"
                className="transit-date-input"
                value={transitDateStr}
                onChange={(e) => setTransitDateStr(e.target.value)}
                title="Select Transit Date"
                aria-label="Transit Date"
              />
            </div>

            <button
              type="button"
              className="transit-step-btn"
              onClick={() => handleStepDate(1)}
              title="Next Day (&gt;)"
              aria-label="Next Day"
            >
              &gt;
            </button>
          </div>

          <button
            type="button"
            className="transit-now-btn"
            onClick={handleResetToNow}
            title="Reset to today"
          >
            Today
          </button>
        </div>
      </div>

      {/* Top Grid: Single Chart with Gear Switcher + Special Alerts */}
      <div className="transit-top-grid">
        {/* Single Chart Card (Space-saving toggle between Transit T1 and Natal D1) */}
        <div className="jataka-card transit-chart-container">
          <div className="transit-chart-header">
            <span className="transit-chart-title">
              {chartViewMode === "transit" ? "🪐 Transit Chart" : "📜 Natal Chart"}
            </span>
            <label className="checkbox-toggle" style={{ fontSize: "0.85rem" }}>
              <input
                type="checkbox"
                checked={showChartDegrees}
                onChange={(e) => setShowChartDegrees(e.target.checked)}
              />
              <span>Degrees</span>
            </label>
          </div>

          <SouthIndianKundali
            title={chartViewMode === "transit" ? `Transit Chart (T1 on ${transitDateStr})` : "Birth Chart (D1)"}
            divisionLabel={chartViewMode === "transit" ? "T1" : "D1"}
            centerTitle={chartViewMode === "transit" ? "Transit Chart" : "Birth Chart"}
            rasiMap={chartViewMode === "transit" ? transitData.t1RasiMap : natalResult.d1RasiMap}
            ascendantRasiIndex={
              chartViewMode === "transit"
                ? transitData.ascendant.rasiIndex
                : natalResult.ascendant.rasiIndex
            }
            showDegrees={showChartDegrees}
            dropdownOptions={TRANSIT_CHART_OPTIONS}
            selectedDropdownKey={chartViewMode}
            onSelectDropdownOption={(key) => setChartViewMode(key as "transit" | "natal")}
            gearTitle="Switch Transit (T1) / Natal (D1)"
          />

          <span className="transit-chart-hint" style={{ textAlign: "center", marginTop: "4px" }}>
            Click the gear icon ⚙️ inside the center of the chart to switch between Transit (T1) and Natal (D1).
          </span>
        </div>

        {/* Special Transit Alerts Stack */}
        <div className="transit-alerts-stack">
          {alerts.length > 0 ? (
            alerts.map((alert, idx) => (
              <div
                key={idx}
                className={`transit-alert-card ${alert.isPositive ? "alert-positive" : "alert-warning"}`}
                role="status"
              >
                <span className="transit-alert-icon" aria-hidden="true">
                  {alert.isPositive ? "✨" : "⚠️"}
                </span>
                <div className="transit-alert-content">
                  <h4>{alert.title}</h4>
                  <p>{alert.message}</p>
                </div>
              </div>
            ))
          ) : (
            <div className="transit-alert-card alert-positive" role="status">
              <span className="transit-alert-icon" aria-hidden="true">
                🛡️
              </span>
              <div className="transit-alert-content">
                <h4>No Major Saturn Afflictions</h4>
                <p>
                  Saturn is currently in a neutral house from your natal Moon sign. No Sade Sati or Ashtama Shani is active.
                </p>
              </div>
            </div>
          )}

          {/* Quick Transit Summary Card */}
          <div className="jataka-card" style={{ padding: "16px 20px" }}>
            <h4 style={{ margin: "0 0 10px 0", fontSize: "0.95rem", fontWeight: 700, color: "var(--jk-text-primary)" }}>
              Janma Rashi &amp; Lagna Reference
            </h4>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "0.88rem" }}>
              <div>
                <span style={{ color: "var(--jk-text-muted)", display: "block", fontSize: "0.78rem" }}>NATAL LAGNA (1H)</span>
                <strong>{natalResult.ascendant.rasiName} ({Math.floor(natalResult.ascendant.degInRasi)}°)</strong>
              </div>
              <div>
                <span style={{ color: "var(--jk-text-muted)", display: "block", fontSize: "0.78rem" }}>JANMA RASHI (MOON)</span>
                <strong>{natalResult.moonPosition.rasiName} ({Math.floor(natalResult.moonPosition.degInRasi)}°)</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 1: Gochara Phala (Transit Results) */}
      <div className="jataka-card">
        <div
          className="transit-section-header"
          onClick={() => setIsResultsCollapsed(!isResultsCollapsed)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setIsResultsCollapsed(!isResultsCollapsed);
            }
          }}
          aria-expanded={!isResultsCollapsed}
        >
          <div className="transit-section-title-wrap">
            <span className="transit-section-icon" aria-hidden="true">🪐</span>
            <h2 className="transit-section-title">Transit Results</h2>
          </div>
          <button
            type="button"
            className="transit-collapse-btn"
            aria-label={isResultsCollapsed ? "Expand Section" : "Collapse Section"}
            onClick={(e) => {
              e.stopPropagation();
              setIsResultsCollapsed(!isResultsCollapsed);
            }}
          >
            {isResultsCollapsed ? "▼" : "▲"}
          </button>
        </div>

        {!isResultsCollapsed && (
          <div className="transit-section-body">
            {/* Planet Selection Chips (Compact Sanskrit Abbreviations for Mobile) */}
            <div className="transit-planet-selector" role="tablist">
              {PLANETS_LIST.map((pId) => {
                const isActive = activePlanetId === pId;
                const row = transitRows.find((r) => r.planetId === pId);
                return (
                  <button
                    key={pId}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`transit-planet-chip ${isActive ? "active" : ""}`}
                    onClick={() => setActivePlanetId(pId)}
                    title={row?.sanskrit}
                  >
                    <span>{row?.abbr}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Planet Detailed Highlight Box */}
            {selectedPlanetRow && (
              <>
                <div className="active-planet-details-card">
                  <div className="planet-detail-row">
                    <span className="planet-detail-label">Planet:</span>
                    <span className="planet-detail-value">{selectedPlanetRow.sanskrit}</span>
                  </div>

                  <div className="planet-detail-row">
                    <span className="planet-detail-label">Lordship:</span>
                    <span className="planet-detail-value">{selectedPlanetRow.lordship}</span>
                  </div>

                  <div className="planet-detail-row">
                    <span className="planet-detail-label">From Lagna:</span>
                    <span className="planet-detail-value">{selectedPlanetRow.natalPos}</span>
                  </div>

                  <div className="planet-detail-row">
                    <span className="planet-detail-label">From Rashi:</span>
                    <span className="planet-detail-value">{selectedPlanetRow.transitPos}</span>
                  </div>

                  <div className="planet-detail-row">
                    <span className="planet-detail-label">BAV Bindus:</span>
                    <span className="planet-detail-value">
                      {selectedPlanetRow.bavBindus !== "-" ? (
                        <span
                          className={`bav-chip ${Number(selectedPlanetRow.bavBindus) >= 5
                            ? "bav-high"
                            : Number(selectedPlanetRow.bavBindus) <= 3
                              ? "bav-low"
                              : "bav-med"
                            }`}
                        >
                          {selectedPlanetRow.bavBindus}
                        </span>
                      ) : (
                        "-"
                      )}
                    </span>
                  </div>

                  <div className="planet-detail-row">
                    <span className="planet-detail-label">Transit Status:</span>
                    <span
                      className={`planet-detail-value ${selectedPlanetRow.vedha.hasVedha && !selectedPlanetRow.vedha.isVama
                        ? "status-obstructed"
                        : selectedPlanetRow.status === "Shubham"
                          ? "status-shubham"
                          : "status-ashubham"
                        }`}
                    >
                      {selectedPlanetRow.vedha.hasVedha ? (
                        <>
                          <s style={{ opacity: 0.7 }}>{selectedPlanetRow.status}</s>{" "}
                          <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                            ({selectedPlanetRow.vedha.isVama ? "Neutralized" : "Obstructed"})
                          </span>
                        </>
                      ) : (
                        selectedPlanetRow.status
                      )}
                    </span>
                  </div>

                  <div className="planet-detail-row">
                    <span className="planet-detail-label">Vedha:</span>
                    <span
                      className="planet-detail-value"
                      style={{
                        fontSize: "0.95rem",
                        fontWeight: 600,
                        color: selectedPlanetRow.vedha.hasVedha
                          ? selectedPlanetRow.vedha.isVama
                            ? "#16a34a"
                            : "#dc2626"
                          : "var(--jk-text-secondary)",
                      }}
                    >
                      {selectedPlanetRow.vedha.text}
                    </span>
                  </div>
                </div>

                {/* Classical Prediction in English */}
                <div className="transit-phala-box">
                  <h5>Transit Result</h5>
                  <p>{selectedPlanetRow.phala}</p>
                </div>
              </>
            )}

            {/* Complete 9-Planets Overview Table */}
            <h4 style={{ margin: "26px 0 12px 0", fontSize: "0.95rem", fontWeight: 700, color: "var(--jk-text-primary)" }}>
              Transit Summary
            </h4>
            <div className="transit-table-wrapper">
              <table className="transit-data-table">
                <thead>
                  <tr>
                    <th className="col-center">Planet</th>
                    <th>Lordship</th>
                    <th className="col-center">From Lagna</th>
                    <th className="col-center">From Rashi</th>
                    <th className="col-center">BAV Bindus</th>
                    <th className="col-center">Transit Status</th>
                    <th>Vedha</th>
                  </tr>
                </thead>
                <tbody>
                  {transitRows.map((r) => {
                    const isSelected = r.planetId === activePlanetId;
                    return (
                      <tr
                        key={r.planetId}
                        style={{
                          backgroundColor: isSelected ? "var(--jk-accent-bg)" : undefined,
                          cursor: "pointer",
                        }}
                        onClick={() => setActivePlanetId(r.planetId)}
                        title={`Click to inspect ${r.sanskrit}'s full prediction`}
                      >
                        <td className="col-center" title={r.sanskrit}>
                          <strong>{r.abbr}</strong>
                        </td>
                        <td>{r.lordship}</td>
                        <td className="col-center">{r.natalPos}</td>
                        <td className="col-center">{r.transitPos}</td>
                        <td className="col-center">
                          {r.bavBindus !== "-" ? (
                            <span
                              className={`bav-chip ${Number(r.bavBindus) >= 5
                                ? "bav-high"
                                : Number(r.bavBindus) <= 3
                                  ? "bav-low"
                                  : "bav-med"
                                }`}
                            >
                              {r.bavBindus}
                            </span>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="col-center">
                          {r.vedha.hasVedha ? (
                            <span style={{ color: "var(--jk-text-muted)", fontSize: "0.88rem" }}>
                              <s>{r.status}</s>
                            </span>
                          ) : (
                            <span
                              style={{
                                color: r.status === "Shubham" ? "#16a34a" : "#dc2626",
                                fontWeight: 700,
                              }}
                            >
                              {r.status}
                            </span>
                          )}
                        </td>
                        <td style={{ fontSize: "0.86rem" }}>
                          {r.vedha.hasVedha ? (
                            <span style={{ color: r.vedha.isVama ? "#16a34a" : "#dc2626", fontWeight: 600 }}>
                              {r.vedha.text}
                            </span>
                          ) : (
                            <span className="badge-none">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Double Transit (Marriage Yoga Analysis) */}
      <div className="jataka-card">
        <div
          className="transit-section-header"
          onClick={() => setIsDoubleTransitCollapsed(!isDoubleTransitCollapsed)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setIsDoubleTransitCollapsed(!isDoubleTransitCollapsed);
            }
          }}
          aria-expanded={!isDoubleTransitCollapsed}
        >
          <div className="transit-section-title-wrap">
            <span className="transit-section-icon" aria-hidden="true">💞</span>
            <h2 className="transit-section-title">Double Transit (Marriage Yoga Analysis)</h2>
          </div>
          <button
            type="button"
            className="transit-collapse-btn"
            aria-label={isDoubleTransitCollapsed ? "Expand Section" : "Collapse Section"}
            onClick={(e) => {
              e.stopPropagation();
              setIsDoubleTransitCollapsed(!isDoubleTransitCollapsed);
            }}
          >
            {isDoubleTransitCollapsed ? "▼" : "▲"}
          </button>
        </div>

        {!isDoubleTransitCollapsed && (
          <div className="transit-section-body">
            <div className="transit-table-wrapper">
              <table className="transit-data-table">
                <thead>
                  <tr>
                    <th>Marriage Activation Parameter</th>
                    <th className="col-center">Jupiter (Guru)</th>
                    <th className="col-center">Saturn (Shani)</th>
                  </tr>
                </thead>
                <tbody>
                  {doubleTransitRows.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <strong>{r.label}</strong>
                      </td>
                      <td className="col-center">
                        {r.guru ? (
                          <span className="badge-yes">Yes ✓</span>
                        ) : (
                          <span className="badge-none">-</span>
                        )}
                      </td>
                      <td className="col-center">
                        {r.shani ? (
                          <span className="badge-yes">Yes ✓</span>
                        ) : (
                          <span className="badge-none">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Section 3: Dasha Support for Marriage */}
      <div className="jataka-card">
        <div
          className="transit-section-header"
          onClick={() => setIsDashaSupportCollapsed(!isDashaSupportCollapsed)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setIsDashaSupportCollapsed(!isDashaSupportCollapsed);
            }
          }}
          aria-expanded={!isDashaSupportCollapsed}
        >
          <div className="transit-section-title-wrap">
            <span className="transit-section-icon" aria-hidden="true">⏳</span>
            <h2 className="transit-section-title">Dasha Support for Marriage</h2>
          </div>
          <button
            type="button"
            className="transit-collapse-btn"
            aria-label={isDashaSupportCollapsed ? "Expand Section" : "Collapse Section"}
            onClick={(e) => {
              e.stopPropagation();
              setIsDashaSupportCollapsed(!isDashaSupportCollapsed);
            }}
          >
            {isDashaSupportCollapsed ? "▼" : "▲"}
          </button>
        </div>

        {!isDashaSupportCollapsed && (
          <div className="transit-section-body">
            {/* Active Dasha on Transit Date Badge */}
            <div className="current-dasha-badge">
              <span className="current-dasha-title">Active Dasha (on {transitDateStr}):</span>
              <span className="current-dasha-flow">{dashaSupport.currentDashaText}</span>
            </div>

            <div className="transit-table-wrapper">
              <table className="transit-data-table">
                <thead>
                  <tr>
                    <th>Dasha Parameter</th>
                    <th>Associated Significators</th>
                    <th className="col-center">Maha (MD)</th>
                    <th className="col-center">Antar (AD)</th>
                    <th className="col-center">Pratyantar (PD)</th>
                  </tr>
                </thead>
                <tbody>
                  {dashaSupport.rows.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <strong>{r.label}</strong>
                      </td>
                      <td style={{ fontSize: "0.85rem", color: "var(--jk-accent)" }}>
                        {r.planets.join(", ")}
                      </td>
                      <td className="col-center">
                        {r.maha ? (
                          <span className="badge-yes">Yes ✓</span>
                        ) : (
                          <span className="badge-none">-</span>
                        )}
                      </td>
                      <td className="col-center">
                        {r.antar ? (
                          <span className="badge-yes">Yes ✓</span>
                        ) : (
                          <span className="badge-none">-</span>
                        )}
                      </td>
                      <td className="col-center">
                        {r.praty ? (
                          <span className="badge-yes">Yes ✓</span>
                        ) : (
                          <span className="badge-none">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
