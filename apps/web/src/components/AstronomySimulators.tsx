import { useEffect, useMemo, useState } from "react";
import { Maximize2, Minimize2, Pause, Play, RotateCcw } from "lucide-react";
import {
  RASHI_FUNDAMENTALS,
  type FundamentalsLang,
  type LocalizedText,
} from "../lib/astrologyFundamentalsData";

const CX = 250;
const CY = 215;

function SpeedButtons({ speed, setSpeed }: { speed: number; setSpeed: (s: number) => void }) {
  return (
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
  );
}

// ============================================================================
// 1. LAGNA (24-HOUR EARTH ROTATION) SIMULATOR
// ============================================================================
export function LagnaSimulator({ lang }: { lang: FundamentalsLang }) {
  const [hour, setHour] = useState<number>(6); // 6:00 = Sunrise
  const [sunRashi, setSunRashi] = useState<number>(0); // Mesha
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [fullscreen, setFullscreen] = useState<boolean>(false);

  const t = (txt: LocalizedText) => txt[lang] || txt.en;

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setHour((h) => (h + 0.08 * speed) % 24);
    }, 50);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFullscreen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  // At 06:00 (Sunrise), East Horizon points to Sun's Rashi (sunRashi * 30 + 15 deg)
  const lagnaLon = (((sunRashi * 30 + 15) + ((hour - 6) / 24) * 360) % 360 + 360) % 360;
  const lagnaRashi = Math.floor(lagnaLon / 30) % 12;
  const lagnaDeg = (lagnaLon % 30).toFixed(1);
  const horizonAngleRad = -(lagnaLon * Math.PI) / 180;
  const sunAngleRad = -((sunRashi * 30 + 15) * Math.PI) / 180;

  const hh = Math.floor(hour);
  const mm = Math.floor((hour - hh) * 60);
  const timeStr = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;

  return (
    <div className="af-vakri-wrap">
      <div className="af-vakri-head">
        <div>
          <h2>
            {lang === "te"
              ? "లగ్న ఉదయ సిమ్యులేటర్ (24 గంటల భూభ్రమణం)"
              : lang === "kn"
                ? "ಲಗ್ನ ಉದಯ ಸಿಮ್ಯುಲೇಶನ್ (24 ಗಂಟೆಗಳ ಭೂಭ್ರಮಣ)"
                : "Lagna (Ascendant) Rising Simulator — 24h Earth Rotation"}
          </h2>
          <p className="af-muted">
            {lang === "te"
              ? "భూమి తన చుట్టూ తాను తిరిగేటప్పుడు తూర్పు దిక్కున ప్రతి 2 గంటలకు ఒక కొత్త రాశి (లగ్నం) ఎలా ఉదయిస్తుందో చూడండి."
              : lang === "kn"
                ? "ಭೂಮಿಯು ತನ್ನ ಸುತ್ತ ತಿರುಗುವಾಗ ಪೂರ್ವ ದಿಕ್ಕಿನಲ್ಲಿ ಪ್ರತಿ 2 ಗಂಟೆಗೊಮ್ಮೆ ಹೊಸ ಲಗ್ನ ಹೇಗೆ ಉದಯಿಸುತ್ತದೆ ನೋಡಿ."
                : "Watch how Earth's 24-hour spin makes a new Rashi rise on the Eastern Horizon every ~2 hours."}
          </p>
        </div>
        <label className="af-inline-select">
          <span>Surya Rashi:</span>
          <select value={sunRashi} onChange={(e) => setSunRashi(Number(e.target.value))}>
            {RASHI_FUNDAMENTALS.map((r) => (
              <option key={r.index} value={r.index}>{t(r.name)}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="af-vakri-grid">
        <div className={`af-vakri-canvas-card${fullscreen ? " af-fullscreen-overlay" : ""}`}>
          <div className="af-canvas-topbar">
            <span className="af-tithi-pill margi">
              {timeStr} · Lagna: {t(RASHI_FUNDAMENTALS[lagnaRashi].name)} ({lagnaDeg}°)
            </span>
            <button type="button" className="af-chip" onClick={() => setFullscreen((f) => !f)}>
              {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              {fullscreen ? "Restore" : "Full Screen"}
            </button>
          </div>

          <svg viewBox="0 0 500 430" className="af-vakri-svg">
            <circle cx={CX} cy={CY} r="172" fill="none" stroke="#cbd5e1" strokeWidth="22" opacity="0.35" />
            {RASHI_FUNDAMENTALS.map((r) => {
              const startRad = -(r.index * 30 * Math.PI) / 180;
              const midRad = -((r.index * 30 + 15) * Math.PI) / 180;
              const isLagna = lagnaRashi === r.index;
              return (
                <g key={r.index}>
                  <line
                    x1={CX + 161 * Math.cos(startRad)}
                    y1={CY + 161 * Math.sin(startRad)}
                    x2={CX + 183 * Math.cos(startRad)}
                    y2={CY + 183 * Math.sin(startRad)}
                    stroke="#94a3b8"
                    strokeWidth="1"
                  />
                  <text
                    x={CX + 196 * Math.cos(midRad)}
                    y={CY + 196 * Math.sin(midRad)}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="10.5"
                    fontWeight={isLagna ? "800" : "600"}
                    fill={isLagna ? "#1d4ed8" : "#475569"}
                  >
                    {t(r.name)}
                  </text>
                </g>
              );
            })}

            {/* Sun position */}
            <circle cx={CX + 132 * Math.cos(sunAngleRad)} cy={CY + 132 * Math.sin(sunAngleRad)} r="13" fill="#fbbf24" stroke="#d97706" strokeWidth="2" />
            <text x={CX + 132 * Math.cos(sunAngleRad)} y={CY + 132 * Math.sin(sunAngleRad) + 22} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#b45309">
              Surya
            </text>

            {/* East Horizon Ray */}
            <line
              x1={CX}
              y1={CY}
              x2={CX + 172 * Math.cos(horizonAngleRad)}
              y2={CY + 172 * Math.sin(horizonAngleRad)}
              stroke="#1d4ed8"
              strokeWidth="2.5"
              strokeDasharray="6 4"
            />
            <circle cx={CX + 172 * Math.cos(horizonAngleRad)} cy={CY + 172 * Math.sin(horizonAngleRad)} r="7" fill="#1d4ed8" stroke="#ffffff" strokeWidth="2" />

            {/* Rotating Earth at Center */}
            <circle cx={CX} cy={CY} r="36" fill="#2563eb" stroke="#93c5fd" strokeWidth="2" />
            <circle cx={CX + 32 * Math.cos(horizonAngleRad)} cy={CY + 32 * Math.sin(horizonAngleRad)} r="5" fill="#fde047" />
            <text x={CX} y={CY + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#ffffff">Earth</text>
          </svg>

          <div className="af-vakri-controls">
            <button type="button" className="af-chip active" onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause size={14} /> : <Play size={14} />} {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className="af-chip" onClick={() => { setPlaying(false); setHour(6); }}>
              <RotateCcw size={14} /> Sunrise (06:00)
            </button>
            <SpeedButtons speed={speed} setSpeed={setSpeed} />
            <label className="af-vakri-slider">
              <span>Time: <strong>{timeStr}</strong></span>
              <input type="range" min={0} max={23.9} step={0.1} value={hour} onChange={(e) => { setPlaying(false); setHour(Number(e.target.value)); }} />
            </label>
          </div>
        </div>

        <div className="af-detail-card af-vakri-info">
          <div className="af-vakri-status margi">
            Lagna: {t(RASHI_FUNDAMENTALS[lagnaRashi].name)} ({lagnaDeg}°)
          </div>
          <dl className="af-dl" style={{ marginTop: "0.85rem" }}>
            <div><dt>Local Time</dt><dd>{timeStr}</dd></div>
            <div><dt>Surya Rashi</dt><dd>{t(RASHI_FUNDAMENTALS[sunRashi].name)}</dd></div>
          </dl>
          <div className="af-karaka-box">
            <strong>Key Rule:</strong>
            <p>
              {lang === "te"
                ? "సూర్యోదయం (06:00) సమయంలో సూర్యుడు ఉన్న రాశే లగ్నం అవుతుంది. భూమి 24 గంటల్లో 360° తిరుగుతుంది కాబట్టి ప్రతి ~2 గంటలకు ఒక రాశి (30°) తూర్పున ఉదయిస్తుంది!"
                : lang === "kn"
                  ? "ಸೂರ್ಯೋದಯದ (06:00) ಸಮಯದಲ್ಲಿ ಸೂರ್ಯನಿರುವ ರಾಶಿಯೇ ಲಗ್ನವಾಗುತ್ತದೆ. ಪ್ರತಿ ~2 ಗಂಟೆಗೊಮ್ಮೆ ಒಂದು ಹೊಸ ರಾಶಿ ಪೂರ್ವದಲ್ಲಿ ಉದಯಿಸುತ್ತದೆ!"
                  : "At Sunrise (06:00), Lagna equals Surya's Rashi. Because Earth rotates 360° in 24 hours, each 30° Rashi rises on the Eastern Horizon for ~2 hours!"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. AYANAM (UTTARAYANA / DAKSHINAYANA & SEASONS) SIMULATOR
// ============================================================================
const RITUS: readonly { rashiRange: [number, number]; name: LocalizedText }[] = [
  { rashiRange: [11, 0], name: { en: "Vasanta Ritu (Spring)", kn: "ವಸಂತ ಋತು", te: "వసంత ఋతువు" } },
  { rashiRange: [1, 2], name: { en: "Grishma Ritu (Summer)", kn: "ಗ್ರೀಷ್ಮ ಋತು", te: "గ్రీష్మ ఋతువు" } },
  { rashiRange: [3, 4], name: { en: "Varsha Ritu (Monsoon)", kn: "ವರ್ಷ ಋತು", te: "వర్ష ఋతువు" } },
  { rashiRange: [5, 6], name: { en: "Sharad Ritu (Autumn)", kn: "ಶರದ್ ಋತು", te: "శరద్ ఋతువు" } },
  { rashiRange: [7, 8], name: { en: "Hemanta Ritu (Pre-winter)", kn: "ಹೇಮಂತ ಋತು", te: "హేమంత ఋతువు" } },
  { rashiRange: [9, 10], name: { en: "Shishira Ritu (Winter)", kn: "ಶಿಶಿರ ಋತು", te: "శిశిర ఋతువు" } },
];

export function AyanamSeasonsSimulator({ lang }: { lang: FundamentalsLang }) {
  const [suryaLon, setSuryaLon] = useState<number>(270); // 270 = Makara entry (Jan 14 / Uttarayana)
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [fullscreen, setFullscreen] = useState<boolean>(false);

  const t = (txt: LocalizedText) => txt[lang] || txt.en;

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setSuryaLon((d) => (d + 1.2 * speed) % 360);
    }, 55);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFullscreen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const suryaRashi = Math.floor(suryaLon / 30) % 12;
  // Uttarayana: Makara (270°) through Mithuna (90°); Dakshinayana: Karkataka (90°) through Dhanus (270°)
  const isUttarayana = suryaLon >= 270 || suryaLon < 90;
  const ritu = RITUS.find((r) => r.rashiRange.includes(suryaRashi)) ?? RITUS[0];
  const earthAngleRad = -((suryaLon + 180) * Math.PI) / 180;
  const ex = CX + 130 * Math.cos(earthAngleRad);
  const ey = CY + 130 * Math.sin(earthAngleRad);

  return (
    <div className="af-vakri-wrap">
      <div className="af-vakri-head">
        <div>
          <h2>
            {lang === "te"
              ? "ఉత్తరాయనం – దక్షిణాయనం & షడ్-ఋతువులు"
              : lang === "kn"
                ? "ಉತ್ತರಾಯಣ – ದಕ್ಷಿಣಾಯಣ ಮತ್ತು ಋತುಗಳು"
                : "Uttarayana, Dakshinayana & 6 Ritus Simulator (23.5° Tilt)"}
          </h2>
          <p className="af-muted">
            {lang === "te"
              ? "భూమి 23.5° వంపు వల్ల మకర సంక్రాంతి నుండి ఉత్తరాయనం, కర్కాటక సంక్రాంతి నుండి దక్షిణాయనం మరియు 6 ఋతువులు ఎలా ఏర్పడతాయో చూడండి."
              : lang === "kn"
                ? "ಭೂಮಿಯ 23.5° ಓರೆಯಿಂದ ಉತ್ತರಾಯಣ, ದಕ್ಷಿಣಾಯಣ ಮತ್ತು 6 ಋತುಗಳು ಹೇಗೆ ಉಂಟಾಗುತ್ತವೆ ನೋಡಿ."
                : "See how Earth's 23.5° axial tilt creates Uttarayana (Makara–Mithuna), Dakshinayana (Karkataka–Dhanus), and the 6 Ritus."}
          </p>
        </div>
      </div>

      <div className="af-vakri-grid">
        <div className={`af-vakri-canvas-card${fullscreen ? " af-fullscreen-overlay" : ""}`}>
          <div className="af-canvas-topbar">
            <span className={`af-tithi-pill ${isUttarayana ? "margi" : "sthambhana"}`}>
              {isUttarayana ? "Uttarayana" : "Dakshinayana"} · {t(ritu.name)}
            </span>
            <button type="button" className="af-chip" onClick={() => setFullscreen((f) => !f)}>
              {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              {fullscreen ? "Restore" : "Full Screen"}
            </button>
          </div>

          <svg viewBox="0 0 500 430" className="af-vakri-svg">
            <circle cx={CX} cy={CY} r="130" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 4" />
            {/* Solstice & Equinox Markers */}
            <text x={CX} y={40} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#15803d">Karkataka (90° · Dakshinayana)</text>
            <text x={CX} y={405} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#1d4ed8">Makara (270° · Uttarayana)</text>
            <text x={425} y={CY} textAnchor="middle" fontSize="10" fontWeight="700" fill="#64748b">Mesha (0°)</text>
            <text x={75} y={CY} textAnchor="middle" fontSize="10" fontWeight="700" fill="#64748b">Tula (180°)</text>

            {/* Sun at Center */}
            <circle cx={CX} cy={CY} r="24" fill="#fbbf24" stroke="#d97706" strokeWidth="2" />
            <text x={CX} y={CY + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="#78350f">Surya</text>

            {/* Sun Ray to Earth */}
            <line x1={CX} y1={CY} x2={ex} y2={ey} stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="5 4" />

            {/* Tilted Earth (23.5° constant axis tilt) */}
            <g transform={`translate(${ex}, ${ey}) rotate(23.5)`}>
              <circle cx="0" cy="0" r="18" fill="#2563eb" stroke="#93c5fd" strokeWidth="1.5" />
              <line x1="0" y1="-26" x2="0" y2="26" stroke="#ef4444" strokeWidth="2" />
              <line x1="-18" y1="0" x2="18" y2="0" stroke="#fde047" strokeWidth="1.2" strokeDasharray="2 2" />
            </g>
          </svg>

          <div className="af-vakri-controls">
            <button type="button" className="af-chip active" onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause size={14} /> : <Play size={14} />} {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className="af-chip" onClick={() => { setPlaying(false); setSuryaLon(270); }}>
              <RotateCcw size={14} /> Makara (270°)
            </button>
            <SpeedButtons speed={speed} setSpeed={setSpeed} />
            <label className="af-vakri-slider">
              <span>Surya: <strong>{Math.round(suryaLon)}°</strong></span>
              <input type="range" min={0} max={359} step={1} value={suryaLon} onChange={(e) => { setPlaying(false); setSuryaLon(Number(e.target.value)); }} />
            </label>
          </div>
        </div>

        <div className="af-detail-card af-vakri-info">
          <div className={`af-vakri-status ${isUttarayana ? "margi" : "sthambhana"}`}>
            {isUttarayana ? "☀️ Uttarayana (Northern Path)" : "🌤️ Dakshinayana (Southern Path)"}
          </div>
          <dl className="af-dl" style={{ marginTop: "0.85rem" }}>
            <div><dt>Surya Rashi</dt><dd>{t(RASHI_FUNDAMENTALS[suryaRashi].name)} ({Math.round(suryaLon % 30)}°)</dd></div>
            <div><dt>Current Ritu</dt><dd>{t(ritu.name)}</dd></div>
          </dl>
          <div className="af-karaka-box">
            <strong>6 Ritus Mapping:</strong>
            <p>Meena–Mesha: Vasanta · Vrishabha–Mithuna: Grishma · Karkataka–Simha: Varsha · Kanya–Tula: Sharad · Vrishchika–Dhanus: Hemanta · Makara–Kumbha: Shishira.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. GRAHA DRISHTI RAYS & D9 NAVAMSHA (3°20') SIMULATOR
// ============================================================================
const DRISHTI_PLANETS: readonly { key: string; label: string; aspects: number[] }[] = [
  { key: "Jupiter", label: "Guru (5, 7, 9)", aspects: [5, 7, 9] },
  { key: "Mars", label: "Kuja (4, 7, 8)", aspects: [4, 7, 8] },
  { key: "Saturn", label: "Shani (3, 7, 10)", aspects: [3, 7, 10] },
  { key: "Standard", label: "Surya / Chandra / Budha / Sukra (7)", aspects: [7] },
];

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

export function DrishtiD9Simulator({ lang }: { lang: FundamentalsLang }) {
  const [dPlanet, setDPlanet] = useState<string>("Jupiter");
  const [fromHouse, setFromHouse] = useState<number>(1);
  const [d1Rashi, setD1Rashi] = useState<number>(0);
  const [degInRashi, setDegInRashi] = useState<number>(11.5);
  const [fullscreen, setFullscreen] = useState<boolean>(false);

  const t = (txt: LocalizedText) => txt[lang] || txt.en;

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFullscreen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const planetDef = DRISHTI_PLANETS.find((p) => p.key === dPlanet) ?? DRISHTI_PLANETS[0];
  const aspectedHouses = planetDef.aspects.map((off) => ((fromHouse + off - 2) % 12) + 1);

  // D9 calculation: 9 padas of 3°20' (3.3333°), starting Rashi depends on element (Agni=0, Prithvi=9, Vayu=6, Jala=3)
  const elementStart = [0, 9, 6, 3][d1Rashi % 4];
  const padaIdx = Math.min(8, Math.floor(degInRashi / (30 / 9)));
  const d9Rashi = (elementStart + padaIdx) % 12;

  const cellSize = 76;
  const pad = 8;
  const boxCenter = (houseOrRashiIdx0: number) => {
    const b = SOUTH_INDIAN_BOXES.find((x) => x.rashi === houseOrRashiIdx0) ?? SOUTH_INDIAN_BOXES[0];
    return {
      x: pad + b.col * cellSize + cellSize / 2,
      y: pad + b.row * cellSize + cellSize / 2,
      rx: pad + b.col * cellSize,
      ry: pad + b.row * cellSize,
    };
  };
  // Map House 1..12 clockwise from Mesha (index 0) in South Indian chart
  const houseToBoxIdx = (h: number) => (h - 1) % 12;
  const fromCenter = boxCenter(houseToBoxIdx(fromHouse));

  return (
    <div className="af-vakri-wrap">
      <div className="af-vakri-head">
        <div>
          <h2>
            {lang === "te"
              ? "గ్రహ దృష్టి కిరణాలు & నవాంశ (D9 — 3°20') విభజన"
              : lang === "kn"
                ? "ಗ್ರಹ ದೃಷ್ಟಿ ಕಿರಣಗಳು ಮತ್ತು ನವಾಂಶ (D9 — 3°20') ವಿಭಜನೆ"
                : "Graha Drishti Rays & D9 Navamsha (3°20') Visualizer"}
          </h2>
          <p className="af-muted">
            {lang === "te"
              ? "సౌత్ ఇండియన్ కుండలిలో గ్రహ దృష్టులు ఏ భావాలపై పడతాయో మరియు ఒక 30° రాశి D9 నవాంశ చక్రంలో ఎలా మారుతుందో చూడండి."
              : lang === "kn"
                ? "ದಕ್ಷಿಣ ಭಾರತೀಯ ಕುಂಡಲಿಯಲ್ಲಿ ಗ್ರಹ ದೃಷ್ಟಿಗಳು ಯಾವ ಭಾವಗಳ ಮೇಲೆ ಬೀಳುತ್ತವೆ ಮತ್ತು D9 ನವಾಂಶ ಹೇಗೆ ಬರುತ್ತದೆ ನೋಡಿ."
                : "Inspect Graha Drishti rays and D9 Navamsha placement in South Indian chart style."}
          </p>
        </div>
        <button type="button" className="af-chip" onClick={() => setFullscreen((f) => !f)}>
          {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          {fullscreen ? "Restore" : "Full Screen"}
        </button>
      </div>

      <div className={`af-detail-grid${fullscreen ? " af-fullscreen-overlay" : ""}`}>
        {fullscreen && (
          <div className="af-canvas-topbar" style={{ gridColumn: "1 / -1" }}>
            <span className="af-tithi-pill margi">{planetDef.label} · D9: {t(RASHI_FUNDAMENTALS[d9Rashi].name)}</span>
            <button type="button" className="af-chip" onClick={() => setFullscreen(false)}>
              <Minimize2 size={15} /> Restore
            </button>
          </div>
        )}

        {/* Left: South Indian Drishti Chart */}
        <div className="af-detail-card">
          <h3>1. Graha Drishti (South Indian Chart)</h3>
          <div className="af-sim-controls">
            <select value={dPlanet} onChange={(e) => setDPlanet(e.target.value)}>
              {DRISHTI_PLANETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
            <select value={fromHouse} onChange={(e) => setFromHouse(Number(e.target.value))}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                <option key={h} value={h}>Placed in H{h}</option>
              ))}
            </select>
          </div>

          <svg viewBox="0 0 320 320" className="af-vakri-svg" style={{ maxWidth: "21rem", margin: "0 auto" }}>
            {/* Center Box */}
            <rect x={pad + cellSize} y={pad + cellSize} width={cellSize * 2} height={cellSize * 2} fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" rx="4" />
            <text x={160} y={154} textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#1e1b4b">Drishti</text>
            <text x={160} y={172} textAnchor="middle" fontSize="10" fontWeight="600" fill="#475569">H{fromHouse} → {aspectedHouses.map((h) => `H${h}`).join(", ")}</text>

            {/* 12 South Indian House Boxes */}
            {SOUTH_INDIAN_BOXES.map((b) => {
              const h = b.rashi + 1;
              const isFrom = h === fromHouse;
              const isHit = aspectedHouses.includes(h);
              const x = pad + b.col * cellSize;
              const y = pad + b.row * cellSize;
              return (
                <g key={h} onClick={() => setFromHouse(h)} style={{ cursor: "pointer" }}>
                  <rect
                    x={x}
                    y={y}
                    width={cellSize}
                    height={cellSize}
                    fill={isFrom ? "#1d4ed8" : isHit ? "#dcfce7" : "#ffffff"}
                    stroke={isFrom ? "#1e1b4b" : isHit ? "#16a34a" : "#94a3b8"}
                    strokeWidth={isFrom || isHit ? "2" : "1"}
                    rx="3"
                  />
                  <text x={x + cellSize / 2} y={y + cellSize / 2 - 2} textAnchor="middle" fontSize="13" fontWeight="800" fill={isFrom ? "#ffffff" : isHit ? "#166534" : "#0f172a"}>
                    H{h}
                  </text>
                  <text x={x + cellSize / 2} y={y + cellSize / 2 + 15} textAnchor="middle" fontSize="9.5" fontWeight="600" fill={isFrom ? "#dbeafe" : "#64748b"}>
                    {t(RASHI_FUNDAMENTALS[b.rashi].name)}
                  </text>
                </g>
              );
            })}

            {/* Aspect Rays */}
            {aspectedHouses.map((ah) => {
              const to = boxCenter(houseToBoxIdx(ah));
              return (
                <line
                  key={ah}
                  x1={fromCenter.x}
                  y1={fromCenter.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="#4f46e5"
                  strokeWidth="2.5"
                  strokeDasharray="6 3"
                />
              );
            })}
          </svg>
        </div>

        {/* Right: D9 Navamsha South Indian Chart + 3°20' Slicer */}
        <div className="af-detail-card">
          <h3>2. D9 Navamsha (South Indian Chart)</h3>
          <div className="af-sim-controls">
            <select value={d1Rashi} onChange={(e) => setD1Rashi(Number(e.target.value))}>
              {RASHI_FUNDAMENTALS.map((r) => (
                <option key={r.index} value={r.index}>D1: {t(r.name)}</option>
              ))}
            </select>
            <label className="af-vakri-slider" style={{ maxWidth: "100%" }}>
              <span>Degree: <strong>{degInRashi.toFixed(1)}°</strong> (Pada {padaIdx + 1})</span>
              <input type="range" min={0} max={29.9} step={0.2} value={degInRashi} onChange={(e) => setDegInRashi(Number(e.target.value))} />
            </label>
          </div>

          <svg viewBox="0 0 320 320" className="af-vakri-svg" style={{ maxWidth: "21rem", margin: "0 auto" }}>
            <rect x={pad + cellSize} y={pad + cellSize} width={cellSize * 2} height={cellSize * 2} fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" rx="4" />
            <text x={160} y={148} textAnchor="middle" fontSize="12" fontWeight="800" fill="#1e1b4b">D9 Navamsha</text>
            <text x={160} y={166} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#15803d">
              {t(RASHI_FUNDAMENTALS[d9Rashi].name)}
            </text>
            {d9Rashi === d1Rashi && (
              <text x={160} y={184} textAnchor="middle" fontSize="10" fontWeight="800" fill="#b45309">
                ★ Vargottama ★
              </text>
            )}

            {SOUTH_INDIAN_BOXES.map((b) => {
              const isD1 = b.rashi === d1Rashi;
              const isD9 = b.rashi === d9Rashi;
              const x = pad + b.col * cellSize;
              const y = pad + b.row * cellSize;
              const fill = isD1 && isD9 ? "#fef3c7" : isD9 ? "#dcfce7" : isD1 ? "#dbeafe" : "#ffffff";
              const stroke = isD1 && isD9 ? "#d97706" : isD9 ? "#16a34a" : isD1 ? "#2563eb" : "#94a3b8";
              return (
                <g key={b.rashi} onClick={() => setD1Rashi(b.rashi)} style={{ cursor: "pointer" }}>
                  <rect x={x} y={y} width={cellSize} height={cellSize} fill={fill} stroke={stroke} strokeWidth={isD1 || isD9 ? "2.2" : "1"} rx="3" />
                  <text x={x + cellSize / 2} y={y + cellSize / 2 - 2} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#0f172a">
                    {t(RASHI_FUNDAMENTALS[b.rashi].name)}
                  </text>
                  {(isD1 || isD9) && (
                    <text x={x + cellSize / 2} y={y + cellSize / 2 + 15} textAnchor="middle" fontSize="9.5" fontWeight="800" fill={isD9 ? "#15803d" : "#1d4ed8"}>
                      {isD1 && isD9 ? "D1 = D9" : isD9 ? "D9" : "D1"}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 4. AYANAMSHA (SAYANA VS NIRAYANA PRECESSION) SIMULATOR
// ============================================================================
export function AyanamshaSimulator({ lang }: { lang: FundamentalsLang }) {
  const [year, setYear] = useState<number>(2026);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [fullscreen, setFullscreen] = useState<boolean>(false);

  const t = (txt: LocalizedText) => txt[lang] || txt.en;

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setYear((y) => (y >= 3000 ? 285 : y + Math.round(12 * speed)));
    }, 60);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFullscreen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  // Lahiri zero-year ~285 CE, precession ~50.29 arcsec/year ≈ 1° per 71.58 years
  const ayanamshaDeg = Math.max(0, (year - 285) * (50.29 / 3600));
  const ayanRad = -(ayanamshaDeg * Math.PI) / 180;

  return (
    <div className="af-vakri-wrap">
      <div className="af-vakri-head">
        <div>
          <h2>
            {lang === "te"
              ? "సాయన vs నిరయన (అయనాంశ / విషువచ్చలనం)"
              : lang === "kn"
                ? "ಸಾಯನ vs ನಿರಯನ (ಅಯನಾಂಶ / ವಿಷುವಚ್ಚಲನ)"
                : "Sayana vs Nirayana (Ayanamsha / Precession) Simulator"}
          </h2>
          <p className="af-muted">
            {lang === "te"
              ? "భూమి అక్షం బొంగరంలా నెమ్మదిగా తిరగడం వల్ల (72 ఏళ్ళకు 1°) పాశ్చాత్య సాయన చక్రానికి, మన నిరయన చక్రానికి మధ్య అయనాంశ తేడా ఎలా వచ్చిందో చూడండి."
              : lang === "kn"
                ? "ಭೂಮಿಯ ಅಕ್ಷದ ನಿಧಾನ ಚಲನೆಯಿಂದ (72 ವರ್ಷಕ್ಕೆ 1°) ಸಾಯನ ಮತ್ತು ನಿರಯನ ರಾಶಿಚಕ್ರಗಳ ನಡುವೆ ~24° ವ್ಯತ್ಯಾಸ ಹೇಗೆ ಬಂತು ನೋಡಿ."
                : "See why Tropical (Sayana) and Sidereal (Nirayana) zodiacs drifted apart by ~24° since 285 CE (~1° every 72 years)."}
          </p>
        </div>
      </div>

      <div className="af-vakri-grid">
        <div className={`af-vakri-canvas-card${fullscreen ? " af-fullscreen-overlay" : ""}`}>
          <div className="af-canvas-topbar">
            <span className="af-tithi-pill sthambhana">Year: {year} CE · Ayanamsha: {ayanamshaDeg.toFixed(2)}°</span>
            <button type="button" className="af-chip" onClick={() => setFullscreen((f) => !f)}>
              {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              {fullscreen ? "Restore" : "Full Screen"}
            </button>
          </div>

          <svg viewBox="0 0 500 380" className="af-vakri-svg">
            <circle cx={CX} cy={190} r="145" fill="none" stroke="#94a3b8" strokeWidth="18" opacity="0.25" />
            {/* Fixed Nirayana 0° Mesha */}
            <line x1={CX} y1={190} x2={CX + 150} y2={190} stroke="#16a34a" strokeWidth="2.5" />
            <text x={CX + 156} y={194} fontSize="11" fontWeight="800" fill="#15803d">0° Mesha (Nirayana)</text>

            {/* Drifting Sayana 0° Vernal Point */}
            <line
              x1={CX}
              y1={190}
              x2={CX + 150 * Math.cos(-ayanRad)}
              y2={190 + 150 * Math.sin(-ayanRad)}
              stroke="#e11d48"
              strokeWidth="2.5"
              strokeDasharray="6 3"
            />
            <text
              x={CX + 152 * Math.cos(-ayanRad)}
              y={190 + 152 * Math.sin(-ayanRad) + 14}
              fontSize="11"
              fontWeight="800"
              fill="#be123c"
            >
              0° Aries (Sayana)
            </text>

            <circle cx={CX} cy={190} r="22" fill="#2563eb" />
            <text x={CX} y={194} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#ffffff">Earth</text>
          </svg>

          <div className="af-vakri-controls">
            <button type="button" className="af-chip active" onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause size={14} /> : <Play size={14} />} {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className="af-chip" onClick={() => { setPlaying(false); setYear(2026); }}>
              <RotateCcw size={14} /> 2026 CE
            </button>
            <SpeedButtons speed={speed} setSpeed={setSpeed} />
            <label className="af-vakri-slider">
              <span>Year: <strong>{year}</strong></span>
              <input type="range" min={285} max={3000} step={5} value={year} onChange={(e) => { setPlaying(false); setYear(Number(e.target.value)); }} />
            </label>
          </div>
        </div>

        <div className="af-detail-card af-vakri-info">
          <div className="af-vakri-status sthambhana">
            Ayanamsha Gap: {ayanamshaDeg.toFixed(2)}°
          </div>
          <div className="af-karaka-box" style={{ marginTop: "0.9rem" }}>
            <strong>Formula:</strong>
            <p>Nirayana (Vedic) = Sayana (Tropical) − Ayanamsha ({ayanamshaDeg.toFixed(2)}°). In ~285 CE, both aligned at 0° Mesha (Chitra at 180°).</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 5. ADHIKA MASA (LUNAR VS SOLAR YEAR) SIMULATOR
// ============================================================================
export function AdhikaMasaSimulator({ lang }: { lang: FundamentalsLang }) {
  const [months, setMonths] = useState<number>(33);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [fullscreen, setFullscreen] = useState<boolean>(false);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setMonths((m) => (m >= 40 ? 0 : Number((m + 0.25 * speed).toFixed(2))));
    }, 70);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFullscreen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const lunarDays = months * 29.53;
  const solarDays = months * 30.4375;
  const gapDays = solarDays - lunarDays;
  const adhikaReached = gapDays >= 29.53;

  return (
    <div className="af-vakri-wrap">
      <div className="af-vakri-head">
        <div>
          <h2>
            {lang === "te"
              ? "అధిక మాసం సిమ్యులేటర్ (సౌరమానం vs చంద్రమానం)"
              : lang === "kn"
                ? "ಅಧಿಕ ಮಾಸ ಸಿಮ್ಯುಲೇಶನ್ (ಸೌರಮಾನ vs ಚಂದ್ರಮಾನ)"
                : "Adhika Masa Simulator (Solar vs Lunar Year Gap)"}
          </h2>
          <p className="af-muted">
            {lang === "te"
              ? "చంద్రమాన సంవత్సరం (354 రోజులు) సౌరమాన సంవత్సరం (365 రోజులు) కంటే ఏటా ~11 రోజులు తక్కువగా ఉండటంతో ప్రతి 32.5 నెలలకు ఒక అధిక మాసం ఎలా వస్తుందో చూడండి."
              : lang === "kn"
                ? "ಚಂದ್ರಮಾನ ವರ್ಷ (354 ದಿನ) ಸೌರಮಾನ ವರ್ಷಕ್ಕಿಂತ (365 ದಿನ) ಪ್ರತಿ ವರ್ಷ ~11 ದಿನ ಕಡಿಮೆ ಇರುವುದರಿಂದ 32.5 ತಿಂಗಳಿಗೊಮ್ಮೆ ಅಧಿಕ ಮಾಸ ಹೇಗೆ ಬರುತ್ತದೆ ನೋಡಿ."
                : "See how the ~11 day/year gap between Lunar (354d) and Solar (365d) years accumulates to 1 extra Adhika Masa every ~32.5 months."}
          </p>
        </div>
      </div>

      <div className="af-vakri-grid">
        <div className={`af-vakri-canvas-card${fullscreen ? " af-fullscreen-overlay" : ""}`}>
          <div className="af-canvas-topbar">
            <span className={`af-tithi-pill ${adhikaReached ? "vakri" : "margi"}`}>
              Elapsed: {months.toFixed(1)} Months · Gap: {gapDays.toFixed(1)} Days
            </span>
            <button type="button" className="af-chip" onClick={() => setFullscreen((f) => !f)}>
              {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              {fullscreen ? "Restore" : "Full Screen"}
            </button>
          </div>

          <div className="af-adhika-bars">
            <div className="af-bar-row">
              <span>Solar Calendar ({solarDays.toFixed(0)} days)</span>
              <div className="af-bar-track"><div className="af-bar-fill solar" style={{ width: `${Math.min(100, (solarDays / 1220) * 100)}%` }} /></div>
            </div>
            <div className="af-bar-row">
              <span>Lunar Calendar ({lunarDays.toFixed(0)} days)</span>
              <div className="af-bar-track"><div className="af-bar-fill lunar" style={{ width: `${Math.min(100, (lunarDays / 1220) * 100)}%` }} /></div>
            </div>
            <div className="af-bar-row">
              <span>Accumulated Gap ({gapDays.toFixed(1)} / 29.5 days for Adhika Masa)</span>
              <div className="af-bar-track"><div className="af-bar-fill gap" style={{ width: `${Math.min(100, (gapDays / 29.53) * 100)}%` }} /></div>
            </div>
          </div>

          <div className="af-vakri-controls">
            <button type="button" className="af-chip active" onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause size={14} /> : <Play size={14} />} {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className="af-chip" onClick={() => { setPlaying(false); setMonths(0); }}>
              <RotateCcw size={14} /> Reset
            </button>
            <SpeedButtons speed={speed} setSpeed={setSpeed} />
            <label className="af-vakri-slider">
              <span>Months: <strong>{months.toFixed(1)}</strong></span>
              <input type="range" min={0} max={40} step={0.5} value={months} onChange={(e) => { setPlaying(false); setMonths(Number(e.target.value)); }} />
            </label>
          </div>
        </div>

        <div className="af-detail-card af-vakri-info">
          <div className={`af-vakri-status ${adhikaReached ? "vakri" : "margi"}`}>
            {adhikaReached ? "🌕 Adhika Masa Triggered! (No-Sankranti Lunar Month)" : "🌙 Counting Gap Towards Next Adhika Masa"}
          </div>
          <div className="af-karaka-box" style={{ marginTop: "0.9rem" }}>
            <strong>Why 32.5 Months?</strong>
            <p>1 Solar Year = 365.25 days. 12 Lunar Months = 354.37 days. Difference = 10.88 days/year (~0.91 days/month). After ~32.5 months, 29.53 days accumulate — creating one full Adhika Masa!</p>
          </div>
        </div>
      </div>
    </div>
  );
}
