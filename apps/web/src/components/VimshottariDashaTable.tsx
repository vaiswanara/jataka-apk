import { useState } from "react";
import {
  type DashaBalance,
  type DetailedPlanetPosition,
  type MahadashaPeriod,
} from "../lib/jataka";
import { formatPlanetName, formatPlanetShortName } from "../lib/settings";

interface VimshottariDashaTableProps {
  moon: DetailedPlanetPosition;
  dashaBalance: DashaBalance;
  mahadashas: MahadashaPeriod[];
  currentDasha: { mahadasha: string; antardasha: string; pratyantardasha: string };
}

function shortDashaName(name: string): string {
  return formatPlanetShortName(name);
}

function fullLordName(name: string): string {
  return formatPlanetName(name);
}

function shortDashaPath(name: string): string {
  return name.split(" - ").map(shortDashaName).join(" - ");
}

function formatEndDate(d: Date): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

export default function VimshottariDashaTable({
  moon,
  dashaBalance,
  mahadashas,
  currentDasha,
}: VimshottariDashaTableProps) {
  // Section collapsible state: default false (expandable/open by default)
  const [isSectionCollapsed, setIsSectionCollapsed] = useState(false);
  const [showAllCurrentPratyantar, setShowAllCurrentPratyantar] = useState(false);

  // Auto-expand the currently active Mahadasha and Antardasha by default
  const [expandedMaha, setExpandedMaha] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const m of mahadashas) {
      if (m.isCurrent) {
        init[m.lord] = true;
      }
    }
    return init;
  });

  const [expandedAntar, setExpandedAntar] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const m of mahadashas) {
      if (m.isCurrent) {
        for (const a of m.antardashas) {
          if (a.isCurrent) {
            init[a.fullName] = true;
          }
        }
      }
    }
    return init;
  });

  const toggleMaha = (lord: string) => {
    setExpandedMaha((prev) => ({
      ...prev,
      [lord]: !prev[lord],
    }));
  };

  const toggleAntar = (fullName: string) => {
    setExpandedAntar((prev) => ({
      ...prev,
      [fullName]: !prev[fullName],
    }));
  };

  const expandAll = () => {
    const allM: Record<string, boolean> = {};
    const allA: Record<string, boolean> = {};
    for (const m of mahadashas) {
      allM[m.lord] = true;
      for (const a of m.antardashas) {
        allA[a.fullName] = true;
      }
    }
    setExpandedMaha(allM);
    setExpandedAntar(allA);
    setShowAllCurrentPratyantar(true);
  };

  const collapseAll = () => {
    setExpandedMaha({});
    setExpandedAntar({});
    setShowAllCurrentPratyantar(false);
  };

  return (
    <div className="vimshottari-section">
      <div className="section-title-wrap">
        <div
          className="title-click-area"
          onClick={() => setIsSectionCollapsed((prev) => !prev)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setIsSectionCollapsed((prev) => !prev);
            }
          }}
        >
          <h3 className="section-title">
            <span className="section-icon">⏳</span> Vimshottari Dasha System
          </h3>
        </div>

        <div className="section-header-actions">
          {!isSectionCollapsed && (
            <div className="tree-quick-controls">
              <button type="button" className="btn-tree-action" onClick={expandAll}>
                Expand All
              </button>
              <button type="button" className="btn-tree-action" onClick={collapseAll}>
                Collapse All
              </button>
            </div>
          )}

          <button
            type="button"
            className="section-collapse-btn"
            onClick={() => setIsSectionCollapsed((prev) => !prev)}
            aria-label={isSectionCollapsed ? "Expand Vimshottari Dasha" : "Collapse Vimshottari Dasha"}
            title={isSectionCollapsed ? "Expand Vimshottari Dasha" : "Collapse Vimshottari Dasha"}
          >
            {isSectionCollapsed ? "+" : "−"}
          </button>
        </div>
      </div>

      {!isSectionCollapsed && (
        <>
          {/* Dasha Balance Summary */}
          <div className="dasha-balance-banner">
            <span>
              <strong>Janma Dasha Balance:</strong> {fullLordName(dashaBalance.lord)} Mahadasha ({dashaBalance.years}y {dashaBalance.months}m {dashaBalance.days}d) &bull; Moon in <strong>{moon.nakshatraPada}</strong>
            </span>
            <span className="current-dasha-pill">
              Current: <strong>{shortDashaName(currentDasha.mahadasha)} › {shortDashaName(currentDasha.antardasha)} › {shortDashaName(currentDasha.pratyantardasha)}</strong>
            </span>
          </div>

          {/* Tree Structure: Mahadasha > Antardasha > Pratyantardasha */}
          <div className="dasha-tree-container">
            {mahadashas.map((maha) => {
              const isMahaOpen = Boolean(expandedMaha[maha.lord]);

              return (
                <div
                  key={maha.lord}
                  className={`tree-node tree-level-maha ${maha.isCurrent ? "node-active-maha" : ""}`}
                >
                  {/* Level 1: Mahadasha Row (No "ENDS:" label) */}
                  <div
                    className="node-row"
                    onClick={() => toggleMaha(maha.lord)}
                    role="button"
                    aria-expanded={isMahaOpen}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleMaha(maha.lord);
                      }
                    }}
                  >
                    <div className="node-title-group">
                      <span className="tree-chevron">{isMahaOpen ? "▼" : "▶"}</span>
                      <span className={`lord-bullet bullet-${maha.lord.toLowerCase()}`} />
                      <span className="lord-name maha-name">{fullLordName(maha.lord)} Mahadasha</span>
                      {maha.isCurrent && <span className="dasha-active-dot" role="img" aria-label="Active now" title="Active now" />}
                    </div>
                    <div className="node-end-time">
                      <strong className="end-val">{formatEndDate(maha.endDate)}</strong>
                    </div>
                  </div>

                  {/* Level 2: Antardashas */}
                  {isMahaOpen && (
                    <div className="tree-children tree-antar-group">
                      {maha.antardashas.map((antar) => {
                        const isAntarOpen = Boolean(expandedAntar[antar.fullName]);
                        const currentPratyantar = antar.isCurrent && !showAllCurrentPratyantar
                          ? antar.pratyantardashas.find((prat) => prat.isCurrent)
                          : undefined;
                        const visiblePratyantars = currentPratyantar ? [currentPratyantar] : antar.pratyantardashas;

                        return (
                          <div
                            key={antar.fullName}
                            className={`tree-node tree-level-antar ${antar.isCurrent ? "node-active-antar" : ""}`}
                          >
                            <div
                              className="node-row node-row-sub"
                              onClick={() => toggleAntar(antar.fullName)}
                              role="button"
                              aria-expanded={isAntarOpen}
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  toggleAntar(antar.fullName);
                                }
                              }}
                            >
                              <div className="node-title-group">
                                <span className="tree-chevron sub-chevron">{isAntarOpen ? "▼" : "▶"}</span>
                                <span className="lord-name antar-name">{shortDashaPath(antar.fullName)}</span>
                                {antar.isCurrent && <span className="dasha-active-dot" role="img" aria-label="Active now" title="Active now" />}
                              </div>
                              <div className="node-end-time">
                                <span className="end-val">{formatEndDate(antar.endDate)}</span>
                              </div>
                            </div>

                            {/* Level 3: Pratyantardashas */}
                            {isAntarOpen && (
                              <div className="tree-children tree-pratyantar-group">
                                {visiblePratyantars.map((prat) => (
                                  <div
                                    key={prat.fullName}
                                    className={`tree-node tree-level-pratyantar ${prat.isCurrent ? "node-active-prat" : ""}`}
                                  >
                                    <div className="node-row node-row-leaf">
                                      <div className="node-title-group">
                                        <span className="tree-leaf-bullet">&bull;</span>
                                        <span className="lord-name prat-name">{shortDashaPath(prat.fullName)}</span>
                                        {prat.isCurrent && <span className="dasha-active-dot" role="img" aria-label="Active now" title="Active now" />}
                                      </div>
                                      <div className="node-end-time">
                                        <span className="end-val mono-small">{formatEndDate(prat.endDate)}</span>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                                {currentPratyantar && antar.pratyantardashas.length > 1 && (
                                  <button type="button" className="btn-tree-action tree-pratyantar-more" onClick={() => setShowAllCurrentPratyantar(true)}>
                                    Show all Pratyantardashas
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
