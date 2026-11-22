import { useMemo, useState } from "react";
import { cityByKey, getAllCities } from "../engine/cities";
import { computePlanets, julianDay } from "../engine/panchangam";
import { birthUtcOffsetHours, nowLocal } from "../lib/format";
import { PLANETS_LIST, type PlanetId, type TransitRashiMap } from "../lib/gochara";
import { SHORT_RASHI_NAMES } from "../lib/jataka";
import { computeProfileAstroSummary, readBirthProfiles } from "../lib/profiles";
import { formatPlanetName, formatRashiName, readAppSettings } from "../lib/settings";
import { buildVedhaLesson } from "../lib/vedhaLesson";
import ToolCalculationResult from "./ToolCalculationResult";

export default function VedhaTool() {
  const [settings] = useState(readAppSettings);
  const [profiles] = useState(readBirthProfiles);
  const [cities] = useState(getAllCities);
  const [cityKey, setCityKey] = useState(settings.defaultCityKey);
  const city = cities.find(({ key }) => key === cityKey) ?? cityByKey(cityKey);
  const [moment, setMoment] = useState(() => nowLocal(city.timeZone));
  const { date, time } = moment;
  const [mode, setMode] = useState<"date" | "practice">("date");
  const [rashiSource, setRashiSource] = useState("0");
  const [planet, setPlanet] = useState<PlanetId>("Jupiter");
  const [practice, setPractice] = useState<TransitRashiMap>({ Jupiter: 4, Saturn: 3 });
  const profile = profiles.find(({ id }) => rashiSource === `profile:${id}`);
  const natalRashi = useMemo(
    () => profile ? computeProfileAstroSummary(profile)?.rashiIndex : Number(rashiSource),
    [profile, rashiSource],
  );
  const { placements, error } = useMemo(() => {
    if (mode === "practice") return { placements: practice };
    if (!date || !time) return { error: "Enter the transit date and time." };
    try {
      const offset = birthUtcOffsetHours(date, time, city.timeZone);
      const [year, month, day] = date.split("-").map(Number);
      const [hour, minute] = time.split(":").map(Number);
      const positions = computePlanets(julianDay(year, month, day, hour + minute / 60 - offset), settings.ayanamsha);
      const placements = Object.fromEntries(positions.map(({ name, longitude }) => [name, Math.floor(longitude / 30)]));
      return { placements };
    } catch (problem) {
      return { error: problem instanceof Error ? problem.message : "Could not calculate the transit positions." };
    }
  }, [mode, practice, date, time, city, settings.ayanamsha]);

  const message = natalRashi === undefined ? "Could not calculate the Janma Rashi for this profile."
    : error ?? (placements?.[planet] === undefined ? "Enter a transit Rashi for the selected Graha." : undefined);
  const result = natalRashi !== undefined && placements?.[planet] !== undefined
    ? buildVedhaLesson(planet, natalRashi, placements)
    : undefined;
  const grahaLabel = (id: PlanetId) => formatPlanetName(id, settings.planetNaming);
  const rashis = SHORT_RASHI_NAMES.map((name, index) => <option key={name} value={index}>{formatRashiName(index, settings.rashiNaming)}</option>);

  function loadExample(vama: boolean) {
    setMode("practice");
    setRashiSource("0");
    setPlanet("Jupiter");
    setPractice(vama ? { Jupiter: 3, Saturn: 4 } : { Jupiter: 4, Saturn: 3 });
  }

  return (
    <div className="tools-converter-content">
      <div className="tools-form">
        <div className="student-learning-modes" role="group" aria-label="Transit source">
          <button type="button" aria-pressed={mode === "date"} onClick={() => setMode("date")}>Calculate by date</button>
          <button type="button" aria-pressed={mode === "practice"} onClick={() => setMode("practice")}>Practice placements</button>
        </div>
        <div className="tools-field-grid">
          <label>
            Janma Rashi
            <select value={rashiSource} onChange={(event) => setRashiSource(event.target.value)}>
              <optgroup label="Choose a Rashi">{rashis}</optgroup>
              {profiles.length > 0 && <optgroup label="Saved profiles">
                {profiles.map(({ id, name }) => <option key={id} value={`profile:${id}`}>{name}</option>)}
              </optgroup>}
            </select>
          </label>
          <label>
            Graha to check
            <select value={planet} onChange={(event) => {
              const selected = PLANETS_LIST.find((id) => id === event.target.value);
              if (selected) setPlanet(selected);
            }}>
              {PLANETS_LIST.map((id) => <option key={id} value={id}>{grahaLabel(id)}</option>)}
            </select>
          </label>
        </div>
        {mode === "date" ? (
          <div className="tools-field-grid">
            <label>Transit date<input type="date" value={date} onChange={(event) => setMoment({ date: event.target.value, time })} /></label>
            <label>Local time<input type="time" value={time} onChange={(event) => setMoment({ date, time: event.target.value })} /></label>
            <label>
              Place
              <select value={city.key} onChange={(event) => setCityKey(event.target.value)}>
                {cities.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
              </select>
            </label>
          </div>
        ) : (
          <>
            <p className="tools-hint">The practice result uses the transit placements entered below. Leave unused Grahas blank.</p>
            <div className="tools-field-grid">
              {PLANETS_LIST.map((id) => (
                <label key={id}>
                  {grahaLabel(id)} transit Rashi
                  <select value={practice[id] ?? ""} onChange={(event) => {
                    const next = event.target.value;
                    setPractice((current) => ({ ...current, [id]: next === "" ? undefined : Number(next) }));
                  }}>
                    <option value="">Not entered</option>
                    {rashis}
                  </select>
                </label>
              ))}
            </div>
          </>
        )}
        <div className="tools-actions">
          <button className="student-learning-apply" type="button" onClick={() => loadExample(false)}>Vedha example</button>
          <button className="student-learning-apply" type="button" onClick={() => loadExample(true)}>Vama Vedha example</button>
        </div>
      </div>
      {message && <p role="status">{message}</p>}
      <ToolCalculationResult result={result} />
    </div>
  );
}
