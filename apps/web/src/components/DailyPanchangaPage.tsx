import { useState, useMemo } from "react";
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
  formatTime12,
  formatEndDateTime,
  getNextTithiName,
  getNextNakshatraName,
  getNextYogaName,
  VARA_NAMES_SHORT,
} from "../lib/panchangaMath";

interface DailyPanchangaPageProps {
  theme: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
}

export default function DailyPanchangaPage({
  theme,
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

  // Handle "Now / Refresh"
  const handleResetToNow = () => {
    const cur = nowLocal(city.timeZone);
    setDateStr(cur.date);
    setTimeStr(cur.time);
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

      return {
        panchang,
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
            <img src="/logo.png" alt="e-Jataka Logo" className="brand-logo-img" />
          </div>
          <div>
            <h1 className="brand-title">Daily Panchanga</h1>
            <p className="brand-subtitle">Vedic Daily Ephemeris</p>
          </div>
        </div>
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

          {/* 1. Date, Time & Refresh Controls Card */}
          <section
            className="panchanga-controls-card"
            aria-label="Date and Time Selection"
          >
            <div className="controls-row">
              <div className="control-input-group">
                <input
                  type="date"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="date-input"
                  aria-label="Select Date"
                />
              </div>

              <div className="control-input-group">
                <input
                  type="time"
                  value={timeStr}
                  onChange={(e) => setTimeStr(e.target.value)}
                  className="time-input"
                  aria-label="Select Time"
                />
              </div>

              <button
                type="button"
                className="refresh-now-btn"
                onClick={handleResetToNow}
                title="Reset to Current Date and Time"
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
                    {/* Tithi */}
                    <div className="detail-row">
                      <span className="detail-label">Tithi:</span>
                      <div className="detail-value-wrap">
                        <strong className="detail-primary-name">
                          {formattedTithiName}
                        </strong>
                        {panchang.tithi.end && (
                          <span className="end-badge">
                            {formatEndDateTime(
                              panchang.tithi.end,
                              dateStr,
                              city.timeZone
                            )}
                          </span>
                        )}
                        <span className="next-info">
                          Next: {getNextTithiName(panchang.tithi.index)}
                        </span>
                      </div>
                    </div>

                    {/* Vaara */}
                    <div className="detail-row">
                      <span className="detail-label">Vaara:</span>
                      <div className="detail-value-wrap">
                        <strong className="detail-primary-name">
                          {VARA_NAMES_SHORT[weekday]}
                        </strong>
                      </div>
                    </div>

                    {/* Nakshatra */}
                    <div className="detail-row">
                      <span className="detail-label">Nakshatra:</span>
                      <div className="detail-value-wrap">
                        <strong className="detail-primary-name">
                          {panchang.nakshatra.name}
                          {instantPanchanga
                            ? ` - ${instantPanchanga.nakshatra.pada}`
                            : ""}
                        </strong>
                        {panchang.nakshatra.end && (
                          <span className="end-badge">
                            {formatEndDateTime(
                              panchang.nakshatra.end,
                              dateStr,
                              city.timeZone
                            )}
                          </span>
                        )}
                        <span className="next-info">
                          Next: {getNextNakshatraName(panchang.nakshatra.index)}
                        </span>
                      </div>
                    </div>

                    {/* Yoga */}
                    <div className="detail-row">
                      <span className="detail-label">Yoga:</span>
                      <div className="detail-value-wrap">
                        <strong className="detail-primary-name">
                          {panchang.yoga.name}
                        </strong>
                        {panchang.yoga.end && (
                          <span className="end-badge">
                            {formatEndDateTime(
                              panchang.yoga.end,
                              dateStr,
                              city.timeZone
                            )}
                          </span>
                        )}
                        <span className="next-info">
                          Next: {getNextYogaName(panchang.yoga.index)}
                        </span>
                      </div>
                    </div>

                    {/* Karana */}
                    <div className="detail-row">
                      <span className="detail-label">Karana:</span>
                      <div className="detail-value-wrap">
                        <strong className="detail-primary-name">
                          {panchang.karana.name}
                        </strong>
                        {panchang.karana.end && (
                          <span className="end-badge">
                            {formatEndDateTime(
                              panchang.karana.end,
                              dateStr,
                              city.timeZone
                            )}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Sunrise (Directly after Karana as simple text) */}
                    <div className="detail-row">
                      <span className="detail-label">Sunrise:</span>
                      <div className="detail-value-wrap">
                        <strong className="detail-primary-name">
                          {formatTime12(panchang.sunrise, city.timeZone)}
                        </strong>
                      </div>
                    </div>

                    {/* Sunset (Directly after Karana as simple text) */}
                    <div className="detail-row">
                      <span className="detail-label">Sunset:</span>
                      <div className="detail-value-wrap">
                        <strong className="detail-primary-name">
                          {formatTime12(panchang.sunset, city.timeZone)}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}
              </section>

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
                    <div className="inauspicious-row">
                      <span className="inauspicious-label">Rahu Kalam:</span>
                      <span className="inauspicious-value">
                        {rahuKalam
                          ? `${formatTime12(
                            rahuKalam.start,
                            city.timeZone
                          )} – ${formatTime12(rahuKalam.end, city.timeZone)}`
                          : "—"}
                      </span>
                    </div>

                    {/* Yamagandam */}
                    <div className="inauspicious-row">
                      <span className="inauspicious-label">Yamagandam:</span>
                      <span className="inauspicious-value">
                        {yamagandam
                          ? `${formatTime12(
                            yamagandam.start,
                            city.timeZone
                          )} – ${formatTime12(yamagandam.end, city.timeZone)}`
                          : "—"}
                      </span>
                    </div>

                    {/* Gulika Kalam */}
                    <div className="inauspicious-row">
                      <span className="inauspicious-label">Gulika Kalam:</span>
                      <span className="inauspicious-value">
                        {gulika
                          ? `${formatTime12(
                            gulika.start,
                            city.timeZone
                          )} – ${formatTime12(gulika.end, city.timeZone)}`
                          : "—"}
                      </span>
                    </div>

                    {/* Varjyam */}
                    <div className="inauspicious-row">
                      <span className="inauspicious-label">Varjyam:</span>
                      <span className="inauspicious-value">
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
                    </div>

                    {/* Durmuhurtham */}
                    <div className="inauspicious-row">
                      <span className="inauspicious-label">Durmuhurtham:</span>
                      <span className="inauspicious-value">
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
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
