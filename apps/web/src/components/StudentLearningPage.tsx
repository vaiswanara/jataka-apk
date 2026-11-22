import { useEffect, useMemo, useRef, useState, type FormEvent, type RefObject } from "react";
import { BookOpen, Compass, Grid2X2, Keyboard, UserRound } from "lucide-react";
import { AYANAMSHAS, type AyanamshaMode } from "../engine/ayanamsha";
import { bhavaFromLagna, getBhavaDetails, getGrahaDetails, type ExplorerChart } from "../lib/bhavaExplorer";
import { BIRTH_PROFILES_STORAGE_KEY, displayBirthDate, PROFILES_CHANGE_EVENT, readBirthProfiles } from "../lib/profiles";
import { formatPlanetName, formatRashiName, readAppSettings } from "../lib/settings";
import { buildManualLearningChart, calculateProfileLearningChart, PRACTICE_PLANETS } from "../lib/studentLearningChart";
import { getTopicStrength } from "../lib/topicStrength";
import SouthIndianKundali from "./SouthIndianKundali";
import ChartPractice from "./ChartPractice";
import TopicStrengthSection, { type StrengthSelection } from "./TopicStrengthSection";
import "../styles/studentLearning.css";

const MANUAL_EXAMPLE = "3 12 9 7 11 8 11 7 4 10";

export default function StudentLearningPage({ practice = false }: { practice?: boolean }) {
  const [settings] = useState(readAppSettings);
  const [profiles, setProfiles] = useState(readBirthProfiles);
  const [source, setSource] = useState<"profile" | "manual">(() => profiles.length ? "profile" : "manual");
  const [profileId, setProfileId] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [manualApplied, setManualApplied] = useState<{ input: string; chart: ExplorerChart }>();
  const [manualError, setManualError] = useState("");
  const profile = source === "profile" ? profiles.find(({ id }) => id === profileId) : undefined;

  useEffect(() => {
    function refreshProfiles() {
      setProfiles(readBirthProfiles());
    }
    function onStorage(event: StorageEvent) {
      if (event.key === BIRTH_PROFILES_STORAGE_KEY || event.key === null) refreshProfiles();
    }
    window.addEventListener(PROFILES_CHANGE_EVENT, refreshProfiles);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(PROFILES_CHANGE_EVENT, refreshProfiles);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const profileResult = useMemo(() => {
    if (!profile) return null;
    try {
      return calculateProfileLearningChart(profile, settings.ayanamsha);
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Check the saved birth details." };
    }
  }, [profile, settings.ayanamsha]);
  const calculatedProfile = profileResult && "chart" in profileResult ? profileResult : null;
  const chart = source === "profile" ? calculatedProfile?.chart : manualApplied?.chart;

  function applyManualChart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setManualApplied({ input: manualInput, chart: buildManualLearningChart(manualInput, { allowOmittedPlanets: !practice }) });
      setManualError("");
    } catch (error) {
      setManualError(error instanceof Error ? error.message : "Check the Rashi numbers and try again.");
    }
  }

  const manualField = {
    id: "student-manual-positions",
    value: manualInput,
    placeholder: MANUAL_EXAMPLE,
    autoComplete: "off",
    "aria-describedby": manualError ? "student-manual-guide student-manual-error" : "student-manual-guide",
    "aria-invalid": Boolean(manualError),
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setManualInput(event.target.value);
      setManualError("");
    },
  };

  return (
    <main className={practice ? "student-learning-page chart-practice-page" : "student-learning-page"}>
      {practice ? (
        <h1 className="chart-practice-title">Chart Practice</h1>
      ) : (
        <header className="student-learning-header">
          <div className="student-learning-header-icon"><BookOpen size={28} aria-hidden="true" /></div>
          <div>
            <h1>Bhava Explorer</h1>
            <p>Explore a Rashi chart and study Bhava, Karaka and Bhava lord strengths.</p>
          </div>
        </header>
      )}
      <section className="student-learning-source student-learning-details" aria-labelledby="student-chart-source">
        <h2 className={practice ? "student-learning-visually-hidden" : undefined} id="student-chart-source">Chart source</h2>
        <div className="student-learning-modes student-learning-source-modes" role="group" aria-label="Chart source">
          <button type="button" aria-pressed={source === "profile"} onClick={() => setSource("profile")}>
            <UserRound size={18} aria-hidden="true" /> Saved Profile
          </button>
          <button type="button" aria-pressed={source === "manual"} onClick={() => setSource("manual")}>
            <Keyboard size={18} aria-hidden="true" /> Manual Practice
          </button>
        </div>
        {source === "profile" ? (
          profiles.length > 0 ? (
            <div className="student-learning-source-fields">
              <label htmlFor="student-profile">Birth profile</label>
              <select id="student-profile" value={profile?.id ?? ""} onChange={(event) => setProfileId(event.target.value)}>
                <option value="">Select a saved profile</option>
                {profiles.map(({ id, name, date }) => (
                  <option key={id} value={id}>{name} · {displayBirthDate(date)}</option>
                ))}
              </select>
              {profile && calculatedProfile && (
                <p role="status">
                  {displayBirthDate(profile.date)} · {profile.time} · {calculatedProfile.placeName}
                </p>
              )}
              {profileResult && "error" in profileResult && (
                <p className="student-learning-source-error" role="alert">Could not calculate this profile. {profileResult.error}</p>
              )}
            </div>
          ) : <p>No saved profiles yet. Add one in Profiles or choose Manual Practice.</p>
        ) : (
          <form className="student-learning-source-fields" onSubmit={applyManualChart}>
            {!practice && <label htmlFor="student-manual-positions">Rashi numbers</label>}
            {practice ? (
              <div className="chart-practice-manual-row">
                <label htmlFor="student-manual-positions">Planet positions (La, Su, Ch, Ku, Bu, Gu, Sk, Sa, Ra, Ke)</label>
                <input {...manualField} />
                <button className="student-learning-apply" type="submit">Apply</button>
              </div>
            ) : (
              <>
                <p id="student-manual-guide">
                  Enter 10 entries in this order: <strong>La, Su, Ch, Ku, Bu, Gu, Sk, Sa, Ra, Ke</strong>.
                  Use spaces or commas. Lagna requires a Rashi number from Mesha (1) to Meena (12).
                  Enter a Rashi number for each planet you want to study, or use <code>-</code> or <code>0</code> to omit it.
                </p>
                <div className="student-learning-manual-entry">
                  <textarea {...manualField} rows={2} />
                  <button className="student-learning-apply" type="submit">Apply Chart</button>
                </div>
              </>
            )}
            {practice && <p id="student-manual-guide">Enter Rashi numbers from Mesha (1) to Meena (12), separated by spaces or commas.</p>}
            {manualError && <p id="student-manual-error" className="student-learning-source-error" role="alert">{manualError}</p>}
            <div className="student-learning-example">
              {!practice && <p>Partial example <code>2 - 0 6 - 7 0 6 - 0</code></p>}
              <button className="student-learning-detail-link" type="button" onClick={() => {
                setManualInput(MANUAL_EXAMPLE);
                setManualError("");
                if (practice) setManualApplied({ input: MANUAL_EXAMPLE, chart: buildManualLearningChart(MANUAL_EXAMPLE) });
              }}>{practice ? "Use example" : "Use full example"}</button>
            </div>
            {manualApplied && (
              <p role="status">{manualInput === manualApplied.input
                ? "Manual practice chart applied."
                : `Showing the last applied chart. Select ${practice ? "Apply" : "Apply Chart"} to use the new entries.`}</p>
            )}
          </form>
        )}
      </section>
      {chart && (practice ? (
        <ChartPractice
          key={source === "profile" ? JSON.stringify(profile) : manualApplied?.input}
          chart={chart}
          settings={settings}
          source={source}
        />
      ) : (
        <LearningChartStudy
          chart={chart}
          settings={settings}
          ayanamshaMode={calculatedProfile?.chart.ayanamshaMode}
          partial={source === "manual" && chart.planets.length < PRACTICE_PLANETS.length}
        />
      ))}
    </main>
  );
}

function LearningChartStudy({ chart, settings, ayanamshaMode, partial }: {
  chart: ExplorerChart;
  settings: ReturnType<typeof readAppSettings>;
  ayanamshaMode?: AyanamshaMode;
  partial: boolean;
}) {
  const [selection, setSelection] = useState<StrengthSelection>({ bhava: 7, karaka: "Venus" });
  const [showEvidence, setShowEvidence] = useState(false);
  const chartRef = useRef<HTMLElement>(null);
  const result = getTopicStrength(chart, { primaryBhavas: [selection.bhava], karakas: [selection.karaka] });

  return (
    <>
      {partial && <p role="status">This partial chart shows placements, aspects and relationships for the planets you entered.</p>}
      <ChartExplorers
        chart={chart}
        settings={settings}
        ayanamshaMode={ayanamshaMode}
        chartRef={chartRef}
        evidence={showEvidence ? {
          house: result.houses[0],
          karaka: selection.karaka,
          karakaRasi: result.planets.get(selection.karaka)?.strength?.rasiIndex,
        } : undefined}
        onDismissEvidence={() => setShowEvidence(false)}
      />
      <TopicStrengthSection
        selection={selection}
        result={result}
        settings={settings}
        onSelectionChange={setSelection}
        onShowEvidence={() => {
          setShowEvidence(true);
          chartRef.current?.focus({ preventScroll: true });
          chartRef.current?.scrollIntoView({ block: "start" });
        }}
      />
    </>
  );
}

function ChartExplorers({
  chart,
  settings,
  ayanamshaMode,
  chartRef,
  evidence,
  onDismissEvidence,
}: {
  chart: ExplorerChart;
  settings: ReturnType<typeof readAppSettings>;
  ayanamshaMode?: AyanamshaMode;
  chartRef: RefObject<HTMLElement | null>;
  evidence?: {
    house: ReturnType<typeof getTopicStrength>["houses"][number];
    karaka: string;
    karakaRasi?: number;
  };
  onDismissEvidence: () => void;
}) {
  const lagna = chart.ascendant.rasiIndex;
  const [selectedBhava, setSelectedBhava] = useState(1);
  const selectedRasi = evidence?.house.rasiIndex ?? (lagna + selectedBhava - 1) % 12;
  const [selectedPlanet, setSelectedPlanet] = useState("Jupiter");
  const [explorer, setExplorer] = useState<"bhava" | "graha">("bhava");
  const detailsHeading = useRef<HTMLHeadingElement>(null);
  const details = evidence?.house ?? getBhavaDetails(chart, selectedRasi);
  const planet = chart.planets.find((position) => position.name === selectedPlanet) ?? chart.planets[0];
  const graha = planet && getGrahaDetails(chart, planet);
  const showingGraha = !evidence && explorer === "graha";
  const rashiName = (index: number) => formatRashiName(index, settings.rashiNaming);
  const planetName = (name: string) => formatPlanetName(name, settings.planetNaming);
  const ayanamsha = AYANAMSHAS.find((mode) => mode.value === ayanamshaMode)?.label;
  const markers = evidence ? [
    { symbol: `B${details.bhava}`, style: "selected", label: `Selected Bhava ${details.bhava}`, rasi: selectedRasi },
    { symbol: "K", style: "karaka", label: `Karaka · ${planetName(evidence.karaka)}`, rasi: evidence.karakaRasi },
    { symbol: "L", style: "lord", label: `Bhava lord · ${planetName(details.lordName)}`, rasi: details.lordRasiIndex },
  ] : [];

  function showBhava(index: number) {
    onDismissEvidence();
    setSelectedBhava(bhavaFromLagna(index, lagna));
    setExplorer("bhava");
  }

  function showGraha(name: string) {
    onDismissEvidence();
    setSelectedPlanet(name);
    setExplorer("graha");
  }

  const planetButton = (name: string) => (
    <button
      className="student-learning-detail-link"
      type="button"
      onClick={() => {
        showGraha(name);
        detailsHeading.current?.focus();
      }}
    >
      {planetName(name)}
    </button>
  );

  const bhavaButton = (index: number, bhava: number) => (
    <button
      className="student-learning-detail-link"
      type="button"
      onClick={() => {
        showBhava(index);
        detailsHeading.current?.focus();
      }}
    >
      {rashiName(index)} · Bhava {bhava}
    </button>
  );

  return (
    <section id="student-learning-chart" ref={chartRef} tabIndex={-1} aria-labelledby="student-explorer-heading">
      <div className="student-learning-modes" role="group" aria-label="Chart explorers">
        <button type="button" aria-pressed={!evidence && !showingGraha} onClick={() => showBhava(selectedRasi)}>
          <Grid2X2 size={18} aria-hidden="true" /> Bhava Explorer
        </button>
        <button type="button" aria-pressed={showingGraha} onClick={() => showGraha(planet?.name ?? selectedPlanet)}>
          <Compass size={18} aria-hidden="true" /> Graha Explorer
        </button>
      </div>
      <div className="student-learning-intro">
        <div>
          <h2 id="student-explorer-heading">
            {evidence ? "Threefold Strength on the Chart" : showingGraha ? "Explore a Graha" : "Explore a Bhava"}
          </h2>
          {evidence ? (
            <p>Find the selected Bhava, Karaka and Bhava lord in the marked Rashis.</p>
          ) : showingGraha ? (
            <p>Select a planet to see where it sits, which Bhavas it rules, and where it casts full aspects.</p>
          ) : (
            <p>Select a Rashi. Count clockwise from {rashiName(lagna)} (Lagna), starting at 1.</p>
          )}
        </div>
        {showingGraha && planet && (
          <label className="student-learning-planet-picker">
            Planet
            <select value={planet.name} onChange={(event) => setSelectedPlanet(event.target.value)}>
              {chart.planets.map(({ name }) => <option key={name} value={name}>{planetName(name)}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="student-learning-layout">
        <figure className="student-learning-chart" data-evidence={evidence ? true : undefined}>
          <SouthIndianKundali
            title={ayanamsha ? "Profile Rashi chart" : "Manual practice Rashi chart"}
            divisionLabel="D1"
            centerTitle={ayanamsha ? "Profile Rashi Chart" : "Manual Practice Chart"}
            rasiMap={chart.d1RasiMap}
            ascendantRasiIndex={lagna}
            showDegrees={false}
            getPlanetClassName={evidence ? (name) => [
              name === evidence.karaka && "student-learning-planet-karaka",
              name === details.lordName && "student-learning-planet-lord",
            ].filter(Boolean).join(" ") : undefined}
            signSelection={{
              selectedRasiIndex: showingGraha ? (graha?.rasiIndex ?? selectedRasi) : selectedRasi,
              onSelect: showBhava,
              getLabel: (index) => {
                const aspect = graha?.aspects?.find((entry) => entry.rasiIndex === index);
                return [
                  rashiName(index),
                  `Bhava ${bhavaFromLagna(index, lagna)}`,
                  index === lagna && "Lagna",
                  !evidence && !showingGraha && index === details.lordRasiIndex && "Selected Bhava lord is here",
                  showingGraha && index === graha?.rasiIndex && "Selected planet is here",
                  showingGraha && aspect && `Receives aspect ${aspect.number}`,
                  ...markers.filter(({ rasi }) => rasi === index).map(({ label }) => label),
                ].filter(Boolean).join(", ");
              },
              renderLabel: (index) => {
                const aspect = graha?.aspects?.find((entry) => entry.rasiIndex === index);
                return (
                  <span className="student-learning-markers">
                    {evidence ? (
                      markers.filter(({ rasi }) => rasi === index).map(({ symbol, style }) => (
                        <span className={`student-learning-${style}`} key={symbol}>{symbol}</span>
                      ))
                    ) : showingGraha ? (
                      <>
                        {index === graha?.rasiIndex && <span className="student-learning-selected">G</span>}
                        {aspect && <span className="student-learning-aspect">D{aspect.number}</span>}
                      </>
                    ) : (
                      <>
                        {index === selectedRasi && <span className="student-learning-selected">B{details.bhava}</span>}
                        {index === details.lordRasiIndex && <span className="student-learning-lord">L</span>}
                      </>
                    )}
                  </span>
                );
              },
            }}
          />
          <figcaption>
            {evidence ? (
              markers.map(({ symbol, style, label, rasi }) => (
                <span key={symbol}><b className={`student-learning-${style}`}>{symbol}</b> {label}
                  {rasi === undefined ? " (placement unavailable)" : ` · ${rashiName(rasi)}`}
                </span>
              ))
            ) : showingGraha ? (
              <>
                <span><b className="student-learning-selected">G</b> Selected planet</span>
                <span><b className="student-learning-aspect">D</b> Followed by the aspect number</span>
              </>
            ) : (
              <>
                <span><b className="student-learning-selected">B{details.bhava}</b> Selected Bhava</span>
                <span><b className="student-learning-lord">L</b> Bhava lord's location</span>
              </>
            )}
            <span><b>La</b> Lagna</span>
          </figcaption>
        </figure>
        <section className="student-learning-details" aria-live="polite" aria-atomic="true">
          <h3 ref={detailsHeading} tabIndex={-1}>
            {showingGraha ? (planet ? planetName(planet.name) : "Graha details") : `Bhava ${details.bhava}`}
          </h3>
          {showingGraha ? (planet && graha ? (
            <dl>
              <div><dt>Rashi and Bhava</dt><dd>{bhavaButton(graha.rasiIndex, graha.bhava)}</dd></div>
              {planet.degMin && <div><dt>Degree within Rashi</dt><dd>{planet.degMin}</dd></div>}
              {planet.nakshatraName && (
                <div><dt>Nakshatra and Pada</dt><dd>{planet.nakshatraName} · Pada {planet.pada}</dd></div>
              )}
              <div>
                <dt>Planets in the same Rashi</dt>
                <dd>{graha.sameRashi.length ? (
                  <ul>{graha.sameRashi.map(({ name }) => <li key={name}>{planetButton(name)}</li>)}</ul>
                ) : "No other planets"}</dd>
              </div>
              <div>
                <dt>Bhavas ruled</dt>
                <dd>{graha.ruled.length ? (
                  <ul>{graha.ruled.map(({ rasiIndex, bhava }) => (
                    <li key={rasiIndex}>{bhavaButton(rasiIndex, bhava)}</li>
                  ))}</ul>
                ) : "No rulership in the chart's Rashi lordship table."}</dd>
              </div>
              <div>
                <dt>Full Graha Drishtis cast</dt>
                <dd>{graha.aspects ? (
                  <ul>{graha.aspects.map(({ number, rasiIndex, bhava }) => (
                    <li key={number}>Aspect {number} · {bhavaButton(rasiIndex, bhava)}</li>
                  ))}</ul>
                ) : "Aspect rules unavailable for this planet."}</dd>
              </div>
            </dl>
          ) : <p>Enter a planet’s Rashi number to see its details here.</p>) : (
            <dl>
              <div><dt>Rashi</dt><dd>{rashiName(selectedRasi)}</dd></div>
              <div><dt>Rashi lord</dt><dd>{details.lordRasiIndex === undefined ? planetName(details.lordName) : planetButton(details.lordName)}</dd></div>
              <div>
                <dt>Lord’s location</dt>
                <dd>{details.lordRasiIndex === undefined || details.lordBhava === undefined
                  ? "Placement not entered"
                  : bhavaButton(details.lordRasiIndex, details.lordBhava)}</dd>
              </div>
              <div>
                <dt>Planets in this Bhava</dt>
                <dd>{details.occupants.length ? (
                  <ul>{details.occupants.map(({ name }) => <li key={name}>{planetButton(name)}</li>)}</ul>
                ) : "No planets"}</dd>
              </div>
              <div>
                <dt>Graha Drishtis</dt>
                <dd>
                  {details.aspects.length > 0 ? (
                    <ul>
                      {details.aspects.map(({ planet, number }) => (
                        <li key={planet}>{planetButton(planet)} · Aspect {number}</li>
                      ))}
                    </ul>
                  ) : "No full aspects from Sun through Saturn."}
                  <small>Rahu and Ketu aspects unavailable · rule pending</small>
                </dd>
              </div>
            </dl>
          )}
        </section>
      </div>
      <p className="student-learning-ayanamsha">
        {ayanamsha ? `Ayanamsha · ${ayanamsha}` : "Manual chart uses Rashi positions. Degree, Nakshatra and Pada require exact longitudes."}
      </p>
    </section>
  );
}
