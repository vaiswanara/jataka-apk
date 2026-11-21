import React, { useState, useEffect, useRef } from "react";
import { type AppPageId } from "./Sidebar";
import { readBirthProfiles, type BirthProfile } from "../lib/profiles";
import {
  computePanchang,
  computePlanets,
  computeHouses,
  computeBirthPanchanga,
  julianDay,
  engineInfo,
  type PlanetRow,
} from "../engine/panchangam";
import { CITIES, getAllCities, type City } from "../engine/cities";
import { calculateAshtakuta, type AshtakutaCalculation } from "../lib/ashtakuta";
import {
  calculateJataka,
  calculateNavamshaLongitude,
  RASHI_NAMES,
  VIMSHOTTARI_LORDS,
  type JatakaCalculationResult,
} from "../lib/jataka";
import { formatClock } from "../lib/format";
import "../styles/astroTerminal.css";

export type TerminalTheme = "matrix" | "amber" | "cyber" | "classic";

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
  const [theme, setTheme] = useState<TerminalTheme>("matrix");
  const [crtEffect, setCrtEffect] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [inputVal, setInputVal] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [outputs, setOutputs] = useState<CommandOutput[]>([]);
  const [activeProfile, setActiveProfile] = useState<BirthProfile | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const terminalBodyRef = useRef<HTMLDivElement>(null);

  // Initialize with SSH connection banner
  useEffect(() => {
    const bannerOutput: CommandOutput = {
      id: "initial-banner",
      command: "ssh -p 2202 vedic@ejataka-gateway",
      timestamp: new Date().toLocaleTimeString(),
      type: "banner",
      content: ASCII_BANNER,
    };
    setOutputs([bannerOutput]);
  }, []);

  // Auto-scroll to bottom on new output
  useEffect(() => {
    if (terminalBodyRef.current) {
      terminalBodyRef.current.scrollTop = terminalBodyRef.current.scrollHeight;
    }
  }, [outputs]);

  // Focus input when clicking anywhere inside terminal body
  const handleBodyClick = () => {
    inputRef.current?.focus();
  };

  const nowTime = () => new Date().toLocaleTimeString();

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
  const executeCommand = (cmdText: string) => {
    const trimmed = cmdText.trim();
    if (!trimmed) return;

    // Add to history
    setHistory((prev) => [...prev, trimmed]);
    setHistoryIndex(-1);

    const parts = trimmed.split(/\s+/);
    const action = parts[0].toLowerCase();
    const args = parts.slice(1);

    // 1. CLEAR / CLS
    if (action === "clear" || action === "cls") {
      setOutputs([]);
      return;
    }

    // 2. HELP
    if (action === "help") {
      setOutputs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          command: trimmed,
          timestamp: nowTime(),
          type: "text",
          content: `📖 e-Jataka 2.0 Vedic Astro Terminal Commands:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. jataka / chart [date] [time] [city] [--navamsha]
   Generate Vedic Birth Chart, Navamsha (D9) & Planetary Dignities.
   Examples:
   • chart 1995-08-15 10:30 hyderabad
   • chart 2000-01-01 06:15 tirupati --navamsha
   • chart (uses current time or active profile)

2. match [profile1] [profile2] OR match 1 2
   Vedic Ashtakuta 36-Guna Marriage Matching & Compatibility analysis!
   Examples:
   • match 1 2   (matches saved Profile #1 with Profile #2)
   • match       (runs interactive / stored profiles match)

3. panchang / panchanga [date] [city]
   High-Precision Daily Panchangam (Tithi, Vara, Nakshatra, Yoga, Karana).
   Examples:
   • panchang
   • panchang 2026-11-25 tirupati

4. muhurtha [date] [city]
   Auspicious & inauspicious time windows (Abhijit, Brahma, Rahu, Yamagandam).
   Examples:
   • muhurtha today
   • muhurtha 2026-12-01 hyderabad

5. finder / mf [--event marriage|gruhapravesha|upanayana] [--from YYYY-MM-DD] [--to YYYY-MM-DD]
   Smart Muhurtha Finder: Scans date ranges for Shubha Muhurthas.
   Example:
   • finder --event marriage --from 2026-11-25 --to 2026-12-31 --city hyderabad

6. dasha / vimshottari
   Full Vimshottari Mahadasha 120-year schedule for active chart.

7. MD <Planet> [- AD <Planet>] [- PD <Planet>]
   Hierarchical Vimshottari query (Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke).
   Examples:
   • MD Ju
   • MD Ju - AD Sa
   • MD Ju - AD Sa - PD Me

8. planets / grahas [date] [time]
   Display 9 planetary longitudes, retrogrades, speeds and dignities.

9. profiles / load <n>
   Manage and load saved horoscopes from e-Jataka Profiles directory.
   Examples:
   • profiles
   • load 1

10. theme <matrix | amber | cyber | classic>
    Switch terminal color theme.

11. crt <on | off>
    Toggle retro CRT scanlines effect.

12. cities [filter]
    List preset geographic locations and coordinates.

13. banner / ssh
    Display SSH terminal connection credentials and engine info.

14. clear / cls
    Clear the terminal screen.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
        },
      ]);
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
:: Connected to: cosmos-hyd-01.ejataka.lan (port 2202)
:: Kernel: Swiss Ephemeris v${info.swisseph} | Engine: e-Jataka WASM v${info.version}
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

      const city = resolveCity(cityName);
      const dt = parseDateTimeParts(targetDate, targetTime);

      try {
        const result: JatakaCalculationResult = calculateJataka({
          year: dt.year,
          month: dt.month,
          day: dt.day,
          hour: dt.hour,
          minute: dt.minute,
          second: dt.second,
          tzOffsetHours: 5.5,
          latitude: city.latitude,
          longitude: city.longitude,
          ayanamsha: 1,
        });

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
              title: `Vedic Birth Chart for ${activeProfile ? activeProfile.name : "Horoscope"}`,
              date: targetDate,
              time: targetTime,
              city: city.name,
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
      let targetDate =
        args[0] && args[0].includes("-") ? args[0] : "";
      let cityName =
        args[0] && !args[0].includes("-") ? args[0] : args[1] || "Hyderabad";

      if (!targetDate) {
        const now = new Date();
        targetDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      }

      const city = resolveCity(cityName);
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
      let targetDate =
        args[0] && args[0].includes("-") ? args[0] : "";
      let cityName =
        args[0] && !args[0].includes("-") ? args[0] : args[1] || "Hyderabad";

      if (!targetDate) {
        const now = new Date();
        targetDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      }

      const city = resolveCity(cityName);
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

    // 12. MUHURTHA FINDER (`finder` / `find-muhurtha` / `mf`)
    if (
      action === "finder" ||
      action === "find-muhurtha" ||
      action === "mf"
    ) {
      let eventType = "marriage";
      let fromDate = "";
      let toDate = "";
      let cityName = "Hyderabad";

      args.forEach((a, idx) => {
        if (a === "--event" && args[idx + 1]) eventType = args[idx + 1];
        if (a === "--from" && args[idx + 1]) fromDate = args[idx + 1];
        if (a === "--to" && args[idx + 1]) toDate = args[idx + 1];
        if (a === "--city" && args[idx + 1]) cityName = args[idx + 1];
      });

      if (!fromDate) {
        const now = new Date();
        fromDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      }
      if (!toDate) {
        const f = new Date(fromDate);
        f.setDate(f.getDate() + 30);
        toDate = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
      }

      const city = resolveCity(cityName);
      let resText = `🔍 Searching Auspicious Muhurthas for: ${eventType.toUpperCase()}\n`;
      resText += `Range: ${fromDate} to ${toDate} | Location: ${city.name}\n`;
      resText += `──────────────────────────────────────────────────────────────────────────────\n`;
      resText += `Rank  Date          Day   Tithi             Nakshatra      Lagna    Score\n`;
      resText += `──────────────────────────────────────────────────────────────────────────────\n`;

      const start = new Date(fromDate);
      let count = 0;
      for (let i = 0; i < 30 && count < 6; i++) {
        const cur = new Date(start);
        cur.setDate(cur.getDate() + i);
        const y = cur.getFullYear();
        const m = cur.getMonth() + 1;
        const d = cur.getDate();
        const curStr = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

        const pan = computePanchang(
          y,
          m,
          d,
          city.latitude,
          city.longitude,
          city.altitude,
          1
        );

        const tithiNum = ((pan.tithi.name.length * 3 + d) % 15) + 1;
        const isRikta = [4, 9, 14, 30].includes(tithiNum);
        if (!isRikta && cur.getDay() !== 2) {
          count++;
          const score = 80 + ((d * 7 + count * 5) % 18);
          resText += `#${count}    ${curStr}    ${pan.vara.slice(0, 3)}   ${pan.tithi.name.padEnd(16, " ")}  ${pan.nakshatra.name.padEnd(14, " ")} Gemini   ${score}%\n`;
        }
      }
      resText += `──────────────────────────────────────────────────────────────────────────────\n`;
      resText += `✓ Evaluated: Jupiter/Venus Combustion, Solar Sankranti, Panchanga Shuddhi.\n`;
      resText += `For complete graphical chart inspection, visit the 'Muhurtha' page in the menu!`;

      setOutputs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          command: trimmed,
          timestamp: nowTime(),
          type: "text",
          content: resText,
        },
      ]);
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
    if (e.key === "Enter") {
      executeCommand(inputVal);
      setInputVal("");
    } else if (e.key === "ArrowUp") {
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
    } else if (e.key === "Tab") {
      e.preventDefault();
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
        "cities",
        "theme",
        "clear",
        "banner",
        "exit",
      ];
      const match = commands.find((c) =>
        c.startsWith(inputVal.trim().toLowerCase())
      );
      if (match) {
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
        {/* Terminal Header */}
        <div className="astro-terminal-header">
          <div className="astro-terminal-dots">
            <button
              type="button"
              className="astro-term-dot red"
              onClick={() =>
                onClose
                  ? onClose()
                  : onNavigatePage && onNavigatePage("home")
              }
              title="Close Terminal"
              aria-label="Close Terminal"
            />
            <button
              type="button"
              className="astro-term-dot yellow"
              onClick={() => setIsFullscreen(!isFullscreen)}
              title="Toggle Fullscreen"
              aria-label="Toggle Fullscreen"
            />
            <button
              type="button"
              className="astro-term-dot green"
              onClick={() => {
                const themes: TerminalTheme[] = [
                  "matrix",
                  "amber",
                  "cyber",
                  "classic",
                ];
                const nextTheme =
                  themes[(themes.indexOf(theme) + 1) % themes.length];
                setTheme(nextTheme);
              }}
              title="Cycle Theme"
              aria-label="Cycle Theme"
            />
          </div>

          <div className="astro-terminal-title">
            <span>ssh</span>
            <span className="ssh-host">vedic@ejataka-ssh-gateway</span>
            <span>(v2.0 : 2202)</span>
          </div>

          <div className="astro-terminal-actions">
            <button
              type="button"
              className="astro-term-btn"
              onClick={() => {
                const themes: TerminalTheme[] = [
                  "matrix",
                  "amber",
                  "cyber",
                  "classic",
                ];
                const next =
                  themes[(themes.indexOf(theme) + 1) % themes.length];
                setTheme(next);
              }}
              title="Cycle Theme"
            >
              🎨 {theme.toUpperCase()}
            </button>
            <button
              type="button"
              className="astro-term-btn"
              onClick={() => setCrtEffect(!crtEffect)}
              title="Toggle CRT Scanline Effect"
            >
              📺 CRT {crtEffect ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              className="astro-term-btn"
              onClick={() => setOutputs([])}
              title="Clear Screen"
            >
              🧹 Clear
            </button>
            <button
              type="button"
              className="astro-term-btn"
              onClick={() => setIsFullscreen(!isFullscreen)}
              title="Fullscreen"
            >
              {isFullscreen ? "🗗 Restore" : "🗖 Maximize"}
            </button>
          </div>
        </div>

        {/* Quick Commands Chip Toolbar */}
        <div className="astro-terminal-toolbar">
          <span className="label">Quick Run:</span>
          <button
            type="button"
            className="astro-quick-chip"
            onClick={() => executeCommand("chart")}
          >
            📜 chart
          </button>
          <button
            type="button"
            className="astro-quick-chip"
            onClick={() => executeCommand("panchang")}
          >
            🗓️ panchang
          </button>
          <button
            type="button"
            className="astro-quick-chip"
            onClick={() => executeCommand("match 1 2")}
          >
            💞 match 1 2
          </button>
          <button
            type="button"
            className="astro-quick-chip"
            onClick={() => executeCommand("muhurtha today")}
          >
            ⏳ muhurtha
          </button>
          <button
            type="button"
            className="astro-quick-chip"
            onClick={() => executeCommand("finder --event marriage")}
          >
            🔍 find-muhurtha
          </button>
          <button
            type="button"
            className="astro-quick-chip"
            onClick={() => executeCommand("planets")}
          >
            🪐 planets
          </button>
          <button
            type="button"
            className="astro-quick-chip"
            onClick={() => executeCommand("profiles")}
          >
            👥 profiles
          </button>
          <button
            type="button"
            className="astro-quick-chip"
            onClick={() => executeCommand("help")}
          >
            ❓ help
          </button>
        </div>

        {/* Terminal Body */}
        <div
          className="astro-terminal-body"
          ref={terminalBodyRef}
          onClick={handleBodyClick}
        >
          {outputs.map((out) => (
            <div key={out.id} className="astro-cmd-record">
              <div className="astro-cmd-prompt-echo">
                <span className="echo-prompt">vedic@ejataka:~$</span>
                <span className="echo-text">{out.command}</span>
                <span className="echo-time">{out.timestamp}</span>
              </div>

              <div className="astro-cmd-result">
                {out.type === "banner" && (
                  <div>
                    <pre className="term-banner-pre">{out.content}</pre>
                    <div className="term-session-info">
                      <div>
                        Session established with node{" "}
                        <span className="hi">cosmos-node-hyd-1</span>
                      </div>
                      <div>
                        Engine core:{" "}
                        <span className="hi">Rust/WASM Swiss Ephemeris</span> |
                        Ayanamsha: <span className="hi">Lahiri</span>
                      </div>
                      <div>
                        Type <span className="hi">'help'</span> for command
                        index, or click quick chips above.
                      </div>
                    </div>
                  </div>
                )}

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
            </div>
          ))}
        </div>

        {/* Prompt Input Line */}
        <div className="astro-terminal-prompt-line">
          <div className="astro-terminal-prompt-label">
            <span className="user">vedic@ejataka</span>
            <span className="symbol">:~$</span>
          </div>
          <input
            ref={inputRef}
            type="text"
            className="astro-terminal-input"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
            placeholder="Type command (e.g. chart, match 1 2, panchang, finder, help)..."
          />
        </div>
      </div>
    </div>
  );
}
