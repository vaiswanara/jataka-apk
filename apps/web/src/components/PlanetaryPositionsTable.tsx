import { useState } from "react";
import { type DetailedPlanetPosition } from "../lib/jataka";
import { formatPlanetShortName, formatPlanetName } from "../lib/settings";

interface PlanetaryPositionsTableProps {
  ascendant: DetailedPlanetPosition;
  planets: DetailedPlanetPosition[];
}

const PLANET_SHORT_NAMES: Record<string, string> = {
  Lagna: "La",
  Sun: "Su",
  Moon: "Mo",
  Mars: "Ma",
  Mercury: "Me",
  Jupiter: "Ju",
  Venus: "Ve",
  Saturn: "Sa",
  Rahu: "Ra",
  Ketu: "Ke",
};

export default function PlanetaryPositionsTable({
  ascendant,
  planets,
}: PlanetaryPositionsTableProps) {
  const [collapsed, setCollapsed] = useState(false);

  const cleanLagna: DetailedPlanetPosition = {
    ...ascendant,
    name: "Lagna",
  };

  const allRows: DetailedPlanetPosition[] = [cleanLagna, ...planets];

  return (
    <div className="planetary-table-container">
      <div className="section-title-wrap">
        <div
          className="title-click-area"
          onClick={() => setCollapsed((prev) => !prev)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setCollapsed((prev) => !prev);
            }
          }}
        >
          <h3 className="section-title">
            <span className="section-icon">🪐</span> Longitudes
          </h3>
        </div>

        <button
          type="button"
          className="section-collapse-btn"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-label={collapsed ? "Expand Longitudes" : "Collapse Longitudes"}
          title={collapsed ? "Expand Longitudes" : "Collapse Longitudes"}
        >
          {collapsed ? "+" : "−"}
        </button>
      </div>

      {!collapsed && (
        <div className="table-responsive-wrapper">
          <table className="jataka-table planetary-table">
            <thead>
              <tr>
                <th className="col-planet">Planet</th>
                <th className="col-degrees">Degrees in Sign</th>
                <th className="col-nakshatra">Nakshatra</th>
              </tr>
            </thead>
            <tbody>
              {allRows.map((row) => {
                const isLagna = row.name === "Lagna";
                const shortName = isLagna ? "La" : formatPlanetShortName(row.name);
                const fullName = isLagna ? "Lagna" : formatPlanetName(row.name);

                return (
                  <tr key={row.name} className={isLagna ? "row-ascendant" : ""}>
                    <td className="planet-name-cell">
                      <span className={`planet-bullet ${isLagna ? "bullet-asc" : ""}`} />
                      <strong className="planet-short-label">
                        {shortName}
                        {row.isRetrograde && <sup className="status-sup">R</sup>}
                        {row.isCombust && <sub className="status-sub">C</sub>}
                      </strong>
                      <span style={{ marginLeft: "6px", fontSize: "0.85rem", opacity: 0.85 }}>
                        {fullName}
                      </span>
                    </td>
                    <td className="mono-deg">{row.degMin}</td>
                    <td>
                      <span className="nakshatra-pill">{row.nakshatraPada}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
