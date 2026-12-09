import React, { useState, useLayoutEffect, useEffect, useRef } from "react";
import { ArrowDown, ChevronDown, Copy, Maximize2, Minimize2, PanelRightClose, PanelRightOpen, Play, Settings2, Terminal, Trash2, X } from "lucide-react";
import { type AppPageId } from "./Sidebar";
import MapLocationModal from "./MapLocationModal";
import AstroTerminalHelp from "./AstroTerminalHelp";
import { deleteBirthProfile, readBirthProfiles, saveBirthProfile, type BirthProfile } from "../lib/profiles";
import { type ExplorerChart } from "../lib/bhavaExplorer";
import {
  computePanchang,
  computePlanets,
  computeHouses,
  computeBirthPanchanga,
  julianDay,
  engineInfo,
  type PlanetRow,
} from "../engine/panchangam";
import { CITIES, cityByKey, getAllCities, type City } from "../engine/cities";
import { calculateAshtakuta, type AshtakutaCalculation } from "../lib/ashtakuta";
import {
  buildPlanetPosition,
  calculateJataka,
  computeDivisionalChart,
  DIVISIONAL_CHARTS,
  VIMSHOTTARI_LORDS,
} from "../lib/jataka";
import { birthUtcOffsetHours, formatClock, normalizeIsoDate, todayIso } from "../lib/format";
import { EVENT_RULES, MAX_MUHURTHA_SEARCH_DAYS, scanPanchangaDates, type EventType } from "../lib/muhurthaFinder";
import { formatPlanetName, formatPlanetShortName, formatRashiName, readAppSettings, SANSKRIT_PLANET_SHORT } from "../lib/settings";
import { buildManualLearningChart, calculateProfileLearningChart } from "../lib/studentLearningChart";
import { formatTerminalLearning, resolveTerminalGraha } from "../lib/terminalLearning";
import { parseCustomRuleFormula } from "../lib/customRuleParser";
import {
  compareTerminalProfiles,
  evaluateTerminalFormula,
  evaluateTerminalIfCommand,
  evaluateTerminalSavedRules,
  evaluateTerminalWhere,
  explainTerminalFormula,
  extractDateFlag,
  findWhenFormulaMatches,
  findWhenSavedRuleMatches,
  formatTerminalSav,
  formatTerminalTaraBala,
  formatTerminalTemplatesList,
  formatTerminalTimeline,
  formatTerminalWhat,
  formatTerminalYogas,
  getTerminalAutocompleteSuggestions,
  resolveTerminalChartContext,
  resolveTerminalTemplate,
  saveTerminalCustomRule,
  scanTerminalProfiles,
} from "../lib/terminalCustomCommands";
import { COMMAND_GUIDES, GUIDE_ALIASES } from "../lib/terminalCommandGuide";
import "../styles/astroTerminal.css";

export type TerminalTheme = "matrix" | "amber" | "cyber" | "classic" | "light";

const TERMINAL_THEMES = ["classic", "light", "matrix", "amber", "cyber"] as const;

interface CommandMenuItem {
  label: string;
  command?: string;
  action?: "match-picker";
}

interface CommandMenuGroup {
  id: string;
  label: string;
  items: CommandMenuItem[];
}

const COMMAND_MENUS: readonly CommandMenuGroup[] = [
  {
    id: "charts",
    label: "Charts",
    items: [
      { label: "Birth Chart", command: "chart" },
      { label: "Transit Chart", command: "tchart" },
      { label: "Prashna Chart", command: "pchart" },
      { label: "Planets / Grahas", command: "planets" },
      { label: "Vimshottari Dasha", command: "dasha" },
    ],
  },
  {
    id: "almanac",
    label: "Almanac",
    items: [
      { label: "Panchanga", command: "panchang" },
      { label: "Muhurtha", command: "muhurtha" },
      { label: "Find Muhurtha", command: "finder --event marriage" },
      { label: "Find Place", command: "place" },
    ],
  },
  {
    id: "analysis",
    label: "Analysis",
    items: [
      { label: "Daily Snapshot (what)", command: "what" },
      { label: "Classical Yogas", command: "yogas" },
      { label: "SAV Bindus Table", command: "sav" },
      { label: "Event Templates", command: "templates" },
      { label: "10-Year Timeline", command: "timeline 10" },
      { label: "Tara & Chandra Bala", command: "tara" },
      { label: "Saved Rules", command: "rules" },
      { label: "Passed Rules", command: "rules --passed" },
      { label: "Export Log (.md)", command: "export md" },
      { label: "Student Commands", command: "learn" },
      { label: "Command Help", command: "help" },
    ],
  },
  {
    id: "profiles",
    label: "Profiles",
    items: [
      { label: "Saved Profiles", command: "profiles" },
      { label: "Match Profiles", action: "match-picker" },
    ],
  },
];

const STUDENT_COMMAND_HELP = `Student practice
  learn
    Show the student commands and examples.
  practice <La Su Ch Ku Bu Gu Sk Sa Ra Ke>
    Create a practice chart with ten Rashi numbers (Mesha 1 through Meena 12), separated by spaces or commas.
    Example: practice 3 12 9 7 11 8 11 7 4 10
  bhava <1–12>
    Show occupants, incoming full aspects and the Bhava lord. Example: bhava 7
  graha <planet>
    Show placement, lordships, planets in the same Rashi and full aspects. Example: graha Sk
  strength <1–12> <planet>
    Show Bhava Bala, Karaka Bala and Bhava Lord Bala. Example: strength 7 Sk

Before running bhava, graha or strength, use chart, load <number>, or practice.`;

const TERMINAL_COMMAND_HELP = `e-Jataka Astro Terminal

Birth charts, transit, prashna and places
  chart [YYYY-MM-DD] [HH:mm[:ss]] [place] [--navamsha]
    Calculate a birth chart. Use --navamsha or --d9 to also show D9.
    Example: chart 2000-04-01 14:00 Mantralaya
    An unknown place opens the location picker. Select a result to resume the chart.
    With no arguments, chart uses the loaded profile or the current date and time.
  tchart [YYYY-MM-DD] [HH:mm[:ss]] [place] [--navamsha]
    Calculate a Transit (Gocharam) chart for today or the given date, without replacing the loaded birth profile.
  pchart [place] [--navamsha]
    Calculate an instant Prashna chart for the current system date and time.
  place [name]
    Open OpenStreetMap search or enter coordinates manually. Example: place Mantralaya
    After selecting a place, run chart 2000-04-01 14:00 to use it.
  cities [filter]
    List available locations and their keys. Example: cities bengaluru

Saved birth profiles
  profiles
    List saved profiles and their current numbers.
  load <number>
    Activate a saved profile. Example: load 1
  save <name>
    Save the last chart calculated from an explicit date and time. Example: save Practice Chart
  edit <number> <name|date|time|city|gender> <value>
    Update a saved profile. Examples: edit 1 time 14:30 · edit 1 city bengaluru
  delete <number>
    Preview the profile to delete. Example: delete 1
  delete <number> --confirm
    Delete the profile after reviewing the preview. Example: delete 1 --confirm

${STUDENT_COMMAND_HELP}

Other astrology commands
  match [profile number] [profile number]
    Run Ashtakuta matching for two saved profiles. Example: match 1 2
    With no arguments, match uses the first two saved profiles when available.
  panchang [YYYY-MM-DD|today] [city]
    Show Panchanga for the loaded profile's birth date/place, or for today / a given date. Example: panchang today
  muhurtha [YYYY-MM-DD|today] [city]
    Show time windows for the loaded profile's birth date/place, or for today / a given date. Example: muhurtha today
  finder [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--event type] [--city city]
    Screen dates for Panchanga Shuddhi and event conditions. Both dates count (maximum ${MAX_MUHURTHA_SEARCH_DAYS} days).
    The default range is 30 days from the starting date. Events: ${Object.keys(EVENT_RULES).join(", ")}.
    Example: finder --event marriage --from 2026-11-25 --to 2026-12-31 --city hyderabad
    Short form: finder 2026-11-25 2026-12-31
    Panchanga, Muhurtha and Finder use the place selected with place, or the default city in Settings.
  planets [YYYY-MM-DD|today] [HH:mm]
    Show planetary positions for the loaded profile, today, or a given date/time.
  dasha
    Show the Vimshottari Mahadasha schedule.
  MD <Graha> [AD <Graha>]
    Show Antardashas of a Mahadasha, or Pratyantardashas when an Antardasha is given.
    Examples: MD Guru · MD Sk · MD Sk Sa · MD Sk AD Sa
  PD [<MD> <AD>]
    Show Pratyantardashas for the current MD-AD, or for a specified Mahadasha & Antardasha.
    Examples: PD · PD Sk Sa · PD Gu

Custom Jataka Analysis formulas
  check <formula> [--date YYYY-MM-DD]
    Evaluate any Jataka Analyzer custom formula against the active profile or last chart.
    You can also type a valid formula directly without 'check'.
    Examples: check L1 is Strong AND Gu aspects H7
              D9: Sk in R12 OR MD in Gu
              check --date 2026-12-01 T1: Gu from Ch in H5
  rules [--passed|--failed] [--date YYYY-MM-DD] [filter]
    Run all saved Jataka Analyzer custom rules against the active profile or last chart.
    Aliases: check = rule, eval
  scan <formula> [--date YYYY-MM-DD]
    Scan ALL saved birth profiles and list those that satisfy the formula. (Aliases: who, find)
    Example: who Parivartana between L1 and L9
  when <formula|template> [--from YYYY-MM-DD] [--to YYYY-MM-DD]
    Find date windows (up to 30 years, default 180 days) when a transit/dasha formula or built-in template passes.
    Example: when gurubalam --from 2026-11-27 --to 2031-11-27
  where <Planet|Lx|formula> [--date YYYY-MM-DD] [--transit|--prashna]
    Show where a planet/lord sits across D1..D60, T1 and P1, or scan which varga charts satisfy a formula.
    Examples: where Gu · where L7 · where L10 · where L1 is Strong · where Gu is Exalted
              where Association between L9 and L10 · where Gu in H5 --transit · where L1 in H1 --prashna
  when-rule <saved-rule-name> [--from YYYY-MM-DD] [--to YYYY-MM-DD]
    Find date windows for any saved Jataka Analyzer custom rule.
  templates [key]
    List all built-in timing & transit templates (gurubalam, sadesati, ashtama, ardhashtama, dusthana, vivaha, career, santana, dhana, health, property, foreign, education).
  save-rule <Name> | <Formula> [| Note]
    Save a tested formula directly into Jataka Analyzer custom rules.
    Example: save-rule Dhana Yoga | L2 in H11 AND L11 in H2
  compare <profile1> <profile2> <formula|rules> [--date YYYY-MM-DD]
    Compare two saved profiles side-by-side on a formula or all saved rules.
    Example: compare 1 2 L1 is Strong
  explain <formula> [--date YYYY-MM-DD]
    Evaluate a formula and show underlying Lagna, Dasha, House Lord and SAV facts. (Alias: why)
  if (<cond>) then <"msg"|(cmd)> [elif (<cond>) then ...] [else ...] [--date YYYY-MM-DD]
    Evaluate conditional branches (if / elif / else if / else) and print a message or run a command.
    Example: if (Gu is Combust) then "Astangata" else "Clear"
  tara [YYYY-MM-DD|today]
    Show Tara Bala, Chandra Bala and Panchanga for the loaded profile on the given date.
  timeline [years] [--from YYYY-MM-DD]
    Show a multi-year (default 10 years, max 30) Guru Balam, Shani transits and MD/AD Dasha timeline.
  export [md|txt]
    Download the current terminal session results as a Markdown (.md) or text (.txt) file.
  what [YYYY-MM-DD]
    Show a complete daily snapshot (Dasha MD/AD/PD, Guru Balam, Shani transits, Tara Bala, Panchanga, and passing rules).
  sav
    Show the 12-house Sarvashtakavarga (SAV) bindus table for the loaded chart.
  yogas
    Scan the loaded chart (D1) for classical Rajayogas, Pancha Mahapurusha Yogas, Parivartana, and Kuja Dosha.

Terminal controls
  help                       Show this command reference.
  theme <classic|matrix|amber|cyber>   Switch the terminal theme.
  crt <on|off>               Toggle scanlines.
  history                    Show previous commands.
  banner / ssh               Show local console and engine information.
  clear / cls                Clear the results.
  exit / quit                Leave the terminal.

Aliases: chart = jataka, kundali, rasi · tchart = transit, gochara · pchart = prashna · load = profile · match = ashta_kuta, guna
panchang = panchanga · finder = mf, find-muhurtha · planets = grahas · dasha = vimshottari`;

interface CommandOutput {
  id: string;
  command: string;
  timestamp: string;
  type: "text" | "error" | "chart" | "match" | "panchang" | "banner";
  content?: string;
  chartData?: {
    title: string;
    vargaLabel?: string;
    showDegrees?: boolean;
    date: string;
    time: string;
    city: string;
    cells: Array<{
      rasiIndex: number;
      planets: Array<{
        name: string;
        deg: string;
        isLagna?: boolean;
        isRetro?: boolean;
        dignity?: string;
      }>;
    }>;
    navamshaCells?: Array<{
      rasiIndex: number;
      planets: Array<{ name: string; deg: string; isLagna?: boolean; dignity?: string }>;
    }>;
    dashaSummary?: string;
  };
  matchData?: {
    boyName: string;
    girlName: string;
    calculation: AshtakutaCalculation;
  };
  panchangData?: {
    date: string;
    city: string;
    tithi: string;
    vaara: string;
    nakshatra: string;
    yoga: string;
    karana: string;
    sunrise: string;
    sunset: string;
    rahuKalam: string;
    yamagandam: string;
    gulikaKalam: string;
    abhijit: string;
  };
}

interface AstroTerminalProps {
  onNavigatePage?: (page: AppPageId) => void;
  onOpenSidebar?: () => void;
  isFloating?: boolean;
  onClose?: () => void;
}

const ASCII_BANNER = `
 ███████╗   ██╗  █████╗ ████████╗  █████╗  ██╗  ██╗  █████╗ 
 ██╔════╝   ██║ ██╔══██╗╚══██╔══╝ ██╔══██╗ ██║ ██╔╝ ██╔══██╗
 █████╗     ██║ ███████║   ██║    ███████║ █████═╝  ███████║ v2.0
 ██╔══╝██   ██║ ██╔══██║   ██║    ██╔══██║ ██╔═██╗  ██╔══██║ SSH CLI
 ███████╗╚███╔╝ ██║  ██║   ██║    ██║  ██║ ██║ ╚██╗ ██║  ██║
 ╚══════╝ ╚══╝  ╚═╝  ╚═╝   ╚═╝    ╚═╝  ╚═╝ ╚═╝  ╚═╝ ╚═╝  ╚═╝
`;

export default function AstroTerminal({
  onNavigatePage,
  onOpenSidebar,
  isFloating = false,
  onClose,
}: AstroTerminalProps) {
  const [theme, setTheme] = useState<TerminalTheme>("classic");
  const [crtEffect, setCrtEffect] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [inputVal, setInputVal] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [outputs, setOutputs] = useState<CommandOutput[]>([]);
  const [activeProfile, setActiveProfile] = useState<BirthProfile | null>(null);
  const [matchProfiles, setMatchProfiles] = useState<BirthProfile[] | null>(null);
  const [groomId, setGroomId] = useState("");
  const [brideId, setBrideId] = useState("");
  const [matchNotice, setMatchNotice] = useState("");
  const [isAtLatest, setIsAtLatest] = useState(true);
  const [copyStatus, setCopyStatus] = useState<{ id: string; copied: boolean } | null>(null);
  const [placePicker, setPlacePicker] = useState<{ query: string; command?: string } | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<City | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [suggestDismissed, setSuggestDismissed] = useState(false);
  const [suggestIndex, setSuggestIndex] = useState(-1);
  const [selectedGuideId, setSelectedGuideId] = useState<string | null>(null);
  const [showWorkbench, setShowWorkbench] = useState<boolean>(() => {
    try {
      return localStorage.getItem("ejataka-terminal-workbench") !== "0";
    } catch {
      return true;
    }
  });
  const toggleWorkbench = () => {
    setShowWorkbench((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("ejataka-terminal-workbench", next ? "1" : "0");
      } catch { }
      return next;
    });
  };
  const [fontSizePx, setFontSizePx] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem("ejataka-terminal-font-size"));
      return Number.isFinite(saved) && saved >= 11 && saved <= 24 ? saved : 15;
    } catch {
      return 15;
    }
  });

  const adjustFontSize = (delta: number) => {
    setFontSizePx((prev) => {
      const next = Math.min(24, Math.max(11, prev + delta));
      try {
        localStorage.setItem("ejataka-terminal-font-size", String(next));
      } catch { }
      return next;
    });
  };

  const menuBarRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const terminalBodyRef = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const learningChart = useRef<{ chart: ExplorerChart; profileId?: string } | null>(null);
  const birthDraft = useRef<Omit<BirthProfile, "id" | "name"> | null>(null);
  const pendingDeletion = useRef<Pick<BirthProfile, "id" | "updatedAt"> | null>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenuId(null);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [openMenuId]);

  function jumpToLatest() {
    followLatest.current = true;
    setIsAtLatest(true);
    const body = terminalBodyRef.current;
    if (body) body.scrollTop = body.scrollHeight;
  }

  useLayoutEffect(() => {
    if (followLatest.current || outputs.length === 0) jumpToLatest();
  }, [outputs, matchProfiles, isFullscreen]);

  function handleOutputScroll(event: React.UIEvent<HTMLDivElement>) {
    const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
    const atLatest = scrollHeight - scrollTop - clientHeight <= 32;
    followLatest.current = atLatest;
    setIsAtLatest(atLatest);
  }

  async function copyResult(event: React.MouseEvent<HTMLButtonElement>, id: string) {
    const result = event.currentTarget.closest("article")?.querySelector<HTMLElement>(".astro-cmd-result");
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.innerText.trim());
      setCopyStatus({ id, copied: true });
    } catch {
      setCopyStatus({ id, copied: false });
    }
  }

  function insertMatchCommand(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const profiles = readBirthProfiles();
    const groom = profiles.findIndex(({ id }) => id === groomId);
    const bride = profiles.findIndex(({ id }) => id === brideId);
    if (groom === -1 || bride === -1) {
      setMatchProfiles(profiles);
      setMatchNotice("The saved profiles changed. Select both profiles again.");
      setGroomId("");
      setBrideId("");
      return;
    }
    if (groom === bride) return;
    setInputVal(`match ${groom + 1} ${bride + 1}`);
    setHistoryIndex(-1);
    setMatchProfiles(null);
  }

  const nowTime = () => new Date().toLocaleTimeString();
  const defaultPlace = () => cityByKey(readAppSettings().defaultCityKey);

  // Helper: Resolve city
  const resolveCity = (query?: string): City => {
    const all = getAllCities();
    const defaultCity: City =
      all.find((c) => c.key === "hyderabad") ||
      all[0] || {
        key: "hyderabad",
        name: "Hyderabad",
        telugu: "Hyderabad",
        latitude: 17.385,
        longitude: 78.4867,
        altitude: 542,
        timeZone: "Asia/Kolkata",
      };

    if (!query) return defaultCity;
    const clean = query.trim().toLowerCase();
    const found = all.find(
      (c) =>
        c.key.toLowerCase() === clean ||
        c.name.toLowerCase() === clean ||
        c.name.toLowerCase().includes(clean)
    );
    return found || defaultCity;
  };

  // Helper: Planet Color Class mapping
  const getPlanetColorClass = (name: string): string => {
    const n = name.toLowerCase();
    if (n.includes("sun")) return "p-sun";
    if (n.includes("moon")) return "p-moon";
    if (n.includes("mars")) return "p-mars";
    if (n.includes("mercury")) return "p-mercury";
    if (n.includes("jupiter")) return "p-jupiter";
    if (n.includes("venus")) return "p-venus";
    if (n.includes("saturn")) return "p-saturn";
    if (n.includes("rahu")) return "p-rahu";
    if (n.includes("ketu")) return "p-ketu";
    if (n.includes("lagna") || n.includes("asc")) return "lagna-tag";
    return "";
  };

  // Helper to parse date/time into parts
  const parseDateTimeParts = (dateStr: string, timeStr: string) => {
    const normalized = normalizeIsoDate(dateStr) ?? dateStr;
    const [y, m, d] = normalized.includes("-")
      ? normalized.split("-").map(Number)
      : [2026, 1, 1];
    const [h, min, s] = timeStr.includes(":")
      ? timeStr.split(":").map(Number)
      : [12, 0, 0];
    return {
      year: y || 2026,
      month: m || 1,
      day: d || 1,
      hour: h || 0,
      minute: min || 0,
      second: s || 0,
    };
  };

  // Parse and execute command
  const executeCommand = (cmdText: string, chosenCity?: City, depth = 0) => {
    const trimmed = cmdText.trim();
    if (!trimmed) return;

    // Add to history
    if (!chosenCity && depth === 0) {
      setHistory((prev) => [...prev, trimmed]);
      setHistoryIndex(-1);
    }

    const parts = trimmed.split(/\s+/);
    const action = parts[0].toLowerCase();
    const args = parts.slice(1);
    const report = (content: string, type: "text" | "error" = "text") => {
      setOutputs((prev) => [...prev, {
        id: `result_${Date.now()}_${Math.random().toString(36).slice(2)}`, command: trimmed, timestamp: nowTime(), type, content,
      }]);
    };

    function resolveAlmanacPlace(query: string) {
      if (chosenCity) return chosenCity;
      if (!query) return selectedPlace ?? defaultPlace();

      const name = query.toLowerCase();
      const cities = getAllCities();
      const exactKey = cities.find((city) => city.key.toLowerCase() === name);
      if (exactKey) return exactKey;
      const exactNames = cities.filter((city) => city.name.toLowerCase() === name);
      const matches = exactNames.length ? exactNames : cities.filter((city) => city.name.toLowerCase().includes(name));
      if (matches.length === 1) return matches[0];

      setPlacePicker({ query, command: trimmed });
      return null;
    }

    function resolveProfileCity(profile: BirthProfile): City {
      const base = cityByKey(profile.cityKey);
      if (profile.manualCoords || base.key !== profile.cityKey) {
        return {
          ...base,
          name: profile.placeName || base.name,
          latitude: profile.latitude ?? base.latitude,
          longitude: profile.longitude ?? base.longitude,
        };
      }
      return base;
    }

    function resolveDailyContext() {
      const first = args[0] ?? "";
      const isToday = first.toLowerCase() === "today";
      const parsedDate = isToday ? undefined : normalizeIsoDate(first);
      const hasDate = Boolean(parsedDate);
      const cityQuery = args.slice(hasDate || isToday ? 1 : 0).join(" ");
      if (!hasDate && !isToday && !cityQuery && !chosenCity && activeProfile) {
        return {
          city: resolveProfileCity(activeProfile),
          targetDate: activeProfile.date,
          profileName: activeProfile.name,
        };
      }
      const city = resolveAlmanacPlace(cityQuery);
      if (!city) return null;
      return {
        city,
        targetDate: parsedDate ?? todayIso(city.timeZone),
        profileName: undefined as string | undefined,
      };
    }

    function parseVargaFlag(cmdArgs: string[]): number {
      for (const arg of cmdArgs) {
        if (arg === "--navamsha" || arg === "--d9") return 9;
        const m = /^--d(\d+)$/i.exec(arg);
        if (m) {
          const v = Number(m[1]);
          if (DIVISIONAL_CHARTS.some((c) => c.varga === v)) return v;
        }
      }
      return 1;
    }

    function buildVargaCells(
      result: ReturnType<typeof calculateProfileLearningChart>["chart"],
      varga: number,
    ) {
      if (varga <= 1) {
        return buildChartCells(result, false).cells;
      }
      const div = computeDivisionalChart(varga, result.ascendant, result.planets);
      return Array.from({ length: 12 }, (_, rasiIdx) => {
        const list = div.rasiMap[rasiIdx] || [];
        return {
          rasiIndex: rasiIdx,
          planets: list.map((p) => ({
            name: p.name,
            deg: p.name === "Lagna" ? `${p.degInRasi.toFixed(1)}°` : `${p.degInRasi.toFixed(1)}°`,
            isLagna: p.name === "Lagna",
            isRetro: p.isRetrograde,
            dignity: p.dignity,
          })),
        };
      });
    }

    function buildChartCells(
      result: ReturnType<typeof calculateProfileLearningChart>["chart"],
      showNavamsha: boolean,
    ) {
      const cells = Array.from({ length: 12 }, (_, rasiIdx) => {
        const planetsInRasi: Array<{
          name: string;
          deg: string;
          isLagna?: boolean;
          isRetro?: boolean;
          dignity?: string;
        }> = result.planets
          .filter((p) => p.rasiIndex === rasiIdx)
          .map((p) => ({
            name: p.name,
            deg: `${p.degInRasi.toFixed(1)}°`,
            isRetro: p.isRetrograde,
            dignity: p.dignity,
          }));

        if (result.ascendant.rasiIndex === rasiIdx) {
          planetsInRasi.unshift({
            name: "Lagna",
            deg: `${result.ascendant.degInRasi.toFixed(1)}°`,
            isLagna: true,
          });
        }
        return { rasiIndex: rasiIdx, planets: planetsInRasi };
      });

      let navamshaCells: NonNullable<CommandOutput["chartData"]>["navamshaCells"];
      if (showNavamsha) {
        navamshaCells = Array.from({ length: 12 }, (_, rasiIdx) => {
          const planetsInNav: Array<{ name: string; deg: string; isLagna?: boolean }> = result.planets
            .filter((p) => p.navamshaRasiIndex === rasiIdx)
            .map((p) => ({ name: p.name, deg: "" }));
          if (result.ascendant.navamshaRasiIndex === rasiIdx) {
            planetsInNav.unshift({ name: "Lagna", deg: "", isLagna: true });
          }
          return { rasiIndex: rasiIdx, planets: planetsInNav };
        });
      }
      return { cells, navamshaCells };
    }

    if (action === "place") {
      setPlacePicker({ query: args.join(" ") });
      return;
    }

    if (["save", "edit", "delete"].includes(action)) {
      try {
        if (action === "save") {
          const name = args.join(" ");
          if (!name || !birthDraft.current) {
            throw new Error("Run chart <YYYY-MM-DD> <HH:mm> <city> with birth details, then enter save <name>.");
          }
          const profile = { ...birthDraft.current, id: `profile_${Date.now()}_${Math.random().toString(36).slice(2)}`, name };
          saveBirthProfile(profile);
          birthDraft.current = null;
          setActiveProfile(profile);
          if (learningChart.current) learningChart.current.profileId = profile.id;
          report(`Saved and activated ${name}. Use profiles to see its current number.`);
          return;
        }

        const profiles = readBirthProfiles();
        const profile = /^\d+$/.test(args[0]) ? profiles[Number(args[0]) - 1] : undefined;
        if (!profile) throw new Error("Enter a valid profile number from the profiles command.");

        if (action === "delete") {
          if (args.length === 1) {
            pendingDeletion.current = { id: profile.id, updatedAt: profile.updatedAt };
            report(`Delete ${profile.name} (${profile.date})? To confirm, enter delete ${args[0]} --confirm.`);
            return;
          }
          const pending = pendingDeletion.current;
          if (args.length !== 2 || args[1] !== "--confirm" || pending?.id !== profile.id || pending.updatedAt !== profile.updatedAt) {
            throw new Error("Run delete <number> first to review the current profile before confirming.");
          }
          deleteBirthProfile(profile.id);
          pendingDeletion.current = null;
          if (activeProfile?.id === profile.id) {
            setActiveProfile(null);
          }
          if (learningChart.current?.profileId === profile.id) learningChart.current = null;
          report(`Deleted ${profile.name}.`);
          return;
        }

        const field = args[1]?.toLowerCase();
        const value = args.slice(2).join(" ");
        if (!value || !field || !["name", "date", "time", "city", "gender"].includes(field)) {
          throw new Error("Usage: edit <number> <name|date|time|city|gender> <value>");
        }

        const updated = { ...profile };
        if (field === "city") {
          const city = getAllCities().find(({ key, name }) => [key, name.toLowerCase()].includes(value.toLowerCase()));
          if (!city) throw new Error("City not found. Use cities to look up its name or key.");
          updated.cityKey = city.key;
          updated.manualCoords = false;
          updated.placeName = undefined;
          updated.latitude = undefined;
          updated.longitude = undefined;
          updated.timezoneOffset = undefined;
        } else if (field === "gender") {
          if (!/^(male|female)$/i.test(value)) throw new Error("Enter Male or Female.");
          updated.gender = value[0].toUpperCase() + value.slice(1).toLowerCase();
        } else if (field === "name" || field === "date" || field === "time") {
          updated[field] = value;
        }

        const changesBirthDetails = field === "date" || field === "time" || field === "city";
        const calculated = changesBirthDetails ? calculateProfileLearningChart(updated, readAppSettings().ayanamsha) : null;
        saveBirthProfile(updated);
        if (activeProfile?.id === updated.id) setActiveProfile(updated);
        if (calculated && learningChart.current?.profileId === updated.id) {
          learningChart.current = { chart: calculated.chart, profileId: updated.id };
        }
        report(`Updated ${field} for ${updated.name}.`);
      } catch (error) {
        report(error instanceof Error ? error.message : "Could not update the saved profiles.", "error");
      }
      return;
    }

    if (action === "learn") {
      report(STUDENT_COMMAND_HELP);
      return;
    }

    if (action === "practice" || action === "bhava" || action === "graha" || action === "strength") {
      try {
        if (action === "practice") {
          const chart = buildManualLearningChart(args.join(" "));
          learningChart.current = { chart };
          birthDraft.current = null;
          const positions = [chart.ascendant, ...chart.planets].map(({ name, rasiIndex }) =>
            `${SANSKRIT_PLANET_SHORT[name]} · ${formatRashiName(rasiIndex, "sanskrit")}`,
          );
          report(["Practice chart ready", positions.join("  |  "), "Try bhava 7, graha Sk or strength 7 Sk."].join("\n"));
          return;
        }
        const chart = learningChart.current?.chart ?? (
          activeProfile ? calculateProfileLearningChart(activeProfile, readAppSettings().ayanamsha).chart : null
        );
        if (!chart) throw new Error("Run chart, load <number>, or use practice <Rashi numbers> first.");
        report(formatTerminalLearning(chart, action, args));
      } catch (error) {
        report(error instanceof Error ? error.message : "Could not read the learning chart.", "error");
      }
      return;
    }

    // 1. CLEAR / CLS
    if (action === "clear" || action === "cls") {
      setOutputs([]);
      return;
    }

    // 2. HELP
    if (action === "help") {
      report(TERMINAL_COMMAND_HELP);
      return;
    }

    // 3. THEME
    if (action === "theme") {
      const targetTheme = args[0]?.toLowerCase() as TerminalTheme;
      if (["matrix", "amber", "cyber", "classic"].includes(targetTheme)) {
        setTheme(targetTheme);
        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "text",
            content: `✓ Switched theme to: ${targetTheme.toUpperCase()}`,
          },
        ]);
      } else {
        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "error",
            content: `Available themes: matrix, amber, cyber, classic. (Usage: theme matrix)`,
          },
        ]);
      }
      return;
    }

    // 4. CRT EFFECT
    if (action === "crt") {
      const mode = args[0]?.toLowerCase();
      if (mode === "off") {
        setCrtEffect(false);
        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "text",
            content: "CRT effect disabled.",
          },
        ]);
      } else {
        setCrtEffect(true);
        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "text",
            content: "CRT effect enabled.",
          },
        ]);
      }
      return;
    }

    // 5. BANNER / SSH
    if (action === "banner" || action === "ssh") {
      const info = engineInfo();
      setOutputs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          command: trimmed,
          timestamp: nowTime(),
          type: "banner",
          content: `${ASCII_BANNER}
:: Local session
:: Swiss Ephemeris v${info.swisseph} | e-Jataka WASM v${info.version}
:: Default Ayanamsha: Lahiri (Chitra Paksha)
:: Active Profile: ${activeProfile ? activeProfile.name : "None (Using Realtime Ephemeris)"}`,
        },
      ]);
      return;
    }

    // 6. PROFILES / LOAD
    if (action === "profiles") {
      const list = readBirthProfiles();
      if (list.length === 0) {
        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "text",
            content: `No profiles found in storage. Create profiles in the Profiles tab or use direct dates in commands!`,
          },
        ]);
        return;
      }
      let report = `📋 Saved Birth Profiles (${list.length}):\n`;
      report += `──────────────────────────────────────────────────────────────────\n`;
      list.forEach((p, idx) => {
        const activeMarker = activeProfile?.id === p.id ? " ➔ [ACTIVE]" : "";
        report += `${String(idx + 1).padStart(2, " ")}. ${p.name.padEnd(20, " ")} | ${p.date} ${p.time} | ${p.placeName || p.cityKey}${activeMarker}\n`;
      });
      report += `──────────────────────────────────────────────────────────────────\n`;
      report += `Type 'load <number>' (e.g. load 1) to select profile for chart & dasha analysis.`;
      setOutputs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          command: trimmed,
          timestamp: nowTime(),
          type: "text",
          content: report,
        },
      ]);
      return;
    }

    if (action === "load" || action === "profile") {
      const num = parseInt(args[0], 10);
      const list = readBirthProfiles();
      if (isNaN(num) || num < 1 || num > list.length) {
        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "error",
            content: `Invalid profile number. Type 'profiles' to view the list (e.g. load 1).`,
          },
        ]);
        return;
      }
      const selected = list[num - 1];
      setActiveProfile(selected);
      learningChart.current = null;
      birthDraft.current = null;
      try {
        const { chart: result, placeName } = calculateProfileLearningChart(selected, readAppSettings().ayanamsha);
        learningChart.current = { chart: result, profileId: selected.id };
        const { cells } = buildChartCells(result, false);
        const curDasha = result.currentDasha;
        const dashaSummary = curDasha
          ? `Current Running Dasha: ${formatPlanetShortName(curDasha.mahadasha, "sanskrit")} MD - ${formatPlanetShortName(curDasha.antardasha, "sanskrit")} AD`
          : undefined;
        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "chart",
            chartData: {
              title: `Vedic Birth Chart for ${selected.name}`,
              vargaLabel: "Rashi Chart (D1)",
              date: selected.date,
              time: selected.time,
              city: placeName,
              cells,
              dashaSummary,
            },
          },
        ]);
      } catch {
        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "text",
            content: `✓ Activated profile: ${selected.name} (${selected.date} ${selected.time}, ${selected.placeName || selected.cityKey})`,
          },
        ]);
      }
      return;
    }

    // 7. CITIES
    if (action === "cities") {
      const all = getAllCities();
      const filter = args[0]?.toLowerCase();
      const filtered = filter
        ? all.filter(
          (c) =>
            c.name.toLowerCase().includes(filter) || c.key.includes(filter)
        )
        : all.slice(0, 30);
      let out = `🌍 Preset Cities (${filtered.length}${filter ? "" : " of " + all.length}):\n`;
      out += `─────────────────────────────────────────────────────────────\n`;
      filtered.forEach((c) => {
        out += `• ${c.key.padEnd(16)}: ${c.name.padEnd(18)} (${c.latitude.toFixed(2)}°N, ${c.longitude.toFixed(2)}°E)\n`;
      });
      setOutputs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          command: trimmed,
          timestamp: nowTime(),
          type: "text",
          content: out,
        },
      ]);
      return;
    }

    // 7b. TRANSIT CHART (`tchart` / `transit` / `gochara`) & PRASHNA CHART (`pchart` / `prashna`)
    if (
      action === "tchart" ||
      action === "transit" ||
      action === "gochara" ||
      action === "pchart" ||
      action === "prashna"
    ) {
      const isPrashna = action === "pchart" || action === "prashna";
      const varga = parseVargaFlag(args);
      const vargaInfo = DIVISIONAL_CHARTS.find((c) => c.varga === varga);
      const showNavamsha = varga === 9;
      const showDegrees = args.some((a) => a === "--deg" || a === "--degrees");
      const cleanArgs = args.filter((a) => !a.startsWith("--"));

      const now = new Date();
      let targetDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      let targetTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      let explicitCityQuery = "";

      if (isPrashna) {
        explicitCityQuery = cleanArgs.join(" ");
      } else if (cleanArgs.length >= 3) {
        targetDate = cleanArgs[0];
        targetTime = cleanArgs[1];
        explicitCityQuery = cleanArgs.slice(2).join(" ");
      } else if (cleanArgs.length === 2 && cleanArgs[0].includes("-") && cleanArgs[1].includes(":")) {
        targetDate = cleanArgs[0];
        targetTime = cleanArgs[1];
      } else if (cleanArgs.length >= 1 && cleanArgs[0].includes("-")) {
        targetDate = cleanArgs[0];
        if (cleanArgs[1] && cleanArgs[1].includes(":")) {
          targetTime = cleanArgs[1];
          explicitCityQuery = cleanArgs.slice(2).join(" ");
        } else {
          explicitCityQuery = cleanArgs.slice(1).join(" ");
        }
      } else {
        explicitCityQuery = cleanArgs.join(" ");
      }

      targetDate = normalizeIsoDate(targetDate) ?? targetDate;

      try {
        const city = chosenCity ?? (explicitCityQuery
          ? resolveAlmanacPlace(explicitCityQuery)
          : selectedPlace ?? (activeProfile ? resolveProfileCity(activeProfile) : defaultPlace()));
        if (!city) return;

        const profile = {
          id: "", name: "", gender: "Male", date: targetDate, time: targetTime, cityKey: city.key,
          ...(city.isCustom ? {
            placeName: city.name,
            latitude: city.latitude,
            longitude: city.longitude,
            timezoneOffset: birthUtcOffsetHours(targetDate, targetTime, city.timeZone),
          } : {}),
        };
        const { chart: result, placeName } = calculateProfileLearningChart(profile, readAppSettings().ayanamsha);
        const cells = buildVargaCells(result, varga);
        const navamshaCells = showNavamsha ? cells : undefined;

        let referenceLine: string | undefined;
        if (!isPrashna && activeProfile) {
          const natal = calculateProfileLearningChart(activeProfile, readAppSettings().ayanamsha).chart;
          referenceLine = `Natal Ref (${activeProfile.name}): Lagna ${formatRashiName(natal.ascendant.rasiIndex, "sanskrit")} · Chandra ${formatRashiName(natal.moonPosition.rasiIndex, "sanskrit")}`;
        }

        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "chart",
            chartData: {
              title: isPrashna
                ? "Prashna Chart (Instant Horary)"
                : activeProfile
                  ? `Transit Chart (Gocharam) · Ref: ${activeProfile.name}`
                  : "Transit Chart (Gocharam)",
              vargaLabel: vargaInfo ? `${vargaInfo.name} (${vargaInfo.label})` : "Rashi Chart (D1)",
              showDegrees,
              date: targetDate,
              time: targetTime,
              city: placeName,
              cells,
              navamshaCells,
              dashaSummary: referenceLine,
            },
          },
        ]);
      } catch (err: unknown) {
        report(`Failed to calculate chart: ${err instanceof Error ? err.message : String(err)}`, "error");
      }
      return;
    }

    // 8. JATAKA / CHART / KUNDALI
    if (
      action === "chart" ||
      action === "jataka" ||
      action === "kundali" ||
      action === "rasi"
    ) {
      let targetDate = "";
      let targetTime = "";
      let cityName = "";
      const varga = parseVargaFlag(args);
      const vargaInfo = DIVISIONAL_CHARTS.find((c) => c.varga === varga);
      const showNavamsha = varga === 9;
      const showDegrees = args.some((a) => a === "--deg" || a === "--degrees");

      const cleanArgs = args.filter((a) => !a.startsWith("--"));

      if (cleanArgs.length >= 3) {
        targetDate = cleanArgs[0];
        targetTime = cleanArgs[1];
        cityName = cleanArgs[2];
      } else if (cleanArgs.length === 2) {
        targetDate = cleanArgs[0];
        targetTime = cleanArgs[1];
      } else if (cleanArgs.length === 1 && cleanArgs[0].includes("-")) {
        targetDate = cleanArgs[0];
        targetTime = "12:00";
      } else if (activeProfile) {
        targetDate = activeProfile.date;
        targetTime = activeProfile.time;
        cityName = activeProfile.placeName || activeProfile.cityKey;
      } else {
        const now = new Date();
        targetDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        targetTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        cityName = "Hyderabad";
      }

      targetDate = normalizeIsoDate(targetDate) ?? targetDate;
      const loadedProfile = cleanArgs.length === 0 ? activeProfile : null;
      learningChart.current = null;
      birthDraft.current = null;
      try {
        const explicitCity = cleanArgs.slice(2).join(" ").toLowerCase();
        const allCities = getAllCities();
        const matchingNames = explicitCity ? allCities.filter(({ name }) => name.toLowerCase() === explicitCity) : [];
        const localCity = allCities.find(({ key }) => key.toLowerCase() === explicitCity)
          ?? (matchingNames.length === 1 ? matchingNames[0] : undefined);
        const city = chosenCity ?? (explicitCity
          ? localCity
          : (!loadedProfile ? selectedPlace : null) ?? resolveCity(cityName));
        if (!city) {
          setPlacePicker({ query: cleanArgs.slice(2).join(" "), command: trimmed });
          return;
        }
        const profile = loadedProfile ?? {
          id: "", name: "", gender: "Male", date: targetDate, time: targetTime, cityKey: city.key,
          ...(city.isCustom ? {
            placeName: city.name,
            latitude: city.latitude,
            longitude: city.longitude,
            timezoneOffset: birthUtcOffsetHours(targetDate, targetTime, city.timeZone),
          } : {}),
        };
        const { chart: result, placeName } = calculateProfileLearningChart(profile, readAppSettings().ayanamsha);
        learningChart.current = { chart: result, profileId: loadedProfile?.id };
        if (cleanArgs.length >= 2) {
          birthDraft.current = {
            gender: profile.gender, date: profile.date, time: profile.time, cityKey: profile.cityKey,
            placeName: profile.placeName, latitude: profile.latitude, longitude: profile.longitude,
            timezoneOffset: profile.timezoneOffset,
          };
        }

        const cells = buildVargaCells(result, varga);
        const navamshaCells = showNavamsha ? cells : undefined;

        const curDasha = result.currentDasha;
        const dashaSummary = curDasha
          ? `Current Running Dasha: ${formatPlanetShortName(curDasha.mahadasha, "sanskrit")} MD - ${formatPlanetShortName(curDasha.antardasha, "sanskrit")} AD`
          : undefined;

        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "chart",
            chartData: {
              title: loadedProfile ? `Vedic Birth Chart for ${loadedProfile.name}` : "Vedic Birth Chart",
              vargaLabel: vargaInfo ? `${vargaInfo.name} (${vargaInfo.label})` : "Rashi Chart (D1)",
              showDegrees,
              date: targetDate,
              time: targetTime,
              city: placeName,
              cells,
              navamshaCells,
              dashaSummary,
            },
          },
        ]);
      } catch (err: any) {
        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "error",
            content: `Failed to calculate chart: ${err?.message || String(err)}`,
          },
        ]);
      }
      return;
    }

    // 9. MARRIAGE MATCHING (`match` / `ashta_kuta` / `guna`)
    if (action === "match" || action === "ashta_kuta" || action === "guna") {
      const profiles = readBirthProfiles();
      const indices = args.slice(0, 2).map((arg) => parseInt(arg, 10) - 1);
      const hasIndices = indices.length === 2 && indices.every(Number.isInteger);
      const [groom, bride] = hasIndices ? indices.map((index) => profiles[index]) : profiles;
      if (hasIndices && (!groom || !bride)) {
        report("Profile index out of bounds. Type 'profiles' to see list.", "error");
        return;
      }

      const settings = readAppSettings();
      let brideMoon = buildPlanetPosition("Moon", 185.2);
      let groomMoon = buildPlanetPosition("Moon", 45.5);
      let girlName = "Demo Bride (Chitra)";
      let boyName = "Demo Groom (Rohini)";
      if (groom && bride) {
        try {
          brideMoon = calculateProfileLearningChart(bride, settings.ayanamsha).chart.moonPosition;
          groomMoon = calculateProfileLearningChart(groom, settings.ayanamsha).chart.moonPosition;
          girlName = bride.name;
          boyName = groom.name;
        } catch (error) {
          report(error instanceof Error ? error.message : "Could not calculate the selected charts.", "error");
          return;
        }
      }

      const matchCalc = calculateAshtakuta(
        brideMoon.nakshatraIndex, brideMoon.rasiIndex, groomMoon.nakshatraIndex, groomMoon.rasiIndex,
        brideMoon.pada, groomMoon.pada, brideMoon.navamshaRasiIndex, groomMoon.navamshaRasiIndex,
        "sanskrit", brideMoon.degInRasi, groomMoon.degInRasi,
      );

      setOutputs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          command: trimmed,
          timestamp: nowTime(),
          type: "match",
          matchData: {
            boyName,
            girlName,
            calculation: matchCalc,
          },
        },
      ]);
      return;
    }

    // 10. PANCHANGA (`panchang` / `panchanga`)
    if (action === "panchang" || action === "panchanga") {
      const context = resolveDailyContext();
      if (!context) return;
      const { city, targetDate } = context;
      const [year, month, day] = targetDate.split("-").map(Number);
      const pan = computePanchang(
        year,
        month,
        day,
        city.latitude,
        city.longitude,
        city.altitude,
        1
      );

      const rahu = pan.muhurats.find((m) =>
        m.name.toLowerCase().includes("rahu")
      );
      const yama = pan.muhurats.find((m) =>
        m.name.toLowerCase().includes("yama")
      );
      const gulika = pan.muhurats.find((m) =>
        m.name.toLowerCase().includes("gulika")
      );
      const abhijit = pan.muhurats.find((m) =>
        m.name.toLowerCase().includes("abhijit")
      );

      const fmtMuhurat = (m?: { start: number; end: number }) =>
        m
          ? `${formatClock(m.start, city.timeZone)} - ${formatClock(m.end, city.timeZone)}`
          : "—";

      setOutputs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          command: trimmed,
          timestamp: nowTime(),
          type: "panchang",
          panchangData: {
            date: targetDate,
            city: city.name,
            tithi: `${pan.tithi.index <= 15 ? "Shukla" : "Krishna"}-${pan.tithi.name} (Tithi #${pan.tithi.index})`,
            vaara: pan.vara,
            nakshatra: `${pan.nakshatra.name} (Nakshatra #${pan.nakshatra.index})`,
            yoga: pan.yoga.name,
            karana: pan.karana.name,
            sunrise: formatClock(pan.sunrise, city.timeZone),
            sunset: formatClock(pan.sunset, city.timeZone),
            rahuKalam: fmtMuhurat(rahu),
            yamagandam: fmtMuhurat(yama),
            gulikaKalam: fmtMuhurat(gulika),
            abhijit: fmtMuhurat(abhijit),
          },
        },
      ]);
      return;
    }

    // 11. MUHURTHA
    if (action === "muhurtha") {
      const context = resolveDailyContext();
      if (!context) return;
      const { city, targetDate } = context;
      const [year, month, day] = targetDate.split("-").map(Number);
      const pan = computePanchang(
        year,
        month,
        day,
        city.latitude,
        city.longitude,
        city.altitude,
        1
      );

      const rahu = pan.muhurats.find((m) =>
        m.name.toLowerCase().includes("rahu")
      );
      const yama = pan.muhurats.find((m) =>
        m.name.toLowerCase().includes("yama")
      );
      const gulika = pan.muhurats.find((m) =>
        m.name.toLowerCase().includes("gulika")
      );
      const abhijit = pan.muhurats.find((m) =>
        m.name.toLowerCase().includes("abhijit")
      );
      const brahma = pan.muhurats.find((m) =>
        m.name.toLowerCase().includes("brahma")
      );

      const fmt = (m?: { start: number; end: number }) =>
        m
          ? `${formatClock(m.start, city.timeZone)} - ${formatClock(m.end, city.timeZone)}`
          : "—";

      let report = `⏳ Muhurtha Analysis for ${city.name} on ${targetDate} (${pan.vara}):\n`;
      report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
      report += `🌟 AUSPICIOUS PERIODS (SHUBHA):\n`;
      report += `  • Abhijit Muhurtha  : ${fmt(abhijit)} [Highly Auspicious]\n`;
      report += `  • Brahma Muhurtha   : ${fmt(brahma)} [Spiritual & Meditation]\n\n`;
      report += `⚠️ INAUSPICIOUS PERIODS (VARJYAM / ASHUBHA):\n`;
      report += `  • Rahu Kalam        : ${fmt(rahu)} [Avoid beginning new deeds]\n`;
      report += `  • Yamagandam        : ${fmt(yama)}\n`;
      report += `  • Gulika Kalam      : ${fmt(gulika)}\n`;
      report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`;

      setOutputs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          command: trimmed,
          timestamp: nowTime(),
          type: "text",
          content: report,
        },
      ]);
      return;
    }

    // 12. MUHURTHA FINDER
    if (action === "finder" || action === "find-muhurtha" || action === "mf") {
      try {
        const options = { "--event": "marriage", "--from": "", "--to": "", "--city": "" };
        let cursor = 0;
        while (cursor < args.length && !args[cursor].startsWith("--") && cursor < 2) {
          options[cursor === 0 ? "--from" : "--to"] = args[cursor];
          cursor++;
        }

        while (cursor < args.length) {
          const flag = args[cursor++];
          if (!Object.hasOwn(options, flag)) {
            throw new Error(`Unknown finder argument: ${flag}. See help for supported options.`);
          }

          const start = cursor;
          while (cursor < args.length && !args[cursor].startsWith("--")) cursor++;
          if (cursor === start || (flag !== "--city" && cursor !== start + 1)) {
            throw new Error(`Enter a value for ${flag}. See help for examples.`);
          }
          options[flag as keyof typeof options] = args.slice(start, cursor).join(" ");
        }

        const event = options["--event"].toLowerCase();
        if (!Object.hasOwn(EVENT_RULES, event)) {
          throw new Error(`Choose an event: ${Object.keys(EVENT_RULES).join(", ")}.`);
        }
        const city = resolveAlmanacPlace(options["--city"]);
        if (!city) return;
        const result = scanPanchangaDates(options["--from"] || todayIso(city.timeZone), options["--to"],
          city, event as EventType, readAppSettings());

        report([
          `Panchanga screening · ${EVENT_RULES[event as EventType].title} · ${city.name}`,
          `Range: ${result.from} to ${result.to} (inclusive)`,
          `Scanned ${result.days} days · ${result.passingDates.length} passed Panchanga Shuddhi and applicable event checks.`,
          "",
          ...(result.passingDates.length ? result.passingDates.map(({ date, masa, panchang }) =>
            `${date} · ${panchang.vara} · ${masa} · ${panchang.tithi.index <= 15 ? "Shukla" : "Krishna"} ${panchang.tithi.name} · ${panchang.nakshatra.name} · ${panchang.yoga.name} · ${panchang.karana.name}`,
          ) : ["No dates passed with the current Panchanga settings and event rules."]),
          "",
          "Panchanga is evaluated at sunrise. Use the Muhurtha Finder page to check Lagna, Doshas and personal Bala for a specific time.",
        ].join("\n"));
      } catch (error) {
        report(error instanceof Error ? error.message : "Could not scan the date range.", "error");
      }
      return;
    }


    // 13. PLANETS / GRAHAS
    if (action === "planets" || action === "grahas") {
      const isToday = args[0]?.toLowerCase() === "today";
      const hasExplicitDate = Boolean(args[0] && args[0].includes("-"));
      const useProfile = !isToday && !hasExplicitDate && Boolean(activeProfile);

      let targetDate = hasExplicitDate ? args[0] : "";
      let targetTime = args[1] && args[1].includes(":") ? args[1] : "";
      let tzOffset = 5.5;
      let contextLabel = "";

      if (useProfile && activeProfile) {
        targetDate = activeProfile.date;
        targetTime = activeProfile.time;
        const pCity = resolveProfileCity(activeProfile);
        tzOffset = birthUtcOffsetHours(targetDate, targetTime, pCity.timeZone, activeProfile.manualCoords ? activeProfile.timezoneOffset : undefined);
        contextLabel = ` · ${activeProfile.name}`;
      } else {
        const now = new Date();
        if (!targetDate) {
          targetDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        }
        if (!targetTime) {
          targetTime = isToday || !hasExplicitDate
            ? `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
            : "12:00";
        }
      }

      const [y, m, d] = targetDate.split("-").map(Number);
      const [hh, mm] = targetTime.split(":").map(Number);
      const utHour = hh + mm / 60.0 - tzOffset;
      const jd = julianDay(y, m, d, utHour);
      const planets = computePlanets(jd, readAppSettings().ayanamsha);

      let text = `🪐 Planetary Ephemeris Longitudes (${targetDate} ${targetTime}${contextLabel}):\n`;
      text += `────────────────────────────────────────────────────────────────────────────\n`;
      text += `Graha       Longitude    Rashi         Deg in Rashi  Retrograde  Dignity\n`;
      text += `────────────────────────────────────────────────────────────────────────────\n`;
      planets.forEach((p) => {
        const rasi = Math.floor(p.longitude / 30);
        const rName = formatRashiName(rasi, "sanskrit");
        const deg = (p.longitude % 30).toFixed(2);
        const retro = p.speed < 0 ? "YES [R]" : "No";
        const dign = p.dignity || "Neutral";
        text += `${formatPlanetName(p.name, "sanskrit").padEnd(10, " ")}  ${p.longitude.toFixed(2).padStart(6, " ")}°     ${rName.padEnd(12, " ")}  ${deg.padStart(5, " ")}°       ${retro.padEnd(10, " ")}  ${dign}\n`;
      });
      text += `────────────────────────────────────────────────────────────────────────────`;

      setOutputs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          command: trimmed,
          timestamp: nowTime(),
          type: "text",
          content: text,
        },
      ]);
      return;
    }

    // CUSTOM FORMULA / SAVED RULES (check, rule, eval, rules, or Dasha formula like MD in Gu / MD-AD)
    const isDashaFormula =
      action === "md-ad" ||
      (action === "md" && /^(is|in|notin|not)$/i.test(args[0] ?? ""));

    if (action === "check" || action === "rule" || action === "eval" || isDashaFormula) {
      const rawFormula = isDashaFormula ? trimmed : args.join(" ");
      const { text: formulaText, targetDate, dateLabel } = extractDateFlag(rawFormula);
      if (!formulaText) {
        report("Usage: check <custom formula> [--date YYYY-MM-DD]\nExample: check L1 is Strong AND Gu aspects H7", "error");
        return;
      }
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, targetDate);
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      const res = evaluateTerminalFormula(formulaText, ctx, dateLabel);
      report(res.output, res.ok ? "text" : "error");
      return;
    }

    if (action === "rules") {
      const { text: rest, targetDate, dateLabel } = extractDateFlag(args.join(" "));
      const tokens = rest.split(/\s+/).filter(Boolean);
      let filterMode: "all" | "passed" | "failed" = "all";
      const queryTokens: string[] = [];
      for (const tok of tokens) {
        const lower = tok.toLowerCase();
        if (lower === "--passed" || lower === "--pass") filterMode = "passed";
        else if (lower === "--failed" || lower === "--fail") filterMode = "failed";
        else queryTokens.push(tok);
      }
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, targetDate);
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      report(evaluateTerminalSavedRules(ctx, dateLabel, filterMode, queryTokens.join(" ")));
      return;
    }

    if (action === "scan" || action === "find" || action === "who") {
      const { text: formulaText, targetDate, dateLabel } = extractDateFlag(args.join(" "));
      if (!formulaText) {
        report("Usage: scan <formula> [--date YYYY-MM-DD]\nExample: scan Parivartana between L1 and L9", "error");
        return;
      }
      const res = scanTerminalProfiles(formulaText, targetDate, dateLabel);
      report(res.output, res.ok ? "text" : "error");
      return;
    }

    if (action === "templates" || action === "template") {
      report(formatTerminalTemplatesList(args.join(" ")));
      return;
    }

    if (action === "what") {
      const argDate = args[0] ? normalizeIsoDate(args[0]) : undefined;
      const targetDate = argDate ? new Date(`${argDate}T12:00:00`) : new Date();
      const dateLabel = argDate ?? `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, "0")}-${String(targetDate.getDate()).padStart(2, "0")}`;
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, targetDate);
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      report(formatTerminalWhat(ctx, dateLabel));
      return;
    }

    if (action === "sav" || action === "ashtakavarga") {
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, new Date());
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      report(formatTerminalSav(ctx));
      return;
    }

    if (action === "yogas" || action === "yoga") {
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, new Date());
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      report(formatTerminalYogas(ctx));
      return;
    }

    if (action === "where") {
      const { text: rest, targetDate, dateLabel } = extractDateFlag(args.join(" "));
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, targetDate);
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      const res = evaluateTerminalWhere(rest, ctx, dateLabel);
      report(res.output, res.ok ? "text" : "error");
      return;
    }

    if (action === "when") {
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, new Date());
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      const res = findWhenFormulaMatches(args.join(" "), ctx);
      report(res.output, res.ok ? "text" : "error");
      return;
    }

    if (action === "when-rule" || action === "whenrule") {
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, new Date());
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      const res = findWhenSavedRuleMatches(args.join(" "), ctx);
      report(res.output, res.ok ? "text" : "error");
      return;
    }

    if (action === "save-rule" || action === "saverule") {
      const res = saveTerminalCustomRule(args.join(" "));
      report(res.output, res.ok ? "text" : "error");
      return;
    }

    if (action === "compare") {
      const { text: rest, targetDate, dateLabel } = extractDateFlag(args.join(" "));
      const cParts = rest.split(/\s+/);
      const p1 = Number(cParts[0]);
      const p2 = Number(cParts[1]);
      const targetText = cParts.slice(2).join(" ");
      if (!Number.isInteger(p1) || !Number.isInteger(p2) || p1 < 1 || p2 < 1 || !targetText) {
        report("Usage: compare <profile1> <profile2> <formula|rules> [--date YYYY-MM-DD]\nExample: compare 1 2 L1 is Strong", "error");
        return;
      }
      const res = compareTerminalProfiles(p1, p2, targetText, targetDate, dateLabel);
      report(res.output, res.ok ? "text" : "error");
      return;
    }

    if (action === "tara" || action === "tarabala") {
      const argDate = args[0] ? normalizeIsoDate(args[0]) : undefined;
      const targetDate = argDate ? new Date(`${argDate}T12:00:00`) : new Date();
      const dateLabel = argDate ?? `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, "0")}-${String(targetDate.getDate()).padStart(2, "0")}`;
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, targetDate);
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      report(formatTerminalTaraBala(ctx, dateLabel));
      return;
    }

    if (action === "timeline") {
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, new Date());
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      const res = formatTerminalTimeline(args.join(" "), ctx);
      report(res.output, res.ok ? "text" : "error");
      return;
    }

    if (action === "export") {
      const fmt = args[0]?.toLowerCase() === "txt" ? "txt" : "md";
      if (outputs.length === 0) {
        report("Nothing to export yet. Run some commands first.", "error");
        return;
      }
      const blocks = outputs.map((o) => {
        if (o.content) {
          return fmt === "md" ? `### $ ${o.command}\n\n\`\`\`text\n${o.content}\n\`\`\`` : `$ ${o.command}\n${o.content}`;
        }
        return fmt === "md" ? `### $ ${o.command}\n\n_(Visual ${o.type} output — ${o.timestamp})_` : `$ ${o.command}\n[${o.type} output - ${o.timestamp}]`;
      });
      const body = (fmt === "md" ? `# Astro Terminal Session\n\n` : `Astro Terminal Session\n======================\n\n`) + blocks.join("\n\n");
      const blob = new Blob([body], { type: fmt === "md" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `e-jataka-terminal-${new Date().toISOString().slice(0, 10)}.${fmt}`;
      a.click();
      URL.revokeObjectURL(url);
      report(`✓ Exported ${outputs.length} terminal result(s) to ${a.download}`);
      return;
    }

    if (action === "explain" || action === "why") {
      const { text: formulaText, targetDate, dateLabel } = extractDateFlag(args.join(" "));
      if (!formulaText) {
        report("Usage: explain <formula> [--date YYYY-MM-DD]\nExample: explain L2 in H11 AND SAV H11 > H12", "error");
        return;
      }
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, targetDate);
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      const res = explainTerminalFormula(formulaText, ctx, dateLabel);
      report(res.output, res.ok ? "text" : "error");
      return;
    }

    // 14. DASHA / VIMSHOTTARI / MD / PD
    if (
      action === "dasha" ||
      action === "vimshottari" ||
      action.startsWith("md") ||
      action === "pd" ||
      action === "pratyantara" ||
      action === "pratyantardasha"
    ) {
      const now = new Date();
      let targetDate = activeProfile
        ? activeProfile.date
        : `${now.getFullYear()}-01-01`;
      let targetTime = activeProfile ? activeProfile.time : "12:00";
      const city = resolveCity(
        activeProfile?.placeName || activeProfile?.cityKey
      );
      const dt = parseDateTimeParts(targetDate, targetTime);

      const j = calculateJataka({
        year: dt.year,
        month: dt.month,
        day: dt.day,
        hour: dt.hour,
        minute: dt.minute,
        second: dt.second,
        tzOffsetHours: 5.5,
        latitude: city.latitude,
        longitude: city.longitude,
      });

      const mahadashas = j.mahadashas;
      if (!mahadashas || mahadashas.length === 0) {
        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "error",
            content: "Unable to calculate Vimshottari Dasha for chart.",
          },
        ]);
        return;
      }

      const findGrahaMatch = <T extends { lord: string }>(list: T[], query: string) => {
        const canonical = resolveTerminalGraha(query);
        return list.find(({ lord }) => canonical
          ? lord === canonical
          : lord.toLowerCase().startsWith(query.toLowerCase()));
      };

      const renderPratyantardashas = (
        mdLord: string,
        adFound: typeof mahadashas[number]["antardashas"][number],
      ) => {
        const mahaName = formatPlanetName(mdLord, "sanskrit");
        const antarName = formatPlanetName(adFound.lord, "sanskrit");
        let text = `⏱️ Pratyantardasha Schedule for '${trimmed}':\n`;
        text += `──────────────────────────────────────────────────────────────────\n`;
        text += `Mahadasha  : ${mahaName}\n`;
        text += `Antardasha : ${antarName} (${adFound.startDate.toLocaleDateString()} ➔ ${adFound.endDate.toLocaleDateString()})\n`;
        text += `Pratyantardashas (${adFound.pratyantardashas.length}):\n`;
        const todayMs = Date.now();
        adFound.pratyantardashas.forEach((pd) => {
          const isActive = todayMs >= pd.startDate.getTime() && todayMs <= pd.endDate.getTime();
          const pdLabel = `${mahaName}-${antarName}-${formatPlanetName(pd.lord, "sanskrit")}`.padEnd(24, " ");
          text += `  ${isActive ? "●" : "•"} ${pdLabel} : ${pd.startDate.toLocaleDateString()} ➔ ${pd.endDate.toLocaleDateString()}${isActive ? "  ← ACTIVE" : ""}\n`;
        });
        return text;
      };

      if (action === "pd" || action === "pratyantara" || action === "pratyantardasha") {
        const cleanedArgs = args.filter((a) => a.toLowerCase() !== "ad" && a.toLowerCase() !== "md");
        let mdQuery = "";
        let adQuery = "";
        if (cleanedArgs.length === 0) {
          mdQuery = j.currentDasha.mahadasha;
          adQuery = j.currentDasha.antardasha;
        } else if (cleanedArgs.length === 1) {
          mdQuery = j.currentDasha.mahadasha;
          adQuery = cleanedArgs[0];
        } else {
          mdQuery = cleanedArgs[0];
          adQuery = cleanedArgs[1];
        }
        const mdFound = findGrahaMatch(mahadashas, mdQuery);
        const adFound = mdFound ? findGrahaMatch(mdFound.antardashas, adQuery) : undefined;
        let text = "";
        if (mdFound && adFound) {
          text = renderPratyantardashas(mdFound.lord, adFound);
        } else {
          text = `⏱️ Vimshottari Dasha Query Result for '${trimmed}':\n`;
          text += `──────────────────────────────────────────────────────────────────\n`;
          text += !mdFound
            ? `No Mahadasha found matching '${mdQuery}'. Available lords:\n`
            : `No Antardasha found matching '${adQuery}' in ${formatPlanetName(mdFound.lord, "sanskrit")} MD.\nAvailable lords:\n`;
          text += VIMSHOTTARI_LORDS.map(({ name }) => formatPlanetName(name, "sanskrit")).join(", ");
        }
        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "text",
            content: text,
          },
        ]);
        return;
      }

      if (action.startsWith("md")) {
        const cleanedArgs = args.filter((a) => a.toLowerCase() !== "ad");
        const queryPlanet = cleanedArgs[0] ?? "";
        const adQuery = cleanedArgs[1] ?? "";
        const mdFound = findGrahaMatch(mahadashas, queryPlanet);

        if (mdFound && adQuery) {
          const adFound = findGrahaMatch(mdFound.antardashas, adQuery);
          const text = adFound
            ? renderPratyantardashas(mdFound.lord, adFound)
            : `No Antardasha found matching '${adQuery}' in ${formatPlanetName(mdFound.lord, "sanskrit")} MD.`;
          setOutputs((prev) => [
            ...prev,
            {
              id: String(Date.now()),
              command: trimmed,
              timestamp: nowTime(),
              type: "text",
              content: text,
            },
          ]);
          return;
        }

        let text = `⏱️ Vimshottari Dasha Query Result for '${trimmed}':\n`;
        text += `──────────────────────────────────────────────────────────────────\n`;
        if (mdFound) {
          const mahaName = formatPlanetName(mdFound.lord, "sanskrit");
          text += `Mahadasha: ${mahaName} (${mdFound.startDate.toLocaleDateString()} to ${mdFound.endDate.toLocaleDateString()})\n`;
          text += `Antardashas (${mdFound.antardashas.length}):\n`;
          mdFound.antardashas.forEach((ad) => {
            text += `  • ${mahaName} - ${formatPlanetName(ad.lord, "sanskrit").padEnd(10, " ")} : ${ad.startDate.toLocaleDateString()} ➔ ${ad.endDate.toLocaleDateString()}\n`;
          });
          text += `\nTip: Run 'MD ${queryPlanet} <AD>' or 'PD ${queryPlanet} <AD>' (e.g. PD ${queryPlanet} Sa) to view Pratyantardashas.`;
        } else {
          text += `No Mahadasha found matching '${queryPlanet}'. Available lords:\n`;
          text += VIMSHOTTARI_LORDS.map(({ name }) => formatPlanetName(name, "sanskrit")).join(", ");
        }
        setOutputs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            command: trimmed,
            timestamp: nowTime(),
            type: "text",
            content: text,
          },
        ]);
        return;
      }

      const { lord, years, months, days } = j.dashaBalance;
      let text = `⏳ Vimshottari 120-Year Mahadasha Schedule (Birth Balance: ${formatPlanetName(lord, "sanskrit")} Mahadasha: ${years}y ${months}m ${days}d remaining at birth):\n`;
      text += `──────────────────────────────────────────────────────────────────\n`;
      mahadashas.forEach((p) => {
        const isRunning = j.currentDasha?.mahadasha === p.lord;
        const marker = isRunning ? " ➔ [RUNNING]" : "";
        text += `• ${formatPlanetName(p.lord, "sanskrit").padEnd(10, " ")} : ${p.startDate.toLocaleDateString()}  to  ${p.endDate.toLocaleDateString()}${marker}\n`;
      });
      text += `──────────────────────────────────────────────────────────────────\n`;
      text += `Tip: Run 'MD <Graha>' (e.g. 'MD Gu' or 'MD Sa') to see Antardashas.`;

      setOutputs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          command: trimmed,
          timestamp: nowTime(),
          type: "text",
          content: text,
        },
      ]);
      return;
    }

    // 15. HISTORY
    if (action === "history") {
      let text = `📜 Command History:\n`;
      history.forEach((h, idx) => {
        text += `  ${String(idx + 1).padStart(3, " ")}  ${h}\n`;
      });
      setOutputs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          command: trimmed,
          timestamp: nowTime(),
          type: "text",
          content: text,
        },
      ]);
      return;
    }

    // 16. EXIT / QUIT
    if (action === "exit" || action === "quit") {
      if (onClose) {
        onClose();
      } else if (onNavigatePage) {
        onNavigatePage("home");
      }
      return;
    }

    // Auto-detect direct custom formula or template key (e.g. "L1 is Strong" or "vivaha" or "gurubalam")
    if (action === "if") {
      if (depth >= 3) {
        report("Conditional command nesting limit (3) reached.", "error");
        return;
      }
      const rawIfBody = trimmed.slice(2).trim();
      const { text: ifBody, targetDate, dateLabel } = extractDateFlag(rawIfBody);
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, targetDate);
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      const res = evaluateTerminalIfCommand(ifBody, ctx, dateLabel);
      report(res.output, res.ok ? "text" : "error");
      if (res.ok && res.actionType === "command" && res.actionValue) {
        executeCommand(res.actionValue, undefined, depth + 1);
      }
      return;
    }

    const directFormula = extractDateFlag(trimmed);
    const directTpl = resolveTerminalTemplate(directFormula.text);
    const directParsed = directTpl ? null : parseCustomRuleFormula(directFormula.text);
    if (directTpl || (directParsed && !("error" in directParsed))) {
      const ctx = resolveTerminalChartContext(activeProfile, birthDraft.current, directFormula.targetDate);
      if (!ctx) {
        report("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>' first.", "error");
        return;
      }
      const res = evaluateTerminalFormula(directFormula.text, ctx, directFormula.dateLabel);
      report(res.output, res.ok ? "text" : "error");
      return;
    }

    // Default: Unknown Command
    setOutputs((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        command: trimmed,
        timestamp: nowTime(),
        type: "error",
        content: `bash: ${action}: command not found.\nType 'help' to see available commands or click quick chips above.`,
      },
    ]);
  };

  const suggestions = suggestDismissed ? [] : getTerminalAutocompleteSuggestions(inputVal);

  const applySuggestion = (insertText: string) => {
    setInputVal(insertText);
    setSuggestIndex(-1);
    setSuggestDismissed(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape" && suggestions.length > 0) {
      e.preventDefault();
      setSuggestDismissed(true);
      setSuggestIndex(-1);
      return;
    }
    if (e.key === "ArrowDown" && suggestions.length > 0) {
      e.preventDefault();
      setSuggestIndex((prev) => (prev + 1) % suggestions.length);
      return;
    }
    if (e.key === "ArrowUp" && suggestions.length > 0 && (suggestIndex >= 0 || inputVal.trim().length > 0)) {
      e.preventDefault();
      setSuggestIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      return;
    }
    if (e.key === "Enter" && suggestions.length > 0 && suggestIndex >= 0) {
      e.preventDefault();
      applySuggestion(suggestions[suggestIndex].insertText);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (history.length > 0) {
        const nextIdx =
          historyIndex === -1
            ? history.length - 1
            : Math.max(0, historyIndex - 1);
        setHistoryIndex(nextIdx);
        setInputVal(history[nextIdx] || "");
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIndex !== -1) {
        const nextIdx = historyIndex + 1;
        if (nextIdx >= history.length) {
          setHistoryIndex(-1);
          setInputVal("");
        } else {
          setHistoryIndex(nextIdx);
          setInputVal(history[nextIdx]);
        }
      }
    } else if (e.key === "Tab" && !e.shiftKey) {
      if (suggestions.length > 0) {
        e.preventDefault();
        const chosen = suggestIndex >= 0 ? suggestions[suggestIndex] : suggestions[0];
        applySuggestion(chosen.insertText);
      }
    }
  };

  const latestChartOutput = [...outputs].reverse().find((o) => o.type === "chart" && o.chartData);
  const activeChart = latestChartOutput?.chartData;
  const sideGridCells = activeChart ? activeChart.cells : null;

  const typedCmdToken = inputVal.trim().split(/\s+/)[0].toLowerCase();
  const lastCmdToken = (outputs[outputs.length - 1]?.command?.trim().split(/\s+/)[0] || "").toLowerCase();
  const activeCmdToken = typedCmdToken || selectedGuideId || lastCmdToken || "chart";
  const guideKey = GUIDE_ALIASES[activeCmdToken] || activeCmdToken;
  const activeGuide = COMMAND_GUIDES[guideKey] || COMMAND_GUIDES.chart;

  return (
    <div
      className={`astro-terminal-container ${isFullscreen ? "fullscreen" : ""}`}
    >
      <div
        className={`astro-terminal-window theme-${theme} ${crtEffect ? "crt-effect" : ""}`}
        style={{ "--term-output-font-size": `${fontSizePx}px` } as React.CSSProperties}
      >
        <header className="astro-terminal-header">
          <div className="astro-terminal-title">
            <span className="astro-terminal-icon"><Terminal size={18} aria-hidden="true" /></span>
            <h1>Astro Terminal</h1>
          </div>

          <nav className="astro-terminal-menubar" ref={menuBarRef} aria-label="Command categories">
            {COMMAND_MENUS.map((menu) => {
              const isOpen = openMenuId === menu.id;
              return (
                <div className="astro-menu-group" key={menu.id}>
                  <button
                    type="button"
                    className={`astro-menu-trigger${isOpen ? " is-open" : ""}`}
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    onClick={() => setOpenMenuId(isOpen ? null : menu.id)}
                  >
                    <span>{menu.label}</span>
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
                  {isOpen && (
                    <div className="astro-menu-dropdown" role="menu">
                      {menu.items.map((item) => (
                        <button
                          type="button"
                          role="menuitem"
                          key={item.label}
                          className="astro-menu-item"
                          title={item.command ?? item.label}
                          onClick={() => {
                            setOpenMenuId(null);
                            if (item.action === "match-picker") {
                              setMatchProfiles(matchProfiles === null ? readBirthProfiles() : null);
                              setGroomId("");
                              setBrideId("");
                              setMatchNotice("");
                            } else if (item.command) {
                              executeCommand(item.command);
                            }
                          }}
                        >
                          <span>{item.label}</span>
                          {item.command && <code>{item.command}</code>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="astro-terminal-actions">
            <button
              className="astro-term-btn astro-term-font-btn"
              type="button"
              onClick={() => adjustFontSize(-1)}
              disabled={fontSizePx <= 11}
              aria-label="Decrease font size"
              title={`Decrease font size (${fontSizePx}px)`}
            >
              A-
            </button>
            <button
              className="astro-term-btn astro-term-font-btn"
              type="button"
              onClick={() => adjustFontSize(1)}
              disabled={fontSizePx >= 24}
              aria-label="Increase font size"
              title={`Increase font size (${fontSizePx}px)`}
            >
              A+
            </button>
            <AstroTerminalHelp />
            <details className="astro-terminal-settings">
              <summary className="astro-term-btn" aria-label="Terminal settings"><Settings2 size={18} aria-hidden="true" /> <span>Settings</span></summary>
              <div className="astro-terminal-settings-panel">
                <label>
                  Theme
                  <select value={theme} onChange={(event) => setTheme(event.target.value as TerminalTheme)}>
                    {TERMINAL_THEMES.map((name) => <option key={name} value={name}>{name[0].toUpperCase() + name.slice(1)}</option>)}
                  </select>
                </label>
                <label className="astro-terminal-toggle">
                  <input type="checkbox" checked={crtEffect} onChange={(event) => setCrtEffect(event.target.checked)} />
                  CRT scanlines
                </label>
              </div>
            </details>
            <button
              className="astro-term-btn astro-terminal-workbench-toggle"
              type="button"
              onClick={toggleWorkbench}
              aria-label={showWorkbench ? "Hide side panel" : "Show side panel"}
              title={showWorkbench ? "Hide side panel" : "Show side panel"}
            >
              {showWorkbench ? <PanelRightClose size={18} aria-hidden="true" /> : <PanelRightOpen size={18} aria-hidden="true" />}
            </button>
            <button className="astro-term-btn" type="button" onClick={() => setOutputs([])} aria-label="Clear output" title="Clear output">
              <Trash2 size={18} aria-hidden="true" />
            </button>
            <button className="astro-term-btn" type="button" onClick={() => setIsFullscreen(!isFullscreen)}
              aria-label={isFullscreen ? "Restore terminal" : "Maximize terminal"} title={isFullscreen ? "Restore terminal" : "Maximize terminal"}>
              {isFullscreen ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
            </button>
            <button className="astro-term-btn" type="button" onClick={() => onClose ? onClose() : onNavigatePage?.("home")}
              aria-label="Close terminal" title="Close terminal">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className={`astro-terminal-workspace${showWorkbench ? " has-sidebar" : ""}`}>
          <div className="astro-terminal-main">
            {selectedPlace && (
              <p className="astro-terminal-place" role="status">Selected place · {selectedPlace.name} ({selectedPlace.timeZone})</p>
            )}

            {matchProfiles && (
              <form className="astro-terminal-match-picker" onSubmit={insertMatchCommand} aria-label="Select profiles to match">
                {matchProfiles.length < 2 ? <p>Save at least two birth profiles to use this shortcut.</p> : (
                  <>
                    <label>Groom
                      <select value={groomId} onChange={(event) => setGroomId(event.target.value)}>
                        <option value="">Select a profile</option>
                        {matchProfiles.map(({ id, name, date }) => <option key={id} value={id} disabled={id === brideId}>{name} · {date}</option>)}
                      </select>
                    </label>
                    <label>Bride
                      <select value={brideId} onChange={(event) => setBrideId(event.target.value)}>
                        <option value="">Select a profile</option>
                        {matchProfiles.map(({ id, name, date }) => <option key={id} value={id} disabled={id === groomId}>{name} · {date}</option>)}
                      </select>
                    </label>
                    <button type="submit" className="astro-term-run" disabled={!groomId || !brideId}>Insert command</button>
                  </>
                )}
                {matchNotice && <p role="status">{matchNotice}</p>}
              </form>
            )}

            <div className="astro-terminal-body" ref={terminalBodyRef} onScroll={handleOutputScroll}
              role="log" aria-label="Command results" tabIndex={0}>
              {outputs.length === 0 && (
                <div className="astro-terminal-empty">
                  <Terminal size={26} aria-hidden="true" />
                  <h2>Ready for a command</h2>
                  <p>Choose a shortcut above or type <code>help</code> to see all commands.</p>
                </div>
              )}
              {outputs.map((out) => (
                <article key={out.id} className="astro-cmd-record">
                  <header className="astro-cmd-prompt-echo">
                    <span className="echo-prompt" aria-hidden="true">$</span>
                    <code className="echo-text">{out.command}</code>
                    <span className="echo-time">{out.timestamp}</span>
                    <button type="button" className="astro-term-btn astro-term-copy" onClick={(event) => void copyResult(event, out.id)}
                      aria-label={`Copy result for ${out.command}`} title="Copy result">
                      <Copy size={16} aria-hidden="true" />
                      <span>Copy</span>
                    </button>
                  </header>
                  {copyStatus?.id === out.id && (
                    <p className="astro-terminal-copy-status" role="status">{copyStatus.copied ? "Result copied." : "Clipboard unavailable. Select the result to copy it."}</p>
                  )}

                  <div className="astro-cmd-result">
                    {out.type === "banner" && <pre className="term-banner-pre">{out.content}</pre>}
                    {out.type === "text" && (
                      <div className="term-text-flow">
                        {String(out.content || "").split("\n").map((line, idx) =>
                          /^\s*[─━\-=]{8,}\s*$/.test(line) ? (
                            <hr key={idx} className="term-divider" />
                          ) : (
                            <pre key={idx}>{line || "\u00A0"}</pre>
                          ),
                        )}
                      </div>
                    )}

                    {out.type === "error" && (
                      <pre style={{ color: "#ff5f56", fontWeight: "bold" }}>
                        {out.content}
                      </pre>
                    )}

                    {/* Rich Chart Output */}
                    {out.type === "chart" && out.chartData && (
                      <div className="term-kundali-wrap">
                        <div className="term-kundali-header">
                          {out.chartData.title} — {out.chartData.date}{" "}
                          {out.chartData.time} ({out.chartData.city})
                        </div>

                        {(
                          [
                            { label: "Rashi Chart (D1)", cells: out.chartData.cells, dasha: out.chartData.dashaSummary },
                            ...(out.chartData.navamshaCells
                              ? [{ label: "Navamsha Chart (D9)", cells: out.chartData.navamshaCells, dasha: undefined }]
                              : []),
                          ]
                        ).map((grid) => (
                          <div className="term-kundali-grid" key={grid.label} style={grid.label.includes("D9") ? { marginTop: "0.85rem" } : undefined}>
                            <div className="term-kundali-center">
                              <div className="center-title">{grid.label}</div>
                              {grid.dasha && (
                                <div className="term-kundali-dasha">{grid.dasha}</div>
                              )}
                            </div>
                            {[11, 0, 1, 2, 10, 3, 9, 4, 8, 7, 6, 5].map((rashi) => {
                              const planets = grid.cells[rashi]?.planets ?? [];
                              return (
                                <div key={rashi}
                                  className={`term-rasi-cell${planets.some((planet) => planet.isLagna) ? " has-lagna" : ""}`}>
                                  <div className="term-rasi-planets">
                                    {planets.map(({ name, deg }) => (
                                      <span key={name} className={`term-planet-tag ${getPlanetColorClass(name)}`}>
                                        <span className="name">{formatPlanetShortName(name, "sanskrit")}</span>
                                        {out.chartData?.showDegrees && deg && <span className="deg">{deg}</span>}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Rich Marriage Match Output */}
                    {out.type === "match" && out.matchData && (
                      <div className="term-match-card">
                        <div className="term-match-header">
                          <div>
                            💑 <b style={{ color: "var(--term-gold)" }}>Ashtakuta 36-Guna Marriage Scorecard</b>
                            <div
                              style={{
                                color: "var(--term-text-muted)",
                                fontSize: "11px",
                                marginTop: "2px",
                              }}
                            >
                              Groom: <b style={{ color: "#82b1ff" }}>{out.matchData.boyName}</b> | Bride:{" "}
                              <b style={{ color: "#ff66c4" }}>{out.matchData.girlName}</b>
                            </div>
                          </div>
                          <div className="score-box" style={{ color: out.matchData.calculation.totalScore >= 18 ? "#00e676" : "#ff5252" }}>
                            {out.matchData.calculation.totalScore} /{" "}
                            {out.matchData.calculation.maxScore} (
                            {out.matchData.calculation.percentage}%)
                          </div>
                        </div>

                        <table className="term-score-table">
                          <thead>
                            <tr>
                              <th>Kuta Name</th>
                              <th>Bride</th>
                              <th>Groom</th>
                              <th>Score</th>
                              <th>Max</th>
                            </tr>
                          </thead>
                          <tbody>
                            {out.matchData.calculation.kutas.map((k, idx) => (
                              <tr key={idx}>
                                <td style={{ color: "#00f0ff", fontWeight: "600" }}>{k.name}</td>
                                <td>{k.brideVal}</td>
                                <td>{k.groomVal}</td>
                                <td
                                  style={{
                                    fontWeight: "bold",
                                    color:
                                      k.score === k.max
                                        ? "#00e676"
                                        : k.score > 0
                                          ? "var(--term-gold)"
                                          : "#ff5252",
                                  }}
                                >
                                  {k.score}
                                </td>
                                <td style={{ opacity: 0.7 }}>{k.max}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        <div
                          className={`term-match-verdict ${out.matchData.calculation.totalScore >= 24
                            ? "good"
                            : out.matchData.calculation.totalScore >= 18
                              ? "average"
                              : "poor"
                            }`}
                        >
                          <span>Verdict: {out.matchData.calculation.verdict}</span>
                          <span>
                            {out.matchData.calculation.totalScore >= 24
                              ? "✅ Highly Favorable Match"
                              : out.matchData.calculation.totalScore >= 18
                                ? "⚠️ Average / Acceptable Match"
                                : "❌ Inauspicious Match (Remedies required)"}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Rich Panchanga Output */}
                    {out.type === "panchang" && out.panchangData && (
                      <div className="term-panchang-box">
                        <div
                          style={{
                            fontSize: "12.5px",
                            fontWeight: "bold",
                            color: "var(--term-gold)",
                            marginBottom: "10px",
                            letterSpacing: "0.5px",
                          }}
                        >
                          🗓️ Daily Panchangam — {out.panchangData.date} (
                          {out.panchangData.vaara}) | {out.panchangData.city}
                        </div>

                        <div className="term-panchang-row">
                          <div className="term-panchang-label">Tithi</div>
                          <div className="term-panchang-value" style={{ color: "var(--term-gold)" }}>
                            {out.panchangData.tithi}
                          </div>
                        </div>
                        <div className="term-panchang-row">
                          <div className="term-panchang-label">Nakshatra</div>
                          <div className="term-panchang-value" style={{ color: "#00e676" }}>
                            {out.panchangData.nakshatra}
                          </div>
                        </div>
                        <div className="term-panchang-row">
                          <div className="term-panchang-label">Yoga</div>
                          <div className="term-panchang-value" style={{ color: "#b388ff" }}>
                            {out.panchangData.yoga}
                          </div>
                        </div>
                        <div className="term-panchang-row">
                          <div className="term-panchang-label">Karana</div>
                          <div className="term-panchang-value" style={{ color: "#82b1ff" }}>
                            {out.panchangData.karana}
                          </div>
                        </div>
                        <div className="term-panchang-row">
                          <div className="term-panchang-label">Sunrise / Sunset</div>
                          <div className="term-panchang-value">
                            <span style={{ color: "var(--term-gold)" }}>☀️ {out.panchangData.sunrise}</span> —{" "}
                            <span style={{ color: "#ff66c4" }}>🌙 {out.panchangData.sunset}</span>
                          </div>
                        </div>
                        <div className="term-panchang-row">
                          <div className="term-panchang-label">Rahu Kalam</div>
                          <div className="term-panchang-value highlight-red">
                            {out.panchangData.rahuKalam} [Inauspicious]
                          </div>
                        </div>
                        <div className="term-panchang-row">
                          <div className="term-panchang-label">Yamagandam</div>
                          <div className="term-panchang-value" style={{ color: "#ff9100" }}>
                            {out.panchangData.yamagandam}
                          </div>
                        </div>
                        <div className="term-panchang-row">
                          <div className="term-panchang-label">Gulika Kalam</div>
                          <div className="term-panchang-value" style={{ color: "#ffca28" }}>
                            {out.panchangData.gulikaKalam}
                          </div>
                        </div>
                        <div className="term-panchang-row">
                          <div className="term-panchang-label">Abhijit Muhurtha</div>
                          <div className="term-panchang-value highlight-green">
                            {out.panchangData.abhijit} [Highly Auspicious]
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>

            {!isAtLatest && (
              <div className="astro-terminal-latest">
                <button type="button" className="astro-term-btn" onClick={jumpToLatest}>
                  <ArrowDown size={16} aria-hidden="true" /> Latest result
                </button>
              </div>
            )}

            <div className="astro-terminal-input-wrap">
              {suggestions.length > 0 && (
                <div className="astro-terminal-suggest" role="listbox" aria-label="Command suggestions">
                  {suggestions.map((s, idx) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected={idx === suggestIndex}
                      key={s.label}
                      className={`astro-suggest-item${idx === suggestIndex ? " is-active" : ""}`}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        applySuggestion(s.insertText);
                      }}
                    >
                      <span className="astro-suggest-cmd">{s.label}</span>
                      <span className="astro-suggest-desc">{s.description}</span>
                    </button>
                  ))}
                </div>
              )}

              <form className="astro-terminal-prompt-line" onSubmit={(event) => {
                event.preventDefault();
                executeCommand(inputVal);
                setInputVal("");
                setSuggestIndex(-1);
                setSuggestDismissed(false);
              }}>
                <div className="astro-terminal-prompt-label" aria-hidden="true">
                  <span className="user">epata</span>
                  <span className="symbol">$</span>
                </div>
                <input
                  ref={inputRef}
                  type="text"
                  className="astro-terminal-input"
                  value={inputVal}
                  onChange={(event) => {
                    setInputVal(event.target.value);
                    setSuggestDismissed(false);
                    setSuggestIndex(-1);
                  }}
                  onKeyDown={handleKeyDown}
                  aria-label="Terminal command"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="go"
                  placeholder="Type a command…"
                />
                <button className="astro-term-run" type="submit" disabled={!inputVal.trim()}>
                  <Play size={16} aria-hidden="true" /> Run
                </button>
              </form>
            </div>
          </div>

          {showWorkbench && (
            <aside className="astro-terminal-sidebar" aria-label="Terminal workbench">
              <section className="astro-side-card astro-side-chart-card">
                <div className="astro-side-chart-header">
                  <h3>{activeChart ? (activeChart.vargaLabel || "Rashi Chart (D1)") : "Active Chart"}</h3>
                  <div className="astro-side-ctx-pills">
                    <span title="Selected Place">📍 {selectedPlace ? selectedPlace.name : "Default"}</span>
                    {activeProfile && <span title="Loaded Profile">👤 {activeProfile.name}</span>}
                  </div>
                </div>

                {activeChart && sideGridCells ? (
                  <>
                    <div className="astro-side-chart-sub">
                      {activeChart.title} · {activeChart.date} {activeChart.time} ({activeChart.city})
                    </div>
                    <div className="term-kundali-grid astro-side-kundali">
                      <div className="term-kundali-center">
                        <div className="center-title">{activeChart.vargaLabel || "Rashi Chart (D1)"}</div>
                        {activeChart.dashaSummary && (
                          <div className="term-kundali-dasha">{activeChart.dashaSummary}</div>
                        )}
                      </div>
                      {[11, 0, 1, 2, 10, 3, 9, 4, 8, 7, 6, 5].map((rashi) => {
                        const planets = sideGridCells[rashi]?.planets ?? [];
                        return (
                          <div
                            key={rashi}
                            className={`term-rasi-cell${planets.some((planet) => planet.isLagna) ? " has-lagna" : ""}`}
                          >
                            <div className="term-rasi-planets">
                              {planets.map(({ name, deg }) => (
                                <span key={name} className={`term-planet-tag ${getPlanetColorClass(name)}`}>
                                  <span className="name">{formatPlanetShortName(name, "sanskrit")}</span>
                                  {activeChart.showDegrees && deg && <span className="deg">{deg}</span>}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="astro-side-empty-chart">
                    <p>No chart loaded yet. Switch view anytime with a command:</p>
                    <div className="astro-side-chips">
                      <button type="button" className="astro-side-chip" onClick={() => executeCommand("chart")}>chart (D1)</button>
                      <button type="button" className="astro-side-chip" onClick={() => executeCommand("tchart")}>tchart (Transit)</button>
                      <button type="button" className="astro-side-chip" onClick={() => executeCommand("pchart")}>pchart (Prashna)</button>
                      <button type="button" className="astro-side-chip" onClick={() => executeCommand("chart --d9")}>chart --d9</button>
                    </div>
                  </div>
                )}
              </section>

              <section className="astro-side-card astro-side-guide-card">
                <div className="astro-side-guide-head">
                  <h3>Command Syntax &amp; Guide</h3>
                  <span className="astro-side-guide-title">{activeGuide.title}</span>
                </div>

                <div className="astro-side-guide">
                  <code className="astro-side-syntax">{activeGuide.syntax}</code>
                  <p className="astro-side-summary">{activeGuide.purpose}</p>

                  {activeGuide.howToUse.length > 0 && (
                    <ul className="astro-side-how">
                      {activeGuide.howToUse.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ul>
                  )}

                  {activeGuide.aliases && activeGuide.aliases.length > 0 && (
                    <div className="astro-side-aliases">
                      Aliases: {activeGuide.aliases.map((a) => <code key={a}>{a}</code>)}
                    </div>
                  )}

                  <div className="astro-side-examples">
                    <div className="astro-side-group-title">Examples (click to insert)</div>
                    {activeGuide.examples.map((ex) => (
                      <button
                        key={ex.cmd}
                        type="button"
                        className="astro-side-example"
                        title={`Insert "${ex.cmd}"`}
                        onClick={() => {
                          setInputVal(ex.cmd);
                          inputRef.current?.focus();
                        }}
                      >
                        <code>{ex.cmd}</code>
                        <span className="astro-side-example-note">{ex.note}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {suggestions.length > 0 && inputVal.trim().length > 0 && (
                  <div className="astro-side-suggestions">
                    <div className="astro-side-group-title">Matching Commands</div>
                    <div className="astro-side-chips">
                      {suggestions.slice(0, 6).map((s) => (
                        <button
                          key={s.label}
                          type="button"
                          className="astro-side-chip"
                          title={s.description}
                          onClick={() => applySuggestion(s.insertText)}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="astro-side-suggestions">
                  <div className="astro-side-group-title">Browse All Commands</div>
                  <div className="astro-side-chips">
                    {Object.values(COMMAND_GUIDES).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        className={`astro-side-chip${activeGuide.id === g.id ? " is-selected" : ""}`}
                        title={g.title}
                        onClick={() => setSelectedGuideId(g.id)}
                      >
                        {g.id}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </aside>
          )}
        </div>
      </div>
      {placePicker && (
        <MapLocationModal
          isOpen
          initialQuery={placePicker.query}
          currentCity={selectedPlace ?? defaultPlace()}
          onClose={() => setPlacePicker(null)}
          onSelectCity={(key) => {
            const city = getAllCities().find((location) => location.key === key);
            if (!city) {
              setOutputs((prev) => [...prev, {
                id: `place-error-${Date.now()}`, command: "place", timestamp: nowTime(), type: "error",
                content: "The selected location could not be saved to this browser.",
              }]);
              return;
            }
            setSelectedPlace(city);
            if (placePicker.command) executeCommand(placePicker.command, city);
            else birthDraft.current = null;
          }}
        />
      )}
    </div>
  );
}
