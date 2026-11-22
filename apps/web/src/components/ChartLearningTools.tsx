import { useMemo, useState } from "react";
import { cityByKey, getAllCities } from "../engine/cities";
import { ashtakavargaLesson, grahaStateLesson, kujaLesson, shadbalaLesson, vargaLesson } from "../lib/chartToolLessons";
import { birthUtcOffsetHours } from "../lib/format";
import { calculateJataka, computeDivisionalChart, DIVISIONAL_CHARTS, SHORT_RASHI_NAMES, type JatakaCalculationResult } from "../lib/jataka";
import { readBirthProfiles } from "../lib/profiles";
import { readAppSettings } from "../lib/settings";
import { calculateProfileLearningChart } from "../lib/studentLearningChart";
import SouthIndianKundali from "./SouthIndianKundali";
import ToolCalculationResult from "./ToolCalculationResult";

type Topic = "varga" | "shadbala" | "ashtakavarga" | "kuja" | "grahaState";
const EXAMPLE = { date: "2000-01-01", time: "10:30", cityKey: "bengaluru" };

export default function ChartLearningTools({ topic }: { topic: Topic }) {
  const [{ ayanamsha, defaultCityKey }] = useState(readAppSettings);
  const [cities] = useState(getAllCities);
  const [profiles] = useState(readBirthProfiles);
  const [source, setSource] = useState("example");
  const [date, setDate] = useState(EXAMPLE.date);
  const [time, setTime] = useState(EXAMPLE.time);
  const [cityKey, setCityKey] = useState(() => cityByKey(defaultCityKey).key);
  const manual = source === "manual";
  const profile = profiles.find(({ id }) => source === `profile:${id}`);
  const birthDate = manual ? date : EXAMPLE.date;
  const birthTime = manual ? time : EXAMPLE.time;
  const placeKey = manual ? cityKey : EXAMPLE.cityKey;
  const { chart, message } = useMemo(() => {
    try {
      if (profile) return { chart: calculateProfileLearningChart(profile, ayanamsha).chart };
      if (!birthDate || !birthTime) return { message: "Enter a birth date and time to calculate a chart." };
      const city = cityByKey(placeKey);
      const tzOffsetHours = birthUtcOffsetHours(birthDate, birthTime, city.timeZone);
      const [year, month, day] = birthDate.split("-").map(Number);
      const [hour, minute, second = 0] = birthTime.split(":").map(Number);
      return { chart: calculateJataka({ year, month, day, hour, minute, second, tzOffsetHours, latitude: city.latitude, longitude: city.longitude, ayanamsha }) };
    } catch (problem) {
      return { message: problem instanceof Error ? problem.message : "Could not calculate this chart." };
    }
  }, [profile, birthDate, birthTime, placeKey, ayanamsha]);

  return (
    <div className="tools-converter-content">
      <div className="tools-form">
        <label>
          Chart source
          <select value={source} onChange={(event) => setSource(event.target.value)}>
            <option value="example">Fictional practice chart</option>
            <option value="manual">Enter birth details</option>
            {profiles.length > 0 && <optgroup label="Saved profiles">
              {profiles.map(({ id, name }) => <option key={id} value={`profile:${id}`}>{name}</option>)}
            </optgroup>}
          </select>
        </label>
        {source === "example" && <p className="tools-hint">1 Jan 2000, 10:30 am · Bengaluru</p>}
        {manual && (
          <div className="tools-field-grid">
            <label>Birth date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
            <label>Local birth time<input type="time" step="1" value={time} onChange={(event) => setTime(event.target.value)} /></label>
            <label>
              Birth place
              <select value={cityKey} onChange={(event) => setCityKey(event.target.value)}>
                {cities.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
              </select>
            </label>
          </div>
        )}
      </div>
      {message && <p role="status">{message}</p>}
      {chart && <ChartLessonContents chart={chart} topic={topic} />}
    </div>
  );
}

function ChartLessonContents({ chart, topic }: { chart: JatakaCalculationResult; topic: Topic }) {
  const [varga, setVarga] = useState(9);
  const [point, setPoint] = useState("Lagna");
  const [planet, setPlanet] = useState(0);
  const [sign, setSign] = useState(0);
  const points = [chart.ascendant, ...chart.planets].map(({ name, fullLongitude }) => ({ name, longitude: fullLongitude }));

  if (topic === "kuja") {
    return <ToolCalculationResult result={kujaLesson(chart.ascendant.fullLongitude, points)} />;
  }

  if (topic === "grahaState") {
    const graha = chart.planets.find(({ name }) => name === point) ?? chart.planets[0];
    const sun = chart.planets.find(({ name }) => name === "Sun")!;
    return (
      <>
        <div className="tools-form">
          <label>
            Graha
            <select value={graha.name} onChange={(event) => setPoint(event.target.value)}>
              {chart.planets.map(({ name }) => <option key={name}>{name}</option>)}
            </select>
          </label>
        </div>
        <ToolCalculationResult result={grahaStateLesson(graha, sun)} />
        <p><a href="https://sanskritdocuments.org/doc_z_misc_sociology_astrology/horaashaastraEng34-45.html">Brihat Parashara Hora Shastra · Baladi and Jagratadi Avasthas</a></p>
      </>
    );
  }

  if (topic === "varga") {
    const selected = DIVISIONAL_CHARTS.find((item) => item.varga === varga)!;
    const division = computeDivisionalChart(varga, chart.ascendant, chart.planets);
    return (
      <>
        <div className="tools-form tools-field-grid">
          <label>
            Divisional chart
            <select value={varga} onChange={(event) => setVarga(Number(event.target.value))}>
              {DIVISIONAL_CHARTS.map(({ varga, label, name }) => <option key={varga} value={varga}>{label} · {name}</option>)}
            </select>
          </label>
          <label>
            Point to trace
            <select value={point} onChange={(event) => setPoint(event.target.value)}>
              {points.map(({ name }) => <option key={name}>{name}</option>)}
            </select>
          </label>
        </div>
        <div className="student-learning-chart">
          <SouthIndianKundali title={selected.name} divisionLabel={selected.label} rasiMap={division.rasiMap}
            ascendantRasiIndex={division.ascendantRasiIndex} showDegrees={false} />
        </div>
        <ToolCalculationResult result={vargaLesson(varga, points.find(({ name }) => name === point) ?? points[0])} />
      </>
    );
  }

  const shadbala = topic === "shadbala";
  const planets = chart.shadbala;
  const selectedPlanet = planets.find(({ id }) => id === planet) ?? planets[0];
  const placement = chart.planets.find(({ name }) => name === selectedPlanet.name)!;
  return (
    <>
      <div className="tools-form tools-field-grid">
        <label>
          {shadbala ? "Planet" : "Bhinnashtakavarga planet"}
          <select value={planet} onChange={(event) => setPlanet(Number(event.target.value))}>
            {planets.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        {!shadbala && <label>
          Rashi
          <select value={sign} onChange={(event) => setSign(Number(event.target.value))}>
            {SHORT_RASHI_NAMES.map((name, index) => <option key={name} value={index}>{name}</option>)}
          </select>
        </label>}
      </div>
      <ToolCalculationResult result={shadbala
        ? shadbalaLesson(selectedPlanet, placement.fullLongitude, chart.ascendant.fullLongitude, placement.speed)
        : ashtakavargaLesson(chart.ashtakavarga, points, planet, sign)} />
    </>
  );
}
