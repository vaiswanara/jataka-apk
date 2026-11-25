import { RASHI_NAMES, type DetailedPlanetPosition, type RashiChartPosition } from "./jataka";

type ExplorerPosition = RashiChartPosition &
  Partial<Pick<DetailedPlanetPosition, "degMin" | "nakshatraName" | "pada" | "dignity">>;

export interface ExplorerChart {
  ascendant: RashiChartPosition;
  planets: ExplorerPosition[];
  d1RasiMap: Record<number, RashiChartPosition[]>;
}

export function bhavaFromLagna(rasiIndex: number, lagnaRasiIndex: number): number {
  return (rasiIndex - lagnaRasiIndex + 12) % 12 + 1;
}

// Full aspects: the seventh and the special aspects documented by Drik Bala.
// The transit rules also use these whole-sign offsets for Jupiter and Saturn.
// Rahu and Ketu use the default 7th whole-sign aspect.
const FULL_ASPECTS: Readonly<Record<string, readonly number[]>> = {
  Sun: [7],
  Moon: [7],
  Mars: [4, 7, 8],
  Mercury: [7],
  Jupiter: [5, 7, 9],
  Venus: [7],
  Saturn: [3, 7, 10],
  Rahu: [7],
  Ketu: [7],
};

export function getFullGrahaAspects(name: string): readonly number[] | undefined {
  return FULL_ASPECTS[name];
}

export function getBhavaDetails(
  chart: ExplorerChart,
  rasiIndex: number,
) {
  const lagna = chart.ascendant.rasiIndex;
  const lordName = RASHI_NAMES[rasiIndex].lord;
  const lord = chart.planets.find((planet) => planet.name === lordName);
  const aspects = chart.planets.flatMap((planet) => {
    const number = bhavaFromLagna(rasiIndex, planet.rasiIndex);
    return getFullGrahaAspects(planet.name)?.includes(number) ? [{ planet: planet.name, number }] : [];
  });

  return {
    bhava: bhavaFromLagna(rasiIndex, lagna),
    lordName,
    lordRasiIndex: lord?.rasiIndex,
    lordBhava: lord && bhavaFromLagna(lord.rasiIndex, lagna),
    occupants: (chart.d1RasiMap[rasiIndex] ?? []).filter((planet) => planet.name !== "Lagna"),
    aspects,
  };
}

export function getGrahaDetails(chart: ExplorerChart, planet: RashiChartPosition) {
  const lagna = chart.ascendant.rasiIndex;
  const placement = (rasiIndex: number) => ({ rasiIndex, bhava: bhavaFromLagna(rasiIndex, lagna) });

  return {
    ...placement(planet.rasiIndex),
    sameRashi: (chart.d1RasiMap[planet.rasiIndex] ?? []).filter(
      (occupant) => occupant.name !== "Lagna" && occupant.name !== planet.name,
    ),
    ruled: RASHI_NAMES.flatMap((rashi, index) => rashi.lord === planet.name ? [placement(index)] : []),
    aspects: getFullGrahaAspects(planet.name)?.map((number) => ({
      number,
      ...placement((planet.rasiIndex + number - 1) % 12),
    })),
  };
}
