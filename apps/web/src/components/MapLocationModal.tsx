import { useState, useEffect, useRef } from "react";
import {
  type City,
  deleteCustomCity,
  readCustomCities,
  saveCustomCity,
} from "../engine/cities";
import { detectTimeZone } from "../lib/timezoneLookup";

interface MapLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCity: (cityKey: string) => void;
  currentCity: City;
  initialQuery?: string;
}

interface NominatimResult {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  name: string;
  address?: {
    village?: string;
    town?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
];

export default function MapLocationModal({
  isOpen,
  onClose,
  onSelectCity,
  currentCity,
  initialQuery,
}: MapLocationModalProps) {
  const [searchQuery, setSearchQuery] = useState(initialQuery ?? "");
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);
  const [searchError, setSearchError] = useState("");

  const [placeName, setPlaceName] = useState(initialQuery?.trim() || currentCity.name);
  const [latitude, setLatitude] = useState<number>(currentCity.latitude);
  const [longitude, setLongitude] = useState<number>(currentCity.longitude);
  const [altitude, setAltitude] = useState<number>(currentCity.altitude || 20);
  const [timeZone, setTimeZone] = useState<string>(
    currentCity.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata"
  );
  const [tzManuallyEdited, setTzManuallyEdited] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);

  const [customCities, setCustomCities] = useState<City[]>(readCustomCities);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchRequest = useRef<AbortController | null>(null);
  const explicitSearch = initialQuery !== undefined;
  const minimumLength = explicitSearch ? 2 : 5;

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setSearchQuery(initialQuery ?? "");
      setSearchResults([]);
      setSearchError("");
      setIsSearching(false);
      setTzManuallyEdited(false);
      setCustomCities(readCustomCities());
      const timer = setTimeout(() => searchInputRef.current?.focus(), 100);
      return () => {
        clearTimeout(timer);
        searchRequest.current?.abort();
      };
    }
  }, [isOpen, initialQuery]);

  // Execute Search Helper
  const executeSearch = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (trimmed.length < minimumLength) {
      setSearchResults([]);
      setSearchError("");
      setIsSearching(false);
      return;
    }

    searchRequest.current?.abort();
    const request = new AbortController();
    searchRequest.current = request;
    setIsSearching(true);
    setSearchResults([]);
    setSearchError("");

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        trimmed
      )}&limit=8&addressdetails=1`;
      const res = await fetch(url, {
        signal: request.signal,
        headers: {
          "Accept-Language": "en",
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: NominatimResult[] = await res.json();
      if (request.signal.aborted) return;
      if (!data || data.length === 0) {
        setSearchError("No places found. Check spelling or enter manually below.");
        setSearchResults([]);
      } else {
        setSearchResults(data);
        setSearchError("");
      }
    } catch {
      if (request.signal.aborted) return;
      setSearchError("Network issue searching online. Enter coordinates manually below.");
      setSearchResults([]);
    } finally {
      if (!request.signal.aborted) setIsSearching(false);
    }
  };

  // Debounced auto-search when 5 or more letters are typed
  useEffect(() => {
    if (!isOpen || explicitSearch) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 5) {
      setSearchResults([]);
      setSearchError("");
      setIsSearching(false);
      return;
    }

    const timer = setTimeout(() => {
      executeSearch(trimmed);
    }, 450);

    return () => clearTimeout(timer);
  }, [searchQuery, explicitSearch, isOpen]);

  if (!isOpen) return null;

  function canSelectPlace(lat: number, lon: number, tzToValidate = timeZone) {
    if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180) {
      setSearchError("Enter a latitude from −90 to 90 and a longitude from −180 to 180.");
      return false;
    }
    try {
      new Intl.DateTimeFormat("en", { timeZone: tzToValidate.trim() });
      return true;
    } catch {
      setSearchError("Enter a valid time zone, such as Asia/Kolkata or Europe/London.");
      return false;
    }
  }

  const handleSelectResult = (result: NominatimResult) => {
    const lat = Number(parseFloat(result.lat).toFixed(5));
    const lon = Number(parseFloat(result.lon).toFixed(5));
    const resolvedTimeZone = detectTimeZone(lat, lon) ?? timeZone.trim();
    if (!canSelectPlace(lat, lon, resolvedTimeZone)) return;
    setTimeZone(resolvedTimeZone);

    const shortName =
      result.name ||
      result.address?.village ||
      result.address?.town ||
      result.address?.city ||
      result.display_name.split(",")[0].trim();

    const finalName = shortName.length < 30 ? shortName : shortName.slice(0, 30);
    const key = `custom_${finalName.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${Date.now().toString(36)}`;

    const newCity: City = {
      key,
      name: finalName,
      telugu: finalName,
      latitude: lat,
      longitude: lon,
      altitude: 20,
      timeZone: resolvedTimeZone,
      isCustom: true,
    };

    saveCustomCity(newCity);
    setCustomCities(readCustomCities());
    onSelectCity(key);
    onClose();
  };

  const handleSaveManual = () => {
    if (!canSelectPlace(latitude, longitude)) return;
    const trimmed = placeName.trim() || "Custom Place";
    const key = `custom_${trimmed.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${Date.now().toString(36)}`;
    const newCity: City = {
      key,
      name: trimmed,
      telugu: trimmed,
      latitude,
      longitude,
      altitude,
      timeZone: timeZone.trim(),
      isCustom: true,
    };

    saveCustomCity(newCity);
    setCustomCities(readCustomCities());
    onSelectCity(key);
    onClose();
  };

  const handleDeleteCity = (key: string) => {
    deleteCustomCity(key);
    setCustomCities(readCustomCities());
  };

  const trimmedQuery = searchQuery.trim();

  return (
    <div
      className="loc-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="loc-modal-title"
    >
      <div className="loc-modal-dialog">
        {/* Short & Clean Header */}
        <div className="loc-modal-header">
          <div>
            <h2 id="loc-modal-title" className="loc-modal-title">
              <span>📍</span> Find Location
            </h2>
            <p className="loc-modal-subtitle">
              {explicitSearch ? "Search OpenStreetMap by village, town or city. Verify the time zone before selecting a result." : "Type 5+ letters to search worldwide places"}
            </p>
          </div>
          <button
            type="button"
            className="loc-modal-close-btn"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="loc-modal-body">
          {/* Search Box without Search button */}
          <div className="loc-search-box">
            <span className="loc-search-icon" aria-hidden="true">
              🔍
            </span>
            <input
              ref={searchInputRef}
              type="text"
              className="loc-search-input"
              aria-label="Place name"
              placeholder={explicitSearch ? "Place, district or state" : "Type place name (min. 5 letters)..."}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (explicitSearch) {
                  searchRequest.current?.abort();
                  setIsSearching(false);
                  setSearchResults([]);
                  setSearchError("");
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  executeSearch(searchQuery);
                }
              }}
            />
            {explicitSearch ? (
              <button type="button" className="loc-select-chip" disabled={trimmedQuery.length < minimumLength || isSearching}
                onClick={() => void executeSearch(searchQuery)}>Search</button>
            ) : searchQuery && (
              <button
                type="button"
                className="loc-clear-btn"
                onClick={() => setSearchQuery("")}
                aria-label="Clear text"
              >
                ✕
              </button>
            )}
          </div>

          {explicitSearch && (
            <label className="loc-manual-field">
              Time zone
              <input list="terminal-place-timezones" value={timeZone} onChange={(event) => setTimeZone(event.target.value)} />
              <datalist id="terminal-place-timezones">
                {COMMON_TIMEZONES.map((zone) => <option key={zone} value={zone} />)}
              </datalist>
            </label>
          )}

          {/* Dynamic Status / Hint */}
          {!explicitSearch && trimmedQuery.length > 0 && trimmedQuery.length < 5 && (
            <div className="loc-status-hint">
              Type {5 - trimmedQuery.length} more letter
              {5 - trimmedQuery.length > 1 ? "s" : ""} to search automatically...
            </div>
          )}
          {isSearching && (
            <div className="loc-status-hint is-loading" role="status">
              ⏳ Searching places for "{trimmedQuery}"...
            </div>
          )}

          {/* Error Message */}
          {searchError && (
            <div className="loc-error-banner" role="alert">{searchError}</div>
          )}

          {/* Auto-popup Search Results */}
          {searchResults.length > 0 && (
            <div>
              <div
                style={{
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  color: "var(--jk-accent-text, #b45309)",
                  marginBottom: "6px",
                }}
              >
                Select Location ({searchResults.length}):
              </div>
              <div className="loc-results-list">
                {searchResults.map((r) => {
                  const latNum = parseFloat(r.lat);
                  const lonNum = parseFloat(r.lon);
                  const lat = latNum.toFixed(4);
                  const lon = lonNum.toFixed(4);
                  const detectedTz = detectTimeZone(latNum, lonNum);
                  const primaryName =
                    r.name ||
                    r.address?.village ||
                    r.address?.town ||
                    r.address?.city ||
                    r.display_name.split(",")[0].trim();

                  return (
                    <div
                      key={r.place_id}
                      className="loc-result-card"
                      onClick={() => handleSelectResult(r)}
                      tabIndex={0}
                      role="button"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectResult(r);
                        }
                      }}
                    >
                      <div className="loc-result-info">
                        <div className="loc-result-name">📍 {primaryName}</div>
                        <div className="loc-result-desc" title={r.display_name}>
                          {r.display_name}
                        </div>
                        <div className="loc-result-coords">
                          {lat}° N, {lon}° E{detectedTz ? ` • ${detectedTz}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="loc-select-chip"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectResult(r);
                        }}
                      >
                        Select
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Saved Custom Locations */}
          {customCities.length > 0 && (
            <div className="loc-saved-wrap">
              <span className="loc-section-label">
                Saved Locations ({customCities.length})
              </span>
              <div className="loc-chips-grid">
                {customCities.map((c) => (
                  <div key={c.key} className="loc-chip">
                    <button
                      type="button"
                      className="loc-chip-btn"
                      onClick={() => {
                        onSelectCity(c.key);
                        onClose();
                      }}
                      title={`Select ${c.name} (${c.latitude.toFixed(2)}°, ${c.longitude.toFixed(2)}°)`}
                    >
                      📍 {c.name}
                    </button>
                    <button
                      type="button"
                      className="loc-chip-del"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteCity(c.key);
                      }}
                      title={`Delete ${c.name}`}
                      aria-label={`Delete ${c.name}`}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Manual Coordinates Form Toggle */}
          <div className="loc-manual-wrap">
            <button
              type="button"
              className="loc-manual-toggle"
              onClick={() => setShowManualForm(!showManualForm)}
            >
              <span>⚙</span>
              <span>
                {showManualForm
                  ? "Hide Manual Coordinates"
                  : "Enter Coordinates Manually"}
              </span>
            </button>

            {showManualForm && (
              <div className="loc-manual-grid">
                <div className="loc-manual-field">
                  <label htmlFor="man-place-name">Place Name</label>
                  <input
                    id="man-place-name"
                    type="text"
                    value={placeName}
                    onChange={(e) => setPlaceName(e.target.value)}
                  />
                </div>

                <div className="loc-manual-field">
                  <label htmlFor="man-lat">Latitude (°N)</label>
                  <input
                    id="man-lat"
                    type="number"
                    step="0.0001"
                    value={latitude}
                    onChange={(e) => {
                      const nextLat = parseFloat(e.target.value) || 0;
                      setLatitude(nextLat);
                      if (!tzManuallyEdited) {
                        const detected = detectTimeZone(nextLat, longitude);
                        if (detected) setTimeZone(detected);
                      }
                    }}
                  />
                </div>

                <div className="loc-manual-field">
                  <label htmlFor="man-lon">Longitude (°E)</label>
                  <input
                    id="man-lon"
                    type="number"
                    step="0.0001"
                    value={longitude}
                    onChange={(e) => {
                      const nextLon = parseFloat(e.target.value) || 0;
                      setLongitude(nextLon);
                      if (!tzManuallyEdited) {
                        const detected = detectTimeZone(latitude, nextLon);
                        if (detected) setTimeZone(detected);
                      }
                    }}
                  />
                </div>

                <div className="loc-manual-field">
                  <label htmlFor="man-alt">Altitude (m)</label>
                  <input
                    id="man-alt"
                    type="number"
                    value={altitude}
                    onChange={(e) =>
                      setAltitude(parseInt(e.target.value, 10) || 0)
                    }
                  />
                </div>

                <div className="loc-manual-field" style={{ gridColumn: "1 / -1" }}>
                  <label htmlFor="man-tz">Time Zone</label>
                  <select
                    id="man-tz"
                    value={timeZone}
                    onChange={(e) => {
                      setTzManuallyEdited(true);
                      setTimeZone(e.target.value);
                    }}
                  >
                    {!COMMON_TIMEZONES.includes(timeZone) && (
                      <option value={timeZone}>{timeZone}</option>
                    )}
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ gridColumn: "1 / -1", marginTop: "4px" }}>
                  <button
                    type="button"
                    className="loc-manual-save-btn"
                    onClick={handleSaveManual}
                  >
                    Save &amp; Select Location
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="loc-modal-footer">
          <button type="button" className="loc-close-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
