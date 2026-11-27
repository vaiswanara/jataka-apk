import { computePanchang } from "../engine/panchangam";
import { FAVORABLE_CHANDRA_POSITIONS, FAVORABLE_TARAS, positionFromBirthRashi, TARA_NAMES } from "./bala";
import { parseCustomRuleFormula } from "./customRuleParser";
import { computeTransitChart, type JatakaCalculationResult, type TransitCalculationResult } from "./jataka";
import {
  findDashaAtDate,
  previewJatakaCustomRule,
  readAnalyzerCustomRules,
  writeAnalyzerCustomRules,
} from "./jatakaAnalyzer";
import { readBirthProfiles, type BirthProfile } from "./profiles";
import { formatPlanetName, formatRashiName, readAppSettings } from "./settings";
import { calculateProfileLearningChart } from "./studentLearningChart";
import { customClauseLabel, type FinderCustomRule } from "./sunriseCustomRules";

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
    "📚 Built-in Timing & Transit Templates (use directly with 'when', 'explain', 'check', 'scan'):",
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
  lines.push("Also try: tara | timeline 10 | export md");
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
