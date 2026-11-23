import { useState, type FormEvent } from "react";
import { DASHA_LEVELS, getBhavaTimingEvidence, getSupportedDashaWindows, mergeBhavaTimingRanges, type BhavaTimingMatch } from "../lib/bhavaTiming";
import { bhavaFromLagna, type ExplorerChart } from "../lib/bhavaExplorer";
import { shiftIsoDate } from "../lib/calendarToolMath";
import { getGuruBala, getShaniBala } from "../lib/gocharaBala";
import type { JatakaCalculationResult } from "../lib/jataka";
import { PRACTICE_PLANETS } from "../lib/studentLearningChart";
import { useCalculationWorker } from "../lib/useCalculationWorker";

export type TimingReference = "lagna" | "moon";

export interface TimingFinderProps {
  chart: ExplorerChart & Pick<JatakaCalculationResult, "ayanamshaMode" | "mahadashas"> & { moonPosition: { rasiIndex: number } };
  firstDate: string;
  lastDate: string;
  initialDate: string;
  localMidnight: (date: string) => number;
  formatMoment: (instant: Date) => string;
  planetName: (planet: string) => string;
  rashiName: (rashi: number) => string;
  onView: (instant: number, transitRashi: number, natalRashi: number, bhava: number) => void;
}

const PAGE_SIZE = 20;

export function TransitBalaLabels({ transits, janmaRashi, rashiName }: {
  transits: BhavaTimingMatch["transits"];
  janmaRashi: number;
  rashiName: TimingFinderProps["rashiName"];
}) {
  return (
    <div className="dasha-lab-transit-bala" role="group" aria-label="Transit Bala from Janma Rashi">
      <span className="dasha-lab-bala-reference">From Janma Rashi · {rashiName(janmaRashi)}</span>
      {transits.map(({ planet, rashi }) => {
        const house = bhavaFromLagna(rashi, janmaRashi);
        const guru = planet === "Jupiter";
        return <span className="dasha-lab-bala-label" key={planet}>
          <strong>{guru ? "Guru Bala" : "Shani Bala"}</strong> · House {house} · {guru ? getGuruBala(house) : getShaniBala(house)}
        </span>;
      })}
    </div>
  );
}

export default function BhavaTimingFinder({ chart, firstDate, lastDate, initialDate, localMidnight, formatMoment, planetName, rashiName, onView }: TimingFinderProps) {
  const [bhava, setBhava] = useState(7);
  const [karaka, setKaraka] = useState("Venus");
  const [reference, setReference] = useState<TimingReference>("lagna");
  const [from, setFrom] = useState(initialDate);
  const [to, setTo] = useState(() => {
    const suggestedEnd = shiftIsoDate(initialDate, 730);
    return suggestedEnd < lastDate ? suggestedEnd : lastDate;
  });
  const [progress, setProgress] = useState<number>();
  const [result, setResult] = useState<{ dashaCount: number; matches: BhavaTimingMatch[] }>();
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [error, setError] = useState("");
  const worker = useCalculationWorker();
  const evidence = getBhavaTimingEvidence(chart, bhava, karaka);
  const targetRashi = ((reference === "lagna" ? chart.ascendant.rasiIndex : chart.moonPosition.rasiIndex) + bhava - 1) % 12;
  const incomplete = evidence.details.lordRasiIndex === undefined || !evidence.karakaPosition;
  const partial = chart.planets.length < PRACTICE_PLANETS.length;
  const matchingRanges = result ? mergeBhavaTimingRanges(result.matches) : [];
  const firstRange = matchingRanges[0];
  const lastRange = matchingRanges.at(-1);
  const formatRange = (start: number, end: number) => `${formatMoment(new Date(start))} → ${formatMoment(new Date(end))}`;

  function invalidate() {
    worker.cancel();
    setProgress(undefined);
    setResult(undefined);
    setError("");
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    invalidate();
    setVisible(PAGE_SIZE);
    try {
      if (incomplete) throw new Error("Add the selected karaka and natal Bhava lord to the birth chart before searching.");
      if (!from || !to || from > to || from < firstDate || to > lastDate) throw new Error("Choose a start and end date within the Vimshottari timeline.");
      const range = { start: localMidnight(from), end: localMidnight(shiftIsoDate(to, 1)) };
      const lords = new Set(evidence.reasons.map(({ planet }) => planet));
      const periods = getSupportedDashaWindows(chart.mahadashas, lords, range);
      if (!periods.length) {
        setResult({ dashaCount: 0, matches: [] });
        return;
      }
      setProgress(0);
      worker.start({ type: "bhava-timing", request: { ...range, targetRashi, ayanamsha: chart.ayanamshaMode, periods } }, {
        onResult: (response) => {
          setProgress(undefined);
          if (response.type === "bhava-timing") setResult({ dashaCount: periods.length, matches: response.matches });
        },
        onProgress: (completed, total) => setProgress(Math.round(completed / total * 100)),
        onError: (message) => { setProgress(undefined); setError(message); },
      });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not search the selected dates.");
    }
  }

  return (
    <section className="dasha-lab-panel dasha-lab-finder" aria-labelledby="dasha-lab-finder-title">
      <div className="dasha-lab-section-heading">
        <h2 id="dasha-lab-finder-title">Bhava Timing Finder</h2>
        <p>Study periods that match the selected Dasha and Gochara rules.</p>
      </div>
      <form onSubmit={search}>
        <div className="dasha-lab-finder-fields">
          <label>Bhava<select value={bhava} onChange={(event) => { setBhava(Number(event.target.value)); invalidate(); }}>
            {Array.from({ length: 12 }, (_, index) => <option key={index} value={index + 1}>Bhava {index + 1}</option>)}
          </select></label>
          <label>Karaka<select value={karaka} onChange={(event) => { setKaraka(event.target.value); invalidate(); }}>
            {PRACTICE_PLANETS.map((planet) => <option key={planet} value={planet}>{planetName(planet)}</option>)}
          </select></label>
          <label>Start date<input type="date" required min={firstDate} max={lastDate} value={from}
            onInput={(event) => { setFrom(event.currentTarget.value); invalidate(); }} /></label>
          <label>End date<input type="date" required min={firstDate} max={lastDate} value={to}
            onInput={(event) => { setTo(event.currentTarget.value); invalidate(); }} /></label>
        </div>
        <details className="dasha-lab-finder-rules">
          <summary>Search rules</summary>
          <div className="dasha-lab-finder-fields">
            <label>Count transit houses from<select value={reference} onChange={(event) => { setReference(event.target.value as TimingReference); invalidate(); }}>
              <option value="lagna">Janma Lagna</option><option value="moon">Janma Rashi</option>
            </select></label>
          </div>
        </details>
        <div className="dasha-lab-finder-evidence">
          <h3>Natal chart evidence</h3>
          <ul>
            <li>Bhava {bhava} from Lagna · {rashiName(evidence.sign)}.</li>
            <li>Bhava lord · {planetName(evidence.details.lordName)}{evidence.details.lordRasiIndex !== undefined ? ` in ${rashiName(evidence.details.lordRasiIndex)}` : " (placement unavailable)"}.</li>
            <li>Occupants · {evidence.details.occupants.map(({ name }) => planetName(name)).join(", ") || (partial ? "None entered" : "None")}.</li>
            <li>Karaka · {planetName(karaka)}{evidence.karakaPosition ? ` in ${rashiName(evidence.karakaPosition.rasiIndex)}` : " (placement unavailable)"}.</li>
          </ul>
          <p className="dasha-lab-muted">A period matches when at least one of the three active Dasha lords is the natal Bhava lord, an occupant, or the selected karaka. Both Jupiter and Saturn must occupy or fully aspect the transit target, {rashiName(targetRashi)}.</p>
          {incomplete ? <p role="alert">Add the missing placements before searching.</p> : partial && <p className="dasha-lab-muted">Partial chart. Omitted planets may add Dasha matches.</p>}
        </div>
        <div className="dasha-lab-manual-actions">
          <button className="dasha-lab-primary" type="submit" disabled={incomplete || progress !== undefined}>Find matching periods</button>
          {progress !== undefined && <button type="button" className="student-learning-detail-link" onClick={invalidate}>Cancel search</button>}
        </div>
        {progress !== undefined && <p role="status">Checking transit dates · {progress}%</p>}
        {error && <p role="alert">{error}</p>}
      </form>
      {result && <section className="dasha-lab-finder-results" aria-labelledby="dasha-lab-finder-results">
        <h3 id="dasha-lab-finder-results">Periods matching the selected rules</h3>
        <p role="status">{result.dashaCount} Dasha periods matched · {result.matches.length} overlaps with Gochara support.</p>
        {!result.matches.length && <p>{result.dashaCount ? "No simultaneous Jupiter and Saturn support in those Dasha periods." : "No Dasha period matched the selected natal connections in this range."}</p>}
        {firstRange && lastRange && <section className="dasha-lab-range-summary" aria-labelledby="dasha-lab-range-title">
          <h4 id="dasha-lab-range-title">{matchingRanges.length === 1 ? "Continuous matching date range" : "Overall date span (includes gaps)"}</h4>
          <p><strong>{formatRange(firstRange.start, lastRange.end)}</strong></p>
          {matchingRanges.length > 1 && <>
            <h5>Continuous matching ranges ({matchingRanges.length})</h5>
            <ul>{matchingRanges.map(({ start, end }) => <li key={start}>{formatRange(start, end)}</li>)}</ul>
          </>}
        </section>}
        <ol>
          {result.matches.slice(0, visible).map(({ start, end, path, sample, transits }) => (
            <li key={`${start}:${end}`}>
              <div><strong>{formatRange(start, end)}</strong>
                {path.map((lord, index) => {
                  const reasons = evidence.reasons.filter(({ planet }) => planet === lord).map(({ role }) => role);
                  return <span key={DASHA_LEVELS[index]}>{DASHA_LEVELS[index]} · {planetName(lord)}{reasons.length > 0 && <strong> · {reasons.join(" · ")}</strong>}</span>;
                })}
                <span>At the sample time · {transits.map(({ planet, rashi, relation }) => `${planetName(planet)} in ${rashiName(rashi)} (${relation === 1 ? "occupies target" : `aspect ${relation}`})`).join(" · ")}</span>
                <TransitBalaLabels transits={transits} janmaRashi={chart.moonPosition.rasiIndex} rashiName={rashiName} />
              </div>
              <button type="button" className="student-learning-detail-link" aria-haspopup="dialog" aria-controls="dasha-lab-result-chart"
                onClick={() => onView(sample, targetRashi, evidence.sign, bhava)}>View on chart</button>
            </li>
          ))}
        </ol>
        {result.matches.length > visible && <button type="button" className="student-learning-detail-link" onClick={() => setVisible(visible + PAGE_SIZE)}>Show more periods</button>}
      </section>}
    </section>
  );
}
