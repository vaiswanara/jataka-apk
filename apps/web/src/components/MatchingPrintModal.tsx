import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type DetailedPlanetPosition } from "../lib/jataka";
import { type AshtakutaCalculation } from "../lib/ashtakuta";
import { exportReportToPdf, triggerNativePrint } from "../lib/printHelper";
import {
  type PrintLanguage,
  type TranslationSchema,
  getLocale,
  translatePlanetShort,
  translateRashi,
  translateNakshatra,
  translateKootaName,
  translateKootaValue,
} from "../locales";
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

export default function MatchingPrintModal({
  isOpen,
  onClose,
  boy,
  girl,
  ashtakuta,
  ayanamshaLabel,
}: MatchingPrintModalProps) {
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
      const cleanB = (boy.name || "Groom").replace(/[^a-zA-Z0-9_-]/g, "_");
      const cleanG = (girl.name || "Bride").replace(/[^a-zA-Z0-9_-]/g, "_");
      await exportReportToPdf(
        docRef.current,
        `${cleanB}_${cleanG}_Matching_Report.pdf`,
        `${boy.name || "Groom"} & ${girl.name || "Bride"} Compatibility Report`,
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

  const getAdditionalKutaDescription = (ak: {
    name: string;
    brideVal: string;
    groomVal: string;
    status: string;
    description?: string;
  }) => {
    if (lang === "en") return ak.description;
    if (ak.name === "Mahendra") {
      return ak.status === "Favorable"
        ? loc.additionalKootaDescriptions.mahendraFavorable()
        : loc.additionalKootaDescriptions.mahendraAbsent();
    }
    if (ak.name === "Shree Deergha") {
      const match = ak.description?.match(/Distance:\s*(\d+)/i);
      const dist = match ? match[1] : "";
      return loc.additionalKootaDescriptions.shreeDeergha(dist);
    }
    if (ak.name === "Rajju") {
      if (ak.status === "Rajju Dosha") {
        return loc.additionalKootaDescriptions.rajjuDosha(translateKootaValue(ak.brideVal, lang));
      } else {
        return loc.additionalKootaDescriptions.rajjuNoDosha(
          translateKootaValue(ak.brideVal, lang),
          translateKootaValue(ak.groomVal, lang)
        );
      }
    }
    if (ak.name === "Vedha") {
      if (ak.status === "Vedha Dosha") {
        return loc.additionalKootaDescriptions.vedhaDosha(
          translateNakshatra(ak.brideVal, lang),
          translateNakshatra(ak.groomVal, lang)
        );
      } else {
        return loc.additionalKootaDescriptions.vedhaNoDosha();
      }
    }
    return ak.description;
  };

  return createPortal(
    <div className="print-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      {/* Top Floating Control Toolbar */}
      <div className="print-modal-toolbar" onClick={(e) => e.stopPropagation()}>
        <div className="print-toolbar-title">
          <span>{loc.toolbar.matchingTitle}</span>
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
          >
            🖨️ Direct Print
          </button>

          <button type="button" className="btn-print-close" onClick={onClose}>
            {loc.toolbar.closeBtn}
          </button>
        </div>
      </div>

      {/* 2-Page Document Container */}
      <div ref={docRef} className="print-doc-container" onClick={(e) => e.stopPropagation()}>
        {/* ====================================================================
            PAGE 1: ASHTAKUTA SCORES & ANALYSIS
            ==================================================================== */}
        <article className="print-page print-matching-page" data-lang={lang}>
          <div>
            {/* Header */}
            <header className="print-header">
              <div className="print-logo-wrap">
                <img src="./logo.png" alt="e-Jataka" className="print-logo-img" />
              </div>
              <h1 className="print-main-title">{loc.header.matchingMainTitle}</h1>
              <div className="print-sub-title">{loc.header.matchingSubTitle}</div>
              <div style={{ fontSize: "12px", color: "#333333", marginTop: "3px" }}>
                {loc.profile.ayanamsha}: {ayanamshaLabel}
              </div>
              <hr className="print-header-divider" />
            </header>

            {/* Bride & Groom Profile Cards with Lat, Lon, TZ (Bride First, then Groom) */}
            <div className="print-matching-profiles-row">
              <div className="print-matching-profile-card">
                <div className="print-profile-card-header">
                  {loc.profile.bride}: {girl.name || loc.profile.bride}
                </div>
                <div className="print-profile-card-body">
                  <div>
                    <strong>{loc.profile.dob}:</strong> {girl.date} · {girl.time.slice(0, 5)}
                  </div>
                  <div>
                    <strong>{loc.profile.place}:</strong> {girl.cityName}
                  </div>
                  <div style={{ fontSize: "13px", color: "#333333" }}>
                    ({formatCoords(girl.latitude, girl.longitude, girl.timezoneOffset, loc)})
                  </div>
                  <div style={{ marginTop: "4px", borderTop: "1px dashed #ccc", paddingTop: "4px" }}>
                    <strong>{loc.profile.nakshatra}:</strong> {translateNakshatra(girl.nakshatraName, lang)}-{girl.pada}, {translateRashi(girl.rashiIndex, lang)}.
                  </div>
                </div>
              </div>

              <div className="print-matching-profile-card">
                <div className="print-profile-card-header">
                  {loc.profile.groom}: {boy.name || loc.profile.groom}
                </div>
                <div className="print-profile-card-body">
                  <div>
                    <strong>{loc.profile.dob}:</strong> {boy.date} · {boy.time.slice(0, 5)}
                  </div>
                  <div>
                    <strong>{loc.profile.place}:</strong> {boy.cityName}
                  </div>
                  <div style={{ fontSize: "13px", color: "#333333" }}>
                    ({formatCoords(boy.latitude, boy.longitude, boy.timezoneOffset, loc)})
                  </div>
                  <div style={{ marginTop: "4px", borderTop: "1px dashed #ccc", paddingTop: "4px" }}>
                    <strong>{loc.profile.nakshatra}:</strong> {translateNakshatra(boy.nakshatraName, lang)}-{boy.pada}, {translateRashi(boy.rashiIndex, lang)}.
                  </div>
                </div>
              </div>
            </div>

            {/* Ashtakuta 8 Kootas Table */}
            <div className="print-section-header print-kootas-header">
              {loc.ashtakuta.sectionHeader}
            </div>
            <table className="print-table">
              <thead>
                <tr>
                  <th style={{ width: "20%" }}>{loc.ashtakuta.kootaCol}</th>
                  <th style={{ width: "28%" }}>{girl.name?.trim() || loc.profile.bride}</th>
                  <th style={{ width: "28%" }}>{boy.name?.trim() || loc.profile.groom}</th>
                  <th className="text-center" style={{ width: "11%" }}>{loc.ashtakuta.maxCol}</th>
                  <th className="text-center" style={{ width: "13%" }}>{loc.ashtakuta.obtainedCol}</th>
                </tr>
              </thead>
              <tbody>
                {ashtakuta.kutas.map((k) => (
                  <tr key={k.name}>
                    <td className="font-bold">{translateKootaName(k.name, lang)}</td>
                    <td>{translateKootaValue(k.brideVal, lang)}</td>
                    <td>{translateKootaValue(k.groomVal, lang)}</td>
                    <td className="text-center">{k.max}</td>
                    <td className="text-center font-bold">{k.score}</td>
                  </tr>
                ))}
                {/* Total Row */}
                <tr style={{ background: "#f2f2f2", fontWeight: 800 }}>
                  <td colSpan={3} className="font-bold">{loc.ashtakuta.totalScoreLabel}</td>
                  <td className="text-center font-bold">{ashtakuta.maxScore}</td>
                  <td className="text-center font-bold">
                    {ashtakuta.totalScore} ({ashtakuta.percentage}%)
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Exceptions & Additional Kootas Box */}
            <div className="print-notes-box">
              <div className="print-notes-title">{loc.ashtakuta.exceptionsHeader}</div>
              <ul>
                {ashtakuta.additionalKutas?.map((ak) => {
                  const desc = getAdditionalKutaDescription(ak);
                  return (
                    <li key={ak.name}>
                      <strong>{translateKootaName(ak.name, lang)}:</strong> {translateKootaValue(ak.status, lang)} ({loc.profile.bride}: {translateKootaValue(ak.brideVal, lang)}; {loc.profile.groom}: {translateKootaValue(ak.groomVal, lang)})
                      {desc ? ` — ${desc}` : ""}
                    </li>
                  );
                })}
                {ashtakuta.exceptions?.amshaNadi && (
                  <li>
                    {loc.ashtakuta.amshaNadiNote(
                      translateKootaValue(ashtakuta.exceptions.amshaNadi.bride, lang),
                      translateKootaValue(ashtakuta.exceptions.amshaNadi.groom, lang)
                    )}
                  </li>
                )}
                {ashtakuta.exceptions?.amshaMaitri && (
                  <li>
                    {loc.ashtakuta.amshaMaitriNote(
                      translateKootaValue(ashtakuta.exceptions.amshaMaitri.bride, lang),
                      translateKootaValue(ashtakuta.exceptions.amshaMaitri.groom, lang)
                    )}
                  </li>
                )}
                {boy.nakshatraName === girl.nakshatraName && (
                  <li>
                    {loc.ashtakuta.sameNakshatraNote(translateNakshatra(boy.nakshatraName, lang))}
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Footer */}
          <footer className="print-footer">
            <span><strong>{loc.footer.systemTitle}</strong></span>
            <span>{loc.footer.educationalDisclaimer}</span>
            <span>{loc.footer.pageOf(1, 2)}</span>
          </footer>
        </article>

        {/* ====================================================================
            PAGE 2: COMPARATIVE HOROSCOPE CHARTS (D1 & D9)
            ==================================================================== */}
        <article className="print-page print-matching-page" data-lang={lang}>
          <div>
            <header className="print-header">
              <div className="print-header-top">
                <h1 className="print-main-title">{loc.header.chartsTitle}</h1>
              </div>
              <div className="print-sub-title">{loc.header.chartsSubTitle}</div>
              <hr className="print-header-divider" />
            </header>

            {/* Section 1: Bride (Girl) */}
            <div className="print-section-header">
              {loc.charts.sectionHeaderBride(girl.name || loc.profile.bride)}
            </div>
            <div className="print-charts-row" style={{ marginTop: "6px" }}>
              {/* Girl D1 */}
              <div className="print-chart-box">
                <div className="print-kundali-grid">
                  <div className="print-kundali-center" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
                    <div className="print-kundali-center-title">{girl.name || loc.profile.bride} D1</div>
                    <div className="print-kundali-center-sub">{loc.charts.d1CenterTitle}</div>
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
                              {translatePlanetShort(occ.name, lang)}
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
                    <div className="print-kundali-center-title">{girl.name || loc.profile.bride} D9</div>
                    <div className="print-kundali-center-sub">{loc.charts.d9CenterTitle}</div>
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
                              {translatePlanetShort(occ.name, lang)}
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
              {loc.charts.sectionHeaderGroom(boy.name || loc.profile.groom)}
            </div>
            <div className="print-charts-row" style={{ marginTop: "6px" }}>
              {/* Boy D1 */}
              <div className="print-chart-box">
                <div className="print-kundali-grid">
                  <div className="print-kundali-center" style={{ gridRow: "2 / 4", gridColumn: "2 / 4" }}>
                    <div className="print-kundali-center-title">{boy.name || loc.profile.groom} D1</div>
                    <div className="print-kundali-center-sub">{loc.charts.d1CenterTitle}</div>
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
                              {translatePlanetShort(occ.name, lang)}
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
                    <div className="print-kundali-center-title">{boy.name || loc.profile.groom} D9</div>
                    <div className="print-kundali-center-sub">{loc.charts.d9CenterTitle}</div>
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
                              {translatePlanetShort(occ.name, lang)}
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
            <span><strong>{loc.footer.systemTitle}</strong></span>
            <span>{loc.footer.educationalDisclaimer}</span>
            <span>{loc.footer.pageOf(2, 2)}</span>
          </footer>
        </article>
      </div>
    </div>,
    document.body
  );
}
