import { useEffect } from "react";
import { createPortal } from "react-dom";
import { type JatakaCalculationResult } from "../lib/jataka";
import { formatPlanetName, formatPlanetShortName, formatRashiName } from "../lib/settings";
import { AYANAMSHAS } from "../engine/panchangam";
import "../styles/printReport.css";

interface JatakaPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  personName: string;
  gender: string;
  dateStr: string;
  timeStr: string;
  cityName: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
  result: JatakaCalculationResult;
}

const SOUTH_INDIAN_CELLS: Array<{ row: number; col: number; rasiIndex: number }> = [
  { row: 1, col: 1, rasiIndex: 11 }, // Pisces / Meena
  { row: 1, col: 2, rasiIndex: 0 },  // Aries / Mesha
  { row: 1, col: 3, rasiIndex: 1 },  // Taurus / Vrishabha
  { row: 1, col: 4, rasiIndex: 2 },  // Gemini / Mithuna

  { row: 2, col: 1, rasiIndex: 10 }, // Aquarius / Kumbha
  { row: 2, col: 4, rasiIndex: 3 },  // Cancer / Karka

  { row: 3, col: 1, rasiIndex: 9 },  // Capricorn / Makara
  { row: 3, col: 4, rasiIndex: 4 },  // Leo / Simha

  { row: 4, col: 1, rasiIndex: 8 },  // Sagittarius / Dhanus
  { row: 4, col: 2, rasiIndex: 7 },  // Scorpio / Vrischika
  { row: 4, col: 3, rasiIndex: 6 },  // Libra / Tula
  { row: 4, col: 4, rasiIndex: 5 },  // Virgo / Kanya
];

function formatDateYMD(d: Date | string): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  if (isNaN(dt.getTime())) return "";
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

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

export default function JatakaPrintModal({
  isOpen,
  onClose,
  personName,
  gender,
  dateStr,
  timeStr,
  cityName,
  latitude,
  longitude,
  timezoneOffset,
  result,
}: JatakaPrintModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  const ayanamshaLabel =
    AYANAMSHAS.find((a) => a.value === result.ayanamshaMode)?.label ?? "Lahiri (Chitrapaksha)";

  // Format Panchanga at birth
  const p = result.birthPanchanga;
  const panchangaStr = `${p.tithi.name} (${p.tithi.paksha}) · ${p.vara.name} · ${p.nakshatra.name} (Pada ${p.nakshatra.pada}) · ${p.yoga.name} · ${p.karana.name}`;

  // Complete Graha list including Lagna
  const allGrahas: Array<{
    name: string;
    rasi: string;
    degFormatted: string;
    nakshatra: string;
    pada: number;
    status: string;
  }> = [
    {
      name: "Lagna",
      rasi: formatRashiName(result.ascendant.rasiIndex),
      degFormatted: result.ascendant.degMin,
      nakshatra: result.ascendant.nakshatraName,
      pada: result.ascendant.pada,
      status: "Ascendant",
    },
    ...result.planets.map((pl) => ({
      name: formatPlanetName(pl.name),
      rasi: formatRashiName(pl.rasiIndex),
      degFormatted: pl.degMin,
      nakshatra: pl.nakshatraName,
      pada: pl.pada,
      status: [
        pl.isRetrograde ? "Retrograde (R)" : "",
        pl.isCombust ? "Combust (C)" : "",
      ]
        .filter(Boolean)
        .join(", ") || "Direct",
    })),
  ];

  return createPortal(
    <div className="print-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      {/* Top Floating Control Toolbar */}
      <div className="print-modal-toolbar" onClick={(e) => e.stopPropagation()}>
        <div className="print-toolbar-title">
          <span>🖨️ A4 Print &amp; PDF Export</span>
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

      {/* 3-Page Document Container */}
      <div className="print-doc-container" onClick={(e) => e.stopPropagation()}>
        {/* ====================================================================
            PAGE 1: RASI, NAVAMSHA & PLANETARY POSITIONS
            ==================================================================== */}
        <article className="print-page">
          <div>
            {/* Header: Logo centered on top, enlarged by 40% */}
            <header className="print-header">
              <div className="print-logo-wrap">
                <img src="/logo.png" alt="e-Jataka" className="print-logo-img" />
              </div>
              <h1 className="print-main-title">
                {personName.trim() ? personName.toUpperCase() : "JAATHAKA"}
              </h1>
              <div className="print-sub-title">Natal Chart &amp; Planetary Details</div>
              <hr className="print-header-divider" />
              <div className="print-sloka">
                jananī janmasaukhyānāṁ vardhinī kulasampadām |<br />
                padavī pūrvapuṇyānāṁ likhyate janmapatrikā ||
              </div>
            </header>

            {/* Birth Details Strip with Lat, Lon, TZ */}
            <section className="print-info-grid">
              <div className="print-info-row">
                <div className="print-info-item">
                  <strong>Date:</strong> {dateStr}
                </div>
                <div className="print-info-item">
                  <strong>Time:</strong> {timeStr}
                </div>
                <div className="print-info-item">
                  <strong>Place:</strong> {cityName} ({formatCoords(latitude, longitude, timezoneOffset)})
                </div>
                {gender && (
                  <div className="print-info-item">
                    <strong>Gender:</strong> {gender}
                  </div>
                )}
              </div>
              <div className="print-info-row">
                <div className="print-info-item">
                  <strong>Panchanga:</strong> {panchangaStr}
                </div>
              </div>
              <div className="print-info-row">
                <div className="print-info-item">
                  <strong>Ayanamsha:</strong> {ayanamshaLabel}
                </div>
              </div>
            </section>

            {/* Dual South Indian Charts: D1 Rasi & D9 Navamsha */}
            <div className="print-charts-row">
              {/* D1 Rasi Chakra */}
              <div className="print-chart-box">
                <div className="print-kundali-grid">
                  <div className="print-kundali-center" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
                    <div className="print-kundali-center-title">Rasi Chakra</div>
                    <div className="print-kundali-center-sub">(D1)</div>
                  </div>
                  {SOUTH_INDIAN_CELLS.map((cell) => {
                    const isLagna = cell.rasiIndex === result.ascendant.rasiIndex;
                    const occupants = result.d1RasiMap[cell.rasiIndex] || [];
                    return (
                      <div
                        key={`d1-${cell.rasiIndex}`}
                        className={`print-kundali-cell ${isLagna ? "is-lagna" : ""}`}
                        style={{ gridRow: cell.row, gridColumn: cell.col }}
                      >
                        <div className="print-cell-planets">
                          {occupants.map((occ, idx) => {
                            const isLg = occ.name === "Lagna";
                            const sName = isLg ? "La" : formatPlanetShortName(occ.name);
                            return (
                              <span key={idx} className="print-planet-tag">
                                {sName}
                                {occ.isRetrograde && <sup>R</sup>}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* D9 Navamsha */}
              <div className="print-chart-box">
                <div className="print-kundali-grid">
                  <div className="print-kundali-center" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
                    <div className="print-kundali-center-title">Navamsha</div>
                    <div className="print-kundali-center-sub">(D9)</div>
                  </div>
                  {SOUTH_INDIAN_CELLS.map((cell) => {
                    const isLagna = cell.rasiIndex === result.ascendant.navamshaRasiIndex;
                    const occupants = result.d9NavamshaMap[cell.rasiIndex] || [];
                    return (
                      <div
                        key={`d9-${cell.rasiIndex}`}
                        className={`print-kundali-cell ${isLagna ? "is-lagna" : ""}`}
                        style={{ gridRow: cell.row, gridColumn: cell.col }}
                      >
                        <div className="print-cell-planets">
                          {occupants.map((occ, idx) => {
                            const isLg = occ.name === "Lagna";
                            const sName = isLg ? "La" : formatPlanetShortName(occ.name);
                            return (
                              <span key={idx} className="print-planet-tag">
                                {sName}
                                {occ.isRetrograde && <sup>R</sup>}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Planetary Positions Table in exact requested column order:
                Planet, Degree, Nakshatra, Pada, Rashi (Sign), Status */}
            <div className="print-section-header">Planetary Positions (Graha Sphuta)</div>
            <table className="print-table">
              <thead>
                <tr>
                  <th>Planet</th>
                  <th className="text-right">Degree</th>
                  <th>Nakshatra</th>
                  <th className="text-center">Pada</th>
                  <th>Rashi (Sign)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {allGrahas.map((g) => (
                  <tr key={g.name}>
                    <td className="font-bold">{g.name}</td>
                    <td className="text-right">{g.degFormatted}</td>
                    <td>{g.nakshatra}</td>
                    <td className="text-center">{g.pada}</td>
                    <td>{g.rasi}</td>
                    <td>{g.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <footer className="print-footer">
            <span><strong>e-Jataka</strong> · Vedic Astrology System</span>
            <span>This application is purely for Educational Purposes Only – Not for Commercial Use.</span>
            <span>Page 1 of 3</span>
          </footer>
        </article>

        {/* ====================================================================
            PAGE 2: VIMSHOTTARI DASHA & BHUKTI
            ==================================================================== */}
        <article className="print-page">
          <div>
            <header className="print-header">
              <div className="print-header-top">
                <h1 className="print-main-title">
                  {personName.trim() ? `${personName.toUpperCase()} — ` : ""}VIMSHOTTARI DASHA (MD &amp; AD)
                </h1>
              </div>
              <div className="print-sub-title">Complete Mahadasha &amp; Antardasha Chronology</div>
              <hr className="print-header-divider" />
              {result.dashaBalance && (
                <div style={{ fontSize: "11px", fontWeight: 700, textAlign: "center", marginBottom: "4px" }}>
                  Dasha Balance at Birth: {formatPlanetName(result.dashaBalance.lord)} —{" "}
                  {result.dashaBalance.years}y {result.dashaBalance.months}m {result.dashaBalance.days}d
                </div>
              )}
            </header>

            {/* 3x3 Grid of 9 Mahadasha Cards */}
            <div className="print-dasha-grid">
              {result.mahadashas.map((md) => (
                <div className="print-dasha-card" key={md.lord}>
                  <div className="print-dasha-card-header">
                    <span>{formatPlanetName(md.lord)}</span>
                    <span>Ends: {formatDateYMD(md.endDate)}</span>
                  </div>
                  <div className="print-dasha-card-content">
                    {md.antardashas.map((ad) => (
                      <div className="print-dasha-row" key={`${md.lord}-${ad.lord}`}>
                        <span>{formatPlanetName(ad.lord)}</span>
                        <span>{formatDateYMD(ad.endDate)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <footer className="print-footer">
            <span><strong>e-Jataka</strong> · Vedic Astrology System</span>
            <span>This application is purely for Educational Purposes Only – Not for Commercial Use.</span>
            <span>Page 2 of 3</span>
          </footer>
        </article>

        {/* ====================================================================
            PAGE 3: PLANETARY STRENGTH & ASHTAKAVARGA
            ==================================================================== */}
        <article className="print-page">
          <div>
            <header className="print-header">
              <div className="print-header-top">
                <h1 className="print-main-title">PLANETARY STRENGTH &amp; ASHTAKAVARGA</h1>
              </div>
              <div className="print-sub-title">Shadbala &amp; Ashtakavarga Bindu Analysis</div>
              <hr className="print-header-divider" />
            </header>

            {/* Shadbala Table */}
            <div className="print-section-header">Shadbala (Six-Fold Planetary Strengths)</div>
            <table className="print-table">
              <thead>
                <tr>
                  <th>Planet</th>
                  <th className="text-right">Sthana</th>
                  <th className="text-right">Dig</th>
                  <th className="text-right">Kala</th>
                  <th className="text-right">Chesta</th>
                  <th className="text-right">Naisargika</th>
                  <th className="text-right">Drik</th>
                  <th className="text-right">Total (Virupas)</th>
                  <th className="text-right">Rupas</th>
                  <th className="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {result.shadbala.map((sb) => (
                  <tr key={sb.id}>
                    <td className="font-bold">{formatPlanetName(sb.name)}</td>
                    <td className="text-right">{sb.sthanaBala.toFixed(1)}</td>
                    <td className="text-right">{sb.digBala.toFixed(1)}</td>
                    <td className="text-right">{sb.kalaBala.toFixed(1)}</td>
                    <td className="text-right">{sb.chestaBala.toFixed(1)}</td>
                    <td className="text-right">{sb.naisargikaBala.toFixed(1)}</td>
                    <td className="text-right">
                      {sb.drikBala > 0 ? `+${sb.drikBala.toFixed(1)}` : sb.drikBala.toFixed(1)}
                    </td>
                    <td className="text-right font-bold">{sb.totalVirupas.toFixed(1)}</td>
                    <td className="text-right font-bold">{sb.totalRupas.toFixed(2)}</td>
                    <td className="text-center">{sb.isStrong ? "Strong" : "Moderate"}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Ashtakavarga 4x2 Grid */}
            <div className="print-section-header" style={{ marginTop: "14px" }}>
              Ashtakavarga Charts (Bindu Distribution)
            </div>
            <div className="print-ashtakavarga-grid">
              {/* 1. Sarvashtakavarga (SAV) */}
              <div className="print-av-card">
                <div className="print-av-grid">
                  <div className="print-av-center" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
                    <div className="print-av-center-title">SAV</div>
                    <div className="print-av-center-sub">Total {result.ashtakavarga.sarvashtakavarga.total}</div>
                  </div>
                  {SOUTH_INDIAN_CELLS.map((cell) => (
                    <div
                      key={`sav-${cell.rasiIndex}`}
                      className="print-av-cell"
                      style={{ gridRow: cell.row, gridColumn: cell.col }}
                    >
                      {result.ashtakavarga.sarvashtakavarga.bindus[cell.rasiIndex] ?? "-"}
                    </div>
                  ))}
                </div>
              </div>

              {/* 2 to 8: Bhinna Ashtakavarga (BAV) for 7 Planets */}
              {result.ashtakavarga.bav.map((bavPlanet) => (
                <div className="print-av-card" key={bavPlanet.planetId}>
                  <div className="print-av-grid">
                    <div className="print-av-center" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
                      <div className="print-av-center-title">{bavPlanet.shortName} BAV</div>
                      <div className="print-av-center-sub">Total {bavPlanet.total}</div>
                    </div>
                    {SOUTH_INDIAN_CELLS.map((cell) => (
                      <div
                        key={`bav-${bavPlanet.planetId}-${cell.rasiIndex}`}
                        className="print-av-cell"
                        style={{ gridRow: cell.row, gridColumn: cell.col }}
                      >
                        {bavPlanet.bindus[cell.rasiIndex] ?? "-"}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <footer className="print-footer">
            <span><strong>e-Jataka</strong> · Vedic Astrology System</span>
            <span>This application is purely for Educational Purposes Only – Not for Commercial Use.</span>
            <span>Page 3 of 3</span>
          </footer>
        </article>
      </div>
    </div>,
    document.body
  );
}
