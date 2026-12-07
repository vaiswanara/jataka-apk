import { AYANAMSHAS } from "../engine/ayanamsha";
import type { DetailedPlanetPosition, JatakaCalculationResult } from "./jataka";

interface ChartAiSummaryInput {
  name?: string;
  place?: string;
  result: JatakaCalculationResult;
}

function getHouseNumber(rasiIndex: number, lagnaRasiIndex: number): number {
  return ((rasiIndex - lagnaRasiIndex + 12) % 12) + 1;
}

function formatPlanetLine(p: DetailedPlanetPosition, lagnaRasiIndex: number): string {
  const house = getHouseNumber(p.rasiIndex, lagnaRasiIndex);
  const flags: string[] = [];
  if (p.isRetrograde) flags.push("R");
  if (p.isCombust) flags.push("C");
  if (p.dignity && p.dignity !== "Neutral") flags.push(p.dignity);
  const flagText = flags.length ? ` [${flags.join(", ")}]` : "";

  return `- ${p.name}: H${house} · ${p.rasiName} (${p.degMin}) · ${p.nakshatraPada} · D9: ${p.navamshaRasiName}${flagText}`;
}

/**
 * Formats a Jataka calculation into a compact, structured text block
 * ready to paste into Google NotebookLM or any AI study assistant.
 */
export function formatChartForAiPrompt({
  name,
  place,
  result,
}: ChartAiSummaryInput): string {
  const { ascendant, moonPosition, birthPanchanga, planets, currentDasha } = result;
  const ayanamshaLabel =
    AYANAMSHAS.find((a) => a.value === result.ayanamshaMode)?.label ||
    String(result.ayanamshaMode);
  const lines: string[] = [
    "=== VEDIC HOROSCOPE (JATAKA) SUMMARY ===",
    name ? `Name: ${name}` : "",
    `Birth Time: ${result.birthTimeLocalString}`,
    place ? `Place: ${place}` : "",
    `Ayanamsha: ${ayanamshaLabel}`,
    `Lagna (D1): ${ascendant.rasiName} (${ascendant.degMin}) · ${ascendant.nakshatraPada} · D9 Lagna: ${ascendant.navamshaRasiName}`,
    `Moon Rashi: ${moonPosition.rasiName} · Nakshatra: ${moonPosition.nakshatraPada}`,
    `Panchanga: ${birthPanchanga.vara.displayName || birthPanchanga.vara.name} | ${birthPanchanga.tithi.displayName || birthPanchanga.tithi.name} | ${birthPanchanga.yoga.name} | ${birthPanchanga.karana.name}`,
    "",
    "--- Planetary Positions (D1 & D9) ---",
    ...planets.map((p) => formatPlanetLine(p, ascendant.rasiIndex)),
    "",
    `--- Active Vimshottari Dasha ---`,
    `${currentDasha.mahadasha} MD > ${currentDasha.antardasha} AD > ${currentDasha.pratyantardasha} PD`,
    `Dasha Balance at Birth: ${result.dashaBalance.text}`,
    "",
    "Question: Based on the Vedic Astrology principles taught in the class sources, please help me analyze this chart.",
  ];

  return lines.filter((line) => line !== "").join("\n");
}
