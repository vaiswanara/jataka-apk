import { useState, useMemo, useEffect } from "react";
import { cityByKey, getAllCities } from "../engine/cities";
import {
  computeBirthPanchanga,
  type AyanamshaMode,
} from "../engine/panchangam";
import { nowLocal } from "../lib/format";
import { readAppSettings } from "../lib/settings";
import {
  calculatePanchangaDay,
  formatTime12,
  formatEndDateTime,
  formatEndDetails,
  getNextTithiName,
  getNextNakshatraName,
  getNextYogaName,
  VARA_NAMES_SHORT,
} from "../lib/panchangaMath";
import {
  readBirthProfiles,
  computeProfileAstroSummary,
  PROFILES_CHANGE_EVENT,
  type BirthProfile,
} from "../lib/profiles";
import {
  calculateTarabalam,
  calculateChandraBalam,
  calculateGuruBalam,
  calculateShaniBalam,
} from "../lib/dailyStrength";
import SankalpaModal from "./SankalpaModal";
import PanchangaLearningTool from "./PanchangaLearningTool";
import SandhyaKalaTab from "./SandhyaKalaTab";

export type DailyPanchangaTab = "panchanga" | "sandhya";

interface DailyPanchangaPageProps {
  theme: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
  onNavigatePage?: (page: any) => void;
  initialOpenSankalpa?: boolean;
  initialTab?: DailyPanchangaTab;
}

export default function DailyPanchangaPage({
  theme,
  onNavigatePage,
  initialOpenSankalpa = false,
  initialTab = "panchanga",
}: DailyPanchangaPageProps) {
  // Read application settings (default city and ayanamsha from Settings > General)
  const settings = readAppSettings();
  const ayanamsha: AyanamshaMode = (settings.ayanamsha as AyanamshaMode) || 1;
  const allCities = useMemo(() => getAllCities(), []);
  const [selectedCityKey, setSelectedCityKey] = useState<string>(() => settings.defaultCityKey);
  const city = useMemo(() => cityByKey(selectedCityKey), [selectedCityKey]);
  const [activeTab, setActiveTab] = useState<DailyPanchangaTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Initial date & time from city's timezone
  const initialLocal = useMemo(() => nowLocal(city.timeZone), [city.timeZone]);
  const [dateStr, setDateStr] = useState<string>(initialLocal.date);
  const [timeStr, setTimeStr] = useState<string>(initialLocal.time);

  // Accordion toggle states
  const [panchangaDetailsOpen, setPanchangaDetailsOpen] = useState(true);
  const [strengthOpen, setStrengthOpen] = useState(true);
  const [inauspiciousTimesOpen, setInauspiciousTimesOpen] = useState(true);
  const [sankalpaModalOpen, setSankalpaModalOpen] = useState(Boolean(initialOpenSankalpa));

  // Saved Profiles & Selected Profile for Bala calculation
  const [profiles, setProfiles] = useState<BirthProfile[]>(() => readBirthProfiles());
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    () => localStorage.getItem("ejataka-panchanga-selected-profile") || ""
  );

  useEffect(() => {
    const handleProfilesChange = () => {
      setProfiles(readBirthProfiles());
    };
    window.addEventListener(PROFILES_CHANGE_EVENT, handleProfilesChange);
    return () => {
      window.removeEventListener(PROFILES_CHANGE_EVENT, handleProfilesChange);
    };
  }, []);

  const handleProfileChange = (id: string) => {
    setSelectedProfileId(id);
    if (id) {
      localStorage.setItem("ejataka-panchanga-selected-profile", id);
    } else {
      localStorage.removeItem("ejataka-panchanga-selected-profile");
    }
  };

  const handleGoToProfiles = () => {
    if (onNavigatePage) {
      onNavigatePage("profiles");
    } else {
      const url = new URL(window.location.href);
      url.searchParams.set("page", "profiles");
      window.history.pushState({}, "", url.toString());
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
  };

  useEffect(() => {
    if (initialOpenSankalpa) {
      setSankalpaModalOpen(true);
    }
  }, [initialOpenSankalpa]);

  useEffect(() => {
    const handleOpenSankalpa = () => {
      setSankalpaModalOpen(true);
    };
    window.addEventListener("ejataka-open-sankalpa", handleOpenSankalpa);
    return () => window.removeEventListener("ejataka-open-sankalpa", handleOpenSankalpa);
  }, []);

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
      const context = calculatePanchangaDay(dateStr, timeStr, city, ayanamsha);
      const { panchang, jd } = context;
      // Compute instant Panchanga (for Nakshatra pada at selected moment)
      const instantPanchanga = computeBirthPanchanga(jd, ayanamsha);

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

      return {
        context,
        instantPanchanga,
        rahuKalam,
        yamagandam,
        gulika,
        error: undefined,
      };
    } catch (err) {
      return {
        context: undefined,
        instantPanchanga: undefined,
        rahuKalam: undefined,
        yamagandam: undefined,
        gulika: undefined,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }, [dateStr, timeStr, city, ayanamsha]);

  const {
    panchang,
    vedicCalendar,
    formattedTithi: formattedTithiName = "",
    planets = [],
    weekday = 0,
    varjyam = null,
    durmuhurthas: durmuhurthaWindows = [],
  } = calculation.context ?? {};
  const { context, instantPanchanga, rahuKalam, yamagandam, gulika, error } = calculation;
  const varjyamWindows = varjyam?.windows ?? [];

  const selectedProfile = useMemo(() => {
    if (!selectedProfileId) return null;
    return profiles.find((p) => p.id === selectedProfileId) || null;
  }, [profiles, selectedProfileId]);

  const selectedProfileAstro = useMemo(() => {
    if (!selectedProfile) return null;
    return computeProfileAstroSummary(selectedProfile);
  }, [selectedProfile]);

  const profileSummaries = useMemo(() => {
    const map: Record<string, ReturnType<typeof computeProfileAstroSummary>> = {};
    for (const p of profiles) {
      map[p.id] = computeProfileAstroSummary(p);
    }
    return map;
  }, [profiles]);

  // Compute Tarabalam, Chandra Balam, Guru Balam, Shani Balam for the selected date & profile
  const balams = useMemo(() => {
    if (!selectedProfileAstro || !panchang) return null;

    const moonPlanet = planets.find((p) => p.name === "Moon");
    const jupiterPlanet = planets.find((p) => p.name === "Jupiter");
    const saturnPlanet = planets.find((p) => p.name === "Saturn");

    const natalMoonRasi = selectedProfileAstro.rashiIndex + 1; // 1 to 12
    const natalNakshatra = selectedProfileAstro.nakshatraName;

    const todayMoonRasi = moonPlanet
      ? Math.floor(((moonPlanet.longitude % 360 + 360) % 360) / 30) + 1
      : 0;
    const todayJupiterRasi = jupiterPlanet
      ? Math.floor(((jupiterPlanet.longitude % 360 + 360) % 360) / 30) + 1
      : 0;
    const todaySaturnRasi = saturnPlanet
      ? Math.floor(((saturnPlanet.longitude % 360 + 360) % 360) / 30) + 1
      : 0;

    const todayNakshatraName = panchang.nakshatra.name;

    const tarabalam = calculateTarabalam(natalNakshatra, todayNakshatraName);
    const chandraBalam = calculateChandraBalam(natalMoonRasi, todayMoonRasi);
    const guruBalam = calculateGuruBalam(natalMoonRasi, todayJupiterRasi, dateStr);
    const shaniBalam = calculateShaniBalam(natalMoonRasi, todaySaturnRasi, dateStr);

    return {
      tarabalam,
      chandraBalam,
      guruBalam,
      shaniBalam,
    };
  }, [selectedProfileAstro, panchang, planets, dateStr]);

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

          {/* Tab Switcher: Panchanga | Sandhya Kala */}
          <div className="dp-tabs-bar" role="tablist" aria-label="Daily Panchanga Sections">
            <button
              type="button"
              role="tab"
              className="dp-tab-btn"
              aria-selected={activeTab === "panchanga"}
              onClick={() => setActiveTab("panchanga")}
            >
              Panchanga
            </button>
            <button
              type="button"
              role="tab"
              className="dp-tab-btn"
              aria-selected={activeTab === "sandhya"}
              onClick={() => setActiveTab("sandhya")}
            >
              Sandhya Kala
            </button>
          </div>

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

          {activeTab === "sandhya" ? (
            <SandhyaKalaTab
              dateStr={dateStr}
              city={city}
              allCities={allCities}
              onSelectCityKey={setSelectedCityKey}
            />
          ) : (
            panchang && (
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

              {/* Profile Selection Bar directly above Strength Section */}
              <div className="strength-profile-bar">
                {profiles.length === 0 ? (
                  <div className="no-profiles-wrap">
                    <span className="no-profiles-text">No profiles found in Profile Book.</span>
                    <button
                      type="button"
                      className="btn-add-profile-redirect"
                      onClick={handleGoToProfiles}
                    >
                      ➕ Add Profile
                    </button>
                  </div>
                ) : (
                  <div className="strength-profile-controls">
                    <div className="profile-select-wrap">
                      <span className="profile-selector-icon" aria-hidden="true">
                        👤
                      </span>
                      <select
                        className="profile-select-dropdown"
                        value={selectedProfileId}
                        onChange={(e) => handleProfileChange(e.target.value)}
                        aria-label="Select Profile"
                      >
                        <option value="">Select Profile</option>
                        {profiles.map((p) => {
                          const summary = profileSummaries[p.id];
                          const astroDetail = summary
                            ? ` (${summary.nakshatraName})`
                            : "";
                          return (
                            <option key={p.id} value={p.id}>
                              {p.name}{astroDetail}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Strength Card (Collapsible) - Tarabala, Chandrabala, Guru bala, Shani bala */}
              <section
                className="strength-card-section"
                aria-label="Daily Strength and Balas"
              >
                <header
                  className="card-section-header"
                  onClick={() => setStrengthOpen((prev) => !prev)}
                  role="button"
                  tabIndex={0}
                  aria-expanded={strengthOpen}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setStrengthOpen((prev) => !prev);
                    }
                  }}
                >
                  <div className="header-title-wrap">
                    <span className="section-header-icon" aria-hidden="true">
                      💪
                    </span>
                    <h2 className="section-title-text strength-title">
                      Strength
                    </h2>
                  </div>
                  <button
                    type="button"
                    className="accordion-chevron-btn strength-chevron"
                    aria-label={
                      strengthOpen ? "Collapse Strength" : "Expand Strength"
                    }
                  >
                    {strengthOpen ? "▲" : "▼"}
                  </button>
                </header>

                {strengthOpen && (
                  <div className="card-section-content strength-content">
                    {!selectedProfile ? (
                      <div className="strength-empty-prompt">
                        <p>
                          Please select a profile in the dropdown above to view
                          Tarabala, Chandrabala, Guru bala, and Shani bala.
                        </p>
                      </div>
                    ) : balams ? (
                      <div className="strength-bala-list">
                        {/* ⭐ Tarabalam */}
                        {balams.tarabalam && (
                          <div className="bala-card-item">
                            <div className="bala-item-header">
                              <span className="bala-item-label">⭐ Tarabalam:</span>
                              <span
                                className={`bala-item-badge ${
                                  balams.tarabalam.isGood
                                    ? "is-favorable"
                                    : "is-unfavorable"
                                }`}
                              >
                                {balams.tarabalam.name}
                              </span>
                            </div>
                            <div className="bala-item-desc">
                              {balams.tarabalam.desc}
                            </div>
                          </div>
                        )}

                        {/* 🌙 Chandra Balam */}
                        {balams.chandraBalam && (
                          <div className="bala-card-item">
                            <div className="bala-item-header">
                              <span className="bala-item-label">🌙 Chandra Balam:</span>
                              <span
                                className={`bala-item-badge ${
                                  balams.chandraBalam.isGood
                                    ? "is-favorable"
                                    : "is-unfavorable"
                                }`}
                              >
                                {balams.chandraBalam.name}
                              </span>
                            </div>
                            <div className="bala-item-desc">
                              {balams.chandraBalam.desc}
                            </div>
                          </div>
                        )}

                        {/* 🟡 Guru Balam */}
                        {balams.guruBalam && (
                          <div className="bala-card-item">
                            <div className="bala-item-header">
                              <span className="bala-item-label">🟡 Guru Balam:</span>
                              <span
                                className={`bala-item-badge ${
                                  balams.guruBalam.isGood
                                    ? "is-favorable"
                                    : "is-unfavorable"
                                }`}
                              >
                                {balams.guruBalam.name}
                              </span>
                            </div>
                            <div className="bala-item-desc">
                              {balams.guruBalam.desc}
                            </div>
                            {(balams.guruBalam.transitLabel ||
                              balams.guruBalam.transitDate) && (
                              <div className="bala-item-transit">
                                {balams.guruBalam.transitLabel && (
                                  <div className="transit-label-text">
                                    {balams.guruBalam.transitLabel}
                                  </div>
                                )}
                                {balams.guruBalam.transitDate && (
                                  <div className="transit-date-text">
                                    {balams.guruBalam.transitDate}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* 🪐 Shani Balam */}
                        {balams.shaniBalam && (
                          <div className="bala-card-item">
                            <div className="bala-item-header">
                              <span className="bala-item-label">🪐 Shani Balam:</span>
                              <span
                                className={`bala-item-badge ${
                                  balams.shaniBalam.isGood === "medium"
                                    ? "is-medium"
                                    : balams.shaniBalam.isGood
                                      ? "is-favorable"
                                      : "is-unfavorable"
                                }`}
                              >
                                {balams.shaniBalam.name}
                              </span>
                            </div>
                            <div className="bala-item-desc">
                              {balams.shaniBalam.desc}
                            </div>
                            {(balams.shaniBalam.transitLabel ||
                              balams.shaniBalam.transitDate) && (
                              <div className="bala-item-transit">
                                {balams.shaniBalam.transitLabel && (
                                  <div className="transit-label-text">
                                    {balams.shaniBalam.transitLabel}
                                  </div>
                                )}
                                {balams.shaniBalam.transitDate && (
                                  <div className="transit-date-text">
                                    {balams.shaniBalam.transitDate}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="strength-empty-prompt">
                        <p>Could not calculate astro details for this profile.</p>
                      </div>
                    )}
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
              {context && <PanchangaLearningTool context={context} />}
            </>
          ))}
        </div>
      </main>

      {/* Sandhyavandanam & Nitya Pooja Sankalpam Modal */}
      {sankalpaModalOpen && panchang && vedicCalendar && (
        <SankalpaModal
          isOpen={sankalpaModalOpen}
          onClose={() => {
            setSankalpaModalOpen(false);
          }}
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
