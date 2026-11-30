import { bhavaFromLagna, getBhavaDetails, getGrahaDetails, type ExplorerChart } from "./bhavaExplorer";
import { RASHI_NAMES } from "./jataka";
import { natureOf } from "./topicStrength";

type Evidence = { positive: string[]; negative: string[]; negativePriority?: boolean };

function markEvidence({ positive, negative, negativePriority = false }: Evidence) {
  const symbol = negativePriority ? "-" : positive.length ? (negative.length ? "+/-" : "+") : negative.length ? "-" : "N";
  return { symbol, positive, negative, negativePriority };
}

export function practiceGrahaInfluence(name: string, chart?: ExplorerChart): "+" | "-" | "N" {
  const nature = natureOf(name, chart);
  if (nature === "benefic") return "+";
  if (nature === "malefic") return "-";
  return "N";
}

export function getPracticePlacement(bhava: number) {
  const positive: string[] = [];
  const negative: string[] = [];
  if ([1, 4, 7, 10].includes(bhava)) positive.push("Kendra placement");
  if ([1, 5, 9].includes(bhava)) positive.push("Trikona placement");
  if ([6, 8, 12].includes(bhava)) negative.push("Dusthana placement");
  return markEvidence({ positive, negative });
}

function addInfluences(evidence: Evidence, planets: readonly string[], reason: string, chart?: ExplorerChart) {
  for (const name of planets) {
    const influence = practiceGrahaInfluence(name, chart);
    if (influence === "+") evidence.positive.push(`Benefic ${reason} from ${name}`);
    if (influence === "-") {
      evidence.negative.push(`Malefic ${reason} from ${name}`);
      evidence.negativePriority = true;
    }
  }
}

export function getPracticeBhavaStrength(house: ReturnType<typeof getBhavaDetails>, chart?: ExplorerChart) {
  const evidence = getPracticePlacement(house.bhava);
  addInfluences(evidence, house.occupants.map(({ name }) => name), "occupation", chart);
  addInfluences(evidence, house.aspects.map(({ planet }) => planet), "aspect", chart);
  return markEvidence(evidence);
}

// Same classical seven-planet table as engine/src/vedic/dignity.rs.
const NATURAL_RELATIONS: Record<string, { friends: string[]; enemies: string[] }> = {
  Sun: { friends: ["Moon", "Mars", "Jupiter"], enemies: ["Venus", "Saturn"] },
  Moon: { friends: ["Sun", "Mercury"], enemies: [] },
  Mars: { friends: ["Sun", "Moon", "Jupiter"], enemies: ["Mercury"] },
  Mercury: { friends: ["Sun", "Venus"], enemies: ["Moon"] },
  Jupiter: { friends: ["Sun", "Moon", "Mars"], enemies: ["Mercury", "Venus"] },
  Venus: { friends: ["Mercury", "Saturn"], enemies: ["Sun", "Moon"] },
  Saturn: { friends: ["Mercury", "Venus"], enemies: ["Sun", "Moon", "Mars"] },
};

export interface PanchadhaMaitri {
  permanent: string;
  temporary: string;
  combined: string;
  distance: number;
}

/** Computes Panchadha Maitri from `fromName` to `toName` in `chart`. */
export function getPanchadhaMaitri(
  chart: ExplorerChart,
  fromName: string,
  toName: string,
): PanchadhaMaitri | undefined {
  if (fromName === toName) return undefined;
  const natural = NATURAL_RELATIONS[fromName];
  const from = chart.planets.find(({ name }) => name === fromName);
  const to = chart.planets.find(({ name }) => name === toName);
  if (!natural || !from || !to) return undefined;

  const permanent = natural.friends.includes(toName) ? 1 : natural.enemies.includes(toName) ? -1 : 0;
  const distance = bhavaFromLagna(to.rasiIndex, from.rasiIndex);
  const temporary = [2, 3, 4, 10, 11, 12].includes(distance) ? 1 : -1;
  return {
    permanent: ["Enemy", "Neutral", "Friend"][permanent + 1],
    temporary: temporary === 1 ? "Friend" : "Enemy",
    combined: ["Great Enemy", "Enemy", "Neutral", "Friend", "Great Friend"][permanent + temporary + 2],
    distance,
  };
}

// Zero-based exaltation and debilitation signs. These describe signs only.
const DIGNITY_SIGNS: Readonly<Record<string, readonly [number, number]>> = {
  Sun: [0, 6], Moon: [1, 7], Mars: [9, 3], Mercury: [5, 11],
  Jupiter: [3, 9], Venus: [11, 5], Saturn: [6, 0],
};

export function getChartPracticeAnalysis(chart: ExplorerChart, bhava: number) {
  const rasiIndex = (chart.ascendant.rasiIndex + bhava - 1) % 12;
  const house = { rasiIndex, ...getBhavaDetails(chart, rasiIndex) };
  const planets = chart.planets.map((planet) => {
    const details = getGrahaDetails(chart, planet);
    const signLord = RASHI_NAMES[planet.rasiIndex].lord;
    const natural = NATURAL_RELATIONS[planet.name];
    const signs = DIGNITY_SIGNS[planet.name];
    const signCondition = [
      planet.rasiIndex === signs?.[0] && "Exaltation sign",
      planet.rasiIndex === signs?.[1] && "Debilitation sign",
      planet.name === signLord && "Own sign",
    ].filter(Boolean).join(", ");
    const incoming = getBhavaDetails(chart, planet.rasiIndex).aspects;
    const placement = getPracticePlacement(details.bhava);
    const evidence: Evidence = { positive: [...placement.positive], negative: [...placement.negative] };
    const isExalted = planet.dignity ? planet.dignity === "Exalted" : planet.rasiIndex === signs?.[0];
    const isDebilitated = planet.dignity ? planet.dignity === "Debilitated" : planet.rasiIndex === signs?.[1];
    const isFriendlySign = planet.dignity
      ? ["Friend", "Great Friend"].includes(planet.dignity)
      : natural?.friends.includes(signLord);
    if (signs && isExalted) evidence.positive.push("Exaltation");
    if (planet.name === signLord) evidence.positive.push("Own sign");
    if (isFriendlySign) evidence.positive.push("Friendly sign");
    if (signs && isDebilitated) {
      evidence.negative.push("Debilitation");
      evidence.negativePriority = true;
    }
    if (planet.isCombust) {
      evidence.negative.push("Combustion");
      evidence.negativePriority = true;
    }
    addInfluences(evidence, details.sameRashi.map(({ name }) => name), "conjunction", chart);
    addInfluences(evidence, incoming.map(({ planet }) => planet), "aspect", chart);
    const maitri = getPanchadhaMaitri(chart, planet.name, signLord);
    return {
      ...details,
      name: planet.name,
      signLord,
      dignity: signs ? planet.dignity || signCondition || "No sign-level dignity noted" : "Rule unavailable",
      incoming,
      placement,
      strength: markEvidence(evidence),
      maitri,
    };
  });
  return { house, planets };
}
