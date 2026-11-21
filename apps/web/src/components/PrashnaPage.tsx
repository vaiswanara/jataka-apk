import { useState, useEffect, useRef } from "react";
import defaultQuestions from "../data/questions_info.json";
import defaultAnswers from "../data/answers_info.json";
import "../styles/prashna.css";

interface PrashnaPageProps {
  theme?: "light" | "dark";
}

interface QuestionItem {
  Q_no: string;
  category: string;
  question: string;
  Vedic_name: string;
  description: string;
}

interface AnswerItem {
  Q_no: string;
  karaka_name: string;
  karaka_id: string;
  karaka_no: string;
  chakra_result: Record<string, string>;
}

interface DivineParticle {
  id: number;
  x: number;
  y: number;
  tx: string;
  ty: string;
  rot: string;
  symbol: string;
  color: string;
  size: number;
}

const PETAL_AREAS = [
  {
    id: 1,
    coords:
      "1652,1190,1546,1149,1457,1128,1365,1096,1264,1064,1196,1037,1200,992,1204,945,1295,915,1414,877,1501,848,1591,824,1655,805,1729,828,1791,858,1859,896,1903,935,1941,984,1926,1022,1852,1086,1744,1151,1684,1181",
  },
  {
    id: 2,
    coords:
      "1172,1081,1189,1062,1244,1068,1304,1083,1376,1115,1425,1128,1502,1145,1578,1181,1640,1196,1688,1247,1714,1300,1735,1353,1757,1427,1763,1481,1691,1500,1638,1498,1576,1495,1495,1491,1421,1444,1366,1372,1306,1298,1232,1190,1178,1137,1155,1098",
  },
  {
    id: 3,
    coords:
      "1195,1175,1230,1219,1263,1258,1295,1300,1334,1347,1368,1391,1404,1449,1425,1502,1423,1583,1408,1631,1399,1693,1363,1744,1346,1769,1295,1759,1227,1718,1174,1674,1132,1638,1089,1595,1074,1515,1072,1444,1070,1351,1064,1291,1068,1194,1072,1119,1100,1109,1144,1094",
  },
  {
    id: 4,
    coords:
      "1059,1124,1062,1192,1051,1262,1055,1326,1061,1368,1061,1430,1066,1508,1068,1549,1049,1595,1025,1640,977,1691,898,1740,823,1776,772,1704,741,1616,724,1523,736,1476,790,1398,858,1300,919,1217,964,1153,1006,1107,1030,1109",
  },
  {
    id: 5,
    coords:
      "972,1060,987,1081,987,1109,917,1198,857,1270,800,1345,747,1434,707,1481,562,1512,498,1512,430,1512,390,1498,390,1438,405,1360,430,1285,469,1211,515,1187,649,1149,753,1107,874,1062,949,1043",
  },
  {
    id: 6,
    coords:
      "456,1177,364,1128,265,1064,207,996,228,958,296,896,358,852,433,822,498,809,569,830,647,848,743,884,826,915,898,939,953,954,953,994,955,1024,809,1069,736,1100,620,1136,517,1177",
  },
  {
    id: 7,
    coords:
      "458,754,413,684,392,595,386,514,399,487,464,480,522,486,602,482,673,508,721,531,762,595,809,654,836,701,879,752,919,805,955,856,983,892,951,935,836,899,677,845,520,795,479,773",
  },
  {
    id: 8,
    coords:
      "960,841,909,771,851,684,772,573,719,499,715,418,726,338,762,257,794,208,857,223,938,270,991,316,1061,393,1062,457,1059,574,1057,678,1057,767,1062,835,1053,864,1004,884",
  },
  {
    id: 9,
    coords:
      "1072,854,1072,760,1077,625,1083,501,1074,399,1123,340,1193,280,1247,249,1312,217,1340,212,1374,272,1402,350,1419,419,1429,484,1419,522,1336,625,1240,758,1181,845,1145,890,1079,864",
  },
  {
    id: 10,
    coords:
      "1164,888,1217,814,1306,703,1385,584,1453,501,1542,472,1659,459,1735,469,1756,480,1752,542,1737,641,1695,727,1655,790,1544,824,1425,862,1300,903,1200,935",
  },
];

const CENTER_AREA = {
  id: 0,
  coords:
    "994,935,1025,905,1077,894,1115,907,1159,935,1176,984,1159,1032,1121,1073,1049,1086,998,1062,974,1003,974,964",
};

/** Convert comma-delimited coords into SVG polygon points format */
function coordsToSvgPoints(coordsStr: string): string {
  const parts = coordsStr.split(",");
  const pairs: string[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    if (parts[i] !== undefined && parts[i + 1] !== undefined) {
      pairs.push(`${parts[i].trim()},${parts[i + 1].trim()}`);
    }
  }
  return pairs.join(" ");
}

interface AuspiciousnessInfo {
  level: "shubham" | "patience" | "caution";
  label: string;
  emoji: string;
}

/** Accurately evaluates the auspiciousness level of the revealed Prashna outcome */
function getAuspiciousness(rawText: string): AuspiciousnessInfo {
  if (!rawText) {
    return { level: "shubham", label: "Shubham", emoji: "🟢" };
  }

  const lower = rawText
    .toLowerCase()
    .replace(/do not delay|without delay/g, "promptly")
    .replace(/do not worry|no need to worry/g, "peaceful")
    .replace(/do not fear|fear not/g, "courage");

  const cautionPhrases = [
    "will not happen",
    "good will not",
    "not good",
    "better not",
    "will not proceed",
    "not proceed",
    "will not return",
    "not return",
    "cannot",
    "impossible",
    "sorrow",
    "danger",
    "death",
    "enemy",
    "loss",
    "harm",
    "ruin",
    "defeat",
    "fraud",
    "trouble",
    "illness",
    "fear",
    "fail",
    "pain",
    "quarrel",
    "unfavorable",
    "bad",
    "obstruction",
    "impediment",
    "worry",
    "suffer",
    "grief",
  ];

  const patiencePhrases = [
    "delay",
    "late",
    "take time",
    "wait",
    "patience",
    "slowly",
    "gradually",
    "moderate",
    "mixed",
    "after some time",
    "after few days",
    "after a while",
    "not now",
    "difficult",
    "with effort",
    "hard work",
    "little profit",
    "partial",
  ];

  const positivePhrases = [
    "good will happen",
    "will be successful",
    "successful",
    "fruitful",
    "profit",
    "gain",
    "auspicious",
    "success",
    "benefit",
    "victory",
    "attain",
    "happiness",
    "prosperity",
    "favorable",
    "it is good",
    "will come",
    "quickly",
    "wealth",
    "peace",
    "joy",
    "blessed",
    "cure",
    "safe",
    "profitable",
    "promptly",
    "peaceful",
    "courage",
  ];

  const isDenial =
    lower.includes("not good") ||
    lower.includes("will not") ||
    lower.includes("not proceed") ||
    lower.includes("not return") ||
    lower.includes("better not") ||
    lower.includes("good will not");

  if (isDenial) {
    return { level: "caution", label: "Caution Advised", emoji: "🔴" };
  }

  const hasCaution = cautionPhrases.some((p) => lower.includes(p));
  const hasPatience = patiencePhrases.some((p) => lower.includes(p));
  const hasPositive = positivePhrases.some((p) => lower.includes(p));

  if (hasCaution && !hasPositive) {
    return { level: "caution", label: "Caution Advised", emoji: "🔴" };
  }
  if (hasPatience && !hasPositive) {
    return { level: "patience", label: "Patience Required", emoji: "🟡" };
  }
  if (hasPositive && !hasCaution && !hasPatience) {
    return { level: "shubham", label: "Shubham", emoji: "🟢" };
  }
  if (hasPositive && hasPatience) {
    return { level: "patience", label: "Patience Required", emoji: "🟡" };
  }
  if (hasCaution) {
    return { level: "caution", label: "Caution Advised", emoji: "🔴" };
  }
  if (hasPatience) {
    return { level: "patience", label: "Patience Required", emoji: "🟡" };
  }
  return { level: "shubham", label: "Shubham", emoji: "🟢" };
}

export default function PrashnaPage({ theme = "light" }: PrashnaPageProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [questionsData] = useState<QuestionItem[]>(
    defaultQuestions as QuestionItem[]
  );
  const [database] = useState<AnswerItem[]>(defaultAnswers as AnswerItem[]);
  const [selectedQNo, setSelectedQNo] = useState<string>("");

  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [interactEnabled, setInteractEnabled] = useState<boolean>(false);
  const [isRevealing, setIsRevealing] = useState<boolean>(false);
  const [hoveredPetal, setHoveredPetal] = useState<number | null>(null);
  const [selectedPetal, setSelectedPetal] = useState<number | null>(null);
  const [particles, setParticles] = useState<DivineParticle[]>([]);

  const [resultText, setResultText] = useState<string>("");
  const [resultKarakaName, setResultKarakaName] = useState<string>("");

  const chakraWrapperRef = useRef<HTMLDivElement | null>(null);

  const startChakraSpinSequence = () => {
    setIsSpinning(true);
    setInteractEnabled(false);
    setHoveredPetal(null);
    setSelectedPetal(null);
    setParticles([]);
    setTimeout(() => {
      setIsSpinning(false);
      setInteractEnabled(true);
    }, 5000);
  };

  const startChakra = () => {
    setStep(2);
    setTimeout(() => {
      startChakraSpinSequence();
    }, 60);
  };

  const resetApp = () => {
    setStep(1);
    setSelectedQNo("");
    setResultText("");
    setResultKarakaName("");
    setInteractEnabled(false);
    setIsSpinning(false);
    setIsRevealing(false);
    setHoveredPetal(null);
    setSelectedPetal(null);
    setParticles([]);
  };

  /** Spawn celebratory golden sparkles and petals bursting outward from the touch point */
  const spawnDivineParticles = (originX: number, originY: number) => {
    const symbols = ["✦", "★", "✨", "🌸", "●", "✦", "✨", "🌸"];
    const colors = [
      "#ffd700",
      "#ffca28",
      "#ffa000",
      "#fff176",
      "#ff8f00",
      "#ffb300",
      "#ff4081",
    ];
    const count = 32;
    const newParticles: DivineParticle[] = [];

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * 2 * Math.PI + (Math.random() * 0.4 - 0.2);
      const distance = 50 + Math.random() * 140;
      const tx = Math.cos(angle) * distance;
      const ty = Math.sin(angle) * distance;
      const rot = Math.floor(Math.random() * 360) - 180;
      const symbol = symbols[Math.floor(Math.random() * symbols.length)];
      const color = colors[Math.floor(Math.random() * colors.length)];
      const size = 11 + Math.random() * 11;

      newParticles.push({
        id: i + 1,
        x: originX,
        y: originY,
        tx: `${Math.round(tx)}px`,
        ty: `${Math.round(ty)}px`,
        rot: `${rot}deg`,
        symbol,
        color,
        size,
      });
    }

    setParticles(newParticles);
  };

  const handlePetalClick = (
    e: React.MouseEvent | React.TouchEvent,
    num: number
  ) => {
    if ("preventDefault" in e) e.preventDefault();
    if (!interactEnabled || isSpinning || isRevealing) return;

    if (num === 0) {
      // Center circle clicked -> Re-spin the chakra
      startChakraSpinSequence();
      return;
    }

    // A petal (1 to 10) was touched/clicked
    setIsRevealing(true);
    setSelectedPetal(num);

    // Compute origin coordinates relative to chakra wrapper
    let originX = 220;
    let originY = 220;

    if (chakraWrapperRef.current) {
      const rect = chakraWrapperRef.current.getBoundingClientRect();
      if ("clientX" in e && e.clientX !== undefined) {
        originX = e.clientX - rect.left;
        originY = e.clientY - rect.top;
      } else if ("touches" in e && e.touches?.[0]) {
        originX = e.touches[0].clientX - rect.left;
        originY = e.touches[0].clientY - rect.top;
      } else {
        originX = rect.width / 2;
        originY = rect.height / 2;
      }
    }

    // 1. Trigger celebratory divine particles burst
    spawnDivineParticles(originX, originY);

    // 2. Prepare result text
    const resultRow = database.find(
      (item) => item.Q_no === selectedQNo && parseInt(item.karaka_no, 10) === num
    );

    if (resultRow) {
      setResultKarakaName(resultRow.karaka_name || "");
      setResultText(
        resultRow.chakra_result?.en ||
        resultRow.chakra_result?.sa ||
        "Guidance received for this question."
      );
    } else {
      setResultKarakaName("");
      setResultText("Result is currently not available for this selection.");
    }

    // 3. Gracefully transition to Step 3 after particle micro-animation
    setTimeout(() => {
      setStep(3);
      setIsRevealing(false);
      setSelectedPetal(null);
      setParticles([]);
    }, 900);
  };

  const currentQData = questionsData.find((q) => q.Q_no === selectedQNo);
  const auspiciousness = getAuspiciousness(resultText);

  return (
    <div className={`prashna-page-wrapper ${theme}`}>
      {/* Top Application Header (Strictly NO Hamburger, NO Theme toggle button) */}
      <header className="jataka-top-nav prashna-header">
        <div className="nav-brand">
          <div className="brand-logo-wrap">
            <img src="./logo.png" alt="e-Jataka Logo" className="brand-logo-img" />
          </div>
          <div>
            <h1 className="brand-title">e-PRASHNA</h1>
            <p className="brand-subtitle">Sri Prashna Chakra • Vedic Oracle</p>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="prashna-main-container">
        <div className="prashna-content-box">
          {/* STEP 1: Select Question */}
          {step === 1 && (
            <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div className="prashna-card">
                <div className="prashna-card-accent-bar" />

                <label className="prashna-label" htmlFor="prashna-question-select">
                  Choose Your Question
                </label>
                <select
                  id="prashna-question-select"
                  className="prashna-select-dropdown"
                  value={selectedQNo}
                  onChange={(e) => setSelectedQNo(e.target.value)}
                  aria-label="Choose Your Question"
                >
                  <option value="">-- Select question category --</option>
                  {questionsData.map((q) => (
                    <option key={q.Q_no} value={q.Q_no}>
                      {q.Q_no}. {q.category}
                    </option>
                  ))}
                </select>

                {selectedQNo && currentQData && (
                  <div style={{ animation: "prashnaFadeInUp 0.3s ease-out" }}>
                    <div className="prashna-meaning-preview">
                      <div className="prashna-preview-header">
                        <span className="prashna-preview-category">{currentQData.category}</span>
                        <span className="prashna-preview-qno">Q #{currentQData.Q_no}</span>
                      </div>
                      <div className="prashna-preview-question">
                        {currentQData.question}
                      </div>
                      <div className="prashna-preview-meta">
                        <div className="prashna-preview-meta-row">
                          <span className="prashna-preview-label">Vedic Chakra name:</span>
                          <span className="prashna-preview-val-vedic">{currentQData.Vedic_name}</span>
                        </div>
                        <div className="prashna-preview-meta-row">
                          <span className="prashna-preview-label">Description:</span>
                          <span className="prashna-preview-val-desc">{currentQData.description}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="prashna-primary-btn"
                      onClick={startChakra}
                    >
                      <span>Start</span>
                      <span>➔</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Decorative Vedic divider below card */}
              <div className="prashna-vedic-divider">
                <div className="prashna-divider-line" />
                <span className="prashna-divider-symbol">✦ ✦ ✦</span>
                <div className="prashna-divider-line" />
              </div>

              {/* Help & Guidelines Button */}
              <button
                type="button"
                className="prashna-help-btn"
                onClick={() => setIsHelpOpen(true)}
              >
                <span>📖</span>
                <span>How to use this app?</span>
              </button>

              {/* Classical Reference Attribution */}
              <div className="prashna-ref-note">
                Reference Book:{" "}
                <a
                  href="https://dn720006.ca.archive.org/0/items/hanuman-jyotish/hanuman-jyotish_text.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="prashna-ref-link"
                >
                  Sri Hanumaan Jyotisham
                </a>
              </div>
            </div>
          )}

          {/* STEP 2: Sri Prashna Chakra Wheel with Petal Glow & Divine Particles */}
          {step === 2 && (
            <div className="prashna-card">
              <div className="prashna-card-accent-bar" />

              {currentQData && (
                <div className="prashna-active-q-bar">
                  <span className="prashna-active-q-badge">{currentQData.category}</span>
                  <span className="prashna-active-q-text">{currentQData.question}</span>
                </div>
              )}

              <div className="prashna-instruction-box">
                <div className="prashna-instruction-row">
                  <span>🙏</span>
                  <span>
                    Remember the Almighty and close your eyes for a moment with
                    reverence.
                  </span>
                </div>
                <div className="prashna-instruction-row">
                  <span>🌸</span>
                  <span>
                    Touch or click any petal of the Chakra wheel to reveal your
                    divine guidance.
                  </span>
                </div>
              </div>

              {/* Chakra Outer Wrapper with Pulsing Divine Aura */}
              <div ref={chakraWrapperRef} className="prashna-chakra-wrapper">
                {/* Rotating Disk (Image + Petal Polygons rotate in lockstep) */}
                <div
                  className={`prashna-chakra-disk ${isSpinning ? "spinning" : ""
                    }`}
                >
                  <img
                    src="./icons/chakra.webp"
                    alt="Sri Prashna Chakra"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "./chakra.webp";
                    }}
                    className="prashna-chakra-img"
                  />

                  {/* SVG Overlay: Exact Polygon Coordinates with Golden Glow on Hover/Touch */}
                  <svg
                    viewBox="0 0 2138 1984"
                    className="prashna-chakra-svg-overlay"
                    preserveAspectRatio="none"
                  >
                    {/* Center Re-spin Circle */}
                    <polygon
                      points={coordsToSvgPoints(CENTER_AREA.coords)}
                      className={`prashna-center-poly ${hoveredPetal === 0 ? "hovered" : ""
                        }`}
                      onMouseEnter={() =>
                        !isSpinning && interactEnabled && setHoveredPetal(0)
                      }
                      onMouseLeave={() => setHoveredPetal(null)}
                      onTouchStart={() =>
                        !isSpinning && interactEnabled && setHoveredPetal(0)
                      }
                      onClick={(e) => handlePetalClick(e, 0)}
                    >
                      <title>Center: Tap to re-spin Chakra</title>
                    </polygon>

                    {/* Petal Polygons 1 to 10 with Golden Hover & Touch Highlight */}
                    {PETAL_AREAS.map((area) => {
                      const isHovered = hoveredPetal === area.id;
                      const isSelected = selectedPetal === area.id;
                      return (
                        <polygon
                          key={area.id}
                          points={coordsToSvgPoints(area.coords)}
                          className={`prashna-petal-poly ${isHovered ? "hovered" : ""
                            } ${isSelected ? "selected" : ""}`}
                          onMouseEnter={() =>
                            !isSpinning &&
                            interactEnabled &&
                            setHoveredPetal(area.id)
                          }
                          onMouseLeave={() => setHoveredPetal(null)}
                          onTouchStart={() =>
                            !isSpinning &&
                            interactEnabled &&
                            setHoveredPetal(area.id)
                          }
                          onClick={(e) => handlePetalClick(e, area.id)}
                        >
                          <title>Petal {area.id}</title>
                        </polygon>
                      );
                    })}
                  </svg>
                </div>

                {/* Celebratory Divine Particles Overlay (Golden Sparkles & Blossoms) */}
                {particles.length > 0 && (
                  <div className="prashna-particles-container">
                    {particles.map((p) => (
                      <span
                        key={p.id}
                        className="prashna-divine-particle"
                        style={
                          {
                            left: `${p.x}px`,
                            top: `${p.y}px`,
                            color: p.color,
                            fontSize: `${p.size}px`,
                            "--tx": p.tx,
                            "--ty": p.ty,
                            "--rot": p.rot,
                          } as React.CSSProperties
                        }
                      >
                        {p.symbol}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <p className="prashna-status-hint">
                {isSpinning
                  ? "♻️ Sri Chakra is rotating... Please wait."
                  : isRevealing
                    ? "✨ Revealing divine outcome... Please wait."
                    : "👆 Touch any glowing petal to reveal your Prashna result (or tap center to re-spin)"}
              </p>
            </div>
          )}

          {/* STEP 3: Reveal Result */}
          {step === 3 && (
            <div style={{ width: "100%", animation: "prashnaFadeInUp 0.35s ease-out" }}>
              <div className="prashna-result-card">
                <div className="prashna-card-accent-bar" />

                <div className="prashna-result-badge">
                  <span>✨</span>
                  <span>Prashna Outcome</span>
                </div>

                {currentQData && (
                  <div className="prashna-result-question-info">
                    <div className="prashna-result-q-category">{currentQData.category}</div>
                    <div className="prashna-result-q-text">{currentQData.question}</div>
                    <div className="prashna-result-q-vedic">Vedic Chakra name: {currentQData.Vedic_name}</div>
                  </div>
                )}

                {/* Auspiciousness Tone Badge (🟢 Shubham, 🟡 Patience Required, 🔴 Caution Advised) */}
                <div>
                  <div
                    className={`prashna-auspicious-badge prashna-badge-${auspiciousness.level}`}
                  >
                    <span className="prashna-badge-dot">
                      {auspiciousness.emoji}
                    </span>
                    <span className="prashna-badge-text">
                      {auspiciousness.label}
                    </span>
                  </div>
                </div>

                {resultKarakaName && (
                  <div className="prashna-karaka-title">
                    Karaka: {resultKarakaName}
                  </div>
                )}

                <p className="prashna-outcome-text">{resultText}</p>
              </div>

              <button
                type="button"
                className="prashna-primary-btn"
                onClick={resetApp}
              >
                <span>Ask Another Question</span>
                <span>🔄</span>
              </button>
            </div>
          )}
        </div>
      </main>

      {/* English-Only Help Modal Dialog */}
      {isHelpOpen && (
        <div
          className="prashna-modal-backdrop"
          onClick={() => setIsHelpOpen(false)}
        >
          <div
            className="prashna-modal-box"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="prashna-modal-title"
          >
            <div className="prashna-card-accent-bar" />

            <div className="prashna-modal-header">
              <h3 id="prashna-modal-title" className="prashna-modal-title">
                📖 How to use Sri Prashna Chakra?
              </h3>
              <button
                type="button"
                className="prashna-modal-close-btn"
                onClick={() => setIsHelpOpen(false)}
                aria-label="Close dialog"
              >
                &times;
              </button>
            </div>

            <div className="prashna-modal-body">
              <div className="prashna-modal-step-list">
                <div className="prashna-modal-step-item">
                  <div className="prashna-step-num">1</div>
                  <div>
                    <strong>Choose a Question:</strong> Select the query that
                    closely matches your intent from the dropdown menu.
                  </div>
                </div>

                <div className="prashna-modal-step-item">
                  <div className="prashna-step-num">2</div>
                  <div>
                    <strong>Concentrate & Pray:</strong> Close your eyes, calm
                    your mind, and pray to the Almighty or your chosen Ishta
                    Devata.
                  </div>
                </div>

                <div className="prashna-modal-step-item">
                  <div className="prashna-step-num">3</div>
                  <div>
                    <strong>Touch the Chakra:</strong> With a peaceful heart,
                    touch or click any petal on the Sri Prashna Chakra wheel.
                  </div>
                </div>

                <div className="prashna-modal-step-item">
                  <div className="prashna-step-num">4</div>
                  <div>
                    <strong>Receive Divine Guidance:</strong> Read the revealed
                    karaka and outcome guidance for your question.
                  </div>
                </div>
              </div>
            </div>

            <div className="prashna-modal-footer">
              <button
                type="button"
                className="prashna-modal-close-action"
                onClick={() => setIsHelpOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
