import type { ToolResult } from "../components/ToolCalculationResult";
import { PLANET_DISPLAY_NAMES, STD_SHUBHA_HOUSES, traceVedha, type PlanetId, type TransitRashiMap } from "./gochara";
import { SHORT_RASHI_NAMES } from "./jataka";

export function buildVedhaLesson(planet: PlanetId, natalRashi: number, placements: TransitRashiMap): ToolResult {
  const transitRashi = placements[planet];
  if (transitRashi === undefined) throw new Error("Enter a transit Rashi for the selected Graha.");
  const house = (transitRashi - natalRashi + 12) % 12 + 1;
  const favorableHouses = STD_SHUBHA_HOUSES[planet];
  const favorable = favorableHouses.includes(house);
  const trace = traceVedha(planet, house, placements, natalRashi);
  const name = PLANET_DISPLAY_NAMES[planet].sanskrit;
  const pairType = trace.isVamaPair ? "Vama Vedha" : "Vedha";
  const eligible = trace.eligible.map((id) => PLANET_DISPLAY_NAMES[id].sanskrit);
  const excluded = trace.excluded.map((id) => PLANET_DISPLAY_NAMES[id].sanskrit);
  const initial = favorable ? "Shubha transit" : "Ashubha transit";
  const effect = trace.result.hasVedha
    ? trace.result.isVama
      ? "Vama Vedha counteracts the adverse transit indication."
      : "Vedha obstructs the favorable transit indication."
    : `${initial} under the app’s house rule. No Vedha adjustment.`;

  return {
    title: `Vedha & Vama Vedha · ${name}`,
    value: trace.result.hasVedha ? trace.result.text : "No Vedha or Vama Vedha",
    steps: [
      { title: "Count from Janma Rashi", calculation: `${SHORT_RASHI_NAMES[natalRashi]} (1) → ${name} in ${SHORT_RASHI_NAMES[transitRashi]} = house ${house}`,
        explanation: "Count the natal Moon sign as house 1, then follow the zodiac in order." },
      { title: "Read the basic transit rule", calculation: `${name} is Shubha in houses ${favorableHouses.join(", ")}. House ${house} → ${initial}.` },
      { title: "Look up the paired house", calculation: trace.pairedRashi === undefined
        ? `The app has no Vedha pair for ${name} in house ${house}.`
        : `House ${house} → ${pairType} house ${trace.pairedHouse} (${SHORT_RASHI_NAMES[trace.pairedRashi]})`,
        explanation: trace.pairedRashi === undefined ? undefined : trace.isVamaPair
          ? "Read the app’s Vedha pair in reverse for Vipareeta Vedha."
          : "Look for a transit Graha occupying the paired house." },
      ...(trace.pairedRashi === undefined ? [] : [{
        title: "Check the occupants and exceptions",
        calculation: eligible.length ? `Grahas that count: ${eligible.join(", ")}.` : "No eligible Graha in the paired house.",
        explanation: excluded.length ? `Excluded by the app’s mutual exception: ${excluded.join(", ")}.`
          : "The app excludes the Surya–Shani and Chandra–Budha pairs when checking one another.",
      }]),
      { title: "Apply the check to this transit", calculation: effect },
    ],
  };
}
