import { getBhavaDetails, getGrahaDetails, type ExplorerChart } from "./bhavaExplorer";
import { RASHI_NAMES } from "./jataka";

type BhavaNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface StrengthTopic {
  id: string;
  label: string;
  primaryBhavas: readonly BhavaNumber[];
  additionalBhavas?: readonly BhavaNumber[];
  karakas: readonly string[];
  contextualKarakas?: readonly { name: string; note: string }[];
  note?: string;
  verifiedReferences?: readonly { work: string; locator: string; url?: string }[];
}

export const STRENGTH_TOPICS: readonly StrengthTopic[] = [
  { id: "marriage", label: "Marriage", primaryBhavas: [7], karakas: ["Venus"] },
  { id: "education", label: "Education", primaryBhavas: [4], karakas: ["Mercury"] },
  {
    id: "higher-education",
    label: "Higher Education",
    primaryBhavas: [5, 9],
    karakas: ["Jupiter"],
    note: "Compare the 5th and 9th Bhavas before forming one assessment for the topic.",
  },
  { id: "profession", label: "Profession", primaryBhavas: [10], karakas: ["Saturn", "Sun"] },
  { id: "progeny", label: "Progeny", primaryBhavas: [5], karakas: ["Jupiter"] },
  { id: "savings", label: "Financial Savings", primaryBhavas: [2], karakas: ["Jupiter"] },
];

const LORDSHIP_BY_BHAVA = [
  "Trikona", "Neutral", "Neutral", "Kendra", "Trikona", "Dusthana",
  "Kendra", "Dusthana", "Trikona", "Kendra", "Neutral", "Dusthana",
];

export const NATURE_LABELS = {
  benefic: "+ Natural benefic",
  malefic: "− Natural malefic",
  moon: "Conditional · phase rule pending",
  mercury: "Conditional · association rule pending",
  unsupported: "Classification unavailable",
};

type Nature = keyof typeof NATURE_LABELS;

const NATURAL_NATURE: Partial<Record<string, Nature>> = {
  Jupiter: "benefic",
  Venus: "benefic",
  Sun: "malefic",
  Mars: "malefic",
  Saturn: "malefic",
  Moon: "moon",
  Mercury: "mercury",
  Rahu: "malefic",
  Ketu: "malefic",
};

function moonNature(chart?: ExplorerChart): Nature {
  if (!chart?.planets) return "moon";
  const sun = chart.planets.find(({ name }) => name === "Sun");
  const moon = chart.planets.find(({ name }) => name === "Moon");
  if (!sun || !moon) return "moon";

  if (sun.degInRasi !== undefined && moon.degInRasi !== undefined) {
    const sunLon = sun.rasiIndex * 30 + sun.degInRasi;
    const moonLon = moon.rasiIndex * 30 + moon.degInRasi;
    const diff = ((moonLon - sunLon) % 360 + 360) % 360;
    return diff < 180 ? "benefic" : "malefic";
  }

  const signDiff = (moon.rasiIndex - sun.rasiIndex + 12) % 12;
  if (signDiff >= 1 && signDiff <= 5) return "benefic";
  if (signDiff >= 7 && signDiff <= 11) return "malefic";
  return "moon";
}

function mercuryNature(chart?: ExplorerChart): Nature {
  if (!chart?.planets) return "mercury";
  const mercury = chart.planets.find(({ name }) => name === "Mercury");
  if (!mercury) return "mercury";

  const companions = (chart.d1RasiMap[mercury.rasiIndex] ?? [])
    .filter(({ name }) => name !== "Mercury" && name !== "Lagna");
  if (!companions.length) return "benefic";

  const companionNatures = companions.map(({ name }) => natureOf(name, chart));
  if (companionNatures.includes("benefic")) return "benefic";
  if (companionNatures.includes("malefic")) return "malefic";
  return "mercury";
}

export function natureOf(name: string, chart?: ExplorerChart): Nature {
  const base = NATURAL_NATURE[name];
  if (!base) return "unsupported";
  if (base === "moon") return moonNature(chart);
  if (base === "mercury") return mercuryNature(chart);
  return base;
}

export const REVIEW_GUIDANCE = [
  "Dignity describes how a planet is placed in its sign. Combustion and retrogression are separate chart conditions.",
  "Functional lordship describes the Bhavas a planet rules from this Lagna. Read each ownership on its own terms when the same planet rules different groups.",
  "Same-sign placement, full aspects and sign exchange show how the selected Karaka and Bhava lord relate to each other.",
];

export function getTopicStrength(
  chart: ExplorerChart,
  topic: Pick<StrengthTopic, "primaryBhavas" | "additionalBhavas" | "karakas" | "contextualKarakas">,
) {
  const lagna = chart.ascendant.rasiIndex;
  const houses = [...new Set([...topic.primaryBhavas, ...(topic.additionalBhavas ?? [])])].map((number) => {
    const rasiIndex = (lagna + number - 1) % 12;
    return { rasiIndex, ...getBhavaDetails(chart, rasiIndex) };
  });
  const karakas = [...new Set([...topic.karakas, ...(topic.contextualKarakas ?? []).map(({ name }) => name)])];
  const roles = new Map<string, string[]>();

  function addRole(name: string, role: string) {
    const current = roles.get(name) ?? [];
    roles.set(name, [...current, role]);
  }

  karakas.forEach((name) => addRole(name, topic.karakas.includes(name) ? "Karaka" : "Contextual Karaka"));
  for (const house of houses) {
    addRole(house.lordName, `Lord of Bhava ${house.bhava}`);
    house.occupants.forEach(({ name }) => addRole(name, `Occupies Bhava ${house.bhava}`));
    house.aspects.forEach(({ planet }) => addRole(planet, `Aspects Bhava ${house.bhava}`));
  }

  function getPlanetStrength(name: string) {
    const planet = chart.planets.find((position) => position.name === name);
    if (!planet) return undefined;

    const details = getGrahaDetails(chart, planet);
    const dispositor = RASHI_NAMES[details.rasiIndex].lord;
    const exchange = dispositor !== name && chart.planets.find((other) =>
      other.name === dispositor && RASHI_NAMES[other.rasiIndex].lord === name,
    );
    return {
      ...details,
      dignity: planet.dignity,
      ownSign: dispositor === name,
      isCombust: planet.isCombust,
      isRetrograde: planet.isRetrograde,
      exchange: exchange ? exchange.name : undefined,
      incoming: getBhavaDetails(chart, details.rasiIndex).aspects,
      lordships: [...details.ruled].sort((a, b) => a.bhava - b.bhava).map(({ bhava }) => ({
        bhava,
        group: LORDSHIP_BY_BHAVA[bhava - 1],
      })),
    };
  }

  const planets = new Map([...roles].map(([name, planetRoles]) => [name, {
    name,
    roles: planetRoles,
    nature: natureOf(name, chart),
    strength: getPlanetStrength(name),
  }]));
  const lords = [...new Set(houses.map(({ lordName }) => lordName))];

  const houseObservations = houses.map((house) => {
    const influences = [...new Set([
      ...house.occupants.map(({ name }) => name),
      ...house.aspects.map(({ planet }) => planet),
    ])];
    const natures = influences.map((name) => natureOf(name, chart));
    return {
      bhava: house.bhava,
      benefics: influences.filter((_, index) => natures[index] === "benefic"),
      malefics: influences.filter((_, index) => natures[index] === "malefic"),
      conditional: influences.filter((_, index) => !["benefic", "malefic"].includes(natures[index])),
    };
  });

  const lordConnections = lords.flatMap((lord) => {
    const from = planets.get(lord)?.strength;
    return karakas.flatMap((karaka) => {
      const to = planets.get(karaka)?.strength;
      if (from && lord === karaka) return [{ lord, karaka, relation: "Same planet in both roles" }];
      const relations: string[] = [];
      if (!from || !to) relations.push("Placement unavailable");
      else {
        if (from.rasiIndex === to.rasiIndex) relations.push("Share a Rashi");
        if (from.exchange === karaka) relations.push("Exchange signs");
        const outgoing = from.aspects?.find(({ rasiIndex }) => rasiIndex === to.rasiIndex);
        const incoming = to.aspects?.find(({ rasiIndex }) => rasiIndex === from.rasiIndex);
        if (outgoing) relations.push(`Lord casts aspect ${outgoing.number} to Karaka`);
        if (incoming) relations.push(`Karaka casts aspect ${incoming.number} to lord`);
      }
      return relations.map((relation) => ({ lord, karaka, relation }));
    });
  });

  return { houses, karakas, lords, planets, houseObservations, lordConnections };
}
