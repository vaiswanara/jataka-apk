import { lazy, Suspense, useState, useMemo, useEffect } from "react";
import {
  cityByKey,
  getAllCities,
  saveCustomCity,
  type City,
} from "../engine/cities";
import {
  calculateJataka,
  computeDivisionalChart,
  computeTransitChart,
  DIVISIONAL_CHARTS,
  type JatakaCalculationResult,
} from "../lib/jataka";
import { birthUtcOffsetHours, utcOffsetHours } from "../lib/format";
import { readAppSettings } from "../lib/settings";
import { APP_DISPLAY_NAME } from "../lib/appVersion";
import SouthIndianKundali, { type ChartDropdownOption } from "./SouthIndianKundali";
import BirthPanchangaCard from "./BirthPanchangaCard";
import PlanetaryPositionsTable from "./PlanetaryPositionsTable";
import VimshottariDashaTable from "./VimshottariDashaTable";
import ShadbalaTable from "./ShadbalaTable";
import AshtakavargaChart from "./AshtakavargaChart";
import MapLocationModal from "./MapLocationModal";
import TransitView from "./TransitView";

const JatakaPrintModal = lazy(() => import("./JatakaPrintModal"));

function getInitialParamsFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const dob = params.get("dob");
    if (!dob) return null;

    const name = params.get("name") || "";
    const gender = params.get("gender") || "Male";
    const tob = params.get("tob") || "12:00:00";
    const city = params.get("city");
    const manualParam = params.get("manual");
    const place = params.get("place") || "";
    const lat = params.get("lat") ? Number(params.get("lat")) : null;
    const lon = params.get("lon") ? Number(params.get("lon")) : null;
    const tz = params.get("tz") ? Number(params.get("tz")) : 5.5;
    const varga = params.get("varga") ? Number(params.get("varga")) : null;
    const mode: "natal" | "transit" = params.get("mode") === "transit" ? "transit" : "natal";

    // If place was not provided but city key is like "custom_nellipatla_..."
    let resolvedPlace = place;
    if (!resolvedPlace && city && city.startsWith("custom_")) {
      const parts = city.split("_");
      if (parts.length >= 2 && parts[1]) {
        resolvedPlace = parts[1].charAt(0).toUpperCase() + parts[1].slice(1);
      }
    }

    const hasCoords = lat !== null && lon !== null && !isNaN(lat) && !isNaN(lon);
    const isCustomCityKey = Boolean(city && city.startsWith("custom_"));
    const manual = manualParam === "1" || manualParam === "true" || hasCoords || isCustomCityKey;

    // Register into custom cities catalogue if coordinates and place are provided, or if custom key given
    if (resolvedPlace && (hasCoords || isCustomCityKey) && (!city || cityByKey(city).key !== city)) {
      const customKey = city || `custom_${resolvedPlace.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
      saveCustomCity({
        key: customKey,
        name: resolvedPlace,
        telugu: resolvedPlace,
        latitude: hasCoords ? (lat as number) : 17.385,
        longitude: hasCoords ? (lon as number) : 78.4867,
        altitude: 20,
        timeZone: "Asia/Kolkata",
        isCustom: true,
      });
    }

    return {
      name,
      gender,
      dob,
      tob,
      city,
      manual,
      place: resolvedPlace,
      lat,
      lon,
      tz,
      varga,
      mode,
    };
  } catch {
    return null;
  }
}

function buildShareUrl(params: {
  name: string;
  gender: string;
  dob: string;
  tob: string;
  cityKey: string;
  manualCoords: boolean;
  placeName: string;
  lat: number;
  lon: number;
  tz: number;
  selectedVarga?: number;
  d1ChartMode?: string;
}): string {
  try {
    const base = window.location.href.split("?")[0].split("#")[0];
    const url = new URL(base);
    if (params.name) url.searchParams.set("name", params.name);
    if (params.gender && params.gender !== "Male") url.searchParams.set("gender", params.gender);
    url.searchParams.set("dob", params.dob);
    url.searchParams.set("tob", params.tob);

    // ALWAYS encode place, lat, lon and tz so the link works 100% reliably
    // on ANY recipient browser/device without requiring pre-existing localStorage
    url.searchParams.set("place", params.placeName);
    url.searchParams.set("lat", String(params.lat));
    url.searchParams.set("lon", String(params.lon));
    if (params.tz !== undefined && !isNaN(params.tz)) {
      url.searchParams.set("tz", String(params.tz));
    }

    if (params.cityKey) {
      url.searchParams.set("city", params.cityKey);
    }

    if (params.selectedVarga && params.selectedVarga !== 9) {
      url.searchParams.set("varga", String(params.selectedVarga));
    }
    if (params.d1ChartMode && params.d1ChartMode !== "natal") {
      url.searchParams.set("mode", params.d1ChartMode);
    }

    return url.toString();
  } catch {
    return window.location.href;
  }
}

const DIVISIONAL_DROPDOWN_OPTIONS: ChartDropdownOption[] = [
  { key: 1, name: "Natal", code: "D1" },
  { key: 2, name: "Hora", code: "D2" },
  { key: 3, name: "Drekkana", code: "D3" },
  { key: 4, name: "Chaturthamsha", code: "D4" },
  { key: 7, name: "Saptamsha", code: "D7" },
  { key: 9, name: "Navamsha", code: "D9" },
  { key: 10, name: "Dasamsha", code: "D10" },
  { key: 12, name: "Dwadashamsha", code: "D12" },
  { key: 16, name: "Shodashamsha", code: "D16" },
  { key: 20, name: "Vimshamsha", code: "D20" },
  { key: 24, name: "Chaturvimshamsha", code: "D24" },
  { key: 27, name: "Saptavimshamsha", code: "D27" },
  { key: 30, name: "Trimshamsha", code: "D30" },
  { key: 40, name: "Khavedamsha", code: "D40" },
  { key: 45, name: "Akshavedamsha", code: "D45" },
  { key: 60, name: "Shashtiamsha", code: "D60" },
];

const D1_DROPDOWN_OPTIONS: ChartDropdownOption[] = [
  { key: "natal", name: "Natal", code: "D1" },
  { key: "transit", name: "Transit", code: "T1" },
];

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

function calculateAge(date: string): number | null {
  try {
    const [year, month, day] = date.split("-").map(Number);
    if (!year || !month || !day) return null;
    const today = new Date();
    let age = today.getFullYear() - year;
    const m = today.getMonth() + 1 - month;
    if (m < 0 || (m === 0 && today.getDate() < day)) {
      age--;
    }
    return age >= 0 ? age : null;
  } catch {
    return null;
  }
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

  // URL Query Parameters (Zero-Server Chart Sharing)
  const urlInit = useMemo(() => getInitialParamsFromUrl(), []);
  const [urlBannerDismissed, setUrlBannerDismissed] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  useEffect(() => {
    if (!copySuccess) return;
    const timer = setTimeout(() => setCopySuccess(false), 2500);
    return () => clearTimeout(timer);
  }, [copySuccess]);

  // Form inputs state (initialised from URL if available, else defaults)
  const [personName, setPersonName] = useState(() => urlInit?.name || "");
  const [gender, setGender] = useState(() => urlInit?.gender || "Male");
  const [dateStr, setDateStr] = useState<string>(() => urlInit?.dob || currentLocalBirthDate());
  const [timeStr, setTimeStr] = useState<string>(() => urlInit?.tob || currentLocalBirthTime());
  const birthAge = useMemo(() => calculateAge(dateStr), [dateStr]);
  const [selectedCityKey, setSelectedCityKey] = useState<string>(() => {
    if (urlInit?.city) return urlInit.city;
    try {
      return readAppSettings().defaultCityKey || "bengaluru";
    } catch {
      return "bengaluru";
    }
  });
  const [allCitiesList, setAllCitiesList] = useState<City[]>(getAllCities);

  // Manual Coordinates Override Toggle & Values
  const [showManualCoords, setShowManualCoords] = useState(() => Boolean(urlInit?.manual));
  const currentCity = useMemo(() => cityByKey(selectedCityKey), [selectedCityKey]);

  const [manualPlaceName, setManualPlaceName] = useState(() => urlInit?.place || currentCity.name);
  const [manualLatitude, setManualLatitude] = useState(() => urlInit?.lat ?? currentCity.latitude);
  const [manualLongitude, setManualLongitude] = useState(() => urlInit?.lon ?? currentCity.longitude);
  const [manualTzOffset, setManualTzOffset] = useState<number>(() => urlInit?.tz ?? 5.5);

  const displayPlace = useMemo(() => {
    if (showManualCoords && manualPlaceName) return manualPlaceName;
    if (currentCity && currentCity.name && currentCity.key !== "hyderabad") return currentCity.name;
    if (selectedCityKey && selectedCityKey.startsWith("custom_")) {
      const parts = selectedCityKey.split("_");
      if (parts.length >= 2 && parts[1]) {
        return parts[1].charAt(0).toUpperCase() + parts[1].slice(1);
      }
    }
    return currentCity.name || manualPlaceName || "Hyderabad";
  }, [showManualCoords, manualPlaceName, currentCity, selectedCityKey]);

  // Birth details editor and locally saved profiles
  const [isBirthModalOpen, setIsBirthModalOpen] = useState(false);
  const [isCoordsSectionOpen, setIsCoordsSectionOpen] = useState(false);
  const [profileTab, setProfileTab] = useState<"manual" | "saved">("manual");
  const [savedProfiles, setSavedProfiles] = useState<BirthProfile[]>(readBirthProfiles);

  useEffect(() => {
    const handleProfilesChange = () => {
      setSavedProfiles(readBirthProfiles());
    };
    window.addEventListener("ejataka-profiles-changed", handleProfilesChange);
    return () => window.removeEventListener("ejataka-profiles-changed", handleProfilesChange);
  }, []);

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

  // Sync manual inputs when city changes (only if manual coords override not active)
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

  // A4 Print & PDF Modal (opens automatically if ?print=1 in URL)
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      return p.get("print") === "1" || p.get("print") === "true";
    }
    return false;
  });

  // Chart view setting: show/hide degrees
  const [showChartDegrees, setShowChartDegrees] = useState(true);

  // Divisional Chart state for right chart (defaults to D9 Navamsha or from URL)
  const [selectedVarga, setSelectedVarga] = useState<number>(() => urlInit?.varga ?? 9);

  // Active view tab: "natal" (default) or "transit" (Gochara)
  const [activeTab, setActiveTab] = useState<"natal" | "transit">(() => {
    return urlInit?.mode === "transit" ? "transit" : "natal";
  });

  // Natal vs Transit state for left chart (defaults to "natal" D1 or from URL)
  const [d1ChartMode, setD1ChartMode] = useState<"natal" | "transit">(() => urlInit?.mode || "natal");
  const [transitDate, setTransitDate] = useState<Date>(() => new Date());

  // Calculation Results
  const [calculationResult, setCalculationResult] = useState<JatakaCalculationResult | null>(null);
  const [calculatedOffset, setCalculatedOffset] = useState(5.5);
  const [calcError, setCalcError] = useState<string | null>(null);

  // Active divisional chart info and calculated positions
  const activeDivisionalInfo = useMemo(() => {
    return DIVISIONAL_CHARTS.find((c) => c.varga === selectedVarga) ?? DIVISIONAL_CHARTS[5]; // Default D9
  }, [selectedVarga]);

  const divisionalChartData = useMemo(() => {
    if (!calculationResult) return null;
    if (selectedVarga === 9) {
      return {
        rasiMap: calculationResult.d9NavamshaMap,
        ascendantRasiIndex: calculationResult.ascendant.navamshaRasiIndex,
      };
    }
    if (selectedVarga === 1) {
      return {
        rasiMap: calculationResult.d1RasiMap,
        ascendantRasiIndex: calculationResult.ascendant.rasiIndex,
      };
    }
    return computeDivisionalChart(
      selectedVarga,
      calculationResult.ascendant,
      calculationResult.planets
    );
  }, [calculationResult, selectedVarga]);

  // Active transit chart data when T1 mode is selected
  const transitData = useMemo(() => {
    if (!calculationResult || d1ChartMode !== "transit") return null;
    const lat = showManualCoords ? Number(manualLatitude) : currentCity.latitude;
    const lon = showManualCoords ? Number(manualLongitude) : currentCity.longitude;
    return computeTransitChart({
      date: transitDate,
      latitude: lat,
      longitude: lon,
      ayanamsha: calculationResult.ayanamshaMode,
    });
  }, [calculationResult, d1ChartMode, transitDate, showManualCoords, manualLatitude, currentCity, manualLongitude]);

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
      const tzOffset = birthUtcOffsetHours(
        dateStr, timeStr || "12:00:00", currentCity.timeZone,
        showManualCoords ? Number(manualTzOffset) : undefined,
      );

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

      setCalculatedOffset(tzOffset);
      setCalculationResult(result);
      return true;
    } catch (err: unknown) {
      setCalculationResult(null);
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
    // Always sync manual coords fields so place name and coords are in sync everywhere
    setManualPlaceName(city.name);
    setManualLatitude(city.latitude);
    setManualLongitude(city.longitude);
    setShowManualCoords(false);
    setIsMapModalOpen(false);
  };

  const saveBirthProfile = () => {
    const trimmedName = personName.trim();
    if (!trimmedName) {
      setProfileMessage("Please enter a name before saving this profile.");
      return;
    }

    let timezoneOffset: number;
    try {
      timezoneOffset = birthUtcOffsetHours(
        dateStr, timeStr || "12:00:00", currentCity.timeZone,
        showManualCoords ? manualTzOffset : undefined,
      );
    } catch (error) {
      setProfileMessage(error instanceof Error ? error.message : "Check the birth date and time.");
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
      timezoneOffset,
    };
    const nextProfiles = existing
      ? savedProfiles.map((item) => item.id === existing.id ? profile : item)
      : [...savedProfiles, profile];

    try {
      localStorage.setItem(BIRTH_PROFILES_STORAGE_KEY, JSON.stringify(nextProfiles));
      setSavedProfiles(nextProfiles);
      try {
        window.dispatchEvent(new CustomEvent("ejataka-profiles-changed"));
      } catch { }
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
    setShowManualCoords(profile.manualCoords || cityByKey(profile.cityKey).key !== profile.cityKey);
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
      try {
        window.dispatchEvent(new CustomEvent("ejataka-profiles-changed"));
      } catch { }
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

  const handleCopyShareLink = async () => {
    try {
      const activeCity = cityByKey(selectedCityKey);
      const effectivePlace = displayPlace;
      const effectiveLat = showManualCoords ? Number(manualLatitude) : (activeCity.latitude || Number(manualLatitude));
      const effectiveLon = showManualCoords ? Number(manualLongitude) : (activeCity.longitude || Number(manualLongitude));
      const effectiveTz = birthUtcOffsetHours(
        dateStr, timeStr || "12:00:00", activeCity.timeZone,
        showManualCoords ? Number(manualTzOffset) : undefined,
      );

      const url = buildShareUrl({
        name: personName,
        gender,
        dob: dateStr,
        tob: timeStr,
        cityKey: selectedCityKey,
        manualCoords: showManualCoords || Boolean(activeCity.isCustom),
        placeName: effectivePlace,
        lat: effectiveLat,
        lon: effectiveLon,
        tz: effectiveTz,
        selectedVarga,
        d1ChartMode,
      });

      let copied = false;
      if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(url);
          copied = true;
        } catch {
          // Fallback below
        }
      }

      if (!copied) {
        try {
          const textArea = document.createElement("textarea");
          textArea.value = url;
          textArea.style.position = "fixed";
          textArea.style.left = "-999999px";
          textArea.style.top = "-999999px";
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          document.execCommand("copy");
          textArea.remove();
          copied = true;
        } catch (err) {
          console.error("Failed to copy URL:", err);
        }
      }

      if (copied) {
        setCopySuccess(true);
      }
    } catch (e) {
      console.error("Failed to copy share link:", e);
    }
  };

  return (
    <div className={`jataka-app ${theme}`}>
      {/* Top Application Header */}
      <header className="jataka-top-nav">
        <div className="nav-brand">
          <div className="brand-logo-wrap">
            <img src="./logo.png" alt="e-Jataka Logo" className="brand-logo-img" />
          </div>
          <div>
            <h1 className="brand-title">Vaiswanara</h1>
            <p className="brand-subtitle">Offline App</p>
          </div>
        </div>
        <div className="jataka-top-actions">
          {/* Natal / Transit View Toggle Icon Button (Saves space) */}
          <button
            type="button"
            className="btn-share-action btn-mode-toggle"
            onClick={() => setActiveTab((prev) => (prev === "natal" ? "transit" : "natal"))}
            title={activeTab === "natal" ? "Switch to Gochara (Transit)" : "Switch to Natal Horoscope"}
            aria-label={activeTab === "natal" ? "Switch to Gochara (Transit)" : "Switch to Natal Horoscope"}
          >
            <span className="top-action-icon" style={{ fontSize: "1.1rem", lineHeight: 1 }} role="img" aria-hidden="true">
              {activeTab === "natal" ? "🪐" : "📜"}
            </span>
            <span className="top-action-label">
              {activeTab === "natal" ? "Transit" : "Natal"}
            </span>
          </button>
          <button
            type="button"
            className={`btn-share-action ${copySuccess ? "is-copied" : ""}`}
            onClick={handleCopyShareLink}
            title={copySuccess ? "Link Copied to Clipboard!" : "Share Link"}
            aria-label="Share Link"
          >
            <span className="top-action-icon">
              {copySuccess ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
              )}
            </span>
            <span className="top-action-label">
              {copySuccess ? "Copied" : "Share"}
            </span>
          </button>
          <button
            type="button"
            className="btn-print-action"
            onClick={() => setIsPrintModalOpen(true)}
            title="Print or Export A4 PDF Horoscope"
            aria-label="Print or Export A4 PDF"
          >
            <span className="top-action-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
            </span>
            <span className="top-action-label">Print</span>
          </button>
        </div>
      </header>

      {/* Toast Notification when link copied */}
      {copySuccess && (
        <div className="share-toast-notification" role="status" aria-live="polite">
          <span className="toast-icon">✓</span>
          <span className="toast-message">Chart link copied to clipboard!</span>
        </div>
      )}

      {/* Shared Chart Loaded Banner */}
      {urlInit && !urlBannerDismissed && (
        <div className="shared-chart-notice" role="status">
          <span className="shared-notice-text">
            🔗 <strong>Shared Chart Loaded:</strong> {personName || "Horoscope"} ({displayBirthDate(dateStr)} {timeStr}, {displayPlace})
          </span>
          <button
            type="button"
            className="btn-dismiss-notice"
            onClick={() => setUrlBannerDismissed(true)}
            aria-label="Dismiss notice"
          >
            &times;
          </button>
        </div>
      )}

      <main className="jataka-main-content">
        <div className="birth-summary-group">
          <button
            type="button"
            className="birth-summary-card"
            onClick={() => {
              setProfileMessage("");
              setProfileTab("manual");
              setIsCoordsSectionOpen(false);
              setIsBirthModalOpen(true);
            }}
            aria-label="Change birth details"
            aria-describedby="jataka-birth-summary-hint"
          >
            <span className="birth-summary-row birth-summary-name">
              <span aria-hidden="true">👤</span>
              <strong>
                {personName.trim() || "Birth Details"}
                {birthAge !== null && birthAge > 0 && (
                  <span className="birth-summary-age"> ({birthAge})</span>
                )}
              </strong>
            </span>
            <span className="birth-summary-row birth-summary-inline-info">
              <span className="birth-summary-detail">
                <span aria-hidden="true">📅</span>
                <strong>{displayBirthDate(dateStr)}</strong>
              </span>
              <span className="birth-summary-detail">
                <span aria-hidden="true">⏰</span>
                <strong>{timeStr || "--:--"}</strong>
              </span>
              <span className="birth-summary-detail">
                <span aria-hidden="true">📍</span>
                <strong>{displayPlace}</strong>
              </span>
            </span>
          </button>
          <p id="jataka-birth-summary-hint" className="birth-summary-hint">Select the birth details card to make changes.</p>
        </div>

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
                    <div className="birth-datetime-map-row">
                      <label className="birth-modal-field">
                        <span>Date</span>
                        <input type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} required />
                      </label>
                      <label className="birth-modal-field">
                        <span>Time</span>
                        <input type="time" step="1" value={timeStr} onChange={(e) => setTimeStr(e.target.value)} required />
                      </label>
                      <button
                        type="button"
                        className="birth-map-trigger-btn"
                        onClick={() => setIsMapModalOpen(true)}
                        title="Search or choose a place on the map"
                      >
                        📍 Map
                      </button>
                    </div>
                  </div>

                  <details className="birth-manual-coordinates" open={isCoordsSectionOpen}>
                    <summary onClick={(e) => { e.preventDefault(); setIsCoordsSectionOpen((value) => !value); }}>
                      Manual Coordinates ({displayPlace}) {isCoordsSectionOpen ? "▴" : "▾"}
                    </summary>
                    {isCoordsSectionOpen && (
                      <div className="birth-coordinate-fields">
                        <label className="birth-modal-field birth-city-select-field">
                          <span>Place (City List)</span>
                          <select
                            value={selectedCityKey}
                            onChange={(e) => {
                              setSelectedCityKey(e.target.value);
                              setShowManualCoords(false);
                            }}
                            aria-label="Place of birth"
                          >
                            {allCitiesList.map((city) => (
                              <option key={city.key} value={city.key}>
                                {city.name}{city.isCustom ? " (Custom)" : ""}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="birth-modal-field">
                          <span>Place Name</span>
                          <input
                            type="text"
                            value={manualPlaceName}
                            onChange={(e) => {
                              setShowManualCoords(true);
                              setManualPlaceName(e.target.value);
                            }}
                          />
                        </label>
                        <label className="birth-modal-field">
                          <span>Latitude</span>
                          <input
                            type="number"
                            step="0.0001"
                            value={manualLatitude}
                            onChange={(e) => {
                              setShowManualCoords(true);
                              setManualLatitude(Number(e.target.value));
                            }}
                          />
                        </label>
                        <label className="birth-modal-field">
                          <span>Longitude</span>
                          <input
                            type="number"
                            step="0.0001"
                            value={manualLongitude}
                            onChange={(e) => {
                              setShowManualCoords(true);
                              setManualLongitude(Number(e.target.value));
                            }}
                          />
                        </label>
                        <label className="birth-modal-field">
                          <span>Timezone Offset (UTC hours)</span>
                          <input
                            type="number"
                            step="0.25"
                            value={manualTzOffset}
                            onChange={(e) => {
                              setShowManualCoords(true);
                              setManualTzOffset(Number(e.target.value));
                            }}
                          />
                        </label>
                      </div>
                    )}
                  </details>
                </div>
              ) : (
                <div className="saved-birth-profiles" role="tabpanel">
                  <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "0.5rem" }}>
                    <a
                      href="?page=profiles"
                      style={{
                        fontSize: "0.8rem",
                        color: "var(--jk-accent)",
                        fontWeight: 600,
                        textDecoration: "none",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.3rem",
                      }}
                      onClick={(e) => {
                        e.preventDefault();
                        window.location.search = "?page=profiles";
                      }}
                    >
                      📖 Manage in Profile Book →
                    </a>
                  </div>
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
            {activeTab === "transit" ? (
              <TransitView
                natalResult={calculationResult}
                latitude={showManualCoords ? Number(manualLatitude) : currentCity.latitude}
                longitude={showManualCoords ? Number(manualLongitude) : currentCity.longitude}
                placeName={displayPlace}
              />
            ) : (
              <>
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
                  {/* D1 Rasi / T1 Transit Chart Card */}
                  <div className="jataka-card chart-card-box">
                    <SouthIndianKundali
                      title={d1ChartMode === "transit" ? "Transit Chart (T1)" : "Birth Chart (D1)"}
                      divisionLabel={d1ChartMode === "transit" ? "T1" : "D1"}
                      centerTitle={d1ChartMode === "transit" ? "Transit Chart" : "Birth Chart"}
                      rasiMap={d1ChartMode === "transit" && transitData ? transitData.t1RasiMap : calculationResult.d1RasiMap}
                      ascendantRasiIndex={d1ChartMode === "transit" && transitData ? transitData.ascendant.rasiIndex : calculationResult.ascendant.rasiIndex}
                      showDegrees={showChartDegrees}
                      dropdownOptions={D1_DROPDOWN_OPTIONS}
                      selectedDropdownKey={d1ChartMode}
                      onSelectDropdownOption={(key) => setD1ChartMode(key as "natal" | "transit")}
                      gearTitle="Switch Natal / Transit"
                    />
                  </div>

                  {/* Divisional Chart Card (D9 Navamsha by default, switchable to any varga) */}
                  <div className="jataka-card chart-card-box">
                    <SouthIndianKundali
                      title={`${activeDivisionalInfo.name} Chart (${activeDivisionalInfo.label})`}
                      divisionLabel={activeDivisionalInfo.label}
                      centerTitle={activeDivisionalInfo.name}
                      rasiMap={divisionalChartData?.rasiMap || calculationResult.d9NavamshaMap}
                      ascendantRasiIndex={
                        divisionalChartData?.ascendantRasiIndex ??
                        calculationResult.ascendant.navamshaRasiIndex
                      }
                      showDegrees={false} /* Divisional charts lo Degrees display cheyadam vadhu */
                      dropdownOptions={DIVISIONAL_DROPDOWN_OPTIONS}
                      selectedDropdownKey={selectedVarga}
                      onSelectDropdownOption={(key) => setSelectedVarga(Number(key))}
                      gearTitle="Select Divisional Chart"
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
                    key={`${calculationResult.julianDay}:${calculationResult.ayanamshaMode}`}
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
              </>
            )}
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
      {calculationResult && isPrintModalOpen && (
        <Suspense fallback={<p role="status">Loading print preview…</p>}>
          <JatakaPrintModal
            isOpen={isPrintModalOpen}
            onClose={() => setIsPrintModalOpen(false)}
            personName={personName}
            gender={gender}
            dateStr={dateStr}
            timeStr={timeStr}
            cityName={displayPlace}
            latitude={showManualCoords ? Number(manualLatitude) : currentCity.latitude}
            longitude={showManualCoords ? Number(manualLongitude) : currentCity.longitude}
            timezoneOffset={calculatedOffset}
            result={calculationResult}
            shareUrl={buildShareUrl({
              name: personName,
              gender,
              dob: dateStr,
              tob: timeStr,
              cityKey: selectedCityKey,
              manualCoords: showManualCoords,
              placeName: displayPlace,
              lat: showManualCoords ? Number(manualLatitude) : currentCity.latitude,
              lon: showManualCoords ? Number(manualLongitude) : currentCity.longitude,
              tz: calculatedOffset,
            })}
          />
        </Suspense>
      )}

      {/* Footer */}
      <footer className="jataka-footer">
        <p>{APP_DISPLAY_NAME} &bull; Precision Vedic Astrology &amp; Horoscope Suite &bull; Chitrapaksha (Lahiri) Ayanamsha</p>
      </footer>
    </div>
  );
}
