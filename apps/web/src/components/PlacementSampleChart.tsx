import { nakshatraAt } from "../lib/astrologyTools";
import type { computeTransitChart } from "../lib/jataka";
import { PLACEMENT_ORDER, PLACEMENT_POINTS, type PlacementPoint } from "../lib/planetPlacementSearch";
import SouthIndianKundali from "./SouthIndianKundali";

export interface PlacementSample {
  time: number;
  windowStart: number;
  chart: ReturnType<typeof computeTransitChart>;
}

export default function PlacementSampleChart({ sample, title, caption, highlights }: {
  sample: PlacementSample;
  title: string;
  caption: string;
  highlights: (name: string) => boolean;
}) {
  const moon = sample.chart.planets.find(({ name }) => name === "Moon");
  const nakshatra = moon && nakshatraAt(moon.fullLongitude * 3600);
  const rasiMap = Object.fromEntries(Object.entries(sample.chart.t1RasiMap).map(([index, occupants]) => [
    index, PLACEMENT_ORDER.flatMap((point) => occupants.filter(({ name }) => name === point)),
  ]));
  return (
    <figure className="student-learning-chart research-sample-chart">
      <figcaption><strong>{title}</strong><span>{caption}</span></figcaption>
      <SouthIndianKundali
        title={title}
        divisionLabel="D1"
        centerTitle={title}
        rasiMap={rasiMap}
        ascendantRasiIndex={sample.chart.ascendant.rasiIndex}
        showDegrees={false}
        getPlanetShortName={(name) => PLACEMENT_POINTS[name as PlacementPoint]}
        getPlanetClassName={(name) => highlights(name) ? "student-learning-planet-karaka" : undefined}
      />
      {nakshatra && <p className="tools-hint">Janma Nakshatra: {nakshatra.name} &middot; Pada {nakshatra.pada}</p>}
    </figure>
  );
}

function sampleRashi({ chart }: PlacementSample, point: PlacementPoint) {
  return point === "Lagna" ? chart.ascendant.rasiIndex : chart.planets.find(({ name }) => name === point)?.rasiIndex;
}

export function PlacementChartComparison({ first, second, caption, rashiName, pointName }: {
  first: PlacementSample;
  second: PlacementSample;
  caption: (sample: PlacementSample) => string;
  rashiName: (index: number) => string;
  pointName: (point: PlacementPoint) => string;
}) {
  const rows = PLACEMENT_ORDER.map((point) => ({ point, a: sampleRashi(first, point), b: sampleRashi(second, point) }));
  const changes = new Set<string>(rows.filter(({ a, b }) => a !== b).map(({ point }) => point));
  const highlights = (name: string) => changes.has(name);
  return (
    <>
      <h2 id="research-comparison-title">Compare D1 charts</h2>
      <p className="tools-hint">Each chart uses the midpoint of its matching period. Highlighted placements change Rashi.</p>
      <div className="research-comparison-charts">
        <PlacementSampleChart sample={first} title="Chart A" caption={caption(first)} highlights={highlights} />
        <PlacementSampleChart sample={second} title="Chart B" caption={caption(second)} highlights={highlights} />
      </div>
      <table className="tools-comparison research-periods" aria-label="Rashi comparison">
        <thead><tr><th scope="col">Placement</th><th scope="col">Chart A</th><th scope="col">Chart B</th><th scope="col">Rashi</th></tr></thead>
        <tbody>{rows.map(({ point, a, b }) => (
          <tr key={point} data-selected={changes.has(point) || undefined}>
            <th scope="row">{pointName(point)}</th>
            <td>{a === undefined ? "–" : rashiName(a)}</td>
            <td>{b === undefined ? "–" : rashiName(b)}</td>
            <td>{changes.has(point) ? "Changed" : "Same"}</td>
          </tr>
        ))}</tbody>
      </table>
    </>
  );
}
