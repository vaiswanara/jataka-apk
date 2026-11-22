import { useState, type FormEvent } from "react";
import { cityByKey, getAllCities, type City } from "../engine/cities";
import { AYANAMSHAS } from "../engine/panchangam";
import { todayIso } from "../lib/format";
import { calculateMasaLesson, type MasaCheck } from "../lib/masaTool";
import { readAppSettings } from "../lib/settings";
import ToolCalculationResult, { type ToolResult } from "./ToolCalculationResult";

const EXAMPLES = {
  adhika: { date: "2026-05-25", label: "Use Adhika Jyeshtha example" },
  kshaya: { date: "1983-01-20", label: "Use Kshaya Magha example" },
};

export default function MasaLearningTool({ kind }: { kind: MasaCheck }) {
  const [settings] = useState(readAppSettings);
  const [cities] = useState(getAllCities);
  const [cityKey, setCityKey] = useState(() => cityByKey(settings.defaultCityKey).key);
  const city = cities.find(({ key }) => key === cityKey) ?? cities[0];
  const [date, setDate] = useState(() => todayIso(city.timeZone));
  const [ayanamsha, setAyanamsha] = useState(settings.ayanamsha);
  const [result, setResult] = useState<ToolResult>();
  const [error, setError] = useState("");
  const example = EXAMPLES[kind];

  function calculate(selectedDate: string, place: City, siderealMode: typeof ayanamsha) {
    setError("");
    setResult(undefined);
    try {
      setResult(calculateMasaLesson(kind, selectedDate, place, siderealMode));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not determine the lunar month.");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    calculate(date, city, ayanamsha);
  }

  function loadExample() {
    const bengaluru = cityByKey("bengaluru");
    setDate(example.date);
    setCityKey(bengaluru.key);
    setAyanamsha(1);
    calculate(example.date, bengaluru, 1);
  }

  return (
    <div className="tools-converter-content">
      <form className="tools-form" onSubmit={submit} onChange={() => {
        setAyanamsha(settings.ayanamsha);
        setError("");
        setResult(undefined);
      }}>
        <div className="tools-field-grid">
          <label>Date<input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
          <label>
            Place
            <select value={city.key} onChange={(event) => setCityKey(event.target.value)}>
              {cities.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
        </div>
        <p className="tools-hint">Amanta calendar · {AYANAMSHAS.find(({ value }) => value === ayanamsha)?.label}</p>
        <div className="tools-actions">
          <button className="student-learning-apply" type="submit">Calculate</button>
          <button className="student-learning-detail-link" type="button" onClick={loadExample}>{example.label}</button>
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
      <ToolCalculationResult result={result} />
    </div>
  );
}
