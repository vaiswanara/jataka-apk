import { useState } from "react";
import { type AshtakavargaData } from "../engine/panchangam";
import { SHORT_RASHI_NAMES } from "../lib/jataka";

interface AshtakavargaChartProps {
  ashtakavarga: AshtakavargaData;
  ascendantRasiIndex: number;
}

// Fixed South Indian chart layout (4x4):
// Row 0: Meena (11), Mesha (0), Vrishabha (1), Mithuna (2)
// Row 1: Kumbha (10), [CENTER], [CENTER], Karka (3)
// Row 2: Makara (9), [CENTER], [CENTER], Simha (4)
// Row 3: Dhanus (8), Vrischika (7), Tula (6), Kanya (5)
const SOUTH_INDIAN_CELLS: Array<{ row: number; col: number; rasiIndex: number }> = [
  { row: 0, col: 0, rasiIndex: 11 }, // Meena
  { row: 0, col: 1, rasiIndex: 0 },  // Mesha
  { row: 0, col: 2, rasiIndex: 1 },  // Vrishabha
  { row: 0, col: 3, rasiIndex: 2 },  // Mithuna

  { row: 1, col: 0, rasiIndex: 10 }, // Kumbha
  { row: 1, col: 3, rasiIndex: 3 },  // Karka

  { row: 2, col: 0, rasiIndex: 9 },  // Makara
  { row: 2, col: 3, rasiIndex: 4 },  // Simha

  { row: 3, col: 0, rasiIndex: 8 },  // Dhanus
  { row: 3, col: 1, rasiIndex: 7 },  // Vrischika
  { row: 3, col: 2, rasiIndex: 6 },  // Tula
  { row: 3, col: 3, rasiIndex: 5 },  // Kanya
];

export default function AshtakavargaChart({
  ashtakavarga,
  ascendantRasiIndex,
}: AshtakavargaChartProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  // Selected view: "sarva" | "0" | "1" | ... | "6"
  const [selectedKey, setSelectedKey] = useState<string>("sarva");

  // Determine active dataset
  const isSarva = selectedKey === "sarva";
  const activePlanet = !isSarva
    ? ashtakavarga.bav.find((p) => String(p.planetId) === selectedKey)
    : null;

  const activeTitle = isSarva
    ? "Sarvashtakavarga (SAV)"
    : `${activePlanet?.name ?? ""} (${activePlanet?.shortName ?? ""}) BAV`;

  const activeBindus = isSarva
    ? ashtakavarga.sarvashtakavarga.bindus
    : activePlanet?.bindus ?? [];

  const activeTotal = isSarva
    ? ashtakavarga.sarvashtakavarga.total
    : activePlanet?.total ?? 0;

  const averagePerSign = (activeTotal / 12).toFixed(1);
  const benchmarkThreshold = isSarva ? 28 : 4;

  return (
    <div className="jataka-card ashtakavarga-card" aria-label="Ashtakavarga Charts">
      <div
        className="jataka-card-header collapsible-header"
        onClick={() => setIsCollapsed(!isCollapsed)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setIsCollapsed(!isCollapsed);
          }
        }}
        aria-expanded={!isCollapsed}
      >
        <div className="header-title-group">
          <span className="card-icon" aria-hidden="true">📊</span>
          <div>
            <h2 className="jataka-section-title">Ashtakavarga</h2>
            <span className="ashtakavarga-subtitle">
              South Indian Chart • Benefic Bindu Strengths
            </span>
          </div>
        </div>
        <div className="collapse-toggle-wrapper">
          <button
            type="button"
            className="collapse-toggle-btn"
            aria-label={isCollapsed ? "Expand Ashtakavarga Section" : "Collapse Ashtakavarga Section"}
            onClick={(e) => {
              e.stopPropagation();
              setIsCollapsed(!isCollapsed);
            }}
          >
            {isCollapsed ? "▼" : "▲"}
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <div className="ashtakavarga-content">
          {/* 7+1 Buttons: Su, Ch, Ku, Bu, Gu, Sk, Sa and Sarva */}
          <div className="av-buttons-toolbar" role="tablist" aria-label="Ashtakavarga Planets">
            {ashtakavarga.bav.map((p) => {
              const isSelected = selectedKey === String(p.planetId);
              return (
                <button
                  key={p.planetId}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`av-btn ${isSelected ? "av-btn-active" : ""}`}
                  onClick={() => setSelectedKey(String(p.planetId))}
                  title={`${p.name} (${p.teluguName}) - Bhinnashtakavarga`}
                >
                  <span className="av-btn-short">{p.shortName}</span>
                </button>
              );
            })}

            <button
              type="button"
              role="tab"
              aria-selected={isSarva}
              className={`av-btn av-btn-sarva ${isSarva ? "av-btn-active" : ""}`}
              onClick={() => setSelectedKey("sarva")}
              title="Sarvashtakavarga (Combined 7-planet totals)"
            >
              <span className="av-btn-short">Sarva</span>
            </button>
          </div>

          {/* South Indian 4x4 Chart for Ashtakavarga */}
          <div className="av-chart-outer-container">
            <div className="south-kundali-grid av-kundali-grid">
              {/* Central 2x2 summary area */}
              <div className="south-cell-center av-center-summary">
                <div className="av-center-badge">{isSarva ? "SAV" : "BAV"}</div>
                <div className="av-center-title">{activeTitle}</div>
                <div className="av-center-metric">
                  <span className="av-metric-number">{activeTotal}</span>
                  <span className="av-metric-label">Total Bindus</span>
                </div>
                <div className="av-center-sub">
                  Avg: <strong>{averagePerSign}</strong> / sign • Benchmark: &ge; {benchmarkThreshold}
                </div>
              </div>

              {/* 12 Rashi Boxes */}
              {SOUTH_INDIAN_CELLS.map((cell) => {
                const count = activeBindus[cell.rasiIndex] ?? 0;
                const isAuspicious = count >= benchmarkThreshold;
                const isLagna = cell.rasiIndex === ascendantRasiIndex;

                return (
                  <div
                    key={cell.rasiIndex}
                    className={`south-cell av-cell ${isLagna ? "av-cell-lagna" : ""}`}
                    style={{
                      gridRow: cell.row + 1,
                      gridColumn: cell.col + 1,
                    }}
                  >
                    <div className="av-cell-header">
                      <span className="av-rashi-name">
                        {SHORT_RASHI_NAMES[cell.rasiIndex]}
                      </span>
                      {isLagna && <span className="av-lagna-badge">La</span>}
                    </div>

                    <div className="av-cell-body">
                      <span className={`av-bindu-value ${isAuspicious ? "bindu-auspicious" : "bindu-moderate"}`}>
                        {count}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="ashtakavarga-legend">
            <div className="legend-chip">
              <span className="legend-dot dot-auspicious"></span>
              <span>&ge; {benchmarkThreshold} Strong / Auspicious</span>
            </div>
            <div className="legend-chip">
              <span className="legend-dot dot-moderate"></span>
              <span>&lt; {benchmarkThreshold} Moderate / Deficient</span>
            </div>
            {isSarva && (
              <div className="legend-chip">
                <span>Total Bindus across all 12 signs = <strong>337</strong></span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
