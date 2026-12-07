import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Keyboard, Orbit, UserRound } from "lucide-react";
import { AYANAMSHAS } from "../engine/ayanamsha";
import { cityByKey, getAllCities } from "../engine/cities";
import { computeAshtakavarga, type PlanetRow } from "../engine/panchangam";
import { bhavaFromLagna, getBhavaDetails, getGrahaDetails, type ExplorerChart } from "../lib/bhavaExplorer";
import { DAY_MS } from "../lib/calendarToolMath";
import { CASE_STUDIES_UPDATED_EVENT, getAllCaseStudyPacks, type CaseStudyPack } from "../lib/caseStudyPacks";
import type { BacktestEvent } from "../lib/eventBacktester";
import { birthUtcOffsetHours, formatClock, formatDate, oppositeRashiIndex, utcOffsetHours } from "../lib/format";
import { computeTransitChart, computeVimshottariDashaTree, getNakshatraAndPada, type JatakaCalculationResult, type TransitCalculationResult } from "../lib/jataka";
import { DASHA_GOCHARA_FINDER_TITLE } from "../lib/navigationSections";
import { displayBirthDate, readBirthProfiles, type BirthProfile } from "../lib/profiles";
import { REMOTE_PRESETS_UPDATED_EVENT } from "../lib/remotePresets";
import { formatPlanetName, formatPlanetShortName, formatRashiName, readAppSettings } from "../lib/settings";
import { buildLearningChartFromPlacements, calculateProfileLearningChart, PRACTICE_POINTS, type PracticePlacements } from "../lib/studentLearningChart";
import BhavaTimingFinder, { type TimingFinderProps, type TimingReference } from "./BhavaTimingFinder";
import DoubleTransitFinder from "./DoubleTransitFinder";
import DashaGocharaHelp from "./DashaGocharaHelp";
import EventBacktester from "./EventBacktester";
import PlanetPlacementGraph from "./PlanetPlacementGraph";
import SouthIndianKundali from "./SouthIndianKundali";
import "../styles/studentLearning.css";
import "../styles/dashaGocharaLab.css";

const FICTIONAL_CHART: BirthProfile = {
  id: "dasha-lab-fictional-chart", name: "Fictional practice chart", gender: "",
  date: "1996-08-15", time: "10:30", cityKey: "bengaluru",
};

const HOUR_MS = 3_600_000;
const dateAtDay = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);
const dayOfDate = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_MS;
type StudyChart = Omit<ReturnType<typeof calculateProfileLearningChart>, "chart"> & {
  chart: ExplorerChart &
    Pick<JatakaCalculationResult, "ayanamshaMode" | "mahadashas"> &
    Partial<Pick<JatakaCalculationResult, "ashtakavarga">> & {
      moonPosition: { rasiIndex: number; longitude?: number; nakshatraIndex?: number };
    };
};
type StudySource = Pick<BirthProfile, "id" | "date" | "time">;
type LabSettings = ReturnType<typeof readAppSettings>;
type ManualDraft = Pick<BirthProfile, "date" | "time" | "cityKey"> & { moonDegree: string; placements: PracticePlacements };
const EDITABLE_POINTS = PRACTICE_POINTS.filter((point) => point !== "Ketu");

function wallClockDate(instant: Date, location: StudyChart) {
  const offset = location.fixedOffset ?? utcOffsetHours(location.timeZone, instant);
  return new Date(instant.getTime() + Math.round(offset * HOUR_MS)).toISOString().slice(0, 10);
}

const LAB_TABS = [
  ["finder", "Bhava Timing Finder"],
  ["timeline", "Study Timeline"],
  ["backtester", "Event Backtester"],
] as const;

const MANUAL_AV_PLANETS: ReadonlyArray<{ id: number; name: keyof PracticePlacements }> = [
  { id: 0, name: "Sun" },
  { id: 1, name: "Moon" },
  { id: 2, name: "Mars" },
  { id: 3, name: "Mercury" },
  { id: 4, name: "Jupiter" },
  { id: 5, name: "Venus" },
  { id: 6, name: "Saturn" },
];

function studyInstant(date: string, time: string, location: StudyChart) {
  const offset = birthUtcOffsetHours(date, time, location.timeZone, location.fixedOffset);
  return new Date(Date.parse(`${date}T${time}Z`) - Math.round(offset * HOUR_MS));
}

export default function DashaGocharaLab() {
  const [profiles] = useState(readBirthProfiles);
  const [caseStudies, setCaseStudies] = useState<CaseStudyPack[]>(getAllCaseStudyPacks);
  const [profileId, setProfileId] = useState("");
  const [settings] = useState(readAppSettings);
  const [source, setSource] = useState<"profile" | "manual">("profile");
  const [draft, setDraft] = useState<ManualDraft>({ date: "", time: "", cityKey: settings.defaultCityKey, moonDegree: "", placements: {} });
  const [manual, setManual] = useState<{ profile: StudySource; study: StudyChart; draft: ManualDraft }>();
  const [manualError, setManualError] = useState("");
  const [cities] = useState(getAllCities);
  const [tab, setTab] = useState<(typeof LAB_TABS)[number][0]>(LAB_TABS[0][0]);

  useEffect(() => {
    const refresh = () => setCaseStudies(getAllCaseStudyPacks());
    window.addEventListener(REMOTE_PRESETS_UPDATED_EVENT, refresh);
    window.addEventListener(CASE_STUDIES_UPDATED_EVENT, refresh);
    return () => {
      window.removeEventListener(REMOTE_PRESETS_UPDATED_EVENT, refresh);
      window.removeEventListener(CASE_STUDIES_UPDATED_EVENT, refresh);
    };
  }, []);

  const activeCaseStudy = caseStudies.find((pack) => pack.profile.id === profileId);
  const profile =
    profiles.find(({ id }) => id === profileId) ??
    activeCaseStudy?.profile ??
    FICTIONAL_CHART;
  const result = useMemo(() => {
    if (source !== "profile") return {};
    try {
      return { study: calculateProfileLearningChart(profile, settings.ayanamsha) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Check the saved birth details." };
    }
  }, [profile, settings.ayanamsha, source]);
  const active = source === "profile" ? result.study && { profile, study: result.study } : manual;
  const placements = { ...draft.placements, Ketu: oppositeRashiIndex(draft.placements.Rahu) };

  function updateDraft(fields: Partial<ManualDraft>) {
    setDraft((current) => ({ ...current, ...fields }));
    setManualError("");
  }

  function loadExample() {
    try {
      const { chart } = calculateProfileLearningChart(FICTIONAL_CHART, settings.ayanamsha);
      const { date, time, cityKey } = FICTIONAL_CHART;
      updateDraft({ date, time, cityKey, moonDegree: String(chart.moonPosition.degInRasi),
        placements: Object.fromEntries([chart.ascendant, ...chart.planets].map(({ name, rasiIndex }) => [name, rasiIndex])) });
    } catch (error) {
      setManualError(error instanceof Error ? error.message : "Could not load the practice example.");
    }
  }

  function applyManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const { date, time, cityKey, moonDegree } = draft;
      const moonRashi = placements.Moon;
      const degree = Number(moonDegree);
      if (placements.Lagna === undefined || moonRashi === undefined) throw new Error("Place Lagna and the Moon on the chart.");
      if (!moonDegree.trim() || !Number.isFinite(degree) || degree < 0 || degree >= 30) throw new Error("Enter the Moon’s degrees within its Rashi, from 0 up to (but below) 30.");
      const city = cityByKey(cityKey);
      const birthOffset = birthUtcOffsetHours(date, time, city.timeZone);
      const birthInstant = new Date(Date.parse(`${date}T${time}Z`) - Math.round(birthOffset * HOUR_MS));
      const moonLon = moonRashi * 30 + degree;
      const { mahadashas } = computeVimshottariDashaTree(moonLon, birthInstant);
      const hasAllSevenPlanets = MANUAL_AV_PLANETS.every(({ name }) => placements[name] !== undefined);
      const ashtakavarga = hasAllSevenPlanets
        ? computeAshtakavarga(
            placements.Lagna * 30 + 15,
            MANUAL_AV_PLANETS.map(({ id, name }): PlanetRow => ({
              id,
              name,
              longitude: name === "Moon" ? moonLon : (placements[name]! * 30 + 15),
              latitude: 0,
              distance: 1,
              speed: 1,
              isRetrograde: false,
              isCombust: false,
              dignity: "",
            })),
          )
        : undefined;
      const chart = {
        ...buildLearningChartFromPlacements(placements),
        moonPosition: { rasiIndex: moonRashi, longitude: moonLon, nakshatraIndex: getNakshatraAndPada(moonLon).index },
        mahadashas,
        ayanamshaMode: settings.ayanamsha,
        ashtakavarga,
      };
      const id = `manual:${JSON.stringify([date, time, cityKey, degree, settings.ayanamsha, ...PRACTICE_POINTS.map((point) => placements[point])])}`;
      setManual({ profile: { id, date, time }, study: { chart, placeName: city.name, latitude: city.latitude,
        longitude: city.longitude, timeZone: city.timeZone, fixedOffset: undefined }, draft });
      setManualError("");
    } catch (error) {
      setManualError(error instanceof Error ? error.message : "Check the manual birth details.");
    }
  }

  return (
    <main className="dasha-lab">
      <header className="dasha-lab-header">
        <span className="dasha-lab-icon"><Orbit aria-hidden="true" size={28} /></span>
        <div className="dasha-lab-header-title">
          <h1>{DASHA_GOCHARA_FINDER_TITLE}</h1>
          <p>Compare Vimshottari periods and transits at the same moment.</p>
        </div>
        <DashaGocharaHelp />
      </header>
      <section className="dasha-lab-panel" aria-labelledby="dasha-lab-source">
        <div className="dasha-lab-section-heading dasha-lab-source-heading">
          <h2 id="dasha-lab-source">Chart source</h2>
          <div className="student-learning-modes" role="group" aria-label="Chart source">
            <button type="button" aria-pressed={source === "profile"} onClick={() => setSource("profile")}><UserRound size={17} aria-hidden="true" /> Saved Profile</button>
            <button type="button" aria-pressed={source === "manual"} onClick={() => setSource("manual")}><Keyboard size={17} aria-hidden="true" /> Manual Input</button>
          </div>
        </div>
        {source === "profile" ? <div className="dasha-lab-source">
          <label>
            Birth chart
            <select value={profileId} onChange={(event) => setProfileId(event.target.value)}>
              <option value="">Fictional practice chart</option>
              {profiles.length > 0 && (
                <optgroup label="Saved Profiles">
                  {profiles.map(({ id, name, date }) => <option key={id} value={id}>{name} · {displayBirthDate(date)}</option>)}
                </optgroup>
              )}
              {caseStudies.length > 0 && (
                <optgroup label="Research Case-Study Packs">
                  {caseStudies.map((pack) => (
                    <option key={pack.id} value={pack.profile.id}>
                      {pack.title} · {displayBirthDate(pack.profile.date)}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          {result.study && (
            <p className="dasha-lab-muted">
              {displayBirthDate(profile.date)} · {profile.time} · {result.study.placeName}
              <br />{AYANAMSHAS.find(({ value }) => value === result.study.chart.ayanamshaMode)?.label}
            </p>
          )}
          {result.error && <p role="alert">Could not calculate this birth chart. {result.error}</p>}
        </div> : <form className="dasha-lab-manual" onSubmit={applyManual}>
          <PlanetPlacementGraph points={PRACTICE_POINTS} editablePoints={EDITABLE_POINTS} initialPoint="Lagna" placements={placements}
            onChange={(point, rashi) => updateDraft({ placements: { ...draft.placements, [point]: rashi } })}
            rashiName={(rashi) => formatRashiName(rashi, settings.rashiNaming)}
            pointName={(point) => formatPlanetName(point, settings.planetNaming)}
            shortName={(point) => formatPlanetShortName(point, "sanskrit")}
            hint="Select a graha, then its Rashi. Place Lagna and the Moon. Ketu follows Rahu automatically."
            centerTitle="Manual birth chart" unplacedLabel="Unplaced" />
          <div className="dasha-lab-manual-details">
            <div className="dasha-lab-manual-fields">
              <label>Birth date<input type="date" required value={draft.date} onInput={(event) => updateDraft({ date: event.currentTarget.value })} /></label>
              <label>Birth time<input type="time" required step={1} value={draft.time} onInput={(event) => updateDraft({ time: event.currentTarget.value })} /></label>
              <label>Birth city<select value={draft.cityKey} onChange={(event) => updateDraft({ cityKey: event.target.value })}>
                {cities.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
              </select></label>
              <label>Moon degrees within Rashi<input type="number" required min={0} step="any" inputMode="decimal" placeholder="e.g. 12.5"
                value={draft.moonDegree} onInput={(event) => updateDraft({ moonDegree: event.currentTarget.value })} /></label>
            </div>
            <p className="dasha-lab-muted">Use the Moon’s sidereal degrees for {AYANAMSHAS.find(({ value }) => value === settings.ayanamsha)?.label}. Study times use the birth city’s time zone.</p>
            <div className="dasha-lab-manual-actions">
              <button type="submit" className="dasha-lab-primary">Apply Chart</button>
              <button type="button" className="student-learning-detail-link" onClick={loadExample}>Load practice example</button>
            </div>
            {manualError && <p role="alert">{manualError}</p>}
            {manual && <p className="dasha-lab-muted" role="status">{manual.draft === draft ? "Manual chart applied." : "Showing the last applied chart. Apply to use your changes."}</p>}
          </div>
        </form>}
      </section>
      {active && (
        <LabStudy
          key={active.profile.id}
          profile={active.profile}
          fullProfile={source === "profile" ? profile : { id: active.profile.id, name: "Manual Chart", gender: "", date: active.profile.date, time: active.profile.time, cityKey: manual?.draft.cityKey ?? settings.defaultCityKey }}
          study={active.study}
          settings={settings}
          tab={tab}
          onChangeTab={setTab}
          caseStudy={source === "profile" ? activeCaseStudy : undefined}
          caseStudies={caseStudies}
          savedProfiles={profiles}
          onSelectCaseStudy={(pack) => {
            setSource("profile");
            setProfileId(pack.profile.id);
          }}
          onSwapPerson={(nextProfileId, evt) => {
            try {
              const key = `ejataka-dasha-backtest-events:${nextProfileId}`;
              const raw = localStorage.getItem(key);
              const existing: BacktestEvent[] = raw ? JSON.parse(raw) : [];
              const list = Array.isArray(existing) ? existing : [];
              const linkedId = profiles.some((p) => p.id === profile.id) ? profile.id : undefined;
              const isSwappingOtherParent = evt.otherParentProfileId === nextProfileId;
              const matchIdx = list.findIndex((item) => item.date === evt.date && item.category === evt.category);
              const swappedEvt: BacktestEvent = isSwappingOtherParent
                ? { ...evt, otherParentProfileId: linkedId }
                : { ...evt, relatedProfileId: linkedId };
              const nextList =
                matchIdx >= 0
                  ? list.map((item, idx) =>
                      idx === matchIdx
                        ? isSwappingOtherParent
                          ? { ...item, otherParentProfileId: linkedId }
                          : { ...item, relatedProfileId: linkedId }
                        : item,
                    )
                  : [...list, swappedEvt];
              localStorage.setItem(key, JSON.stringify(nextList));
            } catch {
              // Ignore storage errors
            }
            setSource("profile");
            setProfileId(nextProfileId);
          }}
        />
      )}
    </main>
  );
}

function LabStudy({ profile, fullProfile, study, settings, tab, onChangeTab, caseStudy, caseStudies, savedProfiles, onSelectCaseStudy, onSwapPerson }: {
  profile: StudySource;
  fullProfile: BirthProfile;
  study: StudyChart;
  settings: LabSettings;
  tab: (typeof LAB_TABS)[number][0];
  onChangeTab: (tab: (typeof LAB_TABS)[number][0]) => void;
  caseStudy?: CaseStudyPack;
  caseStudies: CaseStudyPack[];
  savedProfiles: BirthProfile[];
  onSelectCaseStudy: (pack: CaseStudyPack) => void;
  onSwapPerson: (nextProfileId: string, event: BacktestEvent) => void;
}) {
  const { chart, timeZone, fixedOffset } = study;
  const firstDay = dayOfDate(profile.date);
  const lastDay = dayOfDate(wallClockDate(chart.mahadashas[chart.mahadashas.length - 1].endDate, study));
  const today = wallClockDate(new Date(), study);
  const initialDate = dateAtDay(Math.min(lastDay, Math.max(firstDay, dayOfDate(today))));
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState("12:00");
  const [reference, setReference] = useState<TimingReference>("lagna");
  const [backtestReference, setBacktestReference] = useState<TimingReference>("moon");
  const [focusSign, setFocusSign] = useState<number>();
  const setTab = onChangeTab;
  const tabRefs = useRef<Partial<Record<(typeof LAB_TABS)[number][0], HTMLButtonElement | null>>>({});
  const chartDialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<{
    instant: number; transitRashi?: number; natalRashi?: number; bhava?: number; title?: string;
    transit?: TransitCalculationResult; error?: string;
  }>();
  const [previewDivision, setPreviewDivision] = useState<"D1" | "T1">("T1");
  const referenceSign = reference === "lagna" ? chart.ascendant.rasiIndex : chart.moonPosition.rasiIndex;
  const selectedSign = focusSign ?? referenceSign;
  const house = (rashi: number) => bhavaFromLagna(rashi, referenceSign);
  const name = (planet: string) => formatPlanetName(planet, settings.planetNaming);
  const shortName = (planet: string) => formatPlanetShortName(planet, settings.planetNaming);
  const rashiName = (rashi: number) => formatRashiName(rashi, settings.rashiNaming);
  const dateDay = dayOfDate(date);
  const sliderDay = Number.isFinite(dateDay) ? Math.min(lastDay, Math.max(firstDay, dateDay)) : firstDay;
  const result = useMemo(() => {
    if (!Number.isFinite(dateDay) || dateDay < firstDay || dateDay > lastDay || !time) {
      return { error: "Choose a date within the timeline and enter a local time." };
    }
    let instant: Date;
    try {
      instant = studyInstant(date, time, study);
    } catch {
      return { error: "Choose a valid local date and time. If the clock changes at this time, try another time." };
    }
    try {
      return { instant, transit: computeTransitChart({ date: instant, latitude: study.latitude, longitude: study.longitude, ayanamsha: chart.ayanamshaMode }) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Transit calculation failed." };
    }
  }, [chart.ayanamshaMode, date, dateDay, firstDay, lastDay, study, time]);

  const activePeriod = (period: { startDate: Date; endDate: Date }) => Boolean(
    result.instant && result.instant >= period.startDate && result.instant < period.endDate,
  );
  const maha = chart.mahadashas.find(activePeriod);
  const antar = maha?.antardashas.find(activePeriod);
  const pratyantar = antar?.pratyantardashas.find(activePeriod);
  const levels = [["Mahadasha", maha], ["Antardasha", antar], ["Pratyantardasha", pratyantar]] as const;
  const formatMoment = (instant: Date) => {
    const local = fixedOffset === undefined ? instant : new Date(instant.getTime() + Math.round(fixedOffset * HOUR_MS));
    const zone = fixedOffset === undefined ? timeZone : "UTC";
    return `${formatDate(local.getTime(), zone)} ${formatClock(local.getTime(), zone)}`;
  };
  const transit = result.transit;
  const transitHouses = transit && {
    ascendant: { name: "Reference", rasiIndex: referenceSign },
    planets: transit.planets,
    d1RasiMap: transit.t1RasiMap,
  };
  const selectedHouse = transitHouses && getBhavaDetails(transitHouses, selectedSign);

  function viewMatch(instant: number, transitRashi: number, natalRashi: number, bhava: number) {
    const context = { instant, transitRashi, natalRashi, bhava };
    try {
      setPreview({ ...context, transit: computeTransitChart({ date: new Date(instant), latitude: study.latitude,
        longitude: study.longitude, ayanamsha: chart.ayanamshaMode }) });
    } catch (error) {
      setPreview({ ...context, error: error instanceof Error ? error.message : "Could not calculate the transit chart." });
    }
    setPreviewDivision("T1");
    chartDialog.current?.showModal();
  }

  function viewBacktestChart(event: BacktestEvent, instant: number, eventTransit: TransitCalculationResult) {
    setPreview({ instant, title: event.title, transit: eventTransit });
    setPreviewDivision("T1");
    chartDialog.current?.showModal();
  }

  function inspectInTimeline(eventDate: string, eventTime: string) {
    setDate(eventDate);
    setTime(eventTime || "12:00");
    setTab("timeline");
  }

  const finderProps: TimingFinderProps = {
    chart, firstDate: profile.date, lastDate: dateAtDay(lastDay), initialDate,
    localMidnight: (day) => studyInstant(day, "00:00", study).getTime(),
    formatMoment, planetName: name, rashiName, onView: viewMatch,
  };

  return (
    <>
      <div className="student-learning-modes dasha-lab-tabs" role="tablist" aria-label={`${DASHA_GOCHARA_FINDER_TITLE} views`}>
        {LAB_TABS.map(([id, label], index) => <button key={id} ref={(el) => { tabRefs.current[id] = el; }}
          id={`dasha-tab-${id}`} type="button" role="tab" aria-controls={`dasha-view-${id}`}
          aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}
          onKeyDown={(event) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const next =
              event.key === "Home" ? 0
              : event.key === "End" ? LAB_TABS.length - 1
              : event.key === "ArrowRight" ? (index + 1) % LAB_TABS.length
              : (index - 1 + LAB_TABS.length) % LAB_TABS.length;
            const nextId = LAB_TABS[next][0];
            setTab(nextId);
            tabRefs.current[nextId]?.focus();
          }}>{label}</button>)}
      </div>
      <div id="dasha-view-finder" className="dasha-lab-finder-view" role="tabpanel" aria-labelledby="dasha-tab-finder" hidden={tab !== "finder"}>
        <BhavaTimingFinder {...finderProps} />
        <DoubleTransitFinder {...finderProps} />
      </div>
      <div id="dasha-view-timeline" className="dasha-lab-timeline-view" role="tabpanel" aria-labelledby="dasha-tab-timeline" hidden={tab !== "timeline"}>
      <section className="dasha-lab-panel" aria-labelledby="dasha-lab-timeline">
        <div className="dasha-lab-section-heading">
          <h2 id="dasha-lab-timeline">Study timeline</h2>
          <p>Transit location · {study.placeName} · {fixedOffset === undefined ? timeZone : `UTC${fixedOffset >= 0 ? "+" : ""}${fixedOffset} hours`}</p>
        </div>
        <div className="dasha-lab-timeline-fields">
          <label>Study date<input type="date" min={profile.date} max={dateAtDay(lastDay)} value={date} onInput={(event) => setDate(event.currentTarget.value)} /></label>
          <label>Local time<input type="time" step={1} value={time} onInput={(event) => setTime(event.currentTarget.value)} /></label>
          <div className="dasha-lab-date-steps">
            <button type="button" aria-label="Previous day" disabled={sliderDay <= firstDay} onClick={() => setDate(dateAtDay(sliderDay - 1))}><ChevronLeft size={20} /></button>
            <button type="button" disabled={dayOfDate(today) < firstDay || dayOfDate(today) > lastDay} onClick={() => setDate(today)}>Today</button>
            <button type="button" aria-label="Next day" disabled={sliderDay >= lastDay} onClick={() => setDate(dateAtDay(sliderDay + 1))}><ChevronRight size={20} /></button>
          </div>
        </div>
        <input className="dasha-lab-slider" type="range" min={firstDay} max={lastDay} value={sliderDay}
          aria-label="Move through the Vimshottari timeline" aria-valuetext={displayBirthDate(dateAtDay(sliderDay))}
          onChange={(event) => setDate(dateAtDay(Number(event.target.value)))} />
        <div className="dasha-lab-timeline-bounds"><span>{displayBirthDate(profile.date)}</span><span>{displayBirthDate(dateAtDay(lastDay))}</span></div>
        {result.error && <p role="alert">{result.error}</p>}
      </section>

      {transit && transitHouses && selectedHouse && result.instant && (
        <>
          <section className="dasha-lab-panel" aria-labelledby="dasha-lab-periods">
            <div className="dasha-lab-section-heading">
              <h2 id="dasha-lab-periods">Active Vimshottari periods</h2>
              <label>Count houses from
                <select value={reference} onChange={(event) => {
                  setReference(event.target.value === "lagna" ? "lagna" : "moon");
                  setFocusSign(undefined);
                }}>
                  <option value="lagna">Janma Lagna · {rashiName(chart.ascendant.rasiIndex)}</option>
                  <option value="moon">Janma Rashi · {rashiName(chart.moonPosition.rasiIndex)}</option>
                </select>
              </label>
            </div>
            {maha ? <dl className="dasha-lab-periods">
              {levels.map(([label, period]) => {
                const natalLord = chart.planets.find(({ name: planet }) => planet === period?.lord);
                return (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd><strong>{period ? name(period.lord) : "Unavailable"}</strong>
                      {natalLord && <span>Natal house {house(natalLord.rasiIndex)} · {rashiName(natalLord.rasiIndex)}</span>}
                      {period && <small>{formatMoment(period.startDate)} → {formatMoment(period.endDate)}</small>}
                    </dd>
                  </div>
                );
              })}
            </dl> : <p>No active period at this time. Choose a time from birth through the end of the first Vimshottari cycle.</p>}
          </section>

          <div className="dasha-lab-charts">
            <section className="dasha-lab-panel" aria-labelledby="dasha-lab-natal">
              <h2 id="dasha-lab-natal">Birth chart</h2>
              <SouthIndianKundali title="Birth chart" divisionLabel="D1" centerTitle="Natal placements" rasiMap={chart.d1RasiMap}
                ascendantRasiIndex={chart.ascendant.rasiIndex} showDegrees={false} getPlanetShortName={shortName} />
            </section>
            <section className="dasha-lab-panel" aria-labelledby="dasha-lab-transit">
              <h2 id="dasha-lab-transit">Transit chart</h2>
              <SouthIndianKundali title="Transit chart" divisionLabel="T1" centerTitle="Transit placements" rasiMap={transit.t1RasiMap}
                ascendantRasiIndex={transit.ascendant.rasiIndex} showDegrees={false} getPlanetShortName={shortName}
                signSelection={{
                  selectedRasiIndex: selectedSign, onSelect: setFocusSign,
                  getLabel: (index) => `${rashiName(index)}, house ${house(index)}`,
                  renderLabel: (index) => <span className="dasha-lab-sign">{rashiName(index)} <b>{house(index)}</b></span>,
                }} />
              <div className="dasha-lab-house" aria-live="polite">
                <strong>{rashiName(selectedSign)} · House {selectedHouse.bhava}</strong>
                <span>Occupants · {selectedHouse.occupants.map(({ name: planet }) => name(planet)).join(", ") || "None"}</span>
                <span>Full aspects received · {selectedHouse.aspects.map(({ planet }) => name(planet)).join(", ") || "None"}</span>
              </div>
            </section>
          </div>

          <section className="dasha-lab-panel" aria-labelledby="dasha-lab-houses">
            <h2 id="dasha-lab-houses">Transit house connections</h2>
            <div className="dasha-lab-table" role="region" aria-labelledby="dasha-lab-houses" tabIndex={0}>
              <table>
                <thead><tr><th scope="col">Graha</th><th scope="col">Transit Rashi</th><th scope="col">Occupied house</th><th scope="col">Houses receiving full aspects</th></tr></thead>
                <tbody>{transit.planets.map((planet) => {
                  const details = getGrahaDetails(transitHouses, planet);
                  const related = details.rasiIndex === selectedSign || details.aspects?.some(({ rasiIndex }) => rasiIndex === selectedSign);
                  return <tr key={planet.name} data-related={related || undefined}>
                    <th scope="row">{name(planet.name)}</th><td>{rashiName(planet.rasiIndex)}</td><td>{details.bhava}</td>
                    <td>{details.aspects?.map(({ bhava }) => bhava).join(", ") ?? "Rule unavailable"}</td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
          </section>

          <StudyObservation key={`${profile.id}:${result.instant.getTime()}`} storageKey={`ejataka-dasha-lab-note:${profile.id}:${result.instant.getTime()}`} />
        </>
      )}
      </div>
      <div id="dasha-view-backtester" className="dasha-lab-backtester-view" role="tabpanel" aria-labelledby="dasha-tab-backtester" hidden={tab !== "backtester"}>
        <EventBacktester
          profileId={profile.id}
          birthDate={profile.date}
          firstDate={profile.date}
          lastDate={dateAtDay(lastDay)}
          chart={chart}
          location={study}
          reference={backtestReference}
          onChangeReference={(nextRef) => setBacktestReference(nextRef)}
          planetName={name}
          rashiName={rashiName}
          onInspectInTimeline={inspectInTimeline}
          onViewChart={viewBacktestChart}
          activeCaseStudy={caseStudy}
          caseStudies={caseStudies}
          savedProfiles={savedProfiles}
          fullProfile={fullProfile}
          onSelectCaseStudy={onSelectCaseStudy}
          onSwapPerson={onSwapPerson}
        />
      </div>
      <dialog ref={chartDialog} id="dasha-lab-result-chart" className="d1-chart-popup-dialog dasha-lab-result-dialog"
        aria-labelledby="dasha-lab-preview-title" onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}>
        <div className="d1-chart-popup-header">
          <div>
            <h2 id="dasha-lab-preview-title" className="d1-chart-person-title">
              {preview?.title ? preview.title : `Bhava ${preview?.bhava ?? ""} chart`}
            </h2>
            {preview && <small>{formatMoment(new Date(preview.instant))}</small>}
          </div>
          <div className="d1-header-actions">
            <div className="d1-d9-toggle" role="group" aria-label="Chart division">
              {(["D1", "T1"] as const).map((division) => <button key={division} type="button" aria-pressed={previewDivision === division}
                className={`d1-d9-btn${previewDivision === division ? " active" : ""}`} onClick={() => setPreviewDivision(division)}>{division}</button>)}
            </div>
            <button type="button" className="loc-modal-close-btn" aria-label="Close chart popup" autoFocus onClick={() => chartDialog.current?.close()}>×</button>
          </div>
        </div>
        {preview && (previewDivision === "D1" || preview.transit) ? <div className="d1-chart-popup-body">
          <SouthIndianKundali title={previewDivision === "D1" ? "Birth chart" : "Transit chart"}
            divisionLabel={previewDivision} centerTitle={previewDivision === "D1" ? "Natal placements" : "Transit placements"}
            rasiMap={previewDivision === "D1" ? chart.d1RasiMap : preview.transit!.t1RasiMap}
            ascendantRasiIndex={previewDivision === "D1" ? chart.ascendant.rasiIndex : preview.transit!.ascendant.rasiIndex}
            showDegrees={false} getPlanetShortName={shortName}
            highlightBadge={
              preview.bhava !== undefined && preview.natalRashi !== undefined && preview.transitRashi !== undefined
                ? {
                    rasiIndex: previewDivision === "D1" ? preview.natalRashi : preview.transitRashi,
                    symbol: String(preview.bhava),
                    title: `Target Bhava ${preview.bhava}`,
                  }
                : undefined
            } />
        </div> : preview?.error && <p role="alert">{preview.error}</p>}
      </dialog>
    </>
  );
}

function StudyObservation({ storageKey }: { storageKey: string }) {
  const [note, setNote] = useState(() => {
    try { return localStorage.getItem(storageKey) ?? ""; } catch { return ""; }
  });
  const [status, setStatus] = useState("");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      localStorage.setItem(storageKey, note.trim());
      setStatus("Observation saved on this device for this chart and time.");
    } catch {
      setStatus("Could not save the observation on this device.");
    }
  }

  return (
    <form className="dasha-lab-panel dasha-lab-observation" onSubmit={save}>
      <label htmlFor="dasha-lab-note">Study observation</label>
      <textarea id="dasha-lab-note" rows={3} maxLength={3000} value={note} onChange={(event) => { setNote(event.target.value); setStatus(""); }}
        placeholder="Which houses connect the active dasha lords and transiting grahas?" />
      <div><button type="submit" className="dasha-lab-primary">Save observation</button><span role="status">{status}</span></div>
    </form>
  );
}
