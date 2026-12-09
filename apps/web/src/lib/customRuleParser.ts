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
  const bracketMatch = /^\[([DTP]\d+)\]\s*(.+)$/i.exec(raw.trim());
  if (bracketMatch) {
    const key = bracketMatch[1].toUpperCase();
    if (VALID_CHARTS.has(key)) {
      return { chart: key === "D1" ? undefined : (key as CustomChartKey), body: bracketMatch[2].trim() };
    }
  }
  const colonMatch = /^([DTP]\d+)\s*:\s*(.+)$/i.exec(raw.trim());
  if (colonMatch) {
    const key = colonMatch[1].toUpperCase();
    if (VALID_CHARTS.has(key)) {
      return { chart: key === "D1" ? undefined : (key as CustomChartKey), body: colonMatch[2].trim() };
    }
  }
  return { body: raw.trim() };
}

function parseScopedToken(rawToken: string): { chart?: CustomChartKey; token: string } {
  const m = /^(n|d|t|p|[dtp]\d+)\.([a-z0-9]+)$/i.exec(rawToken.trim());
  if (!m) return { token: rawToken.trim() };
  const prefix = m[1].toUpperCase();
  const normalized =
    prefix === "N" || prefix === "D" ? "D1"
      : prefix === "T" ? "T1"
        : prefix === "P" ? "P1"
          : prefix;
  if (!VALID_CHARTS.has(normalized)) return { token: rawToken.trim() };
  return { chart: normalized as CustomChartKey, token: m[2] };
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

  // 4. Association / PAC / Relation between <Lord|Planet|House|Rashi> and <Lord|Planet|House|Rashi>
  const assocMatch = /^(?:association|pac|relation)\s+(?:between\s+)?([a-z0-9]+)\s+(?:and|&|with)\s+([a-z0-9]+)$/i.exec(body);
  if (assocMatch) {
    const t1 = assocMatch[1];
    const t2 = assocMatch[2];
    const l1 = parseLord(t1);
    const l2 = parseLord(t2);
    const p1 = parsePlanet(t1);
    const p2 = parsePlanet(t2);
    const h1 = parseHouse(t1);
    const h2 = parseHouse(t2);
    const r1 = parseRashi(t1);
    const r2 = parseRashi(t2);

    if (l1 && l2) {
      return {
        clauses: [],
        multiGroup: [{
          mode: "any",
          clauses: [
            withChart({ field: `classical:lord-conj:${l1}`, value: l2, negate: false }, chart),
            withChart({ field: `classical:lord-aspect:${l1}`, value: l2, negate: false }, chart),
            withChart({ field: `classical:lord-aspect:${l2}`, value: l1, negate: false }, chart),
            withChart({ field: `classical:lord-in-sign:${l1}`, value: l2, negate: false }, chart),
            withChart({ field: `classical:lord-in-sign:${l2}`, value: l1, negate: false }, chart),
            withChart({ field: `classical:parivartana:${l1}`, value: l2, negate: false }, chart),
          ],
        }],
      };
    }
    if (p1 && p2) {
      return { clauses: [withChart({ field: `classical:planet-assoc:${p1}`, value: p2, negate: false }, chart)] };
    }
    const lord = l1 ?? l2;
    const planet = p1 ?? p2;
    if (lord && planet) {
      return {
        clauses: [],
        multiGroup: [{
          mode: "any",
          clauses: [
            withChart({ field: `classical:lord-is-planet:${lord}`, value: planet, negate: false }, chart),
            withChart({ field: `classical:lord-conj-planet:${lord}`, value: planet, negate: false }, chart),
            withChart({ field: `classical:lord-aspect-planet:${lord}`, value: planet, negate: false }, chart),
            withChart({ field: `classical:planet-aspect-lord:${planet}`, value: lord, negate: false }, chart),
            withChart({ field: `classical:planet-in-lord-sign:${planet}`, value: lord, negate: false }, chart),
            withChart({ field: `classical:lord-in-planet-sign:${lord}`, value: planet, negate: false }, chart),
          ],
        }],
      };
    }
    const house = h1 ?? h2;
    if (lord && house) {
      return {
        clauses: [],
        multiGroup: [{
          mode: "any",
          clauses: [
            withChart({ field: `bhava:lord_placement:${lord}:require`, value: house, negate: false }, chart),
            withChart({ field: `bhava:lord_aspect:${lord}:require`, value: house, negate: false }, chart),
            withChart({ field: `classical:lord-owns-house:${lord}`, value: house, negate: false }, chart),
          ],
        }],
      };
    }
    const rashi = r1 ?? r2;
    if (lord && rashi) {
      return {
        clauses: [],
        multiGroup: [{
          mode: "any",
          clauses: [
            withChart({ field: `bhava:lord_rashi:${lord}:require`, value: rashi, negate: false }, chart),
            withChart({ field: `classical:lord-aspect-rashi:${lord}`, value: rashi, negate: false }, chart),
            withChart({ field: `classical:lord-owns-rashi:${lord}`, value: rashi, negate: false }, chart),
          ],
        }],
      };
    }
    if (planet && house) {
      const clauses: CustomClause[] = [
        withChart({ field: `bhava:placement:${planet}:require`, value: house, negate: false }, chart),
      ];
      const aspectKey = `bhava:aspect:${planet}:require`;
      if (customField(aspectKey)) {
        clauses.push(withChart({ field: aspectKey, value: house, negate: false }, chart));
      }
      clauses.push(withChart({ field: `classical:planet-owns-house:${planet}`, value: house, negate: false }, chart));
      return { clauses: [], multiGroup: [{ mode: "any", clauses }] };
    }
    if (planet && rashi) {
      return {
        clauses: [],
        multiGroup: [{
          mode: "any",
          clauses: [
            withChart({ field: `bhava:rashi:${planet}:require`, value: rashi, negate: false }, chart),
            withChart({ field: `classical:planet-aspect-rashi:${planet}`, value: rashi, negate: false }, chart),
            withChart({ field: `classical:planet-owns-rashi:${planet}`, value: rashi, negate: false }, chart),
          ],
        }],
      };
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

  // 5a-0. Shadbala Lord Comparison: Shadbala L1 > L6
  const shadbalaGtMatch = /^shadbala\s+(l\d+|lord\s*\d+)\s*>\s*(l\d+|lord\s*\d+)$/i.exec(body);
  if (shadbalaGtMatch) {
    const l1 = parseLord(shadbalaGtMatch[1]);
    const l2 = parseLord(shadbalaGtMatch[2]);
    if (l1 && l2) {
      return { clauses: [withChart({ field: `classical:shadbala-lord-gt:${l1}`, value: l2, negate: false }, chart)] };
    }
  }

  // 5a-1. Multi-malefic occupancy & malefic aspect on house
  const multiMalMatch = /^(?:2\+|two\+|malefics\s*\(2\+\))\s*(?:malefics\s+)?in\s+(h\d+|house\s*\d+)$/i.exec(body);
  if (multiMalMatch) {
    const h = parseHouse(multiMalMatch[1]);
    if (h) return { clauses: [withChart({ field: "classical:house-malefics-2plus", value: h, negate: false }, chart)] };
  }
  const malAspectMatch = /^malefics?\s+aspects?\s+(h\d+|house\s*\d+)$/i.exec(body);
  if (malAspectMatch) {
    const h = parseHouse(malAspectMatch[1]);
    if (h) return { clauses: [withChart({ field: "classical:house-malefic-aspect", value: h, negate: false }, chart)] };
  }

  // 5a. Transit Panchanga & Tara Bala: Tara|Vara|Tithi|Nakshatra in|notin <value>
  const panMatch = /^(tara|vara|tithi|nakshatra)\s+(is\s+not|notin|not\s+in|is|in)\s+([a-z0-9\s-]+)$/i.exec(body);
  if (panMatch) {
    const kind = panMatch[1].toLowerCase();
    const op = panMatch[2].toLowerCase();
    const negate = op === "notin" || op === "not in" || op === "is not";
    const rawVal = panMatch[3].trim();
    const valNorm = rawVal.toLowerCase().replace(/[\s_-]+/g, "");

    if (kind === "tara") {
      if (valNorm === "good" || valNorm === "favorable") {
        const goodNums = [2, 4, 6, 8, 9];
        if (!negate) {
          return {
            clauses: [],
            multiGroup: [{ mode: "any", clauses: goodNums.map((v) => ({ field: "classical:transit:tara", value: v, negate: false })) }],
          };
        }
        return { clauses: [1, 3, 5, 7].map((v) => ({ field: "classical:transit:tara", value: v, negate: false })) };
      }
      const taraMap: Record<string, number> = {
        "1": 1, janma: 1, "2": 2, sampat: 2, "3": 3, vipat: 3, "4": 4, kshema: 4,
        "5": 5, pratyak: 5, pratyari: 5, "6": 6, sadhana: 6, "7": 7, naidhana: 7, vadha: 7,
        "8": 8, mitra: 8, "9": 9, paramamitra: 9,
      };
      const num = taraMap[valNorm];
      if (num) return { clauses: [{ field: "classical:transit:tara", value: num, negate }] };
    }

    if (kind === "vara") {
      const varaMap: Record<string, string> = {
        sun: "Ravivara", sunday: "Ravivara", ravi: "Ravivara", ravivara: "Ravivara",
        mon: "Somavara", monday: "Somavara", soma: "Somavara", somavara: "Somavara",
        tue: "Mangalavara", tuesday: "Mangalavara", mangala: "Mangalavara", mangalavara: "Mangalavara", kuja: "Mangalavara",
        wed: "Budhavara", wednesday: "Budhavara", budha: "Budhavara", budhavara: "Budhavara",
        thu: "Guruvara", thursday: "Guruvara", guru: "Guruvara", guruvara: "Guruvara",
        fri: "Shukravara", friday: "Shukravara", shukra: "Shukravara", shukravara: "Shukravara",
        sat: "Shanivara", saturday: "Shanivara", shani: "Shanivara", shanivara: "Shanivara",
      };
      const vName = varaMap[valNorm];
      if (vName) return { clauses: [{ field: "classical:transit:vara", value: vName, negate }] };
    }

    if (kind === "tithi") {
      const num = Number(rawVal);
      if (Number.isInteger(num) && num >= 1 && num <= 30) {
        return { clauses: [{ field: "classical:transit:tithi", value: num, negate }] };
      }
    }

    if (kind === "nakshatra") {
      const nakList = [
        "ashwini", "bharani", "krittika", "rohini", "mrigashirsha", "ardra", "punarvasu", "pushya", "ashlesha",
        "magha", "purvaphalguni", "uttaraphalguni", "hasta", "chitra", "swati", "vishakha", "anuradha", "jyeshtha",
        "mula", "purvaashadha", "uttaraashadha", "shravana", "dhanishta", "shatabhisha", "purvabhadrapada", "uttarabhadrapada", "revati",
      ];
      const num = Number(rawVal);
      if (Number.isInteger(num) && num >= 1 && num <= 27) {
        return { clauses: [{ field: "classical:transit:nakshatra", value: num, negate }] };
      }
      const idx = nakList.indexOf(valNorm);
      if (idx !== -1) {
        return { clauses: [{ field: "classical:transit:nakshatra", value: idx + 1, negate }] };
      }
    }
  }

  // 5b. Placement from Reference Anchor: <Planet|Lord> from JR|JL|TR|TL|PR|PL|Ch|<Planet>|<Lx>|<Hx>|[Chart.]<Anchor> in|notin H<n>
  const chandraMatch = /^([a-z0-9.]+)\s+from\s+([a-z0-9.]+)\s+(notin|not\s+in|in)\s+(h\d+)$/i.exec(body);
  if (chandraMatch) {
    const subjScoped = parseScopedToken(chandraMatch[1]);
    const planet = parsePlanet(subjScoped.token);
    const subjLord = parseLord(subjScoped.token);
    const subjCode = planet ?? (subjLord ? `L${subjLord}` : null);
    const anchorRaw = chandraMatch[2];
    const anchorScoped = parseScopedToken(anchorRaw);
    const anchorToken = anchorScoped.token.toLowerCase();
    const op = chandraMatch[3].toLowerCase();
    const negate = op !== "in";
    const house = parseHouse(chandraMatch[4]);
    if (subjCode && house) {
      if (anchorScoped.chart && (anchorToken === "l" || anchorToken === "lagna" || anchorToken === "ch" || anchorToken === "moon" || anchorToken === "chandra")) {
        const leftChart = subjScoped.chart ?? chart ?? "D1";
        const kind = anchorToken === "l" || anchorToken === "lagna" ? "from-lagna" : "from-ch";
        return { clauses: [{ field: `xchart:${leftChart}:${anchorScoped.chart}:${kind}:${subjCode}`, value: house, negate }] };
      }
      if (planet && /^(jr|jl|tr|tl|pr|pl|ch|moon|chandra)$/i.test(anchorRaw)) {
        const field = (anchorToken === "jr" || anchorToken === "ch" || anchorToken === "moon" || anchorToken === "chandra")
          ? `classical:chandra:${planet}`
          : `classical:from-${anchorToken}:${planet}`;
        return { clauses: [withChart({ field, value: house, negate }, subjScoped.chart ?? chart)] };
      }
      const anchorPlanet = parsePlanet(anchorScoped.token);
      const anchorLord = parseLord(anchorScoped.token);
      const anchorHouse = parseHouse(anchorScoped.token);
      const anchorCode =
        (anchorToken === "l" || anchorToken === "lagna") ? "lagna"
          : anchorPlanet ? anchorPlanet
            : anchorLord ? `L${anchorLord}`
              : anchorHouse ? `H${anchorHouse}`
                : null;
      if (anchorCode) {
        const leftChart = subjScoped.chart ?? chart ?? "D1";
        const rightChart = anchorScoped.chart ?? chart ?? "D1";
        return { clauses: [{ field: `xchart:${leftChart}:${rightChart}:from-${anchorCode}:${subjCode}`, value: house, negate }] };
      }
    }
  }

  // 6. Placement: <Planet|Lord> in|notin <H1..H12 | R1..R12> (supports dot-notation e.g. T.Gu in N.H5)
  const placeMatch = /^([a-z0-9.]+)\s+(notin|not\s+in|in)\s+([a-z0-9.]+)$/i.exec(body);
  if (placeMatch) {
    const subjScoped = parseScopedToken(placeMatch[1]);
    const targetScoped = parseScopedToken(placeMatch[3]);
    const op = placeMatch[2].toLowerCase();
    const required = op === "in";
    const house = parseHouse(targetScoped.token);
    const rashi = parseRashi(targetScoped.token);
    const planet = parsePlanet(subjScoped.token);
    const lord = parseLord(subjScoped.token);

    if ((planet || lord) && house && (subjScoped.chart || targetScoped.chart)) {
      const leftChart = subjScoped.chart ?? chart ?? "D1";
      const rightChart = targetScoped.chart ?? chart ?? "D1";
      if (leftChart !== rightChart || targetScoped.chart?.startsWith("T") || targetScoped.chart?.startsWith("P")) {
        const subjCode = planet ?? `L${lord}`;
        return { clauses: [{ field: `xchart:${leftChart}:${rightChart}:in-house:${subjCode}`, value: house, negate: !required }] };
      }
    }

    const effChart = subjScoped.chart ?? targetScoped.chart ?? chart;
    if (planet && house) {
      return { clauses: [withChart({ field: `bhava:placement:${planet}:${required ? "require" : "exclude"}`, value: house, negate: false }, effChart)] };
    }
    if (lord && house) {
      return { clauses: [withChart({ field: `bhava:lord_placement:${lord}:${required ? "require" : "exclude"}`, value: house, negate: false }, effChart)] };
    }
    if (planet && rashi) {
      return { clauses: [withChart({ field: `bhava:rashi:${planet}:${required ? "require" : "exclude"}`, value: rashi, negate: false }, effChart)] };
    }
    if (lord && rashi) {
      return { clauses: [withChart({ field: `bhava:lord_rashi:${lord}:${required ? "require" : "exclude"}`, value: rashi, negate: false }, effChart)] };
    }
  }

  // 7. Aspect: <Planet|Lord> aspects|notaspects <H1..H12 | R1..R12 | L1..L12 | Planet> (supports dot-notation e.g. T9.Gu aspects D9.Sk)
  const aspectMatch = /^([a-z0-9.]+)\s+(notaspects|not\s+aspects|aspects|aspect)\s+([a-z0-9.]+)$/i.exec(body);
  if (aspectMatch) {
    const subjScoped = parseScopedToken(aspectMatch[1]);
    const targetScoped = parseScopedToken(aspectMatch[3]);
    const op = aspectMatch[2].toLowerCase();
    const required = !op.startsWith("not");
    const house = parseHouse(targetScoped.token);
    const rashi = parseRashi(targetScoped.token);
    const planet = parsePlanet(subjScoped.token);
    const lord = parseLord(subjScoped.token);
    const targetLord = parseLord(targetScoped.token);
    const targetPlanet = parsePlanet(targetScoped.token);

    if ((planet || lord) && (subjScoped.chart || targetScoped.chart)) {
      const leftChart = subjScoped.chart ?? chart ?? "D1";
      const rightChart = targetScoped.chart ?? chart ?? "D1";
      if (leftChart !== rightChart || (house && (targetScoped.chart?.startsWith("T") || targetScoped.chart?.startsWith("P")))) {
        const subjCode = planet ?? `L${lord}`;
        if (house) {
          return { clauses: [{ field: `xchart:${leftChart}:${rightChart}:aspects-house:${subjCode}`, value: house, negate: !required }] };
        }
        if (targetPlanet) {
          return { clauses: [{ field: `xchart:${leftChart}:${rightChart}:aspects-planet:${subjCode}`, value: targetPlanet, negate: !required }] };
        }
        if (targetLord) {
          return { clauses: [{ field: `xchart:${leftChart}:${rightChart}:aspects-lord:${subjCode}`, value: targetLord, negate: !required }] };
        }
      }
    }

    const effChart = subjScoped.chart ?? targetScoped.chart ?? chart;
    if (planet && house) {
      const fieldKey = `bhava:aspect:${planet}:${required ? "require" : "exclude"}`;
      if (!customField(fieldKey)) {
        return { error: `${planet} does not have Graha Drishti (house aspect) defined in this system.` };
      }
      return { clauses: [withChart({ field: fieldKey, value: house, negate: false }, effChart)] };
    }
    if (planet && rashi) {
      return { clauses: [withChart({ field: `classical:planet-aspect-rashi:${planet}`, value: rashi, negate: !required }, effChart)] };
    }
    if (lord && rashi) {
      return { clauses: [withChart({ field: `classical:lord-aspect-rashi:${lord}`, value: rashi, negate: !required }, effChart)] };
    }
    if (lord && house) {
      return { clauses: [withChart({ field: `bhava:lord_aspect:${lord}:${required ? "require" : "exclude"}`, value: house, negate: false }, effChart)] };
    }
    if (lord && targetLord) {
      return { clauses: [withChart({ field: `classical:lord-aspect:${lord}`, value: targetLord, negate: !required }, effChart)] };
    }
    if (planet && targetPlanet) {
      return { clauses: [withChart({ field: `classical:planet-aspect:${planet}`, value: targetPlanet, negate: !required }, effChart)] };
    }
    if (planet && targetLord) {
      return { clauses: [withChart({ field: `classical:planet-aspect-lord:${planet}`, value: targetLord, negate: !required }, effChart)] };
    }
    if (lord && targetPlanet) {
      return { clauses: [withChart({ field: `classical:lord-aspect-planet:${lord}`, value: targetPlanet, negate: !required }, effChart)] };
    }
  }

  // 8. Conjunction: <LordA> conjunct|noconjunct <LordB> | <PlanetA> conjunct|noconjunct <PlanetB> | <Planet|Lord> conjunct|noconjunct H<n>
  const conjMatch = /^([a-z0-9.]+)\s+(noconjunct|not\s+conjunct|notconjunct|conjunct|conj|with)\s+([a-z0-9.]+)$/i.exec(body);
  if (conjMatch) {
    const subjScoped = parseScopedToken(conjMatch[1]);
    const targetScoped = parseScopedToken(conjMatch[3]);
    const op = conjMatch[2].toLowerCase();
    const required = !op.startsWith("no");
    const house = parseHouse(targetScoped.token);
    const p1 = parsePlanet(subjScoped.token);
    const l1 = parseLord(subjScoped.token);
    const l2 = parseLord(targetScoped.token);
    const p2 = parsePlanet(targetScoped.token);

    if ((p1 || l1) && (subjScoped.chart || targetScoped.chart)) {
      const leftChart = subjScoped.chart ?? chart ?? "D1";
      const rightChart = targetScoped.chart ?? chart ?? "D1";
      if (leftChart !== rightChart || (house && (targetScoped.chart?.startsWith("T") || targetScoped.chart?.startsWith("P")))) {
        const subjCode = p1 ?? `L${l1}`;
        if (house) {
          return { clauses: [{ field: `xchart:${leftChart}:${rightChart}:conj-house:${subjCode}`, value: house, negate: !required }] };
        }
        if (p2) {
          return { clauses: [{ field: `xchart:${leftChart}:${rightChart}:conj-planet:${subjCode}`, value: p2, negate: !required }] };
        }
        if (l2) {
          return { clauses: [{ field: `xchart:${leftChart}:${rightChart}:conj-lord:${subjCode}`, value: l2, negate: !required }] };
        }
      }
    }

    const effChart = subjScoped.chart ?? targetScoped.chart ?? chart;
    if (p1 && house) {
      return { clauses: [withChart({ field: `bhava:conjunction:${p1}:${required ? "require" : "exclude"}`, value: house, negate: false }, effChart)] };
    }
    if (l1 && house) {
      return { clauses: [withChart({ field: `bhava:lord_conjunction:${l1}:${required ? "require" : "exclude"}`, value: house, negate: false }, effChart)] };
    }
    if (l1 && l2) {
      return { clauses: [withChart({ field: `classical:lord-conj:${l1}`, value: l2, negate: !required }, effChart)] };
    }
    if (p1 && p2) {
      return { clauses: [withChart({ field: `classical:planet-conj:${p1}`, value: p2, negate: !required }, effChart)] };
    }
    if (l1 && p2) {
      return { clauses: [withChart({ field: `classical:lord-conj-planet:${l1}`, value: p2, negate: !required }, effChart)] };
    }
    if (p1 && l2) {
      return { clauses: [withChart({ field: `classical:planet-conj-lord:${p1}`, value: l2, negate: !required }, effChart)] };
    }
  }

  // 9. Dignity & Strength: <Lord|Planet> is [not] Strong|Weak|Own|Exalted|Debilitated|Combust|Retrograde|F|GF|N|E|GE|Friendly|Friend|Neutral|Enemy|NatFriend|NatNeutral|NatEnemy
  const stateMatch = /^([a-z0-9.]+)\s+(?:is\s+)(not\s+)?(strong|weak|own(?:\s+sign)?|swakshetra|exalted|uccha|uchcha|debilitated|neecha|combust|astangata|ashtangatha|retrograde|vakri|great\s+friend|gf|friendly|friend|mitra|neutral|sama|great\s+enemy|ge|enemy|shatru|natural\s+friend|natfriend|nf|natural\s+neutral|natneutral|nn|natural\s+enemy|natenemy|ne|f|n|e)$/i.exec(body);
  if (stateMatch) {
    const subjScoped = parseScopedToken(stateMatch[1]);
    const effChart = subjScoped.chart ?? chart;
    const subj = subjScoped.token;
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
      if (state === "strong") return { clauses: [withChart({ field: "classical:strength:lord-strong", value: lord, negate }, effChart)] };
      if (state === "weak") return { clauses: [withChart({ field: "classical:strength:lord-weak", value: lord, negate }, effChart)] };
      if (state.startsWith("own") || state === "swakshetra") return { clauses: [withChart({ field: "classical:dignity:lord-own", value: lord, negate }, effChart)] };
      if (state === "exalted" || state === "uccha" || state === "uchcha") return { clauses: [withChart({ field: "classical:dignity:lord-exalted", value: lord, negate }, effChart)] };
      if (state === "debilitated" || state === "neecha") return { clauses: [withChart({ field: "classical:dignity:lord-debilitated", value: lord, negate }, effChart)] };
      if (state === "combust" || state === "astangata" || state === "ashtangatha") {
        return { clauses: [withChart({ field: "classical:dignity:lord-combust", value: lord, negate }, effChart)] };
      }
      if (state === "retrograde" || state === "vakri") {
        return { clauses: [withChart({ field: "classical:dignity:lord-retrograde", value: lord, negate }, effChart)] };
      }
      if (maitriSuffix) return { clauses: [withChart({ field: `classical:dignity:lord-${maitriSuffix}`, value: lord, negate }, effChart)] };
    }
    if (planet) {
      if (state === "strong") return { clauses: [withChart({ field: "classical:strength:planet-strong", value: planet, negate }, effChart)] };
      if (state === "weak") return { clauses: [withChart({ field: "classical:strength:planet-weak", value: planet, negate }, effChart)] };
    }
    if (planet && !["Rahu", "Ketu"].includes(planet)) {
      if (state.startsWith("own") || state === "swakshetra") return { clauses: [withChart({ field: "classical:dignity:planet-own", value: planet, negate }, effChart)] };
      if (state === "exalted" || state === "uccha" || state === "uchcha") return { clauses: [withChart({ field: "classical:dignity:planet-exalted", value: planet, negate }, effChart)] };
      if (state === "debilitated" || state === "neecha") return { clauses: [withChart({ field: "classical:dignity:planet-debilitated", value: planet, negate }, effChart)] };
      if (state === "combust" || state === "astangata" || state === "ashtangatha") {
        return { clauses: [withChart({ field: "classical:dignity:planet-combust", value: planet, negate }, effChart)] };
      }
      if (state === "retrograde" || state === "vakri") {
        return { clauses: [withChart({ field: "classical:dignity:planet-retrograde", value: planet, negate }, effChart)] };
      }
      if (maitriSuffix) return { clauses: [withChart({ field: `classical:dignity:planet-${maitriSuffix}`, value: planet, negate }, effChart)] };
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

  const shadbalaGt = /^classical:shadbala-lord-gt:(\d+)$/.exec(f);
  if (shadbalaGt && !neg) {
    return `${prefix}Shadbala L${shadbalaGt[1]} > L${v}`;
  }

  if (f === "classical:strength:planet-strong" || f === "classical:strength:planet-weak") {
    const st = f.endsWith("strong") ? "Strong" : "Weak";
    return `${prefix}${v} ${neg ? "is not" : "is"} ${st}`;
  }

  if (f === "classical:house-malefics-2plus" && !neg) {
    return `${prefix}2+ Malefics in H${v}`;
  }

  if (f === "classical:house-malefic-aspect" && !neg) {
    return `${prefix}Malefic aspects H${v}`;
  }

  const transitPan = /^classical:transit:(tara|vara|tithi|nakshatra)$/.exec(f);
  if (transitPan) {
    const name = transitPan[1][0].toUpperCase() + transitPan[1].slice(1);
    return `${name} ${neg ? "notin" : "in"} ${v}`;
  }

  const chandra = /^classical:chandra:([A-Za-z]+)$/.exec(f);
  if (chandra) {
    const p = PLANET_SHORTHAND[chandra[1]];
    return p ? `${prefix}${p} from JR ${neg ? "notin" : "in"} H${v}` : null;
  }

  const fromAnchor = /^classical:from-(jl|tr|tl|pr|pl):([A-Za-z]+)$/.exec(f);
  if (fromAnchor) {
    const p = PLANET_SHORTHAND[fromAnchor[2]];
    return p ? `${prefix}${p} from ${fromAnchor[1].toUpperCase()} ${neg ? "notin" : "in"} H${v}` : null;
  }

  if (f.startsWith("xchart:")) {
    const [, leftChart, rightChart, op, subj] = f.split(":");
    const subjText = /^L\d+$/.test(subj) ? subj : PLANET_SHORTHAND[subj];
    if (!subjText) return null;
    if (op === "in-house") return `${leftChart}.${subjText} ${neg ? "notin" : "in"} ${rightChart}.H${v}`;
    if (op === "from-lagna") return `${leftChart}.${subjText} from ${rightChart}.L ${neg ? "notin" : "in"} H${v}`;
    if (op === "from-ch") return `${leftChart}.${subjText} from ${rightChart}.Ch ${neg ? "notin" : "in"} H${v}`;
    if (op.startsWith("from-")) {
      const anchor = op.slice("from-".length);
      const anchorText = /^(H|L)\d+$/.test(anchor) ? anchor : PLANET_SHORTHAND[anchor];
      if (!anchorText) return null;
      if (leftChart === "D1" && rightChart === "D1") {
        return `${subjText} from ${anchorText} ${neg ? "notin" : "in"} H${v}`;
      }
      return `${leftChart}.${subjText} from ${rightChart}.${anchorText} ${neg ? "notin" : "in"} H${v}`;
    }
    if (op === "aspects-house") return `${leftChart}.${subjText} ${neg ? "notaspects" : "aspects"} ${rightChart}.H${v}`;
    if (op === "aspects-planet") {
      const p2 = PLANET_SHORTHAND[String(v)];
      return p2 ? `${leftChart}.${subjText} ${neg ? "notaspects" : "aspects"} ${rightChart}.${p2}` : null;
    }
    if (op === "aspects-lord") return `${leftChart}.${subjText} ${neg ? "notaspects" : "aspects"} ${rightChart}.L${v}`;
    if (op === "conj-house") return `${leftChart}.${subjText} ${neg ? "noconjunct" : "conjunct"} ${rightChart}.H${v}`;
    if (op === "conj-planet") {
      const p2 = PLANET_SHORTHAND[String(v)];
      return p2 ? `${leftChart}.${subjText} ${neg ? "noconjunct" : "conjunct"} ${rightChart}.${p2}` : null;
    }
    if (op === "conj-lord") return `${leftChart}.${subjText} ${neg ? "noconjunct" : "conjunct"} ${rightChart}.L${v}`;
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

  const planetAspectRashi = /^classical:planet-aspect-rashi:([A-Za-z]+)$/.exec(f);
  if (planetAspectRashi) {
    const p1 = PLANET_SHORTHAND[planetAspectRashi[1]];
    return p1 ? `${prefix}${p1} ${neg ? "notaspects" : "aspects"} R${v}` : null;
  }

  const lordAspectRashi = /^classical:lord-aspect-rashi:(\d+)$/.exec(f);
  if (lordAspectRashi) {
    return `${prefix}L${lordAspectRashi[1]} ${neg ? "notaspects" : "aspects"} R${v}`;
  }

  const lordAspectPlanet = /^classical:lord-aspect-planet:(\d+)$/.exec(f);
  if (lordAspectPlanet) {
    const p2 = PLANET_SHORTHAND[String(v)];
    return p2 ? `${prefix}L${lordAspectPlanet[1]} ${neg ? "notaspects" : "aspects"} ${p2}` : null;
  }

  const strengthLord = /^classical:(?:strength|dignity):lord-(strong|weak|own|exalted|debilitated|combust|retrograde|nat-friend|nat-neutral|nat-enemy|pm-friendly|pm-gf|pm-friend|pm-neutral|pm-enemy|pm-ge)$/.exec(f);
  if (strengthLord) {
    const labelMap: Record<string, string> = {
      strong: "Strong",
      weak: "Weak",
      own: "Own",
      exalted: "Exalted",
      debilitated: "Debilitated",
      combust: "Combust",
      retrograde: "Retrograde",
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

  const dignityPlanet = /^classical:dignity:planet-(own|exalted|debilitated|combust|retrograde|nat-friend|nat-neutral|nat-enemy|pm-friendly|pm-gf|pm-friend|pm-neutral|pm-enemy|pm-ge)$/.exec(f);
  if (dignityPlanet) {
    const p = PLANET_SHORTHAND[String(v)];
    const labelMap: Record<string, string> = {
      own: "Own",
      exalted: "Exalted",
      debilitated: "Debilitated",
      combust: "Combust",
      retrograde: "Retrograde",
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
