import { useMemo, useState } from "react";
import { CITIES, cityByKey, getAllCities, type City } from "../engine/cities";
import { computeHouses, computePanchang, computePlanets, type PanchangSnapshot } from "../engine/panchangam";
import { localToUtc, rashiIndex, RASHIS } from "../lib/format";
import { readAppSettings, type AppSettings } from "../lib/settings";
import { NAKSHATRAS, PADAS, calculatePersonBala, type BalaPerson, type PersonBalaResult } from "../lib/bala";
import { readEclipseEvents } from "../lib/eclipseCatalog";
import MapLocationModal from "./MapLocationModal";
import { BUILD_INFO } from "../lib/buildInfo";
import {
  AYANAMSHA_MODE,
  calculateMuhurthaDoshas,
  calculateVarjyamWindows,
  findSankrantiWindow,
  evaluatePanchangaShuddhi,
  type ActiveDosha,
} from "../lib/doshas";

export type EventType = "marriage" | "gruhapravesha" | "upanayana" | "vahana" | "business" | "general";
export type TimeWindowOption = "morning" | "daytime" | "fullday";

interface EventRule {
  id: EventType;
  title: string;
  teluguTitle: string;
  description: string;
  disallowCombustion: boolean;
  disallowSankranti: boolean;
  checkSolarSign?: (sunSign: number) => boolean;
}

const EVENT_RULES: Record<EventType, EventRule> = {
  marriage: {
    id: "marriage",
    title: "Marriage (Vivaha)",
    teluguTitle: "Vivaha Muhurtha",
    description: "Jupiter/Venus combustion, Solar Sankranti, Panchanga Ashuddhi, and Eclipse doshas prohibited. Bride & Groom Tarabala and Chandrabala essential.",
    disallowCombustion: true,
    disallowSankranti: true,
  },
  gruhapravesha: {
    id: "gruhapravesha",
    title: "House Warming (Grihapravesha)",
    teluguTitle: "Grihapravesha Muhurtha",
    description: "Sun transit in fixed or dual signs auspicious. Jupiter/Venus combustion prohibited. Karta Tarabala essential.",
    disallowCombustion: true,
    disallowSankranti: true,
    checkSolarSign: (sign) => [1, 2, 4, 5, 7, 8, 10, 11].includes(sign),
  },
  upanayana: {
    id: "upanayana",
    title: "Sacred Thread (Upanayana)",
    teluguTitle: "Upanayana Muhurtha",
    description: "Uttaranyana period (Makara to Mithuna) preferred. Vatu Tarabala and non-combust benefic days essential.",
    disallowCombustion: true,
    disallowSankranti: true,
    checkSolarSign: (sign) => sign >= 9 || sign <= 2,
  },
  vahana: {
    id: "vahana",
    title: "Vehicle Purchase (Vahana)",
    teluguTitle: "Vehicle Purchase Muhurtha",
    description: "Movable and auspicious constellations, Panchanga Shuddhi, Karta Tarabala, and avoidance of Rahu Kalam / Durmuhurtha.",
    disallowCombustion: false,
    disallowSankranti: true,
  },
  business: {
    id: "business",
    title: "Business Opening (Vyapara)",
    teluguTitle: "Business Opening Muhurtha",
    description: "Fixed or auspicious constellations, Wednesday/Thursday/Friday, Panchanga Shuddhi, and Karta Tarabala.",
    disallowCombustion: false,
    disallowSankranti: true,
  },
  general: {
    id: "general",
    title: "General Auspicious (Sarva Shubha)",
    teluguTitle: "General Auspicious Muhurtha",
    description: "Evaluated according to Panchanga Shuddhi (Tithi, Vara, Nakshatra, Yoga, Karana) and active 17 Muhurtha Doshas configured in Settings.",
    disallowCombustion: false,
    disallowSankranti: true,
  },
};

export interface LagnaSlot {
  sign: number;
  nameEn: string;
  nameTe: string;
  startMs: number;
  endMs: number;
  midMs: number;
  timeStr24: string;
  spanLabel: string;
  activeDoshas: ActiveDosha[];
  isShuddha: boolean;
}

interface CandidateResult {
  date: string;
  panchang: PanchangSnapshot;
  masa: string;
  combustion: string;
  weekdayName: string;
  weekdayIndex: number;
  shuddhi: ReturnType<typeof evaluatePanchangaShuddhi>;
  lagnasInWindow: LagnaSlot[];
  shuddhaLagnas: LagnaSlot[];
  isStrictlyAuspicious: boolean;
  balaValues?: [PersonBalaResult | null, PersonBalaResult | null];
}

interface MuhurthaFinderPageProps {
  onBack: () => void;
  onSelectDate: (date: string, cityKey: string, selectedTime?: string) => void;
  calculateMasa: (panchang: PanchangSnapshot) => { name: string; month: string; isAdhika: boolean };
  balaPeople: [BalaPerson, BalaPerson];
  onBalaPeopleChange: (people: [BalaPerson, BalaPerson]) => void;
}

function formatClockShort(ms: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleTimeString();
  }
}

function formatTime24(ms: number, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(new Date(ms));
    const h = parts.find((p) => p.type === "hour")?.value ?? "10";
    const m = parts.find((p) => p.type === "minute")?.value ?? "00";
    return `${h}:${m}`;
  } catch {
    return "10:00";
  }
}

function dateLabel(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day)));
}

export default function MuhurthaFinderPage({
  onBack,
  onSelectDate,
  calculateMasa,
  balaPeople,
  onBalaPeopleChange,
}: MuhurthaFinderPageProps) {
  const [settings, setSettings] = useState<AppSettings>(readAppSettings);
  const [cityKey, setCityKey] = useState(settings.defaultCityKey);
  const [showMapModal, setShowMapModal] = useState(false);
  const [allCities, setAllCities] = useState<City[]>(getAllCities);
  const city = cityByKey(cityKey);

  const today = new Date().toISOString().slice(0, 10);
  const futureDate = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(futureDate(30));
  const [eventType, setEventType] = useState<EventType>("general");
  const [enableSecondPerson, setEnableSecondPerson] = useState<boolean>(() => Boolean(balaPeople[1]?.nakshatra));
  const [timeWindow, setTimeWindow] = useState<TimeWindowOption>("morning");
  const [filterMode, setFilterMode] = useState<"shuddha_only" | "panchanga_shuddhi" | "all">("shuddha_only");
  const [candidates, setCandidates] = useState<CandidateResult[]>([]);
  const [selectedDateStr, setSelectedDateStr] = useState<string>("");
  const [isScanning, setIsScanning] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [showPersonBala, setShowPersonBala] = useState(false);

  const eclipseEvents = useMemo(() => readEclipseEvents(), []);

  const runScanner = () => {
    setIsScanning(true);
    setStatusMessage("Scanning dates and evaluating Lagnas for Shuddhi...");

    setTimeout(() => {
      try {
        const currentSettings = readAppSettings();
        setSettings(currentSettings);

        const results: CandidateResult[] = [];
        const start = new Date(`${fromDate}T00:00:00Z`);
        const end = new Date(`${toDate}T00:00:00Z`);
        const rule = EVENT_RULES[eventType];

        const daysCount = Math.round((end.getTime() - start.getTime()) / (86400 * 1000)) + 1;
        if (daysCount < 1 || daysCount > 180) {
          setStatusMessage("Please select a date range between 1 and 180 days.");
          setIsScanning(false);
          return;
        }

        const current = new Date(start);
        while (current <= end) {
          const isoDate = current.toISOString().slice(0, 10);
          const [year, month, day] = isoDate.split("-").map(Number);

          // 1. Panchanga at Sunrise
          const panchang = computePanchang(year, month, day, city.latitude, city.longitude, city.altitude, AYANAMSHA_MODE);
          const masaObj = calculateMasa(panchang);
          const masaName = masaObj.name;

          const weekdayIndex = current.getUTCDay();
          const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
          const weekdayName = weekdayNames[weekdayIndex];

          // 2. Panchanga Shuddhi check based strictly on Settings > Panchanga
          const shuddhi = evaluatePanchangaShuddhi(panchang, masaName, weekdayIndex, currentSettings);

          // 3. Determine the Time Window for Lagna Scanning
          let windowStartMs = panchang.sunrise;
          let windowEndMs = panchang.sunset;

          if (timeWindow === "morning") {
            const cutoff13 = localToUtc(isoDate, "13:00", city.timeZone).epochMs;
            windowEndMs = Math.max(windowStartMs + 60 * 60_000, cutoff13);
          } else if (timeWindow === "daytime") {
            windowEndMs = panchang.sunset;
          } else if (timeWindow === "fullday") {
            windowEndMs = panchang.sunrise + 86_400_000;
          }

          // 4. Scan Lagnas in this time window (sampling every 6 minutes)
          const stepMs = 6 * 60_000;
          let prevSign = -1;
          let currentLagnaStart = windowStartMs;
          const rawSegments: { sign: number; startMs: number; endMs: number }[] = [];

          for (let t = windowStartMs; t <= windowEndMs; t += stepMs) {
            const jd = t / 86_400_000 + 2440587.5;
            const asc = computeHouses(jd, city.latitude, city.longitude, "P", AYANAMSHA_MODE).ascendant;
            const sign = rashiIndex(asc);
            if (prevSign === -1) {
              prevSign = sign;
              currentLagnaStart = t;
            } else if (sign !== prevSign) {
              rawSegments.push({ sign: prevSign, startMs: currentLagnaStart, endMs: t });
              prevSign = sign;
              currentLagnaStart = t;
            }
          }
          if (prevSign !== -1) {
            rawSegments.push({ sign: prevSign, startMs: currentLagnaStart, endMs: windowEndMs });
          }

          // 5. Evaluate each Lagna slot for all active 17 doshas
          const lagnasInWindow: LagnaSlot[] = [];

          for (const seg of rawSegments) {
            const midMs = (seg.startMs + seg.endMs) / 2;
            const midJd = midMs / 86_400_000 + 2440587.5;
            const midPlanets = computePlanets(midJd, AYANAMSHA_MODE);
            const midHouses = computeHouses(midJd, city.latitude, city.longitude, "P", AYANAMSHA_MODE);
            const midAsc = midHouses.ascendant;
            const lagnaSign = rashiIndex(midAsc);

            const moon = midPlanets.find((p) => p.name === "Moon");
            const sun = midPlanets.find((p) => p.name === "Sun");
            const varjyamWindows = moon ? calculateVarjyamWindows(midJd, midMs, moon.longitude) : [];
            const sankrantiWindow = sun ? findSankrantiWindow(midJd, midMs, sun.longitude) : null;

            // Calculate all 17 doshas at this Lagna midpoint
            const allDoshas = calculateMuhurthaDoshas(
              midPlanets,
              midAsc,
              isoDate,
              midMs,
              panchang.sunrise,
              panchang.sunset,
              panchang.muhurats,
              varjyamWindows,
              sankrantiWindow,
              null,
              city.timeZone,
              city.key,
              eclipseEvents,
            );

            // Filter by user's checked conditions in Settings > Muhurtha
            const activeDoshas = allDoshas.filter((d) => currentSettings.muhurtha[d.key]);
            const isShuddha = activeDoshas.length === 0;

            lagnasInWindow.push({
              sign: lagnaSign,
              nameEn: RASHIS[lagnaSign].english,
              nameTe: RASHIS[lagnaSign].telugu,
              startMs: seg.startMs,
              endMs: seg.endMs,
              midMs,
              timeStr24: formatTime24(midMs, city.timeZone),
              spanLabel: `${formatClockShort(seg.startMs, city.timeZone)} – ${formatClockShort(seg.endMs, city.timeZone)}`,
              activeDoshas,
              isShuddha,
            });
          }

          const shuddhaLagnas = lagnasInWindow.filter((l) => l.isShuddha);

          // Combustion & Solar sign checks
          const midDayPlanets = computePlanets((windowStartMs + windowEndMs) / 2 / 86_400_000 + 2440587.5, AYANAMSHA_MODE);
          const combustBenefics = midDayPlanets.filter((p) => ["Jupiter", "Venus"].includes(p.name) && p.isCombust);
          const combustion = combustBenefics.length ? combustBenefics.map((p) => `${p.name} Combust`).join(", ") : "—";
          const sun = midDayPlanets.find((p) => p.name === "Sun");
          const sunSign = sun ? Math.floor((((sun.longitude % 360) + 360) % 360) / 30) : 0;
          const eventSolarSignOk = !rule.checkSolarSign || rule.checkSolarSign(sunSign);
          const eventCombustionOk = !rule.disallowCombustion || combustion === "—";

          // Person Bala: Evaluate 1st Person, and only evaluate 2nd Person if enableSecondPerson is checked!
          let balaValues: [PersonBalaResult | null, PersonBalaResult | null] | undefined;
          let balaOk = true;
          const hasBala1 = Boolean(balaPeople[0].nakshatra && balaPeople[0].pada);
          const hasBala2 = Boolean(enableSecondPerson && balaPeople[1]?.nakshatra && balaPeople[1]?.pada);

          if (hasBala1 || hasBala2) {
            const moon = midDayPlanets.find((p) => p.name === "Moon");
            const moonSign = rashiIndex(moon?.longitude ?? 0);
            const b1 = hasBala1 ? calculatePersonBala(balaPeople[0], panchang.nakshatra.index, moonSign) : null;
            const b2 = hasBala2 ? calculatePersonBala(balaPeople[1], panchang.nakshatra.index, moonSign) : null;
            balaValues = [b1, b2];

            if (b1 && (!b1.taraGood || !b1.chandraGood)) balaOk = false;
            if (hasBala2 && b2 && (!b2.taraGood || !b2.chandraGood)) balaOk = false;
          }

          const isStrictlyAuspicious =
            shuddhi.isAllGood &&
            shuddhaLagnas.length > 0 &&
            eventSolarSignOk &&
            eventCombustionOk &&
            balaOk;

          results.push({
            date: isoDate,
            panchang,
            masa: masaName,
            combustion,
            weekdayName,
            weekdayIndex,
            shuddhi,
            lagnasInWindow,
            shuddhaLagnas,
            isStrictlyAuspicious,
            balaValues,
          });

          current.setUTCDate(current.getUTCDate() + 1);
        }

        setCandidates(results);
        const strictlyGood = results.filter((r) => r.isStrictlyAuspicious);
        const firstGood = strictlyGood[0] ?? results[0];
        if (firstGood) setSelectedDateStr(firstGood.date);

        setStatusMessage(
          `Scanned ${results.length} days: Found ${strictlyGood.length} days with 100% Panchanga Shuddhi & Shuddha Lagnas in chosen window.`
        );
      } catch (err) {
        setStatusMessage(err instanceof Error ? `Error scanning: ${err.message}` : "Failed to scan dates.");
      } finally {
        setIsScanning(false);
      }
    }, 50);
  };

  const filteredCandidates = candidates.filter((item) => {
    if (filterMode === "shuddha_only") return item.isStrictlyAuspicious;
    if (filterMode === "panchanga_shuddhi") return item.shuddhi.isAllGood && (item.combustion === "—" || !item.combustion);
    return true;
  });

  const selectedCandidate = filteredCandidates.find((c) => c.date === selectedDateStr) ?? filteredCandidates[0];

  const exportCsv = () => {
    if (!filteredCandidates.length) return;
    const headers = [
      "Date",
      "Weekday",
      "Panchanga Shuddhi",
      "Shuddha Lagnas Count",
      "Shuddha Lagnas Details",
      "Maasa",
      "Paksha-Tithi",
      "Nakshatra",
      "Yoga",
      "Karana",
      "Combustion",
      ...(balaPeople[0].nakshatra ? ["1st Tarabala", "1st Chandrabala"] : []),
      ...(enableSecondPerson && balaPeople[1]?.nakshatra ? ["2nd Tarabala", "2nd Chandrabala"] : []),
    ];
    const lines = [
      headers.join(","),
      ...filteredCandidates.map((c) => {
        const pakshaTithi = `${c.panchang.tithi.index <= 15 ? "Shukla" : "Krishna"} ${c.panchang.tithi.name}`;
        return [
          `"${c.date}"`,
          `"${c.weekdayName}"`,
          `"${c.shuddhi.isAllGood ? "SHUDDHI PASS" : "PROHIBITED ANGA"}"`,
          c.shuddhaLagnas.length,
          `"${c.shuddhaLagnas.map((l) => `${l.nameEn} (${l.spanLabel})`).join(" | ")}"`,
          `"${c.masa}"`,
          `"${pakshaTithi}"`,
          `"${c.panchang.nakshatra.name}"`,
          `"${c.panchang.yoga.name}"`,
          `"${c.panchang.karana.name}"`,
          `"${c.combustion}"`,
          ...(balaPeople[0].nakshatra ? [`"${c.balaValues?.[0]?.taraName ?? ""}"`, `"${c.balaValues?.[0]?.chandraNumber ?? ""}"`] : []),
          ...(enableSecondPerson && balaPeople[1]?.nakshatra ? [`"${c.balaValues?.[1]?.taraName ?? ""}"`, `"${c.balaValues?.[1]?.chandraNumber ?? ""}"`] : []),
        ].join(",");
      }),
    ];

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `muhurtha-lagna-scan-${eventType}-${timeWindow}-${fromDate}-to-${toDate}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="panel muhurtha-shell">
      <div className="page-header muhurtha-page-header">
        <div className="muhurtha-title-actions">
          <div className="muhurtha-title" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <img src="./logo.png" alt="e-Muhurtha" style={{ height: "42px", width: "42px", borderRadius: "8px", objectFit: "contain" }} />
            <div>
              <span className="eyebrow">Interactive Master-Detail Scan</span>
              <h1>🔍 Muhurtha Finder</h1>
            </div>
          </div>
          <button className="panchanga-nav-button" type="button" onClick={onBack}>
            ← Back to Dashboard
          </button>
        </div>
      </div>

      {/* Control Box */}
      <div style={{ display: "grid", gap: "16px", marginBottom: "20px" }}>
        <div className="section-block finder-controls-container" style={{ padding: "18px 22px" }}>
          <div className="finder-controls-row" style={{ display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "center", marginBottom: "16px" }}>
            <label className="finder-form-field finder-field-event" style={{ display: "flex", flexDirection: "column", gap: "6px", fontWeight: 600 }}>
              <span style={{ color: "var(--gold)" }}>Event Type:</span>
              <select
                value={eventType}
                style={{
                  minHeight: "38px",
                  padding: "6px 12px",
                  borderRadius: "8px",
                  background: "var(--bg-2)",
                  color: "var(--text)",
                  border: "1px solid var(--border)",
                  font: "inherit",
                }}
                onChange={(e) => {
                  const nextType = e.target.value as EventType;
                  setEventType(nextType);
                  if (nextType === "marriage") {
                    setEnableSecondPerson(true);
                  }
                }}
              >
                {Object.values(EVENT_RULES).map((rule) => (
                  <option key={rule.id} value={rule.id}>
                    {rule.title}
                  </option>
                ))}
              </select>
            </label>

            {/* Time Window Dropdown */}
            <label className="finder-form-field finder-field-window" style={{ display: "flex", flexDirection: "column", gap: "6px", fontWeight: 600 }}>
              <span style={{ color: "var(--gold)" }}>Time Window:</span>
              <select
                value={timeWindow}
                style={{
                  minHeight: "38px",
                  padding: "6px 12px",
                  borderRadius: "8px",
                  background: "var(--bg-2)",
                  color: "var(--text)",
                  border: "1px solid var(--border)",
                  font: "inherit",
                }}
                onChange={(e) => setTimeWindow(e.target.value as TimeWindowOption)}
              >
                <option value="morning">☀️ Morning Window (Sunrise – 13:00 / Best for Samskaras)</option>
                <option value="daytime">🌤️ Daytime Window (Sunrise – Sunset)</option>
                <option value="fullday">🌙 Full Day (24 Hours)</option>
              </select>
            </label>

            <label className="finder-form-field finder-field-from" style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ color: "var(--muted)", fontSize: "12px" }}>From Date:</span>
              <input
                type="date"
                value={fromDate}
                style={{ minHeight: "38px", padding: "6px 10px", borderRadius: "8px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", font: "inherit" }}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </label>

            <label className="finder-form-field finder-field-to" style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ color: "var(--muted)", fontSize: "12px" }}>To Date:</span>
              <input
                type="date"
                value={toDate}
                style={{ minHeight: "38px", padding: "6px 10px", borderRadius: "8px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", font: "inherit" }}
                onChange={(e) => setToDate(e.target.value)}
              />
            </label>

            <label className="finder-form-field finder-field-city" style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "var(--muted)", fontSize: "12px" }}>
                <span>City / Location:</span>
                <button
                  type="button"
                  onClick={() => setShowMapModal(true)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--gold)",
                    cursor: "pointer",
                    fontSize: "11px",
                    fontWeight: 700,
                  }}
                  title="Search place worldwide"
                >
                  🔍 Search Place
                </button>
              </span>
              <select
                value={cityKey}
                style={{ minHeight: "38px", padding: "6px 10px", borderRadius: "8px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", font: "inherit" }}
                onChange={(e) => {
                  if (e.target.value === "__open_map__") {
                    setShowMapModal(true);
                  } else {
                    setCityKey(e.target.value);
                  }
                }}
              >
                <optgroup label="Default Cities">
                  {CITIES.map((c) => (
                    <option key={c.key} value={c.key}>{c.name}</option>
                  ))}
                </optgroup>
                {allCities.filter((c) => c.isCustom).length > 0 && (
                  <optgroup label="Custom Places">
                    {allCities.filter((c) => c.isCustom).map((c) => (
                      <option key={c.key} value={c.key}>📍 {c.name}</option>
                    ))}
                  </optgroup>
                )}
                <option value="__open_map__">🔍 + Search Place...</option>
              </select>
            </label>

            <div className="finder-actions-row" style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "16px", width: "100%" }}>
              <button
                type="button"
                className="panchanga-table-action"
                style={{
                  padding: "10px 22px",
                  background: "var(--gold)",
                  color: "#000",
                  fontWeight: 700,
                  borderRadius: "8px",
                  cursor: "pointer",
                }}
                disabled={isScanning}
                onClick={runScanner}
              >
                {isScanning ? "Scanning..." : "✨ Scan Auspicious Lagnas"}
              </button>

              <button
                type="button"
                className="panchanga-table-action"
                style={{ padding: "10px 14px", borderRadius: "8px" }}
                onClick={() => setShowPersonBala((v) => !v)}
              >
                👥 {showPersonBala ? "Hide Bala Setup" : "Filter by Tarabala"}
              </button>
            </div>
          </div>

          {/* Bala Persons Selector */}
          {showPersonBala && (
            <div style={{ marginTop: "16px", padding: "14px", background: "rgba(255,255,255,0.03)", borderRadius: "8px", border: "1px dashed var(--border)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
                <h3 style={{ fontSize: "13px", margin: 0, color: "var(--gold)" }}>
                  Personal Tarabala &amp; Chandrabala Setup:
                </h3>

                <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "12px", color: "var(--gold)" }}>
                  <input
                    type="checkbox"
                    checked={enableSecondPerson}
                    onChange={(e) => setEnableSecondPerson(e.target.checked)}
                  />
                  <span>Include 2nd Person (for Marriage Muhurtha)</span>
                </label>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "18px" }}>
                {/* Person 1 (Always available) */}
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <span style={{ fontSize: "12px", color: "var(--muted)", fontWeight: 600 }}>
                    {enableSecondPerson ? "1st Person (Bride / Karta):" : "Karta / 1st Person:"}
                  </span>
                  <select
                    value={balaPeople[0].nakshatra}
                    style={{ padding: "4px 8px", borderRadius: "6px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", fontSize: "12px" }}
                    onChange={(e) => {
                      const updated: [BalaPerson, BalaPerson] = [...balaPeople];
                      updated[0] = { ...updated[0], nakshatra: e.target.value };
                      onBalaPeopleChange(updated);
                    }}
                  >
                    <option value="">Select Nakshatra</option>
                    {NAKSHATRAS.map((nak) => (
                      <option key={nak} value={nak}>{nak}</option>
                    ))}
                  </select>

                  <select
                    value={balaPeople[0].pada ?? ""}
                    style={{ padding: "4px 8px", borderRadius: "6px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", fontSize: "12px" }}
                    onChange={(e) => {
                      const updated: [BalaPerson, BalaPerson] = [...balaPeople];
                      updated[0] = { ...updated[0], pada: e.target.value ? Number(e.target.value) : "" };
                      onBalaPeopleChange(updated);
                    }}
                  >
                    <option value="">Pada</option>
                    {PADAS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                {/* Person 2 (Shown only when enableSecondPerson is checked) */}
                {enableSecondPerson && (
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <span style={{ fontSize: "12px", color: "var(--muted)", fontWeight: 600 }}>2nd Person (Groom):</span>
                    <select
                      value={balaPeople[1]?.nakshatra ?? ""}
                      style={{ padding: "4px 8px", borderRadius: "6px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", fontSize: "12px" }}
                      onChange={(e) => {
                        const updated: [BalaPerson, BalaPerson] = [...balaPeople];
                        updated[1] = { ...updated[1], nakshatra: e.target.value };
                        onBalaPeopleChange(updated);
                      }}
                    >
                      <option value="">Select Nakshatra</option>
                      {NAKSHATRAS.map((nak) => (
                        <option key={nak} value={nak}>{nak}</option>
                      ))}
                    </select>

                    <select
                      value={balaPeople[1]?.pada ?? ""}
                      style={{ padding: "4px 8px", borderRadius: "6px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", fontSize: "12px" }}
                      onChange={(e) => {
                        const updated: [BalaPerson, BalaPerson] = [...balaPeople];
                        updated[1] = { ...updated[1], pada: e.target.value ? Number(e.target.value) : "" };
                        onBalaPeopleChange(updated);
                      }}
                    >
                      <option value="">Pada</option>
                      {PADAS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {statusMessage && (
        <div style={{ padding: "12px 18px", borderRadius: "8px", background: "rgba(200, 148, 50, 0.1)", border: "1px solid var(--gold)", color: "var(--gold)", marginBottom: "16px", fontWeight: 600 }}>
          {statusMessage}
        </div>
      )}

      {/* Two-Column Master-Detail Results Section */}
      {candidates.length > 0 && (
        <div className="finder-two-column-layout">
          {/* LEFT COLUMN: Date Wise List */}
          <div className="section-block" style={{ padding: "16px 18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "10px" }}>
              <h2 style={{ fontSize: "1.05rem", margin: 0, color: "var(--gold)" }}>
                Scanned Dates ({filteredCandidates.length})
              </h2>

              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <select
                  value={filterMode}
                  style={{ padding: "4px 8px", borderRadius: "6px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", fontSize: "12px" }}
                  onChange={(e) => setFilterMode(e.target.value as any)}
                >
                  <option value="shuddha_only">🌟 Shuddha Lagnas Only</option>
                  <option value="panchanga_shuddhi">✨ Panchanga Shuddhi Only</option>
                  <option value="all">All Dates</option>
                </select>

                <button
                  type="button"
                  className="panchanga-table-action"
                  style={{ padding: "4px 8px", fontSize: "12px" }}
                  title="Export Scanned Results to CSV"
                  onClick={exportCsv}
                >
                  CSV
                </button>
              </div>
            </div>

            <p style={{ margin: "0 0 12px", fontSize: "11px", color: "var(--muted)" }}>
              Select a date below to inspect its Lagna details and Muhurtha doshas on the right:
            </p>

            <div style={{ maxHeight: "720px", overflowY: "auto", paddingRight: "4px" }}>
              {filteredCandidates.map((cand) => {
                const isSelected = selectedCandidate?.date === cand.date;
                return (
                  <button
                    key={cand.date}
                    type="button"
                    className={`finder-date-card ${isSelected ? "active" : ""}`}
                    onClick={() => setSelectedDateStr(cand.date)}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <span style={{ fontWeight: 700, fontSize: "14px", color: isSelected ? "var(--gold)" : "inherit" }}>
                        {dateLabel(cand.date)}
                      </span>
                      <span style={{ fontSize: "12px", color: cand.shuddhi.isVaraGood ? "var(--green)" : "var(--red)", fontWeight: 600 }}>
                        {cand.weekdayName}
                      </span>
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", fontSize: "12px", marginBottom: "6px" }}>
                      <span style={{ color: cand.shuddhi.isTithiGood ? "var(--green)" : "var(--red)" }}>
                        {cand.panchang.tithi.index <= 15 ? "S" : "K"}-{cand.panchang.tithi.name}
                      </span>
                      <span style={{ color: "var(--muted)" }}>•</span>
                      <span style={{ color: cand.shuddhi.isNakshatraGood ? "var(--green)" : "var(--red)" }}>
                        {cand.panchang.nakshatra.name}
                      </span>
                    </div>

                    {/* Bala Indicators on Date Card */}
                    {cand.balaValues?.[0] && (
                      <div style={{ fontSize: "11px", margin: "4px 0", color: cand.balaValues[0].taraGood && cand.balaValues[0].chandraGood ? "var(--green)" : "var(--red)" }}>
                        👤 {balaPeople[0].nakshatra}: {cand.balaValues[0].taraName} ({cand.balaValues[0].taraGood ? "Tara ✓" : "Tara ✕"}) · Chandra {cand.balaValues[0].chandraNumber} ({cand.balaValues[0].chandraGood ? "✓" : "✕"})
                      </div>
                    )}
                    {enableSecondPerson && cand.balaValues?.[1] && (
                      <div style={{ fontSize: "11px", marginBottom: "4px", color: cand.balaValues[1].taraGood && cand.balaValues[1].chandraGood ? "var(--green)" : "var(--red)" }}>
                        👰 {balaPeople[1]?.nakshatra}: {cand.balaValues[1].taraName} ({cand.balaValues[1].taraGood ? "Tara ✓" : "Tara ✕"}) · Chandra {cand.balaValues[1].chandraNumber} ({cand.balaValues[1].chandraGood ? "✓" : "✕"})
                      </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", marginTop: "4px" }}>
                      {cand.shuddhaLagnas.length > 0 ? (
                        <span style={{ color: "var(--green)", fontWeight: 700 }}>
                          🟢 {cand.shuddhaLagnas.length} Auspicious Lagnas Found
                        </span>
                      ) : (
                        <span style={{ color: "var(--red)" }}>
                          ✕ No Auspicious Lagnas
                        </span>
                      )}

                      {isSelected && (
                        <span style={{ color: "var(--gold)", fontWeight: 700 }}>Selected ➔</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN: Lagna Inspector & Dosha Breakdown for the Selected Date */}
          <div className="section-block" style={{ padding: "18px 22px" }}>
            {selectedCandidate ? (
              <div>
                {/* Date Summary Card */}
                <div style={{ padding: "14px 16px", background: "rgba(255,255,255,0.025)", borderRadius: "10px", border: "1px solid var(--border)", marginBottom: "20px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "8px" }}>
                    <div>
                      <span className="eyebrow" style={{ fontSize: "11px" }}>Selected Date Details</span>
                      <h2 style={{ margin: "2px 0 0", fontSize: "1.3rem", color: "var(--gold)" }}>
                        {dateLabel(selectedCandidate.date)} ({selectedCandidate.weekdayName})
                      </h2>
                    </div>

                    <div>
                      {selectedCandidate.shuddhi.isAllGood ? (
                        <span style={{ padding: "4px 10px", borderRadius: "6px", background: "rgba(46,125,50,0.2)", border: "1px solid var(--green)", color: "var(--green)", fontWeight: 700, fontSize: "12px" }}>
                          ✓ Panchanga Shuddhi Pass (6/6)
                        </span>
                      ) : (
                        <span style={{ padding: "4px 10px", borderRadius: "6px", background: "rgba(255,95,86,0.15)", border: "1px solid var(--red)", color: "var(--red)", fontWeight: 600, fontSize: "12px" }}>
                          ⚠ Panchanga Ashuddha ({selectedCandidate.shuddhi.disallowedList.length} Prohibitions)
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 24px", fontSize: "12px", marginTop: "10px", color: "var(--text)" }}>
                    <div><strong>Maasa:</strong> <span style={{ color: selectedCandidate.shuddhi.isMasaGood ? "var(--green)" : "var(--red)" }}>{selectedCandidate.masa}</span></div>
                    <div><strong>Tithi:</strong> <span style={{ color: selectedCandidate.shuddhi.isTithiGood ? "var(--green)" : "var(--red)" }}>{selectedCandidate.panchang.tithi.index <= 15 ? "Shukla" : "Krishna"} {selectedCandidate.panchang.tithi.name}</span></div>
                    <div><strong>Nakshatra:</strong> <span style={{ color: selectedCandidate.shuddhi.isNakshatraGood ? "var(--green)" : "var(--red)" }}>{selectedCandidate.panchang.nakshatra.name}</span></div>
                    <div><strong>Yoga:</strong> <span style={{ color: selectedCandidate.shuddhi.isYogaGood ? "var(--green)" : "var(--red)" }}>{selectedCandidate.panchang.yoga.name}</span></div>
                    <div><strong>Karana:</strong> <span style={{ color: selectedCandidate.shuddhi.isKaranaGood ? "var(--green)" : "var(--red)" }}>{selectedCandidate.panchang.karana.name}</span></div>
                    <div><strong>Combustion:</strong> <span style={{ color: selectedCandidate.combustion === "—" ? "inherit" : "var(--red)" }}>{selectedCandidate.combustion}</span></div>
                    <div><strong>Sunrise:</strong> {formatClockShort(selectedCandidate.panchang.sunrise, city.timeZone)}</div>
                  </div>

                  {/* Prominent Tarabalam & Chandrabalam Panel */}
                  {(selectedCandidate.balaValues?.[0] || (enableSecondPerson && selectedCandidate.balaValues?.[1])) && (
                    <div style={{ marginTop: "12px", padding: "10px 14px", background: "rgba(200,148,50,0.06)", borderRadius: "8px", border: "1px dashed var(--gold)", fontSize: "12px" }}>
                      <strong style={{ color: "var(--gold)", display: "block", marginBottom: "6px" }}>
                        Personal Tarabala &amp; Chandrabala Profile:
                      </strong>
                      <div style={{ display: "grid", gap: "6px" }}>
                        {selectedCandidate.balaValues?.[0] && (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px" }}>
                            <span style={{ fontWeight: 600 }}>👤 {enableSecondPerson ? "1st Person" : "Karta"} ({balaPeople[0].nakshatra}-{balaPeople[0].pada}):</span>
                            <span style={{ color: selectedCandidate.balaValues[0].taraGood ? "var(--green)" : "var(--red)" }}>
                              Tarabala: <strong>{selectedCandidate.balaValues[0].taraName}</strong> ({selectedCandidate.balaValues[0].taraGood ? "Auspicious ✓" : "Inauspicious ✕"})
                            </span>
                            <span style={{ color: selectedCandidate.balaValues[0].chandraGood ? "var(--green)" : "var(--red)" }}>
                              Chandrabala: <strong>{selectedCandidate.balaValues[0].chandraNumber}th from Janma Rashi</strong> ({selectedCandidate.balaValues[0].chandraGood ? "Favorable ✓" : "Unfavorable ✕"})
                            </span>
                          </div>
                        )}
                        {enableSecondPerson && selectedCandidate.balaValues?.[1] && (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px" }}>
                            <span style={{ fontWeight: 600 }}>👰 2nd Person ({balaPeople[1]?.nakshatra}-{balaPeople[1]?.pada}):</span>
                            <span style={{ color: selectedCandidate.balaValues[1].taraGood ? "var(--green)" : "var(--red)" }}>
                              Tarabala: <strong>{selectedCandidate.balaValues[1].taraName}</strong> ({selectedCandidate.balaValues[1].taraGood ? "Auspicious ✓" : "Inauspicious ✕"})
                            </span>
                            <span style={{ color: selectedCandidate.balaValues[1].chandraGood ? "var(--green)" : "var(--red)" }}>
                              Chandrabala: <strong>{selectedCandidate.balaValues[1].chandraNumber}th from Janma Rashi</strong> ({selectedCandidate.balaValues[1].chandraGood ? "Favorable ✓" : "Unfavorable ✕"})
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedCandidate.shuddhi.disallowedList.length > 0 && (
                    <div style={{ marginTop: "10px", padding: "8px 12px", background: "rgba(255,95,86,0.08)", borderRadius: "6px", fontSize: "11px", color: "var(--red)", lineHeight: "1.4" }}>
                      <strong>Prohibited Angas:</strong> {selectedCandidate.shuddhi.disallowedList.join(", ")}
                    </div>
                  )}
                </div>

                {/* Lagna Breakdown Header */}
                <div style={{ marginBottom: "14px" }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: "1.1rem", color: "var(--gold)" }}>
                    Lagnas in Selected Window (Comprehensive Analysis)
                  </h3>
                  <p style={{ margin: 0, fontSize: "12px", color: "var(--muted)" }}>
                    Detailed breakdown of each Lagna in the selected time window, including Saptamastha, Chandra, Kuja, Panchaka, and Rahu Kalam doshas:
                  </p>
                </div>

                {/* Lagna Cards List */}
                <div style={{ display: "grid", gap: "12px" }}>
                  {selectedCandidate.lagnasInWindow.map((lagna, i) => (
                    <div
                      key={i}
                      className={`finder-lagna-card ${lagna.isShuddha ? "shuddha" : "dosha"}`}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <span style={{ fontSize: "1.05rem", fontWeight: 700, color: lagna.isShuddha ? "var(--green)" : "var(--text)" }}>
                            {lagna.nameEn} Lagna
                          </span>
                          <span style={{ color: "var(--gold)", fontWeight: 600, fontSize: "12px" }}>
                            ⏱️ {lagna.spanLabel}
                          </span>
                        </div>

                        <div>
                          {lagna.isShuddha ? (
                            <span style={{ padding: "3px 8px", borderRadius: "6px", background: "rgba(46,125,50,0.25)", color: "var(--green)", border: "1px solid var(--green)", fontWeight: 700, fontSize: "11px" }}>
                              🟢 Auspicious Shuddha Lagna (0 Doshas)
                            </span>
                          ) : (
                            <span style={{ padding: "3px 8px", borderRadius: "6px", background: "rgba(255,95,86,0.15)", color: "var(--red)", border: "1px solid var(--red)", fontWeight: 600, fontSize: "11px" }}>
                              ⚠ Inauspicious Lagna ({lagna.activeDoshas.length} Doshas)
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Lagna Details: Shuddha vs Doshas */}
                      {lagna.isShuddha ? (
                        <div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 18px", fontSize: "11px", color: "var(--green)", marginBottom: "10px", lineHeight: "1.5" }}>
                            <span>✓ Saptama Shuddhi (7th house unoccupied)</span>
                            <span>✓ Chandra Shuddhi (Moon not in 6, 8, 12)</span>
                            <span>✓ No Ashtama Kuja Dosha</span>
                            <span>✓ No Bhrigu Shatka Dosha</span>
                            <span>✓ Panchaka Rahita (Auspicious Panchaka)</span>
                            <span>✓ No Rahu Kalam / Varjyam / Durmuhurtha</span>
                          </div>

                          <button
                            type="button"
                            className="panchanga-table-action"
                            style={{
                              padding: "7px 16px",
                              background: "var(--gold-soft)",
                              borderColor: "var(--gold)",
                              color: "var(--gold)",
                              fontWeight: 700,
                              borderRadius: "7px",
                              fontSize: "12px",
                              cursor: "pointer",
                            }}
                            onClick={() => onSelectDate(selectedCandidate.date, cityKey, lagna.timeStr24)}
                          >
                            👁️ View this Auspicious Lagna Chart on Dashboard ➔
                          </button>
                        </div>
                      ) : (
                        <div>
                          <div style={{ display: "grid", gap: "4px", fontSize: "11.5px", color: "var(--red)", marginBottom: "8px", lineHeight: "1.4" }}>
                            {lagna.activeDoshas.map((d, doshaIdx) => (
                              <div key={doshaIdx}>
                                <strong>⚠ {d.name}:</strong> {d.detail}
                              </div>
                            ))}
                          </div>

                          <button
                            type="button"
                            style={{
                              padding: "4px 10px",
                              background: "transparent",
                              border: "1px solid var(--border)",
                              color: "var(--muted)",
                              borderRadius: "6px",
                              fontSize: "11px",
                              cursor: "pointer",
                            }}
                            onClick={() => onSelectDate(selectedCandidate.date, cityKey, lagna.timeStr24)}
                          >
                            Inspect this Lagna Chart
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--muted)" }}>
                Please select a date from the left list.
              </div>
            )}
          </div>
        </div>
      )}

      <footer
        className="app-footer"
        style={{
          marginTop: "28px",
          padding: "16px 8px 8px",
          borderTop: "1px solid var(--border)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          fontSize: "11px",
          color: "var(--muted)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <img src="./logo.png" alt="e-Muhurtha" style={{ height: "18px", width: "18px", objectFit: "contain", borderRadius: "4px" }} />
          <strong style={{ color: "var(--text)" }}>e-Muhurtha Finder</strong>
          <span>• Vedic Astrology Suite</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span>Git Build:</span>
          <a
            href={`https://github.com/vaiswanara/e-muhurtha/commit/${BUILD_INFO.commit}`}
            target="_blank"
            rel="noreferrer"
            style={{ color: "var(--gold)", textDecoration: "none", fontWeight: 700 }}
            title="View commit on GitHub"
          >
            #{BUILD_INFO.build} ({BUILD_INFO.commit})
          </a>
          <span>• {BUILD_INFO.date}</span>
        </div>
      </footer>

      <MapLocationModal
        isOpen={showMapModal}
        onClose={() => setShowMapModal(false)}
        onSelectCity={(newKey) => {
          setAllCities(getAllCities());
          setCityKey(newKey);
        }}
        currentCity={city}
      />
    </section>
  );
}
