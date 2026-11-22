import React, { useState, useLayoutEffect, useRef } from "react";
import { ArrowDown, Copy, Maximize2, Minimize2, Play, Settings2, Terminal, Trash2, X } from "lucide-react";
import { type AppPageId } from "./Sidebar";
import MapLocationModal from "./MapLocationModal";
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
  calculateJataka,
  RASHI_NAMES,
  VIMSHOTTARI_LORDS,
} from "../lib/jataka";
import { birthUtcOffsetHours, formatClock, todayIso } from "../lib/format";
import { EVENT_RULES, MAX_MUHURTHA_SEARCH_DAYS, scanPanchangaDates, type EventType } from "../lib/muhurthaFinder";
import { formatRashiName, readAppSettings, SANSKRIT_PLANET_SHORT } from "../lib/settings";
import { buildManualLearningChart, calculateProfileLearningChart } from "../lib/studentLearningChart";
import { formatTerminalLearning } from "../lib/terminalLearning";
import "../styles/astroTerminal.css";

export type TerminalTheme = "matrix" | "amber" | "cyber" | "classic";

const TERMINAL_THEMES = ["classic", "matrix", "amber", "cyber"] as const;
const QUICK_COMMANDS = [
  { label: "Birth Chart", command: "chart" },
  { label: "Panchanga", command: "panchang" },
  { label: "Muhurtha", command: "muhurtha today" },
  { label: "Find Muhurtha", command: "finder --event marriage" },
  { label: "Planets", command: "planets" },
  { label: "Saved Profiles", command: "profiles" },
  { label: "Student Commands", command: "learn" },
  { label: "Command Help", command: "help" },
];

const STUDENT_COMMAND_HELP = `Student practice
  learn
    Show the student commands and examples.
  practice <La Su Ch Ku Bu Gu Sk Sa Ra Ke>
    Create a practice chart with ten Rashi numbers (Mesha 1 through Meena 12), separated by spaces or commas.
    Example: practice 2 11 8 6 10 7 10 6 3 9
  bhava <1–12>
    Show occupants, incoming full aspects and the Bhava lord. Example: bhava 7
  graha <planet>
    Show placement, lordships, planets in the same Rashi and full aspects. Example: graha Sk
  strength <1–12> <planet>
    Show Bhava Bala, Karaka Bala and Bhava Lord Bala. Example: strength 7 Sk

Before running bhava, graha or strength, use chart, load <number>, or practice.`;

const TERMINAL_COMMAND_HELP = `e-Jataka Astro Terminal

Birth charts and places
  chart [YYYY-MM-DD] [HH:mm[:ss]] [place] [--navamsha]
    Calculate a birth chart. Use --navamsha or --d9 to also show D9.
    Example: chart 2000-04-01 14:00 Mantralaya
    An unknown place opens the location picker. Select a result to resume the chart.
    With no arguments, chart uses the loaded profile or the current date and time.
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
  panchang [YYYY-MM-DD] [city]
    Show daily Panchanga. Example: panchang 2026-11-25 tirupati
  muhurtha [YYYY-MM-DD|today] [city]
    Show daily time windows. Example: muhurtha today
  finder [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--event type] [--city city]
    Screen dates for Panchanga Shuddhi and event conditions. Both dates count (maximum ${MAX_MUHURTHA_SEARCH_DAYS} days).
    The default range is 30 days from the starting date. Events: ${Object.keys(EVENT_RULES).join(", ")}.
    Example: finder --event marriage --from 2026-11-25 --to 2026-12-31 --city hyderabad
    Short form: finder 2026-11-25 2026-12-31
    Panchanga, Muhurtha and Finder use the place selected with place, or the default city in Settings.
  planets [YYYY-MM-DD] [HH:mm]
    Show planetary positions, retrogression, speeds and dignities.
  dasha
    Show the Vimshottari Mahadasha schedule.
  MD <Planet> [- AD <Planet>] [- PD <Planet>]
    Query Dasha levels. Use Su, Mo, Ma, Me, Ju, Ve, Sa, Ra or Ke.
    Examples: MD Ju · MD Ju - AD Sa · MD Ju - AD Sa - PD Me

Terminal controls
  help                       Show this command reference.
  theme <classic|matrix|amber|cyber>   Switch the terminal theme.
  crt <on|off>               Toggle scanlines.
  history                    Show previous commands.
  banner / ssh               Show local console and engine information.
  clear / cls                Clear the results.
  exit / quit                Leave the terminal.

Aliases: chart = jataka, kundali, rasi · load = profile · match = vivaha, guna
panchang = panchanga · finder = mf, find-muhurtha · planets = grahas · dasha = vimshottari`;

interface CommandOutput {
  id: string;
  command: string;
  timestamp: string;
  type: "text" | "error" | "chart" | "match" | "panchang" | "banner";
  content?: string;
  chartData?: {
    title: string;
    date: string;
    time: string;
    city: string;
    lagnaRasi: number;
    lagnaDeg: number;
    cells: Array<{
      rasiIndex: number;
      nameEn: string;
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
      nameEn: string;
      planets: Array<{ name: string; deg: string; isLagna?: boolean }>;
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

  const terminalBodyRef = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const learningChart = useRef<{ chart: ExplorerChart; profileId?: string } | null>(null);
  const birthDraft = useRef<Omit<BirthProfile, "id" | "name"> | null>(null);
  const pendingDeletion = useRef<Pick<BirthProfile, "id" | "updatedAt"> | null>(null);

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
    const [y, m, d] = dateStr.includes("-")
      ? dateStr.split("-").map(Number)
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
  const executeCommand = (cmdText: string, chosenCity?: City) => {
    const trimmed = cmdText.trim();
    if (!trimmed) return;

    // Add to history
    if (!chosenCity) {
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

    function resolveDailyContext() {
      const first = args[0] ?? "";
      const hasDate = /^\d{4}-\d{2}-\d{2}$/.test(first);
      const city = resolveAlmanacPlace(args.slice(hasDate || first.toLowerCase() === "today" ? 1 : 0).join(" "));
      if (!city) return null;
      return { city, targetDate: hasDate ? first : todayIso(city.timeZone) };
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
      setOutputs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          command: trimmed,
          timestamp: nowTime(),
          type: "text",
          content: `✓ Activated profile: ${selected.name} (${selected.date} ${selected.time}, ${selected.placeName || selected.cityKey})\nRun 'chart' or 'dasha' to inspect!`,
        },
      ]);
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
      const showNavamsha = args.some(
        (a) => a === "--navamsha" || a === "--d9"
      );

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

        // Cells for 12 Rashis (0 = Mesha to 11 = Meena)
        const cells = Array.from({ length: 12 }, (_, rasiIdx) => {
          const rInfo = RASHI_NAMES[rasiIdx];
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

          const isLagnaHere = result.ascendant.rasiIndex === rasiIdx;
          if (isLagnaHere) {
            planetsInRasi.unshift({
              name: "🚩 Lagna [ASC]",
              deg: `${result.ascendant.degInRasi.toFixed(1)}°`,
              isLagna: true,
            });
          }

          return {
            rasiIndex: rasiIdx,
            nameEn: rInfo.english,
            planets: planetsInRasi,
          };
        });

        let navamshaCells: any = undefined;
        if (showNavamsha) {
          navamshaCells = Array.from({ length: 12 }, (_, rasiIdx) => {
            const rInfo = RASHI_NAMES[rasiIdx];
            const planetsInNav: Array<{
              name: string;
              deg: string;
              isLagna?: boolean;
            }> = result.planets
              .filter((p) => p.navamshaRasiIndex === rasiIdx)
              .map((p) => ({
                name: p.name,
                deg: "",
              }));

            if (result.ascendant.navamshaRasiIndex === rasiIdx) {
              planetsInNav.unshift({
                name: "🚩 Lagna [ASC]",
                deg: "",
                isLagna: true,
              });
            }

            return {
              rasiIndex: rasiIdx,
              nameEn: rInfo.english,
              planets: planetsInNav,
            };
          });
        }

        const curDasha = result.currentDasha;
        const dashaSummary = curDasha
          ? `Current Running Dasha: ${curDasha.mahadasha} MD - ${curDasha.antardasha} AD`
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
              date: targetDate,
              time: targetTime,
              city: placeName,
              lagnaRasi: result.ascendant.rasiIndex,
              lagnaDeg: result.ascendant.degInRasi,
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

    // 9. MARRIAGE MATCHING (`match` / `vivaha` / `guna`)
    if (action === "match" || action === "vivaha" || action === "guna") {
      const profiles = readBirthProfiles();
      let boyMoonLong = 0;
      let girlMoonLong = 0;
      let boyAscLong = 0;
      let girlAscLong = 0;
      let boyMarsLong = 0;
      let girlMarsLong = 0;
      let boyName = "Groom";
      let girlName = "Bride";

      // Case A: Index numbers provided e.g. "match 1 2"
      if (
        args.length >= 2 &&
        !isNaN(parseInt(args[0], 10)) &&
        !isNaN(parseInt(args[1], 10))
      ) {
        const i1 = parseInt(args[0], 10) - 1;
        const i2 = parseInt(args[1], 10) - 1;
        if (
          i1 >= 0 &&
          i1 < profiles.length &&
          i2 >= 0 &&
          i2 < profiles.length
        ) {
          const p1 = profiles[i1];
          const p2 = profiles[i2];
          boyName = p1.name;
          girlName = p2.name;

          const c1 = resolveCity(p1.placeName || p1.cityKey);
          const c2 = resolveCity(p2.placeName || p2.cityKey);
          const dt1 = parseDateTimeParts(p1.date, p1.time);
          const dt2 = parseDateTimeParts(p2.date, p2.time);

          const j1 = calculateJataka({
            year: dt1.year,
            month: dt1.month,
            day: dt1.day,
            hour: dt1.hour,
            minute: dt1.minute,
            second: dt1.second,
            tzOffsetHours: 5.5,
            latitude: c1.latitude,
            longitude: c1.longitude,
          });
          const j2 = calculateJataka({
            year: dt2.year,
            month: dt2.month,
            day: dt2.day,
            hour: dt2.hour,
            minute: dt2.minute,
            second: dt2.second,
            tzOffsetHours: 5.5,
            latitude: c2.latitude,
            longitude: c2.longitude,
          });

          const bMoon = j1.planets.find(
            (p) => p.name.toLowerCase() === "moon"
          );
          const gMoon = j2.planets.find(
            (p) => p.name.toLowerCase() === "moon"
          );
          const bMars = j1.planets.find(
            (p) => p.name.toLowerCase() === "mars"
          );
          const gMars = j2.planets.find(
            (p) => p.name.toLowerCase() === "mars"
          );

          boyMoonLong = bMoon?.fullLongitude || 0;
          girlMoonLong = gMoon?.fullLongitude || 0;
          boyAscLong = j1.ascendant.fullLongitude;
          girlAscLong = j2.ascendant.fullLongitude;
          boyMarsLong = bMars?.fullLongitude || 0;
          girlMarsLong = gMars?.fullLongitude || 0;
        } else {
          setOutputs((prev) => [
            ...prev,
            {
              id: String(Date.now()),
              command: trimmed,
              timestamp: nowTime(),
              type: "error",
              content: `Profile index out of bounds. Type 'profiles' to see list.`,
            },
          ]);
          return;
        }
      } else {
        if (profiles.length >= 2) {
          const p1 = profiles[0];
          const p2 = profiles[1];
          boyName = p1.name;
          girlName = p2.name;

          const c1 = resolveCity(p1.placeName || p1.cityKey);
          const c2 = resolveCity(p2.placeName || p2.cityKey);
          const dt1 = parseDateTimeParts(p1.date, p1.time);
          const dt2 = parseDateTimeParts(p2.date, p2.time);

          const j1 = calculateJataka({
            year: dt1.year,
            month: dt1.month,
            day: dt1.day,
            hour: dt1.hour,
            minute: dt1.minute,
            second: dt1.second,
            tzOffsetHours: 5.5,
            latitude: c1.latitude,
            longitude: c1.longitude,
          });
          const j2 = calculateJataka({
            year: dt2.year,
            month: dt2.month,
            day: dt2.day,
            hour: dt2.hour,
            minute: dt2.minute,
            second: dt2.second,
            tzOffsetHours: 5.5,
            latitude: c2.latitude,
            longitude: c2.longitude,
          });

          const bMoon = j1.planets.find(
            (p) => p.name.toLowerCase() === "moon"
          );
          const gMoon = j2.planets.find(
            (p) => p.name.toLowerCase() === "moon"
          );
          const bMars = j1.planets.find(
            (p) => p.name.toLowerCase() === "mars"
          );
          const gMars = j2.planets.find(
            (p) => p.name.toLowerCase() === "mars"
          );

          boyMoonLong = bMoon?.fullLongitude || 0;
          girlMoonLong = gMoon?.fullLongitude || 0;
          boyAscLong = j1.ascendant.fullLongitude;
          girlAscLong = j2.ascendant.fullLongitude;
          boyMarsLong = bMars?.fullLongitude || 0;
          girlMarsLong = gMars?.fullLongitude || 0;
        } else {
          boyMoonLong = 45.5; // Rohini
          girlMoonLong = 185.2; // Chitra
          boyName = "Demo Groom (Rohini)";
          girlName = "Demo Bride (Chitra)";
        }
      }

      const matchCalc = calculateAshtakuta(
        girlMoonLong,
        boyMoonLong,
        girlAscLong,
        boyAscLong,
        girlMarsLong,
        boyMarsLong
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
            tithi: `${pan.tithi.name} (Tithi #${pan.tithi.index})`,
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
      let targetDate =
        args[0] && args[0].includes("-") ? args[0] : "";
      let targetTime =
        args[1] && args[1].includes(":") ? args[1] : "12:00";
      if (!targetDate) {
        const now = new Date();
        targetDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      }
      const [y, m, d] = targetDate.split("-").map(Number);
      const [hh, mm] = targetTime.split(":").map(Number);
      const utHour = hh + mm / 60.0 - 5.5;
      const jd = julianDay(y, m, d, utHour);
      const planets = computePlanets(jd, 1);

      let text = `🪐 Planetary Ephemeris Longitudes (${targetDate} ${targetTime} IST):\n`;
      text += `────────────────────────────────────────────────────────────────────────────\n`;
      text += `Planet      Longitude    Sign (Zodiac)  Deg in Sign   Retrograde  Dignity\n`;
      text += `────────────────────────────────────────────────────────────────────────────\n`;
      planets.forEach((p) => {
        const rasi = Math.floor(p.longitude / 30);
        const rName = RASHI_NAMES[rasi]?.english || "";
        const deg = (p.longitude % 30).toFixed(2);
        const retro = p.speed < 0 ? "YES [R]" : "No";
        const dign = p.dignity || "Neutral";
        text += `${p.name.padEnd(10, " ")}  ${p.longitude.toFixed(2).padStart(6, " ")}°     ${rName.padEnd(12, " ")}  ${deg.padStart(5, " ")}°       ${retro.padEnd(10, " ")}  ${dign}\n`;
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

    // 14. DASHA / VIMSHOTTARI / MD
    if (
      action === "dasha" ||
      action === "vimshottari" ||
      action.startsWith("md")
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

      if (action.startsWith("md")) {
        let text = `⏱️ Vimshottari Dasha Query Result for '${trimmed}':\n`;
        text += `──────────────────────────────────────────────────────────────────\n`;
        const queryPlanet = args[0] ? args[0].toUpperCase() : "";
        const mdFound = mahadashas.find(
          (p) =>
            p.lord.toUpperCase().startsWith(queryPlanet) ||
            p.lord.toUpperCase() === queryPlanet
        );

        if (mdFound) {
          text += `Mahadasha: ${mdFound.lord} (${mdFound.startDate.toLocaleDateString()} to ${mdFound.endDate.toLocaleDateString()})\n`;
          text += `Antardashas (${mdFound.antardashas.length}):\n`;
          mdFound.antardashas.forEach((ad) => {
            text += `  • ${mdFound.lord} - ${ad.lord.padEnd(10, " ")} : ${ad.startDate.toLocaleDateString()} ➔ ${ad.endDate.toLocaleDateString()}\n`;
          });
        } else {
          text += `No Mahadasha found matching '${queryPlanet}'. Available lords:\n`;
          text += VIMSHOTTARI_LORDS.map((l) => l.name).join(", ");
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

      let text = `⏳ Vimshottari 120-Year Mahadasha Schedule (${j.dashaBalance ? "Birth Balance: " + (j.dashaBalance.text || j.dashaBalance.lord + " " + j.dashaBalance.years + "y") : ""}):\n`;
      text += `──────────────────────────────────────────────────────────────────\n`;
      mahadashas.forEach((p) => {
        const isRunning = j.currentDasha?.mahadasha === p.lord;
        const marker = isRunning ? " ➔ [RUNNING]" : "";
        text += `• ${p.lord.padEnd(10, " ")} : ${p.startDate.toLocaleDateString()}  to  ${p.endDate.toLocaleDateString()}${marker}\n`;
      });
      text += `──────────────────────────────────────────────────────────────────\n`;
      text += `Tip: Run 'MD <Planet>' (e.g. 'MD Ju' or 'MD Sa') to expand Antardashas!`;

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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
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
      const prefix = inputVal.trim().toLowerCase();
      if (!prefix || /\s/.test(prefix)) return;
      const commands = [
        "help",
        "chart",
        "match",
        "panchang",
        "muhurtha",
        "finder",
        "planets",
        "dasha",
        "profiles",
        "load",
        "save",
        "edit",
        "delete",
        "learn",
        "practice",
        "bhava",
        "graha",
        "strength",
        "cities",
        "place",
        "theme",
        "clear",
        "banner",
        "exit",
      ];
      const match = commands.find((c) => c.startsWith(prefix) && c !== prefix);
      if (match) {
        e.preventDefault();
        setInputVal(match + " ");
      }
    }
  };

  return (
    <div
      className={`astro-terminal-container ${isFullscreen ? "fullscreen" : ""}`}
    >
      <div
        className={`astro-terminal-window theme-${theme} ${crtEffect ? "crt-effect" : ""}`}
      >
        <header className="astro-terminal-header">
          <div className="astro-terminal-title">
            <span className="astro-terminal-icon"><Terminal size={20} aria-hidden="true" /></span>
            <div>
              <h1>Astro Terminal</h1>
              <p>Local command console</p>
            </div>
          </div>
          <div className="astro-terminal-actions">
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

        <div className="astro-terminal-toolbar" role="group" aria-label="Command shortcuts">
          {QUICK_COMMANDS.map(({ label, command }) => (
            <button type="button" className="astro-quick-chip" key={command}
              onClick={() => executeCommand(command)} title={command}>
              {label}
            </button>
          ))}
          <button type="button" className="astro-quick-chip" aria-expanded={matchProfiles !== null} onClick={() => {
            setMatchProfiles(matchProfiles === null ? readBirthProfiles() : null);
            setGroomId("");
            setBrideId("");
            setMatchNotice("");
          }}>Match Profiles</button>
          <button type="button" className="astro-quick-chip" onClick={() => executeCommand("place")}>Find Place</button>
        </div>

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
                {out.type === "text" && <pre>{out.content}</pre>}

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

                    <div className="term-kundali-grid">
                      {/* Top row: 11, 0, 1, 2 */}
                      {[11, 0, 1, 2].map((rIdx) => {
                        const cell = out.chartData?.cells[rIdx];
                        const hasLagna = cell?.planets.some(
                          (p) => p.isLagna
                        );
                        return (
                          <div
                            key={rIdx}
                            className={`term-rasi-cell ${hasLagna ? "has-lagna" : ""}`}
                          >
                            <div className="term-rasi-title">
                              {cell?.nameEn}
                            </div>
                            <div className="term-rasi-planets">
                              {cell?.planets.map((p, pIdx) => (
                                <span
                                  key={pIdx}
                                  className={`term-planet-tag ${getPlanetColorClass(p.name)}`}
                                >
                                  <span className="name">{p.name}</span>
                                  <span className="deg">{p.deg}</span>
                                  {p.dignity && p.dignity !== "Neutral" && (
                                    <span
                                      className={`dignity-badge ${p.dignity.toLowerCase()}`}
                                    >
                                      {p.dignity}
                                    </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}

                      {/* Middle row 1: 10, CENTER, 3 */}
                      {(() => {
                        const cell10 = out.chartData?.cells[10];
                        const hasLagna10 = cell10?.planets.some(
                          (p) => p.isLagna
                        );
                        const cell3 = out.chartData?.cells[3];
                        const hasLagna3 = cell3?.planets.some(
                          (p) => p.isLagna
                        );

                        return (
                          <>
                            <div
                              className={`term-rasi-cell ${hasLagna10 ? "has-lagna" : ""}`}
                            >
                              <div className="term-rasi-title">
                                {cell10?.nameEn}
                              </div>
                              <div className="term-rasi-planets">
                                {cell10?.planets.map((p, pIdx) => (
                                  <span
                                    key={pIdx}
                                    className={`term-planet-tag ${getPlanetColorClass(p.name)}`}
                                  >
                                    <span className="name">{p.name}</span>
                                    <span className="deg">{p.deg}</span>
                                    {p.dignity && p.dignity !== "Neutral" && (
                                      <span
                                        className={`dignity-badge ${p.dignity.toLowerCase()}`}
                                      >
                                        {p.dignity}
                                      </span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="term-kundali-center">
                              <div className="center-title">
                                Rashi Chart (D1)
                              </div>
                              <div className="center-subtitle">
                                Lagna:{" "}
                                <span style={{ color: "#ff1744", fontWeight: "bold" }}>
                                  {
                                    RASHI_NAMES[
                                      out.chartData?.lagnaRasi || 0
                                    ]?.english
                                  }{" "}
                                  ({out.chartData?.lagnaDeg?.toFixed(1)}°)
                                </span>
                              </div>
                              {out.chartData?.dashaSummary && (
                                <div
                                  style={{
                                    fontSize: "11px",
                                    marginTop: "6px",
                                    color: "#ffd700",
                                    fontWeight: "600",
                                  }}
                                >
                                  {out.chartData.dashaSummary}
                                </div>
                              )}
                            </div>

                            <div
                              className={`term-rasi-cell ${hasLagna3 ? "has-lagna" : ""}`}
                            >
                              <div className="term-rasi-title">
                                {cell3?.nameEn}
                              </div>
                              <div className="term-rasi-planets">
                                {cell3?.planets.map((p, pIdx) => (
                                  <span
                                    key={pIdx}
                                    className={`term-planet-tag ${getPlanetColorClass(p.name)}`}
                                  >
                                    <span className="name">{p.name}</span>
                                    <span className="deg">{p.deg}</span>
                                    {p.dignity && p.dignity !== "Neutral" && (
                                      <span
                                        className={`dignity-badge ${p.dignity.toLowerCase()}`}
                                      >
                                        {p.dignity}
                                      </span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </>
                        );
                      })()}

                      {/* Middle row 2: 9, [Center spans], 4 */}
                      {(() => {
                        const cell9 = out.chartData?.cells[9];
                        const hasLagna9 = cell9?.planets.some(
                          (p) => p.isLagna
                        );
                        const cell4 = out.chartData?.cells[4];
                        const hasLagna4 = cell4?.planets.some(
                          (p) => p.isLagna
                        );
                        return (
                          <>
                            <div
                              className={`term-rasi-cell ${hasLagna9 ? "has-lagna" : ""}`}
                            >
                              <div className="term-rasi-title">
                                {cell9?.nameEn}
                              </div>
                              <div className="term-rasi-planets">
                                {cell9?.planets.map((p, pIdx) => (
                                  <span
                                    key={pIdx}
                                    className={`term-planet-tag ${getPlanetColorClass(p.name)}`}
                                  >
                                    <span className="name">{p.name}</span>
                                    <span className="deg">{p.deg}</span>
                                    {p.dignity && p.dignity !== "Neutral" && (
                                      <span
                                        className={`dignity-badge ${p.dignity.toLowerCase()}`}
                                      >
                                        {p.dignity}
                                      </span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div
                              className={`term-rasi-cell ${hasLagna4 ? "has-lagna" : ""}`}
                            >
                              <div className="term-rasi-title">
                                {cell4?.nameEn}
                              </div>
                              <div className="term-rasi-planets">
                                {cell4?.planets.map((p, pIdx) => (
                                  <span
                                    key={pIdx}
                                    className={`term-planet-tag ${getPlanetColorClass(p.name)}`}
                                  >
                                    <span className="name">{p.name}</span>
                                    <span className="deg">{p.deg}</span>
                                    {p.dignity && p.dignity !== "Neutral" && (
                                      <span
                                        className={`dignity-badge ${p.dignity.toLowerCase()}`}
                                      >
                                        {p.dignity}
                                      </span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </>
                        );
                      })()}

                      {/* Bottom row: 8, 7, 6, 5 */}
                      {[8, 7, 6, 5].map((rIdx) => {
                        const cell = out.chartData?.cells[rIdx];
                        const hasLagna = cell?.planets.some(
                          (p) => p.isLagna
                        );
                        return (
                          <div
                            key={rIdx}
                            className={`term-rasi-cell ${hasLagna ? "has-lagna" : ""}`}
                          >
                            <div className="term-rasi-title">
                              {cell?.nameEn}
                            </div>
                            <div className="term-rasi-planets">
                              {cell?.planets.map((p, pIdx) => (
                                <span
                                  key={pIdx}
                                  className={`term-planet-tag ${getPlanetColorClass(p.name)}`}
                                >
                                  <span className="name">{p.name}</span>
                                  <span className="deg">{p.deg}</span>
                                  {p.dignity && p.dignity !== "Neutral" && (
                                    <span
                                      className={`dignity-badge ${p.dignity.toLowerCase()}`}
                                    >
                                      {p.dignity}
                                    </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Rich Marriage Match Output */}
                {out.type === "match" && out.matchData && (
                  <div className="term-match-card">
                    <div className="term-match-header">
                      <div>
                        💑 <b style={{ color: "#ffd700" }}>Ashtakuta 36-Guna Marriage Scorecard</b>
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
                                    ? "#ffd700"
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
                      className={`term-match-verdict ${
                        out.matchData.calculation.totalScore >= 24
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
                        color: "#ffd700",
                        marginBottom: "10px",
                        letterSpacing: "0.5px",
                      }}
                    >
                      🗓️ Daily Panchangam — {out.panchangData.date} (
                      {out.panchangData.vaara}) | {out.panchangData.city}
                    </div>

                    <div className="term-panchang-row">
                      <div className="term-panchang-label">Tithi</div>
                      <div className="term-panchang-value" style={{ color: "#ffd700" }}>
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
                        <span style={{ color: "#ffd700" }}>☀️ {out.panchangData.sunrise}</span> —{" "}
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

        <form className="astro-terminal-prompt-line" onSubmit={(event) => {
          event.preventDefault();
          executeCommand(inputVal);
          setInputVal("");
        }}>
          <div className="astro-terminal-prompt-label" aria-hidden="true">
            <span className="user">vedic@ejataka</span>
            <span className="symbol">$</span>
          </div>
          <input
            type="text"
            className="astro-terminal-input"
            value={inputVal}
            onChange={(event) => setInputVal(event.target.value)}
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
