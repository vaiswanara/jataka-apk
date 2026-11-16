import React from "react";
import { type DetailedPlanetPosition } from "../lib/jataka";

interface SouthIndianKundaliProps {
  title: string;
  divisionLabel: "D1" | "D9";
  rasiMap: Record<number, DetailedPlanetPosition[]>;
  ascendantRasiIndex: number;
  showDegrees?: boolean;
}

// Fixed South Indian chart layout positions
// Key is rasiIndex (0 = Mesha, 1 = Vrishabha, ..., 11 = Meena)
const SOUTH_INDIAN_CELL_COORDS: Record<number, { row: number; col: number }> = {
  11: { row: 1, col: 1 }, // Meena
  0: { row: 1, col: 2 },  // Mesha
  1: { row: 1, col: 3 },  // Vrishabha
  2: { row: 1, col: 4 },  // Mithuna
  3: { row: 2, col: 4 },  // Karka
  4: { row: 3, col: 4 },  // Simha
  5: { row: 4, col: 4 },  // Kanya
  6: { row: 4, col: 3 },  // Tula
  7: { row: 4, col: 2 },  // Vrischika
  8: { row: 4, col: 1 },  // Dhanus
  9: { row: 3, col: 1 },  // Makara
  10: { row: 2, col: 1 }, // Kumbha
};

// 2-letter Short names for Vedic planets & Lagna as requested: "La"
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

export default function SouthIndianKundali({
  title,
  divisionLabel,
  rasiMap,
  ascendantRasiIndex,
  showDegrees = true,
}: SouthIndianKundaliProps) {
  return (
    <div className="kundali-container" aria-label={`${title} - South Indian Chart`}>
      <div className="kundali-header">
        <div className="kundali-badge">{divisionLabel}</div>
        <h3 className="kundali-title">{title}</h3>
      </div>

      <div className="kundali-grid">
        {/* Minimal Central Display Box */}
        <div className="kundali-center-box" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
          <div className="center-inner">
            <span className="center-chart-type">{divisionLabel}</span>
            <span className="center-title">{divisionLabel === "D1" ? "Birth Chart" : "Navamsha"}</span>
          </div>
        </div>

        {/* 12 Houses: No Rashi names, no duplicate LAGNA badge, no cropping */}
        {Object.entries(SOUTH_INDIAN_CELL_COORDS).map(([rasiStr, coord]) => {
          const rasiIndex = Number(rasiStr);
          const isLagnaHouse = rasiIndex === ascendantRasiIndex;
          const occupants = rasiMap[rasiIndex] || [];
          const count = occupants.length;

          // Responsive class for occupant count
          const countClass = count <= 2 ? "count-few" : count <= 4 ? "count-medium" : "count-many";

          return (
            <div
              key={rasiIndex}
              className={`kundali-cell ${isLagnaHouse ? "is-lagna" : ""} ${countClass}`}
              style={{ gridRow: coord.row, gridColumn: coord.col }}
              data-count={count}
            >
              <div className="cell-occupants">
                {occupants.map((occ, idx) => {
                  const isLagna = occ.name === "Lagna";
                  const shortName = isLagna ? "La" : (PLANET_SHORT_NAMES[occ.name] ?? occ.name.slice(0, 2));
                  const degreeOnly = Math.floor(occ.degInRasi);

                  return (
                    <div
                      key={`${occ.name}-${idx}`}
                      className={`planet-chip ${isLagna ? "chip-lagna" : ""}`}
                      title={`${occ.name} ${degreeOnly}°${occ.isRetrograde ? " (Retrograde)" : ""}${occ.isCombust ? " (Combust)" : ""}`}
                    >
                      <span className="chip-name">
                        {shortName}
                        {occ.isRetrograde && <sup className="status-sup">R</sup>}
                        {occ.isCombust && <sub className="status-sub">C</sub>}
                      </span>
                      {showDegrees && <span className="chip-deg">{degreeOnly}°</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
