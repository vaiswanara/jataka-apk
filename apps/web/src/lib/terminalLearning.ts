import { getBhavaDetails, getGrahaDetails, type ExplorerChart } from "./bhavaExplorer";
import { getPanchadhaMaitri } from "./chartPractice";
import { formatRashiName, ENGLISH_PLANET_SHORT, SANSKRIT_PLANET_NAMES, SANSKRIT_PLANET_SHORT } from "./settings";
import { PRACTICE_PLANETS } from "./studentLearningChart";
import { getTopicStrength, NATURE_LABELS } from "./topicStrength";

export function resolveTerminalGraha(input: string) {
  const query = input.toLowerCase();
  return PRACTICE_PLANETS.find((planet) =>
    [planet, SANSKRIT_PLANET_NAMES[planet], SANSKRIT_PLANET_SHORT[planet], ENGLISH_PLANET_SHORT[planet]]
      .some((label) => label.toLowerCase() === query),
  );
}

function getPlanetName(input: string) {
  const name = resolveTerminalGraha(input);
  if (!name) throw new Error("Enter a planet name or abbreviation, such as Guru or Gu.");
  return name;
}

function getBhavaNumber(input: string) {
  if (!/^(?:[1-9]|1[0-2])$/.test(input)) throw new Error("Enter a Bhava number from 1 to 12.");
  return Number(input) as Parameters<typeof getTopicStrength>[1]["primaryBhavas"][number];
}

const grahaName = (name: string) => SANSKRIT_PLANET_NAMES[name] ?? name;
const rashi = (index: number) => formatRashiName(index, "sanskrit");

export function formatTerminalLearning(
  chart: ExplorerChart,
  action: "bhava" | "graha" | "strength",
  args: string[],
) {
  if (args.length !== (action === "strength" ? 2 : 1)) {
    throw new Error(`Usage: ${action === "strength" ? "strength <1–12> <planet>" : action === "bhava" ? "bhava <1–12>" : "graha <planet>"}`);
  }

  if (action === "graha") {
    const name = getPlanetName(args[0]);
    const planet = chart.planets.find((position) => position.name === name);
    if (!planet) throw new Error("This planet has no placement in the current chart.");
    const details = getGrahaDetails(chart, planet);
    return [
      `${grahaName(name)} · ${rashi(details.rasiIndex)} · Bhava ${details.bhava}`,
      planet.degMin && `Degree: ${planet.degMin}`,
      planet.nakshatraName && `Nakshatra: ${planet.nakshatraName} · Pada ${planet.pada}`,
      `Rules: ${details.ruled.map(({ bhava }) => bhava).join(", ") || "None under the Rashi lordship rules"}`,
      `Shares Rashi with: ${details.sameRashi.map(({ name }) => grahaName(name)).join(", ") || "None"}`,
      `Full aspects: ${details.aspects?.map(({ bhava, number }) => `${number} → Bhava ${bhava}`).join(", ") ?? "Rule unavailable"}`,
    ].filter(Boolean).join("\n");
  }

  const bhava = getBhavaNumber(args[0]);
  const rasiIndex = (chart.ascendant.rasiIndex + bhava - 1) % 12;
  const house = getBhavaDetails(chart, rasiIndex);
  const result = getTopicStrength(chart, { primaryBhavas: [bhava], karakas: action === "strength" ? [getPlanetName(args[1])] : [] });
  const nature = (name: string) => {
    const label = NATURE_LABELS[result.planets.get(name)!.nature];
    const maitri = getPanchadhaMaitri(chart, name, house.lordName);
    const maitriNote = maitri ? ` · Panchadha Maitri with ${grahaName(house.lordName)}: ${maitri.combined}` : "";
    return `${grahaName(name)} (${label}${maitriNote})`;
  };
  const houseText = [
    `Bhava Bala · Bhava ${bhava} · ${rashi(rasiIndex)}`,
    `Occupants: ${house.occupants.map(({ name }) => nature(name)).join(", ") || "None"}`,
    `Incoming full aspects: ${house.aspects.map(({ planet, number }) => `${nature(planet)} · ${number}`).join(", ") || "None under supported rules"}`,
    `Bhava lord: ${grahaName(house.lordName)}${house.lordRasiIndex === undefined ? "" : ` · ${rashi(house.lordRasiIndex)} · Bhava ${house.lordBhava}`}`,
  ].join("\n");
  if (action === "bhava") return houseText;

  function describePlanet(title: string, name: string) {
    const strength = result.planets.get(name)?.strength;
    if (!strength) return `${title} · ${grahaName(name)}\nPlacement unavailable`;
    return [
      `${title} · ${nature(name)} · ${rashi(strength.rasiIndex)} · Bhava ${strength.bhava}`,
      `Dignity: ${strength.dignity || "Unavailable"} · Own sign: ${strength.ownSign ? "Yes" : "No"}`,
      `Combustion: ${name === "Sun" ? "Not applicable" : strength.isCombust === undefined ? "Unavailable" : strength.isCombust ? "Combust" : "Not combust"}`,
      `Motion: ${name === "Sun" || name === "Moon" ? "Not applicable" : strength.isRetrograde === undefined ? "Unavailable" : strength.isRetrograde ? "Retrograde" : "Direct"}`,
      `Lordships: ${strength.lordships.map(({ bhava, group }) => `Bhava ${bhava} (${group})`).join(", ") || "None"}`,
    ].join("\n");
  }

  return [
    houseText,
    describePlanet("Karaka Bala", result.karakas[0]),
    describePlanet("Bhava Lord Bala", house.lordName),
    `Connections: ${result.lordConnections.map(({ relation }) => relation).join(", ") || "None under supported rules"}`,
  ].join("\n\n");
}
