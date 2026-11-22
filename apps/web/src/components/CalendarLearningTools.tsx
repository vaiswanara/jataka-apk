import { useState, type FormEvent } from "react";
import { cityByKey, getAllCities, type City } from "../engine/cities";
import { toJulianDay, wrapDegrees } from "../lib/calendarToolMath";
import { calculateEkadashi, siddhantaPositions } from "../lib/ekadashiTool";
import { todayIso } from "../lib/format";
import type { calculateLocalEclipses } from "../lib/localEclipses";
import { TITHI_NAMES } from "../lib/panchangaMath";
import { readAppSettings } from "../lib/settings";
import { useCalculationWorker } from "../lib/useCalculationWorker";
import ToolCalculationResult from "./ToolCalculationResult";

type CalendarResult =
  | { type: "eclipse"; result: ReturnType<typeof calculateLocalEclipses>; city: City }
  | { type: "ekadashi"; result: ReturnType<typeof calculateEkadashi>; city: City };
type EkadashiComparison = ReturnType<typeof calculateEkadashi>;

const angle = (degrees: number) => `${degrees.toFixed(3)}°`;
const clockFor = (city: City) => {
  const format = new Intl.DateTimeFormat("en-IN", {
    timeZone: city.timeZone, day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });
  return (ms: number) => format.format(ms);
};

export default function CalendarLearningTools({ type }: { type: CalendarResult["type"] }) {
  const [cities] = useState(getAllCities);
  const [cityKey, setCityKey] = useState(() => cityByKey(readAppSettings().defaultCityKey).key);
  const city = cities.find(({ key }) => key === cityKey) ?? cities[0];
  const [date, setDate] = useState(() => todayIso(city.timeZone));
  const [calculation, setCalculation] = useState<CalendarResult>();
  const [error, setError] = useState("");
  const [findingEclipses, setFindingEclipses] = useState(false);
  const worker = useCalculationWorker();

  function clearResult() {
    worker.cancel();
    setFindingEclipses(false);
    setCalculation(undefined);
    setError("");
  }

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearResult();
    try {
      if (date < "2000-01-01" || date > "2099-12-31") throw new Error("Choose a date from 2000 to 2099.");
      if (type === "eclipse") {
        setFindingEclipses(true);
        worker.start({ type: "eclipse", date, city }, {
          onResult: (reply) => {
            if (reply.type === "eclipse") setCalculation({ city, type, result: reply.result });
            setFindingEclipses(false);
          },
          onError: (message) => {
            setError(message);
            setFindingEclipses(false);
          },
        });
      } else setCalculation({ city, type, result: calculateEkadashi(date, city) });
    } catch (problem) {
      setCalculation(undefined);
      setError(problem instanceof Error ? problem.message : "Could not calculate for the selected date and place.");
    }
  }

  return (
    <div className="tools-converter-content">
      <form className="tools-form" onSubmit={calculate}>
        <div className="tools-field-grid">
          <label>
            Start date
            <input type="date" required min="2000-01-01" max="2099-12-31" value={date} onChange={(event) => {
              setDate(event.target.value);
              clearResult();
            }} />
          </label>
          <label>
            Place
            <select value={city.key} onChange={(event) => {
              setCityKey(event.target.value);
              clearResult();
            }}>
              {cities.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
        </div>
        <div className="tools-actions">
          <button className="student-learning-apply" type="submit" disabled={findingEclipses}>
            {type === "eclipse" ? "Find visible eclipses" : "Compare Ekadashi calculations"}
          </button>
          {findingEclipses && <button className="student-learning-apply" type="button" onClick={clearResult}>Cancel search</button>}
        </div>
        {findingEclipses && <p role="status">Searching for visible eclipses…</p>}
        {error && <p role="alert">{error}</p>}
      </form>
      {calculation?.type === "eclipse" && <EclipseResults {...calculation} />}
      {calculation?.type === "ekadashi" && <EkadashiResults {...calculation} />}
    </div>
  );
}

function EclipseResults({ result, city }: Extract<CalendarResult, { type: "eclipse" }>) {
  const clock = clockFor(city);
  const events = [
    ...result.solar.map((item) => ({ ...item, body: "Solar" })),
    ...result.lunar.map((item) => ({ ...item, body: "Lunar" })),
  ].sort((a, b) => a.visible[0][0] - b.visible[0][0]);
  return (
    <>
      <p role="status">{city.name} · {city.timeZone}. Showing {events.length} locally visible {events.length === 1 ? "eclipse" : "eclipses"} through {clock(result.end)}.</p>
      <p>Times are geometric estimates from Swiss Ephemeris positions. Local visibility uses an unobstructed horizon and standard refraction.</p>
      {events.map(({ kind, body, peak, peakVisible, contacts, visible }) => (
        <ToolCalculationResult key={`${body}-${peak}`} result={{
          title: `${kind} ${body.toLowerCase()} eclipse · ${city.name}`,
          value: visible.map(([start, end]) => `${clock(start)} → ${clock(end)}`).join("  ·  "),
          detail: "Visible interval",
          steps: [
            { title: "Find the alignment", calculation: body === "Solar" ? "New Moon → compare apparent solar and lunar discs from this location." : "Full Moon → compare the Moon’s path with Earth’s penumbra and umbra." },
            { title: body === "Solar" ? "Local closest alignment" : "Greatest lunar eclipse",
              calculation: `${clock(peak)} · ${peakVisible ? "above horizon" : "below horizon"}` },
            ...contacts.map(({ label, time, visible }) => ({ title: label, calculation: `${clock(time)} · ${visible ? "above horizon" : "below horizon"}` })),
            { title: "Apply the local horizon", calculation: `Keep the portions above the ${city.name} horizon.`, explanation: "If the Sun or Moon rises or sets during the eclipse, the visible interval is shorter than the contact interval." },
          ],
        }} />
      ))}
    </>
  );
}

function EkadashiResults({ result, city }: Extract<CalendarResult, { type: "ekadashi" }>) {
  const clock = clockFor(city);
  const methods = [
    { title: "Drik Siddhanta", model: result.drik },
    { title: "Surya Siddhanta · Burgess-based model", model: result.siddhanta },
  ];
  const sample = siddhantaPositions(toJulianDay(result.siddhanta.sample));
  const tithiName = (index: number) => TITHI_NAMES[index - 1];

  function timing(model: EkadashiComparison["drik"]) {
    return {
      smarta: model.smarta?.date ?? "Review this calendar case",
      bhagavata: model.bhagavata ? `${model.bhagavata.date}${model.deferred ? " (deferred to Dwadashi)" : ""}` : "Review this calendar case",
    };
  }
  return (
    <>
      <p role="status">{result.paksha} Paksha · {city.name} · {city.timeZone}. Both columns use the same local Drik sunrise so the comparison isolates how the tithi is calculated.</p>
      <div className="tools-table-scroll">
        <table className="tools-comparison">
          <caption>Ekadashi comparison</caption>
          <thead><tr><th scope="col">Calculation</th>{methods.map(({ title }) => <th key={title} scope="col">{title}</th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">Ekadashi begins</th>{methods.map(({ title, model }) => <td key={title}>{clock(model.start)}</td>)}</tr>
            <tr><th scope="row">Dwadashi begins</th>{methods.map(({ title, model }) => <td key={title}>{clock(model.end)}</td>)}</tr>
            <tr><th scope="row">Smarta sunrise candidate</th>{methods.map(({ title, model }) => <td key={title}>{timing(model).smarta}</td>)}</tr>
            <tr><th scope="row">Bhagavata Arunodaya candidate</th>{methods.map(({ title, model }) => <td key={title}>{timing(model).bhagavata}</td>)}</tr>
            <tr><th scope="row">Hari Vasara ends</th>{methods.map(({ title, model }) => <td key={title}>{clock(model.hariVasaraEnd)}</td>)}</tr>
          </tbody>
        </table>
      </div>
      {methods.map(({ title, model }) => <ToolCalculationResult key={title} result={{
        title, value: `${clock(model.start)} → ${clock(model.end)}`,
        steps: [
          { title: "Compute solar and lunar longitudes", calculation: `${clock(model.sample)}: Sun ${angle(model.positions.sun)} · Moon ${angle(model.positions.moon)}`,
            explanation: model === result.drik ? "Read the positions from Swiss Ephemeris." :
              `From mean positions (Sun ${angle(sample.sunMean)}, Moon ${angle(sample.moonMean)}), apply the manda corrections (${angle(sample.solar.correction)}, ${angle(sample.lunar.correction)}). Uses continuous trigonometry for the chapter II sine-table calculation.` },
          { title: "Subtract the Sun’s longitude from the Moon’s longitude", calculation: `Reduce to 0°–360°: ${angle(wrapDegrees(model.positions.moon - model.positions.sun))}. Ekadashi spans ${angle(result.angle)}–${angle(result.angle + 12)}.`,
            explanation: "Search for the two 12° tithi boundaries to find the exact start and end within this model." },
          ...model.days.slice(0, 3).map((day) => ({ title: `Check Arunodaya and sunrise on ${day.date}`,
            calculation: `${clock(day.arunodaya)} · ${tithiName(day.arunodayaTithi)} → ${clock(day.sunrise)} · ${tithiName(day.sunriseTithi)}`,
            explanation: "Arunodaya in this rule is 96 minutes before local sunrise." })),
          { title: "Find the end of Hari Vasara", calculation: `Dwadashi: ${clock(model.end)} → ${clock(model.dvadashiEnd)}. First quarter ends at ${clock(model.hariVasaraEnd)}.` },
        ],
      }} />)}
      <h3>Ekadashi observance rules</h3>
      <ul>
        <li>For the basic Smarta check, look for Ekadashi at local sunrise.</li>
        <li>For the Bhagavata check taught here, Dashami must already have ended at Arunodaya. If the sunrise has Ekadashi but Arunodaya still has Dashami, check the next day’s Dwadashi.</li>
        <li>For Parana, check the day after the fast and allow Hari Vasara, the first quarter of Dwadashi, to finish. Confirm the complete Parana window and exceptional cases with your tradition’s calendar.</li>
      </ul>
      <p>The Surya Siddhanta model supplies the tithi. The observance rules come from Panchanga and Vrata practice. The dates above are teaching candidates for the basic rules.</p>
      <p><a href="https://classicalastrologer.com/wp-content/uploads/2018/04/surya_siddhanta_english.pdf">Surya Siddhanta (Burgess), chapters I–II and Appendix</a></p>
      <p><a href="https://cdn.umath.in/panchanga-2026-2027/pdf/washington_2026_2027.pdf">Uttaradi Math Panchanga · Ekadashi observance</a></p>
      <p><a href="https://www.drikpanchang.com/faq/ekadashi/about-ekadashi-timings.html">Drik Panchang · Parana and Hari Vasara</a></p>
    </>
  );
}
