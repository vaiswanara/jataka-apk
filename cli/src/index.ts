import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import * as readline from "node:readline";

// ---------------------------------------------------------------------------
// 1. Standalone file-backed localStorage polyfill (no browser required)
// ---------------------------------------------------------------------------
const DATA_DIR = process.env.EJATAKA_DATA_DIR || resolve(homedir(), ".ejataka");
const STORE_PATH = resolve(DATA_DIR, "store.json");

function loadStore(): Record<string, string> {
  try {
    if (existsSync(STORE_PATH)) {
      return JSON.parse(readFileSync(STORE_PATH, "utf8")) as Record<string, string>;
    }
  } catch {
    // ignore corrupt store
  }
  return {};
}

function saveStore(data: Record<string, string>) {
  try {
    mkdirSync(dirname(STORE_PATH), { recursive: true });
    writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // ignore write failure
  }
}

const memStore = loadStore();
const localStoragePolyfill = {
  get length() {
    return Object.keys(memStore).length;
  },
  key(index: number) {
    return Object.keys(memStore)[index] ?? null;
  },
  getItem(key: string) {
    return Object.prototype.hasOwnProperty.call(memStore, key) ? memStore[key] : null;
  },
  setItem(key: string, value: string) {
    memStore[key] = String(value);
    saveStore(memStore);
  },
  removeItem(key: string) {
    delete memStore[key];
    saveStore(memStore);
  },
  clear() {
    for (const k of Object.keys(memStore)) delete memStore[k];
    saveStore(memStore);
  },
};

if (typeof (globalThis as any).localStorage === "undefined") {
  (globalThis as any).localStorage = localStoragePolyfill;
}
if (typeof (globalThis as any).window === "undefined") {
  (globalThis as any).window = globalThis;
}

// ---------------------------------------------------------------------------
// 2. Import e-Jataka calculation & terminal command modules
// ---------------------------------------------------------------------------
import { CITIES, cityByKey, getAllCities, type City } from "../../apps/web/src/engine/cities";
import { computePanchang, computePlanets, julianDay } from "../../apps/web/src/engine/panchangam";
import { parseCustomRuleFormula } from "../../apps/web/src/lib/customRuleParser";
import { birthUtcOffsetHours, formatClock, normalizeIsoDate, todayIso } from "../../apps/web/src/lib/format";
import { calculateJataka, VIMSHOTTARI_LORDS } from "../../apps/web/src/lib/jataka";
import {
  deleteBirthProfile,
  readBirthProfiles,
  saveBirthProfile,
  type BirthProfile,
} from "../../apps/web/src/lib/profiles";
import { formatPlanetName, formatRashiName } from "../../apps/web/src/lib/settings";
import { resolveTerminalGraha } from "../../apps/web/src/lib/terminalLearning";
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
  resolveTerminalChartContext,
  resolveTerminalTemplate,
  saveTerminalCustomRule,
  scanTerminalProfiles,
  type TerminalChartContext,
} from "../../apps/web/src/lib/terminalCustomCommands";

// ---------------------------------------------------------------------------
// 3. CLI State & Helpers
// ---------------------------------------------------------------------------
let activeProfile: BirthProfile | null = readBirthProfiles()[0] ?? null;
let selectedPlace: City = CITIES[0];
let birthDraft: { date: string; time: string; city: City } | null = null;

function resolveCityQuery(query: string): City | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const all = getAllCities();
  return (
    all.find((c) => c.key.toLowerCase() === q) ??
    all.find((c) => c.name.toLowerCase() === q) ??
    all.find((c) => c.name.toLowerCase().includes(q)) ??
    null
  );
}

function parseDateTime(dateStr?: string, timeStr?: string) {
  const now = new Date();
  const normalized = dateStr ? (normalizeIsoDate(dateStr) ?? dateStr) : undefined;
  const [year, month, day] = normalized
    ? normalized.split("-").map(Number)
    : [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  const [hour = 12, minute = 0, second = 0] = timeStr ? timeStr.split(":").map(Number) : [12, 0, 0];
  return { year, month, day, hour, minute, second };
}

function getActiveContext(targetDate = new Date()): TerminalChartContext | null {
  return resolveTerminalChartContext(activeProfile, birthDraft, targetDate);
}

const CLI_HELP = `
e-Jataka Standalone CMD / Terminal CLI
──────────────────────────────────────────────────────────────────
Usage (One-shot):
  ejataka "<command or formula>" [--profile <name|#>] [--dob YYYY-MM-DD] [--time HH:mm] [--city <name>] [--date YYYY-MM-DD]
  ejataka --import <profiles.json>

Usage (Interactive REPL):
  ejataka

Supported Commands:
  <formula>                              Direct formula (e.g. "PAC between L5 and L10", "Gu aspects R11")
  check / rule / eval <formula>          Evaluate formula on active chart
  if (<cond>) then <"msg"|(cmd)> ...     Conditional if / elif / else if / else branching
  when <formula|template> [--from --to]  Find transit/dasha date windows
  when-rule <name> [--from --to]         Find date windows for a saved rule
  where <Planet|Lx|formula>              Locate planet/lord across D1..D60, T1, P1
  who / scan <formula>                   Scan all saved profiles matching formula
  why / explain <formula>                Explain formula with Lagna, Dasha, Lord & SAV facts
  what [YYYY-MM-DD]                      Complete daily snapshot
  sav | yogas | tara [date] | timeline   Chart analysis tables
  planets [date] | dasha | MD <graha>    Planetary positions & Vimshottari Dasha
  panchang [date] [city]                 Daily Panchanga
  templates [key] | rules | save-rule    Manage templates & saved rules
  compare <p1> <p2> <formula|rules>      Compare two profiles
  profiles | load <#|name>               List or switch saved profiles
  chart <YYYY-MM-DD> <HH:mm> <city>      Set ad-hoc birth chart
  place <city> | cities [filter]         Set/search city
  help | clear | exit
──────────────────────────────────────────────────────────────────
Data stored locally in: ${STORE_PATH}
`.trim();

function runCommand(cmdText: string, depth = 0): void {
  const trimmed = cmdText.trim();
  if (!trimmed) return;

  const parts = trimmed.split(/\s+/);
  const action = parts[0].toLowerCase();
  const args = parts.slice(1);

  if (action === "help" || action === "?") {
    console.log(CLI_HELP);
    return;
  }

  if (action === "clear" || action === "cls") {
    console.clear();
    return;
  }

  if (action === "profiles") {
    const list = readBirthProfiles();
    if (!list.length) {
      console.log("No saved profiles. Use 'chart <YYYY-MM-DD> <HH:mm> <city>' or '--import <file.json>'.");
      return;
    }
    console.log(`Saved Profiles (${list.length}):`);
    list.forEach((p, idx) => {
      const marker = activeProfile?.id === p.id ? " *" : "";
      console.log(`  ${idx + 1}. ${p.name} (${p.date} ${p.time}, ${p.placeName || p.cityKey})${marker}`);
    });
    return;
  }

  if (action === "load" || action === "profile") {
    const query = args.join(" ").trim();
    const list = readBirthProfiles();
    const num = Number(query);
    const found =
      Number.isInteger(num) && num >= 1 && num <= list.length
        ? list[num - 1]
        : list.find((p) => p.name.toLowerCase() === query.toLowerCase()) ??
        list.find((p) => p.name.toLowerCase().includes(query.toLowerCase()));
    if (!found) {
      console.error(`Profile not found: '${query}'. Run 'profiles' to list available profiles.`);
      return;
    }
    activeProfile = found;
    birthDraft = null;
    console.log(`Loaded profile: ${found.name} (${found.date} ${found.time}, ${found.placeName || found.cityKey})`);
    return;
  }

  if (action === "chart" || action === "jataka" || action === "kundali" || action === "rasi") {
    const chartDate = args.length >= 2 ? normalizeIsoDate(args[0]) : undefined;
    if (chartDate) {
      const date = chartDate;
      const time = /^\d{2}:\d{2}/.test(args[1]) ? args[1] : "12:00";
      const cityQuery = args.slice(/^\d{2}:\d{2}/.test(args[1]) ? 2 : 1).join(" ");
      const city = cityQuery ? resolveCityQuery(cityQuery) : selectedPlace;
      if (!city) {
        console.error(`City not found: '${cityQuery}'. Run 'cities' to see available cities.`);
        return;
      }
      birthDraft = { date, time, city };
      activeProfile = null;
      console.log(`Active chart set: ${date} ${time} (${city.name})`);
      return;
    }
    const ctx = getActiveContext();
    if (!ctx) {
      console.error("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>'.");
      return;
    }
    console.log(`Chart: ${ctx.label} | Lagna: ${formatRashiName(ctx.chart.lagnaRasiIndex, "sanskrit")}`);
    ctx.chart.planets.forEach((p) => {
      const retro = p.isRetrograde ? " [R]" : "";
      const comb = p.isCombust ? " [C]" : "";
      console.log(`  ${formatPlanetName(p.name, "sanskrit").padEnd(9)} ${formatRashiName(p.rasiIndex, "sanskrit").padEnd(11)} ${p.degInRasi.toFixed(2).padStart(5)}°${retro}${comb}`);
    });
    return;
  }

  if (action === "place") {
    const city = resolveCityQuery(args.join(" "));
    if (!city) {
      console.error(`City not found: '${args.join(" ")}'.`);
      return;
    }
    selectedPlace = city;
    console.log(`Selected place: ${city.name} (${city.latitude.toFixed(2)}, ${city.longitude.toFixed(2)})`);
    return;
  }

  if (action === "cities") {
    const q = args.join(" ").trim().toLowerCase();
    const matches = getAllCities().filter((c) => !q || c.name.toLowerCase().includes(q) || c.key.toLowerCase().includes(q));
    console.log(matches.slice(0, 40).map((c) => `${c.name} (${c.key})`).join(", "));
    return;
  }

  if (action === "planets" || action === "grahas") {
    const ctx = getActiveContext();
    if (!ctx && !args[0]) {
      console.error("No active birth chart.");
      return;
    }
    const first = args[0] ?? "";
    const parsedDate = first !== "today" ? normalizeIsoDate(first) : undefined;
    if (first === "today" || parsedDate) {
      const iso = first === "today" ? todayIso(selectedPlace.timeZone) : parsedDate!;
      const dt = parseDateTime(iso, args[1] ?? "12:00");
      const tz = birthUtcOffsetHours(selectedPlace.timeZone, dt.year, dt.month, dt.day);
      const jd = julianDay(dt.year, dt.month, dt.day, dt.hour, dt.minute, dt.second, tz);
      const planets = computePlanets(jd, selectedPlace.latitude, selectedPlace.longitude);
      console.log(`Planets on ${iso} (${selectedPlace.name}):`);
      planets.forEach((p) => {
        const r = Math.floor(p.longitude / 30);
        const deg = p.longitude % 30;
        console.log(`  ${formatPlanetName(p.name, "sanskrit").padEnd(9)} ${formatRashiName(r, "sanskrit").padEnd(11)} ${deg.toFixed(2).padStart(5)}°${p.isRetrograde ? " [R]" : ""}${p.isCombust ? " [C]" : ""}`);
      });
      return;
    }
    if (ctx) {
      ctx.chart.planets.forEach((p) => {
        console.log(`  ${formatPlanetName(p.name, "sanskrit").padEnd(9)} ${formatRashiName(p.rasiIndex, "sanskrit").padEnd(11)} ${p.degInRasi.toFixed(2).padStart(5)}°${p.isRetrograde ? " [R]" : ""}${p.isCombust ? " [C]" : ""}`);
      });
    }
    return;
  }

  if (action === "dasha" || action === "vimshottari" || action === "md") {
    const ctx = getActiveContext();
    if (!ctx) {
      console.error("No active birth chart.");
      return;
    }
    if (action === "md") {
      const canonical = resolveTerminalGraha(args[0] ?? "");
      const mdFound = ctx.chart.mahadashas.find((m) => (canonical ? m.lord === canonical : m.lord.toLowerCase().startsWith((args[0] ?? "").toLowerCase())));
      if (!mdFound) {
        console.log("Available lords:", VIMSHOTTARI_LORDS.map((l) => formatPlanetName(l.name, "sanskrit")).join(", "));
        return;
      }
      console.log(`Mahadasha: ${formatPlanetName(mdFound.lord, "sanskrit")} (${mdFound.startDate.toLocaleDateString()} to ${mdFound.endDate.toLocaleDateString()})`);
      mdFound.antardashas.forEach((ad) => {
        console.log(`  • ${formatPlanetName(ad.lord, "sanskrit").padEnd(10)} ${ad.startDate.toLocaleDateString()} -> ${ad.endDate.toLocaleDateString()}`);
      });
      return;
    }
    ctx.chart.mahadashas.forEach((p) => {
      const mark = ctx.chart.currentDasha?.mahadasha === p.lord ? " <- [RUNNING]" : "";
      console.log(`• ${formatPlanetName(p.lord, "sanskrit").padEnd(10)} ${p.startDate.toLocaleDateString()} to ${p.endDate.toLocaleDateString()}${mark}`);
    });
    return;
  }

  if (action === "panchang" || action === "panchanga") {
    const first = args[0] ?? "";
    const parsedDate = first && first !== "today" ? normalizeIsoDate(first) : undefined;
    const iso = parsedDate ?? todayIso(selectedPlace.timeZone);
    const cityQuery = parsedDate || first === "today" ? args.slice(1).join(" ") : args.join(" ");
    const city = cityQuery ? resolveCityQuery(cityQuery) ?? selectedPlace : selectedPlace;
    const dt = parseDateTime(iso, "06:00");
    const tz = birthUtcOffsetHours(city.timeZone, dt.year, dt.month, dt.day);
    const jd = julianDay(dt.year, dt.month, dt.day, 6, 0, 0, tz);
    const p = computePanchang(jd, city.latitude, city.longitude);
    console.log(`Panchanga (${iso}, ${city.name})`);
    console.log(`  Vara: ${p.vara} | Sunrise: ${formatClock(p.sunrise, tz)} | Sunset: ${formatClock(p.sunset, tz)}`);
    console.log(`  Tithi: ${p.tithis[0]?.name ?? "-"} | Nakshatra: ${p.nakshatras[0]?.name ?? "-"} | Yoga: ${p.yogas[0]?.name ?? "-"}`);
    return;
  }

  if (action === "templates" || action === "template") {
    console.log(formatTerminalTemplatesList(args[0]));
    return;
  }

  if (action === "save-rule" || action === "saverule") {
    const res = saveTerminalCustomRule(args.join(" "));
    console.log(res.output);
    return;
  }

  if (action === "compare") {
    const p1 = args[0] ?? "";
    const p2 = args[1] ?? "";
    const rest = extractDateFlag(args.slice(2).join(" "));
    const res = compareTerminalProfiles(p1, p2, rest.text || "rules", rest.targetDate, rest.dateLabel);
    console.log(res.output);
    return;
  }

  if (action === "scan" || action === "who" || action === "find") {
    const { text, targetDate, dateLabel } = extractDateFlag(args.join(" "));
    const res = scanTerminalProfiles(text, targetDate, dateLabel);
    console.log(res.output);
    return;
  }

  if (action === "when" || action === "when-rule" || action === "whenrule") {
    const ctx = getActiveContext();
    if (!ctx) {
      console.error("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>'.");
      return;
    }
    const raw = args.join(" ");
    const fromM = /--from\s+(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}-\d{1,2}-\d{4})/i.exec(raw);
    const toM = /--to\s+(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}-\d{1,2}-\d{4})/i.exec(raw);
    const fromIso = fromM ? normalizeIsoDate(fromM[1]) : undefined;
    const toIso = toM ? normalizeIsoDate(toM[1]) : undefined;
    const fromDate = fromIso ? new Date(`${fromIso}T00:00:00`) : new Date();
    const toDate = toIso ? new Date(`${toIso}T00:00:00`) : new Date(fromDate.getTime() + 180 * 86400000);
    const cleanExpr = raw.replace(/--(?:from|to)\s+\S+/gi, "").trim();
    const res =
      action === "when"
        ? findWhenFormulaMatches(cleanExpr, ctx, fromDate, toDate)
        : findWhenSavedRuleMatches(cleanExpr, ctx, fromDate, toDate);
    console.log(res.output);
    return;
  }

  if (action === "where") {
    const raw = args.join(" ");
    const scope = /--prashna/i.test(raw) ? "prashna" : /--transit/i.test(raw) ? "transit" : "natal";
    const cleaned = raw.replace(/--(?:transit|prashna)/gi, "").trim();
    const { text, targetDate, dateLabel } = extractDateFlag(cleaned);
    const ctx = getActiveContext(targetDate);
    if (!ctx) {
      console.error("No active birth chart.");
      return;
    }
    console.log(evaluateTerminalWhere(text, ctx, dateLabel, scope).output);
    return;
  }

  if (action === "explain" || action === "why") {
    const { text, targetDate, dateLabel } = extractDateFlag(args.join(" "));
    const ctx = getActiveContext(targetDate);
    if (!ctx) {
      console.error("No active birth chart.");
      return;
    }
    console.log(explainTerminalFormula(text, ctx, dateLabel).output);
    return;
  }

  if (action === "what") {
    const parsedDate = args[0] ? normalizeIsoDate(args[0]) : undefined;
    const rawDate = parsedDate ? new Date(`${parsedDate}T12:00:00`) : new Date();
    const dateLabel = rawDate.toISOString().slice(0, 10);
    const ctx = getActiveContext(rawDate);
    if (!ctx) {
      console.error("No active birth chart.");
      return;
    }
    console.log(formatTerminalWhat(ctx, dateLabel).output);
    return;
  }

  if (action === "sav" || action === "yogas" || action === "tara" || action === "timeline") {
    const ctx = getActiveContext();
    if (!ctx) {
      console.error("No active birth chart.");
      return;
    }
    if (action === "sav") console.log(formatTerminalSav(ctx));
    else if (action === "yogas") console.log(formatTerminalYogas(ctx));
    else if (action === "tara") console.log(formatTerminalTaraBala(ctx, args[0] ?? todayIso(selectedPlace.timeZone)).output);
    else {
      const yrs = Number(args[0]) || 10;
      console.log(formatTerminalTimeline(ctx, yrs, new Date()));
    }
    return;
  }

  if (action === "rules") {
    const raw = args.join(" ");
    const mode = /--passed/i.test(raw) ? "passed" : /--failed/i.test(raw) ? "failed" : "all";
    const cleaned = raw.replace(/--(?:passed|failed)/gi, "").trim();
    const { text, targetDate, dateLabel } = extractDateFlag(cleaned);
    const ctx = getActiveContext(targetDate);
    if (!ctx) {
      console.error("No active birth chart.");
      return;
    }
    console.log(evaluateTerminalSavedRules(ctx, dateLabel, mode, text || undefined).output);
    return;
  }

  if (action === "check" || action === "rule" || action === "eval") {
    const { text, targetDate, dateLabel } = extractDateFlag(args.join(" "));
    const ctx = getActiveContext(targetDate);
    if (!ctx) {
      console.error("No active birth chart.");
      return;
    }
    console.log(evaluateTerminalFormula(text, ctx, dateLabel).output);
    return;
  }

  if (action === "if") {
    if (depth >= 3) {
      console.error("Conditional command nesting limit (3) reached.");
      return;
    }
    const { text: ifBody, targetDate, dateLabel } = extractDateFlag(trimmed.slice(2).trim());
    const ctx = getActiveContext(targetDate);
    if (!ctx) {
      console.error("No active birth chart.");
      return;
    }
    const res = evaluateTerminalIfCommand(ifBody, ctx, dateLabel);
    console.log(res.output);
    if (res.ok && res.actionType === "command" && res.actionValue) {
      console.log("");
      runCommand(res.actionValue, depth + 1);
    }
    return;
  }

  // Direct formula or template auto-detect
  const direct = extractDateFlag(trimmed);
  const directTpl = resolveTerminalTemplate(direct.text);
  const directParsed = directTpl ? null : parseCustomRuleFormula(direct.text);
  if (directTpl || (directParsed && !("error" in directParsed))) {
    const ctx = getActiveContext(direct.targetDate);
    if (!ctx) {
      console.error("No active birth chart. Run 'load <number>' or 'chart <YYYY-MM-DD> <HH:mm> <city>'.");
      return;
    }
    console.log(evaluateTerminalFormula(direct.text, ctx, direct.dateLabel).output);
    return;
  }

  console.error(`Unknown command: '${action}'. Type 'help' for available commands.`);
}

// ---------------------------------------------------------------------------
// 4. Parse CLI flags & launch one-shot or interactive REPL
// ---------------------------------------------------------------------------
const rawArgv = process.argv.slice(2);
const cmdTokens: string[] = [];
let flagDob: string | undefined;
let flagTime: string | undefined;
let flagCity: string | undefined;
let flagProfile: string | undefined;
let flagImport: string | undefined;
let showHelp = false;

for (let i = 0; i < rawArgv.length; i++) {
  const tok = rawArgv[i];
  if (tok === "--help" || tok === "-h") showHelp = true;
  else if (tok === "--dob" && rawArgv[i + 1]) flagDob = rawArgv[++i];
  else if (tok === "--time" && rawArgv[i + 1]) flagTime = rawArgv[++i];
  else if ((tok === "--city" || tok === "--place") && rawArgv[i + 1]) flagCity = rawArgv[++i];
  else if (tok === "--profile" && rawArgv[i + 1]) flagProfile = rawArgv[++i];
  else if (tok === "--import" && rawArgv[i + 1]) flagImport = rawArgv[++i];
  else cmdTokens.push(tok);
}

if (showHelp) {
  console.log(CLI_HELP);
  process.exit(0);
}

if (flagImport) {
  try {
    const raw = JSON.parse(readFileSync(resolve(flagImport), "utf8"));
    const items: any[] = Array.isArray(raw) ? raw : Array.isArray(raw?.profiles) ? raw.profiles : [];
    let count = 0;
    for (const item of items) {
      if (item && item.name && item.date) {
        saveBirthProfile({
          id: item.id,
          name: item.name,
          date: item.date,
          time: item.time || "12:00:00",
          cityKey: item.cityKey || "hyderabad",
          placeName: item.placeName,
          latitude: item.latitude,
          longitude: item.longitude,
          manualCoords: item.manualCoords,
        });
        count++;
      }
    }
    console.log(`Imported ${count} profile(s) into ${STORE_PATH}`);
    activeProfile = readBirthProfiles()[0] ?? null;
  } catch (err: any) {
    console.error(`Import failed: ${err?.message ?? err}`);
    process.exit(1);
  }
}

if (flagProfile) {
  const list = readBirthProfiles();
  const num = Number(flagProfile);
  const found =
    Number.isInteger(num) && num >= 1 && num <= list.length
      ? list[num - 1]
      : list.find((p) => p.name.toLowerCase() === flagProfile!.toLowerCase()) ??
      list.find((p) => p.name.toLowerCase().includes(flagProfile!.toLowerCase()));
  if (!found) {
    console.error(`Profile not found: '${flagProfile}'`);
    process.exit(1);
  }
  activeProfile = found;
  birthDraft = null;
}

if (flagDob) {
  const city = flagCity ? resolveCityQuery(flagCity) ?? selectedPlace : selectedPlace;
  birthDraft = { date: flagDob, time: flagTime || "12:00", city };
  activeProfile = null;
}

if (cmdTokens.length > 0) {
  runCommand(cmdTokens.join(" "));
  process.exit(0);
}

if (!flagImport) {
  console.log(`e-Jataka Standalone CLI (Data: ${STORE_PATH})`);
  if (activeProfile) {
    console.log(`Active Profile: ${activeProfile.name} (${activeProfile.date} ${activeProfile.time})`);
  }
  console.log("Type 'help' for commands, or 'exit' to quit.\n");

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: "astro> ",
  });

  rl.prompt();
  rl.on("line", (line) => {
    const t = line.trim();
    if (t.toLowerCase() === "exit" || t.toLowerCase() === "quit") {
      rl.close();
      return;
    }
    runCommand(t);
    rl.prompt();
  });
  rl.on("close", () => {
    process.exit(0);
  });
}
