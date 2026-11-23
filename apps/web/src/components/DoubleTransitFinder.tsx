import { useState, type FormEvent } from "react";
import { DASHA_LEVELS, getSupportedDashaWindows, mergeBhavaTimingRanges, type DoubleTransitMatch } from "../lib/bhavaTiming";
import { bhavaFromLagna } from "../lib/bhavaExplorer";
import { shiftIsoDate } from "../lib/calendarToolMath";
import { getDoubleTransitTargets, getMarriageDashaFactors } from "../lib/gochara";
import { PRACTICE_PLANETS } from "../lib/studentLearningChart";
import { useCalculationWorker } from "../lib/useCalculationWorker";
import { TransitBalaLabels, type TimingFinderProps } from "./BhavaTimingFinder";

const PAGE_SIZE = 20;

export default function DoubleTransitFinder({ chart, firstDate, lastDate, initialDate, localMidnight, formatMoment, planetName, rashiName, onView }: TimingFinderProps) {
  const [from, setFrom] = useState(initialDate);
  const [to, setTo] = useState(() => {
    const suggested = shiftIsoDate(initialDate, 730);
    return suggested < lastDate ? suggested : lastDate;
  });
  const [progress, setProgress] = useState<number>();
  const [matches, setMatches] = useState<DoubleTransitMatch[]>();
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [error, setError] = useState("");
  const worker = useCalculationWorker();
  const targets = Object.values(getDoubleTransitTargets(chart));
  const factors = getMarriageDashaFactors(chart);
  const ranges = matches ? mergeBhavaTimingRanges(matches) : [];
  const rangeStart = ranges[0]?.start;
  const rangeEnd = ranges.at(-1)?.end;
  const formatRange = (start: number, end: number) => `${formatMoment(new Date(start))} → ${formatMoment(new Date(end))}`;

  function clearSearch() {
    worker.cancel();
    setProgress(undefined);
    setMatches(undefined);
    setError("");
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearSearch();
    setVisible(PAGE_SIZE);
    try {
      if (!from || !to || from > to || from < firstDate || to > lastDate) throw new Error("Choose a start and end date within the Vimshottari timeline.");
      const range = { start: localMidnight(from), end: localMidnight(shiftIsoDate(to, 1)) };
      const supportedLords = new Set(factors.flatMap(({ planets }) => planets));
      const periods = getSupportedDashaWindows(chart.mahadashas, supportedLords, range);
      if (!periods.length) {
        setMatches([]);
        return;
      }
      setProgress(0);
      worker.start({ type: "double-transit", request: { ...range, periods, ayanamsha: chart.ayanamshaMode,
        targetRashis: targets.flatMap(({ rashi }) => rashi === undefined ? [] : [rashi]) } }, {
        onProgress: (completed, total) => setProgress(Math.round(completed / total * 100)),
        onResult: (response) => {
          setProgress(undefined);
          if (response.type === "double-transit") setMatches(response.matches);
        },
        onError: (message) => { setProgress(undefined); setError(message); },
      });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not search the selected dates.");
    }
  }

  return (
    <section className="dasha-lab-panel dasha-lab-finder" aria-labelledby="double-transit-finder-title">
      <div className="dasha-lab-section-heading">
        <h2 id="double-transit-finder-title">Double Transit Finder</h2>
        <p>Marriage study · Find periods with both double transit and Dasha support.</p>
      </div>
      <form onSubmit={search}>
        <div className="dasha-lab-finder-fields">
          <label>Start date<input type="date" required min={firstDate} max={lastDate} value={from}
            onInput={(event) => { setFrom(event.currentTarget.value); clearSearch(); }} /></label>
          <label>End date<input type="date" required min={firstDate} max={lastDate} value={to}
            onInput={(event) => { setTo(event.currentTarget.value); clearSearch(); }} /></label>
        </div>
        <details className="dasha-lab-finder-rules">
          <summary>Double transit and Dasha rules</summary>
          <div className="dasha-lab-finder-evidence">
            <p>Jupiter and Saturn must both occupy or fully aspect the same target Rashi.</p>
            <ul>{targets.map((target) => <li key={target.label}>{target.label}{"lord" in target ? ` (${planetName(target.lord)})` : ""} · {target.rashi === undefined ? "Placement unavailable" : rashiName(target.rashi)}</li>)}</ul>
            <p>At least one of the active Mahadasha, Antardasha or Pratyantardasha lords must match a marriage Dasha factor.</p>
            <ul>{factors.map(({ label, planets }) => <li key={label}>{label} · {planets.length ? planets.map(planetName).join(", ") : "No occupants in this chart"}</li>)}</ul>
          </div>
        </details>
        {chart.planets.length < PRACTICE_PLANETS.length && <p className="dasha-lab-muted">Partial chart. Missing placements can affect the targets and Dasha evidence.</p>}
        <div className="dasha-lab-manual-actions">
          <button type="submit" className="dasha-lab-primary" disabled={progress !== undefined}>Find double transit periods</button>
          {progress !== undefined && <button type="button" className="student-learning-detail-link" onClick={clearSearch}>Cancel search</button>}
        </div>
        {progress !== undefined && <p role="status">Checking transit dates · {progress}%</p>}
        {error && <p role="alert">{error}</p>}
      </form>
      {matches && <section className="dasha-lab-finder-results" aria-labelledby="double-transit-results-title">
        <h3 id="double-transit-results-title">Matching double transit periods</h3>
        <p role="status">{matches.length ? `${matches.length} matching entries across ${ranges.length} continuous ${ranges.length === 1 ? "range" : "ranges"}.` : "No periods match both rules within these dates."}</p>
        {rangeStart !== undefined && rangeEnd !== undefined && <section className="dasha-lab-range-summary" aria-label="Matching date ranges">
          <h4>{ranges.length === 1 ? "Continuous matching date range" : "Overall date span (includes gaps)"}</h4>
          <p><strong>{formatRange(rangeStart, rangeEnd)}</strong></p>
          {ranges.length > 1 && <ul>{ranges.map(({ start, end }) => <li key={start}>{formatRange(start, end)}</li>)}</ul>}
        </section>}
        <ol>
          {matches.slice(0, visible).map(({ start, end, targetRashi, path, sample, transits }) => (
            <li key={`${start}:${end}:${targetRashi}`}>
              <div>
                <strong>{formatRange(start, end)}</strong>
                <span>Double transit target · {targets.filter(({ rashi }) => rashi === targetRashi).map(({ label }) => label).join(" / ")} · {rashiName(targetRashi)}</span>
                <span>Transit support · {transits.map(({ planet, rashi, relation }) => `${planetName(planet)} in ${rashiName(rashi)} (${relation === 1 ? "occupies target" : `aspect ${relation}`})`).join(" · ")}</span>
                {path.map((lord, index) => {
                  const support = factors.filter(({ planets }) => planets.includes(lord)).map(({ label }) => label);
                  return <span key={DASHA_LEVELS[index]}>{DASHA_LEVELS[index]} · {planetName(lord)}{support.length > 0 && <strong> · {support.join(" · ")}</strong>}</span>;
                })}
                <TransitBalaLabels transits={transits} janmaRashi={chart.moonPosition.rasiIndex} rashiName={rashiName} />
              </div>
              <button type="button" className="student-learning-detail-link" aria-haspopup="dialog" aria-controls="dasha-lab-result-chart"
                onClick={() => onView(sample, targetRashi, targetRashi, bhavaFromLagna(targetRashi, chart.ascendant.rasiIndex))}>View on chart</button>
            </li>
          ))}
        </ol>
        {matches.length > visible && <button type="button" className="student-learning-detail-link" onClick={() => setVisible(visible + PAGE_SIZE)}>Show more periods</button>}
      </section>}
    </section>
  );
}
