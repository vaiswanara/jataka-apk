import type { JatakaCalculationResult } from "./jataka";
import type { ResultCardPolarity } from "./jatakaExtendedConditions";
import { findDashaAtDate, type AnalyzerConditionOverrides } from "./jatakaAnalyzer";
import type { NamingLanguageMode } from "./settings";
import type { FinderCustomRule } from "./sunriseCustomRules";
import { getCardDashaTimingText } from "./yogaInteractiveHelpers";

export interface ExportableAnalyzerItem {
  id: string;
  title: string;
  status: "pass" | "fail";
  detail?: string;
  condition?: string;
}

export type ExportableEntry =
  | { kind: "header"; title: string; reference?: string }
  | { kind: "item"; item: ExportableAnalyzerItem };

export interface AnalyzerExportInput {
  personName: string;
  birthDateDisplay: string;
  birthTime: string;
  placeLabel: string;
  topicLabel: string;
  profileLabel: string;
  targetDate: string;
  targetDateObj: Date;
  chart: JatakaCalculationResult;
  customRules: FinderCustomRule[];
  planetNaming: NamingLanguageMode;
  entries: ExportableEntry[];
  overrides?: AnalyzerConditionOverrides;
  passedCount: number;
  failedCount: number;
  totalCount: number;
}

function getEffectivePolarity(
  status: "pass" | "fail",
  polarity?: ResultCardPolarity,
): "favourable" | "challenging" | "neutral" | "unset" {
  if (!polarity) return "unset";
  if (polarity === "favourable") return status === "pass" ? "favourable" : "neutral";
  if (polarity === "challenging") return status === "pass" ? "challenging" : "favourable";
  return "neutral";
}

function formatActiveDashaLine(chart: JatakaCalculationResult, targetDateObj: Date): string {
  const dasha = findDashaAtDate(chart, targetDateObj);
  if (!dasha) return "";
  const parts = [dasha.mahadasha, dasha.antardasha, dasha.pratyantardasha].filter(Boolean);
  return parts.length > 0 ? parts.join(" → ") : "";
}

/**
 * Generates a concise, WhatsApp-ready consultation brief highlighting
 * chart basics, active Dasha, favourable strengths, and key cautions.
 */
export function buildClientBriefText(input: AnalyzerExportInput): string {
  const {
    personName,
    birthDateDisplay,
    birthTime,
    placeLabel,
    topicLabel,
    targetDate,
    targetDateObj,
    chart,
    customRules,
    planetNaming,
    entries,
    overrides,
  } = input;

  const activeDasha = formatActiveDashaLine(chart, targetDateObj);
  const favourable: string[] = [];
  const challenging: string[] = [];
  const otherPassed: string[] = [];

  for (const entry of entries) {
    if (entry.kind !== "item") continue;
    const { item } = entry;
    const meta = overrides?.resultCardMeta?.[item.id];
    const title = meta?.customTitle || item.title;
    const polarity = getEffectivePolarity(item.status, meta?.polarity);
    const timing = getCardDashaTimingText(item.id, customRules, chart, planetNaming, targetDateObj);
    const timingSuffix = timing ? ` _(${timing})_` : "";
    const noteSuffix = meta?.explanation ? ` — ${meta.explanation}` : "";

    if (polarity === "favourable") {
      favourable.push(`• *${title}*${noteSuffix}${timingSuffix}`);
    } else if (polarity === "challenging") {
      challenging.push(`• *${title}*${noteSuffix}${timingSuffix}`);
    } else if (item.status === "pass") {
      otherPassed.push(`• ${title}${noteSuffix}${timingSuffix}`);
    }
  }

  const lines: string[] = [
    `🙏 *Jyotish Brief — ${personName || "Native"}*`,
    `📅 ${birthDateDisplay} · ${birthTime} · 📍 ${placeLabel}`,
    `🧭 Lagna: *${chart.ascendant.rasiName}* (${chart.ascendant.nakshatraPada}) | Moon: *${chart.moonPosition.rasiName}* (${chart.moonPosition.nakshatraPada})`,
  ];

  if (activeDasha) {
    lines.push(`⏳ Dasha (${targetDate}): *${activeDasha}*`);
  }

  lines.push(`📌 Topic: *${topicLabel}*`);
  lines.push("");

  if (favourable.length > 0) {
    lines.push(`✅ *Favourable Highlights (${favourable.length})*`);
    lines.push(...favourable.slice(0, 12));
    if (favourable.length > 12) lines.push(`_...and ${favourable.length - 12} more_`);
    lines.push("");
  }

  if (challenging.length > 0) {
    lines.push(`⚠️ *Points for Attention (${challenging.length})*`);
    lines.push(...challenging.slice(0, 10));
    if (challenging.length > 10) lines.push(`_...and ${challenging.length - 10} more_`);
    lines.push("");
  }

  if (favourable.length === 0 && challenging.length === 0 && otherPassed.length > 0) {
    lines.push(`✨ *Key Observations (${otherPassed.length})*`);
    lines.push(...otherPassed.slice(0, 12));
    if (otherPassed.length > 12) lines.push(`_...and ${otherPassed.length - 12} more_`);
    lines.push("");
  }

  lines.push("_Generated via e-Jataka_");
  return lines.join("\n").trim();
}

/**
 * Generates a structured Markdown context block ready to paste into
 * ChatGPT, Claude, or NotebookLM for drafting reports or translations.
 */
export function buildAiContextMarkdown(input: AnalyzerExportInput): string {
  const {
    personName,
    birthDateDisplay,
    birthTime,
    placeLabel,
    topicLabel,
    profileLabel,
    targetDate,
    targetDateObj,
    chart,
    customRules,
    planetNaming,
    entries,
    overrides,
    passedCount,
    failedCount,
    totalCount,
  } = input;

  const activeDasha = formatActiveDashaLine(chart, targetDateObj);
  const planetLines = [chart.ascendant, ...chart.planets].map((p) => {
    const flags = [
      p.isRetrograde ? "R" : "",
      p.isCombust ? "Combust" : "",
      p.dignity || "",
    ].filter(Boolean);
    const flagStr = flags.length > 0 ? ` [${flags.join(", ")}]` : "";
    return `- **${p.name}**: ${p.rasiName} ${p.degMin} (${p.nakshatraPada}) · D9: ${p.navamshaRasiName}${flagStr}`;
  });

  const resultLines = entries.map((entry) => {
    if (entry.kind === "header") {
      return `\n### ${entry.title}${entry.reference ? ` (${entry.reference})` : ""}`;
    }
    const { item } = entry;
    const meta = overrides?.resultCardMeta?.[item.id];
    const title = meta?.customTitle || item.title;
    const tone = getEffectivePolarity(item.status, meta?.polarity);
    const timing = getCardDashaTimingText(item.id, customRules, chart, planetNaming, targetDateObj);
    const parts = [
      `- **[${item.status.toUpperCase()}${tone !== "unset" ? ` / ${tone}` : ""}] ${title}**`,
      item.detail ? `— ${item.detail}` : "",
      meta?.explanation ? `| Effect: ${meta.explanation}` : "",
      meta?.reference ? `| Ref: ${meta.reference}` : "",
      timing ? `| Dasha: ${timing}` : "",
    ].filter(Boolean);
    return parts.join(" ");
  });

  return [
    `# Vedic Horoscope Analysis Context`,
    `- **Native**: ${personName || "Custom Entry"}`,
    `- **Birth**: ${birthDateDisplay} ${birthTime} at ${placeLabel}`,
    `- **Ayanamsha**: ${chart.ayanamshaMode}`,
    `- **Analysis Date**: ${targetDate}${activeDasha ? ` (Active Dasha: ${activeDasha})` : ""}`,
    `- **Analyzer Topic / Profile**: ${topicLabel} · ${profileLabel} (${passedCount}/${totalCount} passed, ${failedCount} failed)`,
    "",
    `## Planetary Positions (D1 & D9)`,
    ...planetLines,
    "",
    `## Evaluated Conditions`,
    ...resultLines,
  ]
    .join("\n")
    .trim();
}
