import { useMemo, useState } from "react";
import type { City } from "../engine/cities";
import { AYANAMSHA_MODE } from "../lib/doshas";
import { computeDivisionalChart, computeTransitChart, formatDegreeMinutes } from "../lib/jataka";
import { formatPlanetName, formatPlanetShortName } from "../lib/settings";
import SouthIndianKundali from "./SouthIndianKundali";
import "../styles/jataka.css";

const TIME_STEPS = { Hours: 3_600_000, "10 Mins": 600_000, Min: 60_000 } as const;

export default function SunriseChartPreview({ place, initialTime }: { place: City; initialTime: number }) {
  const [time, setTime] = useState(initialTime);
  const [interval, setInterval] = useState<keyof typeof TIME_STEPS>("Min");
  const [division, setDivision] = useState<1 | 9>(1);
  const localDate = new Intl.DateTimeFormat("en-IN", { timeZone: place.timeZone, dateStyle: "long" }).format(time);
  const localTime = new Intl.DateTimeFormat("en-IN", {
    timeZone: place.timeZone, hour: "numeric", minute: "2-digit", hour12: true,
  }).format(time);

  const chart = useMemo(() => {
    try {
      return computeTransitChart({
        date: new Date(time), latitude: place.latitude, longitude: place.longitude, ayanamsha: AYANAMSHA_MODE,
      });
    } catch {
      return null;
    }
  }, [time, place.latitude, place.longitude]);
  const positions = useMemo(() => {
    if (!chart) return null;
    return division === 1
      ? { rasiMap: chart.t1RasiMap, ascendantRasiIndex: chart.ascendant.rasiIndex }
      : computeDivisionalChart(9, chart.ascendant, chart.planets);
  }, [chart, division]);
  const ascendant = positions?.rasiMap[positions.ascendantRasiIndex].find(({ name }) => name === "Lagna");

  return <>
    <header className="finder-chart-header">
      <div className="finder-chart-date">
        <h2 id="finder-chart-title">{localDate}</h2>
        <p role="status"><time dateTime={new Date(time).toISOString()}>{localTime}</time>
          {ascendant && <>, Lagna {formatDegreeMinutes(ascendant.degInRasi)}</>}
        </p>
      </div>
      <div className="finder-chart-actions">
        <div className="finder-chart-toolbar" aria-label="Chart actions" role="group">
          <button type="button" aria-pressed={division === 1} onClick={() => setDivision(1)}>D1</button>
          <button type="button" aria-pressed={division === 9} onClick={() => setDivision(9)}>D9</button>
          <form method="dialog"><button type="submit" aria-label="Close chart">X</button></form>
        </div>
        <div className="finder-time-controls">
          <button type="button" aria-label="Move time backward" onClick={() => setTime((value) => value - TIME_STEPS[interval])}>&lt;</button>
          <select aria-label="Time interval" value={interval}
            onChange={(event) => setInterval(event.target.value as keyof typeof TIME_STEPS)}>
            {Object.keys(TIME_STEPS).map((unit) => <option key={unit}>{unit}</option>)}
          </select>
          <button type="button" aria-label="Move time forward" onClick={() => setTime((value) => value + TIME_STEPS[interval])}>&gt;</button>
        </div>
      </div>
    </header>
    {positions ? <SouthIndianKundali title={`Muhurtha D${division}`} divisionLabel={`D${division}`}
      centerTitle={division === 1 ? "Rasi Chakra" : "Navamsha"}
      getPlanetShortName={(name) => formatPlanetShortName(name, "sanskrit")}
      getPlanetName={(name) => formatPlanetName(name, "sanskrit")} {...positions} />
      : <p role="alert">The chart is unavailable at this time.</p>}
  </>;
}
