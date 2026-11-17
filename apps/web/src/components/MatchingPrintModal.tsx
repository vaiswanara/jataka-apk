import { useEffect } from "react";
import { createPortal } from "react-dom";
import { type DetailedPlanetPosition } from "../lib/jataka";
import { formatPlanetShortName, formatRashiName } from "../lib/settings";
import { type AshtakutaCalculation } from "../lib/ashtakuta";
import "../styles/printReport.css";

interface PersonData {
  name: string;
  date: string;
  time: string;
  cityName: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
  nakshatraName: string;
  pada: number;
  rashiIndex: number;
  d1RasiMap: Record<number, DetailedPlanetPosition[]>;
  ascendantRasiIndex: number;
  d9NavamshaMap: Record<number, DetailedPlanetPosition[]>;
  ascendantNavamshaRasiIndex: number;
}

interface MatchingPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  boy: PersonData;
  girl: PersonData;
  ashtakuta: AshtakutaCalculation;
  ayanamshaLabel: string;
}

const SOUTH_INDIAN_CELLS: Array<{ row: number; col: number; rasiIndex: number }> = [
  { row: 1, col: 1, rasiIndex: 11 }, // Meena
  { row: 1, col: 2, rasiIndex: 0 },  // Mesha
  { row: 1, col: 3, rasiIndex: 1 },  // Vrishabha
  { row: 1, col: 4, rasiIndex: 2 },  // Mithuna

  { row: 2, col: 1, rasiIndex: 10 }, // Kumbha
  { row: 2, col: 4, rasiIndex: 3 },  // Karka

  { row: 3, col: 1, rasiIndex: 9 },  // Makara
  { row: 3, col: 4, rasiIndex: 4 },  // Simha

  { row: 4, col: 1, rasiIndex: 8 },  // Dhanus
  { row: 4, col: 2, rasiIndex: 7 },  // Vrischika
  { row: 4, col: 3, rasiIndex: 6 },  // Tula
  { row: 4, col: 4, rasiIndex: 5 },  // Kanya
];

function formatCoords(lat: number, lon: number, tz: number): string {
  const latStr = `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? "N" : "S"}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? "E" : "W"}`;
  const tzSign = tz >= 0 ? "+" : "-";
  const absTz = Math.abs(tz);
  const tzH = Math.floor(absTz);
  const tzM = Math.round((absTz - tzH) * 60);
  const tzStr = `${tzSign}${String(tzH).padStart(2, "0")}:${String(tzM).padStart(2, "0")}`;
  return `Lat: ${latStr} · Lon: ${lonStr} · TZ: ${tzStr}`;
}

export default function MatchingPrintModal({
  isOpen,
  onClose,
  boy,
  girl,
  ashtakuta,
  ayanamshaLabel,
}: MatchingPrintModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div className="print-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      {/* Top Floating Control Toolbar */}
      <div className="print-modal-toolbar" onClick={(e) => e.stopPropagation()}>
        <div className="print-toolbar-title">
          <span>🖨️ A4 Marriage Compatibility Report</span>
          <span style={{ fontSize: "12px", color: "#94a3b8" }}>— Black &amp; White Optimized</span>
        </div>
        <div className="print-toolbar-actions">
          <button
            type="button"
            className="btn-print-primary"
            onClick={() => window.print()}
            title="Open print dialog to print or save as PDF"
          >
            🖨️ Print / Save as PDF
          </button>
          <button type="button" className="btn-print-close" onClick={onClose}>
            ✕ Close
          </button>
        </div>
      </div>

      {/* 2-Page Document Container */}
      <div className="print-doc-container" onClick={(e) => e.stopPropagation()}>
        {/* ====================================================================
            PAGE 1: ASHTAKUTA SCORES & ANALYSIS
            ==================================================================== */}
        <article className="print-page print-matching-page">
          <div>
            {/* Header: Logo centered on top, enlarged by 40% */}
            <header className="print-header">
              <div className="print-logo-wrap">
                <img src="/logo.png" alt="e-Jataka" className="print-logo-img" />
              </div>
              <h1 className="print-main-title">MARRIAGE COMPATIBILITY ANALYSIS</h1>
              <div className="print-sub-title">Vedic Ashtakuta Matching</div>
              <div style={{ fontSize: "12px", color: "#333333", marginTop: "3px" }}>
                Ayanamsha: {ayanamshaLabel}
              </div>
              <hr className="print-header-divider" />
            </header>

            {/* Bride & Groom Profile Cards with Lat, Lon, TZ (Bride First, then Groom) */}
            <div className="print-matching-profiles-row">
              <div className="print-matching-profile-card">
                <div className="print-profile-card-header">
                  Bride: {girl.name || "Bride"}
                </div>
                <div className="print-profile-card-body">
                  <div><strong>Date of Birth:</strong> {girl.date} · {girl.time.slice(0, 5)}</div>
                  <div><strong>Place:</strong> {girl.cityName}</div>
                  <div style={{ fontSize: "13px", color: "#333333" }}>
                    ({formatCoords(girl.latitude, girl.longitude, girl.timezoneOffset)})
                  </div>
                  <div style={{ marginTop: "4px", borderTop: "1px dashed #ccc", paddingTop: "4px" }}>
                    <strong>Nakshatra:</strong> {girl.nakshatraName}-{girl.pada}, {formatRashiName(girl.rashiIndex)}.
                  </div>
                </div>
              </div>

              <div className="print-matching-profile-card">
                <div className="print-profile-card-header">
                  Groom: {boy.name || "Groom"}
                </div>
                <div className="print-profile-card-body">
                  <div><strong>Date of Birth:</strong> {boy.date} · {boy.time.slice(0, 5)}</div>
                  <div><strong>Place:</strong> {boy.cityName}</div>
                  <div style={{ fontSize: "13px", color: "#333333" }}>
                    ({formatCoords(boy.latitude, boy.longitude, boy.timezoneOffset)})
                  </div>
                  <div style={{ marginTop: "4px", borderTop: "1px dashed #ccc", paddingTop: "4px" }}>
                    <strong>Nakshatra:</strong> {boy.nakshatraName}-{boy.pada}, {formatRashiName(boy.rashiIndex)}.
                  </div>
                </div>
              </div>
            </div>

            {/* Ashtakuta 8 Kootas Table (Centered header with two-line top space) */}
            <div className="print-section-header print-kootas-header">
              Ashtakuta Breakdown
            </div>
            <table className="print-table">
              <thead>
                <tr>
                  <th style={{ width: "20%" }}>Koota</th>
                  <th style={{ width: "28%" }}>{girl.name?.trim() || "Bride"}</th>
                  <th style={{ width: "28%" }}>{boy.name?.trim() || "Groom"}</th>
                  <th className="text-center" style={{ width: "11%" }}>Max</th>
                  <th className="text-center" style={{ width: "13%" }}>Obtnd</th>
                </tr>
              </thead>
              <tbody>
                {ashtakuta.kutas.map((k) => (
                  <tr key={k.name}>
                    <td className="font-bold">{k.name}</td>
                    <td>{k.brideVal}</td>
                    <td>{k.groomVal}</td>
                    <td className="text-center">{k.max}</td>
                    <td className="text-center font-bold">
                      {k.score}
                    </td>
                  </tr>
                ))}
                {/* Total Row */}
                <tr style={{ background: "#f2f2f2", fontWeight: 800 }}>
                  <td colSpan={3} className="font-bold">Total Ashtakuta Guna Score</td>
                  <td className="text-center font-bold">{ashtakuta.maxScore}</td>
                  <td className="text-center font-bold">
                    {ashtakuta.totalScore} ({ashtakuta.percentage}%)
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Exceptions & Additional Kootas Box */}
            <div className="print-notes-box">
              <div className="print-notes-title">Exceptions &amp; Special Factors (Dvadashakuta)</div>
              <ul>
                {ashtakuta.additionalKutas?.map((ak) => (
                  <li key={ak.name}>
                    <strong>{ak.name}:</strong> {ak.status} (Bride: {ak.brideVal}; Groom: {ak.groomVal})
                    {ak.description ? ` — ${ak.description}` : ""}
                  </li>
                ))}
                {ashtakuta.exceptions?.amshaNadi && (
                  <li>
                    <strong>Amsha Nadi:</strong> Active. Bride Amsha: {ashtakuta.exceptions.amshaNadi.bride}; Groom Amsha: {ashtakuta.exceptions.amshaNadi.groom}.
                  </li>
                )}
                {ashtakuta.exceptions?.amshaMaitri && (
                  <li>
                    <strong>Amsha Maitri:</strong> Active. Bride: {ashtakuta.exceptions.amshaMaitri.bride}; Groom: {ashtakuta.exceptions.amshaMaitri.groom}.
                  </li>
                )}
                {boy.nakshatraName === girl.nakshatraName && (
                  <li>
                    <strong>Same Nakshatra:</strong> Both share {boy.nakshatraName}. Special examination of Pada and Nadi cancellation applies.
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Footer */}
          <footer className="print-footer">
            <span><strong>e-Jataka</strong> · Vedic Astrology System</span>
            <span>This application is purely for Educational Purposes Only – Not for Commercial Use.</span>
            <span>Page 1 of 2</span>
          </footer>
        </article>

        {/* ====================================================================
            PAGE 2: COMPARATIVE HOROSCOPE CHARTS (D1 & D9)
            Planet fonts enlarged by 40% (.print-matching-planet-tag)
            ==================================================================== */}
        <article className="print-page print-matching-page">
          <div>
            <header className="print-header">
              <div className="print-header-top">
                <h1 className="print-main-title">HOROSCOPE CHARTS (D1 &amp; D9)</h1>
              </div>
              <div className="print-sub-title">Comparative Rasi &amp; Navamsha Analysis</div>
              <hr className="print-header-divider" />
            </header>

            {/* Section 1: Bride (Girl) */}
            <div className="print-section-header">
              Bride: {girl.name || "Bride"} — Rasi (D1) &amp; Navamsha (D9)
            </div>
            <div className="print-charts-row" style={{ marginTop: "6px" }}>
              {/* Girl D1 */}
              <div className="print-chart-box">
                <div className="print-kundali-grid">
                  <div className="print-kundali-center" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
                    <div className="print-kundali-center-title">Bride D1</div>
                    <div className="print-kundali-center-sub">Rasi Chakra</div>
                  </div>
                  {SOUTH_INDIAN_CELLS.map((cell) => {
                    const isLagna = cell.rasiIndex === girl.ascendantRasiIndex;
                    const occupants = girl.d1RasiMap[cell.rasiIndex] || [];
                    return (
                      <div
                        key={`girl-d1-${cell.rasiIndex}`}
                        className={`print-kundali-cell ${isLagna ? "is-lagna" : ""}`}
                        style={{ gridRow: cell.row, gridColumn: cell.col }}
                      >
                        <div className="print-cell-planets">
                          {occupants.map((occ, idx) => (
                            <span key={idx} className="print-matching-planet-tag">
                              {occ.name === "Lagna" ? "La" : formatPlanetShortName(occ.name)}
                              {occ.isRetrograde && <sup>R</sup>}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Girl D9 */}
              <div className="print-chart-box">
                <div className="print-kundali-grid">
                  <div className="print-kundali-center" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
                    <div className="print-kundali-center-title">Bride D9</div>
                    <div className="print-kundali-center-sub">Navamsha</div>
                  </div>
                  {SOUTH_INDIAN_CELLS.map((cell) => {
                    const isLagna = cell.rasiIndex === girl.ascendantNavamshaRasiIndex;
                    const occupants = girl.d9NavamshaMap[cell.rasiIndex] || [];
                    return (
                      <div
                        key={`girl-d9-${cell.rasiIndex}`}
                        className={`print-kundali-cell ${isLagna ? "is-lagna" : ""}`}
                        style={{ gridRow: cell.row, gridColumn: cell.col }}
                      >
                        <div className="print-cell-planets">
                          {occupants.map((occ, idx) => (
                            <span key={idx} className="print-matching-planet-tag">
                              {occ.name === "Lagna" ? "La" : formatPlanetShortName(occ.name)}
                              {occ.isRetrograde && <sup>R</sup>}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Section 2: Groom (Boy) */}
            <div className="print-section-header" style={{ marginTop: "14px" }}>
              Groom: {boy.name || "Groom"} — Rasi (D1) &amp; Navamsha (D9)
            </div>
            <div className="print-charts-row" style={{ marginTop: "6px" }}>
              {/* Boy D1 */}
              <div className="print-chart-box">
                <div className="print-kundali-grid">
                  <div className="print-kundali-center" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
                    <div className="print-kundali-center-title">Groom D1</div>
                    <div className="print-kundali-center-sub">Rasi Chakra</div>
                  </div>
                  {SOUTH_INDIAN_CELLS.map((cell) => {
                    const isLagna = cell.rasiIndex === boy.ascendantRasiIndex;
                    const occupants = boy.d1RasiMap[cell.rasiIndex] || [];
                    return (
                      <div
                        key={`boy-d1-${cell.rasiIndex}`}
                        className={`print-kundali-cell ${isLagna ? "is-lagna" : ""}`}
                        style={{ gridRow: cell.row, gridColumn: cell.col }}
                      >
                        <div className="print-cell-planets">
                          {occupants.map((occ, idx) => (
                            <span key={idx} className="print-matching-planet-tag">
                              {occ.name === "Lagna" ? "La" : formatPlanetShortName(occ.name)}
                              {occ.isRetrograde && <sup>R</sup>}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Boy D9 */}
              <div className="print-chart-box">
                <div className="print-kundali-grid">
                  <div className="print-kundali-center" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
                    <div className="print-kundali-center-title">Groom D9</div>
                    <div className="print-kundali-center-sub">Navamsha</div>
                  </div>
                  {SOUTH_INDIAN_CELLS.map((cell) => {
                    const isLagna = cell.rasiIndex === boy.ascendantNavamshaRasiIndex;
                    const occupants = boy.d9NavamshaMap[cell.rasiIndex] || [];
                    return (
                      <div
                        key={`boy-d9-${cell.rasiIndex}`}
                        className={`print-kundali-cell ${isLagna ? "is-lagna" : ""}`}
                        style={{ gridRow: cell.row, gridColumn: cell.col }}
                      >
                        <div className="print-cell-planets">
                          {occupants.map((occ, idx) => (
                            <span key={idx} className="print-matching-planet-tag">
                              {occ.name === "Lagna" ? "La" : formatPlanetShortName(occ.name)}
                              {occ.isRetrograde && <sup>R</sup>}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <footer className="print-footer">
            <span><strong>e-Jataka</strong> · Vedic Astrology System</span>
            <span>This application is purely for Educational Purposes Only – Not for Commercial Use.</span>
            <span>Page 2 of 2</span>
          </footer>
        </article>
      </div>
    </div>,
    document.body
  );
}
