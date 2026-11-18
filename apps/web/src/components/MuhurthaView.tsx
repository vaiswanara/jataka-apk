import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  computeHouses,
  computePanchang,
  computePlanets,
  julianDay,
  type AyanamshaMode,
  type PlanetRow,
  type PanchangSnapshot,
} from "../engine/panchangam";
import { CITIES, cityByKey, getAllCities, type City } from "../engine/cities";
import SettingsPage from "./SettingsPage";
import PanchangaPage from "./PanchangaPage";
import MuhurthaFinderPage from "./MuhurthaFinderPage";
import MapLocationModal from "./MapLocationModal";
import { BUILD_INFO } from "../lib/buildInfo";
import { readAppSettings, saveAppSettings, PANCHANGA_OPTIONS, type AppSettings, type MuhurthaConditionKey } from "../lib/settings";
import { readEclipseEvents, saveEclipseEvents, type EclipseEvent } from "../lib/eclipseCatalog";
import { NAKSHATRAS, PADAS, calculatePersonBala, emptyBalaPerson, type BalaPerson, type PersonBalaResult } from "../lib/bala";
import {
  formatClock,
  formatDms,
  localToUtc,
  nowLocal,
  rashiIndex,
} from "../lib/format";

const AYANAMSHA_MODE: AyanamshaMode = 1;
const PANCHANGA_TABLES_STORAGE_KEY = "ejataka-panchanga-tables";
const GLOBAL_NOTES_STORAGE_KEY = "ejataka-global-notes";
const NOTE_CATEGORIES = ["All", "Marriage", "Upanayana", "Gruhapravesha", "Others"] as const;
type GlobalNote = { date: string; category: typeof NOTE_CATEGORIES[number]; note: string; updatedAt: string };
type MuhurthaPanchangaRow = { date: string; note?: string; panchang?: PanchangSnapshot; masa?: string; combustion?: string; balaValues?: [PersonBalaResult | null, PersonBalaResult | null] };
type MuhurthaPanchangaTable = { name: string; cityKey: string; rows: MuhurthaPanchangaRow[]; balaPeople?: [BalaPerson, BalaPerson] };
function readSavedPanchangaTables(): MuhurthaPanchangaTable[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(PANCHANGA_TABLES_STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((table): table is MuhurthaPanchangaTable => table && typeof table.name === "string" && typeof table.cityKey === "string" && Array.isArray(table.rows)) : [];
  } catch { return []; }
}
function readGlobalNotes(): GlobalNote[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(GLOBAL_NOTES_STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((item): item is GlobalNote => item && typeof item.date === "string" && NOTE_CATEGORIES.includes(item.category) && typeof item.note === "string" && typeof item.updatedAt === "string") : [];
  } catch { return []; }
}
function dateLabel(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day)));
}
type ChartDisplayOptions = { showLongitudes: boolean; showD9: boolean };
const COLLAPSE_STORAGE_KEY = "ejataka-collapsed-sections";

function usePersistentCollapse(sectionKey: string) {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return Boolean((JSON.parse(localStorage.getItem(COLLAPSE_STORAGE_KEY) ?? "{}") as Record<string, boolean>)[sectionKey]);
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COLLAPSE_STORAGE_KEY) ?? "{}") as Record<string, boolean>;
      localStorage.setItem(COLLAPSE_STORAGE_KEY, JSON.stringify({ ...saved, [sectionKey]: collapsed }));
    } catch {
      // Keep the section usable even when browser storage is unavailable.
    }
  }, [sectionKey, collapsed]);
  return [collapsed, setCollapsed] as const;
}

function CollapsibleSection({ id, title, className = "", headerActions, children }: {
  id: string;
  title: string;
  className?: string;
  headerActions?: ReactNode;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = usePersistentCollapse(id);
  return (
    <div className={`section-block ${className}`}>
      <div className="section-heading">
        <h2>{title}</h2>
        <div className="section-heading-actions">
          {headerActions}
          <button
            className="section-collapse-button"
            type="button"
            aria-expanded={!collapsed}
            aria-label={`${collapsed ? "Expand" : "Collapse"} ${title}`}
            title={collapsed ? `Expand ${title}` : `Collapse ${title}`}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? "+" : "−"}
          </button>
        </div>
      </div>
      {!collapsed && children}
    </div>
  );
}

function readChartDisplayOptions(): ChartDisplayOptions {
  try {
    const saved = JSON.parse(localStorage.getItem("ejataka-chart-options") ?? "null");
    return {
      showLongitudes: Boolean(saved?.showLongitudes),
      showD9: Boolean(saved?.showD9),
    };
  } catch {
    return { showLongitudes: false, showD9: false };
  }
}

const planetShortMap: Record<string, string> = {
  Sun: "Su",
  Moon: "Mo",
  Mars: "Ma",
  Mercury: "Me",
  Jupiter: "Ju",
  Venus: "Ve",
  Saturn: "Sa",
  Rahu: "Ra",
  Ketu: "Ke",
};

const MUHURTHA_NAMES = [
  { name: "Rudra", quality: "Bad" },
  { name: "Ahi", quality: "Bad" },
  { name: "Mitra", quality: "Good" },
  { name: "Pitru", quality: "Bad" },
  { name: "Vasu", quality: "Good" },
  { name: "Varaaha", quality: "Good" },
  { name: "Viswedeva", quality: "Good" },
  { name: "Vidhi", quality: "Auspicious" },
  { name: "Satamukhi", quality: "Good" },
  { name: "Puruhuta", quality: "Bad" },
  { name: "Vaahini", quality: "Bad" },
  { name: "Nakshatra", quality: "Bad" },
  { name: "Varuna", quality: "Good" },
  { name: "Aryamana", quality: "Auspicious" },
  { name: "Bhaga", quality: "Bad" },
  { name: "Gireesha", quality: "Bad" },
  { name: "Ajapaada", quality: "Bad" },
  { name: "Ahir-budha", quality: "Good" },
  { name: "Pushya", quality: "Good" },
  { name: "Ashwini", quality: "Good" },
  { name: "Yama", quality: "Bad" },
  { name: "Agni", quality: "Good" },
  { name: "Vidhaata", quality: "Good" },
  { name: "Kanda", quality: "Good" },
  { name: "Adithi", quality: "Good" },
  { name: "Jīva/Amrutha", quality: "Very Auspicious" },
  { name: "Vishnu", quality: "Good" },
  { name: "Dyumadgadyuti", quality: "Good" },
  { name: "Brahma", quality: "Very Auspicious" },
  { name: "Samudra", quality: "Good" },
] as const;

function ordinal(value: number) {
  const remainder = value % 100;
  if (remainder >= 11 && remainder <= 13) return `${value}th`;
  return `${value}${value % 10 === 1 ? "st" : value % 10 === 2 ? "nd" : value % 10 === 3 ? "rd" : "th"}`;
}

const VARJYAM_GHATIS = [50,  24, 30, 40, 14, 21, 30, 20, 32, 30, 20, 18, 21, 20, 14, 14, 10, 14, 56, 24, 20, 10, 10, 18, 16, 24, 30];
const DURMUHURTHA_SEGMENTS: Record<number, number[]> = { 0: [14], 1: [9, 12], 2: [4], 3: [8], 4: [6, 12], 5: [4, 9], 6: [1, 2] };

function calculateVarjyamWindows(jd: number, epochMs: number, moonLongitude: number) {
  const nakshatraSize = 360 / 27;
  const nakshatraIndex = Math.floor((((moonLongitude % 360) + 360) % 360) / nakshatraSize);
  const startOffsetGhatis = nakshatraIndex === 18 ? [20, 56] : [VARJYAM_GHATIS[nakshatraIndex]];
  const moonAtOffset = (offsetMinutes: number) => {
    const rows = computePlanets(jd + offsetMinutes / 1440, AYANAMSHA_MODE);
    const longitude = rows.find((planet) => planet.name === "Moon")?.longitude ?? moonLongitude;
    const estimated = moonLongitude + (offsetMinutes / 60) * 0.55;
    return longitude + 360 * Math.round((estimated - longitude) / 360);
  };
  const currentTarget = nakshatraIndex * nakshatraSize;
  const startTarget = currentTarget + 360 * Math.round((moonLongitude - currentTarget) / 360);
  const liftedStartTarget = startTarget > moonLongitude ? startTarget - 360 : startTarget;
  const endTarget = liftedStartTarget + nakshatraSize;
  const findBoundary = (target: number, before: boolean) => {
    let low = before ? -2880 : 0;
    let high = before ? 0 : 2880;
    for (let i = 0; i < 32; i++) {
      const middle = (low + high) / 2;
      if (moonAtOffset(middle) < target) low = middle;
      else high = middle;
    }
    return epochMs + ((low + high) / 2) * 60_000;
  };
  const nakshatraStart = findBoundary(liftedStartTarget, true);
  const nakshatraEnd = findBoundary(endTarget, false);
  const duration = nakshatraEnd - nakshatraStart;
  return startOffsetGhatis.map((ghatis) => {
    const start = nakshatraStart + duration * ghatis / 60;
    return { start, end: start + duration * 4 / 60 };
  });
}

function calculateDurmuhurthaWindows(sunrise: number, sunset: number, weekday: number) {
  const segmentDuration = (sunset - sunrise) / 15;
  return (DURMUHURTHA_SEGMENTS[weekday] ?? []).map((segment) => ({
    start: sunrise + (segment - 1) * segmentDuration,
    end: sunrise + segment * segmentDuration,
  }));
}

function findSankrantiWindow(jd: number, selectedMs: number, sunLongitude: number) {
  const sign = Math.floor((((sunLongitude % 360) + 360) % 360) / 30);
  const ingressTargets = [sign * 30, (sign + 1) * 30];
  const directions: (-1 | 1)[] = [-1, 1];
  for (let index = 0; index < ingressTargets.length; index++) {
    const direction = directions[index];
    let target = ingressTargets[index];
    if (direction < 0 && target > sunLongitude) target -= 360;
    if (direction > 0 && target <= sunLongitude) target += 360;
    if (Math.abs(target - sunLongitude) > 0.4) continue;
    const sunAtOffset = (minutes: number) => {
      const longitude = computePlanets(jd + minutes / 1440, AYANAMSHA_MODE).find((planet) => planet.name === "Sun")?.longitude ?? sunLongitude;
      const expected = sunLongitude + (minutes / 60) * 0.0417;
      return longitude + 360 * Math.round((expected - longitude) / 360);
    };
    let low = direction < 0 ? -720 : 0;
    let high = direction < 0 ? 0 : 720;
    for (let iteration = 0; iteration < 32; iteration++) {
      const middle = (low + high) / 2;
      if (sunAtOffset(middle) < target) low = middle;
      else high = middle;
    }
    const ingress = selectedMs + ((low + high) / 2) * 60_000;
    const halfWindow = 16 * 24 * 60_000;
    return { ingress, start: ingress - halfWindow, end: ingress + halfWindow };
  }
  return null;
}

function gandantaJunction(longitude: number) {
  const normalized = ((longitude % 360) + 360) % 360;
  const zone = 10 / 3;
  const junctions = [
    { longitude: 120, name: "Ashlesha–Magha" },
    { longitude: 240, name: "Jyeshtha–Mula" },
    { longitude: 0, name: "Revati–Ashwini" },
  ];
  return junctions.find(({ longitude: boundary }) => {
    const distance = ((normalized - boundary + 540) % 360) - 180;
    return Math.abs(distance) <= zone;
  })?.name;
}

function calculateMuhurthaDoshas(planets: PlanetRow[], ascendant: number, dateStr: string, selectedTimeMs: number, sunrise: number, sunset: number, rahuAndYama: { name: string; start: number; end: number }[], varjyamWindows: { start: number; end: number }[], sankrantiWindow: { ingress: number; start: number; end: number } | null, currentMuhurtha: { name: string; start: number; end: number } | null, timeZone: string, cityKey: string, eclipseEvents: EclipseEvent[]) {
  const doshas: { key: MuhurthaConditionKey; name: string; detail: string }[] = [];
  const [year, month, day] = dateStr.split("-").map(Number);
  const weekday = new Date(year, month - 1, day).getDay();
  const weekdayNames = ["Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"];
  const lagnaSign = rashiIndex(ascendant);
  const signOf = (planet: PlanetRow) => rashiIndex(planet.longitude);
  const seventhSign = (lagnaSign + 6) % 12;
  const seventhPlanets = planets.filter((planet) => signOf(planet) === seventhSign);
  if (seventhPlanets.length) doshas.push({ key: "saptamasthaGraha", name: "Saptamastha Graha", detail: `${seventhPlanets.map((planet) => planet.name).join(", ")} in the 7th house from Lagna` });

  const moon = planets.find((planet) => planet.name === "Moon");
  if (moon) {
    const moonHouse = (signOf(moon) - lagnaSign + 12) % 12 + 1;
    if ([6, 8, 12].includes(moonHouse)) doshas.push({ key: "chandraIn6812", name: "Chandra in 6, 8, 12", detail: `Moon is in the ${ordinal(moonHouse)} house from Lagna` });
    const conjunctPlanets = planets.filter((planet) => planet.name !== "Moon" && signOf(planet) === signOf(moon));
    if (conjunctPlanets.length) doshas.push({ key: "sagrahaChandraDosha", name: "Sagraha Chandra Dosha", detail: `Moon shares a Rashi with ${conjunctPlanets.map((planet) => planet.name).join(", ")}` });
    const gandanta = gandantaJunction(moon.longitude);
    if (gandanta) doshas.push({ key: "gandantaMoon", name: "Gandanta (Moon)", detail: `Moon is within 3°20′ of the ${gandanta} junction` });
  }

  const eventTime = (event: EclipseEvent) => Date.parse(event.dateTimeIst);
  const eventLocalDate = (event: EclipseEvent) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(eventTime(event)));
  const enabledEclipses = eclipseEvents.filter((event) => event.enabled && event.visibleCityKeys.includes(cityKey));
  const dayEclipses = enabledEclipses.filter((event) => eventLocalDate(event) === dateStr);
  if (dayEclipses.length) {
    doshas.push({ key: "grahanam", name: "Grahanam (Eclipse)", detail: `${dayEclipses.map((event) => `${event.type} eclipse at ${formatClock(eventTime(event), timeZone)}`).join("; ")} on this local date` });
  }
  if (moon) {
    const currentNakshatraIndex = Math.floor(((((moon.longitude % 360) + 360) % 360)) / (360 / 27));
    const currentNakshatraName = PANCHANGA_OPTIONS.nakshatra[currentNakshatraIndex].label;
    const [year, month, day] = dateStr.split("-").map(Number);
    const sixMonthTarget = new Date(Date.UTC(year, month - 7, 1));
    const finalDay = new Date(Date.UTC(sixMonthTarget.getUTCFullYear(), sixMonthTarget.getUTCMonth() + 1, 0)).getUTCDate();
    sixMonthTarget.setUTCDate(Math.min(day, finalDay));
    const lookbackStart = localToUtc(`${sixMonthTarget.getUTCFullYear()}-${String(sixMonthTarget.getUTCMonth() + 1).padStart(2, "0")}-${String(sixMonthTarget.getUTCDate()).padStart(2, "0")}`, "00:00", timeZone).epochMs;
    if (enabledEclipses.some((event) => event.nakshatra.trim().toLowerCase() === currentNakshatraName.toLowerCase() && eventTime(event) >= lookbackStart && eventTime(event) <= selectedTimeMs)) {
      doshas.push({ key: "grahanaUtpataDosha", name: "Grahana Utpata Dosha", detail: `An eclipse occurred in ${currentNakshatraName} during the last 6 months` });
    }
  }

  const venus = planets.find((planet) => planet.name === "Venus");
  if (venus && (signOf(venus) - lagnaSign + 12) % 12 + 1 === 6) doshas.push({ key: "bhriguShatka", name: "Bhrigu Shatka", detail: "Venus is in the 6th house from Lagna" });
  const mars = planets.find((planet) => planet.name === "Mars");
  if (mars && (signOf(mars) - lagnaSign + 12) % 12 + 1 === 8) doshas.push({ key: "ashtamasthaKuja", name: "Ashtamastha Kuja", detail: "Mars is in the 8th house from Lagna" });
  const combustBenefics = planets.filter((planet) => ["Jupiter", "Venus"].includes(planet.name) && planet.isCombust);
  if (combustBenefics.length) doshas.push({ key: "asthangatha", name: "Asthangatha (Combustion)", detail: `${combustBenefics.map((planet) => planet.name).join(", ")} combust` });

  if (sankrantiWindow && selectedTimeMs >= sankrantiWindow.start && selectedTimeMs < sankrantiWindow.end) {
    doshas.push({ key: "sankrantiDosha", name: "Sankranti Dosha", detail: `Sun changes Rashi at ${formatClock(sankrantiWindow.ingress, timeZone)}; this is within 16 ghatis of the transition` });
  }

  if (currentMuhurtha && MUHURTHA_NAMES.find((muhurtha) => muhurtha.name === currentMuhurtha.name)?.quality === "Bad") {
    doshas.push({ key: "kruraMuhurtha", name: "Krura Muhurtha", detail: `${currentMuhurtha.name}: ${formatClock(currentMuhurtha.start, timeZone)} to ${formatClock(currentMuhurtha.end, timeZone)}` });
  }

  const panchaka = calculatePanchaka(planets, ascendant, weekdayNames[weekday]);
  if (panchaka && !panchaka.isRahita) doshas.push({ key: "badPanchakam", name: "Bad Panchakam", detail: panchaka.name });

  for (const intervalName of ["Rahu Kalam", "Yamaganda"]) {
    const interval = rahuAndYama.find((item) => item.name === intervalName);
    if (interval && selectedTimeMs >= interval.start && selectedTimeMs < interval.end) {
      doshas.push({ key: intervalName === "Rahu Kalam" ? "rahuKalam" : "yamagandam", name: intervalName === "Rahu Kalam" ? "Rahu Kalam" : "Yamagandam", detail: `${formatClock(interval.start, timeZone)} to ${formatClock(interval.end, timeZone)}` });
    }
  }
  const activeVarjyam = varjyamWindows.find((interval) => selectedTimeMs >= interval.start && selectedTimeMs < interval.end);
  if (activeVarjyam) doshas.push({ key: "varjyam", name: "Varjyam", detail: `${formatClock(activeVarjyam.start, timeZone)} to ${formatClock(activeVarjyam.end, timeZone)}` });

  const activeDurmuhurtha = calculateDurmuhurthaWindows(sunrise, sunset, weekday).find((interval) => selectedTimeMs >= interval.start && selectedTimeMs < interval.end);
  if (activeDurmuhurtha) doshas.push({ key: "durmuhurtham", name: "Durmuhurtham", detail: `${formatClock(activeDurmuhurtha.start, timeZone)} to ${formatClock(activeDurmuhurtha.end, timeZone)}` });

  const sun = planets.find((planet) => planet.name === "Sun");
  if (sun && moon) {
    const tithi = Math.floor((((moon.longitude - sun.longitude) % 360 + 360) % 360) / 12) + 1;
    const pakshaTithi = ((tithi - 1) % 15) + 1;
    const dagdhaTithis: Record<number, number[]> = { 0: [12], 1: [11], 2: [5], 3: [2, 3], 4: [6], 5: [8], 6: [9] };
    if (dagdhaTithis[weekday]?.includes(pakshaTithi)) {
      const paksha = tithi <= 15 ? "Shukla" : "Krishna";
      doshas.push({ key: "dagdhaTithi", name: "Dagdha Tithi Dosha", detail: `${paksha} Paksha Tithi ${pakshaTithi} on ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][weekday]}` });
    }
  }
  return doshas;
}

interface MuhurthaViewProps {
  initialSubView?: "muhurtha" | "panchanga" | "finder" | "settings";
  onOpenSidebar?: () => void;
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
}

export default function MuhurthaView({
  initialSubView = "muhurtha",
  onOpenSidebar,
  theme: propTheme,
  onToggleTheme: propToggleTheme,
}: MuhurthaViewProps = {}) {
  const [internalTheme, setInternalTheme] = useState<"dark" | "light">(() =>
    (() => {
      try {
        return localStorage.getItem("ejataka-theme") === "light" ? "light" : "dark";
      } catch {
        return "dark";
      }
    })(),
  );

  const theme = propTheme ?? internalTheme;

  const setTheme = (nextTheme: "dark" | "light") => {
    if (propToggleTheme) {
      if (theme !== nextTheme) propToggleTheme();
    } else {
      setInternalTheme(nextTheme);
    }
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("ejataka-theme", theme);
    } catch {
      // The app remains usable when browser storage is unavailable.
    }
  }, [theme]);

  const [settings, setSettings] = useState<AppSettings>(readAppSettings);
  const [eclipseEvents, setEclipseEvents] = useState<EclipseEvent[]>(readEclipseEvents);
  const [showSettings, setShowSettings] = useState(initialSubView === "settings");
  const [showPanchanga, setShowPanchanga] = useState(initialSubView === "panchanga");
  const [showFinder, setShowFinder] = useState(initialSubView === "finder");

  useEffect(() => {
    setShowSettings(initialSubView === "settings");
    setShowPanchanga(initialSubView === "panchanga");
    setShowFinder(initialSubView === "finder");
  }, [initialSubView]);
  useEffect(() => saveAppSettings(settings), [settings]);
  useEffect(() => saveEclipseEvents(eclipseEvents), [eclipseEvents]);

  const [cityKey, setCityKey] = useState(settings.defaultCityKey);
  const [showMapModal, setShowMapModal] = useState(false);
  const [allCities, setAllCities] = useState<City[]>(getAllCities);
  const [savedPanchangaTables, setSavedPanchangaTables] = useState<MuhurthaPanchangaTable[]>(readSavedPanchangaTables);
  const [selectedPanchangaTable, setSelectedPanchangaTable] = useState("");
  const [selectedPanchangaDate, setSelectedPanchangaDate] = useState("");
  const [selectedPanchangaRows, setSelectedPanchangaRows] = useState<string[]>([]);
  const [showAuspiciousPanchangaRows, setShowAuspiciousPanchangaRows] = useState(false);
  const [noteCategory, setNoteCategory] = useState<typeof NOTE_CATEGORIES[number]>("All");
  const [globalNotesApplyCategory, setGlobalNotesApplyCategory] = useState<typeof NOTE_CATEGORIES[number]>("All");
  const [globalNotes, setGlobalNotes] = useState<GlobalNote[]>(readGlobalNotes);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteMessage, setNoteMessage] = useState("");
  const [tableNotesMessage, setTableNotesMessage] = useState("");
  const currentPanchangaTable = savedPanchangaTables.find((table) => table.name === selectedPanchangaTable);
  const [chartOptions, setChartOptions] = useState<ChartDisplayOptions>(readChartDisplayOptions);
  const [chartCollapsed, setChartCollapsed] = usePersistentCollapse("chart");
  const [showChartSettings, setShowChartSettings] = useState(false);
  const [showBalaSettings, setShowBalaSettings] = useState(false);
  const [balaPeople, setBalaPeople] = useState<[BalaPerson, BalaPerson]>([emptyBalaPerson(), emptyBalaPerson()]);
  const balaSettingsRef = useRef<HTMLDivElement>(null);
  const chartSettingsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    localStorage.setItem("ejataka-chart-options", JSON.stringify(chartOptions));
  }, [chartOptions]);
  useEffect(() => {
    if (!showChartSettings) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!chartSettingsRef.current?.contains(event.target as Node)) setShowChartSettings(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowChartSettings(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [showChartSettings]);
  useEffect(() => {
    if (!showBalaSettings) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!balaSettingsRef.current?.contains(event.target as Node)) setShowBalaSettings(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowBalaSettings(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [showBalaSettings]);
  const city = cityByKey(cityKey);
  const initial = nowLocal(city.timeZone);
  const [dateStr, setDateStr] = useState(initial.date);
  const [timeStr, setTimeStr] = useState(initial.time);
  const noteDate = selectedPanchangaDate || dateStr;
  const notesForDate = globalNotes.filter((item) => item.date === noteDate && item.note.trim().length > 0).sort((a, b) => NOTE_CATEGORIES.indexOf(a.category) - NOTE_CATEGORIES.indexOf(b.category));
  useEffect(() => {
    setNoteDraft(noteCategory === "All"
      ? notesForDate.map((item) => `${item.category}: ${item.note}`).join("\n\n")
      : globalNotes.find((item) => item.date === noteDate && item.category === noteCategory)?.note ?? "");
  }, [globalNotes, noteDate, noteCategory]);
  const deleteSelectedPanchangaRows = () => {
    if (!currentPanchangaTable || !selectedPanchangaRows.length) return;
    const remainingRows = currentPanchangaTable.rows.filter((row) => !selectedPanchangaRows.includes(row.date));
    const updatedTables = remainingRows.length
      ? savedPanchangaTables.map((table) => table.name === currentPanchangaTable.name ? { ...table, rows: remainingRows } : table)
      : savedPanchangaTables.filter((table) => table.name !== currentPanchangaTable.name);
    setSavedPanchangaTables(updatedTables);
    localStorage.setItem(PANCHANGA_TABLES_STORAGE_KEY, JSON.stringify(updatedTables));
    setSelectedPanchangaRows([]);
    if (!remainingRows.length) {
      setSelectedPanchangaTable(""); setSelectedPanchangaDate("");
    } else if (selectedPanchangaRows.includes(selectedPanchangaDate)) {
      setSelectedPanchangaDate(remainingRows[0].date); setDateStr(remainingRows[0].date);
    }
  };
  const updateSavedPanchangaNote = (date: string, note: string) => {
    if (!currentPanchangaTable) return;
    const updatedTables = savedPanchangaTables.map((table) => table.name !== currentPanchangaTable.name ? table : {
      ...table,
      rows: table.rows.map((row) => row.date === date ? { ...row, note } : row),
    });
    setSavedPanchangaTables(updatedTables);
    localStorage.setItem(PANCHANGA_TABLES_STORAGE_KEY, JSON.stringify(updatedTables));
  };

  const applyGlobalNotesToTable = () => {
    if (!currentPanchangaTable) return;
    const matchingNotes = globalNotes.filter((item) => item.note.trim().length > 0 && (globalNotesApplyCategory === "All" || item.category === globalNotesApplyCategory));
    const notesByDate = new Map<string, string[]>();
    matchingNotes.forEach((item) => notesByDate.set(item.date, [
      ...(notesByDate.get(item.date) ?? []),
      globalNotesApplyCategory === "All" ? `${item.category}: ${item.note}` : item.note,
    ]));
    const updatedTables = savedPanchangaTables.map((table) => table.name !== currentPanchangaTable.name ? table : {
      ...table,
      rows: table.rows.map((row) => {
        const entries = notesByDate.get(row.date);
        return entries?.length ? { ...row, note: entries.join("\n") } : row;
      }),
    });
    setSavedPanchangaTables(updatedTables);
    localStorage.setItem(PANCHANGA_TABLES_STORAGE_KEY, JSON.stringify(updatedTables));
    setTableNotesMessage(matchingNotes.length
      ? `Applied ${matchingNotes.length} ${globalNotesApplyCategory === "All" ? "global" : globalNotesApplyCategory} note(s) to ${currentPanchangaTable.name}.`
      : `No ${globalNotesApplyCategory === "All" ? "global" : globalNotesApplyCategory} notes match dates in this table.`);
  };

  const clearCurrentTableNotes = () => {
    if (!currentPanchangaTable) return;
    const updatedTables = savedPanchangaTables.map((table) => table.name !== currentPanchangaTable.name ? table : {
      ...table,
      rows: table.rows.map((row) => ({ ...row, note: "" })),
    });
    setSavedPanchangaTables(updatedTables);
    localStorage.setItem(PANCHANGA_TABLES_STORAGE_KEY, JSON.stringify(updatedTables));
    setTableNotesMessage(`Cleared notes from ${currentPanchangaTable.name}.`);
  };

  const isPanchangaRowAuspicious = (row: MuhurthaPanchangaRow) => {
    if (!row.panchang || !row.masa) return false;
    const weekdayIndex = new Date(`${row.date}T00:00:00Z`).getUTCDay();
    const selected = settings.panchanga;
    const basicsGood = selected.masa.includes(row.masa.startsWith("Adhika ") ? "Adhika" : row.masa)
      && selected.vara.includes(["Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"][weekdayIndex])
      && selected.tithi.includes(row.panchang.tithi.index)
      && selected.nakshatra.includes(row.panchang.nakshatra.index)
      && selected.yoga.includes(row.panchang.yoga.index)
      && selected.karana.includes(row.panchang.karana.name)
      && (!row.combustion || row.combustion.trim() === "—");
    return basicsGood;
  };

  const exportSelectedPanchangaRows = () => {
    if (!currentPanchangaTable || !selectedPanchangaRows.length) return;
    const headers = ["Date", "Weekday", "Combustion", "Maasa", "Paksha-Tithi", "Nakshatra", "Yoga", "Karana", "Sunrise", ...(currentPanchangaTable.balaPeople?.flatMap((person, index) => person.nakshatra && person.pada ? [`${index === 0 ? "1st" : "2nd"} Tarabala`, `${index === 0 ? "1st" : "2nd"} Chandrabala`] : []) ?? []), "Notes"];
    const csvCell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const rows = currentPanchangaTable.rows.filter((row) => selectedPanchangaRows.includes(row.date)).sort((a, b) => a.date.localeCompare(b.date));
    const lines = [headers, ...rows.map((row) => {
      const panchang = row.panchang;
      const weekday = new Date(`${row.date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
      return [dateLabel(row.date), weekday, row.combustion ?? "—", row.masa ?? "—", panchang ? `${panchang.tithi.index <= 15 ? "Shukla" : "Krishna"} ${panchang.tithi.name}` : "—", panchang?.nakshatra.name ?? "—", panchang?.yoga.name ?? "—", panchang?.karana.name ?? "—", panchang ? formatClock(panchang.sunrise, cityByKey(currentPanchangaTable.cityKey).timeZone) : "—", ...(currentPanchangaTable.balaPeople?.flatMap((person, index) => person.nakshatra && person.pada ? [row.balaValues?.[index]?.taraName ?? "—", row.balaValues?.[index]?.chandraNumber ?? "—"] : []) ?? []), row.note ?? ""];
    })];
    const blob = new Blob(["\uFEFF" + lines.map((line) => line.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = `${currentPanchangaTable.name.replace(/[^a-z0-9-_]+/gi, "-")}-selected.csv`; anchor.click(); URL.revokeObjectURL(url);
  };

  const saveGlobalNote = () => {
    if (noteCategory === "All") return;
    const nextNotes = globalNotes.filter((item) => item.date !== noteDate || item.category !== noteCategory);
    nextNotes.push({ date: noteDate, category: noteCategory, note: noteDraft, updatedAt: new Date().toISOString() });
    nextNotes.sort((a, b) => a.date.localeCompare(b.date) || a.category.localeCompare(b.category));
    setGlobalNotes(nextNotes);
    localStorage.setItem(GLOBAL_NOTES_STORAGE_KEY, JSON.stringify(nextNotes));
    setNoteMessage(`${noteCategory} note saved for ${dateLabel(noteDate)}.`);
  };

  const exportGlobalNotes = () => {
    const blob = new Blob([JSON.stringify({ version: 1, notes: globalNotes }, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "e-muhurtha-global-notes.json"; anchor.click();
    URL.revokeObjectURL(url);
    setNoteMessage("Global notes exported as JSON.");
  };

  const importGlobalNotes = async (file?: File) => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const importedValue = Array.isArray(parsed) ? parsed : (parsed as { notes?: unknown } | null)?.notes;
      if (!Array.isArray(importedValue)) throw new Error("JSON file must contain a notes array.");
      const imported: GlobalNote[] = importedValue.map((item) => {
        if (!item || typeof item !== "object") throw new Error("JSON contains an invalid note.");
        const record = item as Record<string, unknown>;
        if (typeof record.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(record.date) || !NOTE_CATEGORIES.includes(record.category as typeof NOTE_CATEGORIES[number]) || record.category === "All" || typeof record.note !== "string") {
          throw new Error("Each note needs a valid date, category, and note text.");
        }
        return { date: record.date, category: record.category as GlobalNote["category"], note: record.note, updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : new Date().toISOString() };
      });
      const merged = new Map(globalNotes.map((item) => [`${item.date}|${item.category}`, item]));
      imported.forEach((item) => merged.set(`${item.date}|${item.category}`, item));
      const nextNotes = [...merged.values()].sort((a, b) => a.date.localeCompare(b.date) || a.category.localeCompare(b.category));
      setGlobalNotes(nextNotes);
      localStorage.setItem(GLOBAL_NOTES_STORAGE_KEY, JSON.stringify(nextNotes));
      setNoteMessage(`Imported ${imported.length} note${imported.length === 1 ? "" : "s"}.`);
    } catch (cause) {
      setNoteMessage(cause instanceof Error ? cause.message : "Could not import this JSON file.");
    }
  };

  const outcome = useMemo<
    | {
        panchang: PanchangSnapshot;
        planets: PlanetRow[];
        ascendant: number;
        jd: number;
        epochMs: number;
        error?: undefined;
      }
    | { error: string }
  >(() => {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!y || !m || !d) return { error: "Please select a valid date." };
    try {
      const panchang = computePanchang(
        y,
        m,
        d,
        city.latitude,
        city.longitude,
        city.altitude,
        AYANAMSHA_MODE,
      );
      const { hourUt, epochMs } = localToUtc(dateStr, timeStr, city.timeZone);
      const jd = julianDay(y, m, d, hourUt);
      const planets = computePlanets(jd, AYANAMSHA_MODE);
      const houses = computeHouses(jd, city.latitude, city.longitude, "P", AYANAMSHA_MODE);

      return {
        panchang,
        planets,
        ascendant: houses.ascendant,
        jd,
        epochMs,
      };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  }, [dateStr, timeStr, city]);

  const lagnaHouseLongitude = useMemo(() => {
    if (!("ascendant" in outcome) || !outcome.ascendant) return "—";
    const withinSign = ((outcome.ascendant % 30) + 30) % 30;
    return formatDms(withinSign);
  }, [outcome]);

  const lagnaTimes = useMemo(() => {
    if (!("ascendant" in outcome) || !outcome.ascendant) return "—";
    try {
      const span = findAscendantSignSpan(
        outcome.jd,
        outcome.epochMs,
        outcome.ascendant,
        city.latitude,
        city.longitude,
      );
      const midpoint = (span.startMs + span.endMs) / 2;
      const bestStart = midpoint - 30 * 60_000;
      const bestEnd = midpoint + 30 * 60_000;
      const timeFmt = new Intl.DateTimeFormat("en-GB", {
        timeZone: city.timeZone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      });
      return {
        span: `${timeFmt.format(new Date(span.startMs))} to ${timeFmt.format(new Date(span.endMs))}`,
        best: `${timeFmt.format(new Date(bestStart))} to ${timeFmt.format(new Date(bestEnd))}`,
      };
    } catch {
      return { span: "—", best: "—" };
    }
  }, [outcome, city]);

  const masa = useMemo(() => {
    if (!("panchang" in outcome)) return null;
    try {
      return calculateLunarMasa(outcome.panchang);
    } catch {
      return null;
    }
  }, [outcome]);

  const currentMuhurtha = useMemo(() => {
    if (!("panchang" in outcome)) return null;
    try {
      return getCurrentMuhurtha(outcome.panchang, outcome.epochMs, dateStr, city);
    } catch {
      return null;
    }
  }, [outcome, dateStr, city]);

  const panchaka = useMemo(() => {
    if (!("panchang" in outcome)) return null;
    return calculatePanchaka(outcome.planets, outcome.ascendant, outcome.panchang.vara);
  }, [outcome]);

  const masaAuspicious = masa
    ? settings.panchanga.masa.includes(masa.isAdhika ? "Adhika" : masa.month)
    : false;
  const tithiAuspicious = "panchang" in outcome && settings.panchanga.tithi.includes(outcome.panchang.tithi.index);
  const varaAuspicious = "panchang" in outcome && settings.panchanga.vara.includes(outcome.panchang.vara);
  const nakshatraAuspicious = "panchang" in outcome && settings.panchanga.nakshatra.includes(outcome.panchang.nakshatra.index);
  const yogaAuspicious = "panchang" in outcome && settings.panchanga.yoga.includes(outcome.panchang.yoga.index);
  const karanaAuspicious = "panchang" in outcome && settings.panchanga.karana.includes(outcome.panchang.karana.name);
  const venusCombust = "planets" in outcome && outcome.planets.some((planet) => planet.name === "Venus" && planet.isCombust);
  const jupiterCombust = "planets" in outcome && outcome.planets.some((planet) => planet.name === "Jupiter" && planet.isCombust);
  const combustionLabel = venusCombust && jupiterCombust
    ? "SK-GU Combst"
    : venusCombust
      ? "SK Combst"
      : jupiterCombust
        ? "Gu Combst"
        : "";
  const currentMoonSign = "planets" in outcome ? rashiIndex(outcome.planets.find((planet) => planet.name === "Moon")?.longitude ?? 0) : 0;
  const personBala = "panchang" in outcome ? balaPeople.map((person) => calculatePersonBala(person, outcome.panchang.nakshatra.index, currentMoonSign)) : [null, null];
  const varjyamWindows = useMemo(() => {
    if (!("planets" in outcome)) return [];
    const moon = outcome.planets.find((planet) => planet.name === "Moon");
    return moon ? calculateVarjyamWindows(outcome.jd, outcome.epochMs, moon.longitude) : [];
  }, [outcome]);
  const sankrantiWindow = useMemo(() => {
    if (!("planets" in outcome)) return null;
    const sun = outcome.planets.find((planet) => planet.name === "Sun");
    return sun ? findSankrantiWindow(outcome.jd, outcome.epochMs, sun.longitude) : null;
  }, [outcome]);
  const muhurthaDoshas = "planets" in outcome
    ? calculateMuhurthaDoshas(outcome.planets, outcome.ascendant, dateStr, outcome.epochMs, outcome.panchang.sunrise, outcome.panchang.sunset, outcome.panchang.muhurats, varjyamWindows, sankrantiWindow, currentMuhurtha ? { name: currentMuhurtha.name, start: currentMuhurtha.start, end: currentMuhurtha.end } : null, city.timeZone, city.key, eclipseEvents).filter((dosha) => settings.muhurtha[dosha.key])
    : [];
  if (showSettings) {
    return (
      <SettingsPage
        settings={settings}
        eclipseEvents={eclipseEvents}
        onEclipseEventsChange={setEclipseEvents}
        onChange={(nextSettings) => {
          if (nextSettings.defaultCityKey !== settings.defaultCityKey) {
            setCityKey(nextSettings.defaultCityKey);
          }
          setSettings(nextSettings);
        }}
        onBack={() => setShowSettings(false)}
      />
    );
  }

  if (showFinder) {
    return (
      <MuhurthaFinderPage
        onBack={() => setShowFinder(false)}
        onSelectDate={(selectedDate, selectedCityKey, selectedTime) => {
          setDateStr(selectedDate);
          setCityKey(selectedCityKey);
          if (selectedTime) {
            setTimeStr(selectedTime);
          }
          setSelectedPanchangaDate("");
          setShowFinder(false);
        }}
        calculateMasa={calculateLunarMasa}
        balaPeople={balaPeople}
        onBalaPeopleChange={setBalaPeople}
      />
    );
  }

  if (showPanchanga) {
    return <PanchangaPage onBack={() => { setSavedPanchangaTables(readSavedPanchangaTables()); setShowPanchanga(false); }} calculateMasa={calculateLunarMasa} balaPeople={balaPeople} />;
  }

  return (
    <section className="panel muhurtha-shell">
      <div className="page-header muhurtha-page-header">
        <div className="muhurtha-title-actions">
          <div className="muhurtha-title" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <img src="/logo.png" alt="e-Muhurtha" style={{ height: "42px", width: "42px", borderRadius: "8px", objectFit: "contain" }} />
            <div>
              <span className="eyebrow">Astrology Dashboard</span>
              <h1>e-Muhurtha</h1>
            </div>
          </div>
          <div className="muhurtha-nav-buttons">
            <button className="panchanga-nav-button" type="button" onClick={() => setShowFinder(true)}><span aria-hidden="true">🔍</span> Finder</button>
            <button className="panchanga-nav-button" type="button" onClick={() => setShowPanchanga(true)}><span aria-hidden="true">☼</span> Panchanga</button>
          </div>
        </div>
        <div className="muhurtha-header-controls" aria-label="Date, time, place, and appearance">
          <label className="header-saved-field field-saved-table"><span>Saved table</span><select value={selectedPanchangaTable} onChange={(event) => {
            const table = savedPanchangaTables.find((item) => item.name === event.target.value);
            setSelectedPanchangaTable(event.target.value);
            setSelectedPanchangaRows([]);
            const firstRow = table?.rows.slice().sort((a, b) => a.date.localeCompare(b.date))[0];
            setSelectedPanchangaDate(firstRow?.date ?? "");
            if (table) { setCityKey(cityByKey(table.cityKey).key); if (firstRow) setDateStr(firstRow.date); }
          }}><option value="">Select table</option>{savedPanchangaTables.map((table) => <option key={table.name} value={table.name}>{table.name}</option>)}</select></label>
          <label className="header-saved-field field-table-date"><span>Table date</span><select value={selectedPanchangaDate} disabled={!currentPanchangaTable} onChange={(event) => { setSelectedPanchangaDate(event.target.value); setDateStr(event.target.value); }}><option value="">Select date</option>{currentPanchangaTable?.rows.slice().sort((a, b) => a.date.localeCompare(b.date)).map((row) => <option key={row.date} value={row.date}>{dateLabel(row.date)}</option>)}</select></label>
          <label className="header-saved-field field-date">
            <span>Date</span>
            <input aria-label="Date" type="date" value={dateStr} onChange={(e) => { setDateStr(e.target.value); setSelectedPanchangaDate(""); }} />
          </label>
          <label className="header-saved-field field-time">
            <span>Time</span>
            <input aria-label="Time" type="time" value={timeStr} onChange={(e) => setTimeStr(e.target.value)} />
          </label>
          <div className="header-place-settings-wrap">
            <label className="header-saved-field field-place">
              <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>City / Place</span>
                <button
                  type="button"
                  onClick={() => setShowMapModal(true)}
                  title="Search place worldwide"
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--gold)",
                    cursor: "pointer",
                    padding: "0 2px",
                    fontSize: "10px",
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "2px",
                  }}
                >
                  🔍 Search Place
                </button>
              </span>
              <select
                aria-label="Place"
                value={cityKey}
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
                    <option key={c.key} value={c.key}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
                {allCities.filter((c) => c.isCustom).length > 0 && (
                  <optgroup label="Custom Places">
                    {allCities
                      .filter((c) => c.isCustom)
                      .map((c) => (
                        <option key={c.key} value={c.key}>
                          📍 {c.name}
                        </option>
                      ))}
                  </optgroup>
                )}
                <option value="__open_map__">🔍 + Search Place...</option>
              </select>
            </label>
            <button className="theme-toggle header-icon-button" type="button" aria-label="Open settings" title="Settings" onClick={() => setShowSettings(true)}>⚙</button>
          </div>
        </div>
      </div>

      {"error" in outcome && outcome.error && <div className="error">⚠ï¸ {outcome.error}</div>}

      {"panchang" in outcome && outcome.panchang && (
        <div className="muhurtha-layout">
          <div className="muhurtha-left-column">
            <CollapsibleSection id="panchang" title="Panchang">
              <div className="text-list">
                <div className={`data-row ${masa ? (masaAuspicious ? "panchanga-auspicious" : "panchanga-inauspicious") : ""}`}><span>Maasa</span><strong>{masa?.name ?? "—"}{masa && <PanchangaStatus auspicious={masaAuspicious} />}{combustionLabel && <span className="combustion-note">({combustionLabel})</span>}</strong></div>
                <div className={`data-row ${tithiAuspicious ? "panchanga-auspicious" : "panchanga-inauspicious"}`}><span>Tithi</span><div className="data-value"><strong>{outcome.panchang.tithi.index <= 15 ? "Shukla" : "Krishna"} {outcome.panchang.tithi.name}<PanchangaStatus auspicious={tithiAuspicious} /></strong><small>Ends {formatClock(outcome.panchang.tithi.end, city.timeZone)}</small></div></div>
                <div className={`data-row ${varaAuspicious ? "panchanga-auspicious" : "panchanga-inauspicious"}`}><span>Weekday</span><strong>{outcome.panchang.vara}<PanchangaStatus auspicious={varaAuspicious} /></strong></div>
                <div className={`data-row ${nakshatraAuspicious ? "panchanga-auspicious" : "panchanga-inauspicious"}`}><span>Nakshatra</span><div className="data-value"><strong>{outcome.panchang.nakshatra.name}<PanchangaStatus auspicious={nakshatraAuspicious} /></strong><small>Ends {formatClock(outcome.panchang.nakshatra.end, city.timeZone)}</small></div></div>
                <div className={`data-row ${yogaAuspicious ? "panchanga-auspicious" : "panchanga-inauspicious"}`}><span>Yoga</span><div className="data-value"><strong>{outcome.panchang.yoga.name}<PanchangaStatus auspicious={yogaAuspicious} /></strong><small>Ends {formatClock(outcome.panchang.yoga.end, city.timeZone)}</small></div></div>
                <div className={`data-row ${karanaAuspicious ? "panchanga-auspicious" : "panchanga-inauspicious"}`}><span>Karana</span><div className="data-value"><strong>{outcome.panchang.karana.name}<PanchangaStatus auspicious={karanaAuspicious} /></strong><small>Ends {formatClock(outcome.panchang.karana.end, city.timeZone)}</small></div></div>
                <div className="data-row"><span>Sunrise</span><strong>{formatClock(outcome.panchang.sunrise, city.timeZone)}</strong></div>
                <div className="data-row"><span>Sunset</span><strong>{formatClock(outcome.panchang.sunset, city.timeZone)}</strong></div>
              </div>
            </CollapsibleSection>
            <CollapsibleSection id="muhurtha-windows" title="Muhurtha windows">
              <div className="text-list compact-list">
                {outcome.panchang.muhurats.map((m) => (
                  <div key={m.name} className="data-row inline-row">
                    <span>{m.name}</span>
                    <strong>{formatClock(m.start, city.timeZone)}</strong>
                    <small>to {formatClock(m.end, city.timeZone)}</small>
                  </div>
                ))}
              </div>
            </CollapsibleSection>
          </div>

          <div className="muhurtha-middle-column">
            <CollapsibleSection id="lagna-details" title="Lagna details" className="info-panel" headerActions={<div className="bala-settings-anchor" ref={balaSettingsRef}>
                <button className="chart-settings-button" type="button" aria-label="Tarabala and Chandrabala settings" title="Tarabala and Chandrabala" aria-expanded={showBalaSettings} onClick={() => setShowBalaSettings((open) => !open)}>⚙</button>
                {showBalaSettings && <div className="bala-settings-popover" role="dialog" aria-label="Tarabala and Chandrabala settings">
                  <strong>Tarabala &amp; Chandrabala</strong>
                  <button className="bala-clear-button" type="button" onClick={() => setBalaPeople([emptyBalaPerson(), emptyBalaPerson()])}>Clear all</button>
                  {[0, 1].map((personIndex) => <div className="bala-person-fields" key={personIndex}>
                    <span>{personIndex === 0 ? "1st person" : "2nd person"}</span>
                    <label><span>Nakshatra</span><select aria-label={`${personIndex === 0 ? "1st" : "2nd"} person Nakshatra`} value={balaPeople[personIndex].nakshatra} onChange={(event) => setBalaPeople((current) => current.map((person, index) => index === personIndex ? { ...person, nakshatra: event.target.value } : person) as [BalaPerson, BalaPerson])}><option value="">Optional</option>{NAKSHATRAS.map((name) => <option key={name}>{name}</option>)}</select></label>
                    <label><span>Pada</span><select aria-label={`${personIndex === 0 ? "1st" : "2nd"} person Pada`} value={balaPeople[personIndex].pada} onChange={(event) => setBalaPeople((current) => current.map((person, index) => index === personIndex ? { ...person, pada: event.target.value ? Number(event.target.value) : "" } : person) as [BalaPerson, BalaPerson])}><option value="">Optional</option>{PADAS.map((pada) => <option key={pada} value={pada}>{pada}</option>)}</select></label>
                  </div>)}
                  <small>Choose both details for a person to see their bala. Rashi is derived from Nakshatra and Pada.</small>
                </div>}
              </div>}>
              <div className="text-list">
                <div className="data-row"><span>Lagna long</span><strong>{lagnaHouseLongitude}</strong></div>
                <div className="data-row"><span>Lagna span</span><strong>{typeof lagnaTimes === "string" ? lagnaTimes : lagnaTimes.span}</strong></div>
                <div className="data-row"><span>Lagna (Best)</span><strong>{typeof lagnaTimes === "string" ? lagnaTimes : lagnaTimes.best}</strong></div>
                {currentMuhurtha && <div className={`data-row muhurtha-quality-${currentMuhurtha.qualityClass}`}><span>Muhurtha</span><div className="data-value"><strong>{currentMuhurtha.name} <small className="muhurtha-quality-label">({currentMuhurtha.quality})</small></strong><small>{formatClock(currentMuhurtha.start, city.timeZone)} to {formatClock(currentMuhurtha.end, city.timeZone)}</small></div></div>}
                {panchaka && settings.muhurtha.badPanchakam && <div className={`data-row muhurtha-quality-${panchaka.isRahita ? "good" : "bad"}`}><span>Panchaka</span><div className="data-value"><strong>{panchaka.name}</strong><small>{panchaka.isRahita ? "Auspicious" : "Inauspicious"} · remainder {panchaka.remainder}</small></div></div>}
                {personBala.map((bala, index) => bala && <div className="data-row bala-row" key={index}><span className="bala-person-label">{index === 0 ? "1st person" : "2nd person"}<small>{balaPeople[index].nakshatra}-{balaPeople[index].pada}</small></span><div className="data-value"><strong>Tarabala: {bala.taraName} ({bala.taraNumber})</strong><small><span className={bala.taraGood ? "bala-good" : "bala-bad"}>{bala.taraGood ? "Favourable" : "Unfavourable"}</span> · Chandrabala: {ordinal(bala.chandraNumber)} from birth Rashi (<span className={bala.chandraGood ? "bala-good" : "bala-bad"}>{bala.chandraGood ? "Favourable" : "Unfavourable"}</span>)</small></div></div>)}
              </div>
            </CollapsibleSection>

            {muhurthaDoshas.length > 0 && <CollapsibleSection id="muhurtha-doshas" title="Muhurtha Doshas" className="muhurtha-doshas">
              <div className="text-list">
                {muhurthaDoshas.map((dosha) => <div className="data-row muhurtha-quality-bad" key={dosha.key}><div className="data-value"><strong>{dosha.name}</strong><small>{dosha.detail}</small></div></div>)}
              </div>
            </CollapsibleSection>}

          </div>

          <div className="muhurtha-right-column">
            <div className="chart-panel">
              <div className="chart-header">
                <span>{chartOptions.showD9 ? "D9 Chart" : "D1 Chart"}</span>
                <div className="chart-header-actions">
                  <div className="chart-settings-anchor" ref={chartSettingsRef}>
                  <button
                    className="chart-settings-button"
                    type="button"
                    aria-label="D1 chart display settings"
                    aria-expanded={showChartSettings}
                    onClick={() => setShowChartSettings((open) => !open)}
                  >
                    ⚙
                  </button>
                  {showChartSettings && (
                    <div className="chart-settings-popover" role="group" aria-label="Chart display options">
                      <label><input type="checkbox" checked={chartOptions.showLongitudes} onChange={(event) => setChartOptions((current) => ({ ...current, showLongitudes: event.target.checked }))} />Planet Longitude</label>
                      <label><input type="checkbox" checked={chartOptions.showD9} onChange={(event) => setChartOptions((current) => ({ ...current, showD9: event.target.checked }))} />Display D9</label>
                    </div>
                  )}
                  </div>
                  <button
                    className="section-collapse-button"
                    type="button"
                    aria-expanded={!chartCollapsed}
                    aria-label={`${chartCollapsed ? "Expand" : "Collapse"} chart`}
                    title={chartCollapsed ? "Expand chart" : "Collapse chart"}
                    onClick={() => setChartCollapsed((value) => !value)}
                  >
                    {chartCollapsed ? "+" : "−"}
                  </button>
                </div>
              </div>
              {!chartCollapsed && <SouthIndianChart
                planets={outcome.planets}
                ascendant={outcome.ascendant}
                division={chartOptions.showD9 ? 9 : 1}
                showLongitudes={chartOptions.showLongitudes}
              />}
              <label className="muhurtha-date-note"><span>Notes for {dateLabel(noteDate)}{noteCategory === "All" ? " — All categories" : ` — ${noteCategory}`}</span><textarea value={noteDraft} readOnly={noteCategory === "All"} placeholder={noteCategory === "All" ? "No notes saved for this date." : "Write a note for the selected date…"} onChange={(event) => setNoteDraft(event.target.value)} /></label>
              <div className="muhurtha-global-note-actions"><label><span>Category</span><select value={noteCategory} onChange={(event) => { setNoteCategory(event.target.value as typeof NOTE_CATEGORIES[number]); setNoteMessage(""); }}>{NOTE_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}</select></label><button type="button" disabled={noteCategory === "All"} onClick={saveGlobalNote}>Save</button><button type="button" onClick={exportGlobalNotes}>Export JSON</button><button type="button" onClick={() => document.getElementById("global-notes-json-import")?.click()}>Import JSON</button><input id="global-notes-json-import" type="file" accept=".json,application/json" hidden onChange={(event) => { void importGlobalNotes(event.target.files?.[0]); event.currentTarget.value = ""; }} /></div>
              {noteMessage && <p className="muhurtha-global-note-message" role="status">{noteMessage}</p>}
            </div>
          </div>
          {currentPanchangaTable && <section className="muhurtha-saved-table section-block" aria-label={`Saved Panchanga table ${currentPanchangaTable.name}`}>
            <div className="section-heading"><h2>{currentPanchangaTable.name}</h2><div className="section-heading-actions"><span className="muhurtha-table-row-count">{showAuspiciousPanchangaRows ? currentPanchangaTable.rows.filter(isPanchangaRowAuspicious).length : currentPanchangaTable.rows.length} rows</span><label className="muhurtha-apply-global-label"><span>Category</span><select aria-label="Global notes category to apply" value={globalNotesApplyCategory} onChange={(event) => setGlobalNotesApplyCategory(event.target.value as typeof NOTE_CATEGORIES[number])}>{NOTE_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}</select></label><button className="panchanga-table-action" type="button" onClick={applyGlobalNotesToTable}>Apply Global Notes</button><button className="panchanga-table-action" type="button" onClick={clearCurrentTableNotes}>Clear Notes</button><button className="panchanga-table-action" type="button" aria-pressed={showAuspiciousPanchangaRows} onClick={() => setShowAuspiciousPanchangaRows((shown) => !shown)}>{showAuspiciousPanchangaRows ? "Show All Rows" : "Auspicious Dates Only"}</button><button className="panchanga-table-action" type="button" disabled={!selectedPanchangaRows.length} onClick={exportSelectedPanchangaRows}>Export Selected CSV ({selectedPanchangaRows.length})</button><button className="panchanga-delete-selected" type="button" disabled={!selectedPanchangaRows.length} onClick={deleteSelectedPanchangaRows}>Delete Selected Rows ({selectedPanchangaRows.length})</button></div></div>
            {tableNotesMessage && <p className="muhurtha-global-note-message" role="status">{tableNotesMessage}</p>}
            {currentPanchangaTable.balaPeople && <div className="muhurtha-table-bala-profile">{currentPanchangaTable.balaPeople.map((person, index) => person.nakshatra && person.pada ? <span key={index}>{index === 0 ? "First person" : "Second person"}: {person.nakshatra} — Pada {person.pada}</span> : null)}</div>}
            <p className="muhurtha-table-edit-hint">Notes can be edited directly in the table. Changes are saved automatically.</p>
            <div className="panchanga-table-wrap"><table className="panchanga-table muhurtha-saved-panchanga-table">
              <thead><tr><th className="panchanga-check-cell"><input type="checkbox" aria-label="Select or deselect all saved rows" checked={currentPanchangaTable.rows.length > 0 && selectedPanchangaRows.length === currentPanchangaTable.rows.length} onChange={(event) => setSelectedPanchangaRows(event.target.checked ? currentPanchangaTable.rows.map((row) => row.date) : [])} /></th><th>Date</th><th>Weekday</th><th>Combustion</th><th>Maasa</th><th>Paksha-Tithi</th><th>Nakshatra</th><th>Yoga</th><th>Karana</th><th>Sunrise</th>{currentPanchangaTable.balaPeople?.flatMap((person, index) => person.nakshatra && person.pada ? [`${index === 0 ? "1st" : "2nd"} Tarabala`, `${index === 0 ? "1st" : "2nd"} Chandrabala`] : []).map((heading) => <th key={heading}>{heading}</th>)}<th>Notes</th></tr></thead>
              <tbody>{currentPanchangaTable.rows.slice().sort((a, b) => a.date.localeCompare(b.date)).filter((row) => !showAuspiciousPanchangaRows || isPanchangaRowAuspicious(row)).map((row) => {
                const panchang = row.panchang;
                const weekdayIndex = new Date(`${row.date}T00:00:00Z`).getUTCDay();
                const auspicious = panchang && row.masa ? { vara: settings.panchanga.vara.includes(["Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"][weekdayIndex]), masa: settings.panchanga.masa.includes(row.masa.startsWith("Adhika ") ? "Adhika" : row.masa.replace(/^Nija\s+/, "")), tithi: settings.panchanga.tithi.includes(panchang.tithi.index), nakshatra: settings.panchanga.nakshatra.includes(panchang.nakshatra.index), yoga: settings.panchanga.yoga.includes(panchang.yoga.index), karana: settings.panchanga.karana.includes(panchang.karana.name) } : null;
                const rowIsAuspicious = isPanchangaRowAuspicious(row);
                return <tr key={row.date}>
                  <td className="panchanga-check-cell"><input type="checkbox" aria-label={`Select saved row ${row.date}`} checked={selectedPanchangaRows.includes(row.date)} onChange={(event) => setSelectedPanchangaRows((selected) => event.target.checked ? [...selected, row.date] : selected.filter((date) => date !== row.date))} /></td>
                  <td className={`panchanga-date ${rowIsAuspicious ? "date-auspicious" : ""}`}>{dateLabel(row.date)}</td><td className={auspicious ? auspicious.vara ? "value-auspicious" : "value-inauspicious" : ""}>{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][weekdayIndex]}</td><td className={row.combustion && row.combustion !== "—" ? "value-inauspicious" : ""}>{row.combustion ?? "—"}</td><td className={auspicious ? auspicious.masa ? "value-auspicious" : "value-inauspicious" : ""}>{row.masa ?? "—"}</td>
                  <td className={auspicious ? auspicious.tithi ? "value-auspicious" : "value-inauspicious" : ""}>{panchang ? `${panchang.tithi.index <= 15 ? "Shukla" : "Krishna"} ${panchang.tithi.name}` : "—"}</td><td className={auspicious ? auspicious.nakshatra ? "value-auspicious" : "value-inauspicious" : ""}>{panchang?.nakshatra.name ?? "—"}</td><td className={auspicious ? auspicious.yoga ? "value-auspicious" : "value-inauspicious" : ""}>{panchang?.yoga.name ?? "—"}</td><td className={auspicious ? auspicious.karana ? "value-auspicious" : "value-inauspicious" : ""}>{panchang?.karana.name ?? "—"}</td><td>{panchang ? formatClock(panchang.sunrise, city.timeZone) : "—"}</td>
                  {currentPanchangaTable.balaPeople?.map((person, index) => person.nakshatra && person.pada ? <Fragment key={`${row.date}-bala-${index}`}><td className={row.balaValues?.[index]?.taraGood ? "value-auspicious" : "value-inauspicious"}>{row.balaValues?.[index]?.taraName ?? "—"}</td><td className={row.balaValues?.[index]?.chandraGood ? "value-auspicious" : "value-inauspicious"}>{row.balaValues?.[index]?.chandraNumber ?? "—"}</td></Fragment> : null)}
                  <td><input className="panchanga-note" aria-label={`Edit note for ${row.date}`} value={row.note ?? ""} onChange={(event) => updateSavedPanchangaNote(row.date, event.target.value)} /></td>
                </tr>;
              })}</tbody>
            </table></div>
          </section>}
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
          <img src="/logo.png" alt="e-Muhurtha" style={{ height: "18px", width: "18px", objectFit: "contain", borderRadius: "4px" }} />
          <strong style={{ color: "var(--text)" }}>e-Muhurtha</strong>
          <span>• Vedic Astrology &amp; Panchangam Suite</span>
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

const LUNAR_MONTHS_BY_INGRESS = [
  "Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada",
  "Ashwayuja", "Kartika", "Margashira", "Pausha", "Magha", "Phalguna",
];

function getCurrentMuhurtha(
  panchang: PanchangSnapshot,
  selectedMs: number,
  dateStr: string,
  city: ReturnType<typeof cityByKey>,
) {
  let start: number;
  let end: number;
  let firstIndex: number;
  let weekdayAnchor: number;

  if (selectedMs < panchang.sunrise) {
    const previousDate = offsetIsoDate(dateStr, -1);
    const [year, month, day] = previousDate.split("-").map(Number);
    const previous = computePanchang(year, month, day, city.latitude, city.longitude, city.altitude, AYANAMSHA_MODE);
    start = previous.sunset;
    end = panchang.sunrise;
    firstIndex = 15;
    weekdayAnchor = previous.sunrise;
  } else if (selectedMs >= panchang.sunset) {
    const nextDate = offsetIsoDate(dateStr, 1);
    const [year, month, day] = nextDate.split("-").map(Number);
    const next = computePanchang(year, month, day, city.latitude, city.longitude, city.altitude, AYANAMSHA_MODE);
    start = panchang.sunset;
    end = next.sunrise;
    firstIndex = 15;
    weekdayAnchor = panchang.sunrise;
  } else {
    start = panchang.sunrise;
    end = panchang.sunset;
    firstIndex = 0;
    weekdayAnchor = panchang.sunrise;
  }

  if (!(end > start)) throw new Error("Invalid sunrise/sunset interval for Muhurtha calculation.");
  const slot = Math.min(14, Math.max(0, Math.floor(((selectedMs - start) / (end - start)) * 15)));
  const index = firstIndex + slot;
  const base = MUHURTHA_NAMES[index];
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: city.timeZone, weekday: "long" }).format(new Date(weekdayAnchor));
  const exception = (base.name === "Vidhi" && (weekday === "Monday" || weekday === "Friday"))
    || (base.name === "Aryamana" && weekday === "Sunday");
  const quality = exception ? "Not auspicious today" : base.quality;
  const qualityClass = exception || base.quality === "Bad"
    ? "bad"
    : base.quality === "Good"
      ? "good"
      : base.quality === "Auspicious"
        ? "auspicious"
        : "very-auspicious";
  const slotLength = (end - start) / 15;
  return {
    name: base.name,
    quality,
    qualityClass,
    start: start + slot * slotLength,
    end: start + (slot + 1) * slotLength,
  };
}

function calculatePanchaka(planets: PlanetRow[], ascendant: number, vara: string) {
  const sun = planets.find((planet) => planet.name === "Sun");
  const moon = planets.find((planet) => planet.name === "Moon");
  const weekdayNumbers: Record<string, number> = {
    Ravivara: 1,
    Somavara: 2,
    Mangalavara: 3,
    Budhavara: 4,
    Guruvara: 5,
    Shukravara: 6,
    Shanivara: 7,
  };
  const weekday = weekdayNumbers[vara];
  if (!sun || !moon || !weekday) return null;

  const elongation = ((moon.longitude - sun.longitude) % 360 + 360) % 360;
  const tithi = Math.floor(elongation / 12) + 1;
  const nakshatra = Math.floor(moon.longitude / (360 / 27)) + 1;
  const lagna = rashiIndex(ascendant) + 1;
  const remainder = (tithi + weekday + nakshatra + lagna) % 9;
  const doshaNames: Record<number, string> = {
    1: "Mrityu Panchaka",
    2: "Agni Panchaka",
    4: "Raja Panchaka",
    6: "Chora Panchaka",
    8: "Roga Panchaka",
  };
  return {
    name: doshaNames[remainder] ?? "Panchaka Rahita",
    remainder,
    isRahita: !doshaNames[remainder],
  };
}

function offsetIsoDate(dateStr: string, offset: number): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function calculateLunarMasa(panchang: PanchangSnapshot): { name: string; month: string; isAdhika: boolean } {
  const sunriseJd = panchang.sunrise / 86_400_000 + 2440587.5;
  const sun = panchang.planets.find((planet) => planet.name === "Sun");
  const moon = panchang.planets.find((planet) => planet.name === "Moon");
  if (!sun || !moon) throw new Error("Sun and Moon positions are required to determine Maasa.");
  const phase = ((moon.longitude - sun.longitude) % 360 + 360) % 360;
  const previousNewMoon = findNewMoonJd(sunriseJd, phase, true);
  const nextNewMoon = findNewMoonJd(sunriseJd, phase, false);
  const solarSignAt = (jd: number) => {
    const sunPosition = computePlanets(jd, AYANAMSHA_MODE).find((planet) => planet.name === "Sun");
    if (!sunPosition) throw new Error("Sun position unavailable.");
    return Math.floor((((sunPosition.longitude % 360) + 360) % 360) / 30);
  };
  const previousSign = solarSignAt(previousNewMoon);
  const nextSign = solarSignAt(nextNewMoon);
  const isAdhika = previousSign === nextSign;
  const monthIndex = isAdhika ? (nextSign + 1) % 12 : nextSign;
  const month = LUNAR_MONTHS_BY_INGRESS[monthIndex];
  return { name: isAdhika ? `Adhika ${month}` : month, month, isAdhika };
}

function PanchangaStatus({ auspicious }: { auspicious: boolean }) {
  const label = auspicious ? "Auspicious" : "Inauspicious";
  return <span className={`panchanga-mark ${auspicious ? "" : "inauspicious"}`} role="img" aria-label={label} title={label}>{auspicious ? "✓" : "✕"}</span>;
}

function findNewMoonJd(anchorJd: number, anchorPhase: number, previous: boolean): number {
  const synodicRate = 360 / 29.530588853;
  const target = previous ? 0 : 360;
  const estimatedOffset = previous ? -anchorPhase / synodicRate : (360 - anchorPhase) / synodicRate;
  const samples = Array.from({ length: 17 }, (_, index) => {
    const offset = estimatedOffset - 2 + index * 0.25;
    const jd = anchorJd + offset;
    const planets = offset === 0 ? null : computePlanets(jd, AYANAMSHA_MODE);
    const rawPhase = planets
      ? ((planets.find((planet) => planet.name === "Moon")!.longitude - planets.find((planet) => planet.name === "Sun")!.longitude) % 360 + 360) % 360
      : anchorPhase;
    const expectedPhase = anchorPhase + offset * synodicRate;
    const unwrappedPhase = rawPhase + 360 * Math.round((expectedPhase - rawPhase) / 360);
    return { jd, phase: unwrappedPhase };
  });
  const bracket = samples.findIndex((sample, index) =>
    index < samples.length - 1 && sample.phase <= target && samples[index + 1].phase >= target,
  );
  if (bracket < 0) throw new Error("Could not locate a new moon around the selected date.");

  let low = samples[bracket].jd;
  let high = samples[bracket + 1].jd;
  for (let iteration = 0; iteration < 26; iteration++) {
    const middle = (low + high) / 2;
    const planets = computePlanets(middle, AYANAMSHA_MODE);
    const moonLongitude = planets.find((planet) => planet.name === "Moon")!.longitude;
    const sunLongitude = planets.find((planet) => planet.name === "Sun")!.longitude;
    const rawPhase = ((moonLongitude - sunLongitude) % 360 + 360) % 360;
    const phase = rawPhase + 360 * Math.round((target - rawPhase) / 360);
    if (phase < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

function findAscendantSignSpan(
  jd: number,
  epochMs: number,
  ascendant: number,
  latitude: number,
  longitude: number,
): { startMs: number; endMs: number } {
  const stepMinutes = 10;
  const rangeMinutes = 360;
  const sampleCount = (rangeMinutes * 2) / stepMinutes;
  const center = sampleCount / 2;
  const offsets = Array.from(
    { length: sampleCount + 1 },
    (_, index) => (index - center) * stepMinutes,
  );
  const raw = offsets.map((offset) =>
    offset === 0
      ? ascendant
      : computeHouses(jd + offset / 1440, latitude, longitude, "P", AYANAMSHA_MODE).ascendant,
  );
  const signedDelta = (delta: number) => ((delta + 540) % 360) - 180;
  const unwrapped = new Array<number>(raw.length);
  unwrapped[center] = ((ascendant % 360) + 360) % 360;

  for (let index = center + 1; index < raw.length; index++) {
    unwrapped[index] = unwrapped[index - 1] + signedDelta(raw[index] - raw[index - 1]);
  }
  for (let index = center - 1; index >= 0; index--) {
    unwrapped[index] = unwrapped[index + 1] - signedDelta(raw[index + 1] - raw[index]);
  }

  const startBoundary = Math.floor(unwrapped[center] / 30) * 30;
  const endBoundary = startBoundary + 30;
  const refine = (target: number) => {
    let bracket = -1;
    for (let index = 0; index < unwrapped.length - 1; index++) {
      if (unwrapped[index] <= target && unwrapped[index + 1] >= target) {
        bracket = index;
        break;
      }
    }
    if (bracket < 0) throw new Error("Could not find a Lagna sign boundary.");

    let low = offsets[bracket];
    let high = offsets[bracket + 1];
    let lowValue = unwrapped[bracket];
    let highValue = unwrapped[bracket + 1];
    for (let iteration = 0; iteration < 24; iteration++) {
      const middle = (low + high) / 2;
      const expected = lowValue + ((highValue - lowValue) * (middle - low)) / (high - low);
      const value = computeHouses(
        jd + middle / 1440,
        latitude,
        longitude,
        "P",
        AYANAMSHA_MODE,
      ).ascendant;
      const lifted = value + 360 * Math.round((expected - value) / 360);
      if (lifted < target) {
        low = middle;
        lowValue = lifted;
      } else {
        high = middle;
        highValue = lifted;
      }
    }
    return epochMs + ((low + high) / 2) * 60_000;
  };

  return { startMs: refine(startBoundary), endMs: refine(endBoundary) };
}

const GRID_MAP: Record<number, { row: number; col: number }> = {
  11: { row: 1, col: 1 },
  0: { row: 1, col: 2 },
  1: { row: 1, col: 3 },
  2: { row: 1, col: 4 },
  3: { row: 2, col: 4 },
  4: { row: 3, col: 4 },
  5: { row: 4, col: 4 },
  6: { row: 4, col: 3 },
  7: { row: 4, col: 2 },
  8: { row: 4, col: 1 },
  9: { row: 3, col: 1 },
  10: { row: 2, col: 1 },
};

function SouthIndianChart({ planets, ascendant, division = 1, showLongitudes = false }: { planets: PlanetRow[]; ascendant: number; division?: 1 | 9; showLongitudes?: boolean }) {
  const chartLongitude = division === 9 ? navamsaLongitude : (longitude: number) => longitude;
  const ascRashi = rashiIndex(chartLongitude(ascendant));
  const rashiMap: Record<number, { label: string; retrograde?: boolean; combust?: boolean; degree?: number }[]> = {};
  for (let i = 0; i < 12; i++) rashiMap[i] = [];
  rashiMap[ascRashi].push({
    label: "Asc",
    degree: Math.floor(chartLongitude(ascendant) % 30),
  });
  for (const p of planets) {
    const short = planetShortMap[p.name] ?? p.name.slice(0, 2).toUpperCase();
    const isNode = p.name === "Rahu" || p.name === "Ketu";
    rashiMap[rashiIndex(chartLongitude(p.longitude))].push({
      label: short,
      retrograde: !isNode && p.isRetrograde,
      combust: !isNode && p.isCombust,
      degree: Math.floor(chartLongitude(p.longitude) % 30),
    });
  }

  return (
    <div className="chart-grid">
      {Object.entries(GRID_MAP).map(([rStr, pos]) => {
        const rIdx = Number(rStr);
        const isAsc = rIdx === ascRashi;
        const items = rashiMap[rIdx] || [];
        return (
          <div
            key={rIdx}
            className={`chart-cell ${isAsc ? "cell-asc" : ""}`}
            style={{ gridRow: pos.row, gridColumn: pos.col }}
          >
              <div className="chart-symbols" data-count={items.length} data-longitudes={showLongitudes}>
              {items.map((item, index) => (
                <span
                  className="chart-symbol"
                  key={`${item.label}-${index}`}
                  aria-label={`${item.label}${item.retrograde ? ", retrograde" : ""}${item.combust ? ", combust" : ""}`}
                  title={`${item.label}${item.retrograde ? " · Retrograde" : ""}${item.combust ? " · Combust" : ""}`}
                >
                  {item.label}{item.retrograde && <sup>R</sup>}{item.combust && <sub>C</sub>}{showLongitudes && item.degree !== undefined && <small className="chart-degree">{item.degree}°</small>}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function navamsaLongitude(longitude: number): number {
  const normalized = ((longitude % 360) + 360) % 360;
  const sign = Math.floor(normalized / 30);
  const withinSign = normalized % 30;
  const partSize = 30 / 9;
  const part = Math.floor(withinSign / partSize);
  const navamsaSign = (sign * 9 + part) % 12;
  const withinNavamsa = (withinSign - part * partSize) * 9;
  return navamsaSign * 30 + withinNavamsa;
}
