import { useState } from "react";
import { type ShadbalaPlanetRow } from "../engine/panchangam";

interface ShadbalaTableProps {
  shadbala: ShadbalaPlanetRow[];
}

export default function ShadbalaTable({ shadbala }: ShadbalaTableProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="jataka-card shadbala-card" aria-label="Shadbala Planetary Strengths">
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
          <span className="card-icon" aria-hidden="true">⚖️</span>
          <div>
            <h2 className="jataka-section-title">Shadbala</h2>
            <span className="shadbala-subtitle">Six-Fold Planetary Strengths (Parashara System)</span>
          </div>
        </div>
        <div className="collapse-toggle-wrapper">
          <button
            type="button"
            className="collapse-toggle-btn"
            aria-label={isCollapsed ? "Expand Shadbala Section" : "Collapse Shadbala Section"}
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
        <div className="shadbala-content">
          <div className="table-responsive-wrapper">
            <table className="shadbala-table">
              <thead>
                <tr>
                  <th className="th-planet">Planet</th>
                  <th className="th-num" title="Sthana Bala (Positional Strength)">Sthana</th>
                  <th className="th-num" title="Dig Bala (Directional Strength)">Dig</th>
                  <th className="th-num" title="Kala Bala (Temporal Strength)">Kala</th>
                  <th className="th-num" title="Chesta Bala (Motional Strength)">Chesta</th>
                  <th className="th-num" title="Naisargika Bala (Natural Strength)">Naisargika</th>
                  <th className="th-num" title="Drik Bala (Aspectual Strength)">Drik</th>
                  <th className="th-num th-highlight" title="Total Strength in Virupas (60 Virupas = 1 Rupa)">Total (Virupas)</th>
                  <th className="th-num th-highlight" title="Total Strength in Rupas">Total (Rupas)</th>
                  <th className="th-num" title="Minimum Required Rupas">Req.</th>
                  <th className="th-num th-status">Ratio (%)</th>
                  <th className="th-rank">Rank</th>
                </tr>
              </thead>
              <tbody>
                {shadbala.map((row) => {
                  const isTop = row.rank === 1;
                  return (
                    <tr key={row.id} className={row.isStrong ? "row-strong" : "row-adequate"}>
                      <td className="td-planet">
                        <span className="planet-short-badge">{row.shortName}</span>
                        <span className="planet-full-name">{row.name}</span>
                      </td>
                      <td className="td-num">{row.sthanaBala.toFixed(1)}</td>
                      <td className="td-num">{row.digBala.toFixed(1)}</td>
                      <td className="td-num">{row.kalaBala.toFixed(1)}</td>
                      <td className="td-num">{row.chestaBala.toFixed(1)}</td>
                      <td className="td-num">{row.naisargikaBala.toFixed(1)}</td>
                      <td className="td-num">{row.drikBala > 0 ? `+${row.drikBala.toFixed(1)}` : row.drikBala.toFixed(1)}</td>
                      <td className="td-num td-virupas font-mono">{row.totalVirupas.toFixed(1)}</td>
                      <td className="td-num td-rupas font-bold">{row.totalRupas.toFixed(2)}</td>
                      <td className="td-num td-req font-mono">{row.requiredRupas.toFixed(1)}</td>
                      <td className="td-num td-status">
                        <span className={`strength-badge ${row.isStrong ? "badge-strong" : "badge-moderate"}`}>
                          {row.strengthPercent}%
                        </span>
                      </td>
                      <td className="td-rank">
                        <span className={`rank-pill ${isTop ? "rank-top" : ""}`}>
                          #{row.rank}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="shadbala-footer-notes">
            <span className="note-item">
              <strong>1 Rupa</strong> = 60 Virupas
            </span>
            <span className="note-divider">•</span>
            <span className="note-item">
              <strong>Benchmark:</strong> Ratio &ge; 100% indicates sufficient planetary potency.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
