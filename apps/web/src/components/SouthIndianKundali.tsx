import { useState, useRef, useEffect, type ReactNode } from "react";
import { type RashiChartPosition } from "../lib/jataka";
import { formatPlanetShortName, formatPlanetName } from "../lib/settings";

export interface ChartDropdownOption {
  key: string | number;
  name: string;
  code: string;
}

export interface ChartHighlightBadge {
  rasiIndex: number;
  symbol: string;
  title?: string;
}

interface SouthIndianKundaliProps {
  title: string;
  divisionLabel: string;
  centerTitle?: string;
  rasiMap: Record<number, RashiChartPosition[]>;
  ascendantRasiIndex: number;
  showDegrees?: boolean;
  dropdownOptions?: ChartDropdownOption[];
  selectedDropdownKey?: string | number;
  onSelectDropdownOption?: (key: string | number) => void;
  gearTitle?: string;
  highlightBadge?: ChartHighlightBadge | null;
  highlightedRasis?: Set<number> | null;
  getPlanetClassName?: (name: string) => string | undefined;
  getPlanetShortName?: (name: string) => string | undefined;
  getPlanetName?: (name: string) => string;
  signSelection?: {
    selectedRasiIndex: number;
    onSelect: (rasiIndex: number) => void;
    getLabel: (rasiIndex: number) => string;
    renderLabel: (rasiIndex: number) => ReactNode;
  };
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

// Outer 4 corner cells for maintaining smooth rounded border when grid overflow is visible
const CORNER_CELL_CLASSES: Record<number, string> = {
  11: "cell-corner-tl",
  2: "cell-corner-tr",
  5: "cell-corner-br",
  8: "cell-corner-bl",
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
  centerTitle,
  rasiMap,
  ascendantRasiIndex,
  showDegrees = true,
  dropdownOptions,
  selectedDropdownKey,
  onSelectDropdownOption,
  gearTitle,
  highlightBadge,
  highlightedRasis,
  getPlanetClassName,
  getPlanetShortName,
  getPlanetName,
  signSelection,
}: SouthIndianKundaliProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const activeItemRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDropdownOpen]);

  // Auto-scroll the active divisional option into view when dropdown is opened
  useEffect(() => {
    if (isDropdownOpen && activeItemRef.current) {
      activeItemRef.current.scrollIntoView({ block: "nearest" });
    }
  }, [isDropdownOpen]);

  const hasDropdown = Boolean(dropdownOptions && dropdownOptions.length > 0);

  return (
    <div
      className={`kundali-container ${isDropdownOpen ? "has-dropdown-open" : ""}`}
      aria-label={`${title} - South Indian Chart`}
    >
      <div className="kundali-grid">
        {/* Minimal Central Display Box */}
        <div className="kundali-center-box" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
          <div className="center-inner">
            <div className="center-label-row" ref={dropdownRef}>
              <span className="center-chart-type">{divisionLabel}</span>
              {hasDropdown && (
                <>
                  <button
                    type="button"
                    className="center-gear-btn"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setIsDropdownOpen((prev) => !prev);
                    }}
                    title={gearTitle || "Options / Switch Chart"}
                    aria-label={gearTitle || "Options"}
                    aria-expanded={isDropdownOpen}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="center-gear-icon"
                    >
                      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>

                  {/* Clean Simple Dropdown Popover */}
                  {isDropdownOpen && dropdownOptions && (
                    <div className="simple-chart-dropdown" role="menu">
                      <div className="simple-dropdown-scroll">
                        {dropdownOptions.map((opt) => {
                          const isSelected = opt.key === selectedDropdownKey;
                          return (
                            <button
                              key={String(opt.key)}
                              ref={isSelected ? activeItemRef : undefined}
                              type="button"
                              className={`simple-dropdown-item ${isSelected ? "is-active" : ""}`}
                              onClick={() => {
                                onSelectDropdownOption?.(opt.key);
                                setIsDropdownOpen(false);
                              }}
                              role="menuitem"
                            >
                              <span className="dropdown-item-name">{opt.name}</span>
                              <span className="dropdown-item-code">{opt.code}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
            <span className="center-title">
              {centerTitle ?? (divisionLabel === "D1" ? "Birth Chart" : divisionLabel === "T1" ? "Transit Chart" : "Navamsha")}
            </span>
          </div>
        </div>

        {/* 12 Houses: No Rashi names, no duplicate LAGNA badge, no cropping */}
        {Object.entries(SOUTH_INDIAN_CELL_COORDS).map(([rasiStr, coord]) => {
          const rasiIndex = Number(rasiStr);
          const isLagnaHouse = rasiIndex === ascendantRasiIndex;
          const isBadgeHouse = Boolean(highlightBadge && highlightBadge.rasiIndex === rasiIndex);
          const isHighlightedHouse = Boolean(highlightedRasis && highlightedRasis.has(rasiIndex));
          const occupants = rasiMap[rasiIndex] || [];
          const count = occupants.length;
          const cornerClass = CORNER_CELL_CLASSES[rasiIndex] || "";

          // Responsive class for occupant count
          const countClass = count <= 2 ? "count-few" : count <= 4 ? "count-medium" : "count-many";

          return (
            <div
              key={rasiIndex}
              className={`kundali-cell ${isLagnaHouse ? "is-lagna" : ""} ${isBadgeHouse ? "has-highlight-badge" : ""} ${isHighlightedHouse ? "ja-cell-highlighted" : ""} ${countClass} ${cornerClass}`}
              style={{ gridRow: coord.row, gridColumn: coord.col }}
              data-count={count}
            >
              {signSelection && (
                <>
                  {signSelection.renderLabel(rasiIndex)}
                  <button
                    type="button"
                    className="kundali-sign-button"
                    aria-label={signSelection.getLabel(rasiIndex)}
                    aria-pressed={signSelection.selectedRasiIndex === rasiIndex}
                    onClick={() => signSelection.onSelect(rasiIndex)}
                  />
                </>
              )}
              {isBadgeHouse && highlightBadge && (
                <span
                  className="kundali-highlight-badge"
                  title={highlightBadge.title || "Sphuṭa Marker"}
                  aria-label={highlightBadge.title || "Sphuṭa Marker"}
                >
                  {highlightBadge.symbol}
                </span>
              )}
              <div className="cell-occupants">
                {occupants.map((occ, idx) => {
                  const isLagna = occ.name === "Lagna";
                  const shortName = getPlanetShortName?.(occ.name) ?? (isLagna ? "La" : formatPlanetShortName(occ.name));
                  const fullName = getPlanetName?.(occ.name) ?? (isLagna ? "Lagna" : formatPlanetName(occ.name));
                  const degree = occ.degInRasi === undefined ? "" : `${Math.floor(occ.degInRasi)}°`;

                  return (
                    <div
                      key={`${occ.name}-${idx}`}
                      className={["planet-chip", isLagna && "chip-lagna", getPlanetClassName?.(occ.name)].filter(Boolean).join(" ")}
                      title={`${fullName}${degree ? ` ${degree}` : ""}${occ.isRetrograde ? " (Retrograde)" : ""}${occ.isCombust ? " (Combust)" : ""}`}
                    >
                      <span className="chip-name">
                        {shortName}
                        {occ.isRetrograde && <sup className="status-sup">R</sup>}
                        {occ.isCombust && <sub className="status-sub">C</sub>}
                      </span>
                      {showDegrees && degree && <span className="chip-deg">{degree}</span>}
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
