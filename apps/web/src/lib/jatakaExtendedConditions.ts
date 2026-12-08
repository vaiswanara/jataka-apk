import type { PlanetRow } from "../engine/panchangam";
import { bhavaFromLagna, getFullGrahaAspects } from "./bhavaExplorer";
import { BIRTH_DOSHA_FILTERS } from "./birthSearchConditions";
import { evaluateBirthRules } from "./birthTimeSearch";
import { isPapaKartari, isShubhaKartari } from "./doshas";
import { calculateTransitTableData, type PlanetId } from "./gochara";
import type { JatakaCalculationResult, TransitCalculationResult } from "./jataka";
import { formatPlanetName, formatRashiName, type NamingLanguageMode } from "./settings";
import { DEBILITATION_SIGNS, RASHI_LORDS, getHouseLord } from "./sunriseBhavaRules";

export interface ExtendedConditionItem {
  id: string;
  category: "special" | "varga" | "strength" | "transit" | "dasha";
  categoryLabel: string;
  title: string;
  detail: string;
  status: "pass" | "fail";
}

export const EXTENDED_CONDITION_GROUPS = [
  {
    title: "Special Conditions & Yogas",
    category: "special" as const,
    conditions: [
      ...BIRTH_DOSHA_FILTERS,
      { key: "vargottamaLagna", label: "Vargottama Lagna (D1 & D9 same sign)" },
      { key: "shubhaKartariLagna", label: "Shubha Kartari Lagna" },
      { key: "noPapaKartariLagna", label: "No Papa Kartari on Lagna" },
      { key: "gajakesariYoga", label: "Gajakesari Yoga (Guru in Kendra from Chandra)" },
      { key: "budhadityaYoga", label: "Budhaditya Yoga (Surya + Budha)" },
      { key: "panchaMahapurusha", label: "Pancha Mahapurusha Yoga" },
      { key: "noKemadruma", label: "No Kemadruma Yoga" },
      { key: "neechaBhanga", label: "Neecha Bhanga Rajayoga (if debilitated)" },
      { key: "noGrahaYuddha", label: "No Graha Yuddha (Planetary War)" },
    ],
  },
  {
    title: "Divisional Charts (D9 Navamsha)",
    category: "varga" as const,
    conditions: [
      { key: "d9BeneficsKendra", label: "Benefics (Guru/Sukra) in D9 Kendra" },
      { key: "d9LagnaLordKendraTrikona", label: "D1 Lagna Lord in D9 Kendra/Trikona" },
      { key: "d9MoonKendraTrikona", label: "Chandra in D9 Kendra/Trikona" },
      { key: "pushkaraNavamshaLagna", label: "Lagna in Pushkara Navamsha" },
      { key: "pushkaraNavamshaBenefics", label: "Guru or Sukra in Pushkara Navamsha" },
    ],
  },
  {
    title: "Shadbala",
    category: "strength" as const,
    conditions: [
      { key: "shadbalaLagnaLord", label: "Lagna Lord Shadbala >= 100%" },
    ],
  },
  {
    title: "Transit (Gochara)",
    category: "transit" as const,
    conditions: [
      { key: "transitGuruFavorable", label: "Transit Guru Shubha (from Janma Rashi)" },
      { key: "transitShaniFavorable", label: "Transit Shani Shubha (from Janma Rashi)" },
      { key: "noSadeSati", label: "No Sade Sati" },
      { key: "noAshtamaShani", label: "No Ashtama Shani" },
      { key: "doubleTransitLagna", label: "Double Transit on Lagna (Guru & Shani)" },
      { key: "doubleTransit10th", label: "Double Transit on 10th House" },
      { key: "doubleTransit7th", label: "Double Transit on 7th House" },
    ],
  },
  {
    title: "Vimshottari Dasha",
    category: "dasha" as const,
    conditions: [
      { key: "mdLordKendraTrikona", label: "Mahadasha Lord in Kendra/Trikona" },
      { key: "adLordKendraTrikona", label: "Antardasha Lord in Kendra/Trikona" },
      { key: "mdLordNotDusthana", label: "Mahadasha Lord not in 6, 8, 12" },
      { key: "adLordNotDusthana", label: "Antardasha Lord not in 6, 8, 12" },
      { key: "mdBenefic", label: "Mahadasha Lord is Natural Benefic" },
      { key: "mdAdMutualKendraTrikona", label: "MD & AD Lords in Kendra/Trikona mutually" },
    ],
  },
] as const;

export type ExtendedConditionKey =
  (typeof EXTENDED_CONDITION_GROUPS)[number]["conditions"][number]["key"]
  | "savLagna28"
  | "sav10th28"
  | "sav11th28"
  | "bavLagnaLord4"
  | "bavGuru4"
  | "bavMoon4"
  | "bavDebilitated4"
  | "savKendraGtDusthana"
  | "savTrikonaGtDusthana"
  | "sav1Gt6"
  | "sav11Gt12";

export type ResultCardPolarity = "favourable" | "challenging" | "neutral";

export type ExtendedConditionFlags = Partial<Record<ExtendedConditionKey, boolean>> & {
  savHouses?: number[];
  savMinBindus?: number;
  bavPlanets?: string[];
  bavMinBindus?: number;
  customRuleIds?: string[];
  resultOrder?: string[];
  resultHeaders?: { id: string; title: string; level?: 1 | 2 | 3 | 4; reference?: string }[];
  resultCardMeta?: Record<string, { customTitle?: string; reference?: string; explanation?: string; polarity?: ResultCardPolarity }>;
};

export const ASHTAKAVARGA_BAV_PLANETS = [
  "Sun",
  "Moon",
  "Mars",
  "Mercury",
  "Jupiter",
  "Venus",
  "Saturn",
] as const;

const KENDRA_HOUSES = new Set([1, 4, 7, 10]);
const KENDRA_TRIKONA_HOUSES = new Set([1, 4, 5, 7, 9, 10]);
const DUSTHANA_HOUSES = new Set([6, 8, 12]);
const NATURAL_BENEFICS = new Set(["Moon", "Mercury", "Jupiter", "Venus"]);

const OWN_OR_EXALTED_SIGNS: Readonly<Record<string, readonly number[]>> = {
  Mars: [0, 7, 9],     // Mesha, Vrischika, Makara
  Mercury: [2, 5],     // Mithuna, Kanya
  Jupiter: [3, 8, 11], // Karkataka, Dhanu, Meena
  Venus: [1, 6, 11],   // Vrishabha, Tula, Meena
  Saturn: [6, 9, 10],  // Tula, Makara, Kumbha
};

const PUSHKARA_NAVAMSHA_INDEXES: Readonly<Record<number, readonly [number, number]>> = {
  0: [7, 9], // Fire (Mesha, Simha, Dhanu)
  1: [3, 5], // Earth (Vrishabha, Kanya, Makara)
  2: [6, 8], // Air (Mithuna, Tula, Kumbha)
  3: [1, 3], // Water (Karkataka, Vrischika, Meena)
};

export function isPushkaraNavamsha(rasiIndex: number, degInRasi: number): boolean {
  const navIdx = Math.min(9, Math.max(1, Math.floor(degInRasi / (30 / 9)) + 1));
  const element = ((rasiIndex % 4) + 4) % 4;
  return PUSHKARA_NAVAMSHA_INDEXES[element].includes(navIdx);
}

export function findDashaAtDate(chart: JatakaCalculationResult, targetDate: Date) {
  const targetMs = targetDate.getTime();
  for (const md of chart.mahadashas) {
    if (targetMs >= md.startDate.getTime() && targetMs <= md.endDate.getTime()) {
      const ad = md.antardashas.find(
        (a) => targetMs >= a.startDate.getTime() && targetMs <= a.endDate.getTime(),
      );
      const pd = ad?.pratyantardashas.find(
        (p) => targetMs >= p.startDate.getTime() && targetMs <= p.endDate.getTime(),
      );
      return {
        mahadasha: md.lord,
        antardasha: ad?.lord ?? chart.currentDasha.antardasha,
        pratyantardasha: pd?.lord ?? chart.currentDasha.pratyantardasha,
      };
    }
  }
  return {
    mahadasha: chart.currentDasha.mahadasha,
    antardasha: chart.currentDasha.antardasha,
    pratyantardasha: chart.currentDasha.pratyantardasha,
  };
}

export function evaluateExtendedConditions(params: {
  chart: JatakaCalculationResult;
  transitChart?: TransitCalculationResult | null;
  targetDate: Date;
  flags: ExtendedConditionFlags;
  planetNaming?: NamingLanguageMode;
  rashiNaming?: NamingLanguageMode;
}): ExtendedConditionItem[] {
  const { chart, transitChart, targetDate, flags, planetNaming, rashiNaming } = params;
  const items: ExtendedConditionItem[] = [];
  const lagnaRasi = chart.ascendant.rasiIndex;
  const moonRasi = chart.moonPosition.rasiIndex;
  const planetByName = new Map(chart.planets.map((p) => [p.name, p]));
  const pName = (name: string) => formatPlanetName(name, planetNaming);
  const rName = (idx: number) => formatRashiName(idx, rashiNaming);

  const planetRows: PlanetRow[] = chart.planets.map((p, index) => ({
    id: index,
    name: p.name,
    longitude: p.fullLongitude,
    latitude: 0,
    distance: 1,
    speed: p.speed ?? 0,
    isRetrograde: p.isRetrograde,
    isCombust: p.isCombust,
    dignity: p.dignity ?? "",
  }));

  // --------------------------------------------------------------------------
  // 1. Special Conditions & Classical Yogas
  // --------------------------------------------------------------------------
  if (flags.balarishta || flags.nakshatraPadaDosha) {
    const birthRules = evaluateBirthRules(planetRows, lagnaRasi);
    if (flags.balarishta) {
      const passed = birthRules.balarishta.length === 0;
      const details = birthRules.balarishta.map((name) => {
        const p = planetByName.get(name);
        const house = p ? bhavaFromLagna(p.rasiIndex, lagnaRasi) : "?";
        return `${pName(name)} (House ${house})`;
      });
      items.push({
        id: "special-balarishta",
        category: "special",
        categoryLabel: "Special Conditions",
        title: "No Balarishta",
        detail: passed ? "No Balarishta planetary placements found." : `Balarishta present: ${details.join(", ")}.`,
        status: passed ? "pass" : "fail",
      });
    }
    if (flags.nakshatraPadaDosha) {
      const passed = birthRules.padaDosha === "None";
      items.push({
        id: "special-nakshatra-pada-dosha",
        category: "special",
        categoryLabel: "Special Conditions",
        title: "No Nakshatra Pada Dosha",
        detail: passed
          ? `${birthRules.nakshatra} (Pada ${birthRules.pada}): No Nakshatra Pada Dosha.`
          : `${birthRules.nakshatra} (Pada ${birthRules.pada}): ${birthRules.padaDosha}.`,
        status: passed ? "pass" : "fail",
      });
    }
  }

  if (flags.vargottamaLagna) {
    const d9Lagna = chart.ascendant.navamshaRasiIndex;
    const passed = lagnaRasi === d9Lagna;
    items.push({
      id: "special-vargottama-lagna",
      category: "special",
      categoryLabel: "Special Conditions",
      title: "Vargottama Lagna (D1 & D9 same sign)",
      detail: `D1 Lagna: ${rName(lagnaRasi)}, D9 Lagna: ${rName(d9Lagna)}.`,
      status: passed ? "pass" : "fail",
    });
  }

  if (flags.shubhaKartariLagna) {
    const sk = isShubhaKartari(planetRows, lagnaRasi);
    items.push({
      id: "special-shubha-kartari-lagna",
      category: "special",
      categoryLabel: "Special Conditions",
      title: "Shubha Kartari Lagna",
      detail: sk.isKartari
        ? `Benefics in 2nd (${sk.beneficsIn2.map(pName).join(", ")}) and 12th (${sk.beneficsIn12.map(pName).join(", ")}).`
        : "Lagna is not hemmed by benefics in 2nd and 12th.",
      status: sk.isKartari ? "pass" : "fail",
    });
  }

  if (flags.noPapaKartariLagna) {
    const pk = isPapaKartari(planetRows, lagnaRasi);
    items.push({
      id: "special-no-papa-kartari-lagna",
      category: "special",
      categoryLabel: "Special Conditions",
      title: "No Papa Kartari on Lagna",
      detail: !pk.isKartari
        ? "Lagna is free from Papa Kartari."
        : `Malefics in 2nd (${pk.maleficsIn2.map(pName).join(", ")}) and 12th (${pk.maleficsIn12.map(pName).join(", ")}).`,
      status: !pk.isKartari ? "pass" : "fail",
    });
  }

  if (flags.gajakesariYoga) {
    const jup = planetByName.get("Jupiter");
    const houseFromMoon = jup ? bhavaFromLagna(jup.rasiIndex, moonRasi) : 0;
    const passed = KENDRA_HOUSES.has(houseFromMoon);
    items.push({
      id: "special-gajakesari",
      category: "special",
      categoryLabel: "Classical Yoga",
      title: "Gajakesari Yoga",
      detail: jup
        ? `${pName("Jupiter")} is in House ${houseFromMoon} from ${pName("Moon")}.`
        : "Jupiter position unavailable.",
      status: passed ? "pass" : "fail",
    });
  }

  if (flags.budhadityaYoga) {
    const sun = planetByName.get("Sun");
    const mer = planetByName.get("Mercury");
    const passed = Boolean(sun && mer && sun.rasiIndex === mer.rasiIndex);
    items.push({
      id: "special-budhaditya",
      category: "special",
      categoryLabel: "Classical Yoga",
      title: "Budhaditya Yoga",
      detail: sun && mer
        ? `${pName("Sun")} in ${rName(sun.rasiIndex)}, ${pName("Mercury")} in ${rName(mer.rasiIndex)}.`
        : "Sun/Mercury positions unavailable.",
      status: passed ? "pass" : "fail",
    });
  }

  if (flags.panchaMahapurusha) {
    const formed = Object.entries(OWN_OR_EXALTED_SIGNS).flatMap(([name, signs]) => {
      const p = planetByName.get(name);
      if (!p) return [];
      const h = bhavaFromLagna(p.rasiIndex, lagnaRasi);
      return KENDRA_HOUSES.has(h) && signs.includes(p.rasiIndex) ? [`${pName(name)} (H${h}, ${rName(p.rasiIndex)})`] : [];
    });
    const passed = formed.length > 0;
    items.push({
      id: "special-pancha-mahapurusha",
      category: "special",
      categoryLabel: "Classical Yoga",
      title: "Pancha Mahapurusha Yoga",
      detail: passed ? `Formed by: ${formed.join(", ")}.` : "No planet in own/exalted sign in Kendra.",
      status: passed ? "pass" : "fail",
    });
  }

  if (flags.noKemadruma) {
    const prevSign = (moonRasi + 11) % 12;
    const nextSign = (moonRasi + 1) % 12;
    const nonLuminaries = chart.planets.filter((p) => !["Sun", "Moon", "Rahu", "Ketu"].includes(p.name));
    const flanking = nonLuminaries.filter((p) => p.rasiIndex === prevSign || p.rasiIndex === nextSign);
    const inKendraFromLagna = nonLuminaries.filter((p) => KENDRA_HOUSES.has(bhavaFromLagna(p.rasiIndex, lagnaRasi)));
    const passed = flanking.length > 0 || inKendraFromLagna.length > 0;
    items.push({
      id: "special-no-kemadruma",
      category: "special",
      categoryLabel: "Classical Yoga",
      title: "No Kemadruma Yoga",
      detail: passed
        ? flanking.length > 0
          ? `Supported by ${flanking.map((p) => pName(p.name)).join(", ")} in 2nd/12th from ${pName("Moon")}.`
          : `Cancelled by ${inKendraFromLagna.map((p) => pName(p.name)).join(", ")} in Kendra.`
        : `No planets in 2nd/12th from ${pName("Moon")} or in Kendra.`,
      status: passed ? "pass" : "fail",
    });
  }

  if (flags.neechaBhanga) {
    // 0-based exaltation lord of each debilitation sign (0..11)
    const EXALTATION_LORDS_BY_SIGN: Readonly<Record<number, string>> = {
      0: "Sun",      // Mesha: Sun exalted
      1: "Moon",     // Vrishabha: Moon exalted
      3: "Jupiter",  // Karkataka: Jupiter exalted
      5: "Mercury",  // Kanya: Mercury exalted
      6: "Saturn",   // Tula: Saturn exalted
      9: "Mars",     // Makara: Mars exalted
      11: "Venus",   // Meena: Venus exalted
    };
    const EXALTED_SIGNS_BY_PLANET: Readonly<Record<string, number>> = {
      Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6,
    };

    const debilitated = chart.planets.filter((p) => DEBILITATION_SIGNS[p.name] === p.rasiIndex + 1);
    if (debilitated.length === 0) {
      items.push({
        id: "special-neecha-bhanga",
        category: "special",
        categoryLabel: "Classical Yoga",
        title: "Neecha Bhanga Rajayoga",
        detail: "No debilitated planet in D1 chart.",
        status: "pass",
      });
    } else {
      const results = debilitated.map((deb) => {
        const debSign = deb.rasiIndex;
        const debLordName = RASHI_LORDS[debSign];
        const debLord = planetByName.get(debLordName);
        const exLordName = EXALTATION_LORDS_BY_SIGN[debSign];
        const exLord = exLordName ? planetByName.get(exLordName) : undefined;

        const inKendraFromLagnaOrMoon = (p?: typeof deb) =>
          Boolean(p && (KENDRA_HOUSES.has(bhavaFromLagna(p.rasiIndex, lagnaRasi)) || KENDRA_HOUSES.has(bhavaFromLagna(p.rasiIndex, moonRasi))));

        const debLordAspectsDeb = (() => {
          if (!debLord) return false;
          const h = bhavaFromLagna(debLord.rasiIndex, lagnaRasi);
          const debH = bhavaFromLagna(debSign, lagnaRasi);
          return (getFullGrahaAspects(debLord.name) ?? []).some((off) => ((h + off - 2) % 12) + 1 === debH);
        })();

        const exaltedInD9 = deb.navamshaRasiIndex === EXALTED_SIGNS_BY_PLANET[deb.name];
        const cancelled =
          inKendraFromLagnaOrMoon(debLord) ||
          inKendraFromLagnaOrMoon(exLord) ||
          debLordAspectsDeb ||
          exaltedInD9;

        const reason = inKendraFromLagnaOrMoon(debLord)
          ? `${pName(debLordName)} in Kendra`
          : inKendraFromLagnaOrMoon(exLord)
            ? `${pName(exLordName!)} in Kendra`
            : debLordAspectsDeb
              ? `Aspected by ${pName(debLordName)}`
              : exaltedInD9
                ? "Exalted in D9"
                : "No cancellation";

        return { ok: cancelled, text: `${pName(deb.name)} (${rName(debSign)}): ${reason}` };
      });
      const allCancelled = results.every((r) => r.ok);
      items.push({
        id: "special-neecha-bhanga",
        category: "special",
        categoryLabel: "Classical Yoga",
        title: "Neecha Bhanga Rajayoga",
        detail: results.map((r) => r.text).join("; "),
        status: allCancelled ? "pass" : "fail",
      });
    }
  }

  if (flags.noGrahaYuddha) {
    const taraGrahas = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"]
      .map((name) => planetByName.get(name))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const wars: string[] = [];
    for (let i = 0; i < taraGrahas.length; i++) {
      for (let j = i + 1; j < taraGrahas.length; j++) {
        const a = taraGrahas[i];
        const b = taraGrahas[j];
        const rawDiff = Math.abs(a.fullLongitude - b.fullLongitude) % 360;
        const diff = rawDiff > 180 ? 360 - rawDiff : rawDiff;
        if (diff <= 1) {
          wars.push(`${pName(a.name)} & ${pName(b.name)} (${diff.toFixed(2)}° in ${rName(a.rasiIndex)})`);
        }
      }
    }
    const passed = wars.length === 0;
    items.push({
      id: "special-no-graha-yuddha",
      category: "special",
      categoryLabel: "Special Conditions",
      title: "No Graha Yuddha (Planetary War)",
      detail: passed
        ? "No Tara Grahas within 1° planetary war."
        : `Planetary war: ${wars.join("; ")}.`,
      status: passed ? "pass" : "fail",
    });
  }

  // --------------------------------------------------------------------------
  // 2. Divisional Charts (D9 Navamsha)
  // --------------------------------------------------------------------------
  const d9Lagna = chart.ascendant.navamshaRasiIndex;
  if (flags.d9BeneficsKendra) {
    const jup = planetByName.get("Jupiter");
    const ven = planetByName.get("Venus");
    const jH = jup ? bhavaFromLagna(jup.navamshaRasiIndex, d9Lagna) : 0;
    const vH = ven ? bhavaFromLagna(ven.navamshaRasiIndex, d9Lagna) : 0;
    const passed = KENDRA_HOUSES.has(jH) || KENDRA_HOUSES.has(vH);
    items.push({
      id: "varga-d9-benefics-kendra",
      category: "varga",
      categoryLabel: "D9 Navamsha",
      title: "Benefics (Guru/Sukra) in D9 Kendra",
      detail: `${pName("Jupiter")}: D9 House ${jH}, ${pName("Venus")}: D9 House ${vH}.`,
      status: passed ? "pass" : "fail",
    });
  }

  if (flags.d9LagnaLordKendraTrikona) {
    const lordName = getHouseLord(1, lagnaRasi);
    const lord = planetByName.get(lordName);
    const h = lord ? bhavaFromLagna(lord.navamshaRasiIndex, d9Lagna) : 0;
    const passed = KENDRA_TRIKONA_HOUSES.has(h);
    items.push({
      id: "varga-d9-lagna-lord",
      category: "varga",
      categoryLabel: "D9 Navamsha",
      title: "D1 Lagna Lord in D9 Kendra/Trikona",
      detail: lord
        ? `1st Lord ${pName(lordName)} is in D9 House ${h} (${rName(lord.navamshaRasiIndex)}).`
        : "Lagna Lord position unavailable.",
      status: passed ? "pass" : "fail",
    });
  }

  if (flags.d9MoonKendraTrikona) {
    const h = bhavaFromLagna(chart.moonPosition.navamshaRasiIndex, d9Lagna);
    const passed = KENDRA_TRIKONA_HOUSES.has(h);
    items.push({
      id: "varga-d9-moon",
      category: "varga",
      categoryLabel: "D9 Navamsha",
      title: "Chandra in D9 Kendra/Trikona",
      detail: `${pName("Moon")} is in D9 House ${h} (${rName(chart.moonPosition.navamshaRasiIndex)}).`,
      status: passed ? "pass" : "fail",
    });
  }

  if (flags.pushkaraNavamshaLagna) {
    const passed = isPushkaraNavamsha(chart.ascendant.rasiIndex, chart.ascendant.degInRasi);
    items.push({
      id: "varga-pushkara-lagna",
      category: "varga",
      categoryLabel: "Pushkara Navamsha",
      title: "Lagna in Pushkara Navamsha",
      detail: `Lagna ${chart.ascendant.degMin} in ${rName(chart.ascendant.rasiIndex)} (D9: ${rName(d9Lagna)}).`,
      status: passed ? "pass" : "fail",
    });
  }

  if (flags.pushkaraNavamshaBenefics) {
    const jup = planetByName.get("Jupiter");
    const ven = planetByName.get("Venus");
    const jOk = Boolean(jup && isPushkaraNavamsha(jup.rasiIndex, jup.degInRasi));
    const vOk = Boolean(ven && isPushkaraNavamsha(ven.rasiIndex, ven.degInRasi));
    const passed = jOk || vOk;
    items.push({
      id: "varga-pushkara-benefics",
      category: "varga",
      categoryLabel: "Pushkara Navamsha",
      title: "Guru or Sukra in Pushkara Navamsha",
      detail: `${pName("Jupiter")}: ${jOk ? "Yes" : "No"}, ${pName("Venus")}: ${vOk ? "Yes" : "No"}.`,
      status: passed ? "pass" : "fail",
    });
  }

  // --------------------------------------------------------------------------
  // 3. Shadbala & Ashtakavarga
  // --------------------------------------------------------------------------
  if (flags.shadbalaLagnaLord) {
    const lordName = getHouseLord(1, lagnaRasi);
    const row = chart.shadbala.find((r) => r.name === lordName);
    const passed = Boolean(row && row.ratio >= 1);
    items.push({
      id: "strength-shadbala-lagna-lord",
      category: "strength",
      categoryLabel: "Shadbala",
      title: "Lagna Lord Shadbala >= 100%",
      detail: row
        ? `1st Lord ${pName(lordName)}: ${row.strengthPercent.toFixed(0)}% (${row.totalRupas.toFixed(2)} / ${row.requiredRupas.toFixed(2)} Rupas).`
        : `Shadbala not computed for ${pName(lordName)}.`,
      status: passed ? "pass" : "fail",
    });
  }

  const savMin = flags.savMinBindus ?? 28;
  const legacySavHouses = [
    flags.savLagna28 ? 1 : 0,
    flags.sav10th28 ? 10 : 0,
    flags.sav11th28 ? 11 : 0,
  ].filter(Boolean);
  const savHouses = Array.from(new Set([...(flags.savHouses ?? []), ...legacySavHouses])).sort((a, b) => a - b);

  for (const house of savHouses) {
    const signIdx = (lagnaRasi + house - 1) % 12;
    const bindus = chart.ashtakavarga.sarvashtakavarga.bindus[signIdx] ?? 0;
    items.push({
      id: `strength-sav-${house}`,
      category: "strength",
      categoryLabel: "Ashtakavarga (SAV)",
      title: `House ${house} SAV >= ${savMin} Bindus`,
      detail: `House ${house} (${rName(signIdx)}) has ${bindus} SAV bindus.`,
      status: bindus >= savMin ? "pass" : "fail",
    });
  }

  const bavMin = flags.bavMinBindus ?? 4;
  if (flags.bavLagnaLord4) {
    const lagnaLord = getHouseLord(1, lagnaRasi);
    const p = planetByName.get(lagnaLord);
    const bavRow = chart.ashtakavarga.bav.find((b) => b.name === lagnaLord);
    const bindus = p && bavRow ? (bavRow.bindus[p.rasiIndex] ?? 0) : 0;
    const passed = Boolean(p && bavRow && bindus >= bavMin);
    items.push({
      id: "strength-bav-lagna-lord",
      category: "strength",
      categoryLabel: "Ashtakavarga (BAV)",
      title: `Lagna Lord BAV >= ${bavMin} Bindus`,
      detail: p && bavRow
        ? `1st Lord ${pName(lagnaLord)} has ${bindus} BAV bindus in ${rName(p.rasiIndex)}.`
        : `BAV unavailable for ${pName(lagnaLord)}.`,
      status: passed ? "pass" : "fail",
    });
  }

  const legacyBavPlanets = [
    flags.bavGuru4 ? "Jupiter" : "",
    flags.bavMoon4 ? "Moon" : "",
  ].filter(Boolean);
  const bavPlanets = Array.from(new Set([...(flags.bavPlanets ?? []), ...legacyBavPlanets]));

  for (const planetName of bavPlanets) {
    const p = planetByName.get(planetName);
    const bavRow = chart.ashtakavarga.bav.find((b) => b.name === planetName);
    const bindus = p && bavRow ? (bavRow.bindus[p.rasiIndex] ?? 0) : 0;
    const passed = Boolean(p && bavRow && bindus >= bavMin);
    items.push({
      id: `strength-bav-${planetName}`,
      category: "strength",
      categoryLabel: "Ashtakavarga (BAV)",
      title: `${pName(planetName)} BAV >= ${bavMin} Bindus`,
      detail: p && bavRow
        ? `${pName(planetName)} has ${bindus} BAV bindus in ${rName(p.rasiIndex)}.`
        : `BAV unavailable for ${pName(planetName)}.`,
      status: passed ? "pass" : "fail",
    });
  }

  if (flags.bavDebilitated4) {
    const debilitated = chart.planets.filter((p) => DEBILITATION_SIGNS[p.name] === p.rasiIndex + 1);
    if (debilitated.length === 0) {
      items.push({
        id: "strength-bav-debilitated",
        category: "strength",
        categoryLabel: "Ashtakavarga (BAV)",
        title: `Debilitated Planet BAV >= ${bavMin} Bindus`,
        detail: "No debilitated planet in D1 chart.",
        status: "pass",
      });
    } else {
      const results = debilitated.map((p) => {
        const bavRow = chart.ashtakavarga.bav.find((b) => b.name === p.name);
        const bindus = bavRow ? (bavRow.bindus[p.rasiIndex] ?? 0) : 0;
        return {
          ok: bindus >= bavMin,
          text: `${pName(p.name)} (Neecha in ${rName(p.rasiIndex)}): ${bindus} BAV bindus`,
        };
      });
      items.push({
        id: "strength-bav-debilitated",
        category: "strength",
        categoryLabel: "Ashtakavarga (BAV)",
        title: `Debilitated Planet BAV >= ${bavMin} Bindus`,
        detail: results.map((r) => r.text).join("; "),
        status: results.every((r) => r.ok) ? "pass" : "fail",
      });
    }
  }

  const savOfHouse = (h: number) => chart.ashtakavarga.sarvashtakavarga.bindus[(lagnaRasi + h - 1) % 12] ?? 0;
  const sumSavHouses = (houses: readonly number[]) => houses.reduce((acc, h) => acc + savOfHouse(h), 0);

  if (flags.savKendraGtDusthana) {
    const kendraSum = sumSavHouses([4, 7, 10]);
    const dusthanaSum = sumSavHouses([6, 8, 12]);
    items.push({
      id: "strength-sav-kendra-gt-dusthana",
      category: "strength",
      categoryLabel: "Ashtakavarga (SAV)",
      title: "SAV: Kendra (4+7+10) > Dusthana (6+8+12)",
      detail: `Kendra (4+7+10): ${kendraSum} bindus, Dusthana (6+8+12): ${dusthanaSum} bindus.`,
      status: kendraSum > dusthanaSum ? "pass" : "fail",
    });
  }

  if (flags.savTrikonaGtDusthana) {
    const trikonaSum = sumSavHouses([1, 5, 9]);
    const dusthanaSum = sumSavHouses([6, 8, 12]);
    items.push({
      id: "strength-sav-trikona-gt-dusthana",
      category: "strength",
      categoryLabel: "Ashtakavarga (SAV)",
      title: "SAV: Trikona (1+5+9) > Dusthana (6+8+12)",
      detail: `Trikona (1+5+9): ${trikonaSum} bindus, Dusthana (6+8+12): ${dusthanaSum} bindus.`,
      status: trikonaSum > dusthanaSum ? "pass" : "fail",
    });
  }

  if (flags.sav1Gt6) {
    const h1 = savOfHouse(1);
    const h6 = savOfHouse(6);
    items.push({
      id: "strength-sav-1-gt-6",
      category: "strength",
      categoryLabel: "Ashtakavarga (SAV)",
      title: "SAV: Lagna (House 1) > Roga (House 6)",
      detail: `House 1 (Lagna): ${h1} bindus, House 6 (Roga): ${h6} bindus.`,
      status: h1 > h6 ? "pass" : "fail",
    });
  }

  if (flags.sav11Gt12) {
    const h11 = savOfHouse(11);
    const h12 = savOfHouse(12);
    items.push({
      id: "strength-sav-11-gt-12",
      category: "strength",
      categoryLabel: "Ashtakavarga (SAV)",
      title: "SAV: Labha (House 11) > Vyaya (House 12)",
      detail: `House 11 (Labha): ${h11} bindus, House 12 (Vyaya): ${h12} bindus.`,
      status: h11 > h12 ? "pass" : "fail",
    });
  }

  // --------------------------------------------------------------------------
  // 4. Transit (Gochara) Conditions
  // --------------------------------------------------------------------------
  if (
    transitChart &&
    (flags.transitGuruFavorable ||
      flags.transitShaniFavorable ||
      flags.noSadeSati ||
      flags.noAshtamaShani ||
      flags.doubleTransitLagna ||
      flags.doubleTransit10th ||
      flags.doubleTransit7th)
  ) {
    const gochara = calculateTransitTableData({
      natalResult: chart,
      transitPlanets: transitChart.planets,
    });
    const rowFor = (id: PlanetId) => gochara.rows.find((r) => r.planetId === id);

    if (flags.transitGuruFavorable) {
      const row = rowFor("Jupiter");
      const passed = row?.status === "Shubham";
      items.push({
        id: "transit-guru-favorable",
        category: "transit",
        categoryLabel: "Transit (Gochara)",
        title: "Transit Guru Shubha (from Janma Rashi)",
        detail: row
          ? `${pName("Jupiter")} in House ${row.transitHouseNumber} (${row.transitPos}) — ${row.status}.`
          : "Transit Jupiter unavailable.",
        status: passed ? "pass" : "fail",
      });
    }

    if (flags.transitShaniFavorable) {
      const row = rowFor("Saturn");
      const passed = row?.status === "Shubham";
      items.push({
        id: "transit-shani-favorable",
        category: "transit",
        categoryLabel: "Transit (Gochara)",
        title: "Transit Shani Shubha (from Janma Rashi)",
        detail: row
          ? `${pName("Saturn")} in House ${row.transitHouseNumber} (${row.transitPos}) — ${row.status}.`
          : "Transit Saturn unavailable.",
        status: passed ? "pass" : "fail",
      });
    }

    const shaniRow = rowFor("Saturn");
    if (flags.noSadeSati) {
      const inSadeSati = Boolean(shaniRow && [12, 1, 2].includes(shaniRow.transitHouseNumber));
      items.push({
        id: "transit-no-sade-sati",
        category: "transit",
        categoryLabel: "Transit (Gochara)",
        title: "No Sade Sati",
        detail: shaniRow
          ? `${pName("Saturn")} is in House ${shaniRow.transitHouseNumber} from ${pName("Moon")}.`
          : "Transit Saturn unavailable.",
        status: !inSadeSati ? "pass" : "fail",
      });
    }

    if (flags.noAshtamaShani) {
      const isAshtama = Boolean(shaniRow && shaniRow.transitHouseNumber === 8);
      items.push({
        id: "transit-no-ashtama-shani",
        category: "transit",
        categoryLabel: "Transit (Gochara)",
        title: "No Ashtama Shani",
        detail: shaniRow
          ? `${pName("Saturn")} is in House ${shaniRow.transitHouseNumber} from ${pName("Moon")}.`
          : "Transit Saturn unavailable.",
        status: !isAshtama ? "pass" : "fail",
      });
    }

    const jupTransit = transitChart.planets.find((p) => p.name === "Jupiter");
    const satTransit = transitChart.planets.find((p) => p.name === "Saturn");
    const influences = (planetName: string, rasiIdx?: number) => {
      if (rasiIdx === undefined) return new Set<number>();
      const h = bhavaFromLagna(rasiIdx, lagnaRasi);
      const set = new Set<number>([h]);
      for (const offset of getFullGrahaAspects(planetName) ?? []) {
        set.add(((h + offset - 2) % 12) + 1);
      }
      return set;
    };
    const jupInfluences = influences("Jupiter", jupTransit?.rasiIndex);
    const satInfluences = influences("Saturn", satTransit?.rasiIndex);

    const doubleTransitChecks: { flag: ExtendedConditionKey; house: number; label: string }[] = [
      { flag: "doubleTransitLagna", house: 1, label: "Double Transit on Lagna (Guru & Shani)" },
      { flag: "doubleTransit10th", house: 10, label: "Double Transit on 10th House" },
      { flag: "doubleTransit7th", house: 7, label: "Double Transit on 7th House" },
    ];
    for (const { flag, house, label } of doubleTransitChecks) {
      if (!flags[flag]) continue;
      const jOk = jupInfluences.has(house);
      const sOk = satInfluences.has(house);
      items.push({
        id: `transit-${flag}`,
        category: "transit",
        categoryLabel: "Double Transit",
        title: label,
        detail: `${pName("Jupiter")}: ${jOk ? "Yes" : "No"}, ${pName("Saturn")}: ${sOk ? "Yes" : "No"} on House ${house}.`,
        status: jOk && sOk ? "pass" : "fail",
      });
    }
  }

  // --------------------------------------------------------------------------
  // 5. Vimshottari Dasha Conditions
  // --------------------------------------------------------------------------
  if (
    flags.mdLordKendraTrikona ||
    flags.adLordKendraTrikona ||
    flags.mdLordNotDusthana ||
    flags.adLordNotDusthana ||
    flags.mdBenefic ||
    flags.mdAdMutualKendraTrikona
  ) {
    const dasha = findDashaAtDate(chart, targetDate);
    const mdPlanet = planetByName.get(dasha.mahadasha);
    const adPlanet = planetByName.get(dasha.antardasha);
    const mdHouse = mdPlanet ? bhavaFromLagna(mdPlanet.rasiIndex, lagnaRasi) : 0;
    const adHouse = adPlanet ? bhavaFromLagna(adPlanet.rasiIndex, lagnaRasi) : 0;

    if (flags.mdLordKendraTrikona) {
      items.push({
        id: "dasha-md-kendra-trikona",
        category: "dasha",
        categoryLabel: "Vimshottari Dasha",
        title: "Mahadasha Lord in Kendra/Trikona",
        detail: `${pName(dasha.mahadasha)} MD Lord is in House ${mdHouse}.`,
        status: KENDRA_TRIKONA_HOUSES.has(mdHouse) ? "pass" : "fail",
      });
    }

    if (flags.adLordKendraTrikona) {
      items.push({
        id: "dasha-ad-kendra-trikona",
        category: "dasha",
        categoryLabel: "Vimshottari Dasha",
        title: "Antardasha Lord in Kendra/Trikona",
        detail: `${pName(dasha.antardasha)} AD Lord is in House ${adHouse}.`,
        status: KENDRA_TRIKONA_HOUSES.has(adHouse) ? "pass" : "fail",
      });
    }

    if (flags.mdLordNotDusthana) {
      items.push({
        id: "dasha-md-not-dusthana",
        category: "dasha",
        categoryLabel: "Vimshottari Dasha",
        title: "Mahadasha Lord not in 6, 8, 12",
        detail: `${pName(dasha.mahadasha)} MD Lord is in House ${mdHouse}.`,
        status: mdHouse > 0 && !DUSTHANA_HOUSES.has(mdHouse) ? "pass" : "fail",
      });
    }

    if (flags.adLordNotDusthana) {
      items.push({
        id: "dasha-ad-not-dusthana",
        category: "dasha",
        categoryLabel: "Vimshottari Dasha",
        title: "Antardasha Lord not in 6, 8, 12",
        detail: `${pName(dasha.antardasha)} AD Lord is in House ${adHouse}.`,
        status: adHouse > 0 && !DUSTHANA_HOUSES.has(adHouse) ? "pass" : "fail",
      });
    }

    if (flags.mdBenefic) {
      const passed = NATURAL_BENEFICS.has(dasha.mahadasha);
      items.push({
        id: "dasha-md-benefic",
        category: "dasha",
        categoryLabel: "Vimshottari Dasha",
        title: "Mahadasha Lord is Natural Benefic",
        detail: `Active Mahadasha: ${pName(dasha.mahadasha)}.`,
        status: passed ? "pass" : "fail",
      });
    }

    if (flags.mdAdMutualKendraTrikona) {
      const mutual = mdPlanet && adPlanet ? bhavaFromLagna(adPlanet.rasiIndex, mdPlanet.rasiIndex) : 0;
      const passed = KENDRA_TRIKONA_HOUSES.has(mutual);
      items.push({
        id: "dasha-md-ad-mutual",
        category: "dasha",
        categoryLabel: "Vimshottari Dasha",
        title: "MD & AD Lords in Kendra/Trikona mutually",
        detail: `${pName(dasha.antardasha)} is in House ${mutual} from ${pName(dasha.mahadasha)}.`,
        status: passed ? "pass" : "fail",
      });
    }
  }

  return items;
}
