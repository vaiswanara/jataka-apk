import { useEffect, useMemo, useRef, useState } from "react";
import {
  computeHouses,
  computePanchang,
  computePlanets,
  julianDay,
  type AyanamshaMode,
  type PlanetRow,
  type PanchangSnapshot,
} from "../engine/panchangam";
import { CITIES, cityByKey } from "../engine/cities";
import SettingsPage from "./SettingsPage";
import { readAppSettings, saveAppSettings, type AppSettings } from "../lib/settings";
import {
  formatClock,
  formatDms,
  localToUtc,
  nowLocal,
  rashiIndex,
} from "../lib/format";

const AYANAMSHA_MODE: AyanamshaMode = 1;
type ChartDisplayOptions = { showLongitudes: boolean; showD9: boolean };

function readChartDisplayOptions(): ChartDisplayOptions {
  try {
    const saved = JSON.parse(localStorage.getItem("ejataka-chart-options") ?? "null");
    return {
      showLongitudes: Boolean(saved?.showLongitudes),
      showD9: Boolean(saved?.showD9),
    };
  } catch {
    return { showLongitudes: false, showD9: false };
  }
}

const planetShortMap: Record<string, string> = {
  Sun: "Su",
  Moon: "Mo",
  Mars: "Ma",
  Mercury: "Me",
  Jupiter: "Ju",
  Venus: "Ve",
  Saturn: "Sa",
  Rahu: "Ra",
  Ketu: "Ke",
};

const MUHURTHA_NAMES = [
  { name: "Rudra", quality: "Bad" },
  { name: "Ahi", quality: "Bad" },
  { name: "Mitra", quality: "Good" },
  { name: "Pitru", quality: "Bad" },
  { name: "Vasu", quality: "Good" },
  { name: "Varaaha", quality: "Good" },
  { name: "Viswedeva", quality: "Good" },
  { name: "Vidhi", quality: "Auspicious" },
  { name: "Satamukhi", quality: "Good" },
  { name: "Puruhuta", quality: "Bad" },
  { name: "Vaahini", quality: "Bad" },
  { name: "Nakshatra", quality: "Bad" },
  { name: "Varuna", quality: "Good" },
  { name: "Aryamana", quality: "Auspicious" },
  { name: "Bhaga", quality: "Bad" },
  { name: "Gireesha", quality: "Bad" },
  { name: "Ajapaada", quality: "Bad" },
  { name: "Ahir-budha", quality: "Good" },
  { name: "Pushya", quality: "Good" },
  { name: "Ashwini", quality: "Good" },
  { name: "Yama", quality: "Bad" },
  { name: "Agni", quality: "Good" },
  { name: "Vidhaata", quality: "Good" },
  { name: "Kanda", quality: "Good" },
  { name: "Adithi", quality: "Good" },
  { name: "Jīva/Amrutha", quality: "Very Auspicious" },
  { name: "Vishnu", quality: "Good" },
  { name: "Dyumadgadyuti", quality: "Good" },
  { name: "Brahma", quality: "Very Auspicious" },
  { name: "Samudra", quality: "Good" },
] as const;

export default function MuhurthaView() {
  const [theme, setTheme] = useState<"dark" | "light">(() =>
    localStorage.getItem("ejataka-theme") === "light" ? "light" : "dark",
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("ejataka-theme", theme);
  }, [theme]);

  const [settings, setSettings] = useState<AppSettings>(readAppSettings);
  const [showSettings, setShowSettings] = useState(false);
  useEffect(() => saveAppSettings(settings), [settings]);

  const [cityKey, setCityKey] = useState(settings.defaultCityKey);
  const [chartOptions, setChartOptions] = useState<ChartDisplayOptions>(readChartDisplayOptions);
  const [showChartSettings, setShowChartSettings] = useState(false);
  const chartSettingsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    localStorage.setItem("ejataka-chart-options", JSON.stringify(chartOptions));
  }, [chartOptions]);
  useEffect(() => {
    if (!showChartSettings) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!chartSettingsRef.current?.contains(event.target as Node)) setShowChartSettings(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowChartSettings(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [showChartSettings]);
  const city = cityByKey(cityKey);
  const initial = nowLocal(city.timeZone);
  const [dateStr, setDateStr] = useState(initial.date);
  const [timeStr, setTimeStr] = useState(initial.time);

  const outcome = useMemo<
    | {
        panchang: PanchangSnapshot;
        planets: PlanetRow[];
        ascendant: number;
        jd: number;
        epochMs: number;
        error?: undefined;
      }
    | { error: string }
  >(() => {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!y || !m || !d) return { error: "Please select a valid date." };
    try {
      const panchang = computePanchang(
        y,
        m,
        d,
        city.latitude,
        city.longitude,
        city.altitude,
        AYANAMSHA_MODE,
      );
      const { hourUt, epochMs } = localToUtc(dateStr, timeStr, city.timeZone);
      const jd = julianDay(y, m, d, hourUt);
      const planets = computePlanets(jd, AYANAMSHA_MODE);
      const houses = computeHouses(jd, city.latitude, city.longitude, "P", AYANAMSHA_MODE);

      return {
        panchang,
        planets,
        ascendant: houses.ascendant,
        jd,
        epochMs,
      };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  }, [dateStr, timeStr, city]);

  const lagnaHouseLongitude = useMemo(() => {
    if (!("ascendant" in outcome) || !outcome.ascendant) return "—";
    const withinSign = ((outcome.ascendant % 30) + 30) % 30;
    return formatDms(withinSign);
  }, [outcome]);

  const lagnaTimes = useMemo(() => {
    if (!("ascendant" in outcome) || !outcome.ascendant) return "—";
    try {
      const span = findAscendantSignSpan(
        outcome.jd,
        outcome.epochMs,
        outcome.ascendant,
        city.latitude,
        city.longitude,
      );
      const midpoint = (span.startMs + span.endMs) / 2;
      const bestStart = midpoint - 30 * 60_000;
      const bestEnd = midpoint + 30 * 60_000;
      const timeFmt = new Intl.DateTimeFormat("en-GB", {
        timeZone: city.timeZone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      });
      return {
        span: `${timeFmt.format(new Date(span.startMs))} to ${timeFmt.format(new Date(span.endMs))}`,
        best: `${timeFmt.format(new Date(bestStart))} to ${timeFmt.format(new Date(bestEnd))}`,
      };
    } catch {
      return { span: "—", best: "—" };
    }
  }, [outcome, city]);

  const masa = useMemo(() => {
    if (!("panchang" in outcome)) return null;
    try {
      return calculateLunarMasa(outcome.panchang);
    } catch {
      return null;
    }
  }, [outcome]);

  const currentMuhurtha = useMemo(() => {
    if (!("panchang" in outcome)) return null;
    try {
      return getCurrentMuhurtha(outcome.panchang, outcome.epochMs, dateStr, city);
    } catch {
      return null;
    }
  }, [outcome, dateStr, city]);

  const panchaka = useMemo(() => {
    if (!("panchang" in outcome)) return null;
    return calculatePanchaka(outcome.planets, outcome.ascendant, outcome.panchang.vara);
  }, [outcome]);

  const masaAuspicious = masa
    ? settings.panchanga.masa.includes(masa.isAdhika ? "Adhika" : masa.month)
    : false;
  const tithiAuspicious = "panchang" in outcome && settings.panchanga.tithi.includes(outcome.panchang.tithi.index);
  const varaAuspicious = "panchang" in outcome && settings.panchanga.vara.includes(outcome.panchang.vara);
  const nakshatraAuspicious = "panchang" in outcome && settings.panchanga.nakshatra.includes(outcome.panchang.nakshatra.index);
  const yogaAuspicious = "panchang" in outcome && settings.panchanga.yoga.includes(outcome.panchang.yoga.index);
  const karanaAuspicious = "panchang" in outcome && settings.panchanga.karana.includes(outcome.panchang.karana.name);
  const venusCombust = "planets" in outcome && outcome.planets.some((planet) => planet.name === "Venus" && planet.isCombust);
  const jupiterCombust = "planets" in outcome && outcome.planets.some((planet) => planet.name === "Jupiter" && planet.isCombust);
  const combustionLabel = venusCombust && jupiterCombust
    ? "SK-GU Combst"
    : venusCombust
      ? "SK Combst"
      : jupiterCombust
        ? "Gu Combst"
        : "";

  if (showSettings) {
    return (
      <SettingsPage
        settings={settings}
        onChange={(nextSettings) => {
          if (nextSettings.defaultCityKey !== settings.defaultCityKey) {
            setCityKey(nextSettings.defaultCityKey);
          }
          setSettings(nextSettings);
        }}
        onBack={() => setShowSettings(false)}
      />
    );
  }

  return (
    <section className="panel muhurtha-shell">
      <div className="page-header">
        <div className="muhurtha-title">
          <span className="eyebrow">Astrology Dashboard</span>
          <h1>e-Muhurtha</h1>
        </div>
        <div className="muhurtha-header-controls" aria-label="Date, time, place, and appearance">
          <input aria-label="Date" type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} />
          <input aria-label="Time" type="time" value={timeStr} onChange={(e) => setTimeStr(e.target.value)} />
          <select aria-label="Place" value={cityKey} onChange={(e) => setCityKey(e.target.value)}>
            {CITIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            className="theme-toggle"
            type="button"
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            aria-pressed={theme === "light"}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>
          <button className="theme-toggle header-icon-button" type="button" aria-label="Open settings" title="Settings" onClick={() => setShowSettings(true)}>⚙</button>
        </div>
      </div>

      {"error" in outcome && outcome.error && <div className="error">⚠️ {outcome.error}</div>}

      {"panchang" in outcome && outcome.panchang && (
        <div className="muhurtha-layout">
          <div className="muhurtha-left-column">
            <div className="section-block">
              <h2>Panchang</h2>
              <div className="text-list">
                <div className={`data-row ${masa ? (masaAuspicious ? "panchanga-auspicious" : "panchanga-inauspicious") : ""}`}><span>Maasa</span><strong>{masa?.name ?? "—"}{masa && <PanchangaStatus auspicious={masaAuspicious} />}{combustionLabel && <span className="combustion-note">({combustionLabel})</span>}</strong></div>
                <div className={`data-row ${tithiAuspicious ? "panchanga-auspicious" : "panchanga-inauspicious"}`}><span>Tithi</span><div className="data-value"><strong>{outcome.panchang.tithi.index <= 15 ? "Shukla" : "Krishna"} {outcome.panchang.tithi.name}<PanchangaStatus auspicious={tithiAuspicious} /></strong><small>Ends {formatClock(outcome.panchang.tithi.end, city.timeZone)}</small></div></div>
                <div className={`data-row ${varaAuspicious ? "panchanga-auspicious" : "panchanga-inauspicious"}`}><span>Weekday</span><strong>{outcome.panchang.vara}<PanchangaStatus auspicious={varaAuspicious} /></strong></div>
                <div className={`data-row ${nakshatraAuspicious ? "panchanga-auspicious" : "panchanga-inauspicious"}`}><span>Nakshatra</span><div className="data-value"><strong>{outcome.panchang.nakshatra.name}<PanchangaStatus auspicious={nakshatraAuspicious} /></strong><small>Ends {formatClock(outcome.panchang.nakshatra.end, city.timeZone)}</small></div></div>
                <div className={`data-row ${yogaAuspicious ? "panchanga-auspicious" : "panchanga-inauspicious"}`}><span>Yoga</span><div className="data-value"><strong>{outcome.panchang.yoga.name}<PanchangaStatus auspicious={yogaAuspicious} /></strong><small>Ends {formatClock(outcome.panchang.yoga.end, city.timeZone)}</small></div></div>
                <div className={`data-row ${karanaAuspicious ? "panchanga-auspicious" : "panchanga-inauspicious"}`}><span>Karana</span><div className="data-value"><strong>{outcome.panchang.karana.name}<PanchangaStatus auspicious={karanaAuspicious} /></strong><small>Ends {formatClock(outcome.panchang.karana.end, city.timeZone)}</small></div></div>
                <div className="data-row"><span>Sunrise</span><strong>{formatClock(outcome.panchang.sunrise, city.timeZone)}</strong></div>
                <div className="data-row"><span>Sunset</span><strong>{formatClock(outcome.panchang.sunset, city.timeZone)}</strong></div>
              </div>
            </div>
          </div>

          <div className="muhurtha-middle-column">
            <div className="section-block info-panel">
              <h2>Lagna details</h2>
              <div className="text-list">
                <div className="data-row"><span>Lagna house longitude</span><strong>{lagnaHouseLongitude}</strong></div>
                <div className="data-row"><span>Lagna span</span><strong>{typeof lagnaTimes === "string" ? lagnaTimes : lagnaTimes.span}</strong></div>
                <div className="data-row"><span>Lagna (Best)</span><strong>{typeof lagnaTimes === "string" ? lagnaTimes : lagnaTimes.best}</strong></div>
                {currentMuhurtha && <div className={`data-row muhurtha-quality-${currentMuhurtha.qualityClass}`}><span>Muhurtha</span><div className="data-value"><strong>{currentMuhurtha.name} <small className="muhurtha-quality-label">({currentMuhurtha.quality})</small></strong><small>{formatClock(currentMuhurtha.start, city.timeZone)} to {formatClock(currentMuhurtha.end, city.timeZone)}</small></div></div>}
                {panchaka && <div className={`data-row muhurtha-quality-${panchaka.isRahita ? "good" : "bad"}`}><span>Panchaka</span><div className="data-value"><strong>{panchaka.name}</strong><small>{panchaka.isRahita ? "Auspicious" : "Inauspicious"} · remainder {panchaka.remainder}</small></div></div>}
              </div>
            </div>

            <div className="section-block">
              <h2>Muhurtha windows</h2>
              <div className="text-list compact-list">
                {outcome.panchang.muhurats.map((m) => (
                  <div key={m.name} className="data-row inline-row">
                    <span>{m.name}</span>
                    <strong>{formatClock(m.start, city.timeZone)}</strong>
                    <small>to {formatClock(m.end, city.timeZone)}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="muhurtha-right-column">
            <div className="chart-panel">
              <div className="chart-header">
                <span>{chartOptions.showD9 ? "D9 Chart" : "D1 Chart"}</span>
                <div className="chart-settings-anchor" ref={chartSettingsRef}>
                  <button
                    className="chart-settings-button"
                    type="button"
                    aria-label="D1 chart display settings"
                    aria-expanded={showChartSettings}
                    onClick={() => setShowChartSettings((open) => !open)}
                  >
                    ⚙
                  </button>
                  {showChartSettings && (
                    <div className="chart-settings-popover" role="group" aria-label="Chart display options">
                      <label><input type="checkbox" checked={chartOptions.showLongitudes} onChange={(event) => setChartOptions((current) => ({ ...current, showLongitudes: event.target.checked }))} />Planet Longitude</label>
                      <label><input type="checkbox" checked={chartOptions.showD9} onChange={(event) => setChartOptions((current) => ({ ...current, showD9: event.target.checked }))} />Display D9</label>
                    </div>
                  )}
                </div>
              </div>
              <SouthIndianChart
                planets={outcome.planets}
                ascendant={outcome.ascendant}
                division={chartOptions.showD9 ? 9 : 1}
                showLongitudes={chartOptions.showLongitudes}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

const LUNAR_MONTHS_BY_INGRESS = [
  "Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada",
  "Ashwayuja", "Kartika", "Margashira", "Pausha", "Magha", "Phalguna",
];

function getCurrentMuhurtha(
  panchang: PanchangSnapshot,
  selectedMs: number,
  dateStr: string,
  city: ReturnType<typeof cityByKey>,
) {
  let start: number;
  let end: number;
  let firstIndex: number;
  let weekdayAnchor: number;

  if (selectedMs < panchang.sunrise) {
    const previousDate = offsetIsoDate(dateStr, -1);
    const [year, month, day] = previousDate.split("-").map(Number);
    const previous = computePanchang(year, month, day, city.latitude, city.longitude, city.altitude, AYANAMSHA_MODE);
    start = previous.sunset;
    end = panchang.sunrise;
    firstIndex = 15;
    weekdayAnchor = previous.sunrise;
  } else if (selectedMs >= panchang.sunset) {
    const nextDate = offsetIsoDate(dateStr, 1);
    const [year, month, day] = nextDate.split("-").map(Number);
    const next = computePanchang(year, month, day, city.latitude, city.longitude, city.altitude, AYANAMSHA_MODE);
    start = panchang.sunset;
    end = next.sunrise;
    firstIndex = 15;
    weekdayAnchor = panchang.sunrise;
  } else {
    start = panchang.sunrise;
    end = panchang.sunset;
    firstIndex = 0;
    weekdayAnchor = panchang.sunrise;
  }

  if (!(end > start)) throw new Error("Invalid sunrise/sunset interval for Muhurtha calculation.");
  const slot = Math.min(14, Math.max(0, Math.floor(((selectedMs - start) / (end - start)) * 15)));
  const index = firstIndex + slot;
  const base = MUHURTHA_NAMES[index];
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: city.timeZone, weekday: "long" }).format(new Date(weekdayAnchor));
  const exception = (base.name === "Vidhi" && (weekday === "Monday" || weekday === "Friday"))
    || (base.name === "Aryamana" && weekday === "Sunday");
  const quality = exception ? "Not auspicious today" : base.quality;
  const qualityClass = exception || base.quality === "Bad"
    ? "bad"
    : base.quality === "Good"
      ? "good"
      : base.quality === "Auspicious"
        ? "auspicious"
        : "very-auspicious";
  const slotLength = (end - start) / 15;
  return {
    name: base.name,
    quality,
    qualityClass,
    start: start + slot * slotLength,
    end: start + (slot + 1) * slotLength,
  };
}

function calculatePanchaka(planets: PlanetRow[], ascendant: number, vara: string) {
  const sun = planets.find((planet) => planet.name === "Sun");
  const moon = planets.find((planet) => planet.name === "Moon");
  const weekdayNumbers: Record<string, number> = {
    Ravivara: 1,
    Somavara: 2,
    Mangalavara: 3,
    Budhavara: 4,
    Guruvara: 5,
    Shukravara: 6,
    Shanivara: 7,
  };
  const weekday = weekdayNumbers[vara];
  if (!sun || !moon || !weekday) return null;

  const elongation = ((moon.longitude - sun.longitude) % 360 + 360) % 360;
  const tithi = Math.floor(elongation / 12) + 1;
  const nakshatra = Math.floor(moon.longitude / (360 / 27)) + 1;
  const lagna = rashiIndex(ascendant) + 1;
  const remainder = (tithi + weekday + nakshatra + lagna) % 9;
  const doshaNames: Record<number, string> = {
    1: "Mrityu Panchaka",
    2: "Agni Panchaka",
    4: "Raja Panchaka",
    6: "Chora Panchaka",
    8: "Roga Panchaka",
  };
  return {
    name: doshaNames[remainder] ?? "Panchaka Rahita",
    remainder,
    isRahita: !doshaNames[remainder],
  };
}

function offsetIsoDate(dateStr: string, offset: number): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function calculateLunarMasa(panchang: PanchangSnapshot): { name: string; month: string; isAdhika: boolean } {
  const sunriseJd = panchang.sunrise / 86_400_000 + 2440587.5;
  const sun = panchang.planets.find((planet) => planet.name === "Sun");
  const moon = panchang.planets.find((planet) => planet.name === "Moon");
  if (!sun || !moon) throw new Error("Sun and Moon positions are required to determine Maasa.");
  const phase = ((moon.longitude - sun.longitude) % 360 + 360) % 360;
  const previousNewMoon = findNewMoonJd(sunriseJd, phase, true);
  const nextNewMoon = findNewMoonJd(sunriseJd, phase, false);
  const solarSignAt = (jd: number) => {
    const sunPosition = computePlanets(jd, AYANAMSHA_MODE).find((planet) => planet.name === "Sun");
    if (!sunPosition) throw new Error("Sun position unavailable.");
    return Math.floor((((sunPosition.longitude % 360) + 360) % 360) / 30);
  };
  const previousSign = solarSignAt(previousNewMoon);
  const nextSign = solarSignAt(nextNewMoon);
  const isAdhika = previousSign === nextSign;
  const monthIndex = isAdhika ? (nextSign + 1) % 12 : nextSign;
  const month = LUNAR_MONTHS_BY_INGRESS[monthIndex];
  return { name: isAdhika ? `Adhika ${month}` : month, month, isAdhika };
}

function PanchangaStatus({ auspicious }: { auspicious: boolean }) {
  const label = auspicious ? "Auspicious" : "Inauspicious";
  return <span className={`panchanga-mark ${auspicious ? "" : "inauspicious"}`} role="img" aria-label={label} title={label}>{auspicious ? "✓" : "✕"}</span>;
}

function findNewMoonJd(anchorJd: number, anchorPhase: number, previous: boolean): number {
  const synodicRate = 360 / 29.530588853;
  const target = previous ? 0 : 360;
  const estimatedOffset = previous ? -anchorPhase / synodicRate : (360 - anchorPhase) / synodicRate;
  const samples = Array.from({ length: 17 }, (_, index) => {
    const offset = estimatedOffset - 2 + index * 0.25;
    const jd = anchorJd + offset;
    const planets = offset === 0 ? null : computePlanets(jd, AYANAMSHA_MODE);
    const rawPhase = planets
      ? ((planets.find((planet) => planet.name === "Moon")!.longitude - planets.find((planet) => planet.name === "Sun")!.longitude) % 360 + 360) % 360
      : anchorPhase;
    const expectedPhase = anchorPhase + offset * synodicRate;
    const unwrappedPhase = rawPhase + 360 * Math.round((expectedPhase - rawPhase) / 360);
    return { jd, phase: unwrappedPhase };
  });
  const bracket = samples.findIndex((sample, index) =>
    index < samples.length - 1 && sample.phase <= target && samples[index + 1].phase >= target,
  );
  if (bracket < 0) throw new Error("Could not locate a new moon around the selected date.");

  let low = samples[bracket].jd;
  let high = samples[bracket + 1].jd;
  for (let iteration = 0; iteration < 26; iteration++) {
    const middle = (low + high) / 2;
    const planets = computePlanets(middle, AYANAMSHA_MODE);
    const moonLongitude = planets.find((planet) => planet.name === "Moon")!.longitude;
    const sunLongitude = planets.find((planet) => planet.name === "Sun")!.longitude;
    const rawPhase = ((moonLongitude - sunLongitude) % 360 + 360) % 360;
    const phase = rawPhase + 360 * Math.round((target - rawPhase) / 360);
    if (phase < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

function findAscendantSignSpan(
  jd: number,
  epochMs: number,
  ascendant: number,
  latitude: number,
  longitude: number,
): { startMs: number; endMs: number } {
  const stepMinutes = 10;
  const rangeMinutes = 360;
  const sampleCount = (rangeMinutes * 2) / stepMinutes;
  const center = sampleCount / 2;
  const offsets = Array.from(
    { length: sampleCount + 1 },
    (_, index) => (index - center) * stepMinutes,
  );
  const raw = offsets.map((offset) =>
    offset === 0
      ? ascendant
      : computeHouses(jd + offset / 1440, latitude, longitude, "P", AYANAMSHA_MODE).ascendant,
  );
  const signedDelta = (delta: number) => ((delta + 540) % 360) - 180;
  const unwrapped = new Array<number>(raw.length);
  unwrapped[center] = ((ascendant % 360) + 360) % 360;

  for (let index = center + 1; index < raw.length; index++) {
    unwrapped[index] = unwrapped[index - 1] + signedDelta(raw[index] - raw[index - 1]);
  }
  for (let index = center - 1; index >= 0; index--) {
    unwrapped[index] = unwrapped[index + 1] - signedDelta(raw[index + 1] - raw[index]);
  }

  const startBoundary = Math.floor(unwrapped[center] / 30) * 30;
  const endBoundary = startBoundary + 30;
  const refine = (target: number) => {
    let bracket = -1;
    for (let index = 0; index < unwrapped.length - 1; index++) {
      if (unwrapped[index] <= target && unwrapped[index + 1] >= target) {
        bracket = index;
        break;
      }
    }
    if (bracket < 0) throw new Error("Could not find a Lagna sign boundary.");

    let low = offsets[bracket];
    let high = offsets[bracket + 1];
    let lowValue = unwrapped[bracket];
    let highValue = unwrapped[bracket + 1];
    for (let iteration = 0; iteration < 24; iteration++) {
      const middle = (low + high) / 2;
      const expected = lowValue + ((highValue - lowValue) * (middle - low)) / (high - low);
      const value = computeHouses(
        jd + middle / 1440,
        latitude,
        longitude,
        "P",
        AYANAMSHA_MODE,
      ).ascendant;
      const lifted = value + 360 * Math.round((expected - value) / 360);
      if (lifted < target) {
        low = middle;
        lowValue = lifted;
      } else {
        high = middle;
        highValue = lifted;
      }
    }
    return epochMs + ((low + high) / 2) * 60_000;
  };

  return { startMs: refine(startBoundary), endMs: refine(endBoundary) };
}

const GRID_MAP: Record<number, { row: number; col: number }> = {
  11: { row: 1, col: 1 },
  0: { row: 1, col: 2 },
  1: { row: 1, col: 3 },
  2: { row: 1, col: 4 },
  3: { row: 2, col: 4 },
  4: { row: 3, col: 4 },
  5: { row: 4, col: 4 },
  6: { row: 4, col: 3 },
  7: { row: 4, col: 2 },
  8: { row: 4, col: 1 },
  9: { row: 3, col: 1 },
  10: { row: 2, col: 1 },
};

function SouthIndianChart({ planets, ascendant, division = 1, showLongitudes = false }: { planets: PlanetRow[]; ascendant: number; division?: 1 | 9; showLongitudes?: boolean }) {
  const chartLongitude = division === 9 ? navamsaLongitude : (longitude: number) => longitude;
  const ascRashi = rashiIndex(chartLongitude(ascendant));
  const rashiMap: Record<number, { label: string; retrograde?: boolean; combust?: boolean; degree?: number }[]> = {};
  for (let i = 0; i < 12; i++) rashiMap[i] = [];
  rashiMap[ascRashi].push({
    label: "Asc",
    degree: Math.floor(chartLongitude(ascendant) % 30),
  });
  for (const p of planets) {
    const short = planetShortMap[p.name] ?? p.name.slice(0, 2).toUpperCase();
    const isNode = p.name === "Rahu" || p.name === "Ketu";
    rashiMap[rashiIndex(chartLongitude(p.longitude))].push({
      label: short,
      retrograde: !isNode && p.isRetrograde,
      combust: !isNode && p.isCombust,
      degree: Math.floor(chartLongitude(p.longitude) % 30),
    });
  }

  return (
    <div className="chart-grid">
      {Object.entries(GRID_MAP).map(([rStr, pos]) => {
        const rIdx = Number(rStr);
        const isAsc = rIdx === ascRashi;
        const items = rashiMap[rIdx] || [];
        return (
          <div
            key={rIdx}
            className={`chart-cell ${isAsc ? "cell-asc" : ""}`}
            style={{ gridRow: pos.row, gridColumn: pos.col }}
          >
              <div className="chart-symbols" data-count={items.length} data-longitudes={showLongitudes}>
              {items.map((item, index) => (
                <span
                  className="chart-symbol"
                  key={`${item.label}-${index}`}
                  aria-label={`${item.label}${item.retrograde ? ", retrograde" : ""}${item.combust ? ", combust" : ""}`}
                  title={`${item.label}${item.retrograde ? " · Retrograde" : ""}${item.combust ? " · Combust" : ""}`}
                >
                  {item.label}{item.retrograde && <sup>R</sup>}{item.combust && <sub>C</sub>}{showLongitudes && item.degree !== undefined && <small className="chart-degree">{item.degree}°</small>}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function navamsaLongitude(longitude: number): number {
  const normalized = ((longitude % 360) + 360) % 360;
  const sign = Math.floor(normalized / 30);
  const withinSign = normalized % 30;
  const partSize = 30 / 9;
  const part = Math.floor(withinSign / partSize);
  const navamsaSign = (sign * 9 + part) % 12;
  const withinNavamsa = (withinSign - part * partSize) * 9;
  return navamsaSign * 30 + withinNavamsa;
}
