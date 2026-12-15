import * as panchangam from "@engine";

export interface FullPosition {
  longitude: number;
  latitude: number;
  distance: number;
  longitudeSpeed: number;
  latitudeSpeed: number;
  distanceSpeed: number;
}

export interface HouseCuspsJson {
  cusps: number[];
  ascendant: number;
  midheaven: number;
}

export interface VargaChartJson {
  varga: string;
  grahaPositions: Record<string, FullPosition>;
  chayaGrahaPositions: Record<string, FullPosition>;
  aprakashaGrahaPositions: Record<string, FullPosition>;
  upagrahaPositions: Record<string, FullPosition>;
  extendedGrahaPositions: Record<string, FullPosition>;
  houseCusps: HouseCuspsJson;
  cuspToRashi: Record<string, string>;
  rashiToCusp: Record<string, string>;
  displayableToRashi: Record<string, string>;
  cuspToDisplayable: Record<string, string[]>;
}

export interface SnapshotPanchanga {
  jd: number;
  vaara: string;
  tithi: string;
  nakshatra: string;
  pada: string;
  yoga: string;
  karana: string;
}

export interface PanchangaSummary {
  jd: number;
  tzOffset: number;
  sakaSamvat: string;
  kaliYear: number;
  ayana: string;
  ritu: string;
  suryaMasa: string;
  chandraMasa: string;
  isAdhikaMasa: boolean;
  masaAdhipati: string;
  sunrise: number;
  sunset: number;
  moonrise: number;
  moonset: number;
  nextdaySunrise: number;
  dinamana: number;
  ratrimana: number;
  prevNewMoonEpoch: number;
  nextNewMoonEpoch: number;
  sunrisePanchanga: SnapshotPanchanga;
  epochPanchanga: SnapshotPanchanga;
}

export interface ItemEndTime {
  item: string;
  endTime: number;
}

export interface MuhurthaWindow {
  item: string;
  startTime: number;
  endTime: number;
}

export interface PanchaDashaMuhurthaEntry {
  index: number;
  isInAuspicious: boolean;
  startjd: number;
  endjd: number;
  lord: string;
}

export interface HoraEntry {
  index: number;
  startjd: number;
  endjd: number;
  lord: string;
}

export interface AdvancedPanchangaJson {
  panchanga: PanchangaSummary;
  tithiWithEndTimes: ItemEndTime[];
  nakshatraWithEndTimes: ItemEndTime[];
  yogaWithEndTimes: ItemEndTime[];
  karanaWithEndTimes: ItemEndTime[];
  ascendantChanges: ItemEndTime[];
  muhurthas: Record<string, MuhurthaWindow>;
  panchaDashaMuhurtha: PanchaDashaMuhurthaEntry[];
  equalHoraSequence: HoraEntry[];
  unequalHoraSequence: HoraEntry[];
}

export interface HoroscopeSuiteResponse {
  chakra: Record<string, VargaChartJson>;
  advancedPanchanga: AdvancedPanchangaJson;
}

export const ALL_VARGA_ORDER = [
  "d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9", "d10",
  "d11", "d12", "d16", "d20", "d24", "d27", "d30", "d40", "d45", "d60",
] as const;

export const VARGA_LABELS: Record<string, string> = {
  d1: "D1 • Rashi",
  d2: "D2 • Hora",
  d3: "D3 • Drekkana",
  d4: "D4 • Chaturthamsha",
  d5: "D5 • Panchamsha",
  d6: "D6 • Shashthamsha",
  d7: "D7 • Saptamsha",
  d8: "D8 • Ashtamsha",
  d9: "D9 • Navamsha",
  d10: "D10 • Dashamsha",
  d11: "D11 • Ekadashamsha",
  d12: "D12 • Dwadashamsha",
  d16: "D16 • Shodashamsha",
  d20: "D20 • Vimshamsha",
  d24: "D24 • Chaturvimshamsha",
  d27: "D27 • Nakshatramsha",
  d30: "D30 • Trimshamsha",
  d40: "D40 • Khavedamsha",
  d45: "D45 • Akshavedamsha",
  d60: "D60 • Shashtiamsha",
};

export const RASHI_ORDER = [
  "mesha", "vrishabha", "mithuna", "karka", "simha", "kanya",
  "tula", "vrischika", "dhanu", "makara", "kumbha", "meena",
] as const;

export const RASHI_DISPLAY: Record<string, string> = {
  mesha: "Mesha (Ar)",
  vrishabha: "Vrishabha (Ta)",
  mithuna: "Mithuna (Ge)",
  karka: "Karka (Ca)",
  simha: "Simha (Le)",
  kanya: "Kanya (Vi)",
  tula: "Tula (Li)",
  vrischika: "Vrischika (Sc)",
  dhanu: "Dhanu (Sg)",
  makara: "Makara (Cp)",
  kumbha: "Kumbha (Aq)",
  meena: "Meena (Pi)",
};

export const BODY_SHORT: Record<string, string> = {
  surya: "Su", chandra: "Mo", mangal: "Ma", budha: "Me",
  guru: "Ju", shukra: "Ve", shani: "Sa", rahu: "Ra", ketu: "Ke",
  uranus: "Ur", neptune: "Ne", pluto: "Pl",
  dhuma: "Dh", vyatipata: "Vy", parivesha: "Pv", indrachapa: "Ic", upaketu: "Uk",
  kaala: "Kl", mrityu: "Mr", arthaprahaara: "Ap", yamaghantaka: "Ym",
  gulika: "Gu", maandi: "Md", praanapada: "Pp", kodanda: "Kd", paridhi: "Pd",
};

export function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
}

export function formatDegMin(lon: number): string {
  const norm = ((lon % 360) + 360) % 360;
  const inSign = norm % 30;
  const deg = Math.floor(inSign);
  const min = Math.floor((inSign - deg) * 60);
  const sec = Math.floor(((inSign - deg) * 60 - min) * 60);
  return `${String(deg).padStart(2, "0")}°${String(min).padStart(2, "0")}'${String(sec).padStart(2, "0")}"`;
}

export function jdToLocalTimeString(jd: number, tzOffsetHours: number): string {
  if (!Number.isFinite(jd)) return "—";
  const unixMs = (jd - 2440587.5) * 86400000 + tzOffsetHours * 3600000;
  const d = new Date(unixMs);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const ss = String(d.getUTCSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export function jdToLocalDateTimeString(jd: number, tzOffsetHours: number): string {
  if (!Number.isFinite(jd)) return "—";
  const unixMs = (jd - 2440587.5) * 86400000 + tzOffsetHours * 3600000;
  const d = new Date(unixMs);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  return `${dd}-${mo}-${yyyy} ${jdToLocalTimeString(jd, tzOffsetHours)}`;
}

export function formatDaysDuration(days: number): string {
  if (!Number.isFinite(days) || days < 0) return "—";
  const totalMin = Math.round(days * 24 * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export interface SuiteQueryInput {
  date: string; // yyyy-mm-dd
  time: string; // HH:MM or HH:MM:SS
  lat: number;
  lon: number;
  altitude: number;
  tzOffset: number;
  ayanMode: number;
}

export function computeHoroscopeSuite(input: SuiteQueryInput): HoroscopeSuiteResponse {
  const [year, month, day] = input.date.split("-").map(Number);
  const [hh, mm, ss = 0] = input.time.split(":").map(Number);
  const localHours = hh + mm / 60 + ss / 3600;
  const localJd = panchangam.p_julday(year, month, day, localHours, 1);
  const utJd = localJd - input.tzOffset / 24;

  const fn = (panchangam as unknown as Record<string, unknown>).calculate_horoscope_response;
  if (typeof fn !== "function") {
    throw new Error("Engine WASM is missing calculate_horoscope_response. Please rebuild engine.");
  }

  const raw = (fn as (
    jd: number,
    lat: number,
    lon: number,
    alt: number,
    tz: number,
    ayan: number,
  ) => HoroscopeSuiteResponse)(utJd, input.lat, input.lon, input.altitude, input.tzOffset, input.ayanMode);

  return raw;
}

export function detectVargottama(chakra: Record<string, VargaChartJson>): Array<{
  body: string;
  rashi: string;
  matchCount: number;
  matchedVargas: string[];
}> {
  const d1 = chakra.d1;
  if (!d1) return [];
  const coreBodies = [
    ...Object.keys(d1.grahaPositions),
    ...Object.keys(d1.chayaGrahaPositions),
  ];
  return coreBodies
    .map((body) => {
      const rashi = d1.displayableToRashi[body];
      const matchedVargas = ALL_VARGA_ORDER.filter(
        (vk) => chakra[vk]?.displayableToRashi[body] === rashi,
      );
      return {
        body,
        rashi,
        matchCount: matchedVargas.length,
        matchedVargas,
      };
    })
    .sort((a, b) => b.matchCount - a.matchCount);
}

export function downloadHoroscopeJson(data: HoroscopeSuiteResponse, dateStr: string, timeStr: string) {
  const safeTime = timeStr.replaceAll(":", "-");
  const filename = `horo_response_${dateStr}_${safeTime}.json`;
  const mapReplacer = (_k: string, v: unknown) =>
    v instanceof Map ? Object.fromEntries(v) : v;
  const blob = new Blob([JSON.stringify(data, mapReplacer, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export type SuiteAiPromptMode = "jataka" | "match" | "muhurtha";
export type SuiteAiPromptLanguage = "en" | "te" | "kn" | "hi" | "simple";
export type SuiteAiPromptDetail = "short" | "standard" | "deep";

export interface SuiteAiPromptSections {
  vargas: boolean;
  vargottama: boolean;
  upagrahas: boolean;
  ephemeris: boolean;
  outerPlanets: boolean;
}

export interface SuiteAiPromptOptions {
  language?: SuiteAiPromptLanguage;
  detail?: SuiteAiPromptDetail;
  focusTopics?: string[];
  customQuestion?: string;
  sections?: Partial<SuiteAiPromptSections>;
  partner?: {
    data: HoroscopeSuiteResponse;
    meta: SuiteAiPromptMeta;
    label?: string;
  };
}

export const AI_FOCUS_PRESETS: Record<SuiteAiPromptMode, string[]> = {
  jataka: ["Career", "Marriage", "Wealth", "Health", "Education", "Remedies", "Timing"],
  match: ["Emotional Harmony", "Longevity", "Progeny", "Doshas", "Family & Finances"],
  muhurtha: ["Marriage", "Griha Pravesha", "Business / Launch", "Travel", "Property / Vehicle", "Education"],
};

export interface SuiteAiPromptMeta {
  date: string;
  time: string;
  place: string;
  lat: number;
  lon: number;
  altitude: number;
  tzOffset: number;
  ayanLabel: string;
  label?: string;
}

function compactRashi(r?: string): string {
  if (!r) return "—";
  return RASHI_DISPLAY[r]?.split(" ")[0] || capitalize(r);
}

function formatChartLine(chart: VargaChartJson | undefined, label: string, bodies: string[]): string {
  if (!chart) return "";
  const asc = compactRashi(chart.cuspToRashi.one);
  const entries = bodies
    .map((b) => {
      const r = chart.displayableToRashi[b];
      return r ? `${BODY_SHORT[b] || b}:${compactRashi(r)}` : "";
    })
    .filter(Boolean);
  return `${label}: Lagna:${asc} | ${entries.join(", ")}`;
}

function localTimeToJdApprox(date: string, time: string, tzOffset: number): number {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm, ss = 0] = time.split(":").map(Number);
  const localHours = hh + mm / 60 + ss / 3600;
  return panchangam.p_julday(y, m, d, localHours, 1) - tzOffset / 24;
}

function languageInstruction(lang: SuiteAiPromptLanguage): string {
  switch (lang) {
    case "te":
      return "Respond clearly in natural **Telugu** (use traditional Jyotisha terms where helpful).";
    case "kn":
      return "Respond clearly in natural **Kannada** (use traditional Jyotisha terms where helpful).";
    case "hi":
      return "Respond clearly in natural **Hindi** (use traditional Jyotisha terms where helpful).";
    case "simple":
      return "Respond in **simple, plain English** avoiding heavy jargon so a layperson/client can easily understand.";
    default:
      return "Respond clearly in **English** with structured headings and concise classical reasoning.";
  }
}

function appendChartSnapshot(
  lines: string[],
  heading: string,
  data: HoroscopeSuiteResponse,
  meta: SuiteAiPromptMeta,
  mode: SuiteAiPromptMode,
  detail: SuiteAiPromptDetail,
  sections: SuiteAiPromptSections,
) {
  const d1 = data.chakra.d1;
  const ap = data.advancedPanchanga;
  const p = ap.panchanga;
  const tz = p.tzOffset;
  const coreBodies = [
    ...Object.keys(d1.grahaPositions),
    ...Object.keys(d1.chayaGrahaPositions),
  ];
  const outerBodies = Object.keys(d1.extendedGrahaPositions);

  lines.push("");
  lines.push(`## ${heading}`);
  if (meta.label) lines.push(`Name/Label: ${meta.label}`);
  lines.push(`Date/Time: ${meta.date} ${meta.time} (UTC${meta.tzOffset >= 0 ? "+" : ""}${meta.tzOffset})`);
  lines.push(`Place: ${meta.place} (${meta.lat.toFixed(4)}°, ${meta.lon.toFixed(4)}°, alt ${meta.altitude}m)`);
  lines.push(`Ayanamsha: ${meta.ayanLabel}`);
  lines.push(
    `Calendar: ${capitalize(p.sakaSamvat)} | Kali ${p.kaliYear} | ${capitalize(p.ayana)} | ${capitalize(p.ritu)} | Surya Masa: ${capitalize(p.suryaMasa)} | Chandra Masa: ${capitalize(p.chandraMasa)}${p.isAdhikaMasa ? " [ADHIKA]" : ""}`,
  );
  lines.push(
    `Sun: Rise ${jdToLocalTimeString(p.sunrise, tz)}, Set ${jdToLocalTimeString(p.sunset, tz)} | Dinamana ${formatDaysDuration(p.dinamana)}, Ratrimana ${formatDaysDuration(p.ratrimana)}`,
  );

  lines.push("");
  lines.push(`### D1 Planetary Positions${meta.label ? ` (${meta.label})` : ""}`);
  lines.push(`Lagna: ${compactRashi(d1.cuspToRashi.one)}`);
  const bodiesToList = {
    ...d1.grahaPositions,
    ...d1.chayaGrahaPositions,
    ...(sections.outerPlanets ? d1.extendedGrahaPositions : {}),
  };
  for (const [name, pos] of Object.entries(bodiesToList)) {
    const r = d1.displayableToRashi[name];
    const house = capitalize(d1.rashiToCusp[r] || "—");
    const retro = pos.longitudeSpeed < 0 ? " (R)" : "";
    if (sections.ephemeris || detail === "deep") {
      lines.push(
        `- ${capitalize(name)}${retro}: ${compactRashi(r)} ${formatDegMin(pos.longitude)} [H${house}] | lat ${pos.latitude.toFixed(3)}°, dist ${pos.distance.toFixed(4)} AU, spd ${pos.longitudeSpeed.toFixed(4)}°/d`,
      );
    } else {
      lines.push(`- ${capitalize(name)}${retro}: ${compactRashi(r)} ${formatDegMin(pos.longitude)} [House ${house}]`);
    }
  }

  if (mode === "jataka" || mode === "match") {
    if (sections.vargas) {
      const vargas: readonly string[] =
        detail === "deep"
          ? ALL_VARGA_ORDER
          : detail === "short"
            ? mode === "match"
              ? ["d1", "d9"]
              : ["d1", "d9", "d10"]
            : mode === "match"
              ? ["d1", "d7", "d9", "d12", "d30", "d60"]
              : ["d1", "d2", "d3", "d4", "d7", "d9", "d10", "d12", "d16", "d20", "d24", "d30", "d60"];

      const vargaBodies = sections.outerPlanets ? [...coreBodies, ...outerBodies] : coreBodies;
      lines.push("");
      lines.push(`### Divisional Charts (${vargas.length} Vargas)`);
      for (const vk of vargas) {
        const line = formatChartLine(data.chakra[vk], vk.toUpperCase(), vargaBodies);
        if (line) lines.push(line);
      }
    }

    if (sections.vargottama && detail !== "short") {
      const vargottama = detectVargottama(data.chakra).filter(
        (v) => v.matchedVargas.includes("d9") || v.matchCount >= 4,
      );
      if (vargottama.length > 0) {
        lines.push("");
        lines.push("### Vargottama / Multi-Varga Alignment (out of 20)");
        for (const row of vargottama) {
          const tag = row.matchedVargas.includes("d9") ? " [D9 Vargottama]" : "";
          lines.push(`- ${capitalize(row.body)} (${compactRashi(row.rashi)}): ${row.matchCount}/20${tag}`);
        }
      }
    }

    if (sections.upagrahas) {
      lines.push("");
      lines.push("### Upagrahas & Aprakasha Highlights (D1)");
      const upaKeys =
        detail === "short" ? ["gulika", "maandi", "praanapada"] : Object.keys(d1.upagrahaPositions);
      const upa = upaKeys
        .map((n) => {
          const pos = d1.upagrahaPositions[n];
          if (!pos) return "";
          const r = d1.displayableToRashi[n];
          return `${capitalize(n)}:${compactRashi(r)} ${formatDegMin(pos.longitude)}`;
        })
        .filter(Boolean)
        .join(", ");
      lines.push(`Upagrahas: ${upa}`);
      if (mode === "jataka" && detail !== "short") {
        const apra = Object.keys(d1.aprakashaGrahaPositions)
          .map((n) => `${capitalize(n)}:${compactRashi(d1.displayableToRashi[n])}`)
          .join(", ");
        lines.push(`Aprakasha: ${apra}`);
      }
    }
  } else {
    lines.push("");
    lines.push("### Day Transitions");
    for (const x of ap.tithiWithEndTimes) {
      lines.push(`- Tithi: ${x.item.toUpperCase()} until ${jdToLocalDateTimeString(x.endTime, tz)}`);
    }
    for (const x of ap.nakshatraWithEndTimes) {
      lines.push(`- Nakshatra Pada: ${x.item} until ${jdToLocalDateTimeString(x.endTime, tz)}`);
    }
    for (const x of ap.yogaWithEndTimes) {
      lines.push(`- Yoga: ${capitalize(x.item)} until ${jdToLocalDateTimeString(x.endTime, tz)}`);
    }
    for (const x of ap.karanaWithEndTimes) {
      lines.push(`- Karana: ${capitalize(x.item)} until ${jdToLocalDateTimeString(x.endTime, tz)}`);
    }

    lines.push("");
    lines.push("### Muhurtha Windows (7)");
    for (const [k, w] of Object.entries(ap.muhurthas)) {
      lines.push(`- ${capitalize(k)}: ${jdToLocalTimeString(w.startTime, tz)} – ${jdToLocalTimeString(w.endTime, tz)}`);
    }

    const targetJd = localTimeToJdApprox(meta.date, meta.time, meta.tzOffset);
    const activePd = ap.panchaDashaMuhurtha.find((m) => targetJd >= m.startjd && targetJd <= m.endjd);
    if (activePd) {
      lines.push("");
      lines.push(
        `### Active Panchadasha Muhurtha\n#${activePd.index} (${capitalize(activePd.lord)}): ${jdToLocalTimeString(activePd.startjd, tz)} – ${jdToLocalTimeString(activePd.endjd, tz)} [${activePd.isInAuspicious ? "Inauspicious" : "Auspicious"}]`,
      );
    }

    const activeEqHora = ap.equalHoraSequence.find((h) => targetJd >= h.startjd && targetJd <= h.endjd);
    const activeUnHora = ap.unequalHoraSequence.find((h) => targetJd >= h.startjd && targetJd <= h.endjd);
    if (activeEqHora || activeUnHora) {
      lines.push("");
      lines.push("### Active Hora");
      if (activeEqHora) {
        lines.push(`- Equal Hora #${activeEqHora.index}: ${capitalize(activeEqHora.lord)} (${jdToLocalTimeString(activeEqHora.startjd, tz)} – ${jdToLocalTimeString(activeEqHora.endjd, tz)})`);
      }
      if (activeUnHora) {
        lines.push(`- Unequal Hora #${activeUnHora.index}: ${capitalize(activeUnHora.lord)} (${jdToLocalTimeString(activeUnHora.startjd, tz)} – ${jdToLocalTimeString(activeUnHora.endjd, tz)})`);
      }
    }

    if (sections.upagrahas) {
      lines.push("");
      lines.push("### Upagraha Sensitivity (D1)");
      for (const key of ["gulika", "maandi"]) {
        const pos = d1.upagrahaPositions[key];
        if (pos) {
          lines.push(`- ${capitalize(key)}: ${compactRashi(d1.displayableToRashi[key])} ${formatDegMin(pos.longitude)}`);
        }
      }
    }

    if (detail !== "short") {
      lines.push("");
      lines.push("### Lagna Changes Across Day");
      for (const a of ap.ascendantChanges) {
        lines.push(`- ${compactRashi(a.item)} until ${jdToLocalDateTimeString(a.endTime, tz)}`);
      }
    }
  }
}

export function formatSuiteAiPrompt(
  data: HoroscopeSuiteResponse,
  meta: SuiteAiPromptMeta,
  mode: SuiteAiPromptMode,
  options: SuiteAiPromptOptions = {},
): string {
  const language: SuiteAiPromptLanguage = options.language ?? "en";
  const detail: SuiteAiPromptDetail = options.detail ?? "standard";
  const focusTopics = options.focusTopics ?? [];
  const customQuestion = (options.customQuestion ?? "").trim();
  const sections: SuiteAiPromptSections = {
    vargas: options.sections?.vargas ?? true,
    vargottama: options.sections?.vargottama ?? true,
    upagrahas: options.sections?.upagrahas ?? true,
    ephemeris: options.sections?.ephemeris ?? false,
    outerPlanets: options.sections?.outerPlanets ?? false,
  };

  const lines: string[] = [];

  if (mode === "jataka") {
    lines.push(
      "You are an expert Vedic astrologer (Jyotisha). Analyze the following birth chart snapshot carefully, covering Lagna, Moon, key strengths/weaknesses, divisional charts, Vargottama alignment, retrograde planets, and notable Upagraha influences.",
    );
  } else if (mode === "match") {
    lines.push(
      options.partner
        ? "You are an expert Vedic astrologer specializing in marriage compatibility (Ashtakuta & divisional chart matching). Compare **Person 1** and **Person 2** below across D1, D7, D9, D12, D30, D60, emotional harmony, longevity, dharma, progeny, and doshas."
        : "You are an expert Vedic astrologer specializing in marriage compatibility (Ashtakuta & divisional chart matching). Below is ONE person's compact horoscope snapshot. If a second person's snapshot is pasted below, compare compatibility; otherwise summarize this native's marriage/partnership indicators clearly.",
    );
  } else {
    lines.push(
      "You are an expert Vedic Muhurtha astrologer. Evaluate the suitability of the selected date & time for important undertakings (specify positives, doshas, Panchadasha Muhurtha, Hora lord, transitions, and Lagna strength).",
    );
  }

  lines.push(languageInstruction(language));
  if (focusTopics.length > 0) {
    lines.push(`**Primary Focus:** ${focusTopics.join(", ")}.`);
  }

  appendChartSnapshot(
    lines,
    mode === "match" && options.partner ? "Person 1 Snapshot" : "Input Snapshot",
    data,
    meta,
    mode,
    detail,
    sections,
  );

  if (mode === "match" && options.partner) {
    appendChartSnapshot(
      lines,
      `Person 2 Snapshot${options.partner.label ? ` — ${options.partner.label}` : ""}`,
      options.partner.data,
      options.partner.meta,
      mode,
      detail,
      sections,
    );
  }

  if (customQuestion) {
    lines.push("");
    lines.push("## Specific Question");
    lines.push(customQuestion);
  }

  return lines.join("\n");
}

export function estimatePromptStats(text: string): { chars: number; words: number; approxTokens: number } {
  const chars = text.length;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const approxTokens = Math.ceil(chars / 4);
  return { chars, words, approxTokens };
}

export function downloadTextFile(content: string, filename: string, mime = "text/markdown;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
