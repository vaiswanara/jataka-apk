import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  GRAHA_FUNDAMENTALS,
  NAKSHATRA_FUNDAMENTALS,
  RASHI_FUNDAMENTALS,
  type FundamentalsLang,
  type GrahaId,
  type LocalizedText,
} from "../lib/astrologyFundamentalsData";

// ============================================================================
// 1. VIMSHOTTARI DASHA BALANCE VISUAL CALCULATOR (13°20' NAKSHATRA SLIDER)
// ============================================================================
const DASHA_YEARS: Readonly<Record<GrahaId, number>> = {
  Ketu: 7,
  Venus: 20,
  Sun: 6,
  Moon: 10,
  Mars: 7,
  Rahu: 18,
  Jupiter: 16,
  Saturn: 19,
  Mercury: 17,
};

function formatYearsMonthsDays(totalYears: number) {
  const wholeYears = Math.floor(totalYears);
  const remMonths = (totalYears - wholeYears) * 12;
  const wholeMonths = Math.floor(remMonths);
  const wholeDays = Math.round((remMonths - wholeMonths) * 30);
  return `${wholeYears}y ${wholeMonths}m ${wholeDays}d`;
}

function formatDegMin(deg: number): string {
  const d = Math.floor(deg);
  const m = Math.round((deg - d) * 60);
  if (m === 60) return `${d + 1}°00'`;
  return `${d}°${String(m).padStart(2, "0")}'`;
}

export function DashaBalanceSimulator({ lang }: { lang: FundamentalsLang }) {
  const [chandraRashi, setChandraRashi] = useState<number>(1); // Vrishabha
  const [degInRashi, setDegInRashi] = useState<number>(15.0); // 0..29.99

  const t = (txt: LocalizedText) => txt[lang] || txt.en;

  const span = 40 / 3; // 13°20' = 13.333333°
  const clampedRashiDeg = Math.min(29.99, Math.max(0, degInRashi));
  const totalLon = chandraRashi * 30 + clampedRashiDeg;
  const nakIdx = Math.min(26, Math.floor(totalLon / span));
  const degInNak = totalLon - nakIdx * span;

  const nak = NAKSHATRA_FUNDAMENTALS[nakIdx] ?? NAKSHATRA_FUNDAMENTALS[0];
  const lordInfo = GRAHA_FUNDAMENTALS.find((g) => g.id === nak.lord) ?? GRAHA_FUNDAMENTALS[0];
  const totalYears = DASHA_YEARS[nak.lord] ?? 10;

  const elapsedRatio = degInNak / span;
  const remainingRatio = 1 - elapsedRatio;
  const elapsedYears = totalYears * elapsedRatio;
  const remainingYears = totalYears * remainingRatio;
  const pada = Math.min(4, Math.floor(degInNak / (span / 4)) + 1);

  return (
    <div className="af-vakri-wrap">
      <div className="af-vakri-head">
        <div>
          <h2>
            {lang === "te"
              ? "వింశోత్తరి దశ బ్యాలెన్స్ కాలిక్యులేటర్ (రాశి డిగ్రీల ఆధారంగా)"
              : lang === "kn"
                ? "ವಿಂಶೋತ್ತರಿ ದಶಾ ಬ್ಯಾಲೆನ್ಸ್ ಕ್ಯಾಲ್ಕುಲೇಟರ್ (ರಾಶಿ ಡಿಗ್ರಿ ಆಧಾರಿತ)"
                : "Vimshottari Dasha Balance Calculator (From Chandra Rashi & Degree)"}
          </h2>
          <p className="af-muted">
            {lang === "te"
              ? "చంద్రుడు ఉన్న రాశి మరియు డిగ్రీ (0°–30°) ఇస్తే — జన్మ నక్షత్రం, పాదం, మరియు మిగిలిన మహాదశ బ్యాలెన్స్ ఆటోమేటిక్‌గా లెక్కించబడతాయి."
              : lang === "kn"
                ? "ಚಂದ್ರನ ರಾಶಿ ಮತ್ತು ಡಿಗ್ರಿ (0°–30°) ನೀಡಿದರೆ — ಜನ್ಮ ನಕ್ಷತ್ರ, ಪಾದ ಮತ್ತು ಉಳಿದ ಮಹಾದಶಾ ಬ್ಯಾಲೆನ್ಸ್ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಕಾಣಿಸುತ್ತದೆ."
                : "Select Chandra's Rashi and Longitude (0°–30°) — Janma Nakshatra, Pada, and Dasha Balance are calculated automatically!"}
          </p>
        </div>
      </div>

      <div className="af-vakri-grid">
        <div className="af-detail-card">
          <div className="af-sim-controls">
            <label className="af-inline-select">
              <span>Chandra Rashi:</span>
              <select value={chandraRashi} onChange={(e) => setChandraRashi(Number(e.target.value))}>
                {RASHI_FUNDAMENTALS.map((r) => (
                  <option key={r.index} value={r.index}>
                    {r.index + 1}. {t(r.name)}
                  </option>
                ))}
              </select>
            </label>
            <label className="af-inline-select">
              <span>Degree in Rashi:</span>
              <input
                type="number"
                className="af-search"
                style={{ width: "5.2rem" }}
                min={0}
                max={29.99}
                step={0.1}
                value={Number(degInRashi.toFixed(2))}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) setDegInRashi(Math.min(29.99, Math.max(0, v)));
                }}
              />
            </label>
          </div>

          <label className="af-slider-label" style={{ marginTop: "0.35rem" }}>
            <span>
              Chandra in {t(RASHI_FUNDAMENTALS[chandraRashi].name)}: <strong>{formatDegMin(clampedRashiDeg)}</strong>{" "}
              → <strong>{t(nak.name)} (Pada {pada})</strong>
            </span>
            <input
              type="range"
              min={0}
              max={29.95}
              step={0.05}
              value={clampedRashiDeg}
              onChange={(e) => setDegInRashi(Number(e.target.value))}
            />
          </label>

          <div className="af-pada-bar" aria-label="4 Padas of Nakshatra" style={{ marginTop: "0.85rem" }}>
            {[1, 2, 3, 4].map((p) => (
              <div key={p} className={`af-pada-box${pada === p ? " active" : ""}`}>
                <span>Pada {p}</span>
                <small>{((p - 1) * 3.333).toFixed(1)}°–{(p * 3.333).toFixed(1)}°</small>
              </div>
            ))}
          </div>

          <div className="af-adhika-bars" style={{ padding: "0.85rem 0 0" }}>
            <div className="af-bar-row">
              <span>Elapsed in {t(nak.name)}: {formatDegMin(degInNak)} ({Math.round(elapsedRatio * 100)}% = {formatYearsMonthsDays(elapsedYears)})</span>
              <div className="af-bar-track">
                <div className="af-bar-fill solar" style={{ width: `${elapsedRatio * 100}%` }} />
              </div>
            </div>
            <div className="af-bar-row">
              <span>Remaining Dasha Balance ({Math.round(remainingRatio * 100)}% = {formatYearsMonthsDays(remainingYears)})</span>
              <div className="af-bar-track">
                <div className="af-bar-fill lunar" style={{ width: `${remainingRatio * 100}%` }} />
              </div>
            </div>
          </div>
        </div>

        <div className="af-detail-card af-vakri-info">
          <div className="af-vakri-status margi">
            {t(lordInfo.name)} Dasha Balance: {formatYearsMonthsDays(remainingYears)}
          </div>
          <dl className="af-dl" style={{ marginTop: "0.85rem" }}>
            <div><dt>Janma Nakshatra</dt><dd>{nak.index}. {t(nak.name)}</dd></div>
            <div><dt>Nakshatra Lord</dt><dd>{t(lordInfo.name)} ({totalYears} Years)</dd></div>
            <div><dt>Pada</dt><dd>Pada {pada} of 4</dd></div>
            <div><dt>Arc in Nakshatra</dt><dd>{formatDegMin(degInNak)} / 13°20&apos;</dd></div>
          </dl>
          <div className="af-karaka-box">
            <strong>How it is calculated:</strong>
            <p>
              Total Longitude = {t(RASHI_FUNDAMENTALS[chandraRashi].name)} ({chandraRashi * 30}°) + {formatDegMin(clampedRashiDeg)} = {totalLon.toFixed(2)}°.
              Dividing by 13°20&apos; gives <strong>{t(nak.name)}</strong> (Pada {pada}), with {Math.round(remainingRatio * 100)}% of {totalYears}y remaining!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. INTERACTIVE LIVE YOGA & DOSHA SANDBOX ("WHAT IF?" KUNDALI)
// ============================================================================
const SANDBOX_GRAHAS: readonly GrahaId[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];

const SOUTH_INDIAN_BOXES: readonly { rashi: number; col: number; row: number }[] = [
  { rashi: 11, col: 0, row: 0 },
  { rashi: 0, col: 1, row: 0 },
  { rashi: 1, col: 2, row: 0 },
  { rashi: 2, col: 3, row: 0 },
  { rashi: 3, col: 3, row: 1 },
  { rashi: 4, col: 3, row: 2 },
  { rashi: 5, col: 3, row: 3 },
  { rashi: 6, col: 2, row: 3 },
  { rashi: 7, col: 1, row: 3 },
  { rashi: 8, col: 0, row: 3 },
  { rashi: 9, col: 0, row: 2 },
  { rashi: 10, col: 0, row: 1 },
];

type SandboxPlacements = Record<GrahaId, number>;

const DEFAULT_SANDBOX: SandboxPlacements = {
  Sun: 0,
  Moon: 3,
  Mars: 6,
  Mercury: 0,
  Jupiter: 3,
  Venus: 11,
  Saturn: 9,
  Rahu: 1,
  Ketu: 7,
};

export function YogaSandboxSimulator({ lang }: { lang: FundamentalsLang }) {
  const [lagna, setLagna] = useState<number>(0); // Mesha
  const [activeGraha, setActiveGraha] = useState<GrahaId>("Jupiter");
  const [placements, setPlacements] = useState<SandboxPlacements>(DEFAULT_SANDBOX);

  const t = (txt: LocalizedText) => txt[lang] || txt.en;
  const gName = (id: GrahaId) => t(GRAHA_FUNDAMENTALS.find((g) => g.id === id)!.name);
  const gShort = (id: GrahaId) => t(GRAHA_FUNDAMENTALS.find((g) => g.id === id)!.short);

  const houseOf = (rashi: number) => ((rashi - lagna + 12) % 12) + 1;

  const evaluations = useMemo(() => {
    const kendras = new Set([1, 4, 7, 10]);
    const list: { title: string; ok: boolean; detail: string }[] = [];

    // 1. Gajakesari Yoga
    const gkHouse = ((placements.Jupiter - placements.Moon + 12) % 12) + 1;
    list.push({
      title: "Gajakesari Yoga",
      ok: kendras.has(gkHouse),
      detail: `${gName("Jupiter")} is in H${gkHouse} from ${gName("Moon")} (needs 1, 4, 7, 10).`,
    });

    // 2. Budhaditya Yoga
    list.push({
      title: "Budhaditya Yoga",
      ok: placements.Sun === placements.Mercury,
      detail:
        placements.Sun === placements.Mercury
          ? `${gName("Sun")} + ${gName("Mercury")} together in ${t(RASHI_FUNDAMENTALS[placements.Sun].name)}.`
          : `${gName("Sun")} in ${t(RASHI_FUNDAMENTALS[placements.Sun].name)}, ${gName("Mercury")} in ${t(RASHI_FUNDAMENTALS[placements.Mercury].name)}.`,
    });

    // 3. Hamsa Mahapurusha Yoga
    const jupH = houseOf(placements.Jupiter);
    const hamsaOk = kendras.has(jupH) && [3, 8, 11].includes(placements.Jupiter);
    list.push({
      title: "Hamsa Mahapurusha Yoga",
      ok: hamsaOk,
      detail: `${gName("Jupiter")} in H${jupH} (${t(RASHI_FUNDAMENTALS[placements.Jupiter].name)}).`,
    });

    // 4. Kuja Dosha & Guru Relief Check
    const marsH = houseOf(placements.Mars);
    const isKujaHouse = [1, 2, 4, 7, 8, 12].includes(marsH);
    const jupAspectsMars = [1, 5, 7, 9].some((off) => ((placements.Jupiter + off - 1) % 12) === placements.Mars);
    list.push({
      title: "Kuja Dosha Check",
      ok: !isKujaHouse || jupAspectsMars,
      detail: !isKujaHouse
        ? `${gName("Mars")} in H${marsH} — No Kuja Dosha.`
        : jupAspectsMars
          ? `${gName("Mars")} in H${marsH}, but relieved by ${gName("Jupiter")} conjunction/aspect!`
          : `${gName("Mars")} in H${marsH} — Kuja Dosha active.`,
    });

    return list;
  }, [lagna, placements, lang]);

  return (
    <div className="af-vakri-wrap">
      <div className="af-vakri-head">
        <div>
          <h2>
            {lang === "te"
              ? 'లైవ్ యోగా & దోష శాండ్‌బాక్స్ ("What If?" కుండలి)'
              : lang === "kn"
                ? 'ಲೈವ್ ಯೋಗ ಮತ್ತು ದೋಷ ಸ್ಯಾಂಡ್‌ಬಾಕ್ಸ್ ("What If?" ಕುಂಡಲಿ)'
                : 'Live Yoga & Dosha Sandbox ("What If?" Kundali)'}
          </h2>
          <p className="af-muted">
            {lang === "te"
              ? "గ్రహాన్ని ఎంచుకుని కుండలిలోని ఏ రాశిపైనైనా క్లిక్ చేయండి — యోగాలు & దోషాలు వెంటనే మారడం చూడండి!"
              : lang === "kn"
                ? "ಗ್ರಹವನ್ನು ಆರಿಸಿ ಕುಂಡಲಿಯ ಯಾವುದೇ ರಾಶಿಯ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ — ಯೋಗ ಮತ್ತು ದೋಷಗಳು ತಕ್ಷಣ ಬದಲಾಗುವುದನ್ನು ನೋಡಿ!"
                : "Select a Graha below and click any Rashi box in the South Indian chart to test Yogas & Doshas live!"}
          </p>
        </div>
        <div className="af-chip-group">
          <button
            type="button"
            className="af-chip"
            onClick={() => {
              setLagna(0);
              setPlacements(DEFAULT_SANDBOX);
            }}
          >
            <RotateCcw size={14} /> Reset Sample
          </button>
        </div>
      </div>

      <div className="af-sim-controls">
        <label className="af-inline-select">
          <span>Lagna:</span>
          <select value={lagna} onChange={(e) => setLagna(Number(e.target.value))}>
            {RASHI_FUNDAMENTALS.map((r) => (
              <option key={r.index} value={r.index}>{t(r.name)}</option>
            ))}
          </select>
        </label>

        <div className="af-chip-group">
          {SANDBOX_GRAHAS.map((g) => (
            <button
              key={g}
              type="button"
              className={`af-chip${activeGraha === g ? " active" : ""}`}
              onClick={() => setActiveGraha(g)}
            >
              Place: {gName(g)}
            </button>
          ))}
        </div>
      </div>

      <div className="af-split-grid">
        <div className="af-kundali-grid">
          {Array.from({ length: 4 }, (_, row) =>
            Array.from({ length: 4 }, (_, col) => {
              const box = SOUTH_INDIAN_BOXES.find((b) => b.row === row && b.col === col);
              if (!box) {
                if (row === 1 && col === 1) {
                  return (
                    <div key="center" className="af-kundali-center">
                      <strong>Lagna: {t(RASHI_FUNDAMENTALS[lagna].name)}</strong>
                      <span style={{ fontSize: "0.78rem" }}>Click box to place {gName(activeGraha)}</span>
                    </div>
                  );
                }
                return null;
              }
              const h = houseOf(box.rashi);
              const planetsHere = SANDBOX_GRAHAS.filter((g) => placements[g] === box.rashi);
              return (
                <button
                  key={box.rashi}
                  type="button"
                  className={`af-kundali-cell${box.rashi === lagna ? " selected" : ""}`}
                  onClick={() => setPlacements((prev) => ({ ...prev, [activeGraha]: box.rashi }))}
                >
                  <span className="af-cell-num">H{h}</span>
                  <strong style={{ fontSize: "0.8rem" }}>{t(RASHI_FUNDAMENTALS[box.rashi].name)}</strong>
                  <div className="af-sandbox-planets">
                    {planetsHere.map((p) => (
                      <span key={p} className="af-sandbox-badge">{gShort(p)}</span>
                    ))}
                  </div>
                </button>
              );
            }),
          )}
        </div>

        <div className="af-detail-card">
          <h3>Live Yoga &amp; Dosha Results</h3>
          <div className="af-sandbox-results">
            {evaluations.map((ev) => (
              <div key={ev.title} className={`af-sandbox-item ${ev.ok ? "ok" : "no"}`}>
                <strong>{ev.ok ? "✅" : "❌"} {ev.title}</strong>
                <span>{ev.detail}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
