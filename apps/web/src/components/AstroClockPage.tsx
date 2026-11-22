import { useState, useEffect, useRef, useCallback } from "react";
import {
  createClockCalculator,
  RASI_NAMES,
  NAKSHATRAS,
  BENEFIC_POSITIONS,
  SUBJECT_COLORS,
  PAV_SUBJECTS,
  NORTH_INDIAN_LAYOUT,
  type ClockCalculatedAngles,
} from "../lib/astroClockMath";
import { CITIES, type City, readCustomCities } from "../engine/cities";
import { readAppSettings } from "../lib/settings";
import { type AyanamshaMode } from "../engine/panchangam";
import "../styles/astroClock.css";

interface AstroClockPageProps {
  theme: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
}

const baseClockSize = 615;

export default function AstroClockPage({
  theme,
  onToggleTheme,
  onOpenSidebar,
}: AstroClockPageProps) {
  const settings = readAppSettings();
  const ayanamsha: AyanamshaMode = (settings.ayanamsha as AyanamshaMode) || 1;

  // Available cities (built-in + custom)
  const allCities: City[] = [...CITIES, ...readCustomCities()];
  const defaultCity =
    allCities.find((c) => c.key === settings.defaultCityKey) || allCities[0];

  const [selectedCity, setSelectedCity] = useState<City>(defaultCity);
  const [displayMode, setDisplayMode] = useState<"clock" | "chart" | "pav">(
    "clock"
  );
  const [chartStyle, setChartStyle] = useState<"south" | "north">("south");
  const [pavSubject, setPavSubject] = useState<string>("Sun");
  const [isGhatiFormat, setIsGhatiFormat] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Time Machine states
  const [fixedTimeMs, setFixedTimeMs] = useState<number | null>(null);
  const [isTimeTravel, setIsTimeTravel] = useState<boolean>(false);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState<boolean>(false);
  const [customDate, setCustomDate] = useState<string>("");
  const [customTime, setCustomTime] = useState<string>("12:00:00");
  const [calculateClock] = useState(createClockCalculator);
  const [isVisible, setIsVisible] = useState(() => !document.hidden);

  // React state for fully reactive Panchanga & clock data
  const [clockData, setClockData] = useState<ClockCalculatedAngles>(() =>
    calculateClock(Date.now(), defaultCity, ayanamsha)
  );

  // Canvas and animation refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fullscreenContainerRef = useRef<HTMLDivElement | null>(null);
  const mousePosRef = useRef<{ x: number; y: number }>({ x: -100, y: -100 });
  const hitboxesRef = useRef<any[]>([]);

  // Smooth lerping target & current values
  const targetAnglesRef = useRef<ClockCalculatedAngles | null>(null);
  const currentAnglesRef = useRef<ClockCalculatedAngles | null>(null);
  const dynamicAnglesRef = useRef({ dt: 270, br: 90, isFirst: true });

  const isGhatiFormatRef = useRef(isGhatiFormat);
  useEffect(() => {
    isGhatiFormatRef.current = isGhatiFormat;
  }, [isGhatiFormat]);

  const fixedTimeMsRef = useRef<number | null>(fixedTimeMs);
  useEffect(() => {
    fixedTimeMsRef.current = fixedTimeMs;
  }, [fixedTimeMs]);

  // Recalculate celestial angles from timestamp
  const calculateNow = useCallback(() => {
    const data = calculateClock(fixedTimeMs ?? Date.now(), selectedCity, ayanamsha);
    targetAnglesRef.current = data;
    setClockData(data);
    if (!currentAnglesRef.current) {
      currentAnglesRef.current = JSON.parse(JSON.stringify(data));
    }
  }, [calculateClock, fixedTimeMs, selectedCity, ayanamsha]);

  useEffect(() => {
    const updateVisibility = () => setIsVisible(!document.hidden);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  // A fixed clock only changes when the time, location or ayanamsha changes.
  useEffect(() => {
    if (!isVisible) return;
    calculateNow();
    if (fixedTimeMs !== null) return;
    const interval = setInterval(() => {
      if (!document.hidden) calculateNow();
    }, 1000);
    return () => clearInterval(interval);
  }, [calculateNow, fixedTimeMs, isVisible]);

  // Lerp angle helper
  const lerpAngle = (a: number, b: number, t: number) => {
    let diff = (b - a) % 360;
    if (diff < -180) diff += 360;
    if (diff > 180) diff -= 360;
    let res = a + diff * t;
    return ((res % 360) + 360) % 360;
  };

  // Tooltip formatter
  const getTooltipText = (
    id: string,
    deg: number,
    isR: boolean,
    isC: boolean,
    isH: boolean,
    tithiNum?: number,
    paksha?: string
  ) => {
    deg = ((deg % 360) + 360) % 360;
    const rasiIdx = Math.floor(deg / 30) % 12;
    const nakIdx = Math.floor(deg / (360 / 27));
    const pada = (Math.floor(deg / (360 / 108)) % 4) + 1;
    const rem = deg % 30;
    const d = Math.floor(rem);
    const m = Math.floor((rem - d) * 60);

    const extra: string[] = [];
    if (isR) extra.push("Retrograde");
    if (isC) extra.push("Combust");
    if (isH) extra.push("Hora Lord");
    if (id === "Ch" && tithiNum) {
      extra.push(`${paksha} Tithi: ${tithiNum}`);
    }
    const extraStr = extra.length > 0 ? ` (${extra.join(", ")})` : "";
    const pNames: Record<string, string> = {
      Su: "Sun",
      Ch: "Moon",
      Ku: "Mars",
      Bu: "Mercury",
      Gu: "Jupiter",
      Sk: "Venus",
      Sa: "Saturn",
      Ra: "Rahu",
      Ke: "Ketu",
      Lg: "Lagna",
    };
    return `${pNames[id] || id}: ${d}°${m.toString().padStart(2, "0")}' ${
      RASI_NAMES[rasiIdx]
    } | ${NAKSHATRAS[nakIdx]}-${pada}${extraStr}`;
  };

  // Draw on Canvas
  const drawClock = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const angles = currentAnglesRef.current;
    if (!angles || !angles.Su) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const isDark = theme === "dark" || isFullscreen;
    const bgCanvas = isDark ? "#0d1322" : "#ffffff";
    const dialText = isDark ? "#e2e8f0" : "#2c3e50";
    const rashiOdd = isDark ? "#172033" : "#f4f6f9";
    const rashiEven = isDark ? "#1f2a40" : "#ebdef0";
    const nakOdd = isDark ? "#162338" : "#eafaf1";
    const nakEven = isDark ? "#1e2e47" : "#fdfefe";
    const padaOdd = isDark ? "#282a36" : "#fcf3cf";
    const padaEven = isDark ? "#1e2230" : "#fdfefe";

    hitboxesRef.current = [];
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    const simTime =
      fixedTimeMsRef.current !== null ? fixedTimeMsRef.current : Date.now();
    const simDate = new Date(simTime);

    // Format local time & date string
    let timeStr = "";
    const pad = (n: number) => n.toString().padStart(2, "0");
    if (!isGhatiFormatRef.current) {
      try {
        timeStr = new Intl.DateTimeFormat("en-US", {
          hour: "numeric",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
          timeZone: selectedCity.timeZone,
        }).format(simDate);
      } catch {
        timeStr = "--:--:--";
      }
    } else {
      const currentMs = simTime;
      const sunriseMs = angles.sunrise || currentMs;
      let diffSeconds = (currentMs - sunriseMs) / 1000.0;
      if (diffSeconds < 0) diffSeconds += 86400;
      const totalGhatis = diffSeconds / 1440.0;
      const g = Math.floor(totalGhatis);
      const remV = (totalGhatis - g) * 60;
      const v = Math.floor(remV);
      const l = Math.floor((remV - v) * 60);
      timeStr = `${pad(g)}g : ${pad(v)}v : ${pad(l)}l`;
    }

    let dateStr = "";
    try {
      dateStr = new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: selectedCity.timeZone,
      }).format(simDate);
    } catch {
      dateStr = simDate.toDateString();
    }

    // Helper: Segment on dial ring
    const drawSegment = (
      startDeg: number,
      endDeg: number,
      radius: number,
      thickness: number,
      text: string,
      bgColor: string,
      font: string,
      textColor: string
    ) => {
      const startRad = ((startDeg - 90) * Math.PI) / 180;
      const endRad = ((endDeg - 90) * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startRad, endRad);
      ctx.arc(cx, cy, radius - thickness, endRad, startRad, true);
      ctx.closePath();
      ctx.fillStyle = bgColor;
      ctx.fill();
      ctx.strokeStyle = isDark ? "#2a374f" : "#bdc3c7";
      ctx.lineWidth = 1;
      ctx.stroke();

      const midRad = (startRad + endRad) / 2;
      const textRad = radius - thickness / 2;
      ctx.save();
      ctx.translate(
        cx + Math.cos(midRad) * textRad,
        cy + Math.sin(midRad) * textRad
      );
      let rot = midRad + Math.PI / 2;
      if (rot > Math.PI / 2 && rot < (3 * Math.PI) / 2) rot -= Math.PI;
      ctx.rotate(rot);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = textColor;
      ctx.font = font;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };

    // Helper: Needle (Sun, Moon, Lagna)
    const drawNeedle = (
      angleDeg: number,
      dotDistance: number,
      color: string,
      thickness: number,
      label: string,
      isH: boolean,
      tithiNum?: number,
      paksha?: string
    ) => {
      const angleRad = ((angleDeg - 90) * Math.PI) / 180;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angleRad);
      const needleLength = 181;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(needleLength - 12, 0);
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.lineCap = "round";
      ctx.stroke();

      // Needle Arrow Tip
      ctx.beginPath();
      ctx.moveTo(needleLength, 0);
      ctx.lineTo(needleLength - 15, -7);
      ctx.lineTo(needleLength - 15, 7);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      // Dot Indicator
      ctx.beginPath();
      ctx.arc(dotDistance, 0, 15, 0, 2 * Math.PI);
      ctx.fillStyle = isDark ? "#171d2b" : "#ffffff";
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = color;
      ctx.stroke();

      ctx.translate(dotDistance, 0);
      ctx.rotate(-angleRad);
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const relDeg = Math.floor((((angleDeg % 360) + 360) % 360) % 30);
      ctx.font = "bold 13px Arial, sans-serif";
      ctx.fillText(label, 0, -4);
      ctx.font = "bold 9px Arial, sans-serif";
      ctx.fillText(relDeg + "°", 0, 7);
      ctx.restore();

      const px = cx + Math.cos(angleRad) * dotDistance;
      const py = cy + Math.sin(angleRad) * dotDistance;

      if (isH) {
        const bx = px - 15;
        const by = py - 13;
        ctx.beginPath();
        ctx.arc(bx, by, 8, 0, 2 * Math.PI);
        ctx.fillStyle = "#f59e0b";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "white";
        ctx.stroke();
        ctx.fillStyle = "white";
        ctx.font = "bold 10px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("H", bx, by + 1);
      }

      if (label === "Ch" && tithiNum) {
        const bx = px + 15;
        const by = py + 13;
        ctx.beginPath();
        ctx.arc(bx, by, 8, 0, 2 * Math.PI);
        if (paksha === "Shukla") {
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = "#2c3e50";
          ctx.stroke();
          ctx.fillStyle = "#2c3e50";
        } else {
          ctx.fillStyle = "#2c3e50";
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = "#ffffff";
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
        }
        ctx.font = "bold 10px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tithiNum.toString(), bx, by + 1);
      }

      hitboxesRef.current.push({
        id: label,
        x: px,
        y: py,
        r: 21,
        angle: angleDeg,
        isR: false,
        isC: false,
        isH,
        tithiNum,
        paksha,
      });
    };

    // Helper: Transit Planet Bubbles
    const drawTransit = (
      angleDeg: number,
      label: string,
      color: string,
      radius: number,
      isR: boolean,
      isC: boolean,
      isH: boolean
    ) => {
      const angleRad = ((angleDeg - 90) * Math.PI) / 180;
      const px = cx + Math.cos(angleRad) * radius;
      const py = cy + Math.sin(angleRad) * radius;

      ctx.beginPath();
      ctx.arc(px, py, 15, 0, 2 * Math.PI);
      ctx.fillStyle = isDark ? "#171d2b" : "#ffffff";
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = color;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const relDeg = Math.floor((((angleDeg % 360) + 360) % 360) % 30);
      ctx.fillStyle = color;
      ctx.font = "bold 13px Arial";
      ctx.fillText(label, px, py - 4);
      ctx.font = "bold 9px Arial";
      ctx.fillText(relDeg + "°", px, py + 7);

      if (isR) {
        const bx = px + 15;
        const by = py - 13;
        ctx.beginPath();
        ctx.arc(bx, by, 8, 0, 2 * Math.PI);
        ctx.fillStyle = "#2563eb";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "white";
        ctx.stroke();
        ctx.fillStyle = "white";
        ctx.font = "bold 10px Arial";
        ctx.fillText("R", bx, by + 1);
      }
      if (isC) {
        const bx = px + 15;
        const by = py + 13;
        ctx.beginPath();
        ctx.arc(bx, by, 8, 0, 2 * Math.PI);
        ctx.fillStyle = "#dc2626";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "white";
        ctx.stroke();
        ctx.fillStyle = "white";
        ctx.font = "bold 10px Arial";
        ctx.fillText("c", bx, by);
      }
      if (isH) {
        const bx = px - 15;
        const by = py - 13;
        ctx.beginPath();
        ctx.arc(bx, by, 8, 0, 2 * Math.PI);
        ctx.fillStyle = "#f59e0b";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "white";
        ctx.stroke();
        ctx.fillStyle = "white";
        ctx.font = "bold 10px Arial";
        ctx.fillText("H", bx, by + 1);
      }

      hitboxesRef.current.push({
        id: label,
        x: px,
        y: py,
        r: 21,
        angle: angleDeg,
        isR,
        isC,
        isH,
      });
    };

    // -------------------------------------------------------------
    // MODE 1: CLOCK MODE
    // -------------------------------------------------------------
    if (displayMode === "clock") {
      ctx.beginPath();
      ctx.arc(cx, cy, canvas.width / 2, 0, 2 * Math.PI);
      ctx.fillStyle = bgCanvas;
      ctx.fill();

      // 1. Rashi Ring (12 Signs)
      for (let i = 0; i < 12; i++) {
        drawSegment(
          i * 30,
          (i + 1) * 30,
          275,
          40,
          RASI_NAMES[i],
          i % 2 === 0 ? rashiOdd : rashiEven,
          "bold 12px Arial",
          dialText
        );
      }

      ctx.beginPath();
      ctx.arc(cx, cy, 275, 0, 2 * Math.PI);
      ctx.strokeStyle = isDark ? "#a855f7" : "#8e44ad";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 2. Nakshatra Ring (27 Nakshatras)
      for (let i = 0; i < 27; i++) {
        drawSegment(
          i * (360 / 27),
          (i + 1) * (360 / 27),
          241,
          35,
          NAKSHATRAS[i].substring(0, 6),
          i % 2 === 0 ? nakOdd : nakEven,
          "10px Arial",
          dialText
        );
      }

      // 3. Pada Ring (108 Padas)
      for (let i = 0; i < 108; i++) {
        drawSegment(
          i * (360 / 108),
          (i + 1) * (360 / 108),
          206,
          25,
          ((i % 4) + 1).toString(),
          i % 2 === 0 ? padaOdd : padaEven,
          "9px Arial",
          dialText
        );
      }

      // Needles (Sun, Moon, Lagna)
      drawNeedle(
        angles.Su.angle,
        75,
        "#f59e0b",
        4,
        "Su",
        angles.Su.isH
      );
      drawNeedle(
        angles.Mo.angle,
        110,
        "#0284c7",
        3.5,
        "Ch",
        angles.Mo.isH,
        angles.Mo.tithi_num,
        angles.Mo.paksha
      );
      drawNeedle(
        angles.lagna,
        145,
        "#dc2626",
        5,
        "Lg",
        false
      );

      // Transits on outer orbit
      const pColors: Record<string, string> = {
        Ku: "#dc2626",
        Bu: "#16a34a",
        Gu: "#ea580c",
        Sk: "#9333ea",
        Sa: "#475569",
        Ra: "#64748b",
        Ke: "#78716c",
      };

      const sortedPlanets = (
        Object.keys(pColors) as Array<keyof typeof pColors>
      )
        .filter((p) => (angles as any)[p] !== undefined)
        .map((p) => ({
          id: p,
          angle: (angles as any)[p].angle,
          isR: (angles as any)[p].isR,
          isC: (angles as any)[p].isC,
          isH: (angles as any)[p].isH,
        }))
        .sort((a, b) => a.angle - b.angle);

      const lastAngles = [-999, -999, -999];
      sortedPlanets.forEach((p) => {
        let level = 0;
        while (level < 3) {
          const diff = Math.min(
            Math.abs(p.angle - lastAngles[level]),
            360 - Math.abs(p.angle - lastAngles[level])
          );
          if (diff > 11) break;
          level++;
        }
        if (level > 2) level = 2;
        lastAngles[level] = p.angle;
        drawTransit(
          p.angle,
          p.id,
          pColors[p.id],
          251 + level * 14,
          p.isR,
          p.isC,
          p.isH
        );
      });

      // Dynamic safe angles for center texts to avoid overlapping needles
      const dyn = dynamicAnglesRef.current;
      const activeNeedles = [angles.Su.angle, angles.Mo.angle, angles.lagna];
      const activeTexts: number[] = [];

      const getSafeAngle = (
        preferred: number[],
        needles: number[],
        texts: number[]
      ) => {
        const all = [...preferred];
        for (let i = 0; i < 360; i += 15) {
          if (!all.includes(i)) all.push(i);
        }
        for (const c of all) {
          let safe = true;
          for (const n of needles) {
            if (Math.min(Math.abs(n - c), 360 - Math.abs(n - c)) < 38) {
              safe = false;
              break;
            }
          }
          if (!safe) continue;
          for (const t of texts) {
            if (Math.min(Math.abs(t - c), 360 - Math.abs(t - c)) < 45) {
              safe = false;
              break;
            }
          }
          if (safe) return c;
        }
        return preferred[0];
      };

      const tA = getSafeAngle(
        [270, 300, 240, 330, 210, 0, 180, 30, 150],
        activeNeedles,
        activeTexts
      );
      activeTexts.push(tA);
      dyn.dt = dyn.isFirst ? tA : lerpAngle(dyn.dt, tA, 0.05);

      const bA = getSafeAngle(
        [90, 60, 120, 30, 150, 0, 180],
        activeNeedles,
        activeTexts
      );
      activeTexts.push(bA);
      dyn.br = dyn.isFirst ? bA : lerpAngle(dyn.br, bA, 0.05);
      dyn.isFirst = false;

      // Draw Time & Date Text
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = isDark ? "rgba(0,0,0,0.8)" : "rgba(255, 255, 255, 0.9)";
      ctx.shadowBlur = 6;

      const tRad = ((dyn.dt - 90) * Math.PI) / 180;
      const tx = cx + Math.cos(tRad) * 110;
      const ty = cy + Math.sin(tRad) * 110;
      ctx.font = "bold 20px Arial";
      ctx.fillStyle = isDark ? "#c084fc" : "#8e44ad";
      ctx.fillText(timeStr, tx, ty - 10);
      ctx.font = "bold 12px Arial";
      ctx.fillStyle = isDark ? "#94a3b8" : "#64748b";
      ctx.fillText(dateStr, tx, ty + 10);

      // Draw Brand Name
      const bRad = ((dyn.br - 90) * Math.PI) / 180;
      const bx = cx + Math.cos(bRad) * 110;
      const by = cy + Math.sin(bRad) * 110;
      ctx.font = "bold 18px Arial";
      ctx.fillStyle = isDark ? "#f87171" : "#c0392b";
      ctx.fillText("e-Jataka", bx, by - 10);
      ctx.font = "bold 12px Arial";
      ctx.fillStyle = isDark ? "#94a3b8" : "#64748b";
      ctx.fillText("Astro Clock", bx, by + 10);
      ctx.shadowBlur = 0;

      // Earth Center Pin (Clickable for Fullscreen)
      ctx.beginPath();
      ctx.arc(cx, cy, 15, 0, 2 * Math.PI);
      ctx.fillStyle = isDark ? "#1e293b" : "#ebf5fb";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#38bdf8";
      ctx.stroke();
      ctx.font = "22px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🌍", cx, cy + 1);
    } else {
      // -------------------------------------------------------------
      // MODE 2 & 3: CHART MODE & PAV MODE (South / North Indian Layout)
      // -------------------------------------------------------------
      ctx.fillStyle = bgCanvas;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (chartStyle === "north") {
        // NORTH INDIAN LAYOUT
        const M = 15;
        const W = canvas.width;
        const H = canvas.height;
        const borderCol = isDark ? "#a855f7" : "#8e44ad";
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = 2.5;

        ctx.strokeRect(M, M, W - 2 * M, H - 2 * M);
        ctx.beginPath();
        ctx.moveTo(M, M);
        ctx.lineTo(W - M, H - M);
        ctx.moveTo(M, H - M);
        ctx.lineTo(W - M, M);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx, M);
        ctx.lineTo(M, cy);
        ctx.lineTo(cx, H - M);
        ctx.lineTo(W - M, cy);
        ctx.closePath();
        ctx.stroke();

        const scale = (W - 2 * M) / 320;
        ctx.beginPath();
        ctx.arc(cx, cy, 65 * scale, 0, 2 * Math.PI);
        ctx.fillStyle = bgCanvas;
        ctx.fill();
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const lagnaRashi = (Math.floor(angles.lagna / 30) % 12) + 1;
        const pColors: Record<string, string> = {
          Su: "#f59e0b",
          Mo: "#0284c7",
          Ku: "#dc2626",
          Bu: "#16a34a",
          Gu: "#ea580c",
          Sk: "#9333ea",
          Sa: "#475569",
          Ra: "#64748b",
          Ke: "#78716c",
        };

        const planetsToDraw: any[] = [];
        planetsToDraw.push({
          id: "Lg",
          color: "#dc2626",
          angle: angles.lagna,
          isR: false,
          isC: false,
          isH: false,
        });

        Object.keys(pColors).forEach((p) => {
          const row = (angles as any)[p];
          if (row !== undefined) {
            planetsToDraw.push({
              id: p === "Mo" ? "Ch" : p,
              color: pColors[p],
              angle: row.angle,
              isR: row.isR,
              isC: row.isC,
              isH: row.isH,
              tithiNum: p === "Mo" ? row.tithi_num : undefined,
              paksha: p === "Mo" ? row.paksha : undefined,
            });
          }
        });

        const rashiPlanets: any[][] = Array(12)
          .fill(null)
          .map(() => []);
        planetsToDraw.forEach((p) => {
          const rasiIdx = Math.floor(p.angle / 30) % 12;
          rashiPlanets[rasiIdx].push(p);
        });

        for (let h = 1; h <= 12; h++) {
          const houseRashi = ((lagnaRashi + h - 2) % 12) + 1;
          const pos = NORTH_INDIAN_LAYOUT[h];
          const rx = M + pos.rashi.x * scale;
          const ry = M + pos.rashi.y * scale;
          const px = M + pos.planets.x * scale;
          const py = M + pos.planets.y * scale;

          ctx.fillStyle = isDark ? "#94a3b8" : "#7f8c8d";
          ctx.font = `bold ${Math.max(10, Math.floor(13 * scale))}px Arial`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(houseRashi.toString(), rx, ry);

          const plist = rashiPlanets[houseRashi - 1] || [];
          const rows: any[][] = [];
          for (let i = 0; i < plist.length; i += 3) {
            rows.push(plist.slice(i, i + 3));
          }

          rows.forEach((row, rowIdx) => {
            let cyPlanets = py;
            const rowSpacing = 16 * scale;
            if (rows.length === 2) {
              cyPlanets = py - rowSpacing / 2 + rowIdx * rowSpacing;
            } else if (rows.length >= 3) {
              cyPlanets = py - rowSpacing + rowIdx * rowSpacing;
            }

            const itemSpacing = 44 * scale;
            const rowWidth = (row.length - 1) * itemSpacing;
            const startX = px - rowWidth / 2;

            row.forEach((planet, idx) => {
              const itemX = startX + idx * itemSpacing;
              const itemY = cyPlanets;
              const relDeg = Math.floor(
                (((planet.angle % 360) + 360) % 360) % 30
              );
              const label =
                planet.id +
                relDeg +
                "°" +
                (planet.isR ? "R" : "") +
                (planet.isC ? "c" : "");

              ctx.fillStyle = planet.color;
              ctx.font = `800 ${Math.max(
                10,
                Math.floor(13 * scale)
              )}px sans-serif`;
              ctx.fillText(label, itemX, itemY);

              hitboxesRef.current.push({
                id: planet.id,
                x: itemX,
                y: itemY,
                r: 12 * scale,
                angle: planet.angle,
                isR: planet.isR,
                isC: planet.isC,
                isH: planet.isH,
                tithiNum: planet.tithiNum,
                paksha: planet.paksha,
              });
            });
          });
        }
      } else {
        // SOUTH INDIAN LAYOUT
        const M = 15;
        const S = (canvas.width - 2 * M) / 4;
        ctx.strokeStyle = isDark ? "#a855f7" : "#8e44ad";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(M, M, 4 * S, 4 * S);
        ctx.strokeRect(M + S, M + S, 2 * S, 2 * S);
        ctx.beginPath();
        ctx.moveTo(M + S, M);
        ctx.lineTo(M + S, M + S);
        ctx.moveTo(M + 2 * S, M);
        ctx.lineTo(M + 2 * S, M + S);
        ctx.moveTo(M + 3 * S, M);
        ctx.lineTo(M + 3 * S, M + S);
        ctx.moveTo(M + S, M + 3 * S);
        ctx.lineTo(M + S, M + 4 * S);
        ctx.moveTo(M + 2 * S, M + 3 * S);
        ctx.lineTo(M + 2 * S, M + 4 * S);
        ctx.moveTo(M + 3 * S, M + 3 * S);
        ctx.lineTo(M + 3 * S, M + 4 * S);
        ctx.moveTo(M, M + S);
        ctx.lineTo(M + S, M + S);
        ctx.moveTo(M, M + 2 * S);
        ctx.lineTo(M + S, M + 2 * S);
        ctx.moveTo(M, M + 3 * S);
        ctx.lineTo(M + S, M + 3 * S);
        ctx.moveTo(M + 3 * S, M + S);
        ctx.lineTo(M + 4 * S, M + S);
        ctx.moveTo(M + 3 * S, M + 2 * S);
        ctx.lineTo(M + 4 * S, M + 2 * S);
        ctx.moveTo(M + 3 * S, M + 3 * S);
        ctx.lineTo(M + 4 * S, M + 3 * S);
        ctx.stroke();

        const cellPos = [
          { c: 1, r: 0 },
          { c: 2, r: 0 },
          { c: 3, r: 0 },
          { c: 3, r: 1 },
          { c: 3, r: 2 },
          { c: 3, r: 3 },
          { c: 2, r: 3 },
          { c: 1, r: 3 },
          { c: 0, r: 3 },
          { c: 0, r: 2 },
          { c: 0, r: 1 },
          { c: 0, r: 0 },
        ];

        // Lagna highlight box
        const lagnaRasi = Math.floor(angles.lagna / 30) % 12;
        const lpos = cellPos[lagnaRasi];
        ctx.fillStyle = "rgba(220, 38, 38, 0.08)";
        ctx.fillRect(M + lpos.c * S, M + lpos.r * S, S, S);

        const pColors: Record<string, string> = {
          Su: "#f59e0b",
          Mo: "#0284c7",
          Ku: "#dc2626",
          Bu: "#16a34a",
          Gu: "#ea580c",
          Sk: "#9333ea",
          Sa: "#475569",
          Ra: "#64748b",
          Ke: "#78716c",
        };

        const planetsToDraw: any[] = [];
        if (displayMode === "pav") {
          const contributors = [
            { key: "Su", name: "Sun", label: "Su", color: "#f59e0b" },
            { key: "Mo", name: "Moon", label: "Ch", color: "#0284c7" },
            { key: "Ku", name: "Mars", label: "Ku", color: "#dc2626" },
            { key: "Bu", name: "Mercury", label: "Bu", color: "#16a34a" },
            { key: "Gu", name: "Jupiter", label: "Gu", color: "#ea580c" },
            { key: "Sk", name: "Venus", label: "Sk", color: "#9333ea" },
            { key: "Sa", name: "Saturn", label: "Sa", color: "#475569" },
            { key: "lagna", name: "Lagna", label: "Lg", color: "#dc2626" },
          ];

          contributors.forEach((cData) => {
            const angle =
              cData.key === "lagna"
                ? angles.lagna
                : (angles as any)[cData.key]?.angle;
            if (angle === undefined) return;

            const rashi = Math.floor(angle / 30) + 1;
            const allowedOffsets =
              BENEFIC_POSITIONS[pavSubject]?.[cData.name] || [];

            for (let H = 1; H <= 12; H++) {
              const offset = ((H - rashi + 12) % 12) + 1;
              if (allowedOffsets.includes(offset)) {
                const virtualAngle = (H - 1) * 30 + (angle % 30);
                planetsToDraw.push({
                  id: cData.label,
                  color: cData.color,
                  angle: virtualAngle,
                  isR:
                    cData.key !== "lagna"
                      ? (angles as any)[cData.key]?.isR
                      : false,
                  isC:
                    cData.key !== "lagna"
                      ? (angles as any)[cData.key]?.isC
                      : false,
                  isH:
                    cData.key !== "lagna"
                      ? (angles as any)[cData.key]?.isH
                      : false,
                  tooltipSubject: pavSubject,
                  tooltipContributor: cData.label,
                  tooltipRashi: H,
                });
              }
            }
          });
        } else {
          planetsToDraw.push({
            id: "Lg",
            color: "#dc2626",
            angle: angles.lagna,
            isR: false,
            isC: false,
            isH: false,
          });
          Object.keys(pColors).forEach((p) => {
            const row = (angles as any)[p];
            if (row !== undefined) {
              planetsToDraw.push({
                id: p === "Mo" ? "Ch" : p,
                color: pColors[p],
                angle: row.angle,
                isR: row.isR,
                isC: row.isC,
                isH: row.isH,
                tithiNum: p === "Mo" ? row.tithi_num : undefined,
                paksha: p === "Mo" ? row.paksha : undefined,
              });
            }
          });
        }

        planetsToDraw.sort((a, b) => a.angle - b.angle);

        // Spline / bezier path points for South Indian house positions
        const B = [
          { x: 1.0, y: 0.5 },
          { x: 2.0, y: 0.5 },
          { x: 3.0, y: 0.5 },
          { x: 3.5, y: 1.0 },
          { x: 3.5, y: 2.0 },
          { x: 3.5, y: 3.0 },
          { x: 3.0, y: 3.5 },
          { x: 2.0, y: 3.5 },
          { x: 1.0, y: 3.5 },
          { x: 0.5, y: 3.0 },
          { x: 0.5, y: 2.0 },
          { x: 0.5, y: 1.0 },
          { x: 1.0, y: 0.5 },
        ];
        const C = [
          { x: 1.5, y: 0.5 },
          { x: 2.5, y: 0.5 },
          { x: 3.5, y: 0.5 },
          { x: 3.5, y: 1.5 },
          { x: 3.5, y: 2.5 },
          { x: 3.5, y: 3.5 },
          { x: 2.5, y: 3.5 },
          { x: 1.5, y: 3.5 },
          { x: 0.5, y: 3.5 },
          { x: 0.5, y: 2.5 },
          { x: 0.5, y: 1.5 },
          { x: 0.5, y: 0.5 },
        ];

        const staggerOffsets =
          displayMode === "pav"
            ? [0, 22, -22, 42, -42, 60, -60, 75]
            : [0, 28, -28, 56];
        const maxLevels = staggerOffsets.length;
        const lastAngles = Array(maxLevels).fill(-999);

        planetsToDraw.forEach((p) => {
          let level = 0;
          while (level < maxLevels) {
            let diff = 999;
            if (lastAngles[level] !== -999) {
              diff = Math.abs(p.angle - lastAngles[level]);
              if (diff > 180) diff = 360 - diff;
            }
            if (diff > 7.5) break;
            level++;
          }
          if (level >= maxLevels) level = maxLevels - 1;
          lastAngles[level] = p.angle;

          const rasiIdx = Math.floor(p.angle / 30) % 12;
          const f = (p.angle % 30) / 30.0;
          const p0 = B[rasiIdx];
          const p1 = C[rasiIdx];
          const p2 = B[rasiIdx + 1];

          const baseX =
            Math.pow(1 - f, 2) * p0.x +
            2 * (1 - f) * f * p1.x +
            Math.pow(f, 2) * p2.x;
          const baseY =
            Math.pow(1 - f, 2) * p0.y +
            2 * (1 - f) * f * p1.y +
            Math.pow(f, 2) * p2.y;

          const tx = 2 * (1 - f) * (p1.x - p0.x) + 2 * f * (p2.x - p1.x);
          const ty = 2 * (1 - f) * (p1.y - p0.y) + 2 * f * (p2.y - p1.y);
          const len = Math.sqrt(tx * tx + ty * ty);
          const norm =
            len === 0 ? { x: 0, y: 1 } : { x: -ty / len, y: tx / len };
          const offset = staggerOffsets[level];
          const pt = {
            x: M + baseX * S + norm.x * offset,
            y: M + baseY * S + norm.y * offset,
          };

          const radius = 18;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, radius, 0, 2 * Math.PI);
          ctx.fillStyle = isDark ? "#171d2b" : "white";
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = p.color;
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = p.color;
          if (displayMode === "pav") {
            ctx.font = `bold ${radius - 2}px Arial`;
            ctx.fillText(p.id, pt.x, pt.y);
          } else {
            const relDeg = Math.floor((((p.angle % 360) + 360) % 360) % 30);
            ctx.font = `bold ${radius - 4}px Arial`;
            ctx.fillText(p.id, pt.x, pt.y - 3);
            ctx.font = `bold ${radius - 8}px Arial`;
            ctx.fillText(relDeg + "°", pt.x, pt.y + 7);
          }

          let tooltipStr: string | null = null;
          if (displayMode === "pav" && p.tooltipSubject) {
            tooltipStr = `${p.id} contributes 1 point to ${p.tooltipSubject} in ${
              RASI_NAMES[p.tooltipRashi - 1]
            }`;
          }

          hitboxesRef.current.push({
            id: p.id,
            x: pt.x,
            y: pt.y,
            r: radius + 5,
            angle: p.angle,
            isR: p.isR,
            isC: p.isC,
            isH: p.isH,
            tithiNum: p.tithiNum,
            paksha: p.paksha,
            tooltip: tooltipStr,
          });
        });

        // PAV Point Count in each rashi
        if (displayMode === "pav") {
          for (let rasiIdx = 0; rasiIdx < 12; rasiIdx++) {
            const pos = cellPos[rasiIdx];
            const cellX = M + pos.c * S;
            const cellY = M + pos.r * S;
            const count = planetsToDraw.filter(
              (p) => Math.floor(p.angle / 30) % 12 === rasiIdx
            ).length;
            ctx.fillStyle = count >= 4 ? "#16a34a" : isDark ? "#94a3b8" : "#7f8c8d";
            ctx.font = "bold 22px Arial";
            ctx.textAlign = "right";
            ctx.textBaseline = "top";
            ctx.fillText(count.toString(), cellX + S - 12, cellY + 10);
          }
        }
      }

      // Center Box Content
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (displayMode === "pav") {
        ctx.font = "bold 18px Arial";
        ctx.fillStyle = "#ea580c";
        ctx.fillText(`${pavSubject} PAV`, cx, cy - 35);
      } else {
        ctx.font = "bold 20px Arial";
        ctx.fillStyle = isDark ? "#f87171" : "#c0392b";
        ctx.fillText("e-Jataka", cx, cy - 35);
      }

      ctx.font = "bold 22px Arial";
      ctx.fillStyle = isDark ? "#c084fc" : "#8e44ad";
      ctx.fillText(timeStr, cx, cy);

      ctx.font = "bold 13px Arial";
      ctx.fillStyle = isDark ? "#94a3b8" : "#64748b";
      ctx.fillText(dateStr, cx, cy + 30);
    }

    // -------------------------------------------------------------
    // TOOLTIP ON HOVER
    // -------------------------------------------------------------
    let hovered = null;
    for (const p of hitboxesRef.current) {
      const dx = mousePosRef.current.x - p.x;
      const dy = mousePosRef.current.y - p.y;
      if (dx * dx + dy * dy <= p.r * p.r) {
        hovered = p;
        break;
      }
    }

    if (hovered) {
      canvas.style.cursor = "pointer";
      const txt = hovered.tooltip
        ? hovered.tooltip
        : getTooltipText(
            hovered.id,
            hovered.angle,
            hovered.isR,
            hovered.isC,
            hovered.isH,
            hovered.tithiNum,
            hovered.paksha
          );

      ctx.save();
      ctx.font = "bold 13px Arial, sans-serif";
      const w = ctx.measureText(txt).width + 20;
      const h = 28;
      let tx = mousePosRef.current.x + 15;
      let ty = mousePosRef.current.y + 15;
      if (tx + w > canvas.width) tx = mousePosRef.current.x - w - 10;
      if (ty + h > canvas.height) ty = mousePosRef.current.y - h - 10;

      ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
      ctx.beginPath();
      if ((ctx as any).roundRect) (ctx as any).roundRect(tx, ty, w, h, 6);
      else ctx.rect(tx, ty, w, h);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(txt, tx + 10, ty + h / 2);
      ctx.restore();
    } else {
      canvas.style.cursor = "default";
    }
  }, [
    displayMode,
    chartStyle,
    pavSubject,
    theme,
    isFullscreen,
    selectedCity.timeZone,
  ]);

  // Animation Loop with angle lerping
  useEffect(() => {
    if (!isVisible) return;
    let animationId: number;
    const animate = () => {
      if (currentAnglesRef.current && targetAnglesRef.current) {
        const c = currentAnglesRef.current;
        const tTarget = targetAnglesRef.current;
        const pKeys = ["Su", "Mo", "Ku", "Bu", "Gu", "Sk", "Sa", "Ra", "Ke"];

        pKeys.forEach((k) => {
          const cP = (c as any)[k];
          const tP = (tTarget as any)[k];
          if (cP !== undefined && tP !== undefined) {
            cP.angle = lerpAngle(cP.angle, tP.angle, 0.12);
            cP.isR = tP.isR;
            cP.isC = tP.isC;
            cP.isH = tP.isH;
            if (k === "Mo") {
              cP.tithi_num = tP.tithi_num;
              cP.paksha = tP.paksha;
            }
          }
        });

        c.lagna = lerpAngle(c.lagna, tTarget.lagna, 0.12);
        c.nav_lagna = lerpAngle(c.nav_lagna, tTarget.nav_lagna, 0.12);
        c.sunrise = tTarget.sunrise;
        c.sunset = tTarget.sunset;
        c.panchanga = tTarget.panchanga;

        drawClock();
      }
      animationId = requestAnimationFrame(animate);
    };
    animationId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationId);
  }, [drawClock, isVisible]);

  // Adjust time by offset (+/- 1 min, 1 hour, 1 day, etc.)
  const adjustTime = (offsetMs: number) => {
    const cur = fixedTimeMsRef.current !== null ? fixedTimeMsRef.current : Date.now();
    const next = cur + offsetMs;
    setFixedTimeMs(next);
    setIsTimeTravel(true);
  };

  // Center click handler for fullscreen
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) * (canvas.width / rect.width);
    const clickY = (e.clientY - rect.top) * (canvas.height / rect.height);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    const distSq = (clickX - cx) * (clickX - cx) + (clickY - cy) * (clickY - cy);
    if (distSq <= 1200) {
      setIsFullscreen((prev) => !prev);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    mousePosRef.current = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  // Download crisp PNG of the clock
  const handleDownloadImage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    const simTime = fixedTimeMsRef.current !== null ? fixedTimeMsRef.current : Date.now();
    const simDate = new Date(simTime);
    const pad = (n: number) => n.toString().padStart(2, "0");
    const timestamp = `${simDate.getFullYear()}${pad(
      simDate.getMonth() + 1
    )}${pad(simDate.getDate())}_${pad(simDate.getHours())}${pad(
      simDate.getMinutes()
    )}`;
    link.download = `e-Jataka_AstroClock_${timestamp}.png`;
    link.href = canvas.toDataURL("image/png", 1.0);
    link.click();
  };

  const pData = clockData?.panchanga;

  const formatPanchangaTime = (
    stdStr: string,
    targetTsSec: number,
    remPct: number
  ) => {
    if (!isGhatiFormat) {
      return `${stdStr} (${remPct}%)`;
    }
    const sunriseSec = (clockData?.sunrise || Date.now()) / 1000;
    let diffSeconds = targetTsSec - sunriseSec;
    if (diffSeconds < 0) diffSeconds += 86400;
    let totalGhatis = diffSeconds / 1440.0;
    let prefix = "";
    if (totalGhatis >= 60) {
      prefix = "+";
      totalGhatis = totalGhatis % 60;
    }
    const g = Math.floor(totalGhatis);
    const remV = (totalGhatis - g) * 60;
    const v = Math.floor(remV);
    const pad = (n: number) => n.toString().padStart(2, "0");
    return `${prefix}${pad(g)}g : ${pad(v)}v (${remPct}%)`;
  };

  return (
    <div className={`astroclock-page ${theme}`}>
      {/* Top Application Header */}
      <header className="jataka-top-nav">
        <div className="nav-brand">
          <div className="brand-logo-wrap">
            <img
              src="./logo.png"
              alt="e-Jataka Logo"
              className="brand-logo-img"
            />
          </div>
          <div>
            <h1 className="brand-title">Astro Clock</h1>
            <p className="brand-subtitle">
              Live Celestial Ephemeris Dial · {selectedCity.name}
            </p>
          </div>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <main className="astroclock-main">
        <div className="astroclock-layout">
          {/* Left Canvas Panel */}
          <div
            ref={fullscreenContainerRef}
            className={`astroclock-canvas-container ${
              isFullscreen ? "astroclock-fullscreen" : ""
            }`}
          >
            {isFullscreen && (
              <button
                className="astroclock-fullscreen-exit-btn"
                onClick={() => setIsFullscreen(false)}
              >
                ✕ Exit Fullscreen
              </button>
            )}

            <div className="astroclock-canvas-wrap">
              <canvas
                ref={canvasRef}
                width={baseClockSize}
                height={baseClockSize}
                onClick={handleCanvasClick}
                onMouseMove={handleCanvasMouseMove}
                onMouseLeave={() => {
                  mousePosRef.current = { x: -100, y: -100 };
                }}
                className={`astroclock-canvas ${
                  displayMode !== "clock" ? "chart-mode" : ""
                }`}
                title="Click center 🌍 to toggle Fullscreen"
              />
            </div>

            {/* PAV Mode Subject Buttons */}
            {displayMode === "pav" && (
              <div className="astroclock-pav-selector">
                {PAV_SUBJECTS.map((sub) => {
                  const isActive = pavSubject === sub.key;
                  const cColor = SUBJECT_COLORS[sub.label] || "#34495e";
                  return (
                    <button
                      key={sub.key}
                      onClick={() => setPavSubject(sub.key)}
                      className={`astroclock-pav-btn ${
                        isActive ? "active" : ""
                      }`}
                      style={{
                        color: isActive ? cColor : "inherit",
                        borderColor: isActive ? cColor : "transparent",
                      }}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Controls Panel (Right Side on Desktop / Stacks Below Clock on Mobile) */}
          <div className="astroclock-controls-panel">
            {/* Navigation Step Buttons Above Time Machine Card */}
            <div className="astroclock-direct-nav-container">
              <div className="astroclock-nav-row">
                <button
                  onClick={() => adjustTime(-60000)}
                  className="astroclock-step-btn b-min"
                  title="Minus 1 Minute"
                >
                  -1M
                </button>
                <button
                  onClick={() => adjustTime(-3600000)}
                  className="astroclock-step-btn b-hour"
                  title="Minus 1 Hour"
                >
                  -1H
                </button>
                <button
                  onClick={() => adjustTime(-86400000)}
                  className="astroclock-step-btn b-day"
                  title="Minus 1 Day"
                >
                  -1D
                </button>
                <button
                  onClick={() => adjustTime(-604800000)}
                  className="astroclock-step-btn b-week"
                  title="Minus 1 Week"
                >
                  -1W
                </button>
                <button
                  onClick={() => adjustTime(-2592000000)}
                  className="astroclock-step-btn b-month"
                  title="Minus 1 Month"
                >
                  -1Mo
                </button>
                <button
                  onClick={() => adjustTime(-31536000000)}
                  className="astroclock-step-btn b-year"
                  title="Minus 1 Year"
                >
                  -1Y
                </button>
              </div>

              <div className="astroclock-nav-row">
                <button
                  onClick={() => adjustTime(60000)}
                  className="astroclock-step-btn b-min"
                  title="Plus 1 Minute"
                >
                  +1M
                </button>
                <button
                  onClick={() => adjustTime(3600000)}
                  className="astroclock-step-btn b-hour"
                  title="Plus 1 Hour"
                >
                  +1H
                </button>
                <button
                  onClick={() => adjustTime(86400000)}
                  className="astroclock-step-btn b-day"
                  title="Plus 1 Day"
                >
                  +1D
                </button>
                <button
                  onClick={() => adjustTime(604800000)}
                  className="astroclock-step-btn b-week"
                  title="Plus 1 Week"
                >
                  +1W
                </button>
                <button
                  onClick={() => adjustTime(2592000000)}
                  className="astroclock-step-btn b-month"
                  title="Plus 1 Month"
                >
                  +1Mo
                </button>
                <button
                  onClick={() => adjustTime(31536000000)}
                  className="astroclock-step-btn b-year"
                  title="Plus 1 Year"
                >
                  +1Y
                </button>
              </div>
            </div>

            {/* 1. Time Machine & Display Options Card */}
            <div className="astroclock-card">
              <div className="astroclock-card-header">
                <h3 className="astroclock-card-title">
                  <span>⏳</span> Time Machine
                </h3>
                {/* View Mode Switcher */}
                <div className="astroclock-pill-group">
                  <button
                    onClick={() => setDisplayMode("clock")}
                    className={`astroclock-pill-btn ${
                      displayMode === "clock" ? "active" : ""
                    }`}
                  >
                    Clock
                  </button>
                  <button
                    onClick={() => {
                      setDisplayMode("chart");
                      setChartStyle((prev) =>
                        prev === "south" ? "north" : "south"
                      );
                    }}
                    className={`astroclock-pill-btn ${
                      displayMode === "chart" ? "active" : ""
                    }`}
                    title="Click again to toggle South/North Indian"
                  >
                    Chart ({chartStyle === "south" ? "South" : "North"})
                  </button>
                  <button
                    onClick={() => setDisplayMode("pav")}
                    className={`astroclock-pill-btn ${
                      displayMode === "pav" ? "active" : ""
                    }`}
                  >
                    PAV
                  </button>
                </div>
              </div>

              {/* Time Mode Buttons */}
              <div className="astroclock-time-status-row" style={{ marginBottom: "10px" }}>
                <button
                  onClick={() => {
                    setFixedTimeMs(null);
                    setIsTimeTravel(false);
                  }}
                  className={`astroclock-time-state-btn ${
                    !isTimeTravel ? "live" : "live-idle"
                  }`}
                >
                  ● Live Time
                </button>
                <button
                  onClick={() => {
                    const now = new Date(
                      fixedTimeMsRef.current !== null
                        ? fixedTimeMsRef.current
                        : Date.now()
                    );
                    const pad = (n: number) => n.toString().padStart(2, "0");
                    setCustomDate(
                      `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
                        now.getDate()
                      )}`
                    );
                    setCustomTime(
                      `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(
                        now.getSeconds()
                      )}`
                    );
                    setIsCustomModalOpen(true);
                  }}
                  className={`astroclock-time-state-btn ${
                    isTimeTravel ? "custom" : "custom-idle"
                  }`}
                >
                  ⏱ Custom Time
                </button>
              </div>

              {/* Download Clock Image */}
              <button
                onClick={handleDownloadImage}
                className="astroclock-download-btn"
                title="Save high-resolution PNG image of the clock"
                style={{ marginTop: "10px" }}
              >
                <span>📷</span> Download Clock Image
              </button>
            </div>

            {/* 2. Panchanga Details Card */}
            <div className="astroclock-card">
              <div className="astroclock-card-header">
                <h3 className="astroclock-card-title">
                  <span>📜</span> Panchanga Details
                </h3>
                {/* Standard / Vedic Time Toggle */}
                <div className="astroclock-pill-group">
                  <button
                    onClick={() => setIsGhatiFormat(false)}
                    className={`astroclock-pill-btn ${
                      !isGhatiFormat ? "active-blue" : ""
                    }`}
                  >
                    Standard
                  </button>
                  <button
                    onClick={() => setIsGhatiFormat(true)}
                    className={`astroclock-pill-btn ${
                      isGhatiFormat ? "active-purple" : ""
                    }`}
                  >
                    Vedic
                  </button>
                </div>
              </div>

              {/* 8 Core Panchanga Items Grid */}
              {pData && (
                <div className="astroclock-panchanga-grid">
                  {/* 1. Tithi */}
                  <div className="astroclock-panchanga-item">
                    <div className="astroclock-item-label">Tithi</div>
                    <div className="astroclock-item-value">{pData.tithi}</div>
                    <div className="astroclock-item-meta">
                      Ends:{" "}
                      <span className="astroclock-item-end">
                        {formatPanchangaTime(pData.tithi_end, pData.tithi_end_ts, pData.tithi_rem)}
                      </span>
                    </div>
                  </div>

                  {/* 2. Vaara */}
                  <div className="astroclock-panchanga-item">
                    <div className="astroclock-item-label">Vaara</div>
                    <div className="astroclock-item-value">{pData.vaara}</div>
                    <div className="astroclock-item-meta">
                      Ends:{" "}
                      <span className="astroclock-item-end">
                        {formatPanchangaTime(pData.vaara_end, pData.vaara_end_ts, pData.vaara_rem)}
                      </span>
                    </div>
                  </div>

                  {/* 3. Nakshatra */}
                  <div className="astroclock-panchanga-item">
                    <div className="astroclock-item-label">Nakshatra</div>
                    <div className="astroclock-item-value">{pData.nakshatra}</div>
                    <div className="astroclock-item-meta">
                      Ends:{" "}
                      <span className="astroclock-item-end">
                        {formatPanchangaTime(pData.nakshatra_end, pData.nakshatra_end_ts, pData.nakshatra_rem)}
                      </span>
                    </div>
                  </div>

                  {/* 4. Yoga */}
                  <div className="astroclock-panchanga-item">
                    <div className="astroclock-item-label">Yoga</div>
                    <div className="astroclock-item-value">{pData.yoga}</div>
                    <div className="astroclock-item-meta">
                      Ends:{" "}
                      <span className="astroclock-item-end">
                        {formatPanchangaTime(pData.yoga_end, pData.yoga_end_ts, pData.yoga_rem)}
                      </span>
                    </div>
                  </div>

                  {/* 5. Karana */}
                  <div className="astroclock-panchanga-item">
                    <div className="astroclock-item-label">Karana</div>
                    <div className="astroclock-item-value">{pData.karana}</div>
                    <div className="astroclock-item-meta">
                      Ends:{" "}
                      <span className="astroclock-item-end">
                        {formatPanchangaTime(pData.karana_end, pData.karana_end_ts, pData.karana_rem)}
                      </span>
                    </div>
                  </div>

                  {/* 6. Hora */}
                  <div className="astroclock-panchanga-item">
                    <div className="astroclock-item-label">Hora</div>
                    <div className="astroclock-item-value">{pData.hora}</div>
                    <div className="astroclock-item-meta">
                      Ends:{" "}
                      <span className="astroclock-item-end">
                        {formatPanchangaTime(pData.hora_end, pData.hora_end_ts, pData.hora_rem)}
                      </span>
                    </div>
                  </div>

                  {/* 7. Lagna */}
                  <div className="astroclock-panchanga-item">
                    <div className="astroclock-item-label">Lagna</div>
                    <div className="astroclock-item-value">{pData.lagna}</div>
                    <div className="astroclock-item-meta">
                      Ends:{" "}
                      <span className="astroclock-item-end">
                        {formatPanchangaTime(pData.lagna_end, pData.lagna_end_ts, pData.lagna_rem)}
                      </span>
                    </div>
                  </div>

                  {/* 8. Muhurtha */}
                  <div className="astroclock-panchanga-item">
                    <div className="astroclock-item-label">Muhurtha</div>
                    <div
                      className="astroclock-item-value"
                      style={{
                        color: pData.muhurtha_is_good ? "#16a34a" : "#dc2626",
                      }}
                    >
                      {pData.muhurtha}
                    </div>
                    <div className="astroclock-item-meta">
                      Ends:{" "}
                      <span className="astroclock-item-end">
                        {formatPanchangaTime(pData.muhurtha_end, pData.muhurtha_end_ts, pData.muhurtha_rem)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Location Selector */}
        <div className="astroclock-bottom-location-bar">
          <span className="astroclock-location-label">📍 Location:</span>
          <select
            value={selectedCity.key}
            onChange={(e) => {
              const c = allCities.find((item) => item.key === e.target.value);
              if (c) setSelectedCity(c);
            }}
            className="astroclock-bottom-city-select"
            aria-label="Select City Location"
          >
            {allCities.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name} ({c.latitude > 0 ? `${c.latitude.toFixed(2)}°N` : `${(-c.latitude).toFixed(2)}°S`}, {c.longitude > 0 ? `${c.longitude.toFixed(2)}°E` : `${(-c.longitude).toFixed(2)}°W`})
              </option>
            ))}
          </select>
        </div>
      </main>

      {/* Custom Time Modal */}
      {isCustomModalOpen && (
        <div
          className="astroclock-modal-overlay"
          onClick={() => setIsCustomModalOpen(false)}
        >
          <div
            className="astroclock-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              style={{
                margin: "0 0 16px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                color: "var(--jk-text-primary, #0f172a)",
              }}
            >
              <span>⏱ Custom Date & Time</span>
              <button
                onClick={() => setIsCustomModalOpen(false)}
                style={{
                  background: "transparent",
                  border: "none",
                  fontSize: "1.25rem",
                  cursor: "pointer",
                  color: "var(--jk-text-secondary, #64748b)",
                }}
              >
                ✕
              </button>
            </h3>

            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "0.85rem",
                    fontWeight: 700,
                    marginBottom: "4px",
                    color: "var(--jk-text-secondary, #64748b)",
                  }}
                >
                  📅 Date
                </label>
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    borderRadius: "10px",
                    border: "1px solid var(--jk-border, #cbd5e1)",
                    background: "var(--jk-bg-input, #f8fafc)",
                    color: "var(--jk-text-primary, #0f172a)",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "0.85rem",
                    fontWeight: 700,
                    marginBottom: "4px",
                    color: "var(--jk-text-secondary, #64748b)",
                  }}
                >
                  ⏰ Time
                </label>
                <input
                  type="time"
                  step="1"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    borderRadius: "10px",
                    border: "1px solid var(--jk-border, #cbd5e1)",
                    background: "var(--jk-bg-input, #f8fafc)",
                    color: "var(--jk-text-primary, #0f172a)",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "0.85rem",
                    fontWeight: 700,
                    marginBottom: "4px",
                    color: "var(--jk-text-secondary, #64748b)",
                  }}
                >
                  📍 Location
                </label>
                <select
                  value={selectedCity.key}
                  onChange={(e) => {
                    const c = allCities.find(
                      (item) => item.key === e.target.value
                    );
                    if (c) setSelectedCity(c);
                  }}
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    borderRadius: "10px",
                    border: "1px solid var(--jk-border, #cbd5e1)",
                    background: "var(--jk-bg-input, #f8fafc)",
                    color: "var(--jk-text-primary, #0f172a)",
                    boxSizing: "border-box",
                  }}
                >
                  {allCities.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  justifyContent: "flex-end",
                  marginTop: "8px",
                }}
              >
                <button
                  type="button"
                  onClick={() => setIsCustomModalOpen(false)}
                  style={{
                    padding: "9px 18px",
                    borderRadius: "10px",
                    border: "1px solid var(--jk-border, #cbd5e1)",
                    background: "transparent",
                    color: "var(--jk-text-primary, #0f172a)",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!customDate) return;
                    let tStr = customTime || "12:00:00";
                    if (tStr.length === 5) tStr += ":00";
                    const [y, m, d] = customDate.split("-").map(Number);
                    const [h, min, s] = tStr.split(":").map(Number);
                    const targetLocalMs = new Date(
                      y,
                      m - 1,
                      d,
                      h,
                      min,
                      s
                    ).getTime();
                    setFixedTimeMs(targetLocalMs);
                    setIsTimeTravel(true);
                    setIsCustomModalOpen(false);
                  }}
                  style={{
                    padding: "9px 22px",
                    borderRadius: "10px",
                    border: "none",
                    background: "#2563eb",
                    color: "#ffffff",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Apply Time
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
