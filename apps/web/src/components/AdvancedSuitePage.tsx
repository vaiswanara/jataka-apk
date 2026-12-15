import { useEffect, useMemo, useState } from "react";
import { Download, Copy, Check, RefreshCw, MapPin, ChevronDown, ChevronUp, ExternalLink, FileText, HelpCircle } from "lucide-react";
import { cityByKey } from "../engine/cities";
import { birthUtcOffsetHours } from "../lib/format";
import { readAppSettings, formatPlanetName, formatPlanetShortName } from "../lib/settings";
import { readBirthProfiles, PROFILES_CHANGE_EVENT, type BirthProfile } from "../lib/profiles";
import type { RashiChartPosition } from "../lib/jataka";
import MapLocationModal from "./MapLocationModal";
import AdvancedJatakaHelpModal from "./AdvancedJatakaHelpModal";
import SouthIndianKundali, { type ChartDropdownOption } from "./SouthIndianKundali";
import {
  AI_FOCUS_PRESETS,
  ALL_VARGA_ORDER,
  BODY_SHORT,
  RASHI_DISPLAY,
  RASHI_ORDER,
  VARGA_LABELS,
  capitalize,
  computeHoroscopeSuite,
  detectVargottama,
  downloadHoroscopeJson,
  downloadTextFile,
  estimatePromptStats,
  formatDaysDuration,
  formatDegMin,
  formatSuiteAiPrompt,
  jdToLocalDateTimeString,
  jdToLocalTimeString,
  type FullPosition,
  type SuiteAiPromptDetail,
  type SuiteAiPromptLanguage,
  type SuiteAiPromptMode,
  type SuiteAiPromptSections,
  type VargaChartJson,
} from "../lib/horoscopeSuite";
import "../styles/advancedSuite.css";

type SuiteTab = "upagrahas" | "vargas" | "panchangam" | "export";

const VARGA_DROPDOWN_OPTIONS: ChartDropdownOption[] = ALL_VARGA_ORDER.map((vk) => {
  const label = VARGA_LABELS[vk] || vk.toUpperCase();
  const [, name] = label.split(" • ");
  return {
    key: vk,
    name: name || vk.toUpperCase(),
    code: vk.toUpperCase(),
  };
});

const RASHI_TO_INDEX: Record<string, number> = Object.fromEntries(
  RASHI_ORDER.map((r, i) => [r, i]),
);

const BODY_TO_JATAKA_NAME: Record<string, string> = {
  surya: "Sun",
  chandra: "Moon",
  mangal: "Mars",
  budha: "Mercury",
  guru: "Jupiter",
  shukra: "Venus",
  shani: "Saturn",
  rahu: "Rahu",
  ketu: "Ketu",
};

function getSuitePlanetShortName(name: string): string {
  if (name === "Lagna") return "La";
  if (BODY_SHORT[name]) return BODY_SHORT[name];
  return formatPlanetShortName(name);
}

function getSuitePlanetName(name: string): string {
  if (name === "Lagna") return "Lagna";
  if (BODY_SHORT[name]) return capitalize(name);
  return formatPlanetName(name);
}

function buildKundaliData(
  chart: VargaChartJson,
  showOuter: boolean,
  showUpagraha: boolean,
  showAprakasha: boolean,
): { rasiMap: Record<number, RashiChartPosition[]>; ascendantRasiIndex: number } {
  const ascRashi = chart.cuspToRashi.one;
  const ascendantRasiIndex = RASHI_TO_INDEX[ascRashi] ?? 0;
  const rasiMap: Record<number, RashiChartPosition[]> = {
    [ascendantRasiIndex]: [{ name: "Lagna", rasiIndex: ascendantRasiIndex }],
  };

  const addGroup = (grp: Record<string, FullPosition>) => {
    for (const [key, pos] of Object.entries(grp)) {
      const r = chart.displayableToRashi[key];
      const rasiIndex = RASHI_TO_INDEX[r];
      if (rasiIndex === undefined) continue;
      if (!rasiMap[rasiIndex]) rasiMap[rasiIndex] = [];
      const mappedName = BODY_TO_JATAKA_NAME[key] || key;
      rasiMap[rasiIndex].push({
        name: mappedName,
        rasiIndex,
        isRetrograde: pos.longitudeSpeed < 0,
      });
    }
  };

  addGroup(chart.grahaPositions);
  addGroup(chart.chayaGrahaPositions);
  if (showOuter) addGroup(chart.extendedGrahaPositions);
  if (showUpagraha) addGroup(chart.upagrahaPositions);
  if (showAprakasha) addGroup(chart.aprakashaGrahaPositions);

  return { rasiMap, ascendantRasiIndex };
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function nowTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function getInitialCityKey(): string {
  try {
    return readAppSettings().defaultCityKey || "hyderabad";
  } catch {
    return "hyderabad";
  }
}

function resolveTzOffset(date: string, time: string, timeZone: string, fallback = 5.5): number {
  try {
    return birthUtcOffsetHours(date, time || "12:00", timeZone || "Asia/Kolkata");
  } catch {
    return fallback;
  }
}

export default function AdvancedSuitePage() {
  const [date, setDate] = useState<string>(todayIso);
  const [time, setTime] = useState<string>(nowTime);
  const [selectedCityKey, setSelectedCityKey] = useState<string>(getInitialCityKey);
  const currentCity = useMemo(() => cityByKey(selectedCityKey), [selectedCityKey]);
  const [lat, setLat] = useState<number>(() => cityByKey(getInitialCityKey()).latitude);
  const [lon, setLon] = useState<number>(() => cityByKey(getInitialCityKey()).longitude);
  const [altitude, setAltitude] = useState<number>(() => cityByKey(getInitialCityKey()).altitude ?? 0);
  const [tzOffset, setTzOffset] = useState<number>(() => {
    const city = cityByKey(getInitialCityKey());
    return resolveTzOffset(todayIso(), nowTime(), city.timeZone || "Asia/Kolkata", 5.5);
  });
  const [tzManuallyEdited, setTzManuallyEdited] = useState<boolean>(false);
  const [isMapModalOpen, setIsMapModalOpen] = useState<boolean>(false);
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);
  const [showAdvancedControls, setShowAdvancedControls] = useState<boolean>(false);
  const [ayanMode, setAyanMode] = useState<number>(1);

  const [activeTab, setActiveTab] = useState<SuiteTab>("panchangam");
  const [horaMode, setHoraMode] = useState<"equal" | "unequal">("equal");
  const [showOuter, setShowOuter] = useState<boolean>(true);
  const [showUpagraha, setShowUpagraha] = useState<boolean>(true);
  const [showAprakasha, setShowAprakasha] = useState<boolean>(false);
  const [selectedVarga, setSelectedVarga] = useState<string>("d9");
  const [aiMode, setAiMode] = useState<SuiteAiPromptMode>("jataka");
  const [aiLanguage, setAiLanguage] = useState<SuiteAiPromptLanguage>("en");
  const [aiDetail, setAiDetail] = useState<SuiteAiPromptDetail>("standard");
  const [aiFocus, setAiFocus] = useState<string[]>([]);
  const [aiQuestion, setAiQuestion] = useState<string>("");
  const [aiSections, setAiSections] = useState<SuiteAiPromptSections>({
    vargas: true,
    vargottama: true,
    upagrahas: true,
    ephemeris: false,
    outerPlanets: false,
  });
  const [savedProfiles, setSavedProfiles] = useState<BirthProfile[]>(() => {
    try {
      return readBirthProfiles();
    } catch {
      return [];
    }
  });
  const [activeProfileId, setActiveProfileId] = useState<string>("");
  const [manualPlaceLabel, setManualPlaceLabel] = useState<string>("");
  const [partnerProfileId, setPartnerProfileId] = useState<string>("");
  const [copiedAi, setCopiedAi] = useState<boolean>(false);
  const [openedAiTarget, setOpenedAiTarget] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    const syncProfiles = () => {
      try {
        setSavedProfiles(readBirthProfiles());
      } catch {
        // ignore storage errors
      }
    };
    window.addEventListener(PROFILES_CHANGE_EVENT, syncProfiles);
    return () => window.removeEventListener(PROFILES_CHANGE_EVENT, syncProfiles);
  }, []);

  const activeProfile = useMemo(
    () => savedProfiles.find((pr) => pr.id === activeProfileId),
    [savedProfiles, activeProfileId],
  );

  const displayPlaceName = manualPlaceLabel || currentCity.name;

  const handleSelectSavedProfile = (profileId: string) => {
    setActiveProfileId(profileId);
    if (!profileId) {
      setManualPlaceLabel("");
      return;
    }
    const profile = savedProfiles.find((pr) => pr.id === profileId);
    if (!profile) return;

    const pCity = cityByKey(profile.cityKey || "hyderabad");
    const pLat =
      profile.manualCoords && typeof profile.latitude === "number"
        ? profile.latitude
        : pCity.latitude;
    const pLon =
      profile.manualCoords && typeof profile.longitude === "number"
        ? profile.longitude
        : pCity.longitude;
    const pAlt = pCity.altitude ?? 0;
    const pTime = profile.time || "12:00";
    const useManualTz = profile.manualCoords && typeof profile.timezoneOffset === "number";
    const pTz = useManualTz
      ? (profile.timezoneOffset as number)
      : resolveTzOffset(profile.date, pTime, pCity.timeZone || "Asia/Kolkata", 5.5);

    setDate(profile.date);
    setTime(pTime);
    setSelectedCityKey(pCity.key);
    setLat(pLat);
    setLon(pLon);
    setAltitude(pAlt);
    setTzManuallyEdited(Boolean(useManualTz));
    setTzOffset(pTz);
    setManualPlaceLabel(profile.manualCoords && profile.placeName ? profile.placeName : "");
  };

  useEffect(() => {
    if (tzManuallyEdited) return;
    setTzOffset(resolveTzOffset(date, time, currentCity.timeZone || "Asia/Kolkata", tzOffset));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, time, currentCity.timeZone, tzManuallyEdited]);

  const handleCitySelectFromMap = (cityKey: string) => {
    const city = cityByKey(cityKey);
    setSelectedCityKey(cityKey);
    setLat(city.latitude);
    setLon(city.longitude);
    setAltitude(city.altitude ?? 0);
    setTzManuallyEdited(false);
    setTzOffset(resolveTzOffset(date, time, city.timeZone || "Asia/Kolkata", tzOffset));
    setManualPlaceLabel("");
    setActiveProfileId("");
    setIsMapModalOpen(false);
  };

  const { data, error } = useMemo(() => {
    try {
      const res = computeHoroscopeSuite({ date, time, lat, lon, altitude, tzOffset, ayanMode });
      return { data: res, error: null as string | null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : String(err) };
    }
  }, [date, time, lat, lon, altitude, tzOffset, ayanMode]);

  const vargottama = useMemo(
    () => (data ? detectVargottama(data.chakra) : []),
    [data],
  );

  const ayanLabel =
    ayanMode === 1 ? "Lahiri" : ayanMode === 3 ? "Raman" : ayanMode === 5 ? "KP" : "True Citra";

  const partnerBundle = useMemo(() => {
    if (aiMode !== "match" || !partnerProfileId) return undefined;
    const profile = savedProfiles.find((pr) => pr.id === partnerProfileId);
    if (!profile) return undefined;
    try {
      const pCity = cityByKey(profile.cityKey || "hyderabad");
      const pLat = profile.manualCoords && typeof profile.latitude === "number" ? profile.latitude : pCity.latitude;
      const pLon = profile.manualCoords && typeof profile.longitude === "number" ? profile.longitude : pCity.longitude;
      const pAlt = pCity.altitude ?? 0;
      const pTime = profile.time || "12:00";
      const pTz =
        profile.manualCoords && typeof profile.timezoneOffset === "number"
          ? profile.timezoneOffset
          : resolveTzOffset(profile.date, pTime, pCity.timeZone || "Asia/Kolkata", 5.5);
      const pPlace = (profile.manualCoords && profile.placeName) || pCity.name;
      const pData = computeHoroscopeSuite({
        date: profile.date,
        time: pTime,
        lat: pLat,
        lon: pLon,
        altitude: pAlt,
        tzOffset: pTz,
        ayanMode,
      });
      return {
        data: pData,
        label: profile.name,
        meta: {
          date: profile.date,
          time: pTime,
          place: pPlace,
          lat: pLat,
          lon: pLon,
          altitude: pAlt,
          tzOffset: pTz,
          ayanLabel,
          label: profile.name,
        },
      };
    } catch {
      return undefined;
    }
  }, [aiMode, partnerProfileId, savedProfiles, ayanMode, ayanLabel]);

  const aiPromptText = useMemo(() => {
    if (!data) return "";
    return formatSuiteAiPrompt(
      data,
      {
        date,
        time,
        place: displayPlaceName,
        lat,
        lon,
        altitude,
        tzOffset,
        ayanLabel,
        label: activeProfile?.name,
      },
      aiMode,
      {
        language: aiLanguage,
        detail: aiDetail,
        focusTopics: aiFocus,
        customQuestion: aiQuestion,
        sections: aiSections,
        partner: partnerBundle,
      },
    );
  }, [
    data,
    date,
    time,
    displayPlaceName,
    activeProfile?.name,
    lat,
    lon,
    altitude,
    tzOffset,
    ayanLabel,
    aiMode,
    aiLanguage,
    aiDetail,
    aiFocus,
    aiQuestion,
    aiSections,
    partnerBundle,
  ]);

  const aiStats = useMemo(() => estimatePromptStats(aiPromptText), [aiPromptText]);

  const toggleAiFocus = (topic: string) => {
    setAiFocus((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic],
    );
  };

  const handleModeChange = (next: SuiteAiPromptMode) => {
    setAiMode(next);
    setAiFocus([]);
  };

  const handleCopyAiPrompt = async () => {
    if (!aiPromptText) return;
    await navigator.clipboard.writeText(aiPromptText);
    setCopiedAi(true);
    setTimeout(() => setCopiedAi(false), 2000);
  };

  const handleCopyAndOpenAi = async (name: string, url: string) => {
    if (!aiPromptText) return;
    try {
      await navigator.clipboard.writeText(aiPromptText);
    } catch {
      // ignore clipboard errors if browser blocks
    }
    setOpenedAiTarget(name);
    setTimeout(() => setOpenedAiTarget(""), 2500);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleDownloadAiMd = () => {
    if (!aiPromptText) return;
    const safeTime = time.replaceAll(":", "-");
    downloadTextFile(aiPromptText, `ai_prompt_${aiMode}_${date}_${safeTime}.md`);
  };

  const handleCopyJson = async () => {
    if (!data) return;
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const d1 = data?.chakra?.d1;
  const ap = data?.advancedPanchanga;
  const p = ap?.panchanga;

  return (
    <div className="adv-suite-page">
      <div className="adv-suite-header">
        <div>
          <h1 className="adv-suite-title">Advanced Jataka</h1>
          <p className="adv-suite-subtitle">
            20-Varga Charts • Upagraha &amp; Aprakasha • Ephemeris • Panchadasha &amp; Hora Timeline • JSON Export
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            className="adv-btn adv-help-btn"
            onClick={() => setIsHelpOpen(true)}
            title="Open User Guide (English / ಕನ್ನಡ / తెలుగు)"
            aria-label="Help guide"
          >
            <HelpCircle size={14} /> Help
          </button>
          <button
            type="button"
            className="adv-btn"
            onClick={() => {
              setActiveProfileId("");
              setManualPlaceLabel("");
              setDate(todayIso());
              setTime(nowTime());
            }}
          >
            <RefreshCw size={14} /> Now
          </button>
          <button
            type="button"
            className="adv-btn adv-btn-primary"
            disabled={!data}
            onClick={() => data && downloadHoroscopeJson(data, date, time)}
          >
            <Download size={14} /> Export JSON
          </button>
        </div>
      </div>

      {/* Inputs bar */}
      <div className="adv-suite-card adv-suite-controls-wrap">
        <div className="adv-suite-controls adv-suite-controls-primary">
          <div className="adv-field">
            <label>Saved Profile</label>
            <select
              value={activeProfileId}
              onChange={(e) => handleSelectSavedProfile(e.target.value)}
              title="Load birth details from a saved profile"
            >
              <option value="">— Manual / Custom —</option>
              {savedProfiles.map((pr) => (
                <option key={pr.id} value={pr.id}>
                  {pr.name} ({pr.date})
                </option>
              ))}
            </select>
          </div>
          <div className="adv-field">
            <label>Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setActiveProfileId("");
                setDate(e.target.value);
              }}
            />
          </div>
          <div className="adv-field">
            <label>Time (24-hr)</label>
            <input
              type="time"
              step={1}
              value={time}
              onChange={(e) => {
                setActiveProfileId("");
                setTime(e.target.value);
              }}
            />
          </div>
          <div className="adv-field">
            <label>Place (Open Maps)</label>
            <button
              type="button"
              className="adv-btn adv-map-btn"
              onClick={() => setIsMapModalOpen(true)}
              title="Search location on Open Maps"
            >
              <MapPin size={14} />
              <span className="adv-map-btn-label">{displayPlaceName}</span>
            </button>
          </div>
          <div className="adv-field adv-field-toggle">
            <label className="adv-sr-label" aria-hidden="true">More options</label>
            <button
              type="button"
              className="adv-btn adv-collapse-toggle"
              aria-expanded={showAdvancedControls}
              onClick={() => setShowAdvancedControls((prev) => !prev)}
            >
              {showAdvancedControls ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              {showAdvancedControls ? "Hide Details" : "Coords & Ayanamsha"}
            </button>
          </div>
        </div>

        {showAdvancedControls && (
          <div className="adv-suite-controls adv-suite-controls-secondary">
            <div className="adv-field">
              <label>Latitude</label>
              <input type="number" step="0.0001" value={lat} onChange={(e) => setLat(Number(e.target.value))} />
            </div>
            <div className="adv-field">
              <label>Longitude</label>
              <input type="number" step="0.0001" value={lon} onChange={(e) => setLon(Number(e.target.value))} />
            </div>
            <div className="adv-field">
              <label>Altitude (m)</label>
              <input type="number" value={altitude} onChange={(e) => setAltitude(Number(e.target.value))} />
            </div>
            <div className="adv-field">
              <label>TZ Offset (hrs)</label>
              <input
                type="number"
                step="0.5"
                value={tzOffset}
                onChange={(e) => {
                  setTzManuallyEdited(true);
                  setTzOffset(Number(e.target.value));
                }}
              />
            </div>
            <div className="adv-field">
              <label>Ayanamsha</label>
              <select value={ayanMode} onChange={(e) => setAyanMode(Number(e.target.value))}>
                <option value={1}>Lahiri</option>
                <option value={3}>Raman</option>
                <option value={5}>KP</option>
                <option value={27}>True Citra</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {error && <div className="adv-error">{error}</div>}

      {/* Tabs */}
      <div className="adv-tabs">
        <button type="button" className={`adv-tab${activeTab === "panchangam" ? " active" : ""}`} onClick={() => setActiveTab("panchangam")}>
          Panchangam &amp; Hora
        </button>
        <button type="button" className={`adv-tab${activeTab === "vargas" ? " active" : ""}`} onClick={() => setActiveTab("vargas")}>
          20-Varga &amp; Ephemeris
        </button>
        <button type="button" className={`adv-tab${activeTab === "upagrahas" ? " active" : ""}`} onClick={() => setActiveTab("upagrahas")}>
          Upagraha &amp; Aprakasha
        </button>
        <button type="button" className={`adv-tab${activeTab === "export" ? " active" : ""}`} onClick={() => setActiveTab("export")}>
          JSON Export &amp; AI Payload
        </button>
      </div>

      {/* TAB 1: PANCHANGAM, MUHURTHAS, PANCHADASHA & HORA */}
      {data && ap && p && activeTab === "panchangam" && (
        <>
          <div className="adv-suite-card">
            <h3 style={{ marginTop: 0 }}>Calendar Header</h3>
            <div className="adv-meta-grid">
              <div className="adv-meta-item"><div className="adv-meta-label">Saka Samvat</div><div className="adv-meta-value">{capitalize(p.sakaSamvat)}</div></div>
              <div className="adv-meta-item"><div className="adv-meta-label">Kali Year</div><div className="adv-meta-value">{p.kaliYear}</div></div>
              <div className="adv-meta-item"><div className="adv-meta-label">Ayana</div><div className="adv-meta-value">{capitalize(p.ayana)}</div></div>
              <div className="adv-meta-item"><div className="adv-meta-label">Ritu</div><div className="adv-meta-value">{capitalize(p.ritu)}</div></div>
              <div className="adv-meta-item"><div className="adv-meta-label">Surya Masa</div><div className="adv-meta-value">{capitalize(p.suryaMasa)}</div></div>
              <div className="adv-meta-item">
                <div className="adv-meta-label">Chandra Masa</div>
                <div className="adv-meta-value">
                  {capitalize(p.chandraMasa)}{" "}
                  {p.isAdhikaMasa && <span className="adv-badge adv-badge-warn">Adhika</span>}
                </div>
              </div>
              <div className="adv-meta-item"><div className="adv-meta-label">Sunrise</div><div className="adv-meta-value">{jdToLocalTimeString(p.sunrise, p.tzOffset)}</div></div>
              <div className="adv-meta-item"><div className="adv-meta-label">Sunset</div><div className="adv-meta-value">{jdToLocalTimeString(p.sunset, p.tzOffset)}</div></div>
              <div className="adv-meta-item"><div className="adv-meta-label">Moonrise</div><div className="adv-meta-value">{jdToLocalTimeString(p.moonrise, p.tzOffset)}</div></div>
              <div className="adv-meta-item"><div className="adv-meta-label">Moonset</div><div className="adv-meta-value">{jdToLocalTimeString(p.moonset, p.tzOffset)}</div></div>
              <div className="adv-meta-item"><div className="adv-meta-label">Dinamana</div><div className="adv-meta-value">{formatDaysDuration(p.dinamana)}</div></div>
              <div className="adv-meta-item"><div className="adv-meta-label">Ratrimana</div><div className="adv-meta-value">{formatDaysDuration(p.ratrimana)}</div></div>
            </div>
          </div>

          <div className="adv-grid-2">
            <div className="adv-suite-card adv-table-wrap">
              <h3 style={{ marginTop: 0 }}>Muhurtha Windows (7)</h3>
              <table className="adv-table">
                <thead><tr><th>Muhurtha</th><th>Start</th><th>End</th></tr></thead>
                <tbody>
                  {Object.entries(ap.muhurthas).map(([k, w]) => (
                    <tr key={k}>
                      <td><strong>{capitalize(k)}</strong></td>
                      <td>{jdToLocalTimeString(w.startTime, p.tzOffset)}</td>
                      <td>{jdToLocalTimeString(w.endTime, p.tzOffset)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="adv-suite-card adv-table-wrap">
              <h3 style={{ marginTop: 0 }}>Day Transitions</h3>
              <table className="adv-table">
                <thead><tr><th>Anga</th><th>Item</th><th>Ends At</th></tr></thead>
                <tbody>
                  {ap.tithiWithEndTimes.map((x, i) => (
                    <tr key={`t${i}`}><td>Tithi</td><td>{x.item.toUpperCase()}</td><td>{jdToLocalDateTimeString(x.endTime, p.tzOffset)}</td></tr>
                  ))}
                  {ap.nakshatraWithEndTimes.map((x, i) => (
                    <tr key={`n${i}`}><td>Nakshatra Pada</td><td>{x.item}</td><td>{jdToLocalDateTimeString(x.endTime, p.tzOffset)}</td></tr>
                  ))}
                  {ap.yogaWithEndTimes.map((x, i) => (
                    <tr key={`y${i}`}><td>Yoga</td><td>{capitalize(x.item)}</td><td>{jdToLocalDateTimeString(x.endTime, p.tzOffset)}</td></tr>
                  ))}
                  {ap.karanaWithEndTimes.map((x, i) => (
                    <tr key={`k${i}`}><td>Karana</td><td>{capitalize(x.item)}</td><td>{jdToLocalDateTimeString(x.endTime, p.tzOffset)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="adv-grid-2">
            <div className="adv-suite-card adv-table-wrap">
              <h3 style={{ marginTop: 0 }}>30 Panchadasha Muhurthas</h3>
              <table className="adv-table">
                <thead><tr><th>#</th><th>Lord</th><th>Start</th><th>End</th><th>Status</th></tr></thead>
                <tbody>
                  {ap.panchaDashaMuhurtha.map((m) => (
                    <tr key={m.index}>
                      <td>{m.index}</td>
                      <td>{capitalize(m.lord)}</td>
                      <td>{jdToLocalTimeString(m.startjd, p.tzOffset)}</td>
                      <td>{jdToLocalTimeString(m.endjd, p.tzOffset)}</td>
                      <td>
                        <span className={`adv-badge ${m.isInAuspicious ? "adv-badge-warn" : "adv-badge-ok"}`}>
                          {m.isInAuspicious ? "Inauspicious" : "Auspicious"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="adv-suite-card adv-table-wrap">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <h3 style={{ margin: 0 }}>24-Hour Hora Sequence</h3>
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" className={`adv-tab${horaMode === "equal" ? " active" : ""}`} onClick={() => setHoraMode("equal")}>Equal</button>
                  <button type="button" className={`adv-tab${horaMode === "unequal" ? " active" : ""}`} onClick={() => setHoraMode("unequal")}>Unequal</button>
                </div>
              </div>
              <table className="adv-table">
                <thead><tr><th>#</th><th>Lord</th><th>Start</th><th>End</th></tr></thead>
                <tbody>
                  {(horaMode === "equal" ? ap.equalHoraSequence : ap.unequalHoraSequence).map((h) => (
                    <tr key={h.index}>
                      <td>{h.index}</td>
                      <td><strong>{capitalize(h.lord)}</strong></td>
                      <td>{jdToLocalTimeString(h.startjd, p.tzOffset)}</td>
                      <td>{jdToLocalTimeString(h.endjd, p.tzOffset)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="adv-suite-card adv-table-wrap">
            <h3 style={{ marginTop: 0 }}>Ascendant (Lagna) Changes Across Day</h3>
            <table className="adv-table">
              <thead><tr><th>Lagna Rashi</th><th>Ends At</th></tr></thead>
              <tbody>
                {ap.ascendantChanges.map((a, i) => (
                  <tr key={i}>
                    <td><strong>{RASHI_DISPLAY[a.item] || capitalize(a.item)}</strong></td>
                    <td>{jdToLocalDateTimeString(a.endTime, p.tzOffset)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* TAB 2: 20-VARGA SUITE, VARGOTTAMA & FULL EPHEMERIS */}
      {data && d1 && activeTab === "vargas" && (
        <>
          <div className="adv-suite-card">
            <div className="adv-toggle-row">
              <strong>Chart Overlays:</strong>
              <label><input type="checkbox" checked={showOuter} onChange={(e) => setShowOuter(e.target.checked)} /> Outer Planets (Ur, Ne, Pl)</label>
              <label><input type="checkbox" checked={showUpagraha} onChange={(e) => setShowUpagraha(e.target.checked)} /> Upagrahas (9)</label>
              <label><input type="checkbox" checked={showAprakasha} onChange={(e) => setShowAprakasha(e.target.checked)} /> Aprakasha (5)</label>
            </div>
          </div>

          <div className="charts-flat-grid">
            {/* D1 Birth Chart — exact Jataka page design, size & colors */}
            {(() => {
              const d1Kundali = buildKundaliData(d1, showOuter, showUpagraha, showAprakasha);
              return (
                <div className="jataka-card chart-card-box">
                  <SouthIndianKundali
                    title="Birth Chart (D1)"
                    divisionLabel="D1"
                    centerTitle="Birth Chart"
                    rasiMap={d1Kundali.rasiMap}
                    ascendantRasiIndex={d1Kundali.ascendantRasiIndex}
                    showDegrees={false}
                    getPlanetShortName={getSuitePlanetShortName}
                    getPlanetName={getSuitePlanetName}
                  />
                </div>
              );
            })()}

            {/* Switchable 20-Varga Chart with Gear Button (D9 default) */}
            {(() => {
              const activeChart = data.chakra[selectedVarga] || d1;
              const activeOption =
                VARGA_DROPDOWN_OPTIONS.find((o) => o.key === selectedVarga) ||
                VARGA_DROPDOWN_OPTIONS[0];
              const vargaKundali = buildKundaliData(
                activeChart,
                showOuter,
                showUpagraha,
                showAprakasha,
              );
              return (
                <div className="jataka-card chart-card-box">
                  <SouthIndianKundali
                    title={`${activeOption.name} Chart (${activeOption.code})`}
                    divisionLabel={activeOption.code}
                    centerTitle={activeOption.name}
                    rasiMap={vargaKundali.rasiMap}
                    ascendantRasiIndex={vargaKundali.ascendantRasiIndex}
                    showDegrees={false}
                    dropdownOptions={VARGA_DROPDOWN_OPTIONS}
                    selectedDropdownKey={selectedVarga}
                    onSelectDropdownOption={(key) => setSelectedVarga(String(key))}
                    gearTitle="Select Divisional Chart"
                    getPlanetShortName={getSuitePlanetShortName}
                    getPlanetName={getSuitePlanetName}
                  />
                </div>
              );
            })()}
          </div>

          <div className="adv-suite-card adv-table-wrap">
            <h3 style={{ marginTop: 0 }}>Vargottama / Multi-Varga Alignment Summary</h3>
            <table className="adv-table">
              <thead><tr><th>Body</th><th>D1 Rashi</th><th>Matching Vargas</th><th>List</th></tr></thead>
              <tbody>
                {vargottama.map((row) => (
                  <tr key={row.body}>
                    <td><strong>{capitalize(row.body)}</strong></td>
                    <td>{RASHI_DISPLAY[row.rashi] || row.rashi}</td>
                    <td>
                      <span className={`adv-badge ${row.matchedVargas.includes("d9") ? "adv-badge-ok" : "adv-badge-info"}`}>
                        {row.matchCount} / 20 {row.matchedVargas.includes("d9") ? "• D9 Vargottama" : ""}
                      </span>
                    </td>
                    <td style={{ whiteSpace: "normal" }}>{row.matchedVargas.map((v) => v.toUpperCase()).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="adv-suite-card adv-table-wrap">
            <h3 style={{ marginTop: 0 }}>Full 6-Component Ephemeris (D1)</h3>
            <table className="adv-table">
              <thead>
                <tr>
                  <th>Body</th><th>Rashi</th><th>Deg</th><th>Lon</th><th>Lat</th><th>Dist (AU)</th>
                  <th>Lon Speed</th><th>Lat Speed</th><th>Dist Speed</th><th>Motion</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries({
                  ...d1.grahaPositions,
                  ...d1.chayaGrahaPositions,
                  ...d1.extendedGrahaPositions,
                }).map(([name, pos]) => (
                  <tr key={name}>
                    <td><strong>{capitalize(name)}</strong></td>
                    <td>{RASHI_DISPLAY[d1.displayableToRashi[name]] || d1.displayableToRashi[name]}</td>
                    <td>{formatDegMin(pos.longitude)}</td>
                    <td>{pos.longitude.toFixed(4)}°</td>
                    <td>{pos.latitude.toFixed(4)}°</td>
                    <td>{pos.distance.toFixed(5)}</td>
                    <td>{pos.longitudeSpeed.toFixed(5)}</td>
                    <td>{pos.latitudeSpeed.toFixed(6)}</td>
                    <td>{pos.distanceSpeed.toFixed(6)}</td>
                    <td>
                      {pos.longitudeSpeed < 0
                        ? <span className="adv-badge adv-badge-warn">Retrograde</span>
                        : <span className="adv-badge adv-badge-ok">Direct</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* TAB 3: UPAGRAHAS & APRAKASHA GRAHAS */}
      {data && d1 && activeTab === "upagrahas" && (
        <>
          <div className="adv-grid-2">
            <div className="adv-suite-card adv-table-wrap">
              <h3 style={{ marginTop: 0 }}>9 Upagrahas (Sub-Planets)</h3>
              <table className="adv-table">
                <thead><tr><th>Upagraha</th><th>Rashi</th><th>Degree</th><th>House</th></tr></thead>
                <tbody>
                  {Object.entries(d1.upagrahaPositions).map(([name, pos]) => {
                    const r = d1.displayableToRashi[name];
                    return (
                      <tr key={name}>
                        <td><strong>{capitalize(name)}</strong></td>
                        <td>{RASHI_DISPLAY[r] || r}</td>
                        <td>{formatDegMin(pos.longitude)}</td>
                        <td>{capitalize(d1.rashiToCusp[r] || "—")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="adv-suite-card adv-table-wrap">
              <h3 style={{ marginTop: 0 }}>5 Aprakasha Grahas (Shadow Points)</h3>
              <table className="adv-table">
                <thead><tr><th>Aprakasha</th><th>Rashi</th><th>Degree</th><th>House</th></tr></thead>
                <tbody>
                  {Object.entries(d1.aprakashaGrahaPositions).map(([name, pos]) => {
                    const r = d1.displayableToRashi[name];
                    return (
                      <tr key={name}>
                        <td><strong>{capitalize(name)}</strong></td>
                        <td>{RASHI_DISPLAY[r] || r}</td>
                        <td>{formatDegMin(pos.longitude)}</td>
                        <td>{capitalize(d1.rashiToCusp[r] || "—")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="adv-suite-card">
            <h3 style={{ marginTop: 0 }}>Sensitivity &amp; Birth Time Rectification Highlights</h3>
            <div className="adv-meta-grid">
              <div className="adv-meta-item">
                <div className="adv-meta-label">Gulika</div>
                <div className="adv-meta-value">
                  {RASHI_DISPLAY[d1.displayableToRashi.gulika]} {formatDegMin(d1.upagrahaPositions.gulika.longitude)}
                </div>
              </div>
              <div className="adv-meta-item">
                <div className="adv-meta-label">Maandi</div>
                <div className="adv-meta-value">
                  {RASHI_DISPLAY[d1.displayableToRashi.maandi]} {formatDegMin(d1.upagrahaPositions.maandi.longitude)}
                </div>
              </div>
              <div className="adv-meta-item">
                <div className="adv-meta-label">Praanapada (BTR)</div>
                <div className="adv-meta-value">
                  {RASHI_DISPLAY[d1.displayableToRashi.praanapada]} {formatDegMin(d1.upagrahaPositions.praanapada.longitude)}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* TAB 4: ONE-CLICK JSON EXPORT & AI PAYLOAD */}
      {data && activeTab === "export" && (
        <>
          <div className="adv-suite-card adv-ai-card">
            <div className="adv-ai-header">
              <div>
                <h3 style={{ margin: 0 }}>Compact AI Prompt Export</h3>
                <p className="adv-suite-subtitle">
                  Customize language, depth, focus topics, sections &amp; copy directly into ChatGPT / Gemini / Claude
                </p>
              </div>
              <div className="adv-ai-modes">
                <button
                  type="button"
                  className={`adv-tab${aiMode === "jataka" ? " active" : ""}`}
                  onClick={() => handleModeChange("jataka")}
                >
                  Jataka
                </button>
                <button
                  type="button"
                  className={`adv-tab${aiMode === "match" ? " active" : ""}`}
                  onClick={() => handleModeChange("match")}
                >
                  Match
                </button>
                <button
                  type="button"
                  className={`adv-tab${aiMode === "muhurtha" ? " active" : ""}`}
                  onClick={() => handleModeChange("muhurtha")}
                >
                  Muhurtha
                </button>
              </div>
            </div>

            <div className="adv-ai-controls-grid">
              <div className="adv-field">
                <label>Response Language &amp; Tone</label>
                <select
                  value={aiLanguage}
                  onChange={(e) => setAiLanguage(e.target.value as SuiteAiPromptLanguage)}
                >
                  <option value="en">English (Classical)</option>
                  <option value="te">తెలుగు (Telugu)</option>
                  <option value="kn">ಕನ್ನಡ (Kannada)</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="simple">Simple Layman English</option>
                </select>
              </div>

              <div className="adv-field">
                <label>Detail Level</label>
                <select
                  value={aiDetail}
                  onChange={(e) => setAiDetail(e.target.value as SuiteAiPromptDetail)}
                >
                  <option value="short">Short (Fast, low tokens)</option>
                  <option value="standard">Standard (Balanced)</option>
                  <option value="deep">Deep (All 20 Vargas + Ephemeris)</option>
                </select>
              </div>

              {aiMode === "match" && (
                <div className="adv-field">
                  <label>Person 2 (Saved Profile)</label>
                  <select
                    value={partnerProfileId}
                    onChange={(e) => setPartnerProfileId(e.target.value)}
                  >
                    <option value="">— Single person (no partner) —</option>
                    {savedProfiles.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.name} ({pr.date})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="adv-ai-subsection">
              <span className="adv-ai-label">Focus Topics (optional):</span>
              <div className="adv-ai-chip-row">
                {AI_FOCUS_PRESETS[aiMode].map((topic) => {
                  const active = aiFocus.includes(topic);
                  return (
                    <button
                      key={topic}
                      type="button"
                      className={`adv-chip-btn${active ? " active" : ""}`}
                      onClick={() => toggleAiFocus(topic)}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="adv-toggle-row adv-ai-subsection">
              <span className="adv-ai-label">Include Sections:</span>
              {aiMode !== "muhurtha" && (
                <>
                  <label>
                    <input
                      type="checkbox"
                      checked={aiSections.vargas}
                      onChange={(e) => setAiSections((s) => ({ ...s, vargas: e.target.checked }))}
                    />
                    Vargas
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={aiSections.vargottama}
                      onChange={(e) => setAiSections((s) => ({ ...s, vargottama: e.target.checked }))}
                    />
                    Vargottama
                  </label>
                </>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={aiSections.upagrahas}
                  onChange={(e) => setAiSections((s) => ({ ...s, upagrahas: e.target.checked }))}
                />
                Upagrahas
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={aiSections.ephemeris}
                  onChange={(e) => setAiSections((s) => ({ ...s, ephemeris: e.target.checked }))}
                />
                Ephemeris (Lat/Dist/Speed)
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={aiSections.outerPlanets}
                  onChange={(e) => setAiSections((s) => ({ ...s, outerPlanets: e.target.checked }))}
                />
                Outer Planets (Ur/Ne/Pl)
              </label>
            </div>

            <div className="adv-field adv-ai-subsection">
              <label>Custom Question (optional)</label>
              <textarea
                rows={2}
                className="adv-ai-textarea"
                placeholder="e.g., When is the best period for a job change? Or compare D9 & D10 strengths..."
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
              />
            </div>

            <div className="adv-ai-actions">
              <span className="adv-badge adv-badge-info">
                {aiStats.chars.toLocaleString()} chars • {aiStats.words.toLocaleString()} words • ~{aiStats.approxTokens.toLocaleString()} tokens
              </span>
              <div className="adv-ai-btn-group">
                <button type="button" className="adv-btn adv-btn-primary" onClick={handleCopyAiPrompt}>
                  {copiedAi ? <Check size={14} /> : <Copy size={14} />} {copiedAi ? "Copied!" : "Copy AI Prompt"}
                </button>
                <button type="button" className="adv-btn" onClick={handleDownloadAiMd}>
                  <FileText size={14} /> Download .md
                </button>
                <button
                  type="button"
                  className="adv-btn adv-ai-brand adv-ai-chatgpt"
                  onClick={() => handleCopyAndOpenAi("ChatGPT", "https://chatgpt.com/")}
                  title="Copies prompt to clipboard and opens ChatGPT"
                >
                  <ExternalLink size={14} /> {openedAiTarget === "ChatGPT" ? "Copied & Opened!" : "ChatGPT"}
                </button>
                <button
                  type="button"
                  className="adv-btn adv-ai-brand adv-ai-gemini"
                  onClick={() => handleCopyAndOpenAi("Gemini", "https://gemini.google.com/")}
                  title="Copies prompt to clipboard and opens Gemini"
                >
                  <ExternalLink size={14} /> {openedAiTarget === "Gemini" ? "Copied & Opened!" : "Gemini"}
                </button>
                <button
                  type="button"
                  className="adv-btn adv-ai-brand adv-ai-claude"
                  onClick={() => handleCopyAndOpenAi("Claude", "https://claude.ai/")}
                  title="Copies prompt to clipboard and opens Claude"
                >
                  <ExternalLink size={14} /> {openedAiTarget === "Claude" ? "Copied & Opened!" : "Claude"}
                </button>
                <button
                  type="button"
                  className="adv-btn adv-ai-brand adv-ai-notebooklm"
                  onClick={() => handleCopyAndOpenAi("NotebookLM", "https://notebooklm.google.com/")}
                  title="Copies prompt to clipboard and opens NotebookLM (great for combining with books & JSON)"
                >
                  <ExternalLink size={14} /> {openedAiTarget === "NotebookLM" ? "Copied & Opened!" : "NotebookLM"}
                </button>
              </div>
            </div>

            <pre className="adv-json-preview">{aiPromptText}</pre>
          </div>

          <div className="adv-suite-card">
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0 }}>Complete Horoscope JSON Payload</h3>
                <p className="adv-suite-subtitle">
                  20 Vargas • 26 Bodies per chart • Full Advanced Panchanga • Muhurthas &amp; Horas
                </p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="adv-btn" onClick={handleCopyJson}>
                  {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied!" : "Copy JSON"}
                </button>
              </div>
            </div>
            <pre className="adv-json-preview">
              {JSON.stringify(data, null, 2).slice(0, 6000)}
              {"\n... (truncated preview — click Export JSON above for full payload)"}
            </pre>
          </div>
        </>
      )}

      <MapLocationModal
        isOpen={isMapModalOpen}
        onClose={() => setIsMapModalOpen(false)}
        onSelectCity={handleCitySelectFromMap}
        currentCity={currentCity}
      />

      <AdvancedJatakaHelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </div>
  );
}
