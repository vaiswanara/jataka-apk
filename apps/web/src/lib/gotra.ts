// ---------------------------------------------------------------------------
// e-Jataka 3.0 - Gotra & Pravara Database Adapter and Matcher
// Checks Sagotra (same Gotra) and Sapravara (shared Pravara Rishis).
// ---------------------------------------------------------------------------

import gotraMasterData from "../data/gotra_master_v1.1.0.json";

interface RawPravara {
  type?: string;
  rishis?: string[];
}

interface RawGotraEntry {
  gotra: string;
  aliases?: string[];
  types?: string[];
  pravaras?: RawPravara[];
}

export interface GotraVariant {
  id: string;
  gotra: string;
  lineage: string;
  pravaraType: string;
  rishis: string[];
  aliases: string[];
  matchReason?: string;
  matchScore?: number;
}

export type GotraMatchStatusType = "different" | "same_gotra" | "same_pravara";

export interface GotraMatchEvaluation {
  status: GotraMatchStatusType;
  compatible: boolean;
  label: string;
  detail: string;
  sharedRishis: string[];
  primaryVariant?: GotraVariant;
  entryVariant?: GotraVariant;
}

export function normalizeRishiName(name: string | undefined | null): string {
  if (!name) return "";
  return name
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function getPravaraKey(pravara: RawPravara, types: string[] = []): string {
  const type = (pravara.type || types[0] || "Trayarsheya").toLowerCase().trim();
  const rishis = (pravara.rishis || [])
    .map(normalizeRishiName)
    .sort()
    .join("|");
  return `${type}:${rishis}`;
}

let cachedGotras: GotraVariant[] | null = null;
let cachedGotraMap: Record<string, GotraVariant> | null = null;

export function getUIAdaptedGotras(): GotraVariant[] {
  if (cachedGotras) return cachedGotras;

  const result: GotraVariant[] = [];
  const entries = gotraMasterData as RawGotraEntry[];

  for (const entry of entries) {
    const { gotra, aliases = [], types = [], pravaras = [] } = entry;
    const baseSlug = gotra.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const seenPravaraKeys = new Set<string>();
    let variantCount = 0;

    for (const pravara of pravaras) {
      const pravaraKey = getPravaraKey(pravara, types);
      if (seenPravaraKeys.has(pravaraKey)) continue;
      seenPravaraKeys.add(pravaraKey);

      variantCount++;
      const id = `${baseSlug}_${variantCount}`;
      const rishis = pravara.rishis || [];
      const lineage = rishis[0] || "Canonical";
      const pravaraType = pravara.type || types[0] || "Trayarsheya";

      result.push({
        id,
        gotra,
        lineage,
        pravaraType,
        rishis,
        aliases,
      });
    }

    if (variantCount === 0) {
      result.push({
        id: `${baseSlug}_1`,
        gotra,
        lineage: "Canonical",
        pravaraType: types[0] || "Trayarsheya",
        rishis: [],
        aliases,
      });
    }
  }

  cachedGotras = result;
  return result;
}

export function getGotraMap(): Record<string, GotraVariant> {
  if (cachedGotraMap) return cachedGotraMap;
  const map: Record<string, GotraVariant> = {};
  for (const g of getUIAdaptedGotras()) {
    map[g.id] = g;
  }
  cachedGotraMap = map;
  return map;
}

export function scoreAndRankGotras(
  query: string,
  limit = 60,
): GotraVariant[] {
  const gotras = getUIAdaptedGotras();
  const cleanQuery = query.trim().toLowerCase();
  if (!cleanQuery) return gotras.slice(0, limit);

  const results: GotraVariant[] = [];

  for (const g of gotras) {
    const gotraLower = g.gotra.toLowerCase();
    const lineageLower = g.lineage.toLowerCase();
    const typeLower = g.pravaraType.toLowerCase();
    const aliasesLower = g.aliases.map((a) => a.toLowerCase());

    let score = Infinity;
    let reason: string | undefined;

    if (gotraLower.includes(cleanQuery)) {
      score = 1;
      reason = "Gotra";
    }

    if (score > 2) {
      const matchedAlias = aliasesLower.find(
        (a) => a !== gotraLower && a.includes(cleanQuery),
      );
      if (matchedAlias) {
        score = 2;
        reason = "Alias";
      }
    }

    if (score > 3 && lineageLower.includes(cleanQuery)) {
      score = 3;
      reason = "Root Lineage";
    }

    if (score > 4) {
      const matchedRishi = g.rishis.find((r) =>
        r.toLowerCase().includes(cleanQuery),
      );
      if (matchedRishi) {
        score = 4;
        reason = `Pravara Rishi (${matchedRishi})`;
      }
    }

    if (score > 5 && typeLower.includes(cleanQuery)) {
      score = 5;
      reason = "Pravara Type";
    }

    if (reason !== undefined) {
      results.push({ ...g, matchScore: score, matchReason: reason });
    }
  }

  results.sort((a, b) => {
    const sa = a.matchScore ?? Infinity;
    const sb = b.matchScore ?? Infinity;
    if (sa !== sb) return sa - sb;
    return a.gotra.localeCompare(b.gotra);
  });

  return results.slice(0, limit);
}

export function evaluateGotraPravaraMatch(
  primaryGotraId?: string,
  primaryGotraText?: string,
  entryGotraId?: string,
  entryGotraText?: string,
): GotraMatchEvaluation | null {
  const map = getGotraMap();
  const primaryVariant = primaryGotraId ? map[primaryGotraId] : undefined;
  const entryVariant = entryGotraId ? map[entryGotraId] : undefined;

  const pName = normalizeRishiName(primaryVariant?.gotra || primaryGotraText);
  const eName = normalizeRishiName(entryVariant?.gotra || entryGotraText);
  if (!pName || !eName) return null;

  // 1. Sagotra check (exact ID or normalized Gotra name)
  if (
    (primaryVariant && entryVariant && primaryVariant.id === entryVariant.id) ||
    pName === eName
  ) {
    return {
      status: "same_gotra",
      compatible: false,
      label: "Sagotra",
      detail: `Same Gotra (${entryVariant?.gotra || entryGotraText})`,
      sharedRishis: [],
      primaryVariant,
      entryVariant,
    };
  }

  // 2. Sapravara check (shared Pravara Rishis)
  if (primaryVariant && entryVariant) {
    const primaryRishisSet = new Set(
      primaryVariant.rishis.map(normalizeRishiName).filter(Boolean),
    );
    const common = entryVariant.rishis.filter((r) =>
      primaryRishisSet.has(normalizeRishiName(r)),
    );
    if (common.length > 0) {
      const uniqueShared = Array.from(new Set(common));
      return {
        status: "same_pravara",
        compatible: false,
        label: "Sapravara",
        detail: `Shared Pravara Rishi: ${uniqueShared.join(", ")}`,
        sharedRishis: uniqueShared,
        primaryVariant,
        entryVariant,
      };
    }
  }

  // 3. Different Gotra & Pravara
  return {
    status: "different",
    compatible: true,
    label: "Gotra OK",
    detail:
      primaryVariant && entryVariant
        ? "Bhinna Gotra & Pravara (Compatible)"
        : "Different Gotra (Compatible)",
    sharedRishis: [],
    primaryVariant,
    entryVariant,
  };
}
