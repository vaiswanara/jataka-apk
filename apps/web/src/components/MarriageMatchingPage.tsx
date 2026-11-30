import { lazy, Suspense, useState, useMemo, useEffect } from "react";
import { cityByKey, getAllCities, saveCustomCity, type City } from "../engine/cities";
import { calculateJataka, type DetailedPlanetPosition } from "../lib/jataka";
import {
  evaluateDashaSandhi,
  evaluatePaapaSamyam,
} from "../lib/papaSamyamDashaSandhi";
import { readAppSettings, formatRashiName } from "../lib/settings";
import { birthUtcOffsetHours, utcOffsetHours } from "../lib/format";
import {
  calculateAshtakuta,
  calculateAge,
  NAKSHATRA_NAMES,
  RASHI_NAMES,
  type AshtakutaCalculation,
} from "../lib/ashtakuta";
import { AYANAMSHAS } from "../engine/panchangam";
import MapLocationModal from "./MapLocationModal";
import SouthIndianKundali from "./SouthIndianKundali";
import {
  calculateBeejaSphutaData,
  calculateKshetraSphutaData,
  formatSphutaDMS,
} from "../lib/santana";

const MatchingPrintModal = lazy(() => import("./MatchingPrintModal"));

// South Indian Chart SVG Icon for Card Top-Right Corner
function SouthIndianChartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="2" />
      <rect x="7.5" y="7.5" width="9" height="9" />
      <line x1="7.5" y1="2" x2="7.5" y2="7.5" />
      <line x1="16.5" y1="2" x2="16.5" y2="7.5" />
      <line x1="7.5" y1="16.5" x2="7.5" y2="22" />
      <line x1="16.5" y1="16.5" x2="16.5" y2="22" />
      <line x1="2" y1="7.5" x2="7.5" y2="7.5" />
      <line x1="16.5" y1="7.5" x2="22" y2="7.5" />
      <line x1="2" y1="16.5" x2="7.5" y2="16.5" />
      <line x1="16.5" y1="16.5" x2="22" y2="16.5" />
    </svg>
  );
}

export interface PersonMatchData {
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

interface SavedBirthProfile {
  id: string;
  name: string;
  gender: string;
  date: string;
  time: string;
  cityKey: string;
  manualCoords?: boolean;
  placeName?: string;
  latitude?: number;
  longitude?: number;
  timezoneOffset?: number;
}

const STORAGE_PROFILES_KEY = "ejataka-birth-profiles";

function readProfiles(): SavedBirthProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function displayBirthDate(date: string): string {
  const [year, month, day] = date.split("-");
  return year && month && day ? `${day}-${month}-${year}` : date;
}

interface InitialMatchingUrlData {
  name: string;
  dob: string;
  tob: string;
  city: string;
  place: string;
  lat: number | null;
  lon: number | null;
  tz: number;
}

function getInitialMatchingParamsFromUrl(): {
  bride: InitialMatchingUrlData | null;
  groom: InitialMatchingUrlData | null;
} | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const bDob = params.get("b_dob") || params.get("bride_dob");
    const gDob = params.get("g_dob") || params.get("groom_dob");

    if (!bDob && !gDob) return null;

    // Bride
    const bName = params.get("b_name") || params.get("bride_name") || "Bride";
    const bTob = params.get("b_tob") || params.get("bride_tob") || "12:00:00";
    const bCity = params.get("b_city") || params.get("bride_city") || "bengaluru";
    let bPlace = params.get("b_place") || params.get("bride_place") || "";
    if (!bPlace && bCity && bCity.startsWith("custom_")) {
      const parts = bCity.split("_");
      if (parts.length >= 2 && parts[1]) {
        bPlace = parts[1].charAt(0).toUpperCase() + parts[1].slice(1);
      }
    }
    const bLat = params.get("b_lat")
      ? Number(params.get("b_lat"))
      : params.get("bride_lat")
        ? Number(params.get("bride_lat"))
        : null;
    const bLon = params.get("b_lon")
      ? Number(params.get("b_lon"))
      : params.get("bride_lon")
        ? Number(params.get("bride_lon"))
        : null;
    const bTz = params.get("b_tz")
      ? Number(params.get("b_tz"))
      : params.get("bride_tz")
        ? Number(params.get("bride_tz"))
        : 5.5;

    // Groom
    const gName = params.get("g_name") || params.get("groom_name") || "Groom";
    const gTob = params.get("g_tob") || params.get("groom_tob") || "12:00:00";
    const gCity = params.get("g_city") || params.get("groom_city") || "bengaluru";
    let gPlace = params.get("g_place") || params.get("groom_place") || "";
    if (!gPlace && gCity && gCity.startsWith("custom_")) {
      const parts = gCity.split("_");
      if (parts.length >= 2 && parts[1]) {
        gPlace = parts[1].charAt(0).toUpperCase() + parts[1].slice(1);
      }
    }
    const gLat = params.get("g_lat")
      ? Number(params.get("g_lat"))
      : params.get("groom_lat")
        ? Number(params.get("groom_lat"))
        : null;
    const gLon = params.get("g_lon")
      ? Number(params.get("g_lon"))
      : params.get("groom_lon")
        ? Number(params.get("groom_lon"))
        : null;
    const gTz = params.get("g_tz")
      ? Number(params.get("g_tz"))
      : params.get("groom_tz")
        ? Number(params.get("groom_tz"))
        : 5.5;

    return {
      bride: bDob
        ? {
          name: bName,
          dob: bDob,
          tob: bTob,
          city: bCity,
          place: bPlace,
          lat: bLat,
          lon: bLon,
          tz: bTz,
        }
        : null,
      groom: gDob
        ? {
          name: gName,
          dob: gDob,
          tob: gTob,
          city: gCity,
          place: gPlace,
          lat: gLat,
          lon: gLon,
          tz: gTz,
        }
        : null,
    };
  } catch {
    return null;
  }
}

function buildMarriageShareUrl(bride: PersonMatchData, groom: PersonMatchData): string {
  try {
    const base = window.location.href.split("?")[0].split("#")[0];
    const url = new URL(base);
    url.searchParams.set("page", "matching");

    // Bride
    url.searchParams.set("b_name", bride.name || "Bride");
    url.searchParams.set("b_dob", bride.date);
    url.searchParams.set("b_tob", bride.time || "12:00:00");
    url.searchParams.set("b_place", bride.placeName || "");
    url.searchParams.set("b_lat", String(bride.latitude));
    url.searchParams.set("b_lon", String(bride.longitude));
    url.searchParams.set("b_tz", String(bride.timezoneOffset ?? 5.5));
    if (bride.cityKey) url.searchParams.set("b_city", bride.cityKey);

    // Groom
    url.searchParams.set("g_name", groom.name || "Groom");
    url.searchParams.set("g_dob", groom.date);
    url.searchParams.set("g_tob", groom.time || "12:00:00");
    url.searchParams.set("g_place", groom.placeName || "");
    url.searchParams.set("g_lat", String(groom.latitude));
    url.searchParams.set("g_lon", String(groom.longitude));
    url.searchParams.set("g_tz", String(groom.timezoneOffset ?? 5.5));
    if (groom.cityKey) url.searchParams.set("g_city", groom.cityKey);

    return url.toString();
  } catch {
    return window.location.href;
  }
}

interface MarriageMatchingPageProps {
  theme?: "light" | "dark";
  onOpenSidebar?: () => void;
}

function calculatePersonMatch(person: PersonMatchData) {
  try {
    const [y, m, d] = person.date.split("-").map(Number);
    const [h, min, s] = (person.time || "12:00:00").split(":").map(Number);
    const timezoneOffset = birthUtcOffsetHours(
      person.date, person.time || "12:00:00", cityByKey(person.cityKey).timeZone,
      person.manualCoords ? person.timezoneOffset : undefined,
    );
    const userAyanamsha = readAppSettings().ayanamsha ?? 1;
    const res = calculateJataka({
      year: y,
      month: m,
      day: d,
      hour: h || 0,
      minute: min || 0,
      second: s || 0,
      tzOffsetHours: timezoneOffset,
      latitude: person.latitude,
      longitude: person.longitude,
      ayanamsha: userAyanamsha,
    });
    const nakshatraIndex = res.moonPosition.nakshatraIndex;
    const rashiIndex = res.moonPosition.rasiIndex;
    const nakshatraName = NAKSHATRA_NAMES[nakshatraIndex] || res.moonPosition.nakshatraName;
    const pada = res.moonPosition.pada || 1;
    const nakshatraPada = res.moonPosition.nakshatraPada || `${nakshatraName}-${pada}`;
    return {
      timezoneOffset,
      nakshatraIndex,
      nakshatraName,
      rashiIndex,
      rashiName: formatRashiName(rashiIndex),
      d1RasiMap: res.d1RasiMap,
      ascendantRasiIndex: res.ascendant.rasiIndex,
      d9NavamshaMap: res.d9NavamshaMap,
      ascendantNavamshaRasiIndex: res.ascendant.navamshaRasiIndex,
      moonNavamshaRasiIndex: res.moonPosition.navamshaRasiIndex ?? 0,
      moonNavamshaRasiName: res.moonPosition.navamshaRasiName,
      pada,
      nakshatraPada,
      planets: res.planets,
      mahadashas: res.mahadashas,
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to calculate birth chart." };
  }
}

export default function MarriageMatchingPage({
  theme = "light",
  onOpenSidebar,
}: MarriageMatchingPageProps) {
  const defaultCityKey = useMemo(() => {
    try {
      return readAppSettings().defaultCityKey || "bengaluru";
    } catch {
      return "bengaluru";
    }
  }, []);

  const defaultCity = cityByKey(defaultCityKey);
  const bengaluruCity = cityByKey("bengaluru");

  // URL initialization (Zero-Server Marriage Sharing)
  const urlInit = useMemo(() => getInitialMatchingParamsFromUrl(), []);
  const [urlBannerDismissed, setUrlBannerDismissed] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  // Check if a pair was loaded from Match Finder (Detailed button)
  const initialPair = useMemo(() => {
    try {
      const raw = sessionStorage.getItem("ejataka-active-matching-pair");
      if (raw) {
        return JSON.parse(raw);
      }
    } catch { }
    return null;
  }, []);

  useEffect(() => {
    if (!copySuccess) return;
    const timer = setTimeout(() => setCopySuccess(false), 2500);
    return () => clearTimeout(timer);
  }, [copySuccess]);

  // Default Bride (From Match Finder pair, URL, or default)
  const [bride, setBride] = useState<PersonMatchData>(() => {
    if (initialPair?.bride?.date) {
      return initialPair.bride;
    }
    if (urlInit?.bride) {
      const b = urlInit.bride;
      const resolvedCity = cityByKey(b.city);
      const hasCoords = b.lat !== null && b.lon !== null && !isNaN(b.lat) && !isNaN(b.lon);
      const placeName = b.place || resolvedCity.name;
      const lat = hasCoords ? (b.lat as number) : resolvedCity.latitude;
      const lon = hasCoords ? (b.lon as number) : resolvedCity.longitude;

      if (placeName && resolvedCity.key !== b.city && b.city?.startsWith("custom_")) {
        saveCustomCity({
          key: b.city || `custom_${placeName.toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
          name: placeName,
          telugu: placeName,
          latitude: lat,
          longitude: lon,
          altitude: 20,
          timeZone: "Asia/Kolkata",
          isCustom: true,
        });
      }

      return {
        id: "bride-initial",
        name: b.name,
        gender: "Female",
        date: b.dob,
        time: b.tob,
        cityKey: b.city || resolvedCity.key,
        manualCoords: hasCoords || Boolean(b.city && b.city.startsWith("custom_")),
        placeName,
        latitude: lat,
        longitude: lon,
        timezoneOffset: b.tz,
      };
    }
    return {
      id: "bride-initial",
      name: "Sample Bride",
      gender: "Female",
      date: "2000-05-10",
      time: "09:15:00",
      cityKey: bengaluruCity.key,
      manualCoords: false,
      placeName: bengaluruCity.name,
      latitude: bengaluruCity.latitude,
      longitude: bengaluruCity.longitude,
      timezoneOffset: 5.5,
    };
  });

  // Default Groom (From Match Finder pair, URL, or default)
  const [groom, setGroom] = useState<PersonMatchData>(() => {
    if (initialPair?.groom?.date) {
      return initialPair.groom;
    }
    if (urlInit?.groom) {
      const g = urlInit.groom;
      const resolvedCity = cityByKey(g.city);
      const hasCoords = g.lat !== null && g.lon !== null && !isNaN(g.lat) && !isNaN(g.lon);
      const placeName = g.place || resolvedCity.name;
      const lat = hasCoords ? (g.lat as number) : resolvedCity.latitude;
      const lon = hasCoords ? (g.lon as number) : resolvedCity.longitude;

      if (placeName && resolvedCity.key !== g.city && g.city?.startsWith("custom_")) {
        saveCustomCity({
          key: g.city || `custom_${placeName.toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
          name: placeName,
          telugu: placeName,
          latitude: lat,
          longitude: lon,
          altitude: 20,
          timeZone: "Asia/Kolkata",
          isCustom: true,
        });
      }

      return {
        id: "groom-initial",
        name: g.name,
        gender: "Male",
        date: g.dob,
        time: g.tob,
        cityKey: g.city || resolvedCity.key,
        manualCoords: hasCoords || Boolean(g.city && g.city.startsWith("custom_")),
        placeName,
        latitude: lat,
        longitude: lon,
        timezoneOffset: g.tz,
      };
    }
    return {
      id: "groom-initial",
      name: "Sample Groom",
      gender: "Male",
      date: "1998-02-18",
      time: "16:40:00",
      cityKey: bengaluruCity.key,
      manualCoords: false,
      placeName: bengaluruCity.name,
      latitude: bengaluruCity.latitude,
      longitude: bengaluruCity.longitude,
      timezoneOffset: 5.5,
    };
  });

  // Listen for pair changes dispatched from Match Finder
  useEffect(() => {
    const handlePairChanged = () => {
      try {
        const stored = sessionStorage.getItem("ejataka-active-matching-pair");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.bride?.date) setBride(parsed.bride);
          if (parsed?.groom?.date) setGroom(parsed.groom);
        }
      } catch { }
    };
    window.addEventListener("ejataka-matching-pair-changed", handlePairChanged);
    return () => window.removeEventListener("ejataka-matching-pair-changed", handlePairChanged);
  }, []);

  // Modal State
  const [activeModal, setActiveModal] = useState<"bride" | "groom" | null>(null);
  const [chartModalTarget, setChartModalTarget] = useState<"bride" | "groom" | null>(null);
  const [chartDivision, setChartDivision] = useState<"D1" | "D9">("D1");
  const [modalTab, setModalTab] = useState<"manual" | "saved">("manual");
  const [modalMessage, setModalMessage] = useState("");
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // Draft state inside modal
  const [draftName, setDraftName] = useState("");
  const [draftGender, setDraftGender] = useState("Female");
  const [draftDate, setDraftDate] = useState("");
  const [draftTime, setDraftTime] = useState("");
  const [draftCityKey, setDraftCityKey] = useState(defaultCityKey);
  const [draftShowManualCoords, setDraftShowManualCoords] = useState(false);
  const [draftManualPlaceName, setDraftManualPlaceName] = useState("");
  const [draftManualLat, setDraftManualLat] = useState(0);
  const [draftManualLon, setDraftManualLon] = useState(0);
  const [draftManualTzOffset, setDraftManualTzOffset] = useState(5.5);

  const [savedProfiles, setSavedProfiles] = useState<SavedBirthProfile[]>(readProfiles);

  useEffect(() => {
    const handleProfilesChange = () => {
      setSavedProfiles(readProfiles());
    };
    window.addEventListener("ejataka-profiles-changed", handleProfilesChange);
    return () => window.removeEventListener("ejataka-profiles-changed", handleProfilesChange);
  }, []);

  const allCitiesList: City[] = useMemo(() => getAllCities(), []);

  // Open modal for editing Bride or Groom
  const openEditModal = (target: "bride" | "groom") => {
    const current = target === "bride" ? bride : groom;
    setActiveModal(target);
    setDraftName(current.name);
    setDraftGender(current.gender || (target === "bride" ? "Female" : "Male"));
    setDraftDate(current.date);
    setDraftTime(current.time);
    setDraftCityKey(current.cityKey);
    setDraftShowManualCoords(current.manualCoords);
    setDraftManualPlaceName(current.placeName);
    setDraftManualLat(current.latitude);
    setDraftManualLon(current.longitude);
    setDraftManualTzOffset(current.timezoneOffset);
    setModalMessage("");
    setModalTab("manual");
  };

  const closeModal = () => {
    setActiveModal(null);
    setModalMessage("");
  };

  const startNewInModal = () => {
    setDraftName("");
    setDraftGender(activeModal === "bride" ? "Female" : "Male");
    setDraftDate(activeModal === "bride" ? "1998-01-01" : "1995-01-01");
    setDraftTime("12:00:00");
    setDraftCityKey(defaultCityKey);
    setDraftShowManualCoords(false);
    setDraftManualPlaceName(defaultCity.name);
    setDraftManualLat(defaultCity.latitude);
    setDraftManualLon(defaultCity.longitude);
    setDraftManualTzOffset(5.5);
    setModalMessage("Enter new details, then choose Save Profile or Apply.");
    setModalTab("manual");
  };

  const applyDetails = () => {
    if (!activeModal) return;
    const city = cityByKey(draftCityKey);
    let timezoneOffset: number;
    try {
      timezoneOffset = birthUtcOffsetHours(
        draftDate, draftTime || "12:00:00", city.timeZone,
        draftShowManualCoords ? draftManualTzOffset : undefined,
      );
    } catch (error) {
      setModalMessage(error instanceof Error ? error.message : "Check the birth date and time.");
      return;
    }
    const updated: PersonMatchData = {
      id: activeModal === "bride" ? bride.id : groom.id,
      name: draftName.trim() || (activeModal === "bride" ? "Bride" : "Groom"),
      gender: draftGender,
      date: draftDate,
      time: draftTime || "12:00:00",
      cityKey: draftCityKey,
      manualCoords: draftShowManualCoords,
      placeName: draftShowManualCoords ? draftManualPlaceName : city.name,
      latitude: draftShowManualCoords ? draftManualLat : city.latitude,
      longitude: draftShowManualCoords ? draftManualLon : city.longitude,
      timezoneOffset,
    };

    if (activeModal === "bride") {
      setBride(updated);
    } else {
      setGroom(updated);
    }
    setActiveModal(null);
  };

  const saveProfileInModal = () => {
    const trimmed = draftName.trim();
    if (!trimmed) {
      setModalMessage("Please enter a name before saving this profile.");
      return;
    }

    const city = cityByKey(draftCityKey);
    let timezoneOffset: number;
    try {
      timezoneOffset = birthUtcOffsetHours(
        draftDate, draftTime || "12:00:00", city.timeZone,
        draftShowManualCoords ? draftManualTzOffset : undefined,
      );
    } catch (error) {
      setModalMessage(error instanceof Error ? error.message : "Check the birth date and time.");
      return;
    }
    const newProfile: SavedBirthProfile = {
      id: globalThis.crypto?.randomUUID?.() ?? `profile-${Date.now()}`,
      name: trimmed,
      gender: draftGender,
      date: draftDate,
      time: draftTime || "12:00:00",
      cityKey: draftCityKey,
      manualCoords: draftShowManualCoords,
      placeName: draftShowManualCoords ? draftManualPlaceName : city.name,
      latitude: draftShowManualCoords ? draftManualLat : city.latitude,
      longitude: draftShowManualCoords ? draftManualLon : city.longitude,
      timezoneOffset,
    };

    const nextList = [...savedProfiles.filter((p) => p.name.toLowerCase() !== trimmed.toLowerCase()), newProfile];
    try {
      localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(nextList));
      setSavedProfiles(nextList);
      setModalMessage(`Saved ${trimmed}'s profile successfully.`);
    } catch {
      setModalMessage("Could not save profile in local storage.");
    }
  };

  const loadSavedProfile = (profile: SavedBirthProfile) => {
    setDraftName(profile.name);
    setDraftGender(profile.gender || (activeModal === "bride" ? "Female" : "Male"));
    setDraftDate(profile.date);
    setDraftTime(profile.time);
    setDraftCityKey(profile.cityKey);
    setDraftShowManualCoords(profile.manualCoords || cityByKey(profile.cityKey).key !== profile.cityKey);
    setDraftManualPlaceName(profile.placeName || cityByKey(profile.cityKey).name);
    setDraftManualLat(profile.latitude ?? cityByKey(profile.cityKey).latitude);
    setDraftManualLon(profile.longitude ?? cityByKey(profile.cityKey).longitude);
    setDraftManualTzOffset(profile.timezoneOffset ?? 5.5);
    setModalMessage(`Loaded ${profile.name}'s details. Click Apply to calculate.`);
    setModalTab("manual");
  };

  const deleteSavedProfile = (profile: SavedBirthProfile) => {
    if (!window.confirm(`Delete ${profile.name}'s saved profile?`)) return;
    const nextList = savedProfiles.filter((p) => p.id !== profile.id);
    try {
      localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(nextList));
      setSavedProfiles(nextList);
      setModalMessage(`Deleted ${profile.name}'s profile.`);
    } catch {
      setModalMessage("Could not delete profile.");
    }
  };

  // Gender-filtered saved profiles as requested
  const filteredSavedProfiles = useMemo(() => {
    if (!activeModal) return [];
    if (activeModal === "bride") {
      return savedProfiles.filter((p) => p.gender?.toLowerCase() === "female");
    } else {
      return savedProfiles.filter((p) => p.gender?.toLowerCase() === "male");
    }
  }, [activeModal, savedProfiles]);

  const brideCalc = useMemo(() => calculatePersonMatch(bride), [bride]);
  const groomCalc = useMemo(() => calculatePersonMatch(groom), [groom]);
  const kshetraData = useMemo(() => calculateKshetraSphutaData(brideCalc.planets ?? []), [brideCalc]);
  const beejaData = useMemo(() => calculateBeejaSphutaData(groomCalc.planets ?? []), [groomCalc]);
  const ashtakuta = useMemo(() => {
    if (brideCalc.error || groomCalc.error || !brideCalc.planets || !groomCalc.planets) return null;
    return calculateAshtakuta(
      brideCalc.nakshatraIndex, brideCalc.rashiIndex, groomCalc.nakshatraIndex, groomCalc.rashiIndex,
      brideCalc.pada, groomCalc.pada, brideCalc.moonNavamshaRasiIndex, groomCalc.moonNavamshaRasiIndex,
    );
  }, [brideCalc, groomCalc]);
  const paapaSamyam = useMemo(() => {
    if (
      brideCalc.error ||
      groomCalc.error ||
      !brideCalc.planets ||
      !groomCalc.planets ||
      brideCalc.ascendantRasiIndex === undefined ||
      groomCalc.ascendantRasiIndex === undefined
    ) {
      return null;
    }
    return evaluatePaapaSamyam(
      brideCalc.planets,
      brideCalc.ascendantRasiIndex,
      groomCalc.planets,
      groomCalc.ascendantRasiIndex,
    );
  }, [brideCalc, groomCalc]);
  const dashaSandhi = useMemo(() => {
    if (brideCalc.error || groomCalc.error || !brideCalc.mahadashas || !groomCalc.mahadashas) {
      return null;
    }
    return evaluateDashaSandhi(brideCalc.mahadashas, groomCalc.mahadashas);
  }, [brideCalc, groomCalc]);
  const hasResults = ashtakuta !== null && !!brideCalc.planets && !!groomCalc.planets;

  const brideAge = useMemo(() => calculateAge(bride.date), [bride.date]);
  const groomAge = useMemo(() => calculateAge(groom.date), [groom.date]);

  const handleCopyShareLink = async () => {
    try {
      if (!hasResults) return;
      const url = buildMarriageShareUrl(
        { ...bride, timezoneOffset: brideCalc.timezoneOffset },
        { ...groom, timezoneOffset: groomCalc.timezoneOffset },
      );

      let copied = false;
      if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(url);
          copied = true;
        } catch { }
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
          console.error("Failed to copy marriage URL:", err);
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
      {/* Top Header */}
      <header className="jataka-top-nav">
        <div className="nav-brand">
          <div className="brand-logo-wrap">
            <img src="./logo.png" alt="e-Jataka Logo" className="brand-logo-img" />
          </div>
          <div>
            <h1 className="brand-title">Ashtakuta</h1>
            <p className="brand-subtitle">Marriage Matching</p>
          </div>
        </div>
        <div className="jataka-top-actions">
          <button
            type="button"
            className={`btn-share-action ${copySuccess ? "is-copied" : ""}`}
            onClick={handleCopyShareLink}
            disabled={!hasResults}
            title={copySuccess ? "Matching Link Copied!" : "Share Link"}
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
            disabled={!hasResults}
            title="Print or Export A4 PDF Compatibility Report"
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
          <span className="toast-message">Marriage matching link copied to clipboard!</span>
        </div>
      )}

      {/* Shared Matching Loaded Banner */}
      {urlInit && !urlBannerDismissed && (
        <div className="shared-chart-notice" role="status">
          <span className="shared-notice-text">
            🔗 <strong>Shared Marriage Matching Loaded:</strong> {bride.name} ({displayBirthDate(bride.date)}, {bride.placeName}) &amp; {groom.name} ({displayBirthDate(groom.date)}, {groom.placeName})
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

      {!hasResults && (
        <main className="jataka-main-content">
          <p role="alert">{brideCalc.error || groomCalc.error}</p>
          <button type="button" onClick={() => openEditModal("bride")}>Edit bride details</button>
          <button type="button" onClick={() => openEditModal("groom")}>Edit groom details</button>
        </main>
      )}
      {hasResults && <main className="jataka-main-content">
        {/* Bride & Groom Cards (Side-by-side in the same row) */}
        <div className="matching-cards-container">
          {/* Bride Card */}
          <div
            className="birth-summary-card matching-person-card"
            onClick={() => openEditModal("bride")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openEditModal("bride");
              }
            }}
            aria-label="Change Bride birth details"
            aria-describedby="match-birth-summary-hint"
          >
            {/* South Indian Chart Icon Button in Top-Right Corner */}
            <button
              type="button"
              className="card-chart-btn"
              onClick={(e) => {
                e.stopPropagation();
                setChartDivision("D1");
                setChartModalTarget("bride");
              }}
              title="View Bride Chart (D1 / D9)"
              aria-label="View Bride Chart (D1 / D9)"
            >
              <SouthIndianChartIcon />
              <span className="card-chart-btn-label">CHART</span>
            </button>

            <span className="birth-summary-row birth-summary-name">
              <span aria-hidden="true">👧</span>
              <strong>{bride.name.trim() || "Bride"} ({brideAge})</strong>
            </span>
            <span className="birth-summary-row birth-summary-datetime">
              <span aria-hidden="true">📅</span>
              <span>{displayBirthDate(bride.date)} ({bride.time ? bride.time.slice(0, 5) : "--:--"})</span>
            </span>
            <span className="birth-summary-row birth-summary-nakshatra">
              <span aria-hidden="true">✨</span>
              <span>{brideCalc.nakshatraPada} ({brideCalc.rashiName})</span>
            </span>
          </div>

          {/* Groom Card */}
          <div
            className="birth-summary-card matching-person-card"
            onClick={() => openEditModal("groom")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openEditModal("groom");
              }
            }}
            aria-label="Change Groom birth details"
            aria-describedby="match-birth-summary-hint"
          >
            {/* South Indian Chart Icon Button in Top-Right Corner */}
            <button
              type="button"
              className="card-chart-btn"
              onClick={(e) => {
                e.stopPropagation();
                setChartDivision("D1");
                setChartModalTarget("groom");
              }}
              title="View Groom Chart (D1 / D9)"
              aria-label="View Groom Chart (D1 / D9)"
            >
              <SouthIndianChartIcon />
              <span className="card-chart-btn-label">CHART</span>
            </button>

            <span className="birth-summary-row birth-summary-name">
              <span aria-hidden="true">👦</span>
              <strong>{groom.name.trim() || "Groom"} ({groomAge})</strong>
            </span>
            <span className="birth-summary-row birth-summary-datetime">
              <span aria-hidden="true">📅</span>
              <span>{displayBirthDate(groom.date)} ({groom.time ? groom.time.slice(0, 5) : "--:--"})</span>
            </span>
            <span className="birth-summary-row birth-summary-nakshatra">
              <span aria-hidden="true">✨</span>
              <span>{groomCalc.nakshatraPada} ({groomCalc.rashiName})</span>
            </span>
          </div>
          <p id="match-birth-summary-hint" className="birth-summary-hint">Select either birth details card to make changes.</p>
        </div>

        {/* Theme-compatible & Mobile-responsive Ashtakuta Table */}
        <div className="ashtakuta-card">
          <table className="ashtakuta-table">
            <thead>
              <tr>
                <th className="col-kuta">Kuta</th>
                <th className="col-bride">👧 Bride({brideAge})</th>
                <th className="col-groom">👦 Groom({groomAge})</th>
                <th className="col-max">Max</th>
                <th className="col-score">Score</th>
              </tr>
            </thead>
            <tbody>
              {ashtakuta.kutas.map((kuta) => (
                <tr key={kuta.name}>
                  <td className="cell-kuta">{kuta.name}</td>
                  <td className="cell-bride">{kuta.brideVal}</td>
                  <td className="cell-groom">{kuta.groomVal}</td>
                  <td className="cell-max">{kuta.max}</td>
                  <td className={`cell-score ${kuta.score > 0 ? "score-positive" : "score-zero"}`}>
                    {kuta.score}
                  </td>
                </tr>
              ))}

              {/* Total Score Row - Merged Cells for Clean & Clear Display */}
              <tr className="total-row">
                <td colSpan={2} className="cell-total-label">
                  Total Score
                </td>
                <td colSpan={3} className="cell-total-value">
                  <div className="total-result-wrap">
                    <span className="total-points">
                      <strong>{ashtakuta.totalScore}</strong>
                      <span className="total-max-sep"> / {ashtakuta.maxScore}</span>
                    </span>
                    <span className="total-pct-badge">{ashtakuta.percentage}%</span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Exceptions (Amsha Nadi / Amsha Maitri) */}
        {ashtakuta.exceptions && (ashtakuta.exceptions.amshaNadi || ashtakuta.exceptions.amshaMaitri) && (
          <div className="matching-exceptions-card">
            <h3 className="exceptions-title">Exceptions:</h3>
            <ul className="exceptions-list">
              {ashtakuta.exceptions.amshaNadi && (
                <li className="exception-item">
                  <span className="exception-bullet">-</span>
                  <span>
                    Amsha Nadi exist. Bride: {ashtakuta.exceptions.amshaNadi.bride}; Groom: {ashtakuta.exceptions.amshaNadi.groom}
                  </span>
                </li>
              )}
              {ashtakuta.exceptions.amshaMaitri && (
                <li className="exception-item">
                  <span className="exception-bullet">-</span>
                  <span>
                    Amsha Maitri exist. Bride: {ashtakuta.exceptions.amshaMaitri.bride}; Groom: {ashtakuta.exceptions.amshaMaitri.groom}
                  </span>
                </li>
              )}
            </ul>
          </div>
        )}

        {/* Additional Kutas (Dvadashakuta) Card */}
        {ashtakuta.additionalKutas && ashtakuta.additionalKutas.length > 0 && (
          <div className="ashtakuta-card additional-kutas-card">
            <div className="additional-kutas-header">
              <h2 className="additional-kutas-title">Additional Kutas (Dvadashakuta)</h2>
            </div>
            <table className="ashtakuta-table">
              <thead>
                <tr>
                  <th className="col-kuta">Kuta</th>
                  <th className="col-bride">👧 Bride({brideAge})</th>
                  <th className="col-groom">👦 Groom({groomAge})</th>
                  <th className="col-status">Result</th>
                </tr>
              </thead>
              <tbody>
                {ashtakuta.additionalKutas.map((kuta) => (
                  <tr key={kuta.name}>
                    <td className="cell-kuta">{kuta.name}</td>
                    <td className="cell-bride">{kuta.brideVal}</td>
                    <td className="cell-groom">{kuta.groomVal}</td>
                    <td className={`cell-score ${kuta.isFavorable ? "score-positive" : "score-zero"}`}>
                      {kuta.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Paapa Samyam & Dasha Sandhi Card */}
        {(paapaSamyam || dashaSandhi) && (
          <div className="ashtakuta-card additional-kutas-card">
            <div className="additional-kutas-header">
              <h2 className="additional-kutas-title">Paapa Samyam &amp; Dasha Sandhi</h2>
            </div>
            <table className="ashtakuta-table">
              <thead>
                <tr>
                  <th className="col-kuta">Check</th>
                  <th className="col-bride">👧 Bride({brideAge})</th>
                  <th className="col-groom">👦 Groom({groomAge})</th>
                  <th className="col-status">Result</th>
                </tr>
              </thead>
              <tbody>
                {paapaSamyam && (
                  <tr>
                    <td className="cell-kuta">Paapa Samyam</td>
                    <td className="cell-bride">
                      <strong>{paapaSamyam.bride.totalPoints} pts</strong>
                      <div style={{ fontSize: "0.75rem", opacity: 0.8 }}>
                        L: {paapaSamyam.bride.fromLagna.join(", ") || "—"} | M:{" "}
                        {paapaSamyam.bride.fromMoon.join(", ") || "—"}
                      </div>
                    </td>
                    <td className="cell-groom">
                      <strong>{paapaSamyam.groom.totalPoints} pts</strong>
                      <div style={{ fontSize: "0.75rem", opacity: 0.8 }}>
                        L: {paapaSamyam.groom.fromLagna.join(", ") || "—"} | M:{" "}
                        {paapaSamyam.groom.fromMoon.join(", ") || "—"}
                      </div>
                    </td>
                    <td className={`cell-score ${paapaSamyam.compatible ? "score-positive" : "score-zero"}`}>
                      {paapaSamyam.compatible ? "✅ " : "⚠️ "}
                      {paapaSamyam.label}
                    </td>
                  </tr>
                )}
                {dashaSandhi && (
                  <tr>
                    <td className="cell-kuta">Dasha Sandhi</td>
                    <td className="cell-bride">
                      {dashaSandhi.brideNext
                        ? `${dashaSandhi.brideNext.fromLord} → ${dashaSandhi.brideNext.toLord} (${dashaSandhi.brideNext.dateFormatted})`
                        : "—"}
                    </td>
                    <td className="cell-groom">
                      {dashaSandhi.groomNext
                        ? `${dashaSandhi.groomNext.fromLord} → ${dashaSandhi.groomNext.toLord} (${dashaSandhi.groomNext.dateFormatted})`
                        : "—"}
                    </td>
                    <td className={`cell-score ${!dashaSandhi.hasSandhi ? "score-positive" : "score-zero"}`}>
                      {dashaSandhi.hasSandhi
                        ? `⚠️ ${dashaSandhi.monthsApart} mo apart`
                        : "✅ No Sandhi"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* 🌱 Santāna — Beeja & Kṣetra Sphuṭa Section */}
        <section className="santana-container" aria-label="Santāna Beeja and Kṣetra Sphuṭa">
          <details className="santana-wrapper-card">
            <summary className="santana-header-row">
              <h2 className="santana-title">
                <span>🌱</span>
                <span>Santāna — Beeja &amp; Kṣetra Sphuṭa</span>
              </h2>
              <span className="santana-toggle-icon" aria-hidden="true">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </span>
            </summary>

            <div className="santana-grid">
              {/* CARD 1 (LEFT): Bride — Kṣetra Sphuṭa */}
              <div className="santana-card bride">
                <div className="santana-person-header bride-header">
                  <span style={{ fontSize: "20px" }}>👩</span>
                  <div>
                    <h3 className="santana-person-name">
                      {bride.name?.trim() || "Bride"} — Kṣetra Sphuṭa
                    </h3>
                    <span className="santana-person-subtitle">
                      Female Horoscope · Candra + Kuja + Guru
                    </span>
                  </div>
                </div>

                {kshetraData ? (
                  <>
                    {/* Planetary Table */}
                    <div className="santana-table-wrap">
                      <table className="santana-planets-table">
                        <thead>
                          <tr>
                            <th>Planet</th>
                            <th>Rāśi Position</th>
                            <th style={{ textAlign: "right" }}>Absolute Longitude</th>
                          </tr>
                        </thead>
                        <tbody>
                          {kshetraData.planets.map((p) => (
                            <tr key={p.name}>
                              <td style={{ fontWeight: 600 }}>{p.sanskrit}</td>
                              <td style={{ color: "#e11d48", fontWeight: 500 }}>
                                {p.info.rashiPositionStr}
                              </td>
                              <td style={{ textAlign: "right", fontFamily: "monospace" }}>
                                {p.info.absLonStr}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Total and 360 Adjustment */}
                    <div className="santana-calc-summary-box">
                      <div className="santana-calc-summary-row">
                        <span>Total (Candra + Kuja + Guru):</span>
                        <strong style={{ fontFamily: "monospace" }}>{kshetraData.totalDms}</strong>
                      </div>
                      <div className="santana-calc-summary-row" style={{ color: "var(--jk-text-secondary)" }}>
                        <span>360° Adjustment:</span>
                        <span style={{ fontFamily: "monospace" }}>{kshetraData.adjustmentStr}</span>
                      </div>
                    </div>

                    {/* Result Box */}
                    <div className="santana-result-box bride-result">
                      <div className="santana-result-row primary-row">
                        <span style={{ fontWeight: 700, color: "#e11d48" }}>
                          Kṣetra Sphuṭa:
                        </span>
                        <span style={{ fontSize: "1.05rem", fontWeight: 800, fontFamily: "monospace" }}>
                          {kshetraData.sphutaDms}
                        </span>
                      </div>
                      <div className="santana-result-row">
                        <span style={{ color: "var(--jk-text-secondary)" }}>Rāśi:</span>
                        <strong>{kshetraData.sphutaInfo.rashiPositionStr}</strong>
                      </div>
                      <div className="santana-result-row">
                        <span style={{ color: "var(--jk-text-secondary)" }}>Rāśi Type:</span>
                        <span className={`santana-type-badge ${kshetraData.sphutaInfo.isOja ? "oja" : "yugma"}`}>
                          {kshetraData.sphutaInfo.rashiType}
                        </span>
                      </div>
                      <div className="santana-result-row">
                        <span style={{ color: "var(--jk-text-secondary)" }}>Navāṁśa:</span>
                        <strong>
                          {kshetraData.navamsaInfo.navamsa} ({kshetraData.navamsaInfo.navamsaNumber}th Navāṁśa)
                        </strong>
                      </div>
                      <div className="santana-result-row">
                        <span style={{ color: "var(--jk-text-secondary)" }}>Navāṁśa Type:</span>
                        <span className={`santana-type-badge ${kshetraData.navamsaInfo.isNavamsaOja ? "oja" : "yugma"}`}>
                          {kshetraData.navamsaInfo.navamsaType}
                        </span>
                      </div>
                    </div>

                    {/* Expandable Calculation Steps */}
                    <details className="santana-details-wrap">
                      <summary className="santana-details-summary">
                        🔍 How is this calculated?
                      </summary>
                      <div className="santana-details-content">
                        <div style={{ color: "var(--jk-text-secondary)", marginBottom: "4px" }}>
                          Formula: Candra + Kuja + Guru
                        </div>
                        <div>
                          {kshetraData.planets[0].info.absLonStr} (Candra) + {kshetraData.planets[1].info.absLonStr} (Kuja) + {kshetraData.planets[2].info.absLonStr} (Guru)
                        </div>
                        <div style={{ color: "#e11d48", fontWeight: "bold" }}>↓</div>
                        <div>Total Longitude = {kshetraData.totalDms}</div>
                        {kshetraData.turns > 0 && (
                          <>
                            <div style={{ color: "#e11d48", fontWeight: "bold" }}>↓</div>
                            <div>{kshetraData.totalDms} − {kshetraData.turns * 360}° (360° Normalization)</div>
                          </>
                        )}
                        <div style={{ color: "#e11d48", fontWeight: "bold" }}>↓</div>
                        <div>Final Kṣetra Sphuṭa = {kshetraData.sphutaDms}</div>
                        <div style={{ color: "#e11d48", fontWeight: "bold" }}>↓</div>
                        <div>
                          Rāśi Position = {kshetraData.sphutaInfo.rashiPositionStr} ({kshetraData.sphutaInfo.rashiType})
                        </div>
                        <div style={{ color: "#e11d48", fontWeight: "bold" }}>↓</div>
                        <div>
                          Position in Rāśi = {formatSphutaDMS(kshetraData.sphutaInfo.degInRashi)}
                        </div>
                        <div style={{ color: "#e11d48", fontWeight: "bold" }}>↓</div>
                        <div>
                          3°20′ Division = {formatSphutaDMS(kshetraData.sphutaInfo.degInRashi)} ÷ 3°20′ → {kshetraData.navamsaInfo.navamsaNumber}th Navāṁśa
                        </div>
                        <div style={{ color: "#e11d48", fontWeight: "bold" }}>↓</div>
                        <div>
                          {kshetraData.navamsaInfo.signModality} sign ({kshetraData.sphutaInfo.rashiName}) → Starts from {kshetraData.navamsaInfo.startSignName}
                        </div>
                        <div style={{ color: "#e11d48", fontWeight: "bold" }}>↓</div>
                        <div style={{ fontWeight: "bold", color: "#e11d48" }}>
                          Navāṁśa Rāśi = {kshetraData.navamsaInfo.navamsa} (Navāṁśa Type: {kshetraData.navamsaInfo.navamsaType})
                        </div>
                      </div>
                    </details>
                  </>
                ) : (
                  <p style={{ color: "var(--jk-text-secondary)", fontSize: "0.85rem" }}>
                    Planetary longitudes unavailable for Bride.
                  </p>
                )}
              </div>

              {/* CARD 2 (RIGHT): Groom — Beeja Sphuṭa */}
              <div className="santana-card groom">
                <div className="santana-person-header groom-header">
                  <span style={{ fontSize: "20px" }}>👨</span>
                  <div>
                    <h3 className="santana-person-name">
                      {groom.name?.trim() || "Groom"} — Beeja Sphuṭa
                    </h3>
                    <span className="santana-person-subtitle">
                      Male Horoscope · Sūrya + Śukra + Guru
                    </span>
                  </div>
                </div>

                {beejaData ? (
                  <>
                    {/* Planetary Table */}
                    <div className="santana-table-wrap">
                      <table className="santana-planets-table">
                        <thead>
                          <tr>
                            <th>Planet</th>
                            <th>Rāśi Position</th>
                            <th style={{ textAlign: "right" }}>Absolute Longitude</th>
                          </tr>
                        </thead>
                        <tbody>
                          {beejaData.planets.map((p) => (
                            <tr key={p.name}>
                              <td style={{ fontWeight: 600 }}>{p.sanskrit}</td>
                              <td style={{ color: "#0284c7", fontWeight: 500 }}>
                                {p.info.rashiPositionStr}
                              </td>
                              <td style={{ textAlign: "right", fontFamily: "monospace" }}>
                                {p.info.absLonStr}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Total and 360 Adjustment */}
                    <div className="santana-calc-summary-box">
                      <div className="santana-calc-summary-row">
                        <span>Total (Sūrya + Śukra + Guru):</span>
                        <strong style={{ fontFamily: "monospace" }}>{beejaData.totalDms}</strong>
                      </div>
                      <div className="santana-calc-summary-row" style={{ color: "var(--jk-text-secondary)" }}>
                        <span>360° Adjustment:</span>
                        <span style={{ fontFamily: "monospace" }}>{beejaData.adjustmentStr}</span>
                      </div>
                    </div>

                    {/* Result Box */}
                    <div className="santana-result-box groom-result">
                      <div className="santana-result-row primary-row">
                        <span style={{ fontWeight: 700, color: "#0284c7" }}>
                          Beeja Sphuṭa:
                        </span>
                        <span style={{ fontSize: "1.05rem", fontWeight: 800, fontFamily: "monospace" }}>
                          {beejaData.sphutaDms}
                        </span>
                      </div>
                      <div className="santana-result-row">
                        <span style={{ color: "var(--jk-text-secondary)" }}>Rāśi:</span>
                        <strong>{beejaData.sphutaInfo.rashiPositionStr}</strong>
                      </div>
                      <div className="santana-result-row">
                        <span style={{ color: "var(--jk-text-secondary)" }}>Rāśi Type:</span>
                        <span className={`santana-type-badge ${beejaData.sphutaInfo.isOja ? "oja" : "yugma"}`}>
                          {beejaData.sphutaInfo.rashiType}
                        </span>
                      </div>
                      <div className="santana-result-row">
                        <span style={{ color: "var(--jk-text-secondary)" }}>Navāṁśa:</span>
                        <strong>
                          {beejaData.navamsaInfo.navamsa} ({beejaData.navamsaInfo.navamsaNumber}th Navāṁśa)
                        </strong>
                      </div>
                      <div className="santana-result-row">
                        <span style={{ color: "var(--jk-text-secondary)" }}>Navāṁśa Type:</span>
                        <span className={`santana-type-badge ${beejaData.navamsaInfo.isNavamsaOja ? "oja" : "yugma"}`}>
                          {beejaData.navamsaInfo.navamsaType}
                        </span>
                      </div>
                    </div>

                    {/* Expandable Calculation Steps */}
                    <details className="santana-details-wrap">
                      <summary className="santana-details-summary">
                        🔍 How is this calculated?
                      </summary>
                      <div className="santana-details-content">
                        <div style={{ color: "var(--jk-text-secondary)", marginBottom: "4px" }}>
                          Formula: Sūrya + Śukra + Guru
                        </div>
                        <div>
                          {beejaData.planets[0].info.absLonStr} (Sūrya) + {beejaData.planets[1].info.absLonStr} (Śukra) + {beejaData.planets[2].info.absLonStr} (Guru)
                        </div>
                        <div style={{ color: "#0284c7", fontWeight: "bold" }}>↓</div>
                        <div>Total Longitude = {beejaData.totalDms}</div>
                        {beejaData.turns > 0 && (
                          <>
                            <div style={{ color: "#0284c7", fontWeight: "bold" }}>↓</div>
                            <div>{beejaData.totalDms} − {beejaData.turns * 360}° (360° Normalization)</div>
                          </>
                        )}
                        <div style={{ color: "#0284c7", fontWeight: "bold" }}>↓</div>
                        <div>Final Beeja Sphuṭa = {beejaData.sphutaDms}</div>
                        <div style={{ color: "#0284c7", fontWeight: "bold" }}>↓</div>
                        <div>
                          Rāśi Position = {beejaData.sphutaInfo.rashiPositionStr} ({beejaData.sphutaInfo.rashiType})
                        </div>
                        <div style={{ color: "#0284c7", fontWeight: "bold" }}>↓</div>
                        <div>
                          Position in Rāśi = {formatSphutaDMS(beejaData.sphutaInfo.degInRashi)}
                        </div>
                        <div style={{ color: "#0284c7", fontWeight: "bold" }}>↓</div>
                        <div>
                          3°20′ Division = {formatSphutaDMS(beejaData.sphutaInfo.degInRashi)} ÷ 3°20′ → {beejaData.navamsaInfo.navamsaNumber}th Navāṁśa
                        </div>
                        <div style={{ color: "#0284c7", fontWeight: "bold" }}>↓</div>
                        <div>
                          {beejaData.navamsaInfo.signModality} sign ({beejaData.sphutaInfo.rashiName}) → Starts from {beejaData.navamsaInfo.startSignName}
                        </div>
                        <div style={{ color: "#0284c7", fontWeight: "bold" }}>↓</div>
                        <div style={{ fontWeight: "bold", color: "#0284c7" }}>
                          Navāṁśa Rāśi = {beejaData.navamsaInfo.navamsa} (Navāṁśa Type: {beejaData.navamsaInfo.navamsaType})
                        </div>
                      </div>
                    </details>
                  </>
                ) : (
                  <p style={{ color: "var(--jk-text-secondary)", fontSize: "0.85rem" }}>
                    Planetary longitudes unavailable for Groom.
                  </p>
                )}
              </div>
            </div>

            {/* Educational Reference Section — How to Study Beeja & Kṣetra Sphuṭa */}
            <details className="santana-edu-card">
              <summary className="santana-edu-summary">
                <span>📖</span>
                <span>How to Study Beeja &amp; Kṣetra Sphuṭa</span>
              </summary>

              <div className="santana-edu-body">
                {/* 1. Beeja Sphuṭa — Male Horoscope */}
                <div className="santana-edu-section">
                  <h4 className="santana-edu-subtitle" style={{ color: "#0284c7" }}>
                    1. Beeja Sphuṭa — Male Horoscope
                  </h4>
                  <p style={{ margin: "0 0 6px 0", color: "var(--jk-text-secondary)" }}>Traditionally, students may examine:</p>
                  <ul className="santana-edu-list">
                    <li>The Rāśi occupied by Beeja Sphuṭa.</li>
                    <li>Whether the Rāśi is Oja (Odd) or Yugma (Even). (Oja is favorable for male potency).</li>
                    <li>The Navāṁśa occupied by Beeja Sphuṭa.</li>
                    <li>Whether the Navāṁśa is Oja (Odd) or Yugma (Even).</li>
                    <li>Benefic, malefic and neutral planetary influences on the Sphuṭa.</li>
                    <li>The 5th house from Beeja Sphuṭa.</li>
                    <li>The condition of the relevant Rāśi and Navāṁśa lords.</li>
                  </ul>
                </div>

                <hr style={{ border: "none", borderTop: "1px dashed var(--jk-border, #e2e8f0)", margin: "16px 0" }} />

                {/* 2. Kṣetra Sphuṭa — Female Horoscope */}
                <div className="santana-edu-section">
                  <h4 className="santana-edu-subtitle" style={{ color: "#e11d48" }}>
                    2. Kṣetra Sphuṭa — Female Horoscope
                  </h4>
                  <p style={{ margin: "0 0 6px 0", color: "var(--jk-text-secondary)" }}>Traditionally, students may examine:</p>
                  <ul className="santana-edu-list">
                    <li>The Rāśi occupied by Kṣetra Sphuṭa.</li>
                    <li>Whether the Rāśi is Oja (Odd) or Yugma (Even). (Yugma is favorable for female fertility).</li>
                    <li>The Navāṁśa occupied by Kṣetra Sphuṭa.</li>
                    <li>Whether the Navāṁśa is Oja (Odd) or Yugma (Even).</li>
                    <li>Benefic, malefic and neutral planetary influences on the Sphuṭa.</li>
                    <li>The 9th house from Kṣetra Sphuṭa.</li>
                    <li>The condition of the relevant Rāśi and Navāṁśa lords.</li>
                  </ul>
                </div>

                <hr style={{ border: "none", borderTop: "1px dashed var(--jk-border, #e2e8f0)", margin: "16px 0" }} />

                {/* 3. Broader Santāna Assessment */}
                <div className="santana-edu-section">
                  <h4 className="santana-edu-subtitle" style={{ color: "var(--jk-text-primary)" }}>
                    3. Broader Santāna Assessment
                  </h4>
                  <p style={{ margin: "0 0 6px 0", color: "var(--jk-text-secondary)" }}>
                    Beeja and Kṣetra Sphuṭa should not be studied in isolation. A broader Jyotiṣa assessment may consider:
                  </p>
                  <ul className="santana-edu-list">
                    <li>5th Bhāva and 5th Lord</li>
                    <li>Guru (Jupiter) as the natural Putrakāraka</li>
                    <li>Relevant planetary influences &amp; aspects</li>
                    <li>Other supporting Santāna factors (Saptāṁśa / D7 chart)</li>
                    <li>Daśā and Gochara timing factors, when appropriate</li>
                  </ul>
                </div>

                <hr style={{ border: "none", borderTop: "1px dashed var(--jk-border, #e2e8f0)", margin: "16px 0" }} />

                {/* 4. Important Educational Note */}
                <div style={{ margin: 0 }}>
                  <h4 className="santana-edu-subtitle" style={{ color: "var(--jk-text-primary)" }}>
                    4. Important Educational Note
                  </h4>
                  <p style={{ margin: "0 0 6px 0", color: "var(--jk-text-secondary)" }}>
                    Beeja and Kṣetra Sphuṭa are classical Jyotiṣa indicators used as part of traditional Santāna-related analysis.
                  </p>
                  <p style={{ margin: "0", color: "var(--jk-text-secondary)" }}>
                    They should not be treated as a standalone medical conclusion. Students should study these factors together with the complete horoscope and classical principles.
                  </p>
                </div>
              </div>
            </details>
          </details>
        </section>
      </main>}

      {/* Birth Details Input Dialog (Identical to Jataka Page) */}
      {activeModal && (
        <div
          className="birth-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <section
            className="birth-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="birth-modal-title"
          >
            <header className="birth-modal-header">
              <h2 id="birth-modal-title">
                <span aria-hidden="true">✏️</span> {activeModal === "bride" ? "Bride Details" : "Groom Details"}
              </h2>
              <div className="birth-modal-header-actions">
                <button type="button" className="birth-new-button" onClick={startNewInModal}>
                  New
                </button>
                <button
                  type="button"
                  className="birth-modal-close"
                  onClick={closeModal}
                  aria-label="Close birth details"
                >
                  ×
                </button>
              </div>
            </header>

            {/* Profile Tabs */}
            <div className="birth-profile-tabs" role="tablist" aria-label="Birth profile options">
              <button
                type="button"
                role="tab"
                aria-selected={modalTab === "manual"}
                className={modalTab === "manual" ? "active" : ""}
                onClick={() => { setModalTab("manual"); setModalMessage(""); }}
              >
                Manual Entry
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modalTab === "saved"}
                className={modalTab === "saved" ? "active" : ""}
                onClick={() => { setModalTab("saved"); setModalMessage(""); }}
              >
                Saved {activeModal === "bride" ? "Female" : "Male"} Profiles ({filteredSavedProfiles.length})
              </button>
            </div>

            {modalTab === "manual" ? (
              <div className="birth-modal-content">
                <div className="birth-modal-fields">
                  <label className="birth-modal-field birth-name-field">
                    <span>Name (to Save Profile)</span>
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder={activeModal === "bride" ? "Bride Name" : "Groom Name"}
                      autoComplete="name"
                    />
                  </label>
                  <label className="birth-modal-field birth-gender-field">
                    <span>Gender</span>
                    <select value={draftGender} onChange={(e) => setDraftGender(e.target.value)}>
                      <option>Female</option>
                      <option>Male</option>
                      <option>Other</option>
                    </select>
                  </label>
                  <label className="birth-modal-field">
                    <span>Date</span>
                    <input type="date" value={draftDate} onChange={(e) => setDraftDate(e.target.value)} required />
                  </label>
                  <label className="birth-modal-field">
                    <span>Time</span>
                    <input type="time" step="1" value={draftTime} onChange={(e) => setDraftTime(e.target.value)} required />
                  </label>
                  <label className="birth-modal-field birth-place-field">
                    <span>Place</span>
                    <div className="birth-place-controls">
                      <select
                        value={draftCityKey}
                        onChange={(e) => {
                          setDraftCityKey(e.target.value);
                          const city = cityByKey(e.target.value);
                          setDraftManualPlaceName(city.name);
                          setDraftManualLat(city.latitude);
                          setDraftManualLon(city.longitude);
                          setDraftManualTzOffset(utcOffsetHours(city.timeZone, new Date()));
                        }}
                        disabled={draftShowManualCoords}
                        aria-label="Place of birth"
                      >
                        {allCitiesList.map((city) => (
                          <option key={city.key} value={city.key}>
                            {city.name}{city.isCustom ? " (Custom)" : ""}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setIsMapModalOpen(true)}
                        title="Search or choose a place on the map"
                      >
                        📍 Map
                      </button>
                    </div>
                  </label>
                </div>

                <details className="birth-manual-coordinates" open={draftShowManualCoords}>
                  <summary onClick={(e) => { e.preventDefault(); setDraftShowManualCoords((v) => !v); }}>
                    Manual Coordinates
                  </summary>
                  {draftShowManualCoords && (
                    <div className="birth-coordinate-fields">
                      <label className="birth-modal-field">
                        <span>Place Name</span>
                        <input
                          type="text"
                          value={draftManualPlaceName}
                          onChange={(e) => setDraftManualPlaceName(e.target.value)}
                        />
                      </label>
                      <label className="birth-modal-field">
                        <span>Latitude</span>
                        <input
                          type="number"
                          step="0.0001"
                          value={draftManualLat}
                          onChange={(e) => setDraftManualLat(Number(e.target.value))}
                        />
                      </label>
                      <label className="birth-modal-field">
                        <span>Longitude</span>
                        <input
                          type="number"
                          step="0.0001"
                          value={draftManualLon}
                          onChange={(e) => setDraftManualLon(Number(e.target.value))}
                        />
                      </label>
                      <label className="birth-modal-field">
                        <span>Timezone Offset (UTC hours)</span>
                        <input
                          type="number"
                          step="0.25"
                          value={draftManualTzOffset}
                          onChange={(e) => setDraftManualTzOffset(Number(e.target.value))}
                        />
                      </label>
                    </div>
                  )}
                </details>
              </div>
            ) : (
              <div className="saved-birth-profiles" role="tabpanel">
                {filteredSavedProfiles.length ? (
                  filteredSavedProfiles.map((profile) => (
                    <div className="saved-birth-profile" key={profile.id}>
                      <button
                        type="button"
                        className="saved-birth-profile-select"
                        onClick={() => loadSavedProfile(profile)}
                      >
                        <strong>{profile.name}</strong>
                        <span>
                          {displayBirthDate(profile.date)} · {(profile.time || "").slice(0, 5)} ·{" "}
                          {profile.manualCoords ? profile.placeName : cityByKey(profile.cityKey).name}
                        </span>
                      </button>
                      <div className="saved-birth-profile-actions">
                        <button
                          type="button"
                          className="saved-birth-profile-action"
                          onClick={() => loadSavedProfile(profile)}
                          aria-label={`Edit ${profile.name}`}
                          title="Edit profile"
                        >
                          ✏️
                        </button>
                        <button
                          type="button"
                          className="saved-birth-profile-action delete"
                          onClick={() => deleteSavedProfile(profile)}
                          aria-label={`Delete ${profile.name}`}
                          title="Delete profile"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="saved-profiles-empty">
                    No saved {activeModal === "bride" ? "female" : "male"} profiles found. Enter details and choose Save Profile.
                  </p>
                )}
              </div>
            )}

            {modalMessage && <p className="birth-profile-message" role="status">{modalMessage}</p>}

            <footer className="birth-modal-actions">
              <button type="button" className="birth-save-button" onClick={saveProfileInModal}>
                Save Profile
              </button>
              <button type="button" className="birth-apply-button" onClick={applyDetails}>
                Apply
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Map location picker modal */}
      <MapLocationModal
        isOpen={isMapModalOpen}
        onClose={() => setIsMapModalOpen(false)}
        currentCity={cityByKey(draftCityKey)}
        onSelectCity={(cityKey) => {
          setDraftCityKey(cityKey);
          const c = cityByKey(cityKey);
          setDraftManualPlaceName(c.name);
          setDraftManualLat(c.latitude);
          setDraftManualLon(c.longitude);
          setDraftManualTzOffset(utcOffsetHours(c.timeZone, new Date()));
          setDraftShowManualCoords(false);
          setIsMapModalOpen(false);
        }}
      />

      {/* South Indian D1 / D9 Chart Popup Modal (Ultra-compact, minimal ~1mm borders, D1/D9 switch) */}
      {hasResults && chartModalTarget && (
        <div
          className="loc-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setChartModalTarget(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="chart-popup-title"
        >
          <div className="d1-chart-popup-dialog">
            {/* Modal Header: Left side Bride/Name, Right side D1/D9 switch & Close button */}
            <div className="d1-chart-popup-header">
              <div style={{ minWidth: 0, overflow: "hidden" }}>
                <h2 id="chart-popup-title" className="d1-chart-person-title">
                  {chartModalTarget === "bride"
                    ? `${bride.name.trim() || "Bride"} (🌸)`
                    : `${groom.name.trim() || "Groom"} (🌱)`}
                </h2>
              </div>

              <div className="d1-header-actions">
                {/* D1 / D9 Switch Toggle */}
                <div className="d1-d9-toggle" role="group" aria-label="Chart division">
                  <button
                    type="button"
                    className={`d1-d9-btn ${chartDivision === "D1" ? "active" : ""}`}
                    onClick={() => setChartDivision("D1")}
                    title="View D1 Rasi Chart"
                  >
                    D1
                  </button>
                  <button
                    type="button"
                    className={`d1-d9-btn ${chartDivision === "D9" ? "active" : ""}`}
                    onClick={() => setChartDivision("D9")}
                    title="View D9 Navamsha Chart"
                  >
                    D9
                  </button>
                </div>

                <button
                  type="button"
                  className="loc-modal-close-btn"
                  onClick={() => setChartModalTarget(null)}
                  aria-label="Close chart modal"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body: South Indian D1 / D9 Kundali Chart with minimal ~1mm margins */}
            <div className="d1-chart-popup-body">
              <SouthIndianKundali
                title={
                  chartModalTarget === "bride"
                    ? `Bride ${chartDivision}`
                    : `Groom ${chartDivision}`
                }
                divisionLabel={chartDivision}
                centerTitle={chartDivision === "D1" ? "Rasi Chakra" : "Navamsha"}
                rasiMap={
                  chartDivision === "D1"
                    ? (chartModalTarget === "bride" ? brideCalc.d1RasiMap : groomCalc.d1RasiMap)
                    : (chartModalTarget === "bride" ? brideCalc.d9NavamshaMap : groomCalc.d9NavamshaMap)
                }
                ascendantRasiIndex={
                  chartDivision === "D1"
                    ? (chartModalTarget === "bride" ? brideCalc.ascendantRasiIndex : groomCalc.ascendantRasiIndex)
                    : (chartModalTarget === "bride" ? brideCalc.ascendantNavamshaRasiIndex : groomCalc.ascendantNavamshaRasiIndex)
                }
                showDegrees={true}
                highlightBadge={
                  chartModalTarget === "bride"
                    ? (kshetraData
                      ? {
                        rasiIndex:
                          chartDivision === "D1"
                            ? kshetraData.sphutaInfo.rashiNum - 1
                            : kshetraData.navamsaInfo.navamsaRashiNum - 1,
                        symbol: "🌸",
                        title: `Kṣetra Sphuṭa ${chartDivision} (${chartDivision === "D1"
                          ? kshetraData.sphutaInfo.rashiName
                          : kshetraData.navamsaInfo.navamsa
                          })`,
                      }
                      : null)
                    : (beejaData
                      ? {
                        rasiIndex:
                          chartDivision === "D1"
                            ? beejaData.sphutaInfo.rashiNum - 1
                            : beejaData.navamsaInfo.navamsaRashiNum - 1,
                        symbol: "🌱",
                        title: `Beeja Sphuṭa ${chartDivision} (${chartDivision === "D1"
                          ? beejaData.sphutaInfo.rashiName
                          : beejaData.navamsaInfo.navamsa
                          })`,
                      }
                      : null)
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* A4 Print & PDF Report Modal */}
      {hasResults && isPrintModalOpen && (
        <Suspense fallback={<p role="status">Loading print preview…</p>}>
          <MatchingPrintModal
            isOpen={isPrintModalOpen}
            onClose={() => setIsPrintModalOpen(false)}
            boy={{
              name: groom.name || "Groom",
              date: groom.date,
              time: groom.time,
              cityName: groom.manualCoords ? groom.placeName : cityByKey(groom.cityKey).name,
              latitude: groom.latitude,
              longitude: groom.longitude,
              timezoneOffset: groomCalc.timezoneOffset,
              nakshatraName: groomCalc.nakshatraName,
              pada: groomCalc.pada,
              rashiIndex: groomCalc.rashiIndex,
              d1RasiMap: groomCalc.d1RasiMap,
              ascendantRasiIndex: groomCalc.ascendantRasiIndex,
              d9NavamshaMap: groomCalc.d9NavamshaMap,
              ascendantNavamshaRasiIndex: groomCalc.ascendantNavamshaRasiIndex,
            }}
            girl={{
              name: bride.name || "Bride",
              date: bride.date,
              time: bride.time,
              cityName: bride.manualCoords ? bride.placeName : cityByKey(bride.cityKey).name,
              latitude: bride.latitude,
              longitude: bride.longitude,
              timezoneOffset: brideCalc.timezoneOffset,
              nakshatraName: brideCalc.nakshatraName,
              pada: brideCalc.pada,
              rashiIndex: brideCalc.rashiIndex,
              d1RasiMap: brideCalc.d1RasiMap,
              ascendantRasiIndex: brideCalc.ascendantRasiIndex,
              d9NavamshaMap: brideCalc.d9NavamshaMap,
              ascendantNavamshaRasiIndex: brideCalc.ascendantNavamshaRasiIndex,
            }}
            ashtakuta={ashtakuta}
            ayanamshaLabel={
              AYANAMSHAS.find((a) => a.value === (readAppSettings().ayanamsha ?? 1))?.label ??
              "Lahiri (Chitrapaksha)"
            }
          />
        </Suspense>
      )}
    </div>
  );
}
