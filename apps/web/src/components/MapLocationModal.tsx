import { useState } from "react";
import {
  type City,
  deleteCustomCity,
  readCustomCities,
  saveCustomCity,
} from "../engine/cities";

interface MapLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCity: (cityKey: string) => void;
  currentCity: City;
}

interface NominatimResult {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  name: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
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
}: MapLocationModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);
  const [searchError, setSearchError] = useState("");

  const [placeName, setPlaceName] = useState(currentCity.name);
  const [latitude, setLatitude] = useState<number>(currentCity.latitude);
  const [longitude, setLongitude] = useState<number>(currentCity.longitude);
  const [altitude, setAltitude] = useState<number>(currentCity.altitude || 20);
  const [timeZone, setTimeZone] = useState<string>(
    currentCity.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata"
  );
  const [showManualForm, setShowManualForm] = useState(false);

  const [customCities, setCustomCities] = useState<City[]>(readCustomCities);

  if (!isOpen) return null;

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setSearchError("");
    setSearchResults([]);

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        searchQuery.trim()
      )}&limit=10&addressdetails=1`;
      const res = await fetch(url, {
        headers: {
          "Accept-Language": "en",
        },
      });
      if (!res.ok) throw new Error(`Search failed: HTTP ${res.status}`);
      const data: NominatimResult[] = await res.json();
      if (!data || data.length === 0) {
        setSearchError("No locations found for this query. Try a different city or village name.");
      } else {
        setSearchResults(data);
      }
    } catch (err) {
      setSearchError(
        "Location search failed. Please verify your internet connection or enter coordinates manually below."
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectResult = (result: NominatimResult) => {
    const lat = Number(parseFloat(result.lat).toFixed(5));
    const lon = Number(parseFloat(result.lon).toFixed(5));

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
      timeZone: timeZone || "Asia/Kolkata",
      isCustom: true,
    };

    saveCustomCity(newCity);
    setCustomCities(readCustomCities());
    onSelectCity(key);
    onClose();
  };

  const handleSaveManual = () => {
    const trimmed = placeName.trim() || "Custom Place";
    const key = `custom_${trimmed.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${Date.now().toString(36)}`;
    const newCity: City = {
      key,
      name: trimmed,
      telugu: trimmed,
      latitude,
      longitude,
      altitude,
      timeZone,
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

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        background: "rgba(0, 0, 0, 0.75)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="panel"
        style={{
          width: "100%",
          maxWidth: "680px",
          maxHeight: "88vh",
          overflowY: "auto",
          background: "var(--bg)",
          border: "1px solid var(--border)",
          borderRadius: "14px",
          padding: "24px",
          boxShadow: "0 20px 45px rgba(0,0,0,0.5)",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        {/* Modal Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border)", paddingBottom: "12px" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.2rem", color: "var(--gold)", display: "flex", alignItems: "center", gap: "8px" }}>
              <span>🔍</span> Search &amp; Add Location
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: "12px", color: "var(--muted)" }}>
              Search any city, town, or village worldwide to calculate planetary positions and Muhurtha.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--muted)",
              fontSize: "22px",
              cursor: "pointer",
              padding: "4px 8px",
            }}
            aria-label="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearch} style={{ display: "flex", gap: "10px" }}>
          <input
            type="text"
            placeholder="Type place name (e.g. Nellipatla, Tirupati, Kurnool, London)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
            style={{
              flex: 1,
              height: "42px",
              padding: "8px 14px",
              borderRadius: "8px",
              border: "1px solid var(--border)",
              background: "var(--bg-2)",
              color: "var(--text)",
              fontSize: "14px",
            }}
          />
          <button
            type="submit"
            disabled={isSearching}
            style={{
              height: "42px",
              padding: "0 20px",
              borderRadius: "8px",
              border: "1px solid var(--accent)",
              background: "var(--accent)",
              color: "#1b1307",
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {isSearching ? "Searching..." : "Search"}
          </button>
        </form>

        {searchError && (
          <div style={{ padding: "10px 14px", borderRadius: "8px", background: "rgba(220, 53, 69, 0.15)", color: "#ff6b6b", fontSize: "13px" }}>
            {searchError}
          </div>
        )}

        {/* Search Results List */}
        {searchResults.length > 0 && (
          <div style={{ display: "grid", gap: "10px" }}>
            <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--gold)" }}>
              Matching Places ({searchResults.length}) — Click to Select:
            </span>
            <div
              style={{
                display: "grid",
                gap: "8px",
                maxHeight: "320px",
                overflowY: "auto",
                paddingRight: "4px",
              }}
            >
              {searchResults.map((r) => {
                const lat = parseFloat(r.lat).toFixed(4);
                const lon = parseFloat(r.lon).toFixed(4);
                return (
                  <div
                    key={r.place_id}
                    onClick={() => handleSelectResult(r)}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "12px",
                      padding: "12px 14px",
                      borderRadius: "8px",
                      border: "1px solid var(--border)",
                      background: "var(--bg-2)",
                      cursor: "pointer",
                      transition: "border-color 0.15s, background 0.15s",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = "var(--gold)";
                      e.currentTarget.style.background = "rgba(200, 148, 50, 0.1)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = "var(--border)";
                      e.currentTarget.style.background = "var(--bg-2)";
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: "14px", color: "var(--text)", marginBottom: "4px" }}>
                        📍 {r.display_name}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                        Coordinates: {lat}° N, {lon}° E
                      </div>
                    </div>
                    <button
                      type="button"
                      style={{
                        padding: "6px 14px",
                        borderRadius: "6px",
                        border: "1px solid var(--accent)",
                        background: "var(--accent)",
                        color: "#1b1307",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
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

        {/* Previously Saved Custom Locations */}
        {customCities.length > 0 && (
          <div style={{ display: "grid", gap: "8px", borderTop: "1px solid var(--border)", paddingTop: "14px" }}>
            <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--gold)" }}>
              Saved Custom Locations ({customCities.length}):
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {customCities.map((c) => (
                <div
                  key={c.key}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "var(--bg-2)",
                    border: "1px solid var(--border)",
                    borderRadius: "6px",
                    padding: "6px 10px",
                    fontSize: "12px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCity(c.key);
                      onClose();
                    }}
                    style={{ background: "none", border: "none", color: "var(--text)", cursor: "pointer", fontWeight: 600, padding: 0 }}
                    title="Select this location"
                  >
                    📍 {c.name} ({c.latitude.toFixed(2)}°, {c.longitude.toFixed(2)}°)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCity(c.key)}
                    style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: "12px", padding: "0 2px" }}
                    title="Delete location"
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
        <div style={{ borderTop: "1px solid var(--border)", paddingTop: "12px" }}>
          <button
            type="button"
            onClick={() => setShowManualForm(!showManualForm)}
            style={{
              background: "none",
              border: "none",
              color: "var(--gold)",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
              padding: 0,
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            {showManualForm ? "▲ Hide Manual Coordinate Entry" : "▼ Enter Coordinates Manually (Advanced)"}
          </button>

          {showManualForm && (
            <div
              style={{
                marginTop: "12px",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                gap: "10px",
                background: "var(--bg-2)",
                padding: "14px",
                borderRadius: "8px",
                border: "1px solid var(--border)",
              }}
            >
              <label style={{ display: "grid", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--muted)" }}>
                <span>Place Name:</span>
                <input
                  type="text"
                  value={placeName}
                  onChange={(e) => setPlaceName(e.target.value)}
                  style={{ padding: "6px 8px", borderRadius: "6px", border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", font: "inherit" }}
                />
              </label>

              <label style={{ display: "grid", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--muted)" }}>
                <span>Latitude (°N):</span>
                <input
                  type="number"
                  step="0.0001"
                  value={latitude}
                  onChange={(e) => setLatitude(parseFloat(e.target.value) || 0)}
                  style={{ padding: "6px 8px", borderRadius: "6px", border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", font: "inherit" }}
                />
              </label>

              <label style={{ display: "grid", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--muted)" }}>
                <span>Longitude (°E):</span>
                <input
                  type="number"
                  step="0.0001"
                  value={longitude}
                  onChange={(e) => setLongitude(parseFloat(e.target.value) || 0)}
                  style={{ padding: "6px 8px", borderRadius: "6px", border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", font: "inherit" }}
                />
              </label>

              <label style={{ display: "grid", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--muted)" }}>
                <span>Altitude (meters):</span>
                <input
                  type="number"
                  value={altitude}
                  onChange={(e) => setAltitude(parseInt(e.target.value, 10) || 0)}
                  style={{ padding: "6px 8px", borderRadius: "6px", border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", font: "inherit" }}
                />
              </label>

              <label style={{ display: "grid", gap: "4px", fontSize: "11px", fontWeight: 700, color: "var(--muted)" }}>
                <span>Time Zone:</span>
                <select
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  style={{ padding: "6px 8px", borderRadius: "6px", border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", font: "inherit" }}
                >
                  {!COMMON_TIMEZONES.includes(timeZone) && <option value={timeZone}>{timeZone}</option>}
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </label>

              <div style={{ display: "flex", alignItems: "end" }}>
                <button
                  type="button"
                  onClick={handleSaveManual}
                  style={{
                    height: "34px",
                    width: "100%",
                    borderRadius: "6px",
                    border: "1px solid var(--accent)",
                    background: "var(--accent)",
                    color: "#1b1307",
                    fontWeight: 700,
                    fontSize: "12px",
                    cursor: "pointer",
                  }}
                >
                  Save &amp; Select
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", borderTop: "1px solid var(--border)", paddingTop: "12px" }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "8px 18px",
              borderRadius: "8px",
              border: "1px solid var(--border)",
              background: "var(--bg-2)",
              color: "var(--text)",
              fontSize: "13px",
              cursor: "pointer",
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
