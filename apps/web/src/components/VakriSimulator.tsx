import { useEffect, useMemo, useState } from "react";
import { Maximize2, Minimize2, Pause, Play, RotateCcw } from "lucide-react";
import {
  RASHI_FUNDAMENTALS,
  type FundamentalsLang,
  type LocalizedText,
} from "../lib/astrologyFundamentalsData";

type SimPlanetKey = "Mars" | "Jupiter" | "Saturn" | "Mercury" | "Venus";

interface SimPlanetDef {
  key: SimPlanetKey;
  type: "outer" | "inner";
  label: LocalizedText;
  orbitR: number;
  speedRatio: number; // relative to Earth = 1.0
  color: string;
}

const EARTH_ORBIT_R = 86;
const ZODIAC_R = 192;
const CX = 250;
const CY = 235;
const DEG_PER_DAY_EARTH = (360 / 365.25) * (Math.PI / 180); // radians/day

const SIM_PLANETS: readonly SimPlanetDef[] = [
  { key: "Mars", type: "outer", label: { en: "Kuja (Outer)", kn: "ಕುಜ (ಬಾಹ್ಯ)", te: "కుజుడు (బాహ్య)" }, orbitR: 132, speedRatio: 0.53, color: "#ef4444" },
  { key: "Jupiter", type: "outer", label: { en: "Guru (Outer)", kn: "ಗುರು (ಬಾಹ್ಯ)", te: "గురుడు (బాహ్య)" }, orbitR: 148, speedRatio: 0.14, color: "#f59e0b" },
  { key: "Saturn", type: "outer", label: { en: "Shani (Outer)", kn: "ಶನಿ (ಬಾಹ್ಯ)", te: "శని (బాహ్య)" }, orbitR: 162, speedRatio: 0.06, color: "#6366f1" },
  { key: "Mercury", type: "inner", label: { en: "Budha (Inner)", kn: "ಬುಧ (ಅಂತರ್)", te: "బుధుడు (అంతర)" }, orbitR: 42, speedRatio: 4.15, color: "#10b981" },
  { key: "Venus", type: "inner", label: { en: "Sukra (Inner)", kn: "ಶುಕ್ರ (ಅಂತರ್)", te: "శుక్రుడు (అంతర)" }, orbitR: 60, speedRatio: 1.62, color: "#ec4899" },
];

const SIM_TEXT = {
  heading: {
    en: "Vakri (Retrogression) Live Orbit Simulator",
    kn: "ವಕ್ರ (ಹಿಮ್ಮುಖ ಚಲನೆ) ಲೈವ್ ಕಕ್ಷಾ ಸಿಮ్యುಲೇಟರ್",
    te: "వక్రి (తిరోగమన) లైవ్ కక్ష్య సిమ్యులేటర్",
  },
  sub: {
    en: "Watch how Earth overtaking an outer planet (or an inner planet overtaking Earth) makes the planet appear to move backward against the Rashis.",
    kn: "ಭೂಮಿಯು ಬಾಹ್ಯ ಗ್ರಹವನ್ನು ದಾಟುವಾಗ ರಾಶಿ ಚಕ್ರದಲ್ಲಿ ಗ್ರಹವು ಹಿಮ್ಮುಖವಾಗಿ ಚಲಿಸುವಂತೆ ಹೇಗೆ ಕಾಣುತ್ತದೆ ಎಂಬುದನ್ನು ನೋಡಿ.",
    te: "భూమి బాహ్య గ్రహాన్ని దాటినప్పుడు (లేదా అంతర గ్రహం భూమిని దాటినప్పుడు) రాశి చక్రంలో గ్రహం వెనక్కి కదులుతున్నట్లు ఎలా కనిపిస్తుందో చూడండి.",
  },
  margi: { en: "Margi (Direct)", kn: "ಮಾರ್ಗಿ (ನೇರ)", te: "మార్గి (నేరుగా)" },
  sthambhana: { en: "Sthambhana (Stationary)", kn: "ಸ್ತಂಭನ (ಸ್ಥಿರ)", te: "స్తంభన (ఆగినట్లు)" },
  vakri: { en: "Vakri (Retrograde)", kn: "ವಕ್ರಿ (ಹಿಮ್ಮುಖ)", te: "వక్రి (వెనక్కి)" },
  earth: { en: "Earth", kn: "ಭೂಮಿ", te: "భూమి" },
  surya: { en: "Surya", kn: "ಸೂರ್ಯ", te: "సూర్యుడు" },
  noteRule: {
    en: "Note: Surya & Chandra never become Vakri. Rahu & Ketu always move in Vakri (retrograde) motion.",
    kn: "ಗಮನಿಸಿ: ಸೂರ್ಯ ಮತ್ತು ಚಂದ್ರ ಎಂದಿಗೂ ವಕ್ರವಾಗುವುದಿಲ್ಲ. ರಾಹು ಮತ್ತು ಕೇತು ಸದಾ ವಕ್ರಗತಿಯಲ್ಲಿರುತ್ತವೆ.",
    te: "గమనిక: సూర్యుడు మరియు చంద్రుడు ఎప్పుడూ వక్రి కారు. రాహువు మరియు కేతువు ఎప్పుడూ వక్రగతిలోనే ఉంటారు.",
  },
  explainVakriOuter: {
    en: "Earth is overtaking the outer planet! Because Earth moves faster on the inner track, the Line of Sight sweeps backward across the Rashi ring.",
    kn: "ಭೂಮಿಯು ಬಾಹ್ಯ ಗ್ರಹವನ್ನು ದಾಟುತ್ತಿದೆ! ಭೂಮಿಯ ವೇಗ ಹೆಚ್ಚಿರುವುದರಿಂದ ದೃಷ್ಟಿ ರೇಖೆಯು ರಾಶಿ ಚಕ್ರದಲ್ಲಿ ಹಿಂದಕ್ಕೆ ಚಲಿಸುವಂತೆ ಕಾಣುತ್ತದೆ.",
    te: "భూమి బాహ్య గ్రహాన్ని దాటుతోంది! లోపలి కక్ష్యలో భూమి వేగంగా వెళ్ళడం వల్ల దృష్టి రేఖ రాశి చక్రంలో వెనక్కి వెళ్తున్నట్లు కనిపిస్తోంది.",
  },
  explainVakriInner: {
    en: "The inner planet is passing between Surya and Earth at high speed, making its apparent position sweep backward across the Rashis.",
    kn: "ಅಂತರ್ ಗ್ರಹವು ಸೂರ್ಯ ಮತ್ತು ಭೂಮಿಯ ನಡುವೆ ವೇಗವಾಗಿ ಹಾದುಹೋಗುತ್ತಿರುವುದರಿಂದ ರಾಶಿ ಚಕ್ರದಲ್ಲಿ ಹಿಮ್ಮುಖವಾಗಿ ಕಾಣುತ್ತದೆ.",
    te: "అంతర గ్రహం సూర్యుడు మరియు భూమి మధ్య వేగంగా దాటడం వల్ల రాశి చక్రంలో వెనక్కి కదులుతున్నట్లు కనిపిస్తోంది.",
  },
  explainMargi: {
    en: "The planet appears to move forward (Eastward) through the Rashis in normal direct motion.",
    kn: "ಗ್ರಹವು ರಾಶಿ ಚಕ್ರದಲ್ಲಿ ಸಾಮಾನ್ಯವಾಗಿ ಮುಂದಕ್ಕೆ (ಮಾರ್ಗಿ) ಚಲಿಸುತ್ತಿದೆ.",
    te: "గ్రహం రాశి చక్రంలో సాధారణంగా ముందుకు (మార్గి గతిలో) కదులుతోంది.",
  },
} as const;

function wrapAngleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

function getPositions(day: number, planet: SimPlanetDef) {
  // Counter-clockwise (standard astronomical north-pole top view)
  // Aligned so Earth & Planet meet at day = 360 (opposition for outer, inferior conjunction for inner)
  const earthAngle = -(day * DEG_PER_DAY_EARTH);
  const planetAngle = -(((day - 360) * planet.speedRatio + 360) * DEG_PER_DAY_EARTH);

  const ex = CX + EARTH_ORBIT_R * Math.cos(earthAngle);
  const ey = CY + EARTH_ORBIT_R * Math.sin(earthAngle);
  const px = CX + planet.orbitR * Math.cos(planetAngle);
  const py = CY + planet.orbitR * Math.sin(planetAngle);

  // Geocentric vector from Earth to Planet (true apparent sky direction)
  const dx = px - ex;
  const dy = py - ey;
  const geoAngle = Math.atan2(dy, dx);

  // Intersect ray (ex,ey) + t*(cos(geoAngle), sin(geoAngle)) with circle of radius ZODIAC_R centered at (CX,CY)
  const ux = Math.cos(geoAngle);
  const uy = Math.sin(geoAngle);
  const ox = ex - CX;
  const oy = ey - CY;
  const b = 2 * (ox * ux + oy * uy);
  const c = ox * ox + oy * oy - ZODIAC_R * ZODIAC_R;
  const disc = Math.sqrt(Math.max(0, b * b - 4 * c));
  const dist = (-b + disc) / 2;
  const zx = ex + dist * ux;
  const zy = ey + dist * uy;

  // Astronomical zodiac longitude from Earth->Planet ray increases counter-clockwise
  const lonRad = ((-geoAngle) + 2 * Math.PI) % (2 * Math.PI);
  const lonDeg = (lonRad * 180) / Math.PI;

  return { ex, ey, px, py, zx, zy, lonRad, lonDeg };
}

export default function VakriSimulator({ lang }: { lang: FundamentalsLang }) {
  const [planetKey, setPlanetKey] = useState<SimPlanetKey>("Mars");
  const [day, setDay] = useState<number>(360);
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [fullscreen, setFullscreen] = useState<boolean>(false);

  const planet = useMemo(
    () => SIM_PLANETS.find((p) => p.key === planetKey) ?? SIM_PLANETS[0],
    [planetKey],
  );

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setDay((d) => (d >= 730 ? 0 : (d + 2 * speed) % 731));
    }, 55);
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

  const current = useMemo(() => {
    const pos = getPositions(day, planet);
    const prev = getPositions(day - 1, planet);
    const next = getPositions(day + 1, planet);
    const vel = wrapAngleDiff(next.lonRad, prev.lonRad) / 2; // rad/day

    let state: "margi" | "sthambhana" | "vakri" = "margi";
    if (vel < -0.0008) state = "vakri";
    else if (Math.abs(vel) <= 0.0008) state = "sthambhana";

    const rashiIdx = Math.floor(pos.lonDeg / 30) % 12;
    const degInRashi = (pos.lonDeg % 30).toFixed(1);

    // Sun geocentric longitude
    const sunLonRad = ((-Math.atan2(CY - pos.ey, CX - pos.ex)) + 2 * Math.PI) % (2 * Math.PI);
    const elongDeg = Math.round((Math.abs(wrapAngleDiff(pos.lonRad, sunLonRad)) * 180) / Math.PI);

    return { ...pos, state, rashiIdx, degInRashi, elongDeg };
  }, [day, planet]);

  // Build trail of apparent positions along the zodiac ring
  const trailSegments = useMemo(() => {
    const pts: { x: number; y: number; vakri: boolean }[] = [];
    for (let offset = -110; offset <= 0; offset += 4) {
      const d = day + offset;
      const p0 = getPositions(d, planet);
      const pPrev = getPositions(d - 1, planet);
      const pNext = getPositions(d + 1, planet);
      const v = wrapAngleDiff(pNext.lonRad, pPrev.lonRad) / 2;
      // Slight radial offset so forward & backward lines don't overlap identically and students see the S-loop!
      const rBoost = v < -0.0008 ? -10 : 0;
      const ang = Math.atan2(p0.zy - CY, p0.zx - CX);
      pts.push({
        x: CX + (ZODIAC_R + rBoost) * Math.cos(ang),
        y: CY + (ZODIAC_R + rBoost) * Math.sin(ang),
        vakri: v < -0.0008,
      });
    }
    return pts;
  }, [day, planet]);

  const t = (txt: LocalizedText) => txt[lang] || txt.en;

  return (
    <div className="af-vakri-wrap">
      <div className="af-vakri-head">
        <div>
          <h2>{t(SIM_TEXT.heading)}</h2>
          <p className="af-muted">{t(SIM_TEXT.sub)}</p>
        </div>
        <div className="af-chip-group">
          {SIM_PLANETS.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`af-chip${planetKey === p.key ? " active" : ""}`}
              onClick={() => {
                setPlanetKey(p.key);
                setDay(300);
              }}
            >
              {t(p.label)}
            </button>
          ))}
        </div>
      </div>

      <div className="af-vakri-grid">
        <div className={`af-vakri-canvas-card${fullscreen ? " af-fullscreen-overlay" : ""}`}>
          <div className="af-canvas-topbar">
            <span className={`af-tithi-pill ${current.state}`}>
              {current.state === "margi" && `🟢 ${t(SIM_TEXT.margi)}`}
              {current.state === "sthambhana" && `🟡 ${t(SIM_TEXT.sthambhana)}`}
              {current.state === "vakri" && `🔴 ${t(SIM_TEXT.vakri)}`}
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
          <svg viewBox="0 0 500 470" className="af-vakri-svg" role="img" aria-label="Vakri Orbit Simulation">
            {/* Background Zodiac Ring */}
            <circle cx={CX} cy={CY} r={ZODIAC_R} fill="none" stroke="#cbd5e1" strokeWidth="18" opacity="0.32" />
            <circle cx={CX} cy={CY} r={ZODIAC_R} fill="none" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="4 4" />

            {/* 12 Rashi Sectors & Short Labels */}
            {RASHI_FUNDAMENTALS.map((r) => {
              const startRad = -(r.index * 30 * Math.PI) / 180;
              const midRad = -((r.index * 30 + 15) * Math.PI) / 180;
              const x1 = CX + (ZODIAC_R - 10) * Math.cos(startRad);
              const y1 = CY + (ZODIAC_R - 10) * Math.sin(startRad);
              const x2 = CX + (ZODIAC_R + 10) * Math.cos(startRad);
              const y2 = CY + (ZODIAC_R + 10) * Math.sin(startRad);
              const lx = CX + (ZODIAC_R + 24) * Math.cos(midRad);
              const ly = CY + (ZODIAC_R + 24) * Math.sin(midRad);
              const isCurrent = current.rashiIdx === r.index;
              return (
                <g key={r.index}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#94a3b8" strokeWidth="1" />
                  <text
                    x={lx}
                    y={ly}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="10.5"
                    fontWeight={isCurrent ? "800" : "600"}
                    fill={isCurrent ? "#1d4ed8" : "#475569"}
                  >
                    {t(r.name)}
                  </text>
                </g>
              );
            })}

            {/* Orbits */}
            <circle cx={CX} cy={CY} r={EARTH_ORBIT_R} fill="none" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.6" />
            <circle cx={CX} cy={CY} r={planet.orbitR} fill="none" stroke={planet.color} strokeWidth="1.5" strokeDasharray="3 3" opacity="0.65" />

            {/* Apparent Sky Trail on Zodiac Ring */}
            {trailSegments.map((pt, i) => {
              if (i === 0) return null;
              const prev = trailSegments[i - 1];
              return (
                <line
                  key={i}
                  x1={prev.x}
                  y1={prev.y}
                  x2={pt.x}
                  y2={pt.y}
                  stroke={pt.vakri ? "#e11d48" : "#16a34a"}
                  strokeWidth={pt.vakri ? "4" : "2.5"}
                  strokeLinecap="round"
                  opacity={0.35 + (i / trailSegments.length) * 0.65}
                />
              );
            })}

            {/* Line of Sight from Earth -> Planet -> Zodiac */}
            <line
              x1={current.ex}
              y1={current.ey}
              x2={current.zx}
              y2={current.zy}
              stroke={current.state === "vakri" ? "#e11d48" : "#2563eb"}
              strokeWidth="1.8"
              strokeDasharray="5 4"
            />

            {/* Sun at Center */}
            <circle cx={CX} cy={CY} r="14" fill="#fbbf24" stroke="#d97706" strokeWidth="2" />
            <text x={CX} y={CY + 25} textAnchor="middle" fontSize="11" fontWeight="700" fill="#b45309">
              {t(SIM_TEXT.surya)}
            </text>

            {/* Earth */}
            <circle cx={current.ex} cy={current.ey} r="8" fill="#2563eb" stroke="#ffffff" strokeWidth="2" />
            <text x={current.ex} y={current.ey - 13} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#1e40af">
              {t(SIM_TEXT.earth)}
            </text>

            {/* Planet */}
            <circle cx={current.px} cy={current.py} r="8.5" fill={planet.color} stroke="#ffffff" strokeWidth="2" />
            <text x={current.px} y={current.py - 14} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">
              {t(planet.label).split(" ")[0]}
            </text>

            {/* Projected Apparent Position on Zodiac Ring */}
            <circle
              cx={current.zx}
              cy={current.zy}
              r="7.5"
              fill={current.state === "vakri" ? "#e11d48" : current.state === "sthambhana" ? "#d97706" : "#16a34a"}
              stroke="#ffffff"
              strokeWidth="2"
            />
          </svg>

          <div className="af-vakri-controls">
            <button type="button" className="af-chip active" onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause size={14} /> : <Play size={14} />}
              {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className="af-chip" onClick={() => setDay(300)}>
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
              <span>Day: <strong>{Math.round(day)}</strong></span>
              <input
                type="range"
                min={0}
                max={730}
                step={1}
                value={day}
                onChange={(e) => {
                  setPlaying(false);
                  setDay(Number(e.target.value));
                }}
              />
            </label>
          </div>
        </div>

        <div className="af-detail-card af-vakri-info">
          <div className={`af-vakri-status ${current.state}`}>
            {current.state === "margi" && `🟢 ${t(SIM_TEXT.margi)}`}
            {current.state === "sthambhana" && `🟡 ${t(SIM_TEXT.sthambhana)}`}
            {current.state === "vakri" && `🔴 ${t(SIM_TEXT.vakri)}`}
          </div>

          <dl className="af-dl" style={{ marginTop: "0.85rem" }}>
            <div>
              <dt>Apparent Rashi</dt>
              <dd>{t(RASHI_FUNDAMENTALS[current.rashiIdx].name)} ({current.degInRashi}°)</dd>
            </div>
            <div>
              <dt>Distance from Surya</dt>
              <dd>{current.elongDeg}°</dd>
            </div>
          </dl>

          <div className="af-karaka-box">
            <strong>What is happening right now?</strong>
            <p>
              {current.state === "vakri"
                ? planet.type === "outer"
                  ? t(SIM_TEXT.explainVakriOuter)
                  : t(SIM_TEXT.explainVakriInner)
                : t(SIM_TEXT.explainMargi)}
            </p>
          </div>

          <div className="af-vakri-legend">
            <div><span className="af-dot green" /> <strong>Margi:</strong> Apparent forward motion</div>
            <div><span className="af-dot red" /> <strong>Vakri (S-Loop):</strong> Apparent backward motion</div>
          </div>

          <p className="af-vakri-note">{t(SIM_TEXT.noteRule)}</p>
        </div>
      </div>
    </div>
  );
}
