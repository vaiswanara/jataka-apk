import { useMemo, useState, type ReactNode } from "react";
import { getBhavaDetails, type ExplorerChart } from "../lib/bhavaExplorer";
import { getChartPracticeAnalysis, getPracticeBhavaStrength, getPracticePlacement, practiceGrahaInfluence } from "../lib/chartPractice";
import { formatPlanetName, formatPlanetShortName, formatRashiName, type AppSettings } from "../lib/settings";
import SouthIndianKundali from "./SouthIndianKundali";
import "../styles/chartPractice.css";

const COLUMNS = ["Graha", "Rashi", "Adhipathya", "Strength", "Sthaana", "Samyoga", "Drusti", "P. Maitri"];
const BHAVAS = Array.from({ length: 12 }, (_, index) => index + 1);
type PlanetAnalysis = ReturnType<typeof getChartPracticeAnalysis>["planets"][number];
type AnalysisField = { label: string; value: ReactNode; maitri?: string };

function AnalysisCard({ title, fields }: { title: string; fields: AnalysisField[] }) {
  return (
    <article className="student-learning-details chart-practice-analysis-card">
      <h3>{title}</h3>
      <dl>
        {fields.map(({ label, value, maitri }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd data-maitri={maitri}>{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

function evidenceText(evidence: ReturnType<typeof getPracticePlacement>) {
  return [
    evidence.positive.length > 0 && `Positive${evidence.negativePriority ? " (overridden)" : ""}: ${evidence.positive.join(", ")}`,
    evidence.negative.length > 0 && `Negative: ${evidence.negative.join(", ")}`,
  ].filter(Boolean).join(". ") || "Neutral under the available rules";
}

function StrengthMark({ evidence }: { evidence: ReturnType<typeof getPracticePlacement> }) {
  return <span className="chart-practice-mark" data-mark={evidence.symbol} title={evidenceText(evidence)}>{evidence.symbol}</span>;
}

function AnalysisTable({ heading, children, mobileView }: {
  heading: string;
  children: ReactNode;
  mobileView?: ReactNode;
}) {
  return (
    <section className="chart-practice-section">
      <h2>{heading}</h2>
      <div className="chart-practice-table" data-mobile-alternative={Boolean(mobileView) || undefined} tabIndex={0} role="region" aria-label={heading}>
        <table aria-label={heading}>
          <thead><tr>{COLUMNS.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{children}</tbody>
        </table>
      </div>
      {mobileView}
    </section>
  );
}

export default function ChartPractice({ chart, settings, source }: {
  chart: ExplorerChart;
  settings: AppSettings;
  source: "profile" | "manual";
}) {
  const [bhava, setBhava] = useState(4);
  const [karaka, setKaraka] = useState("Mercury");
  const [selectedPlanet, setSelectedPlanet] = useState("Sun");
  const [selectedAnalysis, setSelectedAnalysis] = useState("lagna");
  const { house, planets } = useMemo(() => getChartPracticeAnalysis(chart, bhava), [chart, bhava]);
  const lagna = chart.ascendant.rasiIndex;
  const lagnaDetails = getBhavaDetails(chart, lagna);
  const rashi = (index: number) => formatRashiName(index, settings.rashiNaming);
  const name = (planet: string) => formatPlanetName(planet, settings.planetNaming);
  const short = (planet: string) => formatPlanetShortName(planet, settings.planetNaming);
  const companions = (occupants: readonly { name: string }[]) =>
    occupants.map(({ name }) => `${short(name)}(${practiceGrahaInfluence(name, chart)})`).join(", ") || "—";
  const aspects = (incoming: typeof house.aspects) =>
    incoming.map(({ planet, number }) => `${short(planet)}(${practiceGrahaInfluence(planet, chart)}) [${number}]`).join(", ") || "—";
  const lordships = (entry: PlanetAnalysis) => entry.ruled.map(({ bhava }) => bhava).sort((a, b) => a - b).join(", ") || "—";
  function maitriDetails(entry: PlanetAnalysis) {
    const { maitri, signLord } = entry;
    if (!maitri) return entry.name === signLord ? "Own sign" : "Rule unavailable";
    const lord = planets.find((planet) => planet.name === signLord);
    return (
      <details className="chart-practice-maitri" key={entry.name}>
        <summary>{short(signLord)}: {maitri.combined}</summary>
        <div className="chart-practice-maitri-explanation">
          <p>
            {name(entry.name)} occupies {rashi(entry.rasiIndex)}. Its Rashi lord is {name(signLord)}
            {lord ? ` in ${rashi(lord.rasiIndex)}` : ""}.
          </p>
          <ol>
            <li><strong>Naisargika (natural):</strong> {maitri.permanent}.</li>
            <li>
              <strong>Tatkalika (temporary):</strong> {maitri.temporary}.
              Count {maitri.distance} signs from {name(entry.name)} to {name(signLord)},
              taking the starting Rashi as 1.
            </li>
            <li><strong>Panchadha (combined):</strong> {maitri.combined}.</li>
          </ol>
        </div>
      </details>
    );
  }

  function planetFields(entry: PlanetAnalysis): AnalysisField[] {
    return [
      { label: "Rashi", value: rashi(entry.rasiIndex) },
      { label: "Adhipathya", value: lordships(entry) },
      { label: "Strength", value: <>{entry.dignity} <StrengthMark evidence={entry.strength} /></> },
      { label: "Sthaana", value: <>{entry.bhava} <StrengthMark evidence={entry.placement} /></> },
      { label: "Samyoga", value: companions(entry.sameRashi) },
      { label: "Drusti", value: aspects(entry.incoming) },
      { label: "P. Maitri", value: maitriDetails(entry), maitri: entry.maitri?.combined },
    ];
  }

  function bhavaFields(details: typeof lagnaDetails, rasiIndex: number, lord: string): AnalysisField[] {
    return [
      { label: "Rashi", value: rashi(rasiIndex) },
      { label: "Adhipathya", value: lord },
      { label: "Strength", value: <StrengthMark evidence={getPracticeBhavaStrength(details, chart)} /> },
      { label: "Sthaana", value: <>{details.bhava} <StrengthMark evidence={getPracticePlacement(details.bhava)} /></> },
      { label: "Samyoga", value: companions(details.occupants) },
      { label: "Drusti", value: aspects(details.aspects) },
      { label: "P. Maitri", value: "—" },
    ];
  }

  function analysisRow(key: string, label: ReactNode, fields: AnalysisField[], selection?: ReactNode) {
    return (
      <tr key={key}>
        <th scope="row">{label}</th>
        {fields.map((field, index) => (
          <td key={field.label} data-maitri={field.maitri}>
            {selection && index === 0
              ? <div className="chart-practice-cell-choice">{selection}<span>{field.value}</span></div>
              : field.value}
          </td>
        ))}
      </tr>
    );
  }

  const karakaEntry = planets.find(({ name }) => name === karaka) ?? planets[0];
  const lordEntry = planets.find(({ name }) => name === house.lordName);
  const selectedEntry = planets.find(({ name }) => name === selectedPlanet) ?? planets[0];
  const bhavaPicker = (
    <select aria-label="Bhava to analyze" value={bhava} onChange={(event) => setBhava(Number(event.target.value))}>
      {BHAVAS.map((number) => <option key={number} value={number}>Bhava {number}</option>)}
    </select>
  );
  const karakaPicker = (
    <select aria-label="Karaka to analyze" value={karakaEntry?.name ?? ""} onChange={(event) => setKaraka(event.target.value)}>
      {planets.map((entry) => <option key={entry.name} value={entry.name}>{name(entry.name)}</option>)}
    </select>
  );
  const lagnaRow = { id: "lagna", label: "Lagna", title: "Lagna", fields: bhavaFields(lagnaDetails, lagna, "—"), picker: undefined };
  const primaryRows = [
    lagnaRow,
    { id: "bhava", label: "Sthaana Bala", title: `Sthaana Bala · Bhava ${house.bhava}`, fields: bhavaFields(house, house.rasiIndex, name(house.lordName)), picker: bhavaPicker },
    ...(karakaEntry ? [{
      id: "karaka", label: "Karaka Bala", title: `Karaka Bala · ${name(karakaEntry.name)}`, fields: planetFields(karakaEntry), picker: karakaPicker,
    }] : []),
    ...(lordEntry ? [{
      id: "lord", label: "Adhipathya Bala", title: `Adhipathya Bala · ${name(lordEntry.name)}`, fields: planetFields(lordEntry), picker: undefined,
    }] : []),
  ];
  const primaryEntry = primaryRows.find(({ id }) => id === selectedAnalysis) ?? lagnaRow;

  return (
    <>
      {source === "profile" && <section className="chart-practice-section">
        <h2>Rashi Chakra</h2>
        <div className="chart-practice-chart">
          <SouthIndianKundali
            title="Saved profile Rashi Chakra"
            divisionLabel="D1"
            centerTitle="Rashi Chakra"
            rasiMap={chart.d1RasiMap}
            ascendantRasiIndex={lagna}
            showDegrees={false}
          />
        </div>
      </section>}
      {selectedEntry && <AnalysisTable heading="Planet Analysis" mobileView={(
        <div className="chart-practice-analysis-mobile">
          <label className="student-learning-planet-picker">
            Choose Planet
            <select value={selectedEntry.name} onChange={(event) => setSelectedPlanet(event.target.value)}>
              {planets.map((entry) => <option key={entry.name} value={entry.name}>{name(entry.name)}</option>)}
            </select>
          </label>
          <AnalysisCard title={name(selectedEntry.name)} fields={planetFields(selectedEntry)} />
        </div>
      )}>
        {planets.map((entry) => analysisRow(entry.name, <abbr title={name(entry.name)}>{short(entry.name)}</abbr>, planetFields(entry)))}
      </AnalysisTable>}
      <AnalysisTable heading="Phala Sadhana Sutram" mobileView={(
        <div className="chart-practice-analysis-mobile">
          <label className="student-learning-planet-picker">
            Analysis
            <select value={primaryEntry.id} onChange={(event) => setSelectedAnalysis(event.target.value)}>
              {primaryRows.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          {primaryEntry.id === "bhava" || primaryEntry.id === "lord" ? (
            <label className="student-learning-planet-picker">Bhava{bhavaPicker}</label>
          ) : primaryEntry.id === "karaka" ? (
            <label className="student-learning-planet-picker">Karaka{karakaPicker}</label>
          ) : null}
          <AnalysisCard title={primaryEntry.title} fields={primaryEntry.fields} />
        </div>
      )}>
        {primaryRows.map(({ id, label, fields, picker }) => analysisRow(
          id, id === "lagna" ? "La" : id === "lord" && lordEntry ? `${label} · ${short(lordEntry.name)}` : label, fields, picker,
        ))}
      </AnalysisTable>
      <p className="chart-practice-note">
        + positive, - negative, +/- mixed, N neutral under the available rules.
        In Strength, debilitation, combustion and malefic influence take priority over positive factors.
        Moon and Mercury are conditional.
        Drusti numbers are in brackets. P. Maitri is measured to the Rashi lord.
        Select a Maitri result to see how it was calculated.
        {source === "manual" && " Combustion requires a calculated chart."}
      </p>
    </>
  );
}
