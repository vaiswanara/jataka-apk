import { useState } from "react";
import { type DetailedPlanetPosition } from "../lib/jataka";
import { formatPlanetShortName, formatPlanetName } from "../lib/settings";
import MobilePlanetCard from "./MobilePlanetCard";

interface PlanetaryPositionsTableProps {
  ascendant: DetailedPlanetPosition;
  planets: DetailedPlanetPosition[];
}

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

      {!collapsed && <>
        <MobilePlanetCard
          label="Longitudes planet"
          rows={allRows}
          getId={(row) => row.name}
          getName={(row) => row.name === "Lagna" ? row.name : formatPlanetName(row.name)}
          getDetails={(row) => [
            { label: "Rashi", value: row.rasiName },
            { label: "Degrees in Sign", value: row.degMin },
            { label: "Nakshatra", value: row.nakshatraPada },
            ...(row.isRetrograde ? [{ label: "Motion", value: "Retrograde" }] : []),
            ...(row.isCombust ? [{ label: "Combustion", value: "Combust" }] : []),
          ]}
        />
        <div className="table-responsive-wrapper jataka-desktop-planet-table">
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
                    <td className="planet-name-cell" title={fullName}>
                      <span className={`planet-bullet ${isLagna ? "bullet-asc" : ""}`} />
                      <strong className="planet-short-label">
                        {shortName}
                        {row.isRetrograde && <sup className="status-sup">R</sup>}
                        {row.isCombust && <sub className="status-sub">C</sub>}
                      </strong>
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
      </>}
    </div>
  );
}
