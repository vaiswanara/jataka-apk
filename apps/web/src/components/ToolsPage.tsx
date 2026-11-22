import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Calculator, ChevronDown, Search } from "lucide-react";
import { getAllCities } from "../engine/cities";
import { todayIso } from "../lib/format";
import {
  clockToGhatiPhala, formatElapsedTime, formatGhatiClock, ghatiPhalaToClock, resolveGhatiSunrise, SECONDS_PER_GHATI, SECONDS_PER_PHALA,
} from "../lib/ghatiPhala";
import { readAppSettings } from "../lib/settings";
import { LongitudeTool, NakshatraPadaTool, TaraBalaTool, VimshottariBalanceTool } from "./AstrologyToolCalculators";
import ChartLearningTools from "./ChartLearningTools";
import CalendarLearningTools from "./CalendarLearningTools";
import MasaLearningTool from "./MasaLearningTool";
import { MASA_TITLES } from "../lib/masaTool";
import { PANCHANGA_TOPICS } from "../lib/panchangaLessons";
import { PANCHANGA_LEARNING_TITLE, PanchangaToolInputs } from "./PanchangaLearningTool";
import ToolCalculationResult, { type ToolResult } from "./ToolCalculationResult";
import VedhaTool from "./VedhaTool";
import "../styles/studentLearning.css";
import "../styles/tools.css";

const exampleDate = "2000-01-01";
const exampleSunrise = "06:00";
const exampleTime = "10:06";
type Direction = "to-clock" | "to-ghati";

function duration(elapsedSeconds: number) {
  const { time, seconds } = formatElapsedTime(elapsedSeconds);
  return seconds ? `${time} ${seconds}` : time;
}

function ToolPanel({ title, hidden, children }: { title: string; hidden: boolean; children: ReactNode }) {
  const [hasOpened, setHasOpened] = useState(false);
  return (
    <details className="student-learning-details tools-converter" hidden={hidden} onToggle={(event) => {
      if (event.currentTarget.open) setHasOpened(true);
    }}>
      <summary><span>{title}</span><ChevronDown size={20} aria-hidden="true" /></summary>
      {hasOpened && children}
    </details>
  );
}

const TOOL_CATEGORIES = [
  {
    id: "converters",
    title: "Time & Coordinates",
    tools: [
      { title: "Ghati-Phala Converter", keywords: "ఘటి ఫల విఫల", content: <GhatiPhalaConverter /> },
      { title: "Rashi-Longitude Converter", keywords: "రాశి డిగ్రీలు", content: <LongitudeTool /> },
      { title: "Nakshatra-Pada Finder", keywords: "నక్షత్ర పాదం", content: <NakshatraPadaTool /> },
    ],
  },
  {
    id: "panchanga",
    title: "Panchanga & Observance",
    tools: [
      {
        title: PANCHANGA_LEARNING_TITLE,
        keywords: `${PANCHANGA_TOPICS.map(({ label }) => label).join(" ")} పంచాంగం మాసం పక్షం తిథి వారం హోరా నక్షత్రం యోగం కరణం సూర్యోదయం సూర్యాస్తమయం బ్రహ్మ ముహూర్తం అభిజిత్ రాహు కాలం యమగండం గుళిక దుర్ముహూర్తం వర్జ్యం వర్జము పుష్కరాంశం లగ్న త్యాజ్యం పంచకం`,
        content: <PanchangaToolInputs />,
      },
      { title: MASA_TITLES.adhika, keywords: "Adhika Maasa అధిక మాసం అధిక మాసము", content: <MasaLearningTool kind="adhika" /> },
      { title: MASA_TITLES.kshaya, keywords: "Kshaya Maasa క్షయ మాసం క్షయ మాసము", content: <MasaLearningTool kind="kshaya" /> },
      { title: "Ekadashi Calculation and Observance", keywords: "ఏకాదశి Drik Surya Siddhanta", content: <CalendarLearningTools type="ekadashi" /> },
      { title: "Eclipse Calculation", keywords: "గ్రహణం సూర్య చంద్ర", content: <CalendarLearningTools type="eclipse" /> },
    ],
  },
  {
    id: "chart-analysis",
    title: "Chart Analysis",
    tools: [
      { title: "Divisional Charts", keywords: "వర్గ చక్రాలు నవాంశం Varga Navamsha", content: <ChartLearningTools topic="varga" /> },
      { title: "Graha Motion, Combustion and Avasthas", keywords: "retrogression speed వక్రగతి వేగం అస్తంగతం గ్రహ అవస్థలు", content: <ChartLearningTools topic="grahaState" /> },
      { title: "Shadbala", keywords: "Shad Bala Shad Bhala షడ్బలం", content: <ChartLearningTools topic="shadbala" /> },
      { title: "Ashtakavarga", keywords: "అష్టకవర్గం", content: <ChartLearningTools topic="ashtakavarga" /> },
      { title: "Kuja Dosham and Exceptions", keywords: "కుజ దోషం మినహాయింపులు", content: <ChartLearningTools topic="kuja" /> },
    ],
  },
  {
    id: "dasha-bala",
    title: "Dasha & Gochara",
    tools: [
      { title: "Vimshottari Dasha Balance", keywords: "వింశోత్తరి దశ", content: <VimshottariBalanceTool /> },
      { title: "Tara Bala", keywords: "తారాబలం తారా బలం", content: <TaraBalaTool /> },
      { title: "Vedha & Vama Vedha (Vipareeta Vedha)", keywords: "Veda Vama Veda వేధ వామ విపరీత", content: <VedhaTool /> },
    ],
  },
];

export default function ToolsPage() {
  const [search, setSearch] = useState("");
  const terms = search.normalize("NFC").toLowerCase().split(/[\s\p{P}]+/u).filter(Boolean);
  const categories = TOOL_CATEGORIES.map((category) => {
    const tools = category.tools.map((tool) => ({
      ...tool,
      visible: terms.every((term) => `${tool.title} ${tool.keywords}`.normalize("NFC").toLowerCase().includes(term)),
    }));
    return { ...category, tools, visible: tools.some((tool) => tool.visible) };
  });

  return (
    <main className="student-learning-page tools-page">
      <header className="student-learning-header">
        <div className="student-learning-header-icon"><Calculator size={28} aria-hidden="true" /></div>
        <h1>Tools</h1>
      </header>
      <label className="tools-search">
        <Search size={18} aria-hidden="true" />
        <input type="search" aria-label="Search tools" placeholder="Search tools or topics" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      {categories.some(({ visible }) => visible) ? (
        <nav className="tools-category-links" aria-label="Tool categories">
          {categories.filter(({ visible }) => visible).map(({ id, title }) => <a key={id} href={`#tools-${id}`}>{title}</a>)}
        </nav>
      ) : <p className="tools-no-results" role="status">No matching tools.</p>}
      {categories.map(({ id, title, tools, visible }) => (
        <section className="tools-category" id={`tools-${id}`} key={id} aria-labelledby={`tools-heading-${id}`} tabIndex={-1} hidden={!visible}>
          <h2 id={`tools-heading-${id}`}>{title}</h2>
          {tools.map((tool) => <ToolPanel key={tool.title} title={tool.title} hidden={!tool.visible}>{tool.content}</ToolPanel>)}
        </section>
      ))}
    </main>
  );
}

function GhatiPhalaConverter() {
  const [cities] = useState(getAllCities);
  const [cityKey, setCityKey] = useState(() => {
    const defaultCityKey = readAppSettings().defaultCityKey;
    return cities.find(({ key }) => key === defaultCityKey)?.key ?? cities[0].key;
  });
  const city = cities.find(({ key }) => key === cityKey) ?? cities[0];
  const [date, setDate] = useState(() => todayIso(city.timeZone));
  const [sunriseSource, setSunriseSource] = useState<"calculated" | "manual">("calculated");
  const [direction, setDirection] = useState<Direction>("to-clock");
  const [sunriseTime, setSunriseTime] = useState("");
  const [clockTime, setClockTime] = useState("");
  const [ghati, setGhati] = useState("");
  const [phala, setPhala] = useState("0");
  const [viphala, setViphala] = useState("");
  const [result, setResult] = useState<ToolResult>();
  const [error, setError] = useState("");
  const toClock = direction === "to-clock";
  const usePanchanga = sunriseSource === "calculated";
  const timeZone = usePanchanga ? city.timeZone : undefined;
  const { reference, sunriseError } = useMemo(() => {
    if (!date || (!usePanchanga && !sunriseTime)) return { reference: null, sunriseError: "" };
    try {
      const sunrise = resolveGhatiSunrise(date, usePanchanga ? city : sunriseTime, toClock ? undefined : clockTime);
      return {
        reference: {
          ...sunrise,
          display: formatGhatiClock(sunrise.epoch, timeZone),
          selectedDateDisplay: usePanchanga && sunrise.previousDay ? formatGhatiClock(sunrise.selectedDateSunrise, timeZone) : undefined,
        },
        sunriseError: "",
      };
    } catch (problem) {
      return { reference: null, sunriseError: problem instanceof Error ? problem.message : "Could not determine the sunrise reference." };
    }
  }, [clockTime, date, city, sunriseTime, timeZone, toClock, usePanchanga]);

  function clearResult() {
    setResult(undefined);
    setError("");
  }

  function selectDirection(next: Direction) {
    if (next === direction) return;
    setDirection(next);
    clearResult();
  }

  function loadExample() {
    setSunriseSource("manual");
    setDate(exampleDate);
    setSunriseTime(exampleSunrise);
    setClockTime(exampleTime);
    setGhati("10");
    setPhala("15");
    setViphala("");
    clearResult();
  }

  function convert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearResult();
    try {
      if (!reference) throw new Error(sunriseError || "Enter the date and sunrise information.");
      if (toClock) {
        const input = { ghati: Number(ghati), phala: Number(phala), viphala: Number(viphala) };
        const converted = ghatiPhalaToClock(reference.epoch, input);
        const clock = formatGhatiClock(converted.clock, timeZone);
        setResult({
          title: "Clock date and time",
          value: clock.time,
          detail: clock.seconds,
          steps: [
            { title: "Convert Ghati to clock time", calculation: `${input.ghati} × 24 min = ${duration(input.ghati * SECONDS_PER_GHATI)}` },
            { title: "Convert Phala to clock time", calculation: `${input.phala} × ${SECONDS_PER_PHALA} s = ${duration(input.phala * SECONDS_PER_PHALA)}` },
            ...(input.viphala ? [{
              title: "Convert Viphala to clock time",
              calculation: `(${input.viphala} ÷ 60) × ${SECONDS_PER_PHALA} s = ${duration(input.viphala / 60 * SECONDS_PER_PHALA)}`,
            }] : []),
            {
              title: "Add the total to sunrise",
              calculation: `${reference.display.time} ${reference.display.seconds} + ${duration(converted.elapsedSeconds)} = ${clock.time} ${clock.seconds}`.trim(),
            },
          ],
        });
      } else {
        const converted = clockToGhatiPhala(reference.epoch, `${date}T${clockTime}`, timeZone);
        const remainder = converted.elapsedSeconds % SECONDS_PER_GHATI;
        const remainingSeconds = remainder % SECONDS_PER_PHALA;
        const extra = converted.viphala ? ` ${converted.viphala} Viphala` : "";
        setResult({
          title: "Elapsed Ghati–Phala",
          value: `${converted.ghati} Ghati ${converted.phala} Phala${extra}`,
          steps: [
            {
              title: "Find the time elapsed since sunrise",
              calculation: `Clock time − sunrise = ${duration(converted.elapsedSeconds)}`,
              explanation: `Sunrise used: ${reference.display.time}${reference.display.seconds ? ` ${reference.display.seconds}` : ""}.`,
            },
            {
              title: "Count whole Ghati",
              calculation: `${duration(converted.elapsedSeconds)} ÷ 24 min → ${converted.ghati} Ghati, with ${duration(remainder)} left.`,
            },
            {
              title: "Count whole Phala",
              calculation: `${duration(remainder)} ÷ ${SECONDS_PER_PHALA} s → ${converted.phala} Phala${remainingSeconds ? `, with ${remainingSeconds} s left` : ""}.`,
            },
            ...(remainingSeconds ? [{
              title: "Convert the remainder to Viphala",
              calculation: `(${remainingSeconds} s ÷ ${SECONDS_PER_PHALA} s) × 60 = ${converted.viphala} Viphala`,
            }] : []),
          ],
        });
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not convert the entered time.");
    }
  }

  return (
    <div className="tools-converter-content">
      <p>1 Ghati = 60 Phala = 24 minutes. 1 Phala = 60 Viphala (24 seconds).</p>
      <div className="student-learning-modes" role="group" aria-label="Conversion direction">
        <button type="button" aria-pressed={toClock} onClick={() => selectDirection("to-clock")}>Ghati–Phala → Clock</button>
        <button type="button" aria-pressed={!toClock} onClick={() => selectDirection("to-ghati")}>Clock → Ghati–Phala</button>
      </div>
      <form className="tools-form" onSubmit={convert} onChange={clearResult}>
        <div className="tools-field-grid">
          <label>Date<input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
          {!toClock && (
            <label>Time<input type="time" required step="1" value={clockTime} onChange={(event) => setClockTime(event.target.value)} /></label>
          )}
        </div>
        <fieldset className="tools-sunrise-fields">
          <legend>Sunrise</legend>
          <div className="student-learning-modes" role="group" aria-label="Sunrise source">
            <button type="button" aria-pressed={usePanchanga} onClick={() => {
              setSunriseSource("calculated");
              clearResult();
            }}>Calculate by place</button>
            <button type="button" aria-pressed={!usePanchanga} onClick={() => {
              setSunriseSource("manual");
              clearResult();
            }}>Enter manually</button>
          </div>
          {usePanchanga ? (
            <label>
              Place
              <select value={cityKey} onChange={(event) => setCityKey(event.target.value)}>
                {cities.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
              </select>
            </label>
          ) : (
            <label>
              Sunrise time
              <input type="time" required step="1" value={sunriseTime} onChange={(event) => setSunriseTime(event.target.value)} />
            </label>
          )}
          <div aria-live="polite">
            {reference?.selectedDateDisplay && <p className="tools-hint">
              <strong>Sunrise on selected date:</strong>{" "}
              {reference.selectedDateDisplay.time} {reference.selectedDateDisplay.seconds}
            </p>}
            {reference?.display && <p className="tools-hint">
              <strong>{reference.previousDay ? "Previous day’s sunrise used:" : "Sunrise:"}</strong>{" "}
              {reference.display.time} {reference.display.seconds}
            </p>}
            {sunriseError && <p className="student-learning-source-error" role="alert">{sunriseError}</p>}
          </div>
        </fieldset>
        {toClock && (
          <div className="tools-field-grid">
            <label>Ghati<input type="number" required min="0" step="1" value={ghati} onChange={(event) => setGhati(event.target.value)} /></label>
            <label>Phala<input type="number" required min="0" max="59" step="1" value={phala} onChange={(event) => setPhala(event.target.value)} /></label>
            <label>Viphala (optional)<input type="number" min="0" max="59.5" step="0.5" value={viphala} onChange={(event) => setViphala(event.target.value)} /></label>
          </div>
        )}
        <p className="tools-hint">
          {usePanchanga ? `Times use ${city.name}'s local clock (${city.timeZone}).` : "Use the same fixed time zone for both times, such as IST."}
        </p>
        <div className="tools-actions">
          <button className="student-learning-apply" type="submit" disabled={Boolean(sunriseError)}>Convert</button>
          <button className="student-learning-detail-link" type="button" onClick={loadExample}>Use example</button>
        </div>
      </form>
      {error && <p className="student-learning-source-error" role="alert">{error}</p>}
      <ToolCalculationResult result={result} />
    </div>
  );
}
