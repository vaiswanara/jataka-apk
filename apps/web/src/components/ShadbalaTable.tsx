import { useId, useState } from "react";
import { ChevronDown, Scale } from "lucide-react";
import { type ShadbalaPlanetRow } from "../engine/panchangam";
import { formatPlanetName } from "../lib/settings";
import MobilePlanetCard from "./MobilePlanetCard";

interface ShadbalaTableProps {
  shadbala: ShadbalaPlanetRow[];
}

const BALA_FIELDS = [
  { label: "Sthana", title: "Sthana Bala (Positional Strength)", key: "sthanaBala" },
  { label: "Dig", title: "Dig Bala (Directional Strength)", key: "digBala" },
  { label: "Kala", title: "Kala Bala (Temporal Strength)", key: "kalaBala" },
  { label: "Chesta", title: "Chesta Bala (Motional Strength)", key: "chestaBala" },
  { label: "Naisargika", title: "Naisargika Bala (Natural Strength)", key: "naisargikaBala" },
  { label: "Drik", title: "Drik Bala (Aspectual Strength)", key: "drikBala" },
] as const;

function formatBala(row: ShadbalaPlanetRow, key: (typeof BALA_FIELDS)[number]["key"]) {
  return `${key === "drikBala" && row[key] > 0 ? "+" : ""}${row[key].toFixed(1)}`;
}

export default function ShadbalaTable({ shadbala }: ShadbalaTableProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const contentId = useId();

  return (
    <div className="jataka-card shadbala-card" aria-label="Shadbala Planetary Strengths">
      <h2 className="shadbala-heading">
        <button
          type="button"
          className="shadbala-toggle"
          onClick={() => setIsCollapsed((previous) => !previous)}
          aria-expanded={!isCollapsed}
          aria-controls={contentId}
        >
          <Scale className="shadbala-icon" size={20} aria-hidden="true" />
          <span>Shadbala</span>
          <span className="shadbala-subtitle" aria-hidden="true">Six-Fold Planetary Strengths (Parashara System)</span>
          <ChevronDown className="shadbala-chevron" size={18} aria-hidden="true" />
        </button>
      </h2>

      <div id={contentId} hidden={isCollapsed}>
        {!isCollapsed && <div className="shadbala-content">
          <MobilePlanetCard
            label="Shadbala planet"
            rows={shadbala}
            getId={(row) => String(row.id)}
            getName={(row) => formatPlanetName(row.name)}
            getDetails={(row) => [
              ...BALA_FIELDS.map(({ label, key }) => ({ label: `${label} Bala`, value: formatBala(row, key) })),
              { label: "Total (Virupas)", value: row.totalVirupas.toFixed(1) },
              { label: "Total (Rupas)", value: row.totalRupas.toFixed(2) },
              { label: "Required Rupas", value: row.requiredRupas.toFixed(1) },
              { label: "Ratio", value: <span className={`strength-badge ${row.isStrong ? "badge-strong" : "badge-moderate"}`}>{row.strengthPercent}%</span> },
              { label: "Rank", value: `#${row.rank}` },
            ]}
          />
          <div className="table-responsive-wrapper jataka-desktop-planet-table">
            <table className="shadbala-table">
              <thead>
                <tr>
                  <th className="th-planet">Planet</th>
                  {BALA_FIELDS.map(({ label, title, key }) => <th key={key} className="th-num" title={title}>{label}</th>)}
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
                      </td>
                      {BALA_FIELDS.map(({ key }) => <td key={key} className="td-num">{formatBala(row, key)}</td>)}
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
        </div>}
      </div>
    </div>
  );
}

