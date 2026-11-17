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
import { readAppSettings } from "../lib/settings";
import SouthIndianKundali from "./SouthIndianKundali";
import BirthPanchangaCard from "./BirthPanchangaCard";
import PlanetaryPositionsTable from "./PlanetaryPositionsTable";
import VimshottariDashaTable from "./VimshottariDashaTable";
import ShadbalaTable from "./ShadbalaTable";
import AshtakavargaChart from "./AshtakavargaChart";
import MapLocationModal from "./MapLocationModal";
import JatakaPrintModal from "./JatakaPrintModal";

interface BirthProfile {
  id: string;
  name: string;
  gender: string;
  date: string;
  time: string;
  cityKey: string;
  manualCoords: boolean;
  placeName: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
}

const BIRTH_PROFILES_STORAGE_KEY = "ejataka-birth-profiles";

function readBirthProfiles(): BirthProfile[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(BIRTH_PROFILES_STORAGE_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter((profile): profile is BirthProfile =>
      profile && typeof profile.id === "string" && typeof profile.name === "string" &&
      typeof profile.date === "string" && typeof profile.time === "string" &&
      typeof profile.cityKey === "string"
    ) : [];
  } catch {
    return [];
  }
}

function displayBirthDate(date: string): string {
  const [year, month, day] = date.split("-");
  return year && month && day ? `${day}-${month}-${year}` : date;
}

function currentLocalBirthDate(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function currentLocalBirthTime(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

interface JatakaPageProps {
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
}

export default function JatakaPage({
  theme: propTheme,
  onToggleTheme: propToggleTheme,
  onOpenSidebar,
}: JatakaPageProps = {}) {
  // Theme state: default to "light"
  const [internalTheme, setInternalTheme] = useState<"light" | "dark">(() => {
    try {
      const saved = localStorage.getItem("ejataka-theme");
      return saved === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  const theme = propTheme ?? internalTheme;

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("ejataka-theme", theme);
  }, [theme]);

  const toggleTheme = propToggleTheme ?? (() => {
    setInternalTheme((prev) => (prev === "light" ? "dark" : "light"));
  });

  // Form inputs state
  const [personName, setPersonName] = useState("");
  const [gender, setGender] = useState("Male");
  const [dateStr, setDateStr] = useState<string>(currentLocalBirthDate);
  const [timeStr, setTimeStr] = useState<string>(currentLocalBirthTime);
  const [selectedCityKey, setSelectedCityKey] = useState<string>(() => {
    try {
      return readAppSettings().defaultCityKey || "bengaluru";
    } catch {
      return "bengaluru";
    }
  });
  const [allCitiesList, setAllCitiesList] = useState<City[]>(getAllCities);

  // Manual Coordinates Override Toggle & Values
  const [showManualCoords, setShowManualCoords] = useState(false);
  const currentCity = useMemo(() => cityByKey(selectedCityKey), [selectedCityKey]);

  const [manualPlaceName, setManualPlaceName] = useState(currentCity.name);
  const [manualLatitude, setManualLatitude] = useState(currentCity.latitude);
  const [manualLongitude, setManualLongitude] = useState(currentCity.longitude);
  const [manualTzOffset, setManualTzOffset] = useState<number>(5.5); // Default IST +05:30

  // Birth details editor and locally saved profiles
  const [isBirthModalOpen, setIsBirthModalOpen] = useState(false);
  const [profileTab, setProfileTab] = useState<"manual" | "saved">("manual");
  const [savedProfiles, setSavedProfiles] = useState<BirthProfile[]>(readBirthProfiles);
  const [profileMessage, setProfileMessage] = useState("");
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);

  useEffect(() => {
    if (!isBirthModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsBirthModalOpen(false);
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isBirthModalOpen]);

  // Sync manual inputs when city changes
  useEffect(() => {
    if (showManualCoords) return;
    setManualPlaceName(currentCity.name);
    setManualLatitude(currentCity.latitude);
    setManualLongitude(currentCity.longitude);
    const offset = utcOffsetHours(currentCity.timeZone || "Asia/Kolkata", new Date());
    setManualTzOffset(offset);
  }, [currentCity, showManualCoords]);

  // Map Modal
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);

  // A4 Print & PDF Modal
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // Chart view setting: show/hide degrees
  const [showChartDegrees, setShowChartDegrees] = useState(true);

  // Calculation Results
  const [calculationResult, setCalculationResult] = useState<JatakaCalculationResult | null>(null);
  const [calcError, setCalcError] = useState<string | null>(null);

  // Perform Calculation function
  const runCalculation = (): boolean => {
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

      const userAyanamsha = (() => {
        try {
          return readAppSettings().ayanamsha ?? 1;
        } catch {
          return 1;
        }
      })();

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
        ayanamsha: userAyanamsha,
      });

      setCalculationResult(result);
      return true;
    } catch (err: unknown) {
      console.error("Calculation failed:", err);
      setCalcError(err instanceof Error ? err.message : "Failed to calculate horoscope.");
      return false;
    }
  };

  // Initial calculation on mount
  useEffect(() => {
    runCalculation();
  }, []);

  const handleCitySelectFromMap = (cityKey: string) => {
    const city = cityByKey(cityKey);
    setAllCitiesList(getAllCities());
    setSelectedCityKey(cityKey);
    if (showManualCoords) {
      setManualPlaceName(city.name);
      setManualLatitude(city.latitude);
      setManualLongitude(city.longitude);
      setManualTzOffset(utcOffsetHours(city.timeZone || "Asia/Kolkata", new Date()));
    }
    setIsMapModalOpen(false);
  };

  const saveBirthProfile = () => {
    const trimmedName = personName.trim();
    if (!trimmedName) {
      setProfileMessage("Please enter a name before saving this profile.");
      return;
    }

    const existing = savedProfiles.find((profile) =>
      profile.id === editingProfileId || profile.name.toLowerCase() === trimmedName.toLowerCase()
    );
    const profile: BirthProfile = {
      id: existing?.id ?? (globalThis.crypto?.randomUUID?.() ?? `birth-${Date.now()}`),
      name: trimmedName,
      gender,
      date: dateStr,
      time: timeStr,
      cityKey: selectedCityKey,
      manualCoords: showManualCoords,
      placeName: manualPlaceName,
      latitude: manualLatitude,
      longitude: manualLongitude,
      timezoneOffset: manualTzOffset,
    };
    const nextProfiles = existing
      ? savedProfiles.map((item) => item.id === existing.id ? profile : item)
      : [...savedProfiles, profile];

    try {
      localStorage.setItem(BIRTH_PROFILES_STORAGE_KEY, JSON.stringify(nextProfiles));
      setSavedProfiles(nextProfiles);
      setEditingProfileId(profile.id);
      setProfileMessage(`Saved ${trimmedName}'s birth details.`);
      setProfileTab("saved");
    } catch {
      setProfileMessage("Could not save this profile in local storage.");
    }
  };

  const loadBirthProfile = (profile: BirthProfile) => {
    setEditingProfileId(profile.id);
    setPersonName(profile.name);
    setGender(profile.gender || "Male");
    setDateStr(profile.date);
    setTimeStr(profile.time);
    setSelectedCityKey(profile.cityKey);
    setShowManualCoords(profile.manualCoords);
    setManualPlaceName(profile.placeName || cityByKey(profile.cityKey).name);
    setManualLatitude(profile.latitude ?? cityByKey(profile.cityKey).latitude);
    setManualLongitude(profile.longitude ?? cityByKey(profile.cityKey).longitude);
    setManualTzOffset(profile.timezoneOffset ?? 5.5);
    setProfileMessage(`${profile.name}'s details loaded. Select Apply to calculate.`);
    setProfileTab("manual");
  };

  const startNewBirthProfile = () => {
    setEditingProfileId(null);
    setPersonName("");
    setGender("Male");
    setDateStr(currentLocalBirthDate());
    setTimeStr(currentLocalBirthTime());
    setShowManualCoords(false);
    setSelectedCityKey(() => {
      try {
        return readAppSettings().defaultCityKey || "bengaluru";
      } catch {
        return "bengaluru";
      }
    });
    setProfileMessage("Enter new birth details, then Save Profile or Apply.");
    setProfileTab("manual");
  };

  const deleteBirthProfile = (profile: BirthProfile) => {
    if (!window.confirm(`Delete ${profile.name}'s saved profile?`)) return;
    const nextProfiles = savedProfiles.filter((item) => item.id !== profile.id);
    try {
      localStorage.setItem(BIRTH_PROFILES_STORAGE_KEY, JSON.stringify(nextProfiles));
      setSavedProfiles(nextProfiles);
      if (editingProfileId === profile.id) setEditingProfileId(null);
      setProfileMessage(`Deleted ${profile.name}'s profile.`);
    } catch {
      setProfileMessage("Could not delete this profile from local storage.");
    }
  };

  const applyBirthDetails = () => {
    if (runCalculation()) {
      setIsBirthModalOpen(false);
      setProfileMessage("");
    }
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
        <div className="jataka-top-actions">
          <button
            type="button"
            className="btn-print-action"
            onClick={() => setIsPrintModalOpen(true)}
            title="Print or Export A4 PDF Horoscope"
          >
            🖨️ Print / PDF
          </button>
        </div>
      </header>

      <main className="jataka-main-content">
        <button
          type="button"
          className="birth-summary-card"
          onClick={() => {
            setProfileMessage("");
            setProfileTab("manual");
            setIsBirthModalOpen(true);
          }}
          aria-label="Change birth details"
        >
          <span className="birth-summary-row birth-summary-name">
            <span aria-hidden="true">👤</span>
            <strong>{personName.trim() || "Birth Details"}</strong>
            <span className="birth-summary-gender">{gender}</span>
          </span>
          <span className="birth-summary-row birth-summary-date-time">
            <span className="birth-summary-detail">
              <span aria-hidden="true">📅</span>
              <strong>{displayBirthDate(dateStr)}</strong>
            </span>
            <span className="birth-summary-detail">
              <span aria-hidden="true">⏰</span>
              <strong>{timeStr || "--:--"}</strong>
            </span>
          </span>
          <span className="birth-summary-row birth-summary-place">
            <span aria-hidden="true">📍</span>
            <span>{showManualCoords ? manualPlaceName : currentCity.name}</span>
          </span>
        </button>

        {isBirthModalOpen && (
          <div
            className="birth-modal-backdrop"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setIsBirthModalOpen(false);
            }}
          >
            <section
              className="birth-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="birth-modal-title"
            >
              <header className="birth-modal-header">
                <h2 id="birth-modal-title"><span aria-hidden="true">✏️</span> Change Details</h2>
                <div className="birth-modal-header-actions">
                  <button type="button" className="birth-new-button" onClick={startNewBirthProfile}>New</button>
                  <button
                    type="button"
                    className="birth-modal-close"
                    onClick={() => setIsBirthModalOpen(false)}
                    aria-label="Close birth details"
                  >
                    ×
                  </button>
                </div>
              </header>

              <div className="birth-profile-tabs" role="tablist" aria-label="Birth profile options">
                <button
                  type="button"
                  role="tab"
                  aria-selected={profileTab === "manual"}
                  className={profileTab === "manual" ? "active" : ""}
                  onClick={() => { setProfileTab("manual"); setProfileMessage(""); }}
                >
                  Manual Entry
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={profileTab === "saved"}
                  className={profileTab === "saved" ? "active" : ""}
                  onClick={() => { setProfileTab("saved"); setProfileMessage(""); }}
                >
                  Saved Profiles{savedProfiles.length > 0 ? ` (${savedProfiles.length})` : ""}
                </button>
              </div>

              {profileTab === "manual" ? (
                <div className="birth-modal-content">
                  <div className="birth-modal-fields">
                    <label className="birth-modal-field birth-name-field">
                      <span>Name (to Save Profile)</span>
                      <input
                        type="text"
                        value={personName}
                        onChange={(e) => setPersonName(e.target.value)}
                        placeholder="Enter name here..."
                        autoComplete="name"
                      />
                    </label>
                    <label className="birth-modal-field birth-gender-field">
                      <span>Gender</span>
                      <select value={gender} onChange={(e) => setGender(e.target.value)}>
                        <option>Male</option>
                        <option>Female</option>
                        <option>Other</option>
                      </select>
                    </label>
                    <label className="birth-modal-field">
                      <span>Date</span>
                      <input type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} required />
                    </label>
                    <label className="birth-modal-field">
                      <span>Time</span>
                      <input type="time" step="1" value={timeStr} onChange={(e) => setTimeStr(e.target.value)} required />
                    </label>
                    <label className="birth-modal-field birth-place-field">
                      <span>Place</span>
                      <div className="birth-place-controls">
                        <select
                          value={selectedCityKey}
                          onChange={(e) => setSelectedCityKey(e.target.value)}
                          disabled={showManualCoords}
                          aria-label="Place of birth"
                        >
                          {allCitiesList.map((city) => (
                            <option key={city.key} value={city.key}>
                              {city.name}{city.isCustom ? " (Custom)" : ""}
                            </option>
                          ))}
                        </select>
                        <button type="button" onClick={() => setIsMapModalOpen(true)} title="Search or choose a place on the map">
                          📍 Map
                        </button>
                      </div>
                    </label>
                  </div>

                  <details className="birth-manual-coordinates" open={showManualCoords}>
                    <summary onClick={(e) => { e.preventDefault(); setShowManualCoords((value) => !value); }}>
                      Manual Coordinates
                    </summary>
                    {showManualCoords && (
                      <div className="birth-coordinate-fields">
                        <label className="birth-modal-field">
                          <span>Place Name</span>
                          <input type="text" value={manualPlaceName} onChange={(e) => setManualPlaceName(e.target.value)} />
                        </label>
                        <label className="birth-modal-field">
                          <span>Latitude</span>
                          <input type="number" step="0.0001" value={manualLatitude} onChange={(e) => setManualLatitude(Number(e.target.value))} />
                        </label>
                        <label className="birth-modal-field">
                          <span>Longitude</span>
                          <input type="number" step="0.0001" value={manualLongitude} onChange={(e) => setManualLongitude(Number(e.target.value))} />
                        </label>
                        <label className="birth-modal-field">
                          <span>Timezone Offset (UTC hours)</span>
                          <input type="number" step="0.25" value={manualTzOffset} onChange={(e) => setManualTzOffset(Number(e.target.value))} />
                        </label>
                      </div>
                    )}
                  </details>
                </div>
              ) : (
                <div className="saved-birth-profiles" role="tabpanel">
                  {savedProfiles.length ? savedProfiles.map((profile) => (
                    <div className="saved-birth-profile" key={profile.id}>
                      <button
                        type="button"
                        className="saved-birth-profile-select"
                        onClick={() => loadBirthProfile(profile)}
                      >
                        <strong>{profile.name}</strong>
                        <span>{displayBirthDate(profile.date)} · {profile.time.slice(0, 5)} · {profile.manualCoords ? profile.placeName : cityByKey(profile.cityKey).name}</span>
                      </button>
                      <div className="saved-birth-profile-actions">
                        <button
                          type="button"
                          className="saved-birth-profile-action"
                          onClick={() => loadBirthProfile(profile)}
                          aria-label={`Edit ${profile.name}`}
                          title="Edit profile"
                        >
                          ✏️
                        </button>
                        <button
                          type="button"
                          className="saved-birth-profile-action delete"
                          onClick={() => deleteBirthProfile(profile)}
                          aria-label={`Delete ${profile.name}`}
                          title="Delete profile"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  )) : (
                    <p className="saved-profiles-empty">No saved profiles yet. Enter details and choose Save Profile.</p>
                  )}
                </div>
              )}

              {profileMessage && <p className="birth-profile-message" role="status">{profileMessage}</p>}

              <footer className="birth-modal-actions">
                <button type="button" className="birth-save-button" onClick={saveBirthProfile}>Save Profile</button>
                <button type="button" className="birth-apply-button" onClick={applyBirthDetails}>Apply</button>
              </footer>
            </section>
          </div>
        )}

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
                <span className="section-icon">☸️</span> Birth Charts
              </h2>
              <label className="checkbox-toggle">
                <input
                  type="checkbox"
                  checked={showChartDegrees}
                  onChange={(e) => setShowChartDegrees(e.target.checked)}
                />
                <span>Show Degrees</span>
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

      {/* A4 Print & PDF Report Modal */}
      {calculationResult && (
        <JatakaPrintModal
          isOpen={isPrintModalOpen}
          onClose={() => setIsPrintModalOpen(false)}
          personName={personName}
          gender={gender}
          dateStr={dateStr}
          timeStr={timeStr}
          cityName={showManualCoords ? manualPlaceName : currentCity.name}
          latitude={showManualCoords ? Number(manualLatitude) : currentCity.latitude}
          longitude={showManualCoords ? Number(manualLongitude) : currentCity.longitude}
          timezoneOffset={
            showManualCoords
              ? Number(manualTzOffset)
              : utcOffsetHours(currentCity.timeZone || "Asia/Kolkata", new Date())
          }
          result={calculationResult}
        />
      )}

      {/* Footer */}
      <footer className="jataka-footer">
        <p>e-Jataka 1.0 &bull; Precision Vedic Astrology &amp; Horoscope Suite &bull; Chitrapaksha (Lahiri) Ayanamsha</p>
      </footer>
    </div>
  );
}
