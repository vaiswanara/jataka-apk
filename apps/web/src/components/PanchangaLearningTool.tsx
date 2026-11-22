import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { getAllCities } from "../engine/cities";
import { nowLocal } from "../lib/format";
import { buildPanchangaLesson, PANCHANGA_TOPIC_GROUPS, PANCHANGA_TOPICS, type PanchangaLessonContext } from "../lib/panchangaLessons";
import { calculatePanchangaDay } from "../lib/panchangaMath";
import { readAppSettings } from "../lib/settings";
import ToolCalculationResult from "./ToolCalculationResult";
import "../styles/tools.css";

export const PANCHANGA_LEARNING_TITLE = "How Panchanga Is Calculated";

function PanchangaLessonContents({ context, groupTopics = false }: { context: PanchangaLessonContext; groupTopics?: boolean }) {
  const [topic, setTopic] = useState<(typeof PANCHANGA_TOPICS)[number]["id"]>("masa");
  let result;
  let error;
  try {
    result = buildPanchangaLesson(topic, context);
  } catch (problem) {
    error = problem instanceof Error ? problem.message : "This calculation could not be explained for the selected values.";
  }

  return (
    <>
      <div className="tools-form">
        <label>
          Panchanga topic
          <select value={topic} onChange={(event) => {
            const selected = PANCHANGA_TOPICS.find(({ id }) => id === event.target.value);
            if (selected) setTopic(selected.id);
          }}>
            {groupTopics ? PANCHANGA_TOPIC_GROUPS.map(({ label, topics }) => (
              <optgroup key={label} label={label}>
                {topics.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </optgroup>
            )) : PANCHANGA_TOPICS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="status">{error}</p>}
      <ToolCalculationResult result={result} />
    </>
  );
}

export function PanchangaToolInputs() {
  const [settings] = useState(readAppSettings);
  const [cities] = useState(getAllCities);
  const [cityKey, setCityKey] = useState(settings.defaultCityKey);
  const city = cities.find(({ key }) => key === cityKey) ?? cities[0];
  const [local, setLocal] = useState(() => nowLocal(city.timeZone));
  const { date, time } = local;
  const { context, message } = useMemo(() => {
    if (!date || !time) return { message: "Enter a date and time to see the calculation steps." };
    try {
      return { context: calculatePanchangaDay(date, time, city, settings.ayanamsha || 1) };
    } catch (problem) {
      return { message: problem instanceof Error ? problem.message : "Could not calculate Panchanga for these inputs." };
    }
  }, [date, time, city, settings.ayanamsha]);

  return (
    <div className="tools-converter-content">
      <div className="tools-form">
        <div className="tools-field-grid">
          <label>Date<input type="date" value={date} onChange={(event) => setLocal({ date: event.target.value, time })} /></label>
          <label>Time<input type="time" value={time} onChange={(event) => setLocal({ date, time: event.target.value })} /></label>
          <label>
            Place
            <select value={city.key} onChange={(event) => setCityKey(event.target.value)}>
              {cities.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
        </div>
        <p className="tools-hint">Time is local to the selected place ({city.timeZone}).</p>
      </div>
      {message && <p role="status">{message}</p>}
      {context && <PanchangaLessonContents context={context} groupTopics />}
    </div>
  );
}

export default function PanchangaLearningTool({ context }: { context: PanchangaLessonContext }) {
  const [hasOpened, setHasOpened] = useState(false);
  return (
    <details className="panchanga-learning-tool tools-converter tools-page" onToggle={(event) => {
      if (event.currentTarget.open) setHasOpened(true);
    }}>
      <summary><span>{PANCHANGA_LEARNING_TITLE}</span><ChevronDown size={20} aria-hidden="true" /></summary>
      {hasOpened && (
        <div className="tools-converter-content">
          <p>Uses the date, time and place shown above. Each lesson states whether it uses sunrise or the selected clock time.</p>
          <PanchangaLessonContents context={context} />
        </div>
      )}
    </details>
  );
}
