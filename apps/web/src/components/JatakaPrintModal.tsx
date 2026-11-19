import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type JatakaCalculationResult } from "../lib/jataka";
import { AYANAMSHAS } from "../engine/panchangam";
import {
  exportReportToPdf,
  triggerNativePrint,
} from "../lib/printHelper";
import {
  type PrintLanguage,
  type TranslationSchema,
  getLocale,
  translatePlanet,
  translatePlanetShort,
  translateRashi,
  translateNakshatra,
  translateGender,
  translatePanchanga,
} from "../locales";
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
  shareUrl?: string;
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

function formatCoords(lat: number, lon: number, tz: number, loc: TranslationSchema): string {
  const latStr = `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? "N" : "S"}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? "E" : "W"}`;
  const tzSign = tz >= 0 ? "+" : "-";
  const absTz = Math.abs(tz);
  const tzH = Math.floor(absTz);
  const tzM = Math.round((absTz - tzH) * 60);
  const tzStr = `${tzSign}${String(tzH).padStart(2, "0")}:${String(tzM).padStart(2, "0")}`;
  return `${loc.profile.lat}: ${latStr} · ${loc.profile.lon}: ${lonStr} · ${loc.profile.tz}: ${tzStr}`;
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
  const docRef = useRef<HTMLDivElement>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfProgressText, setPdfProgressText] = useState("");
  const [lang, setLang] = useState<PrintLanguage>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("ejataka-print-lang") as PrintLanguage;
      if (saved === "en" || saved === "te" || saved === "kn") return saved;
    }
    return "en";
  });

  const handleLangChange = (newLang: PrintLanguage) => {
    setLang(newLang);
    try {
      localStorage.setItem("ejataka-print-lang", newLang);
    } catch {}
  };

  const loc = getLocale(lang);

  const handleExportPdf = async () => {
    if (!docRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    setPdfProgressText("Preparing…");
    try {
      const cleanName = (personName || "Horoscope").replace(/[^a-zA-Z0-9_-]/g, "_");
      await exportReportToPdf(
        docRef.current,
        `${cleanName}_Kundali_Report.pdf`,
        `${personName || "Horoscope"} Kundali Report`,
        (msg) => setPdfProgressText(msg)
      );
    } catch (e) {
      alert("Could not generate PDF. Please try the Direct Print option.");
    } finally {
      setIsExportingPdf(false);
      setPdfProgressText("");
    }
  };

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
  const panchangaStr = translatePanchanga(
    p.tithi.name,
    p.tithi.paksha,
    p.vara.name,
    p.nakshatra.name,
    p.nakshatra.pada,
    p.yoga.name,
    p.karana.name,
    lang
  );

  const formatStatus = (isRetrograde: boolean, isCombust: boolean, isLagna: boolean = false) => {
    if (isLagna) return loc.planetaryPositions.ascendantStatus;
    const parts: string[] = [];
    if (isRetrograde) parts.push(loc.planetaryPositions.retrogradeStatus);
    if (isCombust) parts.push(loc.planetaryPositions.combustStatus);
    return parts.length > 0 ? parts.join(", ") : loc.planetaryPositions.directStatus;
  };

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
      name: translatePlanet("Lagna", lang),
      rasi: translateRashi(result.ascendant.rasiIndex, lang),
      degFormatted: result.ascendant.degMin,
      nakshatra: translateNakshatra(result.ascendant.nakshatraName, lang),
      pada: result.ascendant.pada,
      status: formatStatus(false, false, true),
    },
    ...result.planets.map((pl) => ({
      name: translatePlanet(pl.name, lang),
      rasi: translateRashi(pl.rasiIndex, lang),
      degFormatted: pl.degMin,
      nakshatra: translateNakshatra(pl.nakshatraName, lang),
      pada: pl.pada,
      status: formatStatus(pl.isRetrograde, pl.isCombust, false),
    })),
  ];

  return createPortal(
    <div className="print-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      {/* Top Floating Control Toolbar */}
      <div className="print-modal-toolbar" onClick={(e) => e.stopPropagation()}>
        <div className="print-toolbar-title">
          <span>{loc.toolbar.jatakaTitle}</span>
          <span style={{ fontSize: "12px", color: "#94a3b8" }}>{loc.toolbar.bwOptimized}</span>
        </div>
        <div className="print-toolbar-actions">
          {/* Language Switcher: English, Telugu, Kannada */}
          <div className="print-lang-group" title={loc.toolbar.language}>
            <button
              type="button"
              className={`print-lang-btn ${lang === "en" ? "active" : ""}`}
              onClick={() => handleLangChange("en")}
            >
              English
            </button>
            <button
              type="button"
              className={`print-lang-btn ${lang === "te" ? "active" : ""}`}
              onClick={() => handleLangChange("te")}
            >
              తెలుగు
            </button>
            <button
              type="button"
              className={`print-lang-btn ${lang === "kn" ? "active" : ""}`}
              onClick={() => handleLangChange("kn")}
            >
              ಕನ್ನಡ
            </button>
          </div>

          {/* Action 1: High-DPI PDF Download & Mobile AirPrint / Share Sheet */}
          <button
            type="button"
            className="btn-print-primary"
            onClick={handleExportPdf}
            disabled={isExportingPdf}
            title="Download PDF or Share/AirPrint on iPhone"
          >
            {isExportingPdf ? `⏳ ${pdfProgressText}` : "📥 Download / Share PDF"}
          </button>

          {/* Action 2: Direct Print for Desktop */}
          <button
            type="button"
            className="btn-print-secondary"
            onClick={triggerNativePrint}
            title="Open browser print dialog"
            style={{
              background: "#334155",
              color: "#ffffff",
              border: "1px solid #475569",
              padding: "8px 14px",
              borderRadius: "8px",
              fontWeight: 600,
              cursor: "pointer",
              fontSize: "13.5px",
            }}
          >
            🖨️ Direct Print
          </button>

          <button type="button" className="btn-print-close" onClick={onClose}>
            {loc.toolbar.closeBtn}
          </button>
        </div>
      </div>

      {/* 3-Page Document Container */}
      <div ref={docRef} className="print-doc-container" onClick={(e) => e.stopPropagation()}>
        {/* ====================================================================
            PAGE 1: RASI, NAVAMSHA & PLANETARY POSITIONS
            ==================================================================== */}
        <article className="print-page" data-lang={lang}>
          <div>
            {/* Header */}
            <header className="print-header">
              <div className="print-logo-wrap">
                <img src="./logo.png" alt="e-Jataka" className="print-logo-img" />
              </div>
              <h1 className="print-main-title">
                {personName.trim() ? personName.toUpperCase() : loc.header.jatakaDefaultName}
              </h1>
              <div className="print-sub-title">{loc.header.jatakaSubTitle}</div>
              <hr className="print-header-divider" />
              <div className="print-sloka" style={{ whiteSpace: "pre-line" }}>
                {loc.header.slokaText}
              </div>
            </header>

            {/* Birth Details Strip with Lat, Lon, TZ */}
            <section className="print-info-grid">
              <div className="print-info-row">
                <div className="print-info-item">
                  <strong>{loc.profile.dob}:</strong> {dateStr}
                </div>
                <div className="print-info-item">
                  <strong>{loc.profile.time}:</strong> {timeStr}
                </div>
                <div className="print-info-item">
                  <strong>{loc.profile.place}:</strong> {cityName} ({formatCoords(latitude, longitude, timezoneOffset, loc)})
                </div>
                {gender && (
                  <div className="print-info-item">
                    <strong>{loc.profile.gender}:</strong> {translateGender(gender, lang)}
                  </div>
                )}
              </div>
              <div className="print-info-row">
                <div className="print-info-item">
                  <strong>{loc.profile.panchanga}:</strong> {panchangaStr}
                </div>
              </div>
              <div className="print-info-row">
                <div className="print-info-item">
                  <strong>{loc.profile.ayanamsha}:</strong> {ayanamshaLabel}
                </div>
              </div>
            </section>

            {/* Dual South Indian Charts: D1 Rasi & D9 Navamsha */}
            <div className="print-charts-row">
              {/* D1 Rasi Chakra */}
              <div className="print-chart-box">
                <div className="print-kundali-grid">
                  <div className="print-kundali-center" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
                    <div className="print-kundali-center-title">{loc.charts.d1CenterTitle}</div>
                    <div className="print-kundali-center-sub">{loc.charts.d1CenterSub}</div>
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
                            const sName = isLg ? translatePlanetShort("Lagna", lang) : translatePlanetShort(occ.name, lang);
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
                    <div className="print-kundali-center-title">{loc.charts.d9CenterTitle}</div>
                    <div className="print-kundali-center-sub">{loc.charts.d9CenterSub}</div>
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
                            const sName = isLg ? translatePlanetShort("Lagna", lang) : translatePlanetShort(occ.name, lang);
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

            {/* Planetary Positions Table */}
            <div className="print-section-header">{loc.planetaryPositions.sectionHeader}</div>
            <table className="print-table">
              <thead>
                <tr>
                  <th>{loc.planetaryPositions.planetCol}</th>
                  <th className="text-right">{loc.planetaryPositions.degCol}</th>
                  <th>{loc.planetaryPositions.nakCol}</th>
                  <th className="text-center">{loc.planetaryPositions.padaCol}</th>
                  <th>{loc.planetaryPositions.rashiCol}</th>
                  <th>{loc.planetaryPositions.statusCol}</th>
                </tr>
              </thead>
              <tbody>
                {allGrahas.map((g, idx) => (
                  <tr key={idx}>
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
            <span><strong>{loc.footer.systemTitle}</strong></span>
            <span>{loc.footer.educationalDisclaimer}</span>
            <span>{loc.footer.pageOf(1, 3)}</span>
          </footer>
        </article>

        {/* ====================================================================
            PAGE 2: VIMSHOTTARI DASHA & BHUKTI
            ==================================================================== */}
        <article className="print-page" data-lang={lang}>
          <div>
            <header className="print-header">
              <div className="print-header-top">
                <h1 className="print-main-title">
                  {personName.trim() ? `${personName.toUpperCase()} — ` : ""}{loc.header.dashaMainTitle}
                </h1>
              </div>
              <div className="print-sub-title">{loc.header.dashaSubTitle}</div>
              <hr className="print-header-divider" />
              {result.dashaBalance && (
                <div style={{ fontSize: "11px", fontWeight: 700, textAlign: "center", marginBottom: "4px" }}>
                  {loc.dasha.balanceAtBirth(
                    translatePlanet(result.dashaBalance.lord, lang),
                    result.dashaBalance.years,
                    result.dashaBalance.months,
                    result.dashaBalance.days
                  )}
                </div>
              )}
            </header>

            {/* 3x3 Grid of 9 Mahadasha Cards */}
            <div className="print-dasha-grid">
              {result.mahadashas.map((md) => (
                <div className="print-dasha-card" key={md.lord}>
                  <div className="print-dasha-card-header">
                    <span>{translatePlanet(md.lord, lang)}</span>
                    <span>{loc.dasha.endsPrefix}: {formatDateYMD(md.endDate)}</span>
                  </div>
                  <div className="print-dasha-card-content">
                    {md.antardashas.map((ad) => (
                      <div className="print-dasha-row" key={`${md.lord}-${ad.lord}`}>
                        <span>{translatePlanet(ad.lord, lang)}</span>
                        <span>{formatDateYMD(ad.endDate)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <footer className="print-footer">
            <span><strong>{loc.footer.systemTitle}</strong></span>
            <span>{loc.footer.educationalDisclaimer}</span>
            <span>{loc.footer.pageOf(2, 3)}</span>
          </footer>
        </article>

        {/* ====================================================================
            PAGE 3: PLANETARY STRENGTH & ASHTAKAVARGA
            ==================================================================== */}
        <article className="print-page" data-lang={lang}>
          <div>
            <header className="print-header">
              <div className="print-header-top">
                <h1 className="print-main-title">{loc.header.shadbalaMainTitle}</h1>
              </div>
              <div className="print-sub-title">{loc.header.shadbalaSubTitle}</div>
              <hr className="print-header-divider" />
            </header>

            {/* Shadbala Table */}
            <div className="print-section-header">{loc.shadbala.sectionHeader}</div>
            <table className="print-table">
              <thead>
                <tr>
                  <th>{loc.shadbala.planetCol}</th>
                  <th className="text-right">{loc.shadbala.sthana}</th>
                  <th className="text-right">{loc.shadbala.dig}</th>
                  <th className="text-right">{loc.shadbala.kala}</th>
                  <th className="text-right">{loc.shadbala.chesta}</th>
                  <th className="text-right">{loc.shadbala.naisargika}</th>
                  <th className="text-right">{loc.shadbala.drik}</th>
                  <th className="text-right">{loc.shadbala.totalVirupas}</th>
                  <th className="text-right">{loc.shadbala.rupas}</th>
                  <th className="text-center">{loc.shadbala.status}</th>
                </tr>
              </thead>
              <tbody>
                {result.shadbala.map((sb) => (
                  <tr key={sb.id}>
                    <td className="font-bold">{translatePlanet(sb.name, lang)}</td>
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
                    <td className="text-center">{sb.isStrong ? loc.shadbala.strong : loc.shadbala.moderate}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Ashtakavarga 4x2 Grid */}
            <div className="print-section-header" style={{ marginTop: "14px" }}>
              {loc.ashtakavarga.sectionHeader}
            </div>
            <div className="print-ashtakavarga-grid">
              {/* 1. Sarvashtakavarga (SAV) */}
              <div className="print-av-card">
                <div className="print-av-grid">
                  <div className="print-av-center" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
                    <div className="print-av-center-title">{loc.ashtakavarga.savCenterTitle}</div>
                    <div className="print-av-center-sub">
                      {loc.ashtakavarga.savTotalPrefix} {result.ashtakavarga.sarvashtakavarga.total}
                    </div>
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
                      <div className="print-av-center-title">
                        {loc.ashtakavarga.bavCenterTitle(translatePlanetShort(bavPlanet.name || bavPlanet.shortName, lang))}
                      </div>
                      <div className="print-av-center-sub">
                        {loc.ashtakavarga.bavTotalPrefix} {bavPlanet.total}
                      </div>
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
            <span><strong>{loc.footer.systemTitle}</strong></span>
            <span>{loc.footer.educationalDisclaimer}</span>
            <span>{loc.footer.pageOf(3, 3)}</span>
          </footer>
        </article>
      </div>
    </div>,
    document.body
  );
}
