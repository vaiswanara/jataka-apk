import { useEffect, useMemo, useState } from "react";
import { Maximize2, Minimize2, Pause, Play, RotateCcw } from "lucide-react";
import type { FundamentalsLang, LocalizedText } from "../lib/astrologyFundamentalsData";

type EclipseMode = "solar" | "lunar";

const TITHI_NAMES: readonly LocalizedText[] = [
  { en: "Pratipada", kn: "ಪಾಡ್ಯ", te: "పాడ్యమి" },
  { en: "Dwitiya", kn: "ಬಿದಿಗೆ", te: "విదియ" },
  { en: "Tritiya", kn: "ತದಿಗೆ", te: "తదియ" },
  { en: "Chaturthi", kn: "ಚೌತಿ", te: "చవితి" },
  { en: "Panchami", kn: "ಪಂಚಮಿ", te: "పంచమి" },
  { en: "Shashthi", kn: "ಷಷ್ಠಿ", te: "షష్ఠి" },
  { en: "Saptami", kn: "ಸಪ್ತಮಿ", te: "సప్తమి" },
  { en: "Ashtami", kn: "ಅಷ್ಟಮಿ", te: "అష్టమి" },
  { en: "Navami", kn: "ನವಮಿ", te: "నవమి" },
  { en: "Dashami", kn: "ದಶಮಿ", te: "దశమి" },
  { en: "Ekadashi", kn: "ಏಕಾದಶಿ", te: "ఏకాదశి" },
  { en: "Dwadashi", kn: "ದ್ವಾದಶಿ", te: "ద్వాదశి" },
  { en: "Trayodashi", kn: "ತ್ರಯೋದಶಿ", te: "త్రయోదశి" },
  { en: "Chaturdashi", kn: "ಚತುರ್ದಶಿ", te: "చతుర్దశి" },
  { en: "Pournami", kn: "ಹುಣ್ಣಿಮೆ", te: "పౌర్ణమి" },
  { en: "Pratipada", kn: "ಪಾಡ್ಯ", te: "పాడ్యమి" },
  { en: "Dwitiya", kn: "ಬಿದಿಗೆ", te: "విదియ" },
  { en: "Tritiya", kn: "ತದಿಗೆ", te: "తదియ" },
  { en: "Chaturthi", kn: "ಚೌತಿ", te: "చవితి" },
  { en: "Panchami", kn: "ಪಂಚಮಿ", te: "పంచమి" },
  { en: "Shashthi", kn: "ಷಷ್ಠಿ", te: "షష్ఠి" },
  { en: "Saptami", kn: "ಸಪ್ತಮಿ", te: "సప్తమి" },
  { en: "Ashtami", kn: "ಅಷ್ಟಮಿ", te: "అష్టమి" },
  { en: "Navami", kn: "ನವಮಿ", te: "నవమి" },
  { en: "Dashami", kn: "ದಶಮಿ", te: "దశమి" },
  { en: "Ekadashi", kn: "ಏಕಾದಶಿ", te: "ఏకాదశి" },
  { en: "Dwadashi", kn: "ದ್ವಾದಶಿ", te: "ద్వాదశి" },
  { en: "Trayodashi", kn: "ತ್ರಯೋದಶಿ", te: "త్రయోదశి" },
  { en: "Chaturdashi", kn: "ಚತುರ್ದಶಿ", te: "చతుర్దశి" },
  { en: "Amavasya", kn: "ಅಮಾವಾಸ್ಯೆ", te: "అమావాస్య" },
];

const EC_TEXT = {
  heading: {
    en: "Solar & Lunar Eclipse + Chandra Kalalu (Tithi) Simulator",
    kn: "ಸೂರ್ಯ-ಚಂದ್ರ ಗ್ರಹಣ ಮತ್ತು ಚಂದ್ರ ಕಲೆಗಳು (ತಿಥಿ) ಸಿಮ್ಯುಲೇಟರ್",
    te: "సూర్య-చంద్ర గ్రహణం & చంద్ర కళలు (తిథులు) సిమ్యులేటర్",
  },
  sub: {
    en: "Observe how Chandra's phases (Kalalu / Tithis) wax and wane, and why eclipses happen only near Rahu or Ketu.",
    kn: "ಚಂದ್ರನ ಕಲೆಗಳು (ತಿಥಿಗಳು) ಹೇಗೆ ಹೆಚ್ಚುತ್ತವೆ-ಕಡಿಮೆಯಾಗುತ್ತವೆ ಮತ್ತು ರಾಹು-ಕೇತು ಸಮೀಪ ಗ್ರಹಣ ಏಕೆ ಬರುತ್ತದೆ ಎಂದು ನೋಡಿ.",
    te: "చంద్రుని కళలు (తిథులు) ఎలా పెరుగుతాయో-తగ్గుతాయో మరియు రాహు-కేతువుల వద్ద మాత్రమే గ్రహణం ఎందుకు వస్తుందో చూడండి.",
  },
  solarBtn: {
    en: "Solar Eclipse (Amavasya)",
    kn: "ಸೂರ್ಯ ಗ್ರಹಣ (ಅಮಾವಾಸ್ಯೆ)",
    te: "సూర్య గ్రహణం (అమావాస్య)",
  },
  lunarBtn: {
    en: "Lunar Eclipse (Pournami)",
    kn: "ಚಂದ್ರ ಗ್ರಹಣ (ಹುಣ್ಣಿಮೆ)",
    te: "చంద్ర గ్రహణం (పౌర్ణమి)",
  },
  noEclipse: {
    en: "No Eclipse — Normal Tithi / Phase",
    kn: "ಗ್ರಹಣವಿಲ್ಲ — ಸಾಮಾನ್ಯ ತಿಥಿ",
    te: "గ్రహణం లేదు — సాధారణ తిథి",
  },
  partialSolar: {
    en: "Partial Solar Eclipse (Khandagrasa Surya Grahana)",
    kn: "ಖಂಡಗ್ರಾಸ ಸೂರ್ಯ ಗ್ರಹಣ",
    te: "ఖండగ్రాస సూర్య గ్రహణం (పాక్షికం)",
  },
  totalSolar: {
    en: "Total Solar Eclipse (Khagrasa Surya Grahana)",
    kn: "ಖಗ್ರಾಸ ಸೂರ್ಯ ಗ್ರಹಣ (ಸಂಪೂರ್ಣ)",
    te: "ఖగ్రాస సూర్య గ్రహణం (సంపూర్ణ)",
  },
  partialLunar: {
    en: "Partial Lunar Eclipse (Khandagrasa Chandra Grahana)",
    kn: "ಖಂಡಗ್ರಾಸ ಚಂದ್ರ ಗ್ರಹಣ",
    te: "ఖండగ్రాస చంద్ర గ్రహణం (పాక్షికం)",
  },
  totalLunar: {
    en: "Total Lunar Eclipse (Khagrasa / Blood Moon)",
    kn: "ಖಗ್ರಾಸ ಚಂದ್ರ ಗ್ರಹಣ (ಸಂಪೂರ್ಣ)",
    te: "ఖగ్రాస చంద్ర గ్రహణం (సంపೂರ್ణ)",
  },
  shukla: { en: "Shukla", kn: "ಶುಕ್ಲ", te: "శుక్ల" },
  krishna: { en: "Krishna", kn: "ಕೃಷ್ಣ", te: "కృష్ణ" },
  whyNote: {
    en: "Chandra's orbit is tilted ~5.1° to the Ecliptic. So every Amavasya/Pournami does not cause an eclipse — Surya & Chandra must be within ~15° of Rahu or Ketu!",
    kn: "ಚಂದ್ರನ ಕಕ್ಷೆಯು ಕ್ರಾಂತಿವೃತ್ತಕ್ಕೆ ~5.1° ಓರೆಯಾಗಿದೆ. ಆದ್ದರಿಂದ ರಾಹು ಅಥವಾ ಕೇತುವಿನ ~15° ಒಳಗಿದ್ದಾಗ ಮಾತ್ರ ಗ್ರಹಣವಾಗುತ್ತದೆ.",
    te: "చంద్రుని కక్ష్య క్రాంతివృత్తానికి ~5.1° వంపుగా ఉంటుంది. అందుకే సూర్య-చంద్రులు రాహువు లేదా కేతువుకు ~15° లోపు ఉన్నప్పుడే గ్రహణం ఏర్పడుతుంది!",
  },
} as const;

/** Build an SVG path for the lit portion of a circle centered at (cx, cy) with radius r, given phaseDeg 0..360. */
function moonPhasePath(cx: number, cy: number, r: number, phaseDeg: number): string {
  const rad = (phaseDeg * Math.PI) / 180;
  // Illuminated fraction: 0 at 0° (New Moon), 1 at 180° (Full Moon)
  // Using right-side waxing (Shukla: 0->180) and left-side waning (Krishna: 180->360)
  const cosP = Math.cos(rad); // +1 at 0°, 0 at 90°, -1 at 180°, 0 at 270°
  const rx = Math.abs(cosP) * r;
  if (phaseDeg <= 1 || phaseDeg >= 359) return "";
  if (Math.abs(phaseDeg - 180) <= 1) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`;
  }
  const waxing = phaseDeg < 180;
  if (waxing) {
    // Right semicircle is lit, inner terminator sweeps based on cosP
    const sweepInner = cosP > 0 ? 0 : 1;
    return `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z`;
  }
  // Waning: left semicircle is lit
  const sweepInner = cosP > 0 ? 1 : 0;
  return `M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${rx} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z`;
}

export default function EclipseSimulator({ lang }: { lang: FundamentalsLang }) {
  const [mode, setMode] = useState<EclipseMode>("solar");
  const [moonPhaseDeg, setMoonPhaseDeg] = useState<number>(0);
  const [nodeDistDeg, setNodeDistDeg] = useState<number>(2);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [fullscreen, setFullscreen] = useState<boolean>(false);

  const t = (txt: LocalizedText) => txt[lang] || txt.en;

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setMoonPhaseDeg((d) => (d + 1.5 * speed) % 360);
    }, 50);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const handleModeSwitch = (nextMode: EclipseMode) => {
    setMode(nextMode);
    setPlaying(false);
    setMoonPhaseDeg(nextMode === "solar" ? 0 : 180);
  };

  const sunX = 76;
  const sunY = 160;
  const earthX = 345;
  const earthY = 160;
  const moonOrbitR = 92;

  const rad = Math.PI - (moonPhaseDeg * Math.PI) / 180;
  const moonX = earthX + moonOrbitR * Math.cos(rad);
  const tiltOffset = Math.sin((nodeDistDeg * Math.PI) / 180) * 58;
  const moonY = earthY + moonOrbitR * Math.sin(rad) - (Math.cos(rad) < 0 ? tiltOffset : -tiltOffset * 0.5);

  const sim = useMemo(() => {
    const distToNew = Math.min(moonPhaseDeg, 360 - moonPhaseDeg);
    const distToFull = Math.abs(moonPhaseDeg - 180);
    const alignedSolar = distToNew <= 12;
    const alignedLunar = distToFull <= 12;
    const totalOffset = nodeDistDeg + (mode === "solar" ? distToNew * 0.8 : distToFull * 0.8);

    let status: "none" | "partial" | "total" = "none";
    let label: LocalizedText = EC_TEXT.noEclipse;
    let coverage = 0;

    if (mode === "solar" && alignedSolar) {
      if (totalOffset <= 5) {
        status = "total";
        label = EC_TEXT.totalSolar;
        coverage = 1;
      } else if (totalOffset <= 15) {
        status = "partial";
        label = EC_TEXT.partialSolar;
        coverage = Math.max(0.2, 1 - (totalOffset - 5) / 12);
      }
    } else if (mode === "lunar" && alignedLunar) {
      if (totalOffset <= 5) {
        status = "total";
        label = EC_TEXT.totalLunar;
        coverage = 1;
      } else if (totalOffset <= 15) {
        status = "partial";
        label = EC_TEXT.partialLunar;
        coverage = Math.max(0.2, 1 - (totalOffset - 5) / 12);
      }
    }

    // Tithi calculation (0..29)
    let tithiIdx = Math.floor(moonPhaseDeg / 12) % 30;
    if (distToNew <= 5) tithiIdx = 29; // Amavasya
    else if (distToFull <= 5) tithiIdx = 14; // Pournami
    const paksha = tithiIdx <= 14 ? EC_TEXT.shukla : EC_TEXT.krishna;
    const kalaPct = Math.round(((1 - Math.cos((moonPhaseDeg * Math.PI) / 180)) / 2) * 100);

    return {
      status,
      label,
      coverage,
      isNewMoon: distToNew <= 15,
      isFullMoon: distToFull <= 15,
      tithiName: TITHI_NAMES[tithiIdx],
      paksha,
      kalaPct,
      isSpecialTithi: tithiIdx === 14 || tithiIdx === 29,
    };
  }, [mode, moonPhaseDeg, nodeDistDeg]);

  const litPhasePath = moonPhasePath(41, 48, 19, moonPhaseDeg);

  return (
    <div className="af-vakri-wrap">
      <div className="af-vakri-head">
        <div>
          <h2>{t(EC_TEXT.heading)}</h2>
          <p className="af-muted">{t(EC_TEXT.sub)}</p>
        </div>
        <div className="af-chip-group">
          <button
            type="button"
            className={`af-chip${mode === "solar" ? " active" : ""}`}
            onClick={() => handleModeSwitch("solar")}
          >
            ☀️ {t(EC_TEXT.solarBtn)}
          </button>
          <button
            type="button"
            className={`af-chip${mode === "lunar" ? " active" : ""}`}
            onClick={() => handleModeSwitch("lunar")}
          >
            🌕 {t(EC_TEXT.lunarBtn)}
          </button>
        </div>
      </div>

      <div className="af-vakri-grid">
        <div className={`af-eclipse-canvas-card${fullscreen ? " af-fullscreen-overlay" : ""}`}>
          <div className="af-canvas-topbar">
            <span className="af-tithi-pill">
              {sim.isSpecialTithi
                ? t(sim.tithiName)
                : `${t(sim.paksha)} ${t(sim.tithiName)}`} · {sim.kalaPct}% Kalalu
            </span>
            <button
              type="button"
              className="af-chip"
              onClick={() => setFullscreen((f) => !f)}
              title={fullscreen ? "Restore size" : "Full screen zoom"}
            >
              {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              {fullscreen ? "Restore" : "Full Screen"}
            </button>
          </div>

          <svg viewBox="0 0 520 320" className="af-eclipse-svg" role="img" aria-label="Eclipse Simulation">
            <rect x="0" y="0" width="520" height="320" rx="12" fill="#0f172a" />

            {/* Ecliptic / Node Line */}
            <line x1="30" y1={sunY} x2="495" y2={sunY} stroke="#475569" strokeWidth="1" strokeDasharray="4 4" />

            {/* Earth Shadow Cone (Umbra) */}
            <polygon
              points={`${earthX},${earthY - 18} 510,${earthY - 4} 510,${earthY + 4} ${earthX},${earthY + 18}`}
              fill="rgba(2, 6, 23, 0.78)"
              stroke="#334155"
              strokeWidth="0.8"
            />

            {/* Moon Shadow Cone when near New Moon */}
            {sim.isNewMoon && (
              <polygon
                points={`${moonX},${moonY - 7} ${earthX + 10},${moonY - 2} ${earthX + 10},${moonY + 2} ${moonX},${moonY + 7}`}
                fill="rgba(2, 6, 23, 0.7)"
              />
            )}

            {/* Moon Orbit */}
            <circle cx={earthX} cy={earthY} r={moonOrbitR} fill="none" stroke="#38bdf8" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.5" />

            {/* Rahu & Ketu Node Badges */}
            <g>
              <circle cx={earthX - moonOrbitR} cy={earthY} r="4.5" fill="#a855f7" />
              <text x={earthX - moonOrbitR} y={earthY + 18} textAnchor="middle" fontSize="10" fontWeight="700" fill="#d8b4fe">
                Rahu / Ketu
              </text>
              <circle cx={earthX + moonOrbitR} cy={earthY} r="4.5" fill="#a855f7" />
              <text x={earthX + moonOrbitR} y={earthY + 18} textAnchor="middle" fontSize="10" fontWeight="700" fill="#d8b4fe">
                Ketu / Rahu
              </text>
            </g>

            {/* Sun */}
            <defs>
              <radialGradient id="afSunGrad">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="70%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#d97706" />
              </radialGradient>
            </defs>
            <circle cx={sunX} cy={sunY} r="36" fill="url(#afSunGrad)" />
            <text x={sunX} y={sunY + 52} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#fde68a">
              Surya
            </text>

            {/* Earth */}
            <circle cx={earthX} cy={earthY} r="18" fill="#2563eb" stroke="#93c5fd" strokeWidth="1.5" />
            <text x={earthX} y={earthY + 32} textAnchor="middle" fontSize="11" fontWeight="700" fill="#bfdbfe">
              Earth
            </text>

            {/* Moon in Orbit (left half sunlit facing Surya, right half dark shadow) */}
            <g>
              <circle cx={moonX} cy={moonY} r="9" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.2" />
              <path
                d={`M ${moonX} ${moonY - 9} A 9 9 0 0 0 ${moonX} ${moonY + 9} Z`}
                fill={mode === "lunar" && sim.status === "total" ? "#dc2626" : "#f8fafc"}
              />
              <text x={moonX} y={moonY - 14} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#f8fafc">
                Chandra
              </text>
            </g>

            {/* Earth Sky View Inset (Top-Right): Solar Eclipse OR Chandra Kalalu / Lunar Eclipse */}
            <g transform="translate(418, 14)">
              <rect x="0" y="0" width="88" height="92" rx="10" fill="#020617" stroke="#475569" strokeWidth="1" />
              <text x="44" y="13" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#94a3b8">
                {mode === "solar" && sim.status !== "none" ? "SURYA VIEW" : "CHANDRA VIEW"}
              </text>
              {mode === "solar" && sim.status !== "none" ? (
                <>
                  <circle cx="44" cy="48" r="20" fill="#fbbf24" />
                  <circle
                    cx={44 + (1 - sim.coverage) * 20}
                    cy={48 - nodeDistDeg * 0.6}
                    r="19.5"
                    fill="#020617"
                  />
                </>
              ) : (
                <>
                  <circle cx="44" cy="48" r="19" fill="#1e293b" stroke="#475569" strokeWidth="1" />
                  {mode === "lunar" && sim.status === "total" ? (
                    <circle cx="44" cy="48" r="19" fill="#b91c1c" />
                  ) : (
                    <>
                      {litPhasePath && <path d={litPhasePath} transform="translate(3, 0)" fill="#f8fafc" />}
                      {mode === "lunar" && sim.status === "partial" && (
                        <circle
                          cx={44 + (1 - sim.coverage) * 18}
                          cy={48 - nodeDistDeg * 0.5}
                          r="19"
                          fill="rgba(2, 6, 23, 0.85)"
                        />
                      )}
                    </>
                  )}
                </>
              )}
              <text x="44" y="82" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#cbd5e1">
                {sim.isSpecialTithi ? t(sim.tithiName) : `${t(sim.paksha)} ${t(sim.tithiName)}`}
              </text>
            </g>
          </svg>

          <div className="af-vakri-controls">
            <button type="button" className="af-chip active" onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause size={14} /> : <Play size={14} />}
              {playing ? "Pause" : "Orbit"}
            </button>
            <button
              type="button"
              className="af-chip"
              onClick={() => {
                setPlaying(false);
                setMoonPhaseDeg(mode === "solar" ? 0 : 180);
                setNodeDistDeg(2);
              }}
            >
              <RotateCcw size={14} /> Reset
            </button>
            <div className="af-speed-group" role="group" aria-label="Simulation speed">
              {([0.5, 1, 2, 4] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`af-speed-btn${speed === s ? " active" : ""}`}
                  onClick={() => setSpeed(s)}
                >
                  {s}x
                </button>
              ))}
            </div>
            <label className="af-vakri-slider">
              <span>Phase: <strong>{Math.round(moonPhaseDeg)}°</strong></span>
              <input
                type="range"
                min={0}
                max={359}
                step={1}
                value={moonPhaseDeg}
                onChange={(e) => {
                  setPlaying(false);
                  setMoonPhaseDeg(Number(e.target.value));
                }}
              />
            </label>
          </div>
        </div>

        <div className="af-detail-card af-vakri-info">
          <div className={`af-vakri-status ${sim.status === "total" ? "vakri" : sim.status === "partial" ? "sthambhana" : "margi"}`}>
            {sim.status === "total" && "🌑 "}
            {sim.status === "partial" && "🌗 "}
            {sim.status === "none" && "🌙 "}
            {t(sim.label)}
          </div>

          <dl className="af-dl" style={{ marginTop: "0.85rem" }}>
            <div>
              <dt>Current Tithi</dt>
              <dd>{sim.isSpecialTithi ? t(sim.tithiName) : `${t(sim.paksha)} ${t(sim.tithiName)}`}</dd>
            </div>
            <div>
              <dt>Chandra Kalalu (Lit)</dt>
              <dd>{sim.kalaPct}%</dd>
            </div>
          </dl>

          <div className="af-combust-box" style={{ marginTop: "0.9rem" }}>
            <label className="af-slider-label">
              <span>
                Distance from Rahu / Ketu (Node): <strong>{nodeDistDeg}°</strong>
              </span>
              <input
                type="range"
                min={0}
                max={25}
                step={1}
                value={nodeDistDeg}
                onChange={(e) => setNodeDistDeg(Number(e.target.value))}
              />
            </label>
            <p className="af-muted">
              Drag this slider! Within <strong>0°–5°</strong> = Total Eclipse, <strong>6°–15°</strong> = Partial, <strong>&gt;15°</strong> = No Eclipse.
            </p>
          </div>

          <div className="af-karaka-box" style={{ marginTop: "0.9rem" }}>
            <strong>Key Jyotisha &amp; Astronomy Rule:</strong>
            <p>{t(EC_TEXT.whyNote)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
