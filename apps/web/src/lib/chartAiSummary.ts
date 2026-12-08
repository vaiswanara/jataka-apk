import { AYANAMSHAS } from "../engine/ayanamsha";
import { formatPlanetName, formatRashiName } from "./settings";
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
  const planetLabel = formatPlanetName(p.name, "sanskrit");
  const rashiLabel = formatRashiName(p.rasiIndex, "sanskrit");
  const d9RashiLabel = formatRashiName(p.navamshaRasiIndex, "sanskrit");
  const flags: string[] = [];
  if (p.isRetrograde) flags.push("R");
  if (p.isCombust) flags.push("C");
  if (p.dignity && p.dignity !== "Neutral") flags.push(p.dignity);
  const flagText = flags.length ? ` [${flags.join(", ")}]` : "";

  return `- ${planetLabel}: H${house} · ${rashiLabel} (${p.degMin}) · ${p.nakshatraPada} · D9: ${d9RashiLabel}${flagText}`;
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
    `Lagna (D1): ${formatRashiName(ascendant.rasiIndex, "sanskrit")} (${ascendant.degMin}) · ${ascendant.nakshatraPada} · D9 Lagna: ${formatRashiName(ascendant.navamshaRasiIndex, "sanskrit")}`,
    `Moon Rashi: ${formatRashiName(moonPosition.rasiIndex, "sanskrit")} · Nakshatra: ${moonPosition.nakshatraPada}`,
    `Panchanga: ${birthPanchanga.vara.displayName || birthPanchanga.vara.name} | ${birthPanchanga.tithi.displayName || birthPanchanga.tithi.name} | ${birthPanchanga.yoga.name} | ${birthPanchanga.karana.name}`,
    "",
    "--- Planetary Positions (D1 & D9) ---",
    ...planets.map((p) => formatPlanetLine(p, ascendant.rasiIndex)),
    "",
    `--- Active Vimshottari Dasha ---`,
    `${formatPlanetName(currentDasha.mahadasha, "sanskrit")} MD > ${formatPlanetName(currentDasha.antardasha, "sanskrit")} AD > ${formatPlanetName(currentDasha.pratyantardasha, "sanskrit")} PD`,
    `Dasha Balance at Birth: ${result.dashaBalance.text}`,
    "",
    "Question: Based on the Vedic Astrology principles taught in the class sources, please help me analyze this chart.",
  ];

  return lines.filter((line) => line !== "").join("\n");
}
