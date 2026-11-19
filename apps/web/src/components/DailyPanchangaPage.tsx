import { useState, useMemo, useEffect } from "react";
import { cityByKey } from "../engine/cities";
import {
  computePanchang,
  computeBirthPanchanga,
  computePlanets,
  julianDay,
  type AyanamshaMode,
  type PanchangSnapshot,
} from "../engine/panchangam";
import { localToUtc, nowLocal } from "../lib/format";
import { readAppSettings } from "../lib/settings";
import {
  calculateVarjyamWindows,
  calculateDurmuhurthaWindows,
  calculateVedicCalendarDetails,
  formatTime12,
  formatEndDateTime,
  formatEndDetails,
  getNextTithiName,
  getNextNakshatraName,
  getNextYogaName,
  VARA_NAMES_SHORT,
} from "../lib/panchangaMath";
import SankalpaModal from "./SankalpaModal";

interface DailyPanchangaPageProps {
  theme: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
  initialOpenSankalpa?: boolean;
}

export default function DailyPanchangaPage({
  theme,
  initialOpenSankalpa = false,
}: DailyPanchangaPageProps) {
  // Read application settings (default city and ayanamsha from Settings > General)
  const settings = readAppSettings();
  const ayanamsha: AyanamshaMode = (settings.ayanamsha as AyanamshaMode) || 1;
  const city = cityByKey(settings.defaultCityKey);

  // Initial date & time from city's timezone
  const initialLocal = useMemo(() => nowLocal(city.timeZone), [city.timeZone]);
  const [dateStr, setDateStr] = useState<string>(initialLocal.date);
  const [timeStr, setTimeStr] = useState<string>(initialLocal.time);

  // Accordion toggle states
  const [panchangaDetailsOpen, setPanchangaDetailsOpen] = useState(true);
  const [inauspiciousTimesOpen, setInauspiciousTimesOpen] = useState(true);
  const [sankalpaModalOpen, setSankalpaModalOpen] = useState(Boolean(initialOpenSankalpa));

  useEffect(() => {
    if (initialOpenSankalpa) {
      setSankalpaModalOpen(true);
    }
  }, [initialOpenSankalpa]);

  // Handle "Now / Refresh"
  const handleResetToNow = () => {
    const cur = nowLocal(city.timeZone);
    setDateStr(cur.date);
    setTimeStr(cur.time);
  };

  // Navigate Date backward / forward by 1 day
  const handlePrevDay = () => {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!y || !m || !d) return;
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() - 1);
    const newY = dt.getFullYear();
    const newM = String(dt.getMonth() + 1).padStart(2, "0");
    const newD = String(dt.getDate()).padStart(2, "0");
    setDateStr(`${newY}-${newM}-${newD}`);
  };

  const handleNextDay = () => {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!y || !m || !d) return;
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + 1);
    const newY = dt.getFullYear();
    const newM = String(dt.getMonth() + 1).padStart(2, "0");
    const newD = String(dt.getDate()).padStart(2, "0");
    setDateStr(`${newY}-${newM}-${newD}`);
  };

  // Perform Panchanga & Ephemeris calculations
  const calculation = useMemo(() => {
    try {
      const [y, m, d] = dateStr.split("-").map(Number);
      if (!y || !m || !d) {
        return { error: "Please enter a valid date." };
      }

      // Convert local date/time to UTC
      const { hourUt, epochMs } = localToUtc(dateStr, timeStr, city.timeZone);
      const jd = julianDay(y, m, d, hourUt);

      // Compute Daily Panchangam at sunrise
      const panchang: PanchangSnapshot = computePanchang(
        y,
        m,
        d,
        city.latitude,
        city.longitude,
        city.altitude,
        ayanamsha
      );

      // Compute instant Panchanga (for Nakshatra pada at selected moment)
      const instantPanchanga = computeBirthPanchanga(jd, ayanamsha);

      // Sidereal planets at selected moment
      const planets = computePlanets(jd, ayanamsha);
      const moon = planets.find((p) => p.name === "Moon");

      // Weekday index (0 = Sun, 1 = Mon, ..., 6 = Sat)
      const dateUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      const weekday = dateUtc.getUTCDay();

      // Muhurat intervals
      const rahuKalam = panchang.muhurats.find((mu) =>
        mu.name.toLowerCase().includes("rahu")
      );
      const yamagandam = panchang.muhurats.find((mu) =>
        mu.name.toLowerCase().includes("yama")
      );
      const gulika = panchang.muhurats.find((mu) =>
        mu.name.toLowerCase().includes("guli")
      );

      // Varjyam & Durmuhurtham windows
      const varjyamWindows = moon
        ? calculateVarjyamWindows(jd, epochMs, moon.longitude, ayanamsha)
        : [];
      const durmuhurthaWindows = calculateDurmuhurthaWindows(
        panchang.sunrise,
        panchang.sunset,
        weekday
      );

      // Format Tithi Name with Paksha if not already prefixed
      const tithiPaksha = panchang.tithi.index <= 15 ? "Shukla" : "Krishna";
      let formattedTithiName = panchang.tithi.name;
      if (panchang.tithi.index === 15) {
        formattedTithiName = "Purnima";
      } else if (panchang.tithi.index === 30) {
        formattedTithiName = "Amavasya";
      } else if (
        !formattedTithiName.startsWith("Shukla") &&
        !formattedTithiName.startsWith("Krishna")
      ) {
        formattedTithiName = `${tithiPaksha}-${formattedTithiName}`;
      }

      // Vedic calendar details (Samvatsara, Ayana, Rutu, Masa)
      const vedicCalendar = calculateVedicCalendarDetails(
        panchang,
        y,
        m,
        d,
        ayanamsha
      );

      return {
        panchang,
        vedicCalendar,
        formattedTithiName,
        instantPanchanga,
        weekday,
        rahuKalam,
        yamagandam,
        gulika,
        varjyamWindows,
        durmuhurthaWindows,
        epochMs,
        error: undefined,
      };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }, [dateStr, timeStr, city, ayanamsha]);

  const {
    panchang,
    vedicCalendar,
    formattedTithiName = "",
    instantPanchanga,
    weekday = 0,
    rahuKalam,
    yamagandam,
    gulika,
    varjyamWindows = [],
    durmuhurthaWindows = [],
    error,
  } = calculation;

  return (
    <div className={`jataka-app ${theme}`}>
      {/* Top Application Header identical to Jataka and Marriage Matching */}
      <header className="jataka-top-nav">
        <div className="nav-brand">
          <div className="brand-logo-wrap">
            <img src="./logo.png" alt="e-Jataka Logo" className="brand-logo-img" />
          </div>
          <div>
            <h1 className="brand-title">Daily Panchanga</h1>
            <p className="brand-subtitle">Vedic Daily Ephemeris</p>
          </div>
        </div>

        {/* Top Right Action: Colorful Sankalpa Button */}
        {panchang && vedicCalendar && (
          <div className="nav-header-actions">
            <button
              type="button"
              className="btn-sankalpa-top"
              onClick={() => setSankalpaModalOpen(true)}
              title="Open Daily Sandhyavandana & Nitya Pooja Sankalpam"
              aria-label="Open Sankalpa Modal"
            >
              {/*<span className="sankalpa-icon" aria-hidden="true"></span> */}
              <span className="sankalpa-label-text">Sankalpa</span>
            </button>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="daily-panchanga-main">
        <div className="daily-panchanga-content-container">
          {/* Error notification if calculation fails */}
          {error && (
            <div className="daily-panchanga-error-banner" role="alert">
              <span>⚠️ {error}</span>
            </div>
          )}

          {/* 1. Date & Refresh Controls Card */}
          <section
            className="panchanga-controls-card"
            aria-label="Date Selection"
          >
            <div className="controls-row">
              <div className="date-navigator-group">
                <button
                  type="button"
                  className="btn-date-nav prev"
                  onClick={handlePrevDay}
                  title="Previous Day (<)"
                  aria-label="Previous Day"
                >
                  &lt;
                </button>

                <input
                  type="date"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="date-input"
                  aria-label="Select Date"
                />

                <button
                  type="button"
                  className="btn-date-nav next"
                  onClick={handleNextDay}
                  title="Next Day (>)"
                  aria-label="Next Day"
                >
                  &gt;
                </button>
              </div>

              <button
                type="button"
                className="refresh-now-btn"
                onClick={handleResetToNow}
                title="Reset to Current Date"
                aria-label="Reset to Now"
              >
                🔄
              </button>
            </div>
          </section>

          {panchang && (
            <>
              {/* 2. Panchanga Details Card (Collapsible) */}
              <section
                className="panchanga-card-section"
                aria-label="Panchanga Details"
              >
                <header
                  className="card-section-header"
                  onClick={() => setPanchangaDetailsOpen((prev) => !prev)}
                  role="button"
                  tabIndex={0}
                  aria-expanded={panchangaDetailsOpen}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setPanchangaDetailsOpen((prev) => !prev);
                    }
                  }}
                >
                  <div className="header-title-wrap">
                    <span className="section-header-icon" aria-hidden="true">
                      🗓️
                    </span>
                    <h2 className="section-title-text panchanga-title">
                      Panchanga Details
                    </h2>
                  </div>
                  <button
                    type="button"
                    className="accordion-chevron-btn"
                    aria-label={
                      panchangaDetailsOpen
                        ? "Collapse Panchanga Details"
                        : "Expand Panchanga Details"
                    }
                  >
                    {panchangaDetailsOpen ? "▲" : "▼"}
                  </button>
                </header>

                {panchangaDetailsOpen && (
                  <div className="card-section-content">
                    {/* Maasam */}
                    {vedicCalendar && (
                      <div className="panchanga-row">
                        <span className="panchanga-label">Maasam:</span>
                        <span className="panchanga-value">
                          <span
                            className="panchanga-name"
                            title={`${vedicCalendar.masa.name} (${vedicCalendar.masa.teluguName} మాసం)`}
                          >
                            {vedicCalendar.masa.name}
                          </span>
                        </span>
                      </div>
                    )}

                    {/* Tithi */}
                    <div className="panchanga-row">
                      <span className="panchanga-label">Tithi:</span>
                      <span className="panchanga-value">
                        <span className="panchanga-name">{formattedTithiName}</span>
                        {(() => {
                          const details = formatEndDetails(panchang.tithi.end, dateStr, city.timeZone);
                          if (!details) return null;
                          return (
                            <span className={`panchanga-end-time ${details.hasDate ? "is-next-day" : "is-same-day"}`}>
                              {details.hasDate ? `(${details.formatted})` : ` (${details.formatted})`}
                            </span>
                          );
                        })()}
                      </span>
                    </div>

                    {/* Vaara */}
                    <div className="panchanga-row">
                      <span className="panchanga-label">Vaara:</span>
                      <span className="panchanga-value">
                        <span className="panchanga-name">
                          {VARA_NAMES_SHORT[weekday]}vaara
                        </span>
                      </span>
                    </div>

                    {/* Nakshatra */}
                    <div className="panchanga-row">
                      <span className="panchanga-label">Nakshatra:</span>
                      <span className="panchanga-value">
                        <span className="panchanga-name">
                          {panchang.nakshatra.name}
                          {instantPanchanga
                            ? ` - ${instantPanchanga.nakshatra.pada}`
                            : ""}
                        </span>
                        {(() => {
                          const details = formatEndDetails(panchang.nakshatra.end, dateStr, city.timeZone);
                          if (!details) return null;
                          return (
                            <span className={`panchanga-end-time ${details.hasDate ? "is-next-day" : "is-same-day"}`}>
                              {details.hasDate ? `(${details.formatted})` : ` (${details.formatted})`}
                            </span>
                          );
                        })()}
                      </span>
                    </div>

                    {/* Yoga */}
                    <div className="panchanga-row">
                      <span className="panchanga-label">Yoga:</span>
                      <span className="panchanga-value">
                        <span className="panchanga-name">{panchang.yoga.name}</span>
                        {(() => {
                          const details = formatEndDetails(panchang.yoga.end, dateStr, city.timeZone);
                          if (!details) return null;
                          return (
                            <span className={`panchanga-end-time ${details.hasDate ? "is-next-day" : "is-same-day"}`}>
                              {details.hasDate ? `(${details.formatted})` : ` (${details.formatted})`}
                            </span>
                          );
                        })()}
                      </span>
                    </div>

                    {/* Karana */}
                    <div className="panchanga-row">
                      <span className="panchanga-label">Karana:</span>
                      <span className="panchanga-value">
                        <span className="panchanga-name">{panchang.karana.name}</span>
                        {(() => {
                          const details = formatEndDetails(panchang.karana.end, dateStr, city.timeZone);
                          if (!details) return null;
                          return (
                            <span className={`panchanga-end-time ${details.hasDate ? "is-next-day" : "is-same-day"}`}>
                              {details.hasDate ? `(${details.formatted})` : ` (${details.formatted})`}
                            </span>
                          );
                        })()}
                      </span>
                    </div>

                    {/* Sunrise */}
                    <div className="panchanga-row">
                      <span className="panchanga-label">Sunrise:</span>
                      <span className="panchanga-value">
                        <span className="panchanga-name">
                          {formatTime12(panchang.sunrise, city.timeZone)}
                        </span>
                      </span>
                    </div>

                    {/* Sunset */}
                    <div className="panchanga-row">
                      <span className="panchanga-label">Sunset:</span>
                      <span className="panchanga-value">
                        <span className="panchanga-name">
                          {formatTime12(panchang.sunset, city.timeZone)}
                        </span>
                      </span>
                    </div>
                  </div>
                )}
              </section>

              {/* Full length normal text Note displayed outside card */}
              <p className="daily-panchanga-note-text">
                Note: The displayed times are end Time.
              </p>

              {/* 3. Inauspicious Times Card (Collapsible) */}
              <section
                className="inauspicious-card-section"
                aria-label="Inauspicious Times"
              >
                <header
                  className="card-section-header"
                  onClick={() => setInauspiciousTimesOpen((prev) => !prev)}
                  role="button"
                  tabIndex={0}
                  aria-expanded={inauspiciousTimesOpen}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setInauspiciousTimesOpen((prev) => !prev);
                    }
                  }}
                >
                  <div className="header-title-wrap">
                    <span className="section-header-icon" aria-hidden="true">
                      ⏰
                    </span>
                    <h2 className="section-title-text inauspicious-title">
                      Inauspicious Times
                    </h2>
                  </div>
                  <button
                    type="button"
                    className="accordion-chevron-btn inauspicious-chevron"
                    aria-label={
                      inauspiciousTimesOpen
                        ? "Collapse Inauspicious Times"
                        : "Expand Inauspicious Times"
                    }
                  >
                    {inauspiciousTimesOpen ? "▲" : "▼"}
                  </button>
                </header>

                {inauspiciousTimesOpen && (
                  <div className="card-section-content">
                    {/* Rahu Kalam */}
                    <div className="panchanga-row">
                      <span className="panchanga-label">Rahu Kalam:</span>
                      <span className="panchanga-value">
                        <span className="panchanga-name">
                          {rahuKalam
                            ? `${formatTime12(
                              rahuKalam.start,
                              city.timeZone
                            )} – ${formatTime12(rahuKalam.end, city.timeZone)}`
                            : "—"}
                        </span>
                      </span>
                    </div>

                    {/* Yamagandam */}
                    <div className="panchanga-row">
                      <span className="panchanga-label">Yamagandam:</span>
                      <span className="panchanga-value">
                        <span className="panchanga-name">
                          {yamagandam
                            ? `${formatTime12(
                              yamagandam.start,
                              city.timeZone
                            )} – ${formatTime12(yamagandam.end, city.timeZone)}`
                            : "—"}
                        </span>
                      </span>
                    </div>

                    {/* Gulika Kalam */}
                    <div className="panchanga-row">
                      <span className="panchanga-label">Gulika Kalam:</span>
                      <span className="panchanga-value">
                        <span className="panchanga-name">
                          {gulika
                            ? `${formatTime12(
                              gulika.start,
                              city.timeZone
                            )} – ${formatTime12(gulika.end, city.timeZone)}`
                            : "—"}
                        </span>
                      </span>
                    </div>

                    {/* Varjyam */}
                    <div className="panchanga-row">
                      <span className="panchanga-label">Varjyam:</span>
                      <span className="panchanga-value">
                        <span className="panchanga-name">
                          {varjyamWindows.length > 0
                            ? varjyamWindows
                              .map(
                                (w) =>
                                  `${formatTime12(
                                    w.start,
                                    city.timeZone
                                  )} – ${formatTime12(w.end, city.timeZone)}`
                              )
                              .join(", ")
                            : "—"}
                        </span>
                      </span>
                    </div>

                    {/* Durmuhurtham */}
                    <div className="panchanga-row">
                      <span className="panchanga-label">Durmuhurtham:</span>
                      <span className="panchanga-value">
                        <span className="panchanga-name">
                          {durmuhurthaWindows.length > 0
                            ? durmuhurthaWindows
                              .map(
                                (w) =>
                                  `${formatTime12(
                                    w.start,
                                    city.timeZone
                                  )} – ${formatTime12(w.end, city.timeZone)}`
                              )
                              .join(", ")
                            : "—"}
                        </span>
                      </span>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>

      {/* Sandhyavandanam & Nitya Pooja Sankalpam Modal */}
      {sankalpaModalOpen && panchang && vedicCalendar && (
        <SankalpaModal
          isOpen={sankalpaModalOpen}
          onClose={() => setSankalpaModalOpen(false)}
          dateStr={dateStr}
          timeStr={timeStr}
          cityName={city.name}
          panchang={panchang}
          vedicCalendar={vedicCalendar}
          instantPanchanga={instantPanchanga}
          weekday={weekday}
        />
      )}
    </div>
  );
}
