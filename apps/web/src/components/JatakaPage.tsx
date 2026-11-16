import { useState, useMemo, useEffect } from "react";
import {
  cityByKey,
  getAllCities,
  type City,
} from "../engine/cities";
import {
  calculateJataka,
  type JatakaCalculationResult,
} from "../lib/jataka";
import { utcOffsetHours } from "../lib/format";
import SouthIndianKundali from "./SouthIndianKundali";
import BirthPanchangaCard from "./BirthPanchangaCard";
import PlanetaryPositionsTable from "./PlanetaryPositionsTable";
import VimshottariDashaTable from "./VimshottariDashaTable";
import ShadbalaTable from "./ShadbalaTable";
import AshtakavargaChart from "./AshtakavargaChart";
import MapLocationModal from "./MapLocationModal";

export default function JatakaPage() {
  // Theme state: default to "light"
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      const saved = localStorage.getItem("ejataka-theme");
      return saved === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("ejataka-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  // Collapsible state for Birth Details: default false (expandable/open by default)
  const [birthDetailsCollapsed, setBirthDetailsCollapsed] = useState(false);

  // Form inputs state
  const [dateStr, setDateStr] = useState<string>("1995-08-15");
  const [timeStr, setTimeStr] = useState<string>("10:30:00");
  const [selectedCityKey, setSelectedCityKey] = useState<string>("hyderabad");
  const [allCitiesList, setAllCitiesList] = useState<City[]>(getAllCities);

  // Manual Coordinates Override Toggle & Values
  const [showManualCoords, setShowManualCoords] = useState(false);
  const currentCity = useMemo(() => cityByKey(selectedCityKey), [selectedCityKey]);

  const [manualPlaceName, setManualPlaceName] = useState(currentCity.name);
  const [manualLatitude, setManualLatitude] = useState(currentCity.latitude);
  const [manualLongitude, setManualLongitude] = useState(currentCity.longitude);
  const [manualTzOffset, setManualTzOffset] = useState<number>(5.5); // Default IST +05:30

  // Sync manual inputs when city changes
  useEffect(() => {
    setManualPlaceName(currentCity.name);
    setManualLatitude(currentCity.latitude);
    setManualLongitude(currentCity.longitude);
    const offset = utcOffsetHours(currentCity.timeZone || "Asia/Kolkata", new Date());
    setManualTzOffset(offset);
  }, [currentCity]);

  // Map Modal
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);

  // Chart view setting: show/hide degrees
  const [showChartDegrees, setShowChartDegrees] = useState(true);

  // Calculation Results
  const [calculationResult, setCalculationResult] = useState<JatakaCalculationResult | null>(null);
  const [calcError, setCalcError] = useState<string | null>(null);

  // Perform Calculation function
  const runCalculation = () => {
    setCalcError(null);
    try {
      const [yStr, mStr, dStr] = dateStr.split("-");
      const [hStr, minStr, sStr] = (timeStr || "12:00:00").split(":");

      const year = Number(yStr);
      const month = Number(mStr);
      const day = Number(dStr);
      const hour = Number(hStr || 0);
      const minute = Number(minStr || 0);
      const second = Number(sStr || 0);

      if (isNaN(year) || isNaN(month) || isNaN(day)) {
        throw new Error("Please enter a valid birth date.");
      }

      const lat = showManualCoords ? Number(manualLatitude) : currentCity.latitude;
      const lon = showManualCoords ? Number(manualLongitude) : currentCity.longitude;
      const tzOffset = showManualCoords
        ? Number(manualTzOffset)
        : utcOffsetHours(currentCity.timeZone, new Date(Date.UTC(year, month - 1, day)));

      const result = calculateJataka({
        year,
        month,
        day,
        hour,
        minute,
        second,
        tzOffsetHours: tzOffset,
        latitude: lat,
        longitude: lon,
        ayanamsha: 1, // Lahiri Chitrapaksha
      });

      setCalculationResult(result);
    } catch (err: unknown) {
      console.error("Calculation failed:", err);
      setCalcError(err instanceof Error ? err.message : "Failed to calculate horoscope.");
    }
  };

  // Initial calculation on mount
  useEffect(() => {
    runCalculation();
  }, []);

  const setTimeToNow = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    setDateStr(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
    setTimeStr(`${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`);
  };

  const handleCitySelectFromMap = (cityKey: string) => {
    setAllCitiesList(getAllCities());
    setSelectedCityKey(cityKey);
    setIsMapModalOpen(false);
  };

  return (
    <div className={`jataka-app ${theme}`}>
      {/* Top Application Header */}
      <header className="jataka-top-nav">
        <div className="nav-brand">
          <div className="brand-logo-wrap">
            <img src="/logo.png" alt="e-Jataka Logo" className="brand-logo-img" />
          </div>
          <div>
            <h1 className="brand-title">e-Jataka 1.0</h1>
            <p className="brand-subtitle">Vedic Astrology</p>
          </div>
        </div>

        <div className="nav-actions">
          {/* Theme Toggle Button */}
          <button
            type="button"
            className="btn-theme-toggle"
            onClick={toggleTheme}
            title={`Switch to ${theme === "light" ? "Dark" : "Light"} mode`}
            aria-label="Toggle theme mode"
          >
            {theme === "light" ? "🌙" : "☀️"}
          </button>
        </div>
      </header>

      <main className="jataka-main-content">
        {/* Input Control Card */}
        <section className="jataka-card input-card" aria-label="Birth Information Form">
          <div className="card-header">
            <div
              className="title-click-area"
              onClick={() => setBirthDetailsCollapsed((prev) => !prev)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setBirthDetailsCollapsed((prev) => !prev);
                }
              }}
            >
              <h2 className="card-title">
                <span className="card-icon">📅</span> Birth Details
              </h2>
            </div>

            <div className="card-header-actions">
              {!birthDetailsCollapsed && (
                <button
                  type="button"
                  className="btn-text-action"
                  onClick={setTimeToNow}
                  title="Set to Current Date &amp; Time"
                >
                  ⏱️ Set to Now
                </button>
              )}
              <button
                type="button"
                className="section-collapse-btn"
                onClick={() => setBirthDetailsCollapsed((prev) => !prev)}
                aria-label={birthDetailsCollapsed ? "Expand Birth Details" : "Collapse Birth Details"}
                title={birthDetailsCollapsed ? "Expand Birth Details" : "Collapse Birth Details"}
              >
                {birthDetailsCollapsed ? "+" : "−"}
              </button>
            </div>
          </div>

          {!birthDetailsCollapsed && (
            <>
              <form
                className="input-form-grid"
                onSubmit={(e) => {
                  e.preventDefault();
                  runCalculation();
                }}
              >
                {/* Birth Date */}
                <div className="form-group">
                  <label htmlFor="birth-date">
                    <strong>Birth Date</strong>
                  </label>
                  <input
                    id="birth-date"
                    type="date"
                    className="form-control"
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                    required
                  />
                </div>

                {/* Birth Time */}
                <div className="form-group">
                  <label htmlFor="birth-time">
                    <strong>Birth Time (HH:MM:SS)</strong>
                  </label>
                  <input
                    id="birth-time"
                    type="time"
                    step="1"
                    className="form-control"
                    value={timeStr}
                    onChange={(e) => setTimeStr(e.target.value)}
                    required
                  />
                </div>

                {/* Place / City Dropdown */}
                <div className="form-group">
                  <label htmlFor="birth-place">
                    <strong>Place of Birth</strong>
                  </label>
                  <div className="place-select-group">
                    <select
                      id="birth-place"
                      className="form-control"
                      value={selectedCityKey}
                      onChange={(e) => setSelectedCityKey(e.target.value)}
                      disabled={showManualCoords}
                    >
                      {allCitiesList.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.name} {c.isCustom ? "(Custom)" : ""} ({c.latitude > 0 ? `${c.latitude}°N` : `${Math.abs(c.latitude)}°S`}, {c.longitude > 0 ? `${c.longitude}°E` : `${Math.abs(c.longitude)}°W`})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn-map-trigger"
                      onClick={() => setIsMapModalOpen(true)}
                      title="Search location or choose on interactive OpenStreetMap"
                    >
                      📍 Map
                    </button>
                  </div>
                </div>

                {/* Calculate Button */}
                <div className="form-group form-actions">
                  <button type="submit" className="btn-primary-calculate">
                    ⚡ Calculate Horoscope
                  </button>
                </div>
              </form>

              {/* Manual Coordinates Toggle */}
              <div className="manual-coords-accordion">
                <button
                  type="button"
                  className="accordion-toggle-btn"
                  onClick={() => setShowManualCoords((prev) => !prev)}
                >
                  <span>{showManualCoords ? "▾ Hide Manual Coordinates" : "▸ Enter Manual Coordinates & Timezone Offset"}</span>
                  <small>({manualLatitude.toFixed(4)}°, {manualLongitude.toFixed(4)}°, UTC {manualTzOffset >= 0 ? `+${manualTzOffset}` : manualTzOffset})</small>
                </button>

                {showManualCoords && (
                  <div className="manual-inputs-panel">
                    <div className="manual-grid">
                      <div className="form-group">
                        <label>Place Name</label>
                        <input
                          type="text"
                          className="form-control"
                          value={manualPlaceName}
                          onChange={(e) => setManualPlaceName(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label>Latitude (°)</label>
                        <input
                          type="number"
                          step="0.0001"
                          className="form-control"
                          value={manualLatitude}
                          onChange={(e) => setManualLatitude(Number(e.target.value))}
                        />
                      </div>
                      <div className="form-group">
                        <label>Longitude (°)</label>
                        <input
                          type="number"
                          step="0.0001"
                          className="form-control"
                          value={manualLongitude}
                          onChange={(e) => setManualLongitude(Number(e.target.value))}
                        />
                      </div>
                      <div className="form-group">
                        <label>Timezone Offset (Hours from UTC)</label>
                        <input
                          type="number"
                          step="0.25"
                          className="form-control"
                          value={manualTzOffset}
                          onChange={(e) => setManualTzOffset(Number(e.target.value))}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        {/* Error Notification */}
        {calcError && (
          <div className="error-banner" role="alert">
            <strong>Calculation Error:</strong> {calcError}
          </div>
        )}

        {/* Calculation Output View */}
        {calculationResult && (
          <section className="results-wrapper">
            {/* Kundali Charts Section (Clean Flat Cards directly on page, without nested outer background) */}
            <div className="charts-bar-header">
              <h2 className="section-title">
                <span className="section-icon">☸️</span> Vedic Kundali Charts
              </h2>
              <label className="checkbox-toggle">
                <input
                  type="checkbox"
                  checked={showChartDegrees}
                  onChange={(e) => setShowChartDegrees(e.target.checked)}
                />
                <span>Show Degrees in Chart</span>
              </label>
            </div>

            <div className="charts-flat-grid">
              {/* D1 Rasi Chart Card */}
              <div className="jataka-card chart-card-box">
                <SouthIndianKundali
                  title="Birth Chart (D1)"
                  divisionLabel="D1"
                  rasiMap={calculationResult.d1RasiMap}
                  ascendantRasiIndex={calculationResult.ascendant.rasiIndex}
                  showDegrees={showChartDegrees}
                />
              </div>

              {/* D9 Navamsha Chart Card */}
              <div className="jataka-card chart-card-box">
                <SouthIndianKundali
                  title="Navamsha Chart (D9)"
                  divisionLabel="D9"
                  rasiMap={calculationResult.d9NavamshaMap}
                  ascendantRasiIndex={calculationResult.ascendant.navamshaRasiIndex}
                  showDegrees={showChartDegrees}
                />
              </div>
            </div>

            {/* Panchanga Details (New Card Row right before Planetary Longitudes) */}
            <BirthPanchangaCard panchanga={calculationResult.birthPanchanga} />

            {/* Planetary Longitudes Table Card */}
            <div className="jataka-card">
              <PlanetaryPositionsTable
                ascendant={calculationResult.ascendant}
                planets={calculationResult.planets}
              />
            </div>

            {/* Vimshottari Dasha Tree Card */}
            <div className="jataka-card">
              <VimshottariDashaTable
                moon={calculationResult.moonPosition}
                dashaBalance={calculationResult.dashaBalance}
                mahadashas={calculationResult.mahadashas}
                currentDasha={calculationResult.currentDasha}
              />
            </div>

            {/* Shadbala Table Card */}
            <ShadbalaTable shadbala={calculationResult.shadbala} />

            {/* Ashtakavarga Chart Card */}
            <AshtakavargaChart
              ashtakavarga={calculationResult.ashtakavarga}
              ascendantRasiIndex={calculationResult.ascendant.rasiIndex}
            />
          </section>
        )}
      </main>

      {/* Map Location Modal for Interactive Location Search */}
      <MapLocationModal
        isOpen={isMapModalOpen}
        onClose={() => setIsMapModalOpen(false)}
        onSelectCity={handleCitySelectFromMap}
        currentCity={currentCity}
      />

      {/* Footer */}
      <footer className="jataka-footer">
        <p>e-Jataka 1.0 &bull; Precision Vedic Astrology &amp; Horoscope Suite &bull; Chitrapaksha (Lahiri) Ayanamsha</p>
      </footer>
    </div>
  );
}
