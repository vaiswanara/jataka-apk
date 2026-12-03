import { useMemo, useState } from "react";
import { BookOpen, Compass, Flame, Grid2X2, HelpCircle, Orbit, Sparkles, Users } from "lucide-react";
import {
  AdhikaMasaSimulator,
  AyanamSeasonsSimulator,
  AyanamshaSimulator,
  DrishtiD9Simulator,
  LagnaSimulator,
} from "./AstronomySimulators";
import EclipseSimulator from "./EclipseSimulator";
import { DashaBalanceSimulator } from "./TeachingLabSimulators";
import VakriSimulator from "./VakriSimulator";
import {
  BHAVA_FUNDAMENTALS,
  BHAVA_GROUPS,
  computePanchadhaMaitri,
  FUNDAMENTALS_LANG_OPTIONS,
  FUNDAMENTALS_QUIZ,
  getNaturalMaitri,
  GRAHA_FUNDAMENTALS,
  NAKSHATRA_FUNDAMENTALS,
  RASHI_FUNDAMENTALS,
  RASHI_PROP_LABELS,
  type FundamentalsLang,
  type GrahaId,
  type LocalizedText,
} from "../lib/astrologyFundamentalsData";
import "../styles/astrologyFundamentals.css";

type FundamentalsTab = "grahas" | "rashis" | "bhavas" | "maitri" | "simulations" | "quiz";
type SimulatorId = "vakri" | "eclipse" | "lagna" | "ayanam" | "drishti" | "ayanamsha" | "adhika" | "dasha";

const SIMULATOR_MENU: readonly { id: SimulatorId; label: LocalizedText }[] = [
  { id: "vakri", label: { en: "1. Vakri (Retrogression)", kn: "1. ವಕ್ರಿ (ಹಿಮ್ಮುಖ)", te: "1. వక్రి (తిరోగమనం)" } },
  { id: "eclipse", label: { en: "2. Eclipse & Tithi (Kalalu)", kn: "2. ಗ್ರಹಣ ಮತ್ತು ತಿಥಿ", te: "2. గ్రహణం & తిథులు" } },
  { id: "lagna", label: { en: "3. Lagna Rising (24h)", kn: "3. ಲಗ್ನ ಉದಯ (24h)", te: "3. లగ్న ఉదయం (24h)" } },
  { id: "ayanam", label: { en: "4. Ayanam & Seasons", kn: "4. ಆಯನ ಮತ್ತು ಋತುಗಳು", te: "4. అయనం & ఋతువులు" } },
  { id: "drishti", label: { en: "5. Drishti & D9", kn: "5. ದೃಷ್ಟಿ ಮತ್ತು D9", te: "5. దృష్టి & నవాంశ" } },
  { id: "ayanamsha", label: { en: "6. Ayanamsha (Precession)", kn: "6. ಅಯನಾಂಶ", te: "6. అయనాంశం" } },
  { id: "adhika", label: { en: "7. Adhika Masa", kn: "7. ಅಧಿಕ ಮಾಸ", te: "7. అధిక మాసం" } },
  { id: "dasha", label: { en: "8. Dasha Balance (120y)", kn: "8. ದಶಾ ಬ್ಯಾಲೆನ್ಸ್", te: "8. దశ బ్యాలెన్స్" } },
];

const UI_TEXT = {
  title: {
    en: "Astrology Fundamentals",
    kn: "ಜ್ಯೋತಿಷ್ಯ ಮೂಲಭೂತ ತತ್ವಗಳು",
    te: "జ్యోతిష్య మౌలిక సూత్రాలు",
  },
  subtitle: {
    en: "Interactive classroom reference for Grahas, Rashis, Nakshatras, Bhavas, and Graha Maitri.",
    kn: "ಗ್ರಹ, ರಾಶಿ, ನಕ್ಷತ್ರ, ಭಾವ ಮತ್ತು ಗ್ರಹ ಮೈತ್ರಿಗಳ ಸಂವಾದಾತ್ಮಕ ಕಲಿಕಾ ಪುಟ.",
    te: "గ్రహాలు, రాశులు, నక్షత్రాలు, భావాలు మరియు గ్రహ మైత్రిని బోధించే ఇంటరాక్టివ్ పేజీ.",
  },
  tabs: {
    grahas: { en: "Grahas & Dignities", kn: "ನವಗ್ರಹಗಳು", te: "నవగ్రహాలు" },
    rashis: { en: "Rashis & Nakshatras", kn: "ರಾಶಿ ಮತ್ತು ನಕ್ಷತ್ರ", te: "రాశులు & నక్షత్రాలు" },
    bhavas: { en: "12 Bhavas", kn: "ದ್ವಾದಶ ಭಾವಗಳು", te: "ద్వాదశ భావాలు" },
    maitri: { en: "Graha Maitri", kn: "ಗ್ರಹ ಮೈತ್ರಿ", te: "గ్రహ మైత్రి" },
    simulations: { en: "Simulations (8)", kn: "ಸಿಮ್ಯುಲೇಶನ್‌ಗಳು (8)", te: "సిమ్యులేషన్లు (8)" },
    board: { en: "Digital Board", kn: "ಡಿಜಿಟಲ್ ಬೋರ್ಡ್", te: "డిజిటల్ బోర్డు" },
    quiz: { en: "Class Quiz", kn: "ತರಗತಿ ಪ್ರಶ್ನೆಗಳು", te: "క్లాస్ క్విజ్" },
  },
  maitriLabels: {
    adhimitra: { en: "Adhimitra (Best Friend)", kn: "ಅಧಿಮಿತ್ರ", te: "అధిమిత్రుడు" },
    mitra: { en: "Mitra (Friend)", kn: "ಮಿತ್ರ", te: "మిత్రుడు" },
    sama: { en: "Sama (Neutral)", kn: "ಸಮ", te: "సముడు" },
    shatru: { en: "Shatru (Enemy)", kn: "ಶತ್ರು", te: "శత్రువు" },
    adhishatru: { en: "Adhishatru (Bitter Enemy)", kn: "ಅಧಿಶತ್ರು", te: "అధిశత్రువు" },
    friend: { en: "Friend", kn: "ಮಿತ್ರ", te: "మిత్ర" },
    neutral: { en: "Neutral", kn: "ಸಮ", te: "సమ" },
    enemy: { en: "Enemy", kn: "ಶತ್ರು", te: "శత్రు" },
  },
} as const;

const SOUTH_INDIAN_GRID: (number | null)[][] = [
  [11, 0, 1, 2],
  [10, null, null, 3],
  [9, null, null, 4],
  [8, 7, 6, 5],
];

function t(text: LocalizedText, lang: FundamentalsLang): string {
  return text[lang] || text.en;
}

function grahaName(id: GrahaId, lang: FundamentalsLang): string {
  const g = GRAHA_FUNDAMENTALS.find((x) => x.id === id);
  return g ? t(g.name, lang) : id;
}

function rashiName(idx: number, lang: FundamentalsLang): string {
  const r = RASHI_FUNDAMENTALS[((idx % 12) + 12) % 12];
  return r ? t(r.name, lang) : String(idx + 1);
}

export default function AstrologyFundamentalsPage() {
  const [lang, setLang] = useState<FundamentalsLang>("en");
  const [tab, setTab] = useState<FundamentalsTab>("grahas");
  const [simId, setSimId] = useState<SimulatorId>("vakri");

  // Tab 1: Grahas
  const [selectedGrahaId, setSelectedGrahaId] = useState<GrahaId>("Jupiter");
  const [grahaFilter, setGrahaFilter] = useState<"all" | "shubha" | "paapa">("all");
  const [combustTestDeg, setCombustTestDeg] = useState<number>(8);

  // Tab 2: Rashis & Nakshatras
  const [selectedRashiIdx, setSelectedRashiIdx] = useState<number>(0);
  const [rashiFilter, setRashiFilter] = useState<string>("all");
  const [nakshatraQuery, setNakshatraQuery] = useState<string>("");

  // Tab 3: Bhavas
  const [lagnaRashi, setLagnaRashi] = useState<number>(0);
  const [selectedHouse, setSelectedHouse] = useState<number>(1);
  const [selectedBhavaGroup, setSelectedBhavaGroup] = useState<string>("kendra");

  // Tab 4: Maitri
  const [maitriA, setMaitriA] = useState<GrahaId>("Jupiter");
  const [maitriB, setMaitriB] = useState<GrahaId>("Venus");
  const [maitriRashiA, setMaitriRashiA] = useState<number>(0);
  const [maitriRashiB, setMaitriRashiB] = useState<number>(3);

  // Tab 5: Quiz
  const [revealedQuiz, setRevealedQuiz] = useState<Record<number, boolean>>({});

  const selectedGraha = useMemo(
    () => GRAHA_FUNDAMENTALS.find((g) => g.id === selectedGrahaId) ?? GRAHA_FUNDAMENTALS[0],
    [selectedGrahaId],
  );

  const visibleGrahas = useMemo(() => {
    if (grahaFilter === "all") return GRAHA_FUNDAMENTALS;
    if (grahaFilter === "shubha") return GRAHA_FUNDAMENTALS.filter((g) => g.nature === "shubha" || g.nature === "conditional");
    return GRAHA_FUNDAMENTALS.filter((g) => g.nature === "paapa" || g.nature === "conditional");
  }, [grahaFilter]);

  const rashiMatchesFilter = (r: (typeof RASHI_FUNDAMENTALS)[number]): boolean => {
    if (rashiFilter === "all") return true;
    return r.tattva === rashiFilter || r.swabhava === rashiFilter || r.gender === rashiFilter || r.direction === rashiFilter;
  };

  const selectedRashi = RASHI_FUNDAMENTALS[selectedRashiIdx] ?? RASHI_FUNDAMENTALS[0];

  const visibleNakshatras = useMemo(() => {
    const q = nakshatraQuery.trim().toLowerCase();
    if (!q) return NAKSHATRA_FUNDAMENTALS;
    return NAKSHATRA_FUNDAMENTALS.filter(
      (n) =>
        n.name.en.toLowerCase().includes(q) ||
        n.name.kn.toLowerCase().includes(q) ||
        n.name.te.toLowerCase().includes(q) ||
        n.lord.toLowerCase().includes(q) ||
        n.rashiSpan.toLowerCase().includes(q),
    );
  }, [nakshatraQuery]);

  const activeBhavaGroup = BHAVA_GROUPS.find((g) => g.key === selectedBhavaGroup) ?? BHAVA_GROUPS[0];
  const selectedBhavaInfo = BHAVA_FUNDAMENTALS[selectedHouse - 1] ?? BHAVA_FUNDAMENTALS[0];

  const panchadhaResult = useMemo(
    () => computePanchadhaMaitri(maitriA, maitriB, maitriRashiA, maitriRashiB),
    [maitriA, maitriB, maitriRashiA, maitriRashiB],
  );

  return (
    <main className="af-page">
      <div className="af-container">
        <header className="af-card af-header">
          <div className="af-title-block">
            <div className="af-icon-box" aria-hidden="true">
              <BookOpen size={22} />
            </div>
            <div>
              <h1>{t(UI_TEXT.title, lang)}</h1>
              <p>{t(UI_TEXT.subtitle, lang)}</p>
            </div>
          </div>

          <div className="af-lang-bar" role="group" aria-label="Language">
            {FUNDAMENTALS_LANG_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`af-lang-pill${lang === opt.key ? " active" : ""}`}
                onClick={() => setLang(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </header>

        <nav className="af-tabs" role="tablist" aria-label="Fundamentals Sections">
          <button type="button" role="tab" aria-selected={tab === "grahas"} className={`af-tab${tab === "grahas" ? " active" : ""}`} onClick={() => setTab("grahas")}>
            <Sparkles size={15} /> {t(UI_TEXT.tabs.grahas, lang)}
          </button>
          <button type="button" role="tab" aria-selected={tab === "rashis"} className={`af-tab${tab === "rashis" ? " active" : ""}`} onClick={() => setTab("rashis")}>
            <Flame size={15} /> {t(UI_TEXT.tabs.rashis, lang)}
          </button>
          <button type="button" role="tab" aria-selected={tab === "bhavas"} className={`af-tab${tab === "bhavas" ? " active" : ""}`} onClick={() => setTab("bhavas")}>
            <Grid2X2 size={15} /> {t(UI_TEXT.tabs.bhavas, lang)}
          </button>
          <button type="button" role="tab" aria-selected={tab === "maitri"} className={`af-tab${tab === "maitri" ? " active" : ""}`} onClick={() => setTab("maitri")}>
            <Users size={15} /> {t(UI_TEXT.tabs.maitri, lang)}
          </button>
          <button type="button" role="tab" aria-selected={tab === "simulations"} className={`af-tab${tab === "simulations" ? " active" : ""}`} onClick={() => setTab("simulations")}>
            <Orbit size={15} /> {t(UI_TEXT.tabs.simulations, lang)}
          </button>
          <button type="button" role="tab" aria-selected={tab === "quiz"} className={`af-tab${tab === "quiz" ? " active" : ""}`} onClick={() => setTab("quiz")}>
            <HelpCircle size={15} /> {t(UI_TEXT.tabs.quiz, lang)}
          </button>
        </nav>

        {/* TAB 1: GRAHAS */}
        {tab === "grahas" && (
          <section className="af-card af-section">
            <div className="af-filter-row">
              <div className="af-chip-group">
                {(["all", "shubha", "paapa"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`af-chip${grahaFilter === f ? " active" : ""}`}
                    onClick={() => setGrahaFilter(f)}
                  >
                    {f === "all" ? "All (9)" : f === "shubha" ? "Shubha (Benefics)" : "Paapa (Malefics)"}
                  </button>
                ))}
              </div>
            </div>

            <div className="af-planet-strip">
              {visibleGrahas.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`af-planet-pill ${g.nature}${selectedGraha.id === g.id ? " active" : ""}`}
                  onClick={() => setSelectedGrahaId(g.id)}
                >
                  <strong>{t(g.name, lang)}</strong>
                  <span>{t(g.short, lang)}</span>
                </button>
              ))}
            </div>

            <div className="af-detail-grid">
              <div className="af-detail-card">
                <div className="af-detail-head">
                  <h2>{t(selectedGraha.name, lang)}</h2>
                  <span className={`af-badge ${selectedGraha.nature}`}>{t(selectedGraha.natureNote, lang)}</span>
                </div>
                <dl className="af-dl">
                  <div><dt>Gender</dt><dd>{t(selectedGraha.gender, lang)}</dd></div>
                  <div><dt>Tattva (Element)</dt><dd>{t(selectedGraha.tattva, lang)}</dd></div>
                  <div><dt>Direction</dt><dd>{t(selectedGraha.direction, lang)}</dd></div>
                  <div><dt>Swakshetra (Own)</dt><dd>{selectedGraha.swakshetra.map((r) => rashiName(r, lang)).join(", ")}</dd></div>
                  {selectedGraha.moolatrikona && (
                    <div><dt>Moolatrikona</dt><dd>{rashiName(selectedGraha.moolatrikona.rashi, lang)} ({selectedGraha.moolatrikona.range})</dd></div>
                  )}
                  {selectedGraha.exaltation && (
                    <div><dt>Uchcha (Exaltation)</dt><dd className="af-good">{rashiName(selectedGraha.exaltation.rashi, lang)} ({selectedGraha.exaltation.degree})</dd></div>
                  )}
                  {selectedGraha.debilitation && (
                    <div><dt>Neecha (Debilitation)</dt><dd className="af-bad">{rashiName(selectedGraha.debilitation.rashi, lang)} ({selectedGraha.debilitation.degree})</dd></div>
                  )}
                  <div><dt>Drishti (Aspects)</dt><dd>{selectedGraha.aspects.map((a) => `${a}th`).join(", ")}</dd></div>
                  <div>
                    <dt>Vakra (Retrogression)</dt>
                    <dd>
                      {selectedGraha.retroRule === "never"
                        ? "Never Retrograde"
                        : selectedGraha.retroRule === "always"
                          ? "Always Retrograde"
                          : "Can become Retrograde"}
                    </dd>
                  </div>
                </dl>
                <div className="af-karaka-box">
                  <strong>Sahaja Karakatwas:</strong>
                  <p>{t(selectedGraha.karakatwas, lang)}</p>
                </div>
              </div>

              <div className="af-detail-card">
                <h3>Combustion (Astangata) Simulator</h3>
                {selectedGraha.combustOrbDeg ? (
                  <div className="af-combust-box">
                    <p className="af-muted">
                      {t(selectedGraha.name, lang)} becomes combust within{" "}
                      <strong>{selectedGraha.combustOrbDeg}°</strong> of {grahaName("Sun", lang)}
                      {selectedGraha.combustRetroDeg ? ` (${selectedGraha.combustRetroDeg}° when Retrograde)` : ""}.
                    </p>
                    <label className="af-slider-label">
                      <span>Distance from {grahaName("Sun", lang)}: <strong>{combustTestDeg}°</strong></span>
                      <input
                        type="range"
                        min={0}
                        max={22}
                        step={1}
                        value={combustTestDeg}
                        onChange={(e) => setCombustTestDeg(Number(e.target.value))}
                      />
                    </label>
                    <div className={`af-status-box ${combustTestDeg <= selectedGraha.combustOrbDeg ? "combust" : "clear"}`}>
                      {combustTestDeg <= selectedGraha.combustOrbDeg
                        ? `Astangata (Combust) — ${combustTestDeg}° ≤ ${selectedGraha.combustOrbDeg}°`
                        : `Not Combust — ${combustTestDeg}° > ${selectedGraha.combustOrbDeg}°`}
                    </div>
                  </div>
                ) : (
                  <p className="af-muted">
                    {selectedGraha.id === "Sun"
                      ? `${grahaName("Sun", lang)} is the cause of combustion for other planets.`
                      : `${t(selectedGraha.name, lang)} (Chaya Graha) does not undergo combustion.`}
                  </p>
                )}

                <h3 style={{ marginTop: "1rem" }}>Natural Friendship (Sahaja Maitri)</h3>
                <div className="af-maitri-lists">
                  <div>
                    <span className="af-tag friend">Friends:</span>{" "}
                    {selectedGraha.friends.map((f) => grahaName(f, lang)).join(", ")}
                  </div>
                  <div>
                    <span className="af-tag neutral">Neutrals:</span>{" "}
                    {selectedGraha.neutrals.map((f) => grahaName(f, lang)).join(", ")}
                  </div>
                  <div>
                    <span className="af-tag enemy">Enemies:</span>{" "}
                    {selectedGraha.enemies.map((f) => grahaName(f, lang)).join(", ")}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 2: RASHIS & NAKSHATRAS */}
        {tab === "rashis" && (
          <section className="af-card af-section">
            <div className="af-filter-row">
              <div className="af-chip-group">
                <button type="button" className={`af-chip${rashiFilter === "all" ? " active" : ""}`} onClick={() => setRashiFilter("all")}>All (12)</button>
                {(["agni", "prithvi", "vayu", "jala"] as const).map((k) => (
                  <button key={k} type="button" className={`af-chip${rashiFilter === k ? " active" : ""}`} onClick={() => setRashiFilter(k)}>
                    {t(RASHI_PROP_LABELS.tattva[k], lang)}
                  </button>
                ))}
                {(["chara", "sthira", "dwiswabhava"] as const).map((k) => (
                  <button key={k} type="button" className={`af-chip${rashiFilter === k ? " active" : ""}`} onClick={() => setRashiFilter(k)}>
                    {t(RASHI_PROP_LABELS.swabhava[k], lang)}
                  </button>
                ))}
                {(["male", "female"] as const).map((k) => (
                  <button key={k} type="button" className={`af-chip${rashiFilter === k ? " active" : ""}`} onClick={() => setRashiFilter(k)}>
                    {t(RASHI_PROP_LABELS.gender[k], lang)}
                  </button>
                ))}
              </div>
            </div>

            <div className="af-split-grid">
              <div className="af-kundali-grid" aria-label="South Indian Rashi Chart">
                {SOUTH_INDIAN_GRID.map((row, rIdx) =>
                  row.map((cell, cIdx) => {
                    if (cell === null) {
                      if (rIdx === 1 && cIdx === 1) {
                        return (
                          <div key="center" className="af-kundali-center">
                            <Compass size={20} />
                            <strong>{t(selectedRashi.name, lang)}</strong>
                            <span>{grahaName(selectedRashi.lord, lang)}</span>
                          </div>
                        );
                      }
                      return null;
                    }
                    const r = RASHI_FUNDAMENTALS[cell];
                    const matched = rashiFilter !== "all" && rashiMatchesFilter(r);
                    return (
                      <button
                        key={cell}
                        type="button"
                        data-tattva={r.tattva}
                        className={`af-kundali-cell${matched ? " highlighted" : ""}${selectedRashiIdx === cell ? " selected" : ""}`}
                        onClick={() => setSelectedRashiIdx(cell)}
                      >
                        <span className="af-cell-num">{cell + 1}</span>
                        <strong>{t(r.name, lang)}</strong>
                        <span className="af-cell-sub">{grahaName(r.lord, lang)}</span>
                      </button>
                    );
                  }),
                )}
              </div>

              <div className="af-detail-card">
                <h2>{selectedRashi.index + 1}. {t(selectedRashi.name, lang)}</h2>
                <dl className="af-dl">
                  <div><dt>Lord (Adhipati)</dt><dd>{grahaName(selectedRashi.lord, lang)}</dd></div>
                  <div><dt>Tattva</dt><dd>{t(RASHI_PROP_LABELS.tattva[selectedRashi.tattva], lang)}</dd></div>
                  <div><dt>Swabhava</dt><dd>{t(RASHI_PROP_LABELS.swabhava[selectedRashi.swabhava], lang)}</dd></div>
                  <div><dt>Gender</dt><dd>{t(RASHI_PROP_LABELS.gender[selectedRashi.gender], lang)}</dd></div>
                  <div><dt>Direction</dt><dd>{t(RASHI_PROP_LABELS.direction[selectedRashi.direction], lang)}</dd></div>
                  <div><dt>Nakshatra Padas</dt><dd>{selectedRashi.nakshatras}</dd></div>
                </dl>
              </div>
            </div>

            <div className="af-nakshatra-block">
              <div className="af-nak-head">
                <h3>27 Nakshatras</h3>
                <input
                  type="search"
                  className="af-search"
                  placeholder="Search Nakshatra, Lord, Rashi..."
                  value={nakshatraQuery}
                  onChange={(e) => setNakshatraQuery(e.target.value)}
                />
              </div>
              <div className="af-table-wrap">
                <table className="af-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Nakshatra</th>
                      <th>Dasha Lord</th>
                      <th>Rashi Span</th>
                      <th>Gana</th>
                      <th>Nadi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleNakshatras.map((n) => (
                      <tr key={n.index}>
                        <td>{n.index}</td>
                        <td><strong>{t(n.name, lang)}</strong></td>
                        <td>{grahaName(n.lord, lang)}</td>
                        <td>{n.rashiSpan}</td>
                        <td>{n.gana}</td>
                        <td>{n.nadi}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: 12 BHAVAS */}
        {tab === "bhavas" && (
          <section className="af-card af-section">
            <div className="af-bhava-controls">
              <label className="af-inline-select">
                <span>Lagna (Ascendant):</span>
                <select value={lagnaRashi} onChange={(e) => setLagnaRashi(Number(e.target.value))}>
                  {RASHI_FUNDAMENTALS.map((r) => (
                    <option key={r.index} value={r.index}>{r.index + 1}. {t(r.name, lang)}</option>
                  ))}
                </select>
              </label>

              <div className="af-chip-group">
                {BHAVA_GROUPS.map((grp) => (
                  <button
                    key={grp.key}
                    type="button"
                    className={`af-chip${selectedBhavaGroup === grp.key ? " active" : ""}`}
                    onClick={() => setSelectedBhavaGroup(grp.key)}
                  >
                    {t(grp.label, lang)}
                  </button>
                ))}
              </div>
            </div>

            <p className="af-group-desc">{t(activeBhavaGroup.description, lang)}</p>

            <div className="af-split-grid">
              <div className="af-kundali-grid" aria-label="Bhava Kundali">
                {SOUTH_INDIAN_GRID.map((row, rIdx) =>
                  row.map((cell, cIdx) => {
                    if (cell === null) {
                      if (rIdx === 1 && cIdx === 1) {
                        return (
                          <div key="center" className="af-kundali-center">
                            <strong>Lagna</strong>
                            <span>{rashiName(lagnaRashi, lang)}</span>
                          </div>
                        );
                      }
                      return null;
                    }
                    const house = ((cell - lagnaRashi + 12) % 12) + 1;
                    const inGroup = activeBhavaGroup.houses.includes(house);
                    return (
                      <button
                        key={cell}
                        type="button"
                        className={`af-kundali-cell${inGroup ? " highlighted" : ""}${selectedHouse === house ? " selected" : ""}`}
                        onClick={() => setSelectedHouse(house)}
                      >
                        <span className="af-cell-num">H{house}</span>
                        <strong>{rashiName(cell, lang)}</strong>
                        <span className="af-cell-sub">{grahaName(RASHI_FUNDAMENTALS[cell].lord, lang)}</span>
                      </button>
                    );
                  }),
                )}
              </div>

              <div className="af-detail-card">
                <h2>{t(selectedBhavaInfo.name, lang)}</h2>
                <dl className="af-dl">
                  <div><dt>Rashi (for selected Lagna)</dt><dd>{rashiName(lagnaRashi + selectedHouse - 1, lang)}</dd></div>
                  <div><dt>Bhava Lord</dt><dd>{grahaName(RASHI_FUNDAMENTALS[(lagnaRashi + selectedHouse - 1) % 12].lord, lang)}</dd></div>
                  <div><dt>Natural Karaka</dt><dd>{grahaName(selectedBhavaInfo.karaka, lang)}</dd></div>
                </dl>
                <div className="af-karaka-box">
                  <strong>Significations:</strong>
                  <p>{t(selectedBhavaInfo.significations, lang)}</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: GRAHA MAITRI */}
        {tab === "maitri" && (
          <section className="af-card af-section">
            <div className="af-maitri-sim">
              <h3>Live Panchadha Maitri Simulator (Sahaja + Tatkalika)</h3>
              <div className="af-sim-controls">
                <label className="af-inline-select">
                  <span>Graha A:</span>
                  <select value={maitriA} onChange={(e) => setMaitriA(e.target.value as GrahaId)}>
                    {GRAHA_FUNDAMENTALS.map((g) => <option key={g.id} value={g.id}>{t(g.name, lang)}</option>)}
                  </select>
                </label>
                <label className="af-inline-select">
                  <span>Rashi of A:</span>
                  <select value={maitriRashiA} onChange={(e) => setMaitriRashiA(Number(e.target.value))}>
                    {RASHI_FUNDAMENTALS.map((r) => <option key={r.index} value={r.index}>{t(r.name, lang)}</option>)}
                  </select>
                </label>
                <label className="af-inline-select">
                  <span>Graha B:</span>
                  <select value={maitriB} onChange={(e) => setMaitriB(e.target.value as GrahaId)}>
                    {GRAHA_FUNDAMENTALS.map((g) => <option key={g.id} value={g.id}>{t(g.name, lang)}</option>)}
                  </select>
                </label>
                <label className="af-inline-select">
                  <span>Rashi of B:</span>
                  <select value={maitriRashiB} onChange={(e) => setMaitriRashiB(Number(e.target.value))}>
                    {RASHI_FUNDAMENTALS.map((r) => <option key={r.index} value={r.index}>{t(r.name, lang)}</option>)}
                  </select>
                </label>
              </div>

              <div className="af-sim-result">
                <div className="af-sim-step">
                  <span>1. Sahaja (Natural)</span>
                  <strong className={`af-rel ${panchadhaResult.natural}`}>{t(UI_TEXT.maitriLabels[panchadhaResult.natural], lang)}</strong>
                </div>
                <span className="af-sim-op">+</span>
                <div className="af-sim-step">
                  <span>2. Tatkalika (House {panchadhaResult.distance} from A)</span>
                  <strong className={`af-rel ${panchadhaResult.tatkalika}`}>{t(UI_TEXT.maitriLabels[panchadhaResult.tatkalika], lang)}</strong>
                </div>
                <span className="af-sim-op">=</span>
                <div className="af-sim-step final">
                  <span>3. Panchadha Maitri</span>
                  <strong className={`af-rel ${panchadhaResult.panchadha}`}>{t(UI_TEXT.maitriLabels[panchadhaResult.panchadha], lang)}</strong>
                </div>
              </div>
            </div>

            <h3 style={{ marginTop: "1.25rem" }}>Sahaja (Natural) Maitri Table</h3>
            <div className="af-table-wrap">
              <table className="af-table af-maitri-table">
                <thead>
                  <tr>
                    <th>Graha ↓ / →</th>
                    {GRAHA_FUNDAMENTALS.map((g) => <th key={g.id}>{t(g.short, lang)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {GRAHA_FUNDAMENTALS.map((rowG) => (
                    <tr key={rowG.id}>
                      <th>{t(rowG.name, lang)}</th>
                      {GRAHA_FUNDAMENTALS.map((colG) => {
                        if (rowG.id === colG.id) return <td key={colG.id} className="af-cell-self">—</td>;
                        const rel = getNaturalMaitri(rowG.id, colG.id);
                        return (
                          <td key={colG.id} className={`af-cell-rel ${rel}`}>
                            {t(UI_TEXT.maitriLabels[rel], lang)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 5: ALL 7 SIMULATIONS IN ONE MENU */}
        {tab === "simulations" && (
          <section className="af-card af-section">
            <div className="af-sim-submenu" role="tablist" aria-label="Choose simulation">
              {SIMULATOR_MENU.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={simId === item.id}
                  className={`af-chip${simId === item.id ? " active" : ""}`}
                  onClick={() => setSimId(item.id)}
                >
                  {t(item.label, lang)}
                </button>
              ))}
            </div>
            {simId === "vakri" && <VakriSimulator lang={lang} />}
            {simId === "eclipse" && <EclipseSimulator lang={lang} />}
            {simId === "lagna" && <LagnaSimulator lang={lang} />}
            {simId === "ayanam" && <AyanamSeasonsSimulator lang={lang} />}
            {simId === "drishti" && <DrishtiD9Simulator lang={lang} />}
            {simId === "ayanamsha" && <AyanamshaSimulator lang={lang} />}
            {simId === "adhika" && <AdhikaMasaSimulator lang={lang} />}
            {simId === "dasha" && <DashaBalanceSimulator lang={lang} />}
          </section>
        )}

        {/* TAB 6: CLASS QUIZ */}
        {tab === "quiz" && (
          <section className="af-card af-section">
            <div className="af-quiz-grid">
              {FUNDAMENTALS_QUIZ.map((item, idx) => {
                const open = Boolean(revealedQuiz[idx]);
                return (
                  <div key={idx} className="af-quiz-card">
                    <div className="af-quiz-num">Q{idx + 1}</div>
                    <p className="af-quiz-q">{t(item.q, lang)}</p>
                    {open && <p className="af-quiz-a">{t(item.a, lang)}</p>}
                    <button
                      type="button"
                      className="af-chip active"
                      onClick={() => setRevealedQuiz((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                    >
                      {open ? "Hide Answer" : "Show Answer"}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
