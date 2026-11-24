import { useMemo, useState } from "react";
import type { City } from "../engine/cities";
import { AYANAMSHA_MODE, isPapaKartari, isShubhaKartari } from "../lib/doshas";
import { computeDivisionalChart, computeTransitChart, formatDegreeMinutes } from "../lib/jataka";
import { formatPlanetName, formatPlanetShortName, formatRashiName } from "../lib/settings";
import { getHouseLord } from "../lib/sunriseBhavaRules";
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
    {chart && (
      <details className="finder-student-card">
        <summary>🎓 Classical Analysis Breakdown (Student View)</summary>
        <div className="finder-student-grid">
          <div className="finder-student-item">
            <strong>Lagna & Navamsha</strong>
            <p>
              {formatRashiName(chart.ascendant.rasiIndex, "sanskrit")} ({formatDegreeMinutes(chart.ascendant.degInRasi)}) · Navamsha: {formatRashiName(chart.ascendant.navamshaRasiIndex, "sanskrit")}{" "}
              {chart.ascendant.rasiIndex === chart.ascendant.navamshaRasiIndex ? (
                <span className="finder-badge-success">✨ Vargottama</span>
              ) : (
                <span className="finder-badge-neutral">Regular</span>
              )}
            </p>
          </div>
          <div className="finder-student-item">
            <strong>Lagna Lord</strong>
            <p>
              {(() => {
                const lordName = getHouseLord(1, chart.ascendant.rasiIndex);
                const lordPos = chart.planets.find((p) => p.name === lordName);
                if (!lordPos) return lordName;
                const h = (lordPos.rasiIndex - chart.ascendant.rasiIndex + 12) % 12 + 1;
                return `${formatPlanetName(lordName, "sanskrit")} in House ${h} (${formatRashiName(lordPos.rasiIndex, "sanskrit")})${lordPos.isRetrograde ? " · Vakri" : ""}${lordPos.isCombust ? " · Combust" : ""}`;
              })()}
            </p>
          </div>
          <div className="finder-student-item">
            <strong>Kartari Yoga (Lagna)</strong>
            <p>
              {(() => {
                const pk = isPapaKartari(chart.planets.map((p) => ({ name: p.name, longitude: p.fullLongitude })), chart.ascendant.rasiIndex);
                const sk = isShubhaKartari(chart.planets.map((p) => ({ name: p.name, longitude: p.fullLongitude })), chart.ascendant.rasiIndex);
                if (pk.isKartari) return `⚠️ Papa Kartari (${pk.maleficsIn12.join(", ")} in 12th & ${pk.maleficsIn2.join(", ")} in 2nd)`;
                if (sk.isKartari) return `✨ Shubha Kartari (${sk.beneficsIn12.join(", ")} in 12th & ${sk.beneficsIn2.join(", ")} in 2nd)`;
                return "Clean / Neutral (No Kartari)";
              })()}
            </p>
          </div>
          <div className="finder-student-item">
            <strong>Chandra (Moon)</strong>
            <p>
              {(() => {
                const moon = chart.planets.find((p) => p.name === "Moon");
                if (!moon) return "Unavailable";
                const h = (moon.rasiIndex - chart.ascendant.rasiIndex + 12) % 12 + 1;
                const pk = isPapaKartari(chart.planets.map((p) => ({ name: p.name, longitude: p.fullLongitude })), moon.rasiIndex);
                return `${formatRashiName(moon.rasiIndex, "sanskrit")} (${moon.nakshatraPada}) · House ${h}${pk.isKartari ? " · ⚠️ Papa Kartari" : " · Clean"}`;
              })()}
            </p>
          </div>
          <div className="finder-student-item">
            <strong>Kendra & Trikona (1, 4, 7, 10 & 5, 9)</strong>
            <p>
              {(() => {
                const kt = chart.planets
                  .filter((p) => [1, 4, 7, 10, 5, 9].includes((p.rasiIndex - chart.ascendant.rasiIndex + 12) % 12 + 1))
                  .map((p) => `${formatPlanetName(p.name, "sanskrit")} (H${(p.rasiIndex - chart.ascendant.rasiIndex + 12) % 12 + 1})`);
                return kt.length > 0 ? kt.join(", ") : "Empty";
              })()}
            </p>
          </div>
          <div className="finder-student-item">
            <strong>Upachaya (3, 6, 11)</strong>
            <p>
              {(() => {
                const up = chart.planets
                  .filter((p) => [3, 6, 11].includes((p.rasiIndex - chart.ascendant.rasiIndex + 12) % 12 + 1))
                  .map((p) => `${formatPlanetName(p.name, "sanskrit")} (H${(p.rasiIndex - chart.ascendant.rasiIndex + 12) % 12 + 1})`);
                return up.length > 0 ? up.join(", ") : "Empty";
              })()}
            </p>
          </div>
        </div>
      </details>
    )}
  </>;
}
