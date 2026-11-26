import {
  CUSTOM_CHART_OPTIONS,
  customField,
  type CustomChartKey,
  type CustomClause,
  type CustomGroup,
  type FinderCustomRule,
} from "./sunriseCustomRules";
import type { SunriseEvent } from "./sunriseEventRules";

const PLANET_ALIASES: Readonly<Record<string, string>> = {
  su: "Sun",
  sun: "Sun",
  surya: "Sun",
  ch: "Moon",
  mo: "Moon",
  moon: "Moon",
  chandra: "Moon",
  ku: "Mars",
  ma: "Mars",
  mars: "Mars",
  kuja: "Mars",
  mangala: "Mars",
  bu: "Mercury",
  me: "Mercury",
  mercury: "Mercury",
  budha: "Mercury",
  gu: "Jupiter",
  ju: "Jupiter",
  jupiter: "Jupiter",
  guru: "Jupiter",
  sk: "Venus",
  ve: "Venus",
  venus: "Venus",
  shukra: "Venus",
  sukra: "Venus",
  sa: "Saturn",
  saturn: "Saturn",
  shani: "Saturn",
  sani: "Saturn",
  ra: "Rahu",
  rahu: "Rahu",
  ke: "Ketu",
  ketu: "Ketu",
};

const VALID_CHARTS = new Set<string>(CUSTOM_CHART_OPTIONS.map((c) => c.key));

function parsePlanet(token: string): string | null {
  return PLANET_ALIASES[token.trim().toLowerCase()] ?? null;
}

function parseHouse(token: string): number | null {
  const m = /^h([1-9]|1[0-2])$/i.exec(token.trim());
  return m ? Number(m[1]) : null;
}

function parseRashi(token: string): number | null {
  const m = /^r([1-9]|1[0-2])$/i.exec(token.trim());
  return m ? Number(m[1]) : null;
}

function parseLord(token: string): number | null {
  const m = /^l([1-9]|1[0-2])$/i.exec(token.trim());
  return m ? Number(m[1]) : null;
}

function extractChartPrefix(raw: string): { chart?: CustomChartKey; body: string } {
  const bracketMatch = /^\[(D\d+|T\d+)\]\s*(.+)$/i.exec(raw.trim());
  if (bracketMatch) {
    const key = bracketMatch[1].toUpperCase();
    if (VALID_CHARTS.has(key)) {
      return { chart: key === "D1" ? undefined : (key as CustomChartKey), body: bracketMatch[2].trim() };
    }
  }
  const colonMatch = /^(D\d+|T\d+)\s*:\s*(.+)$/i.exec(raw.trim());
  if (colonMatch) {
    const key = colonMatch[1].toUpperCase();
    if (VALID_CHARTS.has(key)) {
      return { chart: key === "D1" ? undefined : (key as CustomChartKey), body: colonMatch[2].trim() };
    }
  }
  return { body: raw.trim() };
}

function withChart(clause: CustomClause, chart?: CustomChartKey): CustomClause {
  return chart ? { ...clause, chart } : clause;
}

function parseSingleAtom(rawAtom: string): { clauses: CustomClause[]; multiGroup?: CustomGroup[] } | { error: string } {
  const { chart, body } = extractChartPrefix(rawAtom);
  if (!body) return { error: "Empty condition clause." };

  // 1. MD-AD of Lx and Ly (CNF both orders)
  const mdAdMatch = /^md\s*[-–]\s*ad\s+(?:of\s+)?(l\d+)\s+(?:and|&)\s+(l\d+)$/i.exec(body);
  if (mdAdMatch) {
    const h1 = parseLord(mdAdMatch[1]);
    const h2 = parseLord(mdAdMatch[2]);
    if (h1 && h2) {
      return {
        clauses: [],
        multiGroup: [
          { mode: "any", clauses: [withChart({ field: "dasha:md:lord", value: h1, negate: false }, chart), withChart({ field: "dasha:md:lord", value: h2, negate: false }, chart)] },
          { mode: "any", clauses: [withChart({ field: "dasha:md:lord", value: h1, negate: false }, chart), withChart({ field: "dasha:ad:lord", value: h1, negate: false }, chart)] },
          { mode: "any", clauses: [withChart({ field: "dasha:ad:lord", value: h2, negate: false }, chart), withChart({ field: "dasha:md:lord", value: h2, negate: false }, chart)] },
          { mode: "any", clauses: [withChart({ field: "dasha:ad:lord", value: h2, negate: false }, chart), withChart({ field: "dasha:ad:lord", value: h1, negate: false }, chart)] },
        ],
      };
    }
  }

  // 2. MD / AD / PD is/in/notin <Planet|Lx>
  const dashaMatch = /^(md|ad|pd)\s+(is\s+not|notin|not\s+in|is|in)\s+([a-z0-9]+)$/i.exec(body);
  if (dashaMatch) {
    const period = dashaMatch[1].toLowerCase();
    const op = dashaMatch[2].toLowerCase();
    const negate = op === "notin" || op === "not in" || op === "is not";
    const target = dashaMatch[3];
    const planet = parsePlanet(target);
    if (planet) {
      return { clauses: [{ field: `dasha:${period}`, value: planet, negate }] };
    }
    const lord = parseLord(target);
    if (lord) {
      return { clauses: [withChart({ field: `dasha:${period}:lord`, value: lord, negate }, chart)] };
    }
  }

  // 3. Exchange / Parivartana between Lx and Ly
  const exchangeMatch = /^(?:exchange|parivartana)\s+(?:between\s+)?(l\d+)\s+(?:and|&|with)\s+(l\d+)$/i.exec(body);
  if (exchangeMatch) {
    const h1 = parseLord(exchangeMatch[1]);
    const h2 = parseLord(exchangeMatch[2]);
    if (h1 && h2) {
      return { clauses: [withChart({ field: `classical:parivartana:${h1}`, value: h2, negate: false }, chart)] };
    }
  }

  // 4. Association between Lx and Ly OR P1 and P2
  const assocMatch = /^association\s+(?:between\s+)?([a-z0-9]+)\s+(?:and|&|with)\s+([a-z0-9]+)$/i.exec(body);
  if (assocMatch) {
    const l1 = parseLord(assocMatch[1]);
    const l2 = parseLord(assocMatch[2]);
    if (l1 && l2) {
      return {
        clauses: [],
        multiGroup: [{
          mode: "any",
          clauses: [
            withChart({ field: `classical:lord-conj:${l1}`, value: l2, negate: false }, chart),
            withChart({ field: `classical:lord-aspect:${l1}`, value: l2, negate: false }, chart),
            withChart({ field: `classical:lord-aspect:${l2}`, value: l1, negate: false }, chart),
            withChart({ field: `classical:parivartana:${l1}`, value: l2, negate: false }, chart),
          ],
        }],
      };
    }
    const p1 = parsePlanet(assocMatch[1]);
    const p2 = parsePlanet(assocMatch[2]);
    if (p1 && p2) {
      return { clauses: [withChart({ field: `classical:planet-assoc:${p1}`, value: p2, negate: false }, chart)] };
    }
  }

  // 5. SAV Hx > Hy
  const savMatch = /^sav\s+(h\d+)\s*>\s*(h\d+)$/i.exec(body);
  if (savMatch) {
    const h1 = parseHouse(savMatch[1]);
    const h2 = parseHouse(savMatch[2]);
    if (h1 && h2) {
      return { clauses: [{ field: `classical:sav-gt:${h1}`, value: h2, negate: false }] };
    }
  }

  // 5b. Placement from Chandra (Moon): <Planet> from Ch in|notin H<n> (supports T1: for Transit from Natal Ch)
  const chandraMatch = /^([a-z0-9]+)\s+from\s+(?:ch|moon|chandra)\s+(notin|not\s+in|in)\s+(h\d+)$/i.exec(body);
  if (chandraMatch) {
    const planet = parsePlanet(chandraMatch[1]);
    const op = chandraMatch[2].toLowerCase();
    const negate = op !== "in";
    const house = parseHouse(chandraMatch[3]);
    if (planet && house) {
      return { clauses: [withChart({ field: `classical:chandra:${planet}`, value: house, negate }, chart)] };
    }
  }

  // 6. Placement: <Planet|Lord> in|notin <H1..H12 | R1..R12>
  const placeMatch = /^([a-z0-9]+)\s+(notin|not\s+in|in)\s+([hr]\d+)$/i.exec(body);
  if (placeMatch) {
    const subj = placeMatch[1];
    const op = placeMatch[2].toLowerCase();
    const required = op === "in";
    const target = placeMatch[3];
    const house = parseHouse(target);
    const rashi = parseRashi(target);
    const planet = parsePlanet(subj);
    const lord = parseLord(subj);

    if (planet && house) {
      return { clauses: [withChart({ field: `bhava:placement:${planet}:${required ? "require" : "exclude"}`, value: house, negate: false }, chart)] };
    }
    if (lord && house) {
      return { clauses: [withChart({ field: `bhava:lord_placement:${lord}:${required ? "require" : "exclude"}`, value: house, negate: false }, chart)] };
    }
    if (planet && rashi) {
      return { clauses: [withChart({ field: `bhava:rashi:${planet}:${required ? "require" : "exclude"}`, value: rashi, negate: false }, chart)] };
    }
    if (lord && rashi) {
      return { clauses: [withChart({ field: `bhava:lord_rashi:${lord}:${required ? "require" : "exclude"}`, value: rashi, negate: false }, chart)] };
    }
  }

  // 7. Aspect: <Planet|Lord> aspects|notaspects <H1..H12 | L1..L12 | Planet>
  const aspectMatch = /^([a-z0-9]+)\s+(notaspects|not\s+aspects|aspects|aspect)\s+([a-z0-9]+)$/i.exec(body);
  if (aspectMatch) {
    const subj = aspectMatch[1];
    const op = aspectMatch[2].toLowerCase();
    const required = !op.startsWith("not");
    const target = aspectMatch[3];
    const house = parseHouse(target);
    const planet = parsePlanet(subj);
    const lord = parseLord(subj);
    const targetLord = parseLord(target);
    const targetPlanet = parsePlanet(target);

    if (planet && house) {
      const fieldKey = `bhava:aspect:${planet}:${required ? "require" : "exclude"}`;
      if (!customField(fieldKey)) {
        return { error: `${planet} does not have Graha Drishti (house aspect) defined in this system.` };
      }
      return { clauses: [withChart({ field: fieldKey, value: house, negate: false }, chart)] };
    }
    if (lord && house) {
      return { clauses: [withChart({ field: `bhava:lord_aspect:${lord}:${required ? "require" : "exclude"}`, value: house, negate: false }, chart)] };
    }
    if (lord && targetLord) {
      return { clauses: [withChart({ field: `classical:lord-aspect:${lord}`, value: targetLord, negate: !required }, chart)] };
    }
    if (planet && targetPlanet) {
      return { clauses: [withChart({ field: `classical:planet-aspect:${planet}`, value: targetPlanet, negate: !required }, chart)] };
    }
    if (planet && targetLord) {
      return { clauses: [withChart({ field: `classical:planet-aspect-lord:${planet}`, value: targetLord, negate: !required }, chart)] };
    }
    if (lord && targetPlanet) {
      return { clauses: [withChart({ field: `classical:lord-aspect-planet:${lord}`, value: targetPlanet, negate: !required }, chart)] };
    }
  }

  // 8. Conjunction: <LordA> conjunct|noconjunct <LordB> | <PlanetA> conjunct|noconjunct <PlanetB> | <Planet|Lord> conjunct|noconjunct H<n>
  const conjMatch = /^([a-z0-9]+)\s+(noconjunct|not\s+conjunct|notconjunct|conjunct|conj|with)\s+([a-z0-9]+)$/i.exec(body);
  if (conjMatch) {
    const op = conjMatch[2].toLowerCase();
    const required = !op.startsWith("no");
    const house = parseHouse(conjMatch[3]);
    const p1 = parsePlanet(conjMatch[1]);
    const l1 = parseLord(conjMatch[1]);
    if (p1 && house) {
      return { clauses: [withChart({ field: `bhava:conjunction:${p1}:${required ? "require" : "exclude"}`, value: house, negate: false }, chart)] };
    }
    if (l1 && house) {
      return { clauses: [withChart({ field: `bhava:lord_conjunction:${l1}:${required ? "require" : "exclude"}`, value: house, negate: false }, chart)] };
    }
    const l2 = parseLord(conjMatch[3]);
    if (l1 && l2) {
      return { clauses: [withChart({ field: `classical:lord-conj:${l1}`, value: l2, negate: !required }, chart)] };
    }
    const p2 = parsePlanet(conjMatch[3]);
    if (p1 && p2) {
      return { clauses: [withChart({ field: `classical:planet-conj:${p1}`, value: p2, negate: !required }, chart)] };
    }
    if (l1 && p2) {
      return { clauses: [withChart({ field: `classical:lord-conj-planet:${l1}`, value: p2, negate: !required }, chart)] };
    }
    if (p1 && l2) {
      return { clauses: [withChart({ field: `classical:planet-conj-lord:${p1}`, value: l2, negate: !required }, chart)] };
    }
  }

  // 9. Dignity & Strength: <Lord|Planet> is [not] Strong|Weak|Own|Exalted|Debilitated|Combust|Retrograde|F|GF|N|E|GE|Friendly|Friend|Neutral|Enemy|NatFriend|NatNeutral|NatEnemy
  const stateMatch = /^([a-z0-9]+)\s+(?:is\s+)(not\s+)?(strong|weak|own(?:\s+sign)?|swakshetra|exalted|uccha|uchcha|debilitated|neecha|combust|astangata|ashtangatha|retrograde|vakri|great\s+friend|gf|friendly|friend|mitra|neutral|sama|great\s+enemy|ge|enemy|shatru|natural\s+friend|natfriend|nf|natural\s+neutral|natneutral|nn|natural\s+enemy|natenemy|ne|f|n|e)$/i.exec(body);
  if (stateMatch) {
    const subj = stateMatch[1];
    const negate = Boolean(stateMatch[2]);
    const state = stateMatch[3].toLowerCase().replace(/\s+/g, " ");
    const lord = parseLord(subj);
    const planet = parsePlanet(subj);
    const avasthaPlanetIdx: Readonly<Record<string, number>> = {
      Mars: 3,
      Mercury: 4,
      Jupiter: 5,
      Venus: 6,
      Saturn: 7,
    };

    const maitriSuffix =
      state === "great friend" || state === "gf" ? "pm-gf"
        : state === "friendly" ? "pm-friendly"
          : state === "friend" || state === "f" || state === "mitra" ? "pm-friend"
            : state === "neutral" || state === "n" || state === "sama" ? "pm-neutral"
              : state === "great enemy" || state === "ge" ? "pm-ge"
                : state === "enemy" || state === "e" || state === "shatru" ? "pm-enemy"
                  : state === "natural friend" || state === "natfriend" || state === "nf" ? "nat-friend"
                    : state === "natural neutral" || state === "natneutral" || state === "nn" ? "nat-neutral"
                      : state === "natural enemy" || state === "natenemy" || state === "ne" ? "nat-enemy"
                        : null;

    if (lord) {
      if (state === "strong") return { clauses: [withChart({ field: "classical:strength:lord-strong", value: lord, negate }, chart)] };
      if (state === "weak") return { clauses: [withChart({ field: "classical:strength:lord-weak", value: lord, negate }, chart)] };
      if (state.startsWith("own") || state === "swakshetra") return { clauses: [withChart({ field: "classical:dignity:lord-own", value: lord, negate }, chart)] };
      if (state === "exalted" || state === "uccha" || state === "uchcha") return { clauses: [withChart({ field: "classical:dignity:lord-exalted", value: lord, negate }, chart)] };
      if (state === "debilitated" || state === "neecha") return { clauses: [withChart({ field: "classical:dignity:lord-debilitated", value: lord, negate }, chart)] };
      if (negate && (state === "combust" || state === "astangata" || state === "ashtangatha")) {
        return { clauses: [withChart({ field: "bhava:avastha:lord:combust", value: lord, negate: false }, chart)] };
      }
      if (negate && (state === "retrograde" || state === "vakri")) {
        return { clauses: [withChart({ field: "bhava:avastha:lord:retrograde", value: lord, negate: false }, chart)] };
      }
      if (maitriSuffix) return { clauses: [withChart({ field: `classical:dignity:lord-${maitriSuffix}`, value: lord, negate }, chart)] };
    }
    if (planet && !["Rahu", "Ketu"].includes(planet)) {
      if (state.startsWith("own") || state === "swakshetra") return { clauses: [withChart({ field: "classical:dignity:planet-own", value: planet, negate }, chart)] };
      if (state === "exalted" || state === "uccha" || state === "uchcha") return { clauses: [withChart({ field: "classical:dignity:planet-exalted", value: planet, negate }, chart)] };
      if (state === "debilitated" || state === "neecha") return { clauses: [withChart({ field: "classical:dignity:planet-debilitated", value: planet, negate }, chart)] };
      if (negate && avasthaPlanetIdx[planet] && (state === "combust" || state === "astangata" || state === "ashtangatha")) {
        return { clauses: [withChart({ field: "bhava:avastha:planet:combust", value: avasthaPlanetIdx[planet], negate: false }, chart)] };
      }
      if (negate && avasthaPlanetIdx[planet] && (state === "retrograde" || state === "vakri")) {
        return { clauses: [withChart({ field: "bhava:avastha:planet:retrograde", value: avasthaPlanetIdx[planet], negate: false }, chart)] };
      }
      if (maitriSuffix) return { clauses: [withChart({ field: `classical:dignity:planet-${maitriSuffix}`, value: planet, negate }, chart)] };
    }
  }

  return { error: `Unrecognized syntax: "${rawAtom.trim()}"` };
}

export function parseCustomRuleFormula(
  formula: string,
): { groups: CustomGroup[] } | { error: string } {
  const trimmed = formula.trim();
  if (!trimmed) return { error: "Enter a formula." };

  const andParts = trimmed.split(/\s+(?:AND|&&)\s+/).map((s) => s.trim()).filter(Boolean);
  const groups: CustomGroup[] = [];

  for (const part of andParts) {
    const orParts = part.split(/\s+(?:OR|\|\|)\s+/).map((s) => s.trim()).filter(Boolean);
    if (orParts.length > 1) {
      const firstPrefix = extractChartPrefix(orParts[0]).chart;
      const orClauses: CustomClause[] = [];
      for (let i = 0; i < orParts.length; i++) {
        const rawAtom = i > 0 && firstPrefix && !extractChartPrefix(orParts[i]).chart
          ? `${firstPrefix}: ${orParts[i]}`
          : orParts[i];
        const parsed = parseSingleAtom(rawAtom);
        if ("error" in parsed) return parsed;
        if (parsed.multiGroup) {
          if (parsed.multiGroup.length === 1 && parsed.multiGroup[0].mode === "any") {
            orClauses.push(...parsed.multiGroup[0].clauses);
          } else {
            return { error: `Cannot combine complex expression "${rawAtom}" inside OR.` };
          }
        } else {
          orClauses.push(...parsed.clauses);
        }
      }
      groups.push({ mode: "any", clauses: orClauses });
    } else {
      const parsed = parseSingleAtom(orParts[0]);
      if ("error" in parsed) return parsed;
      if (parsed.multiGroup) {
        groups.push(...parsed.multiGroup);
      } else {
        const last = groups[groups.length - 1];
        if (last && last.mode === "all") {
          last.clauses.push(...parsed.clauses);
        } else {
          groups.push({ mode: "all", clauses: parsed.clauses });
        }
      }
    }
  }

  if (groups.length === 0) return { error: "No valid conditions found." };
  for (const group of groups) {
    for (const clause of group.clauses) {
      const field = customField(clause.field);
      if (!field || !field.options.some(({ key }) => key === clause.value)) {
        return { error: `Unsupported condition field or value: "${clause.field}" (${String(clause.value)})` };
      }
    }
  }
  return { groups };
}

export interface BulkParseResult {
  rules: FinderCustomRule[];
  errors: { line: number; text: string; message: string }[];
}

export function parseBulkCustomRules(
  text: string,
  event: SunriseEvent,
  existingNames: readonly string[] = [],
): BulkParseResult {
  const lines = text.split(/\r?\n/);
  const rules: FinderCustomRule[] = [];
  const errors: { line: number; text: string; message: string }[] = [];
  const usedNames = new Set(existingNames.map((n) => n.trim().toLowerCase()));

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) return;

    let name = "";
    let formula = line;
    let note: string | undefined;

    if (line.includes("\t")) {
      const cols = line.split("\t").map((c) => c.trim()).filter(Boolean);
      if (cols.length >= 3) {
        name = `${cols[0]}: ${cols[1]}`;
        formula = cols[2];
        note = cols[3] || undefined;
      } else if (cols.length === 2) {
        name = cols[0];
        formula = cols[1];
      }
    } else if (line.includes("|")) {
      const cols = line.split("|").map((c) => c.trim()).filter(Boolean);
      if (cols.length >= 3) {
        name = `${cols[0]}: ${cols[1]}`;
        formula = cols[2];
        note = cols[3] || undefined;
      } else if (cols.length === 2) {
        name = cols[0];
        formula = cols[1];
      }
    }

    const parsed = parseCustomRuleFormula(formula);
    if ("error" in parsed) {
      errors.push({ line: idx + 1, text: line, message: parsed.error });
      return;
    }

    let finalName = (name || formula).slice(0, 80).trim();
    let suffix = 2;
    while (usedNames.has(finalName.toLowerCase())) {
      const base = (name || formula).slice(0, 74).trim();
      finalName = `${base} (${suffix++})`;
    }
    usedNames.add(finalName.toLowerCase());

    rules.push({
      id: `quick-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      name: finalName,
      ...(note ? { note: note.slice(0, 160) } : {}),
      events: [event],
      groups: parsed.groups,
    });
  });

  return { rules, errors };
}

const PLANET_SHORTHAND: Readonly<Record<string, string>> = {
  Sun: "Su",
  Moon: "Ch",
  Mars: "Ku",
  Mercury: "Bu",
  Jupiter: "Gu",
  Venus: "Sk",
  Saturn: "Sa",
  Rahu: "Ra",
  Ketu: "Ke",
};

export function formatClauseToFormula(clause: CustomClause): string | null {
  const prefix = clause.chart && clause.chart !== "D1" ? `${clause.chart}: ` : "";
  const f = clause.field;
  const v = clause.value;
  const neg = clause.negate;

  const dashaPlanet = /^dasha:(md|ad|pd)$/.exec(f);
  if (dashaPlanet) {
    const p = PLANET_SHORTHAND[String(v)];
    return p ? `${dashaPlanet[1].toUpperCase()} ${neg ? "notin" : "in"} ${p}` : null;
  }

  const dashaLord = /^dasha:(md|ad|pd):lord$/.exec(f);
  if (dashaLord) {
    return `${prefix}${dashaLord[1].toUpperCase()} ${neg ? "notin" : "in"} L${v}`;
  }

  const parivartana = /^classical:parivartana:(\d+)$/.exec(f);
  if (parivartana && !neg) {
    return `${prefix}Parivartana between L${parivartana[1]} and L${v}`;
  }

  const lordConj = /^classical:lord-conj:(\d+)$/.exec(f);
  if (lordConj) {
    return `${prefix}L${lordConj[1]} ${neg ? "noconjunct" : "conjunct"} L${v}`;
  }

  const lordConjPlanet = /^classical:lord-conj-planet:(\d+)$/.exec(f);
  if (lordConjPlanet) {
    const p2 = PLANET_SHORTHAND[String(v)];
    return p2 ? `${prefix}L${lordConjPlanet[1]} ${neg ? "noconjunct" : "conjunct"} ${p2}` : null;
  }

  const planetConjLord = /^classical:planet-conj-lord:([A-Za-z]+)$/.exec(f);
  if (planetConjLord) {
    const p1 = PLANET_SHORTHAND[planetConjLord[1]];
    return p1 ? `${prefix}${p1} ${neg ? "noconjunct" : "conjunct"} L${v}` : null;
  }

  const planetAssoc = /^classical:planet-(assoc|conj):([A-Za-z]+)$/.exec(f);
  if (planetAssoc) {
    const p1 = PLANET_SHORTHAND[planetAssoc[2]];
    const p2 = PLANET_SHORTHAND[String(v)];
    if (!p1 || !p2) return null;
    if (planetAssoc[1] === "assoc" && !neg) {
      return `${prefix}Association between ${p1} and ${p2}`;
    }
    return `${prefix}${p1} ${neg ? "noconjunct" : "conjunct"} ${p2}`;
  }

  const savGt = /^classical:sav-gt:(\d+)$/.exec(f);
  if (savGt && !neg) {
    return `SAV H${savGt[1]} > H${v}`;
  }

  const chandra = /^classical:chandra:([A-Za-z]+)$/.exec(f);
  if (chandra) {
    const p = PLANET_SHORTHAND[chandra[1]];
    return p ? `${prefix}${p} from Ch ${neg ? "notin" : "in"} H${v}` : null;
  }

  const bhavaMatch = /^bhava:(placement|lord_placement|rashi|lord_rashi|aspect|lord_aspect):([A-Za-z0-9]+):(require|exclude)$/.exec(f);
  if (bhavaMatch) {
    const [, kind, target, mode] = bhavaMatch;
    const req = mode === "require";
    if (kind === "placement" || kind === "rashi") {
      const p = PLANET_SHORTHAND[target];
      return p ? `${prefix}${p} ${req ? "in" : "notin"} ${kind === "rashi" ? "R" : "H"}${v}` : null;
    }
    if (kind === "lord_placement" || kind === "lord_rashi") {
      return `${prefix}L${target} ${req ? "in" : "notin"} ${kind === "lord_rashi" ? "R" : "H"}${v}`;
    }
    if (kind === "aspect") {
      const p = PLANET_SHORTHAND[target];
      return p ? `${prefix}${p} ${req ? "aspects" : "notaspects"} H${v}` : null;
    }
    if (kind === "lord_aspect" && /^\d+$/.test(target)) {
      return `${prefix}L${target} ${req ? "aspects" : "notaspects"} H${v}`;
    }
  }

  const avasthaMatch = /^bhava:avastha:(lord|planet):(combust|retrograde)$/.exec(f);
  if (avasthaMatch) {
    const [, who, kind] = avasthaMatch;
    const stateWord = kind === "combust" ? "Combust" : "Retrograde";
    if (who === "lord") return `${prefix}L${v} is not ${stateWord}`;
    const shortByIdx = ["Su", "Ch", "Ku", "Bu", "Gu", "Sk", "Sa", "Ra", "Ke"][Number(v) - 1];
    return shortByIdx ? `${prefix}${shortByIdx} is not ${stateWord}` : null;
  }

  const lordAspect = /^classical:lord-aspect:(\d+)$/.exec(f);
  if (lordAspect) {
    return `${prefix}L${lordAspect[1]} ${neg ? "notaspects" : "aspects"} L${v}`;
  }

  const planetAspect = /^classical:planet-aspect:([A-Za-z]+)$/.exec(f);
  if (planetAspect) {
    const p1 = PLANET_SHORTHAND[planetAspect[1]];
    const p2 = PLANET_SHORTHAND[String(v)];
    return p1 && p2 ? `${prefix}${p1} ${neg ? "notaspects" : "aspects"} ${p2}` : null;
  }

  const planetAspectLord = /^classical:planet-aspect-lord:([A-Za-z]+)$/.exec(f);
  if (planetAspectLord) {
    const p1 = PLANET_SHORTHAND[planetAspectLord[1]];
    return p1 ? `${prefix}${p1} ${neg ? "notaspects" : "aspects"} L${v}` : null;
  }

  const lordAspectPlanet = /^classical:lord-aspect-planet:(\d+)$/.exec(f);
  if (lordAspectPlanet) {
    const p2 = PLANET_SHORTHAND[String(v)];
    return p2 ? `${prefix}L${lordAspectPlanet[1]} ${neg ? "notaspects" : "aspects"} ${p2}` : null;
  }

  const strengthLord = /^classical:(?:strength|dignity):lord-(strong|weak|own|exalted|debilitated|nat-friend|nat-neutral|nat-enemy|pm-friendly|pm-gf|pm-friend|pm-neutral|pm-enemy|pm-ge)$/.exec(f);
  if (strengthLord) {
    const labelMap: Record<string, string> = {
      strong: "Strong",
      weak: "Weak",
      own: "Own",
      exalted: "Exalted",
      debilitated: "Debilitated",
      "nat-friend": "NatFriend",
      "nat-neutral": "NatNeutral",
      "nat-enemy": "NatEnemy",
      "pm-friendly": "Friendly",
      "pm-gf": "GF",
      "pm-friend": "F",
      "pm-neutral": "N",
      "pm-enemy": "E",
      "pm-ge": "GE",
    };
    return `${prefix}L${v} is ${neg ? "not " : ""}${labelMap[strengthLord[1]]}`;
  }

  const dignityPlanet = /^classical:dignity:planet-(own|exalted|debilitated|nat-friend|nat-neutral|nat-enemy|pm-friendly|pm-gf|pm-friend|pm-neutral|pm-enemy|pm-ge)$/.exec(f);
  if (dignityPlanet) {
    const p = PLANET_SHORTHAND[String(v)];
    const labelMap: Record<string, string> = {
      own: "Own",
      exalted: "Exalted",
      debilitated: "Debilitated",
      "nat-friend": "NatFriend",
      "nat-neutral": "NatNeutral",
      "nat-enemy": "NatEnemy",
      "pm-friendly": "Friendly",
      "pm-gf": "GF",
      "pm-friend": "F",
      "pm-neutral": "N",
      "pm-enemy": "E",
      "pm-ge": "GE",
    };
    return p ? `${prefix}${p} is ${neg ? "not " : ""}${labelMap[dignityPlanet[1]]}` : null;
  }

  return null;
}

export function formatRuleToFormula(rule: FinderCustomRule): string | null {
  if (!rule.groups.length) return null;
  const groupParts: string[] = [];
  for (const group of rule.groups) {
    const clauseParts: string[] = [];
    for (const clause of group.clauses) {
      const formatted = formatClauseToFormula(clause);
      if (!formatted) return null;
      clauseParts.push(formatted);
    }
    groupParts.push(clauseParts.join(group.mode === "any" ? " OR " : " AND "));
  }
  return groupParts.join(" AND ");
}
