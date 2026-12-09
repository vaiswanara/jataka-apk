import {
  RASHI_NAMES,
  type DetailedPlanetPosition,
  type JatakaCalculationResult,
} from "./jataka";
import { RASHI_LORDS } from "./sunriseBhavaRules";
import type { FinderCustomRule } from "./sunriseCustomRules";
import { formatPlanetName, type NamingLanguageMode } from "./settings";

const ALL_PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"] as const;
const BENEFICS = ["Jupiter", "Venus", "Mercury"];
const MALEFICS = ["Sun", "Mars", "Saturn", "Rahu", "Ketu"];

function houseLord(houseNum: number, ascRasi: number): string {
  const signIdx = (ascRasi + houseNum - 1) % 12;
  return RASHI_LORDS[signIdx];
}

/**
 * Create a simulated JatakaCalculationResult with temporary What-If Rashi overrides
 * for Lagna or any planet without mutating the original chart.
 */
export function buildWhatIfChart(
  chart: JatakaCalculationResult,
  overrides: Record<string, number>,
): JatakaCalculationResult {
  const keys = Object.keys(overrides);
  if (keys.length === 0) return chart;

  const lagnaOverride = overrides.Lagna;
  const ascendant: DetailedPlanetPosition =
    lagnaOverride !== undefined
      ? {
          ...chart.ascendant,
          rasiIndex: lagnaOverride,
          rasiName: RASHI_NAMES[lagnaOverride]?.english ?? chart.ascendant.rasiName,
          fullLongitude: lagnaOverride * 30 + (chart.ascendant.degInRasi ?? 15),
        }
      : chart.ascendant;

  const planets: DetailedPlanetPosition[] = chart.planets.map((p) => {
    const ov = overrides[p.name];
    if (ov === undefined) return p;
    return {
      ...p,
      rasiIndex: ov,
      rasiName: RASHI_NAMES[ov]?.english ?? p.rasiName,
      fullLongitude: ov * 30 + (p.degInRasi ?? 15),
    };
  });

  const d1RasiMap: Record<number, DetailedPlanetPosition[]> = {};
  for (let i = 0; i < 12; i++) d1RasiMap[i] = [];
  d1RasiMap[ascendant.rasiIndex].push(ascendant);
  for (const p of planets) {
    d1RasiMap[p.rasiIndex].push(p);
  }

  const moonPosition = planets.find((p) => p.name === "Moon") ?? chart.moonPosition;

  return {
    ...chart,
    ascendant,
    planets,
    d1RasiMap,
    moonPosition,
  };
}

/**
 * Extract the planets and D1 Rashi indices involved in a Jataka Analyzer card
 * so clicking the card highlights them on the Kundali chart.
 */
export function extractCardVisualHighlights(
  itemId: string,
  customRules: FinderCustomRule[],
  chart: JatakaCalculationResult,
): { planets: Set<string>; rasis: Set<number> } {
  const planets = new Set<string>();
  const rasis = new Set<number>();
  const ascRasi = chart.ascendant.rasiIndex;
  const moonRasi = chart.moonPosition.rasiIndex;

  const addPlanet = (name: string) => {
    if (name === "Benefics") {
      BENEFICS.forEach((b) => planets.add(b));
    } else if (name === "Malefics") {
      MALEFICS.forEach((m) => planets.add(m));
    } else if (ALL_PLANETS.includes(name as (typeof ALL_PLANETS)[number])) {
      planets.add(name);
    } else if (name === "Lagna") {
      planets.add("Lagna");
      rasis.add(ascRasi);
    }
  };

  const addLord = (h: number) => {
    if (h >= 1 && h <= 12) {
      planets.add(houseLord(h, ascRasi));
    }
  };

  const addHouse = (h: number, anchorRasi = ascRasi) => {
    if (h >= 1 && h <= 12) {
      rasis.add((anchorRasi + h - 1) % 12);
    }
  };

  if (itemId.startsWith("custom-")) {
    const ruleId = itemId.slice("custom-".length);
    const rule = customRules.find((r) => r.id === ruleId);
    if (rule) {
      for (const group of rule.groups) {
        for (const cl of group.clauses) {
          const f = cl.field;
          const v = cl.value;

          if (f.startsWith("bhava:")) {
            const parts = f.split(":");
            const kind = parts[1];
            const target = parts[2];
            if (kind === "placement" || kind === "aspect" || kind === "conjunction" || kind === "rashi") {
              addPlanet(target);
            } else if (kind === "lord_placement" || kind === "lord_aspect" || kind === "lord_conjunction" || kind === "lord_rashi") {
              addLord(Number(target));
            }
            if (typeof v === "number") {
              if (kind === "rashi" || kind === "lord_rashi") {
                rasis.add((v - 1 + 12) % 12);
              } else {
                addHouse(v);
              }
            }
            continue;
          }

          if (f.startsWith("xchart:")) {
            const [, , , op, subj] = f.split(":");
            if (/^L\d+$/.test(subj)) addLord(Number(subj.slice(1)));
            else addPlanet(subj);

            if (op.startsWith("from-")) {
              const anchor = op.slice("from-".length);
              let anchorRasi = ascRasi;
              if (anchor === "ch") {
                planets.add("Moon");
                anchorRasi = moonRasi;
              } else if (anchor === "lagna") {
                planets.add("Lagna");
                anchorRasi = ascRasi;
              } else if (/^H\d+$/.test(anchor)) {
                const ah = Number(anchor.slice(1));
                anchorRasi = (ascRasi + ah - 1) % 12;
                rasis.add(anchorRasi);
              } else if (/^L\d+$/.test(anchor)) {
                const lName = houseLord(Number(anchor.slice(1)), ascRasi);
                planets.add(lName);
                const lp = chart.planets.find((p) => p.name === lName);
                if (lp) anchorRasi = lp.rasiIndex;
              } else {
                addPlanet(anchor);
                const ap = chart.planets.find((p) => p.name === anchor);
                if (ap) anchorRasi = ap.rasiIndex;
              }
              if (typeof v === "number") addHouse(v, anchorRasi);
            } else if (typeof v === "number") {
              if (op.endsWith("-lord")) addLord(v);
              else addHouse(v);
            } else if (typeof v === "string") {
              addPlanet(v);
            }
            continue;
          }

          if (f.startsWith("classical:")) {
            const parts = f.split(":");
            const last = parts[parts.length - 1];
            if (ALL_PLANETS.includes(last as (typeof ALL_PLANETS)[number])) addPlanet(last);
            else if (/^\d+$/.test(last)) addLord(Number(last));
            else if (/^L\d+$/.test(last)) addLord(Number(last.slice(1)));

            if (f.startsWith("classical:chandra:")) {
              planets.add("Moon");
              if (typeof v === "number") addHouse(v, moonRasi);
            } else if (f === "classical:lagna:rashi" && typeof v === "number") {
              planets.add("Lagna");
              rasis.add((v - 1 + 12) % 12);
            } else if (f.startsWith("classical:lagna:")) {
              planets.add("Lagna");
              rasis.add(ascRasi);
            } else if (typeof v === "string") {
              addPlanet(v);
            } else if (typeof v === "number" && (f.includes("lord") || f.startsWith("classical:parivartana:"))) {
              if (f.includes("house")) addHouse(v);
              else addLord(v);
            } else if (typeof v === "number" && f.includes("house")) {
              addHouse(v);
            }
          }
        }
      }
    }
  } else if (itemId.startsWith("bhava-")) {
    const key = itemId.slice("bhava-".length);
    const [kind, target] = key.split(":");
    if (kind === "placement" || kind === "aspect" || kind === "conjunction" || kind === "rashi") {
      addPlanet(target);
    } else if (kind === "lord_placement" || kind === "lord_aspect" || kind === "lord_conjunction" || kind === "lord_rashi") {
      addLord(Number(target));
    }
  }

  // Also include the rasis of highlighted planets so both planet chips and their houses glow clearly
  for (const pName of planets) {
    if (pName === "Lagna") {
      rasis.add(ascRasi);
    } else {
      const p = chart.planets.find((row) => row.name === pName);
      if (p) rasis.add(p.rasiIndex);
    }
  }

  return { planets, rasis };
}

function isTransitRule(itemId: string, customRules: FinderCustomRule[]): boolean {
  if (!itemId.startsWith("custom-")) return false;
  const ruleId = itemId.slice("custom-".length);
  const rule = customRules.find((r) => r.id === ruleId);
  if (!rule) return false;
  return rule.groups.some((g) =>
    g.clauses.some(
      (cl) =>
        (cl.chart && cl.chart.startsWith("T"))
        || cl.field.startsWith("xchart:T")
        || cl.field.startsWith("classical:transit:")
        || cl.field.startsWith("classical:from-tr")
        || cl.field.startsWith("classical:from-tl"),
    ),
  );
}

/**
 * Format practical Dasha timing badges (Age 12–60, Current or Next MD / AD / PD)
 * for the planets involved in a Yoga / Condition card (skipped for Transit/Gochara cards).
 */
export function getCardDashaTimingText(
  itemId: string,
  customRules: FinderCustomRule[],
  chart: JatakaCalculationResult,
  planetNaming: NamingLanguageMode,
  analysisDate: Date = new Date(),
): string | null {
  if (isTransitRule(itemId, customRules)) return null;

  const { planets } = extractCardVisualHighlights(itemId, customRules, chart);
  const dashaLords = [...planets].filter((p) => ALL_PLANETS.includes(p as (typeof ALL_PLANETS)[number]));
  if (dashaLords.length === 0 || !chart.mahadashas?.length) return null;

  const birthMs = chart.birthTimeUtc.getTime();
  const age12Ms = birthMs + 12 * 365.25 * 86400_000;
  const age60Ms = birthMs + 60 * 365.25 * 86400_000;
  const refMs = analysisDate.getTime();
  const windowStartMs = Math.max(refMs, age12Ms);

  const fmtMonthYear = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", year: "numeric" });

  const findBestForPlanet = (lord: string): { text: string; isActive: boolean; sortMs: number } | null => {
    const pName = formatPlanetName(lord, planetNaming);

    // 1. Check currently active MD / AD / PD at analysisDate
    for (const md of chart.mahadashas) {
      const mdStart = md.startDate.getTime();
      const mdEnd = md.endDate.getTime();
      if (refMs >= mdStart && refMs <= mdEnd) {
        if (md.lord === lord) {
          return {
            text: `MD: ${pName} (${md.startDate.getFullYear()}–${md.endDate.getFullYear()} • Active)`,
            isActive: true,
            sortMs: mdStart,
          };
        }
        for (const ad of md.antardashas ?? []) {
          const adStart = ad.startDate.getTime();
          const adEnd = ad.endDate.getTime();
          if (refMs >= adStart && refMs <= adEnd) {
            if (ad.lord === lord) {
              return {
                text: `AD: ${formatPlanetName(md.lord, planetNaming)}–${pName} (${ad.startDate.getFullYear()}–${ad.endDate.getFullYear()} • Active)`,
                isActive: true,
                sortMs: adStart,
              };
            }
            for (const pd of ad.pratyantardashas ?? []) {
              const pdStart = pd.startDate.getTime();
              const pdEnd = pd.endDate.getTime();
              if (refMs >= pdStart && refMs <= pdEnd && pd.lord === lord) {
                return {
                  text: `PD: ${formatPlanetName(md.lord, planetNaming)}–${formatPlanetName(ad.lord, planetNaming)}–${pName} (${fmtMonthYear(pd.startDate)}–${fmtMonthYear(pd.endDate)} • Active)`,
                  isActive: true,
                  sortMs: pdStart,
                };
              }
            }
          }
        }
      }
    }

    // 2. Next Mahadasha within Age 12–60
    for (const md of chart.mahadashas) {
      const mdStart = md.startDate.getTime();
      const mdEnd = md.endDate.getTime();
      if (md.lord === lord && mdEnd >= windowStartMs && mdStart <= age60Ms) {
        return {
          text: `MD: ${pName} (${md.startDate.getFullYear()}–${md.endDate.getFullYear()})`,
          isActive: false,
          sortMs: mdStart,
        };
      }
    }

    // 3. Next Antardasha within Age 12–60
    for (const md of chart.mahadashas) {
      if (md.endDate.getTime() < windowStartMs || md.startDate.getTime() > age60Ms) continue;
      for (const ad of md.antardashas ?? []) {
        const adStart = ad.startDate.getTime();
        const adEnd = ad.endDate.getTime();
        if (ad.lord === lord && adEnd >= windowStartMs && adStart <= age60Ms) {
          return {
            text: `AD: ${formatPlanetName(md.lord, planetNaming)}–${pName} (${ad.startDate.getFullYear()}–${ad.endDate.getFullYear()})`,
            isActive: false,
            sortMs: adStart,
          };
        }
      }
    }

    // 4. Next Pratyantardasha within Age 12–60
    for (const md of chart.mahadashas) {
      if (md.endDate.getTime() < windowStartMs || md.startDate.getTime() > age60Ms) continue;
      for (const ad of md.antardashas ?? []) {
        if (ad.endDate.getTime() < windowStartMs || ad.startDate.getTime() > age60Ms) continue;
        for (const pd of ad.pratyantardashas ?? []) {
          const pdStart = pd.startDate.getTime();
          const pdEnd = pd.endDate.getTime();
          if (pd.lord === lord && pdEnd >= windowStartMs && pdStart <= age60Ms) {
            return {
              text: `PD: ${formatPlanetName(md.lord, planetNaming)}–${formatPlanetName(ad.lord, planetNaming)}–${pName} (${fmtMonthYear(pd.startDate)}–${fmtMonthYear(pd.endDate)})`,
              isActive: false,
              sortMs: pdStart,
            };
          }
        }
      }
    }

    return null;
  };

  const results = dashaLords
    .map((lord) => findBestForPlanet(lord))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  if (results.length === 0) return null;

  results.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return a.sortMs - b.sortMs;
  });

  return results.slice(0, 2).map((r) => r.text).join(" • ");
}
