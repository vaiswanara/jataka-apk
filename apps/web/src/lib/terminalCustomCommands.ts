import { computePanchang } from "../engine/panchangam";
import { FAVORABLE_CHANDRA_POSITIONS, FAVORABLE_TARAS, positionFromBirthRashi, TARA_NAMES } from "./bala";
import { parseCustomRuleFormula } from "./customRuleParser";
import { computeDivisionalChart, computeTransitChart, type JatakaCalculationResult, type TransitCalculationResult } from "./jataka";
import {
  findDashaAtDate,
  previewJatakaCustomRule,
  readAnalyzerCustomRules,
  writeAnalyzerCustomRules,
} from "./jatakaAnalyzer";
import { readBirthProfiles, type BirthProfile } from "./profiles";
import { formatPlanetName, formatRashiName, readAppSettings } from "./settings";
import { calculateProfileLearningChart } from "./studentLearningChart";
import { customClauseLabel, type CustomChartKey, type FinderCustomRule } from "./sunriseCustomRules";

export interface TerminalChartContext {
  chart: JatakaCalculationResult;
  transitChart: TransitCalculationResult | null;
  label: string;
  targetDate: Date;
  latitude: number;
  longitude: number;
  ayanamsha: JatakaCalculationResult["ayanamshaMode"];
}

const RASHI_LORDS = [
  "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
  "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
] as const;

const SEP = "──────────────────────────────────────────────────────────────────";

export interface TerminalEventTemplate {
  key: string;
  aliases: readonly string[];
  title: string;
  category: "Transit" | "Inauspicious" | "Life Events";
  formula: string;
}

export const TERMINAL_EVENT_TEMPLATES: readonly TerminalEventTemplate[] = [
  {
    key: "gurubalam",
    aliases: ["guru-balam", "guru"],
    title: "Guru Balam (Jupiter in 2, 5, 7, 9, 11 from JR)",
    category: "Transit",
    formula: "T.Gu from JR in H2 OR T.Gu from JR in H5 OR T.Gu from JR in H7 OR T.Gu from JR in H9 OR T.Gu from JR in H11",
  },
  {
    key: "tarabala",
    aliases: ["tara-good", "good-tara"],
    title: "Favorable Tara Bala (Sampat, Kshema, Sadhana, Mitra, Parama Mitra)",
    category: "Transit",
    formula: "Tara in Good",
  },
  {
    key: "shubha-day",
    aliases: ["shubha", "muhurtha-day"],
    title: "Shubha Panchanga + Good Tara (Avoid Rikta/Ashtami/Amavasya)",
    category: "Transit",
    formula: "Tara in Good AND Tithi notin 4 AND Tithi notin 8 AND Tithi notin 9 AND Tithi notin 14 AND Tithi notin 30",
  },
  {
    key: "guru-tara",
    aliases: ["gurubalam-tara"],
    title: "Guruvaram + Favorable Tara Bala (Auspicious Thursday)",
    category: "Transit",
    formula: "Vara in Guruvara AND Tara in Good",
  },
  {
    key: "sadesati",
    aliases: ["elnati-shani", "elnati", "sade-sati"],
    title: "Elnati Shani / Sade Sati (Saturn in 12, 1, 2 from JR)",
    category: "Inauspicious",
    formula: "T.Sa from JR in H12 OR T.Sa from JR in H1 OR T.Sa from JR in H2",
  },
  {
    key: "ashtama",
    aliases: ["ashtama-shani"],
    title: "Ashtama Shani (Saturn in 8th from JR)",
    category: "Inauspicious",
    formula: "T.Sa from JR in H8",
  },
  {
    key: "ardhashtama",
    aliases: ["ardhashtama-shani"],
    title: "Ardhashtama Shani (Saturn in 4th from JR)",
    category: "Inauspicious",
    formula: "T.Sa from JR in H4",
  },
  {
    key: "dusthana",
    aliases: ["6-8-12", "inauspicious"],
    title: "6-8-12 Lords Dasha (MD or AD of L6, L8, L12)",
    category: "Inauspicious",
    formula: "MD in L6 OR MD in L8 OR MD in L12 OR AD in L6 OR AD in L8 OR AD in L12",
  },
  {
    key: "vivaha",
    aliases: ["vivaha-timing", "marriage"],
    title: "Vivaha Timing (Marriage Dasha + Double Transit on H7)",
    category: "Life Events",
    formula: "MD in L7 OR AD in L7 OR MD in L2 OR AD in L2 OR MD in Sk OR AD in Sk AND T.Gu in N.H7 OR T.Gu aspects N.H7 OR T.Gu aspects N.L7 AND T.Sa in N.H7 OR T.Sa aspects N.H7",
  },
  {
    key: "career",
    aliases: ["job", "udyoga"],
    title: "Career / Job Timing (Career Dasha + Double Transit on H10)",
    category: "Life Events",
    formula: "MD in L10 OR AD in L10 OR MD in L9 OR AD in L9 OR MD in L11 OR AD in L11 AND T.Gu in N.H10 OR T.Gu aspects N.H10 OR T.Gu aspects N.L10 AND T.Sa in N.H10 OR T.Sa aspects N.H10",
  },
  {
    key: "santana",
    aliases: ["progeny", "children"],
    title: "Santana Timing (Progeny Dasha + Double Transit on H5)",
    category: "Life Events",
    formula: "MD in L5 OR AD in L5 OR MD in L9 OR AD in L9 OR MD in Gu OR AD in Gu AND T.Gu in N.H5 OR T.Gu aspects N.H5 OR T.Gu aspects N.L5 AND T.Sa in N.H5 OR T.Sa aspects N.H5",
  },
  {
    key: "dhana",
    aliases: ["wealth", "finance"],
    title: "Dhana / Financial Relief (2/11/9 Dasha + Jupiter on H2/H11)",
    category: "Life Events",
    formula: "MD in L2 OR AD in L2 OR MD in L11 OR AD in L11 OR MD in L9 OR AD in L9 AND T.Gu in N.H2 OR T.Gu in N.H11 OR T.Gu aspects N.H2 OR T.Gu aspects N.H11",
  },
  {
    key: "health",
    aliases: ["arogya", "recovery"],
    title: "Roga Vimukti / Health Recovery (1/5/9/Gu Dasha + Jupiter on H1/JR)",
    category: "Life Events",
    formula: "MD in L1 OR AD in L1 OR MD in L5 OR AD in L5 OR MD in L9 OR AD in L9 OR MD in Gu OR AD in Gu AND T.Gu in N.H1 OR T.Gu aspects N.H1 OR T.Gu aspects N.L1 OR T.Gu from JR in H2 OR T.Gu from JR in H5 OR T.Gu from JR in H9 OR T.Gu from JR in H11",
  },
  {
    key: "property",
    aliases: ["gruha", "vehicle"],
    title: "Gruha / Land / Vehicle (4th/Ku/Sk Dasha + Double Transit on H4)",
    category: "Life Events",
    formula: "MD in L4 OR AD in L4 OR MD in Ku OR AD in Ku OR MD in Sk OR AD in Sk AND T.Gu in N.H4 OR T.Gu aspects N.H4 OR T.Gu aspects N.L4 AND T.Sa in N.H4 OR T.Sa aspects N.H4",
  },
  {
    key: "foreign",
    aliases: ["videsha", "travel"],
    title: "Foreign Travel / Settlement (9/12/Ra Dasha + Jupiter on H9/H12)",
    category: "Life Events",
    formula: "MD in L9 OR AD in L9 OR MD in L12 OR AD in L12 OR MD in Ra OR AD in Ra AND T.Gu in N.H9 OR T.Gu in N.H12 OR T.Gu aspects N.H9 OR T.Gu aspects N.H12",
  },
  {
    key: "education",
    aliases: ["vidya", "exams"],
    title: "Education & Exams (4/5/9/Bu Dasha + Jupiter on H4/H5/H9)",
    category: "Life Events",
    formula: "MD in L4 OR AD in L4 OR MD in L5 OR AD in L5 OR MD in L9 OR AD in L9 OR MD in Bu OR AD in Bu AND T.Gu in N.H4 OR T.Gu in N.H5 OR T.Gu aspects N.H5 OR T.Gu aspects N.H9 OR T.Gu from JR in H5 OR T.Gu from JR in H9",
  },
  {
    key: "lagna-strong",
    aliases: ["l1-strong"],
    title: "Lagna Lord Strength (use with 'where' across D1-D60)",
    category: "Life Events",
    formula: "L1 is Strong",
  },
  {
    key: "dharma-karma",
    aliases: ["rajayoga"],
    title: "Dharma-Karma Rajayoga (use with 'where' across D1-D60)",
    category: "Life Events",
    formula: "Association between L9 and L10",
  },
];

export function resolveTerminalTemplate(input: string): TerminalEventTemplate | undefined {
  const token = input.trim().toLowerCase();
  if (!token || /\s/.test(token)) return undefined;
  return TERMINAL_EVENT_TEMPLATES.find(
    (t) => t.key === token || t.aliases.includes(token),
  );
}

export function formatTerminalTemplatesList(filterKey?: string): string {
  const clean = filterKey?.trim().toLowerCase();
  if (clean) {
    const tpl = resolveTerminalTemplate(clean);
    if (!tpl) {
      return `No template found for "${filterKey}". Run 'templates' to see all available keys.`;
    }
    return [
      `📌 Template: ${tpl.key} (${tpl.title})`,
      `Aliases: ${tpl.aliases.join(", ")}`,
      SEP,
      `Formula:`,
      `  ${tpl.formula}`,
      SEP,
      `Run directly:`,
      `  when ${tpl.key} --from 2026-11-27 --to 2031-11-27`,
      `  explain ${tpl.key}`,
    ].join("\n");
  }

  const lines: string[] = [
    "📚 Built-in Timing & Transit Templates (use directly or with 'when', 'explain', 'why', 'check', 'who', 'where'):",
    SEP,
  ];
  for (const cat of ["Transit", "Inauspicious", "Life Events"] as const) {
    lines.push(`[${cat}]`);
    TERMINAL_EVENT_TEMPLATES.filter((t) => t.category === cat).forEach((t) => {
      lines.push(`  • ${t.key.padEnd(13, " ")} : ${t.title}`);
    });
  }
  lines.push(SEP);
  lines.push("Examples:");
  lines.push("  when gurubalam --from 2026-11-27 --to 2031-11-27");
  lines.push("  when tarabala --from 2026-11-27 --to 2027-01-31");
  lines.push("  when shubha-day --from 2026-11-27 --to 2027-01-31");
  lines.push("  when sadesati --from 2025-01-01 --to 2045-01-01");
  lines.push("  when dusthana --from 2026-11-27 --to 2036-11-27");
  lines.push("  templates vivaha    (show full formula for a template)");
  lines.push("Where examples (D1-D60, T1, P1):");
  lines.push("  where Gu | where L7 | where L10 | where L5 | where L4");
  lines.push("  where L1 is Strong | where Gu is Exalted | where Association between L9 and L10");
  lines.push("  where Gu in H5 --transit | where L1 in H1 --prashna");
  lines.push("Snapshot & Query Commands:");
  lines.push("  what [YYYY-MM-DD] | why <formula|tpl> | who <formula|tpl> | where <Gu|L7|formula>");
  lines.push("  sav | yogas | tara | timeline 10 | export md | ashta_kuta <p1> <p2>");
  return lines.join("\n");
}

export function extractDateFlag(raw: string): { text: string; targetDate: Date; dateLabel: string } {
  const match = /(?:^|\s)--date\s+(\d{4}-\d{2}-\d{2})(?=\s|$)/i.exec(raw);
  if (!match) {
    const now = new Date();
    return {
      text: raw.trim(),
      targetDate: now,
      dateLabel: now.toISOString().slice(0, 10),
    };
  }
  const dateStr = match[1];
  const parsed = new Date(`${dateStr}T12:00:00`);
  const valid = !Number.isNaN(parsed.getTime());
  const text = raw.replace(match[0], " ").replace(/\s+/g, " ").trim();
  const now = new Date();
  return {
    text,
    targetDate: valid ? parsed : now,
    dateLabel: valid ? dateStr : now.toISOString().slice(0, 10),
  };
}

export function resolveTerminalChartContext(
  activeProfile: BirthProfile | null,
  draftProfile: Omit<BirthProfile, "id" | "name"> | null,
  targetDate: Date,
): TerminalChartContext | null {
  const source: BirthProfile | null = activeProfile
    ? activeProfile
    : draftProfile
      ? { ...draftProfile, id: "draft", name: `${draftProfile.date} ${draftProfile.time}` }
      : null;

  if (!source) return null;

  const settings = readAppSettings();
  const { chart, placeName, latitude, longitude } = calculateProfileLearningChart(source, settings.ayanamsha);
  const transitChart = computeTransitChart({
    date: targetDate,
    latitude,
    longitude,
    ayanamsha: settings.ayanamsha,
  });

  return {
    chart,
    transitChart,
    label: `${source.name} (${source.date} ${source.time}, ${placeName})`,
    targetDate,
    latitude,
    longitude,
    ayanamsha: settings.ayanamsha,
  };
}

function formatRuleEvaluation(
  rule: FinderCustomRule,
  ctx: TerminalChartContext,
): { passed: boolean; lines: string[] } {
  const result = previewJatakaCustomRule(rule, ctx.chart, ctx.transitChart, ctx.targetDate);
  const passed = result.status === true;
  const lines: string[] = [];

  rule.groups.forEach((group, gIndex) => {
    const groupRes = result.groups[gIndex];
    const modeTag = group.mode === "any" ? "OR" : "AND";
    group.clauses.forEach((clause, cIndex) => {
      const cStatus = groupRes?.results[cIndex]?.status === true;
      const badge = cStatus ? "PASS" : "FAIL";
      const label = customClauseLabel(clause);
      lines.push(`  [${badge}] (${modeTag}) ${label}`);
    });
  });

  return { passed, lines };
}

export function evaluateTerminalFormula(
  rawFormula: string,
  ctx: TerminalChartContext,
  dateLabel: string,
): { ok: boolean; output: string } {
  const tpl = resolveTerminalTemplate(rawFormula);
  const formula = tpl ? tpl.formula : rawFormula;
  const parsed = parseCustomRuleFormula(formula);
  if ("error" in parsed) {
    return { ok: false, output: `Formula error: ${parsed.error}` };
  }

  const tempRule: FinderCustomRule = {
    id: "terminal-eval",
    name: tpl ? `${tpl.key} (${tpl.title})` : formula,
    events: [],
    groups: parsed.groups,
  };

  const { passed, lines } = formatRuleEvaluation(tempRule, ctx);
  const header = `${passed ? "✓ PASS" : "✗ FAIL"} | ${tpl ? `${tpl.key} — ${tpl.title}` : formula}`;
  const meta = `Chart: ${ctx.label} | Ref Date: ${dateLabel}`;
  return {
    ok: true,
    output: [header, meta, SEP, ...lines].join("\n"),
  };
}

export function evaluateTerminalSavedRules(
  ctx: TerminalChartContext,
  dateLabel: string,
  filterMode: "all" | "passed" | "failed" = "all",
  query?: string,
): string {
  const allRules = readAnalyzerCustomRules();
  const normalizedQuery = query?.trim().toLowerCase() ?? "";
  const rules = normalizedQuery
    ? allRules.filter(
        (r) =>
          r.name.toLowerCase().includes(normalizedQuery) ||
          (r.note?.toLowerCase().includes(normalizedQuery) ?? false),
      )
    : allRules;

  if (rules.length === 0) {
    return normalizedQuery
      ? `No saved custom rules matching "${query}".`
      : "No saved custom rules found in Jataka Analyzer.";
  }

  let passCount = 0;
  let failCount = 0;
  const rows: string[] = [];

  for (const rule of rules) {
    const { passed } = formatRuleEvaluation(rule, ctx);
    if (passed) passCount++;
    else failCount++;

    if (filterMode === "passed" && !passed) continue;
    if (filterMode === "failed" && passed) continue;

    const badge = passed ? "✓ PASS" : "✗ FAIL";
    const noteSuffix = rule.note ? ` [${rule.note}]` : "";
    rows.push(`${badge} | ${rule.name}${noteSuffix}`);
  }

  const summary = `Custom Rules (${rules.length} evaluated: ${passCount} PASS, ${failCount} FAIL) | Ref Date: ${dateLabel}`;
  return [
    `📋 ${summary}`,
    `Chart: ${ctx.label}`,
    SEP,
    ...(rows.length > 0 ? rows : ["No rules matched the selected filter."]),
  ].join("\n");
}

export function scanTerminalProfiles(
  rawFormula: string,
  targetDate: Date,
  dateLabel: string,
): { ok: boolean; output: string } {
  const tpl = resolveTerminalTemplate(rawFormula);
  const formula = tpl ? tpl.formula : rawFormula;
  const parsed = parseCustomRuleFormula(formula);
  if ("error" in parsed) {
    return { ok: false, output: `Formula error: ${parsed.error}` };
  }

  const profiles = readBirthProfiles();
  if (profiles.length === 0) {
    return { ok: false, output: "No saved birth profiles found. Save a profile first." };
  }

  const tempRule: FinderCustomRule = {
    id: "terminal-scan",
    name: formula,
    events: [],
    groups: parsed.groups,
  };

  const matched: string[] = [];
  profiles.forEach((profile, index) => {
    const ctx = resolveTerminalChartContext(profile, null, targetDate);
    if (!ctx) return;
    const result = previewJatakaCustomRule(tempRule, ctx.chart, ctx.transitChart, targetDate);
    if (result.status === true) {
      matched.push(`  #${String(index + 1).padStart(2, " ")} ✓ ${profile.name.padEnd(20, " ")} | ${profile.date} ${profile.time} | ${profile.placeName || profile.cityKey}`);
    }
  });

  const header = `🔎 Profile Scan: ${matched.length}/${profiles.length} matched | Ref Date: ${dateLabel}`;
  return {
    ok: true,
    output: [
      header,
      `Formula: ${formula}`,
      SEP,
      ...(matched.length > 0
        ? [...matched, SEP, "Tip: Run 'load <number>' to activate any matched profile."]
        : ["No saved profiles matched this condition."]),
    ].join("\n"),
  };
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function scanWhenRule(
  rule: FinderCustomRule,
  displayLabel: string,
  formulaText: string,
  fromStr: string | undefined,
  toStr: string | undefined,
  ctx: TerminalChartContext,
): { ok: boolean; output: string } {
  const startDate = fromStr ? new Date(`${fromStr}T12:00:00`) : new Date();
  if (Number.isNaN(startDate.getTime())) {
    return { ok: false, output: "Invalid --from date. Use YYYY-MM-DD." };
  }
  const endDate = toStr ? new Date(`${toStr}T12:00:00`) : addDays(startDate, 180);
  if (Number.isNaN(endDate.getTime()) || endDate < startDate) {
    return { ok: false, output: "Invalid --to date. Ensure --to is on or after --from." };
  }

  const maxDays = 10958; // ~30 years
  const requestedDays = Math.floor((endDate.getTime() - startDate.getTime()) / 86400000) + 1;
  const totalDays = Math.min(maxDays, requestedDays);

  const evalDay = (offset: number): boolean => {
    const day = addDays(startDate, offset);
    const transit = computeTransitChart({
      date: day,
      latitude: ctx.latitude,
      longitude: ctx.longitude,
      ayanamsha: ctx.ayanamsha,
    });
    return previewJatakaCustomRule(rule, ctx.chart, transit, day).status === true;
  };

  const ranges: Array<{ start: string; end: string; days: number }> = [];
  let activeStart: number | null = null;

  const hasFastTransitMoon = /\b(?:T\d*\s*[:.])\s*(?:ch|mo|moon|chandra)\b/i.test(formulaText);
  const hasDailyPanchang = /\b(?:tara|tithi|vara|nakshatra)\b/i.test(formulaText);
  const step = totalDays <= 730 || hasDailyPanchang ? 1 : hasFastTransitMoon ? 2 : 7;

  let prevIdx = 0;
  let prevVal = evalDay(0);
  if (prevVal) activeStart = 0;

  while (prevIdx < totalDays - 1) {
    const currIdx = Math.min(totalDays - 1, prevIdx + step);
    const currVal = evalDay(currIdx);

    if (step === 1) {
      if (currVal && activeStart === null) {
        activeStart = currIdx;
      } else if (!currVal && activeStart !== null) {
        ranges.push({
          start: toIsoDate(addDays(startDate, activeStart)),
          end: toIsoDate(addDays(startDate, currIdx - 1)),
          days: currIdx - activeStart,
        });
        activeStart = null;
      }
    } else if (prevVal !== currVal) {
      for (let k = prevIdx + 1; k <= currIdx; k++) {
        const vk = k === currIdx ? currVal : evalDay(k);
        if (vk && activeStart === null) {
          activeStart = k;
        } else if (!vk && activeStart !== null) {
          ranges.push({
            start: toIsoDate(addDays(startDate, activeStart)),
            end: toIsoDate(addDays(startDate, k - 1)),
            days: k - activeStart,
          });
          activeStart = null;
        }
      }
    }

    prevIdx = currIdx;
    prevVal = currVal;
  }

  if (activeStart !== null) {
    ranges.push({
      start: toIsoDate(addDays(startDate, activeStart)),
      end: toIsoDate(addDays(startDate, totalDays - 1)),
      days: totalDays - activeStart,
    });
  }

  const totalMatchedDays = ranges.reduce((sum, r) => sum + r.days, 0);
  const rangeLines = ranges.map((r, idx) =>
    r.start === r.end
      ? `  ${String(idx + 1).padStart(2, " ")}. ${r.start} (1 day)`
      : `  ${String(idx + 1).padStart(2, " ")}. ${r.start} ➔ ${r.end} (${r.days} days)`,
  );

  const actualEnd = toIsoDate(addDays(startDate, totalDays - 1));
  return {
    ok: true,
    output: [
      `📅 Date Scan: ${totalMatchedDays} matching day(s) in ${ranges.length} window(s) (${toIsoDate(startDate)} to ${actualEnd})`,
      `Chart: ${ctx.label}`,
      `Rule: ${displayLabel}`,
      SEP,
      ...(rangeLines.length > 0 ? rangeLines : ["No matching dates found in this window."]),
    ].join("\n"),
  };
}

export function findWhenFormulaMatches(
  rawArgs: string,
  ctx: TerminalChartContext,
): { ok: boolean; output: string } {
  let working = rawArgs.trim();
  const fromMatch = /(?:^|\s)--from\s+(\d{4}-\d{2}-\d{2})(?=\s|$)/i.exec(working);
  if (fromMatch) working = working.replace(fromMatch[0], " ");
  const toMatch = /(?:^|\s)--to\s+(\d{4}-\d{2}-\d{2})(?=\s|$)/i.exec(working);
  if (toMatch) working = working.replace(toMatch[0], " ");
  const inputText = working.replace(/\s+/g, " ").trim();

  if (!inputText) {
    return { ok: false, output: "Usage: when <formula|template-key> [--from YYYY-MM-DD] [--to YYYY-MM-DD]" };
  }

  const tpl = resolveTerminalTemplate(inputText);
  const formula = tpl ? tpl.formula : inputText;
  const parsed = parseCustomRuleFormula(formula);
  if ("error" in parsed) {
    return { ok: false, output: `Formula error: ${parsed.error}` };
  }

  const tempRule: FinderCustomRule = {
    id: "terminal-when",
    name: tpl ? tpl.title : formula,
    events: [],
    groups: parsed.groups,
  };
  return scanWhenRule(tempRule, tpl ? `${tpl.key} — ${tpl.title}` : formula, formula, fromMatch?.[1], toMatch?.[1], ctx);
}

export function findWhenSavedRuleMatches(
  rawArgs: string,
  ctx: TerminalChartContext,
): { ok: boolean; output: string } {
  let working = rawArgs.trim();
  const fromMatch = /(?:^|\s)--from\s+(\d{4}-\d{2}-\d{2})(?=\s|$)/i.exec(working);
  if (fromMatch) working = working.replace(fromMatch[0], " ");
  const toMatch = /(?:^|\s)--to\s+(\d{4}-\d{2}-\d{2})(?=\s|$)/i.exec(working);
  if (toMatch) working = working.replace(toMatch[0], " ");
  const query = working.replace(/\s+/g, " ").trim();

  if (!query) {
    return { ok: false, output: "Usage: when-rule <saved-rule-name> [--from YYYY-MM-DD] [--to YYYY-MM-DD]" };
  }

  const allRules = readAnalyzerCustomRules();
  const lower = query.toLowerCase();
  const matched =
    allRules.find((r) => r.name.toLowerCase() === lower) ??
    allRules.find((r) => r.name.toLowerCase().includes(lower));

  if (!matched) {
    return {
      ok: false,
      output: `No saved rule found matching "${query}". Run 'rules' to see saved rule names.`,
    };
  }

  return scanWhenRule(matched, matched.name, "", fromMatch?.[1], toMatch?.[1], ctx);
}

export function saveTerminalCustomRule(rawInput: string): { ok: boolean; output: string } {
  const parts = rawInput.split("|").map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) {
    return {
      ok: false,
      output: "Usage: save-rule <Name> | <Formula> [| Note]\nExample: save-rule Dhana Yoga | L2 in H11 AND L11 in H2",
    };
  }

  const name = parts[0].slice(0, 80);
  const formula = parts[1];
  const note = parts[2]?.slice(0, 160);

  const parsed = parseCustomRuleFormula(formula);
  if ("error" in parsed) {
    return { ok: false, output: `Formula error: ${parsed.error}` };
  }

  const existing = readAnalyzerCustomRules();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "rule";
  const newRule: FinderCustomRule = {
    id: `term-${slug}-${Date.now().toString(36)}`,
    name,
    ...(note ? { note } : {}),
    events: ["general"],
    groups: parsed.groups,
  };

  writeAnalyzerCustomRules([...existing, newRule]);
  return {
    ok: true,
    output: `✓ Saved custom rule "${name}" (${formula}) to Jataka Analyzer.\nRun 'rules' in Terminal or open Jataka Analysis to view it.`,
  };
}

export function compareTerminalProfiles(
  p1Num: number,
  p2Num: number,
  targetText: string,
  targetDate: Date,
  dateLabel: string,
): { ok: boolean; output: string } {
  const profiles = readBirthProfiles();
  const p1 = profiles[p1Num - 1];
  const p2 = profiles[p2Num - 1];
  if (!p1 || !p2) {
    return { ok: false, output: "Invalid profile numbers. Run 'profiles' to see valid numbers (e.g. compare 1 2 L1 is Strong)." };
  }

  const ctx1 = resolveTerminalChartContext(p1, null, targetDate);
  const ctx2 = resolveTerminalChartContext(p2, null, targetDate);
  if (!ctx1 || !ctx2) {
    return { ok: false, output: "Could not calculate charts for the selected profiles." };
  }

  if (targetText.trim().toLowerCase() === "rules") {
    const rules = readAnalyzerCustomRules();
    if (rules.length === 0) return { ok: false, output: "No saved custom rules found." };
    const rows = rules.map((r) => {
      const r1 = previewJatakaCustomRule(r, ctx1.chart, ctx1.transitChart, targetDate).status === true ? "PASS" : "FAIL";
      const r2 = previewJatakaCustomRule(r, ctx2.chart, ctx2.transitChart, targetDate).status === true ? "PASS" : "FAIL";
      return `  ${r1.padEnd(4)} | ${r2.padEnd(4)} | ${r.name}`;
    });
    return {
      ok: true,
      output: [
        `⚖️ Profile Comparison (Saved Rules) | Ref Date: ${dateLabel}`,
        `P1 (#${p1Num}): ${p1.name}  vs  P2 (#${p2Num}): ${p2.name}`,
        SEP,
        `  P1   | P2   | Rule`,
        SEP,
        ...rows,
      ].join("\n"),
    };
  }

  const parsed = parseCustomRuleFormula(targetText);
  if ("error" in parsed) {
    return { ok: false, output: `Formula error: ${parsed.error}` };
  }

  const tempRule: FinderCustomRule = { id: "terminal-compare", name: targetText, events: [], groups: parsed.groups };
  const ev1 = formatRuleEvaluation(tempRule, ctx1);
  const ev2 = formatRuleEvaluation(tempRule, ctx2);

  return {
    ok: true,
    output: [
      `⚖️ Profile Comparison | Ref Date: ${dateLabel}`,
      `Formula: ${targetText}`,
      SEP,
      `#1 ${p1.name}: ${ev1.passed ? "✓ PASS" : "✗ FAIL"}`,
      ...ev1.lines,
      SEP,
      `#2 ${p2.name}: ${ev2.passed ? "✓ PASS" : "✗ FAIL"}`,
      ...ev2.lines,
    ].join("\n"),
  };
}

export function explainTerminalFormula(
  rawFormula: string,
  ctx: TerminalChartContext,
  dateLabel: string,
): { ok: boolean; output: string } {
  const tpl = resolveTerminalTemplate(rawFormula);
  const formula = tpl ? tpl.formula : rawFormula;
  const base = evaluateTerminalFormula(rawFormula, ctx, dateLabel);
  if (!base.ok) return base;

  const lagnaRasi = ctx.chart.ascendant.rasiIndex;
  const dasha = findDashaAtDate(ctx.chart, ctx.targetDate);
  const houseFacts: string[] = [
    `  • Lagna: ${formatRashiName(lagnaRasi, "sanskrit")} (L1 = ${formatPlanetName(RASHI_LORDS[lagnaRasi], "sanskrit")})`,
    `  • Active Dasha (${dateLabel}): MD ${formatPlanetName(dasha.mahadasha, "sanskrit")} / AD ${formatPlanetName(dasha.antardasha, "sanskrit")} / PD ${formatPlanetName(dasha.pratyantardasha, "sanskrit")}`,
  ];

  // Extract referenced houses/lords (H1..H12, L1..L12) and planets
  const houseMatches = Array.from(new Set(
    Array.from(formula.matchAll(/\b[HL](1[0-2]|[1-9])\b/gi)).map((m) => Number(m[1])),
  )).sort((a, b) => a - b);

  for (const h of houseMatches) {
    const rasi = (lagnaRasi + h - 1) % 12;
    const lord = RASHI_LORDS[rasi];
    const lordPos = ctx.chart.planets.find((p) => p.name === lord);
    const lordHouse = lordPos ? ((lordPos.rasiIndex - lagnaRasi + 12) % 12) + 1 : null;
    const sav = ctx.chart.ashtakavarga.sarvashtakavarga.bindus[rasi] ?? 0;
    const lordInfo = lordPos && lordHouse
      ? `L${h} (${formatPlanetName(lord, "sanskrit")}) in H${lordHouse} (${formatRashiName(lordPos.rasiIndex, "sanskrit")})`
      : `L${h} (${formatPlanetName(lord, "sanskrit")})`;
    houseFacts.push(`  • H${h} (${formatRashiName(rasi, "sanskrit")}): ${lordInfo} | SAV = ${sav}`);
  }

  return {
    ok: true,
    output: [base.output, SEP, "🔍 Chart Facts (D1):", ...houseFacts].join("\n"),
  };
}

export function formatTerminalTaraBala(
  ctx: TerminalChartContext,
  dateLabel: string,
): string {
  const transit = ctx.transitChart ?? computeTransitChart({
    date: ctx.targetDate,
    latitude: ctx.latitude,
    longitude: ctx.longitude,
    ayanamsha: ctx.ayanamsha,
  });
  const tMoon = transit.planets.find((p) => p.name === "Moon");
  const natalNak = ctx.chart.moonPosition.nakshatraIndex;
  const transitNak = tMoon?.nakshatraIndex ?? natalNak;
  const taraNum = ((transitNak - natalNak + 27) % 9) + 1;
  const taraName = TARA_NAMES[taraNum - 1] ?? `Tara #${taraNum}`;
  const taraGood = FAVORABLE_TARAS.includes(taraNum);

  const natalRasi = ctx.chart.moonPosition.rasiIndex;
  const transitRasi = tMoon?.rasiIndex ?? natalRasi;
  const chandraPos = positionFromBirthRashi(transitRasi, natalRasi);
  const chandraGood = FAVORABLE_CHANDRA_POSITIONS.includes(chandraPos);

  const pan = computePanchang(
    ctx.targetDate.getFullYear(),
    ctx.targetDate.getMonth() + 1,
    ctx.targetDate.getDate(),
    ctx.latitude,
    ctx.longitude,
    0,
    ctx.ayanamsha,
  );
  const paksha = pan.tithi.index <= 15 ? "Shukla" : "Krishna";

  return [
    `🌟 Tara Bala & Chandra Bala | Date: ${dateLabel}`,
    `Chart: ${ctx.label}`,
    SEP,
    `  • Janma Nakshatra    : ${ctx.chart.moonPosition.nakshatraName} (#${natalNak}) | Janma Rashi: ${formatRashiName(natalRasi, "sanskrit")}`,
    `  • Transit Nakshatra  : ${tMoon?.nakshatraName ?? pan.nakshatra.name} (#${transitNak}) | Transit Rashi: ${formatRashiName(transitRasi, "sanskrit")}`,
    `  • Tara Bala          : #${taraNum} ${taraName} — ${taraGood ? "✓ FAVORABLE" : "⚠️ CAUTION"}`,
    `  • Chandra Bala       : Position #${chandraPos} from JR — ${chandraGood ? "✓ FAVORABLE" : "⚠️ CAUTION"}`,
    SEP,
    `  • Panchanga          : ${pan.vara} · ${paksha}-${pan.tithi.name} (#${pan.tithi.index}) · ${pan.yoga.name} · ${pan.karana.name}`,
  ].join("\n");
}

function collectCompactRanges(
  rule: FinderCustomRule,
  startDate: Date,
  totalDays: number,
  ctx: TerminalChartContext,
): string[] {
  const evalDay = (offset: number): boolean => {
    const day = addDays(startDate, offset);
    const transit = computeTransitChart({
      date: day,
      latitude: ctx.latitude,
      longitude: ctx.longitude,
      ayanamsha: ctx.ayanamsha,
    });
    return previewJatakaCustomRule(rule, ctx.chart, transit, day).status === true;
  };
  const step = totalDays <= 730 ? 1 : 7;
  const ranges: string[] = [];
  let activeStart: number | null = null;
  let prevIdx = 0;
  let prevVal = evalDay(0);
  if (prevVal) activeStart = 0;

  while (prevIdx < totalDays - 1) {
    const currIdx = Math.min(totalDays - 1, prevIdx + step);
    const currVal = evalDay(currIdx);
    if (step === 1) {
      if (currVal && activeStart === null) activeStart = currIdx;
      else if (!currVal && activeStart !== null) {
        ranges.push(`${toIsoDate(addDays(startDate, activeStart))} ➔ ${toIsoDate(addDays(startDate, currIdx - 1))}`);
        activeStart = null;
      }
    } else if (prevVal !== currVal) {
      for (let k = prevIdx + 1; k <= currIdx; k++) {
        const vk = k === currIdx ? currVal : evalDay(k);
        if (vk && activeStart === null) activeStart = k;
        else if (!vk && activeStart !== null) {
          ranges.push(`${toIsoDate(addDays(startDate, activeStart))} ➔ ${toIsoDate(addDays(startDate, k - 1))}`);
          activeStart = null;
        }
      }
    }
    prevIdx = currIdx;
    prevVal = currVal;
  }
  if (activeStart !== null) {
    ranges.push(`${toIsoDate(addDays(startDate, activeStart))} ➔ ${toIsoDate(addDays(startDate, totalDays - 1))}`);
  }
  return ranges;
}

export function formatTerminalTimeline(
  rawArgs: string,
  ctx: TerminalChartContext,
): { ok: boolean; output: string } {
  let working = rawArgs.trim();
  const fromMatch = /(?:^|\s)--from\s+(\d{4}-\d{2}-\d{2})(?=\s|$)/i.exec(working);
  if (fromMatch) working = working.replace(fromMatch[0], " ");
  const yearToken = working.trim().split(/\s+/).find((t) => /^\d+$/.test(t));
  const years = Math.min(30, Math.max(1, yearToken ? Number(yearToken) : 10));

  const startDate = fromMatch ? new Date(`${fromMatch[1]}T12:00:00`) : new Date();
  if (Number.isNaN(startDate.getTime())) {
    return { ok: false, output: "Invalid --from date. Use YYYY-MM-DD." };
  }
  const endDate = new Date(startDate.getTime());
  endDate.setFullYear(endDate.getFullYear() + years);
  const totalDays = Math.min(10958, Math.floor((endDate.getTime() - startDate.getTime()) / 86400000) + 1);

  const lines: string[] = [
    `🗓️ ${years}-Year Dasha & Gochara Timeline (${toIsoDate(startDate)} to ${toIsoDate(endDate)})`,
    `Chart: ${ctx.label}`,
    SEP,
  ];

  const keys = [
    { key: "gurubalam", label: "Guru Balam (Favorable Jupiter)" },
    { key: "sadesati", label: "Elnati Shani (Sade Sati)" },
    { key: "ashtama", label: "Ashtama Shani (8th from JR)" },
    { key: "ardhashtama", label: "Ardhashtama Shani (4th from JR)" },
  ];

  for (const item of keys) {
    const tpl = resolveTerminalTemplate(item.key);
    if (!tpl) continue;
    const parsed = parseCustomRuleFormula(tpl.formula);
    if ("error" in parsed) continue;
    const rule: FinderCustomRule = { id: `tl-${item.key}`, name: item.label, events: [], groups: parsed.groups };
    const wins = collectCompactRanges(rule, startDate, totalDays, ctx);
    lines.push(`• ${item.label}:`);
    lines.push(...(wins.length ? wins.map((w) => `    ${w}`) : ["    None in this window"]));
  }

  lines.push(SEP);
  lines.push("• Mahadasha & Antardasha Periods:");
  const mdPeriods = (ctx.chart.mahadashas ?? []).filter(
    (md) => md.endDate >= startDate && md.startDate <= endDate,
  );
  for (const md of mdPeriods) {
    const mdName = formatPlanetName(md.lord, "sanskrit");
    lines.push(`  [${mdName} MD: ${toIsoDate(md.startDate)} ➔ ${toIsoDate(md.endDate)}]`);
    const ads = md.antardashas.filter((ad) => ad.endDate >= startDate && ad.startDate <= endDate);
    for (const ad of ads) {
      lines.push(`    - ${mdName}-${formatPlanetName(ad.lord, "sanskrit").padEnd(9, " ")}: ${toIsoDate(ad.startDate)} ➔ ${toIsoDate(ad.endDate)}`);
    }
  }

  return { ok: true, output: lines.join("\n") };
}

const WHERE_PLANET_ALIASES: Readonly<Record<string, string>> = {
  su: "Sun", sun: "Sun", surya: "Sun",
  ch: "Moon", mo: "Moon", moon: "Moon", chandra: "Moon",
  ku: "Mars", ma: "Mars", mars: "Mars", kuja: "Mars", mangala: "Mars",
  bu: "Mercury", me: "Mercury", mercury: "Mercury", budha: "Mercury",
  gu: "Jupiter", ju: "Jupiter", jupiter: "Jupiter", guru: "Jupiter",
  sk: "Venus", ve: "Venus", venus: "Venus", shukra: "Venus", sukra: "Venus",
  sa: "Saturn", saturn: "Saturn", shani: "Saturn", sani: "Saturn",
  ra: "Rahu", rahu: "Rahu",
  ke: "Ketu", ketu: "Ketu",
};

const NATAL_VARGAS: readonly CustomChartKey[] = ["D1", "D2", "D3", "D4", "D7", "D9", "D10", "D12", "D16", "D24", "D30", "D60"];
const TRANSIT_VARGAS: readonly CustomChartKey[] = ["T1", "T2", "T3", "T4", "T7", "T9", "T10", "T12", "T16", "T24", "T30", "T60"];
const PRASHNA_VARGAS: readonly CustomChartKey[] = ["P1", "P2", "P3", "P4", "P7", "P9", "P10", "P12", "P16", "P24", "P30", "P60"];

export function evaluateTerminalWhere(
  rawArgs: string,
  ctx: TerminalChartContext,
  dateLabel: string,
): { ok: boolean; output: string } {
  let working = rawArgs.trim();
  const useTransit = /(?:^|\s)--transit(?=\s|$)/i.test(working);
  const usePrashna = /(?:^|\s)--prashna(?=\s|$)/i.test(working);
  working = working.replace(/(?:^|\s)--(?:transit|prashna)(?=\s|$)/gi, " ").replace(/\s+/g, " ").trim();

  if (!working) {
    return {
      ok: false,
      output: "Usage: where <Planet|Lx|formula> [--date YYYY-MM-DD] [--transit|--prashna]\nExamples: where Gu | where L7 | where L1 is Strong | where Gu in H5",
    };
  }

  // Case 1: Single Planet or House Lord token -> show placement across D1, Varga, T1, P1
  const planet = WHERE_PLANET_ALIASES[working.toLowerCase()];
  const lordMatch = /^l([1-9]|1[0-2])$/i.exec(working);
  if (planet || lordMatch) {
    const houseNum = lordMatch ? Number(lordMatch[1]) : null;
    const transit = ctx.transitChart ?? computeTransitChart({
      date: ctx.targetDate,
      latitude: ctx.latitude,
      longitude: ctx.longitude,
      ayanamsha: ctx.ayanamsha,
    });
    const prashna = computeTransitChart({
      date: new Date(),
      latitude: ctx.latitude,
      longitude: ctx.longitude,
      ayanamsha: ctx.ayanamsha,
    });

    const formatRow = (
      chartLabel: string,
      ascRasi: number,
      planets: Array<{ name: string; rasiIndex: number; degInRasi?: number; nakshatraName?: string; dignity?: string; isRetrograde?: boolean }>,
    ) => {
      const targetName = planet ?? RASHI_LORDS[(ascRasi + (houseNum ?? 1) - 1) % 12];
      const pos = planets.find((p) => p.name === targetName);
      if (!pos) return `  ${chartLabel.padEnd(10, " ")} | —`;
      const house = ((pos.rasiIndex - ascRasi + 12) % 12) + 1;
      const rashi = formatRashiName(pos.rasiIndex, "sanskrit");
      const deg = pos.degInRasi !== undefined ? ` ${pos.degInRasi.toFixed(1)}°` : "";
      const nak = pos.nakshatraName ? ` · ${pos.nakshatraName}` : "";
      const flags = [
        pos.dignity && pos.dignity !== "Neutral" ? pos.dignity : "",
        pos.isRetrograde ? "[R]" : "",
      ].filter(Boolean).join(" ");
      const lordTag = houseNum ? ` (${formatPlanetName(targetName, "sanskrit")})` : "";
      return `  ${chartLabel.padEnd(10, " ")} | H${String(house).padEnd(2, " ")} in ${rashi.padEnd(11, " ")}${deg}${nak}${flags ? ` · ${flags}` : ""}${lordTag}`;
    };

    const rows: string[] = [
      formatRow("D1 (Natal)", ctx.chart.ascendant.rasiIndex, ctx.chart.planets),
    ];
    for (const v of [2, 3, 4, 7, 9, 10, 12, 30, 60]) {
      const div = computeDivisionalChart(v, ctx.chart.ascendant, ctx.chart.planets);
      rows.push(formatRow(`D${v}`, div.ascendantRasiIndex, Object.values(div.rasiMap).flat()));
    }
    rows.push(SEP);
    rows.push(formatRow("T1 (Trans)", ctx.chart.ascendant.rasiIndex, transit.planets) + "  [vs Natal Lagna]");
    rows.push(formatRow("P1 (Prash)", prashna.ascendant.rasiIndex, prashna.planets) + "  [vs Prashna Lagna]");

    const title = planet
      ? `${formatPlanetName(planet, "sanskrit")} (${working.toUpperCase()})`
      : `L${houseNum} (House ${houseNum} Lord)`;
    return {
      ok: true,
      output: [
        `📍 Where is ${title}? | Ref Date: ${dateLabel}`,
        `Chart: ${ctx.label}`,
        SEP,
        ...rows,
      ].join("\n"),
    };
  }

  // Case 2: Formula -> scan across D1..D60 (or T1..T60 / P1..P60)
  const tpl = resolveTerminalTemplate(working);
  const formula = tpl ? tpl.formula : working;
  const parsed = parseCustomRuleFormula(formula);
  if ("error" in parsed) {
    return { ok: false, output: `Formula error: ${parsed.error}` };
  }

  const chartList = useTransit ? TRANSIT_VARGAS : usePrashna ? PRASHNA_VARGAS : NATAL_VARGAS;
  const matchedCharts: string[] = [];
  const rows: string[] = [];

  for (const chartKey of chartList) {
    const scopedGroups = parsed.groups.map((g) => ({
      mode: g.mode,
      clauses: g.clauses.map((c) => ({
        ...c,
        chart: chartKey === "D1" ? undefined : chartKey,
      })),
    }));
    const rule: FinderCustomRule = {
      id: `where-${chartKey}`,
      name: formula,
      events: [],
      groups: scopedGroups,
    };
    const res = previewJatakaCustomRule(rule, ctx.chart, ctx.transitChart, ctx.targetDate);
    const passed = res.status === true;
    if (passed) matchedCharts.push(chartKey);
    rows.push(`  ${passed ? "✓ PASS" : "✗ FAIL"} | ${chartKey}`);
  }

  return {
    ok: true,
    output: [
      `🗺️ Varga Scan: ${matchedCharts.length}/${chartList.length} matched (${matchedCharts.length ? matchedCharts.join(", ") : "None"}) | Ref Date: ${dateLabel}`,
      `Chart: ${ctx.label}`,
      `Formula: ${tpl ? `${tpl.key} — ${tpl.title}` : formula}`,
      SEP,
      ...rows,
    ].join("\n"),
  };
}

export function formatTerminalWhat(
  ctx: TerminalChartContext,
  dateLabel: string,
): string {
  const dasha = findDashaAtDate(ctx.chart, ctx.targetDate);
  const transit = ctx.transitChart ?? computeTransitChart({
    date: ctx.targetDate,
    latitude: ctx.latitude,
    longitude: ctx.longitude,
    ayanamsha: ctx.ayanamsha,
  });

  const checkTpl = (key: string) => {
    const tpl = resolveTerminalTemplate(key);
    if (!tpl) return false;
    const parsed = parseCustomRuleFormula(tpl.formula);
    if ("error" in parsed) return false;
    const rule: FinderCustomRule = { id: `what-${key}`, name: tpl.title, events: [], groups: parsed.groups };
    return previewJatakaCustomRule(rule, ctx.chart, transit, ctx.targetDate).status === true;
  };

  const tMoon = transit.planets.find((p) => p.name === "Moon");
  const natalNak = ctx.chart.moonPosition.nakshatraIndex;
  const transitNak = tMoon?.nakshatraIndex ?? natalNak;
  const taraNum = ((transitNak - natalNak + 27) % 9) + 1;
  const taraGood = FAVORABLE_TARAS.includes(taraNum);
  const chandraPos = positionFromBirthRashi(tMoon?.rasiIndex ?? ctx.chart.moonPosition.rasiIndex, ctx.chart.moonPosition.rasiIndex);
  const chandraGood = FAVORABLE_CHANDRA_POSITIONS.includes(chandraPos);

  const pan = computePanchang(
    ctx.targetDate.getFullYear(),
    ctx.targetDate.getMonth() + 1,
    ctx.targetDate.getDate(),
    ctx.latitude,
    ctx.longitude,
    0,
    ctx.ayanamsha,
  );
  const paksha = pan.tithi.index <= 15 ? "Shukla" : "Krishna";

  const savedRules = readAnalyzerCustomRules();
  let passedRules = 0;
  for (const r of savedRules) {
    if (previewJatakaCustomRule(r, ctx.chart, transit, ctx.targetDate).status === true) passedRules++;
  }

  return [
    `📌 Daily Snapshot ('what') | Date: ${dateLabel}`,
    `Chart: ${ctx.label}`,
    SEP,
    `  • Active Dasha   : MD ${formatPlanetName(dasha.mahadasha, "sanskrit")} / AD ${formatPlanetName(dasha.antardasha, "sanskrit")} / PD ${formatPlanetName(dasha.pratyantardasha, "sanskrit")}`,
    `  • Guru Balam     : ${checkTpl("gurubalam") ? "✓ YES (Favorable)" : "✗ NO"}`,
    `  • Shani Transits : Elnati=${checkTpl("sadesati") ? "YES" : "No"} · Ashtama=${checkTpl("ashtama") ? "YES" : "No"} · Ardhashtama=${checkTpl("ardhashtama") ? "YES" : "No"}`,
    `  • 6-8-12 Dasha   : ${checkTpl("dusthana") ? "⚠️ Active (Caution)" : "✓ Not Active"}`,
    `  • Tara / Chandra : Tara #${taraNum} ${TARA_NAMES[taraNum - 1]} (${taraGood ? "✓ Good" : "⚠️ Caution"}) · Chandra #${chandraPos} (${chandraGood ? "✓ Good" : "⚠️ Caution"})`,
    `  • Panchanga      : ${pan.vara} · ${paksha}-${pan.tithi.name} (#${pan.tithi.index}) · ${pan.nakshatra.name}`,
    `  • Saved Rules    : ${passedRules}/${savedRules.length} passing today`,
  ].join("\n");
}

export function formatTerminalSav(ctx: TerminalChartContext): string {
  const lagnaRasi = ctx.chart.ascendant.rasiIndex;
  const bindus = ctx.chart.ashtakavarga.sarvashtakavarga.bindus;
  const total = bindus.reduce((s, v) => s + v, 0);
  const rows: string[] = [];

  for (let h = 1; h <= 12; h++) {
    const rasi = (lagnaRasi + h - 1) % 12;
    const pts = bindus[rasi] ?? 0;
    const tag = pts >= 30 ? "Strong" : pts >= 25 ? "Average" : "Low";
    const bar = "█".repeat(Math.max(1, Math.round(pts / 3)));
    rows.push(`  H${String(h).padEnd(2, " ")} (${formatRashiName(rasi, "sanskrit").padEnd(11, " ")}) : ${String(pts).padStart(2, " ")}  ${bar.padEnd(14, " ")} [${tag}]`);
  }

  return [
    `📊 Sarvashtakavarga (SAV) Bindus | Total: ${total}`,
    `Chart: ${ctx.label}`,
    SEP,
    ...rows,
  ].join("\n");
}

export function formatTerminalYogas(ctx: TerminalChartContext): string {
  const lagnaRasi = ctx.chart.ascendant.rasiIndex;
  const moonRasi = ctx.chart.moonPosition.rasiIndex;
  const kendras = new Set([1, 4, 7, 10]);
  const found: string[] = [];

  const testFormula = (formula: string): boolean => {
    const parsed = parseCustomRuleFormula(formula);
    if ("error" in parsed) return false;
    const rule: FinderCustomRule = { id: "yoga-chk", name: formula, events: [], groups: parsed.groups };
    return previewJatakaCustomRule(rule, ctx.chart, ctx.transitChart, ctx.targetDate).status === true;
  };

  if (testFormula("Gu from JR in H1 OR Gu from JR in H4 OR Gu from JR in H7 OR Gu from JR in H10")) {
    found.push("  ✓ Gajakesari Yoga (Jupiter in Kendra from Moon)");
  }
  if (testFormula("Su conjunct Bu")) {
    found.push("  ✓ Budhaditya Yoga (Sun + Mercury conjunction)");
  }
  if (testFormula("Ch conjunct Ku")) {
    found.push("  ✓ Chandra-Mangala Yoga (Moon + Mars conjunction)");
  }
  if (testFormula("Association between Gu and Ku")) {
    found.push("  ✓ Guru-Mangala Yoga (Jupiter + Mars association)");
  }
  if (testFormula("Association between L9 and L10")) {
    found.push("  ✓ Dharma-Karmadhipati Rajayoga (L9 + L10 association)");
  }
  if (testFormula("Association between L1 and L5")) {
    found.push("  ✓ Lagna-Panchama Rajayoga (L1 + L5 association)");
  }
  if (testFormula("Association between L1 and L9")) {
    found.push("  ✓ Lagna-Bhagya Rajayoga (L1 + L9 association)");
  }

  // Pancha Mahapurusha Yogas
  const pmy = [
    { name: "Ruchaka Yoga", planet: "Ku", label: "Mars" },
    { name: "Bhadra Yoga", planet: "Bu", label: "Mercury" },
    { name: "Hamsa Yoga", planet: "Gu", label: "Jupiter" },
    { name: "Malavya Yoga", planet: "Sk", label: "Venus" },
    { name: "Shasha Yoga", planet: "Sa", label: "Saturn" },
  ];
  for (const y of pmy) {
    if (testFormula(`${y.planet} is Own OR ${y.planet} is Exalted AND ${y.planet} in H1 OR ${y.planet} in H4 OR ${y.planet} in H7 OR ${y.planet} in H10`)) {
      found.push(`  ✓ ${y.name} (${y.label} in Own/Exalted sign in Kendra)`);
    }
  }

  // Parivartana Yogas
  for (let h1 = 1; h1 <= 12; h1++) {
    for (let h2 = h1 + 1; h2 <= 12; h2++) {
      if (testFormula(`Parivartana between L${h1} and L${h2}`)) {
        found.push(`  ✓ Parivartana Yoga (L${h1} ↔ L${h2} mutual exchange)`);
      }
    }
  }

  // Kuja Dosha check (from Lagna and Moon)
  const mars = ctx.chart.planets.find((p) => p.name === "Mars");
  if (mars) {
    const kujaHouses = new Set([1, 2, 4, 7, 8, 12]);
    const fromLagna = ((mars.rasiIndex - lagnaRasi + 12) % 12) + 1;
    const fromMoon = ((mars.rasiIndex - moonRasi + 12) % 12) + 1;
    if (kujaHouses.has(fromLagna) || kujaHouses.has(fromMoon)) {
      found.push(`  ⚠️ Kuja Dosha check: Mars in H${fromLagna} from Lagna, H${fromMoon} from Moon`);
    }
  }

  if (kendras.size === 0) found.push(""); // unreachable lint guard

  return [
    `✨ Classical Yogas & Doshas Scan (D1)`,
    `Chart: ${ctx.label}`,
    SEP,
    ...(found.length > 0 ? found : ["  No major classical yogas from the standard checklist detected in D1."]),
  ].join("\n");
}

export interface TerminalSuggestion {
  label: string;
  insertText: string;
  description: string;
}

const COMMAND_CATALOG: readonly TerminalSuggestion[] = [
  { label: "what", insertText: "what", description: "Daily snapshot: MD/AD/PD, Guru Balam, Shani, Tara & Panchanga" },
  { label: "when", insertText: "when ", description: "Find date windows for a formula or template (--from --to)" },
  { label: "where", insertText: "where ", description: "Locate planet/lord across D1-D60, T1, P1 or scan varga charts" },
  { label: "who", insertText: "who ", description: "Scan all saved profiles matching a formula" },
  { label: "why", insertText: "why ", description: "Evaluate formula with Lagna, Dasha, House Lord & SAV facts" },
  { label: "if", insertText: "if (", description: "Conditional branch: if (<cond>) then <msg|cmd> elif (...) then ... else ..." },
  { label: "pac", insertText: "PAC between ", description: "Position, Aspect & Conjunction: PAC between L5 and L10" },
  { label: "relation", insertText: "Relation between ", description: "Relationship check (PAC): Relation between L5 and L10" },
  { label: "explain", insertText: "explain ", description: "Detailed explanation of a formula or template" },
  { label: "check", insertText: "check ", description: "Test any custom formula on the active chart" },
  { label: "when-rule", insertText: "when-rule ", description: "Scan date windows for a saved Jataka Analyzer rule" },
  { label: "templates", insertText: "templates", description: "List all built-in timing, transit & yoga templates" },
  { label: "rules", insertText: "rules", description: "Run all saved Jataka Analyzer custom rules" },
  { label: "save-rule", insertText: "save-rule ", description: "Save rule: save-rule Name | Formula" },
  { label: "compare", insertText: "compare ", description: "Compare two profiles: compare 1 2 <formula|rules>" },
  { label: "sav", insertText: "sav", description: "12-house Sarvashtakavarga (SAV) bindus table" },
  { label: "yogas", insertText: "yogas", description: "Scan D1 for Rajayogas, Mahapurusha, Parivartana & Kuja Dosha" },
  { label: "tara", insertText: "tara", description: "Tara Bala, Chandra Bala & Panchanga for today or a date" },
  { label: "timeline", insertText: "timeline 10", description: "Multi-year Guru Balam, Shani & MD-AD Dasha timeline" },
  { label: "chart", insertText: "chart", description: "Birth Chart (add --d9 for Navamsha)" },
  { label: "tchart", insertText: "tchart", description: "Transit (Gocharam) Chart (add --d9 for Navamsha)" },
  { label: "pchart", insertText: "pchart", description: "Instant Prashna Chart (add --d9 for Navamsha)" },
  { label: "panchang", insertText: "panchang", description: "Daily Panchanga (or 'panchang today')" },
  { label: "muhurtha", insertText: "muhurtha", description: "Auspicious & inauspicious windows (or 'muhurtha today')" },
  { label: "planets", insertText: "planets", description: "Planetary longitudes, retro & dignities (or 'planets today')" },
  { label: "dasha", insertText: "dasha", description: "120-year Vimshottari Mahadasha schedule" },
  { label: "ashta_kuta", insertText: "ashta_kuta ", description: "36-Guna marriage matching: ashta_kuta 1 2" },
  { label: "match", insertText: "match ", description: "36-Guna marriage matching: match 1 2" },
  { label: "profiles", insertText: "profiles", description: "List saved birth profiles" },
  { label: "load", insertText: "load ", description: "Activate a saved profile: load 1" },
  { label: "save", insertText: "save ", description: "Save last explicit chart as a profile" },
  { label: "edit", insertText: "edit ", description: "Edit profile: edit 1 time 14:30" },
  { label: "delete", insertText: "delete ", description: "Delete a saved profile: delete 1" },
  { label: "bhava", insertText: "bhava ", description: "Inspect a Bhava: bhava 7" },
  { label: "graha", insertText: "graha ", description: "Inspect a Graha: graha Sk" },
  { label: "strength", insertText: "strength ", description: "Bhava, Karaka & Lord strength: strength 7 Sk" },
  { label: "practice", insertText: "practice ", description: "Create a manual 10-Rashi practice chart" },
  { label: "finder", insertText: "finder --event marriage", description: "Screen dates for Muhurtha Panchanga Shuddhi" },
  { label: "place", insertText: "place ", description: "Search city or enter coordinates" },
  { label: "cities", insertText: "cities ", description: "List preset cities" },
  { label: "export", insertText: "export md", description: "Download terminal results (.md or .txt)" },
  { label: "theme", insertText: "theme ", description: "Switch theme: classic, matrix, amber, cyber" },
  { label: "help", insertText: "help", description: "Show full command reference" },
  { label: "learn", insertText: "learn", description: "Show student practice commands" },
  { label: "clear", insertText: "clear", description: "Clear terminal output" },
  { label: "exit", insertText: "exit", description: "Close terminal" },
];

export function getTerminalAutocompleteSuggestions(input: string): TerminalSuggestion[] {
  const trimmedStart = input.trimStart();
  if (!trimmedStart) return [];

  const hasSpace = /\s/.test(trimmedStart);
  if (!hasSpace) {
    const q = trimmedStart.toLowerCase();
    const matches = COMMAND_CATALOG.filter((item) => item.label.startsWith(q));
    if (matches.length === 1 && matches[0].label === q) return [];
    return matches.slice(0, 7);
  }

  const firstSpace = trimmedStart.search(/\s/);
  const action = trimmedStart.slice(0, firstSpace).toLowerCase();
  const rest = trimmedStart.slice(firstSpace + 1);
  const restTrimmed = rest.trimStart();
  const restLower = restTrimmed.toLowerCase();

  if (["when", "why", "explain", "check", "rule", "eval", "where", "who", "scan", "templates", "template"].includes(action)) {
    if (!/\s/.test(restTrimmed)) {
      const tplMatches: TerminalSuggestion[] = TERMINAL_EVENT_TEMPLATES
        .filter((t) => !restLower || t.key.startsWith(restLower) || t.aliases.some((a) => a.startsWith(restLower)))
        .map((t) => ({
          label: `${action} ${t.key}`,
          insertText: `${action} ${t.key}${action === "when" ? " --from 2026-11-27 --to 2031-11-27" : ""}`,
          description: t.title,
        }));
      if (action === "where" && (!restLower || "gu".startsWith(restLower) || "l7".startsWith(restLower) || "l10".startsWith(restLower))) {
        tplMatches.unshift(
          { label: "where Gu", insertText: "where Gu", description: "Locate Jupiter across D1-D60, T1 & P1" },
          { label: "where L7", insertText: "where L7", description: "Locate 7th Lord across D1-D60, T1 & P1" },
          { label: "where L10", insertText: "where L10", description: "Locate 10th Lord across D1-D60, T1 & P1" },
        );
      }
      return tplMatches.slice(0, 7);
    }
    return [];
  }

  if (action === "when-rule" || action === "whenrule") {
    return readAnalyzerCustomRules()
      .filter((r) => !restLower || r.name.toLowerCase().includes(restLower))
      .slice(0, 7)
      .map((r) => ({
        label: `when-rule ${r.name}`,
        insertText: `when-rule ${r.name} --from 2026-11-27 --to 2031-11-27`,
        description: r.note || "Saved Jataka Analyzer rule",
      }));
  }

  if (action === "chart" || action === "tchart" || action === "pchart") {
    if (restLower.endsWith("--") || !restLower) {
      return [
        { label: `${action} --d9`, insertText: `${trimmedStart.trimEnd()} --d9`.replace(/\s+--d9$/, " --d9"), description: "Include Navamsha (D9) chart" },
        { label: `${action} --navamsha`, insertText: `${trimmedStart.trimEnd()} --navamsha`.replace(/\s+--navamsha$/, " --navamsha"), description: "Include Navamsha (D9) chart" },
      ];
    }
  }

  if (action === "rules") {
    return [
      { label: "rules --passed", insertText: "rules --passed", description: "Show only passing rules" },
      { label: "rules --failed", insertText: "rules --failed", description: "Show only failing rules" },
      { label: "rules --date 2026-12-01", insertText: "rules --date ", description: "Evaluate saved rules on a specific date" },
    ].filter((s) => !restLower || s.label.includes(restLower));
  }

  if (action === "export") {
    return [
      { label: "export md", insertText: "export md", description: "Download session as Markdown (.md)" },
      { label: "export txt", insertText: "export txt", description: "Download session as plain text (.txt)" },
    ].filter((s) => !restLower || s.label.endsWith(restLower));
  }

  if (action === "theme") {
    return ["classic", "matrix", "amber", "cyber"]
      .filter((t) => !restLower || t.startsWith(restLower))
      .map((t) => ({ label: `theme ${t}`, insertText: `theme ${t}`, description: `Switch to ${t} theme` }));
  }

  if (action === "if" && (!restLower || restLower === "(")) {
    return [
      {
        label: 'if (Gu is Combust) then "..." else "..."',
        insertText: 'if (Gu is Combust) then "Guru is Astangata" else "Guru is Clear"',
        description: "Conditional message based on a chart rule",
      },
      {
        label: 'if (L10 in H10) then "..." elif (...) else "..."',
        insertText: 'if (L10 in H10) then "Strong Karma Yoga" elif (L10 in H6) then "Service Career" else "General Career"',
        description: "Multi-branch if / elif / else decision tree",
      },
      {
        label: "if (MD is Gu) then (when Gu aspects H10) else (when Sa aspects H10)",
        insertText: "if (MD is Gu) then (when Gu aspects H10) else (when Sa aspects H10)",
        description: "Run different terminal commands conditionally",
      },
    ];
  }

  return [];
}

export interface TerminalIfEvalResult {
  ok: boolean;
  output: string;
  actionType?: "message" | "command";
  actionValue?: string;
}

function stripOuterParens(text: string): string {
  const t = text.trim();
  if (!t.startsWith("(") || !t.endsWith(")")) return t;
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (quote) {
      if (ch === quote && t[i - 1] !== "\\") quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth === 0 && i < t.length - 1) return t;
    }
  }
  return depth === 0 ? t.slice(1, -1).trim() : t;
}

function findTopLevelKeyword(input: string, keywords: string[], fromIndex: number): { index: number; keyword: string } | null {
  let depth = 0;
  let quote: string | null = null;
  const lower = input.toLowerCase();

  for (let i = fromIndex; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote && input[i - 1] !== "\\") quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(") {
      depth++;
      continue;
    }
    if (ch === ")") {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth !== 0) continue;

    for (const kw of keywords) {
      if (!lower.startsWith(kw, i)) continue;
      const before = i === 0 ? " " : input[i - 1];
      const after = i + kw.length >= input.length ? " " : input[i + kw.length];
      if ((/\s|\)/.test(before)) && (/\s|\(|['"]/.test(after))) {
        return { index: i, keyword: kw };
      }
    }
  }
  return null;
}

function parseIfActionToken(rawAction: string): { actionType: "message" | "command"; actionValue: string } {
  const t = rawAction.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return { actionType: "message", actionValue: t.slice(1, -1) };
  }
  const inner = stripOuterParens(t);
  if ((inner.startsWith('"') && inner.endsWith('"')) || (inner.startsWith("'") && inner.endsWith("'"))) {
    return { actionType: "message", actionValue: inner.slice(1, -1) };
  }
  return { actionType: "command", actionValue: inner };
}

export function evaluateTerminalIfCommand(
  rawBody: string,
  ctx: TerminalChartContext,
  dateLabel: string,
): TerminalIfEvalResult {
  const input = rawBody.trim();
  if (!input) {
    return {
      ok: false,
      output: 'Usage: if (<condition>) then <"message" | (command)> [elif (<condition>) then ...] [else ...]',
    };
  }

  const branches: Array<{ condition?: string; actionRaw: string; label: string }> = [];
  let cursor = 0;
  let branchIdx = 0;

  while (cursor < input.length) {
    const thenMatch = findTopLevelKeyword(input, ["then"], cursor);
    if (!thenMatch) {
      return { ok: false, output: "Syntax error: expected 'then' after condition." };
    }
    const conditionRaw = stripOuterParens(input.slice(cursor, thenMatch.index));
    if (!conditionRaw) {
      return { ok: false, output: "Syntax error: empty condition before 'then'." };
    }
    const actionStart = thenMatch.index + thenMatch.keyword.length;
    const nextBranch = findTopLevelKeyword(input, ["else if", "elif", "else"], actionStart);
    const actionEnd = nextBranch ? nextBranch.index : input.length;
    const actionRaw = input.slice(actionStart, actionEnd).trim();
    if (!actionRaw) {
      return { ok: false, output: "Syntax error: empty action after 'then'." };
    }

    branches.push({
      condition: conditionRaw,
      actionRaw,
      label: branchIdx === 0 ? "IF" : `ELIF #${branchIdx}`,
    });
    branchIdx++;

    if (!nextBranch) break;
    if (nextBranch.keyword === "else") {
      const elseAction = input.slice(nextBranch.index + nextBranch.keyword.length).trim();
      if (!elseAction) {
        return { ok: false, output: "Syntax error: empty action after 'else'." };
      }
      branches.push({ actionRaw: elseAction, label: "ELSE" });
      break;
    }
    cursor = nextBranch.index + nextBranch.keyword.length;
  }

  const traceLines: string[] = [];
  for (const branch of branches) {
    if (!branch.condition) {
      const parsedAction = parseIfActionToken(branch.actionRaw);
      traceLines.push(`[ELSE]  Matched fallback branch`);
      const bodyLines = parsedAction.actionType === "message" ? ["", `Result: ${parsedAction.actionValue}`] : [];
      return {
        ok: true,
        output: [
          `Conditional Evaluation | Chart: ${ctx.label} | Ref Date: ${dateLabel}`,
          SEP,
          ...traceLines,
          ...bodyLines,
        ].join("\n"),
        ...parsedAction,
      };
    }

    const tpl = resolveTerminalTemplate(branch.condition);
    const formula = tpl ? tpl.formula : branch.condition;
    const parsed = parseCustomRuleFormula(formula);
    if ("error" in parsed) {
      return { ok: false, output: `Condition error (${branch.label}): ${parsed.error}` };
    }

    const tempRule: FinderCustomRule = {
      id: "terminal-if",
      name: branch.condition,
      events: [],
      groups: parsed.groups,
    };
    const evalRes = formatRuleEvaluation(tempRule, ctx);
    traceLines.push(`[${evalRes.passed ? "TRUE " : "FALSE"}] ${branch.label}: ${branch.condition}`);

    if (evalRes.passed) {
      const parsedAction = parseIfActionToken(branch.actionRaw);
      const bodyLines = parsedAction.actionType === "message" ? ["", `Result: ${parsedAction.actionValue}`] : [];
      return {
        ok: true,
        output: [
          `Conditional Evaluation | Chart: ${ctx.label} | Ref Date: ${dateLabel}`,
          SEP,
          ...traceLines,
          ...bodyLines,
        ].join("\n"),
        ...parsedAction,
      };
    }
  }

  return {
    ok: true,
    output: [
      `Conditional Evaluation | Chart: ${ctx.label} | Ref Date: ${dateLabel}`,
      SEP,
      ...traceLines,
      "",
      "Result: No branch matched (no 'else' clause provided).",
    ].join("\n"),
  };
}
