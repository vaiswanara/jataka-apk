import { useEffect, useRef, useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { cityByKey, getAllCities, type City } from "../engine/cities";
import { AYANAMSHAS } from "../engine/ayanamsha";
import { NAKSHATRAS } from "../lib/bala";
import { DAY_MS, localMidnight } from "../lib/calendarToolMath";
import { formatClock, formatDate, oppositeRashiIndex, todayIso } from "../lib/format";
import { computeTransitChart, RASHI_NAMES } from "../lib/jataka";
import { createPlacementLink, readPlacementLink, type PlacementLinkSettings } from "../lib/planetPlacementLink";
import {
  janmaNakshatraMatchesRashi, PLACEMENT_ORDER, PLACEMENT_POINTS,
  type JanmaNakshatraFilter, type MutualAspectType, type PlacementPoint, type PlacementWindow,
  type PlanetAspectFilter, type PlanetMotionCondition, type PlanetMotionFilter,
  type PlanetPlacementSearchRequest, type PlanetPlacementResult, type SearchablePlanet,
} from "../lib/planetPlacementSearch";
import { formatPlanetName, formatRashiName, readAppSettings } from "../lib/settings";
import { useCalculationWorker } from "../lib/useCalculationWorker";
import PlanetPlacementGraph from "./PlanetPlacementGraph";
import { formatPlacementDuration, PlacementFilterStages, PlacementTimeline } from "./PlacementResearchResults";
import PlacementSampleChart, { PlacementChartComparison, type PlacementSample } from "./PlacementSampleChart";

const EXAMPLE_PLACEMENTS = { Jupiter: 1, Saturn: 10, Moon: 3 };
const RESEARCH_CHART_POINTS = [...PLACEMENT_ORDER, "Ketu"] as const;
const SEARCHABLE_PLANETS = PLACEMENT_ORDER.filter((p): p is SearchablePlanet => p !== "Lagna");
const MOTION_PLANETS: ReadonlyArray<SearchablePlanet> = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Moon"];
const PAGE_SIZE = 25;

export default function PlanetPlacementTool() {
  const [settings] = useState(readAppSettings);
  const [initial] = useState((): { cities: City[]; shared?: PlacementLinkSettings; error: string } => {
    const cities = getAllCities();
    try {
      const shared = typeof window === "undefined" ? undefined
        : readPlacementLink(new URLSearchParams(window.location.search), cities);
      if (shared && !cities.includes(shared.city)) cities.push(shared.city);
      return { cities, shared, error: "" };
    } catch (problem) {
      return { cities, error: (problem as Error).message };
    }
  });
  const [city, setCity] = useState(() => initial.shared?.city ?? cityByKey(settings.defaultCityKey));
  const [dates, setDates] = useState(() => {
    const today = todayIso(city.timeZone);
    return initial.shared?.dates ?? { from: today, to: today };
  });
  const [placements, setPlacements] = useState<PlanetPlacementSearchRequest["placements"]>(initial.shared?.placements ?? {});
  const [janmaNakshatra, setJanmaNakshatra] = useState<JanmaNakshatraFilter | undefined>(initial.shared?.janmaNakshatra);
  const [motionFilters, setMotionFilters] = useState<PlanetMotionFilter[]>([]);
  const [aspectFilters, setAspectFilters] = useState<PlanetAspectFilter[]>([]);
  const [draftMotionPlanet, setDraftMotionPlanet] = useState<SearchablePlanet>("Jupiter");
  const [draftMotionCond, setDraftMotionCond] = useState<PlanetMotionCondition>("retrograde");
  const [draftAspectA, setDraftAspectA] = useState<SearchablePlanet>("Jupiter");
  const [draftAspectRel, setDraftAspectRel] = useState<MutualAspectType>("conjunction");
  const [draftAspectB, setDraftAspectB] = useState<SearchablePlanet>("Saturn");
  const [result, setResult] = useState<PlanetPlacementResult>();
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState(initial.error);
  const [preview, setPreview] = useState<PlacementSample>();
  const [comparison, setComparison] = useState<PlacementSample[]>([]);
  const [share, setShare] = useState<{ url: string; copied: boolean }>();
  const [previewError, setPreviewError] = useState("");
  const chartRef = useRef<HTMLElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const comparisonRef = useRef<HTMLElement>(null);
  const worker = useCalculationWorker();
  const ayanamshaMode = initial.shared?.ayanamsha ?? settings.ayanamsha;
  const ayanamsha = AYANAMSHAS.find(({ value }) => value === ayanamshaMode)?.label;
  const windows = result?.windows;

  useEffect(() => {
    if (preview) chartRef.current?.focus();
  }, [preview]);

  function clearSearch() {
    worker.cancel();
    setProgress(undefined);
    setResult(undefined);
    setVisibleCount(PAGE_SIZE);
    setPreview(undefined);
    setComparison([]);
    setShare(undefined);
    setPreviewError("");
    setError("");
  }

  function runSearch(
    period: typeof dates,
    selected: typeof placements,
    place: City,
    nakshatra?: JanmaNakshatraFilter,
    motions: PlanetMotionFilter[] = motionFilters,
    aspects: PlanetAspectFilter[] = aspectFilters,
  ) {
    clearSearch();
    const lastDay = Date.parse(`${period.to}T00:00:00Z`);
    if (!period.from || !Number.isFinite(lastDay) || period.from > period.to) {
      setError("Choose a valid start and end date in chronological order.");
      return;
    }
    if (!Object.keys(selected).length && !nakshatra && !motions.length && !aspects.length) {
      setError("Choose a Rashi, Janma Nakshatra, Motion, or Aspect condition to search.");
      return;
    }
    const nextDate = new Date(lastDay + DAY_MS).toISOString().split("T")[0];
    setProgress(0);
    worker.start({
      type: "planet-placement",
      request: {
        start: localMidnight(period.from, place),
        end: localMidnight(nextDate, place),
        ayanamsha: ayanamshaMode,
        placements: selected,
        janmaNakshatra: nakshatra,
        motionFilters: motions,
        aspectFilters: aspects,
        coordinates: { latitude: place.latitude, longitude: place.longitude },
      },
    }, {
      onProgress: (completed, total) => setProgress(Math.floor(100 * completed / total)),
      onResult: (response) => {
        setProgress(undefined);
        if (response.type === "planet-placement" && response.range && Array.isArray(response.stages)) setResult(response);
        else setError("Reload the page to use the latest placement calculations.");
      },
      onError: (message) => {
        setProgress(undefined);
        setError(message);
      },
    });
  }

  function loadExample() {
    const place = cityByKey("bengaluru");
    const period = { from: "2025-01-01", to: "2025-02-28" };
    setCity(place);
    setDates(period);
    setPlacements(EXAMPLE_PLACEMENTS);
    setJanmaNakshatra(undefined);
    runSearch(period, EXAMPLE_PLACEMENTS, place);
    resultsRef.current?.focus();
  }

  function changeRashi(point: PlacementPoint | "Ketu", rashi?: number) {
    if (point === "Ketu" || placements[point] === rashi) return;
    clearSearch();
    setPlacements((current) => {
      const next = { ...current };
      if (rashi === undefined) delete next[point];
      else next[point] = rashi;
      return next;
    });
  }

  function calculateSample(window: PlacementWindow): PlacementSample | undefined {
    const time = Math.floor((window.start + window.end) / 2);
    setPreviewError("");
    try {
      const chart = computeTransitChart({
        date: new Date(time),
        latitude: city.latitude,
        longitude: city.longitude,
        ayanamsha: ayanamshaMode,
      });
      return { time, windowStart: window.start, chart };
    } catch (problem) {
      setPreviewError(problem instanceof Error ? problem.message : "Could not calculate the sample chart.");
    }
  }

  function toggleComparison(window: PlacementWindow) {
    if (comparison.some(({ windowStart }) => windowStart === window.start)) {
      setComparison((current) => current.filter(({ windowStart }) => windowStart !== window.start));
    } else if (comparison.length < 2) {
      const sample = preview?.windowStart === window.start ? preview : calculateSample(window);
      if (sample) setComparison((current) => [...current, sample]);
    }
  }

  async function copySearchLink() {
    const url = createPlacementLink(window.location.href, { dates, city, placements, ayanamsha: ayanamshaMode, janmaNakshatra });
    setShare({ url, copied: false });
    try {
      await navigator.clipboard.writeText(url);
      setShare((current) => current?.url === url ? { url, copied: true } : current);
    } catch {
      // The visible link remains available for manual copying.
    }
  }

  function addMotionFilter() {
    clearSearch();
    setMotionFilters((prev) =>
      prev.some((f) => f.planet === draftMotionPlanet && f.condition === draftMotionCond)
        ? prev
        : [...prev, { planet: draftMotionPlanet, condition: draftMotionCond }],
    );
  }

  function addAspectFilter() {
    if (draftAspectA === draftAspectB) return;
    clearSearch();
    setAspectFilters((prev) =>
      prev.some((f) => f.planetA === draftAspectA && f.planetB === draftAspectB && f.relation === draftAspectRel)
        ? prev
        : [...prev, { planetA: draftAspectA, planetB: draftAspectB, relation: draftAspectRel }],
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runSearch(dates, placements, city, janmaNakshatra, motionFilters, aspectFilters);
    resultsRef.current?.focus();
  }

  const clock = (ms: number) => `${formatDate(ms, city.timeZone)} · ${formatClock(ms, city.timeZone)}`;

  const rashiName = (index: number) => formatRashiName(index, settings.rashiNaming);
  const pointName = (point: PlacementPoint | "Ketu") => formatPlanetName(point, settings.planetNaming);
  const nakshatraRashis = janmaNakshatra ? RASHI_NAMES.flatMap((_, index) =>
    janmaNakshatraMatchesRashi(janmaNakshatra, index) ? [rashiName(index)] : [],
  ) : [];
  const moonConflict = janmaNakshatra && placements.Moon !== undefined && !janmaNakshatraMatchesRashi(janmaNakshatra, placements.Moon);
  const sampleCaption = (sample: PlacementSample) => `${clock(sample.time)} · ${city.name}`;
  const searchHighlight = (name: string) => Object.hasOwn(placements, name) || (name === "Moon" && Boolean(janmaNakshatra));
  return (
    <form className="tools-form research-form" onSubmit={submit} onChange={clearSearch}>
      <div className="research-filters">
        <div className="research-dates">
          <label>
            From date
            <input type="date" required value={dates.from} onChange={(event) => setDates({ ...dates, from: event.target.value })} />
          </label>
          <label>
            To date
            <input type="date" required min={dates.from} value={dates.to} onChange={(event) => setDates({ ...dates, to: event.target.value })} />
          </label>
          <label className="research-place">
            Place
            <select value={city.key} onChange={(event) => setCity(initial.cities.find(({ key }) => key === event.target.value) ?? city)}>
              {initial.cities.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
        </div>
        <fieldset className="research-nakshatra" aria-label="Janma Nakshatra and Pada">
          <label>
            Janma Nakshatra
            <select value={janmaNakshatra?.index ?? ""} onChange={(event) => {
              const { value } = event.target;
              setJanmaNakshatra(value === "" ? undefined : { index: Number(value), pada: janmaNakshatra?.pada });
            }}>
              <option value="">Any Nakshatra</option>
              {NAKSHATRAS.map((name, index) => <option key={name} value={index}>{name}</option>)}
            </select>
          </label>
          <label>
            Pada
            <select value={janmaNakshatra?.pada ?? ""} disabled={!janmaNakshatra} onChange={(event) => {
              const { value } = event.target;
              setJanmaNakshatra((current) => current && { index: current.index, pada: value === "" ? undefined : Number(value) });
            }}>
              <option value="">Any Pada</option>
              {[1, 2, 3, 4].map((pada) => <option key={pada} value={pada}>{pada}</option>)}
            </select>
          </label>
        </fieldset>
        <div className="research-filter-notes">
          <p className="tools-hint">{ayanamsha} &middot; {city.timeZone} &middot; Both dates included</p>
          {janmaNakshatra && <p className="tools-hint">Moon's Rashi: {nakshatraRashis.join(" or ")}</p>}
          {initial.shared && <p className="tools-hint">Shared search settings loaded. Select Find matching times to run the search.</p>}
        </div>

        <div className="research-advanced-filters">
          <div className="research-adv-row">
            <label>
              Motion / Combustion
              <div className="research-adv-controls">
                <select value={draftMotionPlanet} onChange={(e) => setDraftMotionPlanet(e.target.value as SearchablePlanet)}>
                  {MOTION_PLANETS.map((p) => (
                    <option key={p} value={p}>{pointName(p)}</option>
                  ))}
                </select>
                <select value={draftMotionCond} onChange={(e) => setDraftMotionCond(e.target.value as PlanetMotionCondition)}>
                  <option value="retrograde">Retrograde (Vakri)</option>
                  <option value="direct">Direct (Margi)</option>
                  <option value="combust">Combust (Maudhya)</option>
                  <option value="non_combust">Non-Combust</option>
                </select>
                <button type="button" className="student-learning-detail-link" onClick={addMotionFilter}>
                  + Add
                </button>
              </div>
            </label>

            <label>
              Planetary Aspect / Yoga
              <div className="research-adv-controls">
                <select value={draftAspectA} onChange={(e) => setDraftAspectA(e.target.value as SearchablePlanet)}>
                  {SEARCHABLE_PLANETS.map((p) => (
                    <option key={p} value={p}>{pointName(p)}</option>
                  ))}
                </select>
                <select value={draftAspectRel} onChange={(e) => setDraftAspectRel(e.target.value as MutualAspectType)}>
                  <option value="conjunction">Conjunct (Yuti)</option>
                  <option value="opposition">7th Opposition</option>
                  <option value="vedic_aspect">Vedic Aspect (Drishti)</option>
                </select>
                <select value={draftAspectB} onChange={(e) => setDraftAspectB(e.target.value as SearchablePlanet)}>
                  {SEARCHABLE_PLANETS.map((p) => (
                    <option key={p} value={p}>{pointName(p)}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="student-learning-detail-link"
                  disabled={draftAspectA === draftAspectB}
                  onClick={addAspectFilter}
                >
                  + Add
                </button>
              </div>
            </label>
          </div>

          {(motionFilters.length > 0 || aspectFilters.length > 0) && (
            <div className="research-adv-chips" aria-label="Active motion and aspect filters">
              {motionFilters.map((f) => (
                <button
                  key={`${f.planet}-${f.condition}`}
                  type="button"
                  className="research-adv-chip"
                  onClick={() => {
                    clearSearch();
                    setMotionFilters((prev) => prev.filter((item) => item !== f));
                  }}
                >
                  {pointName(f.planet)} · {f.condition.replace("_", "-")} ×
                </button>
              ))}
              {aspectFilters.map((f) => (
                <button
                  key={`${f.planetA}-${f.relation}-${f.planetB}`}
                  type="button"
                  className="research-adv-chip"
                  onClick={() => {
                    clearSearch();
                    setAspectFilters((prev) => prev.filter((item) => item !== f));
                  }}
                >
                  {pointName(f.planetA)}{" "}
                  {f.relation === "conjunction" ? "conjunct" : f.relation === "opposition" ? "7th opp." : "aspects"}{" "}
                  {pointName(f.planetB)} ×
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="research-workspace">
        <section className="research-panel research-chart-panel" aria-label="Chart placements">
          <PlanetPlacementGraph
            points={RESEARCH_CHART_POINTS} editablePoints={PLACEMENT_ORDER} initialPoint="Saturn"
            placements={{ ...placements, Ketu: oppositeRashiIndex(placements.Rahu) }} onChange={changeRashi}
            rashiName={rashiName} pointName={pointName} shortName={(point) => point === "Ketu" ? "Ke" : PLACEMENT_POINTS[point]}
            hint="Choose a planet or Lagna, then select a Rashi. Set Lagna to number the houses. Ketu appears opposite Rahu."
            centerTitle="Search placements" unplacedLabel="Any Rashi"
          />
          <div className="research-actions">
            <button className="student-learning-apply" type="submit" disabled={progress !== undefined}>
              <Search size={16} aria-hidden="true" /> Find matching times
            </button>
            {progress === undefined
              ? <button className="student-learning-detail-link" type="button" onClick={loadExample}>Try example</button>
              : <button className="student-learning-detail-link" type="button" onClick={clearSearch}>Cancel search</button>}
          </div>
        </section>

        <section ref={resultsRef} className="research-panel research-results" tabIndex={-1} aria-labelledby="research-results-title">
          <div className="research-results-heading">
            <h2 id="research-results-title">Matching Periods</h2>
            {windows && <span>{windows.length} {windows.length === 1 ? "match" : "matches"}</span>}
          </div>
          {progress !== undefined && (
            <div className="research-empty" role="status">
              <p>Searching dates &middot; {progress}%</p>
              <progress value={progress} max={100} aria-label="Search progress" />
            </div>
          )}
          {error && <p className="student-learning-source-error" role="alert">{error}</p>}
          {!windows && progress === undefined && !error && (
            <p className="research-empty">Set your placements or Janma Nakshatra, then search for matching times.</p>
          )}
          {result && (
            <>
              <div className="research-result-actions">
                <button className="student-learning-detail-link" type="button" onClick={copySearchLink}>Copy search link</button>
                {share?.copied && <span role="status">Link copied</span>}
              </div>
              {share && !share.copied && (
                <label>Search link
                  <input readOnly value={share.url} onFocus={(event) => event.currentTarget.select()} />
                </label>
              )}
              <PlacementFilterStages result={result} rashiName={rashiName} pointName={pointName} />
              {moonConflict && <p className="tools-hint">The Moon's selected Rashi does not overlap the selected Nakshatra and Pada.</p>}
            </>
          )}
          {windows && (windows.length ? (
            <>
              {result && <PlacementTimeline result={result} timeZone={city.timeZone} highlighted={preview?.windowStart} />}
              {windows.length > 1 && (
                <div className="research-result-actions">
                  <span role="status">{comparison.length} of 2 charts selected for comparison</span>
                  {comparison.length === 2 && <button className="student-learning-detail-link" type="button"
                    onClick={() => comparisonRef.current?.focus()}>View comparison</button>}
                  {comparison.length > 0 && <button className="student-learning-detail-link" type="button"
                    onClick={() => setComparison([])}>Clear selection</button>}
                </div>
              )}
              <table className="tools-comparison research-periods" aria-label="Matching periods in local time">
                <thead><tr><th scope="col">From</th><th scope="col">Until</th><th scope="col">Duration</th></tr></thead>
                <tbody>
                  {windows.slice(0, visibleCount).map((window) => {
                    const selected = comparison.some(({ windowStart }) => windowStart === window.start);
                    return (
                      <tr key={window.start} data-selected={preview?.windowStart === window.start || undefined}>
                        <td><time dateTime={new Date(window.start).toISOString()}>
                          {formatDate(window.start, city.timeZone)}<span>{formatClock(window.start, city.timeZone)}</span>
                        </time></td>
                        <td><time dateTime={new Date(window.end).toISOString()}>
                          {formatDate(window.end, city.timeZone)}<span>{formatClock(window.end, city.timeZone)}</span>
                        </time></td>
                        <td>
                          {formatPlacementDuration(window.end - window.start)}
                          <button className="student-learning-detail-link research-view-chart" type="button"
                            aria-label={`View chart for period starting ${clock(window.start)}`}
                            onClick={() => setPreview(calculateSample(window))}>
                            View chart
                          </button>
                          {windows.length > 1 && (
                            <button className="student-learning-detail-link research-view-chart" type="button"
                              aria-pressed={selected} disabled={!selected && comparison.length === 2}
                              aria-label={`Compare chart for period starting ${clock(window.start)}`}
                              onClick={() => toggleComparison(window)}>{selected ? "Selected" : "Compare"}</button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {visibleCount < windows.length && (
                <button className="student-learning-detail-link research-more" type="button" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
                  Show more periods
                </button>
              )}
            </>
          ) : <p className="research-empty" role="status">No matching periods in the selected dates.</p>)}
          {previewError && <p className="student-learning-source-error" role="alert">{previewError}</p>}
          {preview && (
            <section ref={chartRef} tabIndex={-1} className="research-preview" aria-label="Sample chart preview">
              <PlacementSampleChart sample={preview} title="Sample D1 chart" caption={sampleCaption(preview)} highlights={searchHighlight} />
            </section>
          )}
        </section>
      </div>
      {comparison.length === 2 && (
        <section className="research-panel research-preview" ref={comparisonRef} tabIndex={-1} aria-labelledby="research-comparison-title">
          <PlacementChartComparison first={comparison[0]} second={comparison[1]} caption={sampleCaption} rashiName={rashiName} pointName={pointName} />
        </section>
      )}
    </form>
  );
}
