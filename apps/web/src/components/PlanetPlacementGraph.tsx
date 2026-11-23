import { useState } from "react";
import type { RashiChartPosition } from "../lib/jataka";
import SouthIndianKundali from "./SouthIndianKundali";
import "../styles/planetPlacementGraph.css";

interface Props<Point extends string> {
  points: readonly Point[];
  editablePoints?: readonly NoInfer<Point>[];
  initialPoint: Point;
  placements: Partial<Record<NoInfer<Point>, number>> & { Lagna?: number };
  onChange: (point: Point, rashi?: number) => void;
  rashiName: (rashi: number) => string;
  pointName: (point: Point) => string;
  shortName: (point: Point) => string;
  hint: string;
  centerTitle: string;
  unplacedLabel: string;
}

export default function PlanetPlacementGraph<Point extends string>({
  points, editablePoints = points, initialPoint, placements, onChange, rashiName, pointName, shortName, hint, centerTitle, unplacedLabel,
}: Props<Point>) {
  const [activePoint, setActivePoint] = useState(initialPoint);
  const activeRashi = placements[activePoint];
  const lagna = placements.Lagna;
  const house = (rashi: number) => lagna === undefined ? undefined : (rashi - lagna + 12) % 12 + 1;
  const activeHouse = activeRashi === undefined ? undefined : house(activeRashi);
  const rasiMap: Record<number, RashiChartPosition[]> = {};
  for (const name of points) {
    const rasiIndex = placements[name];
    if (rasiIndex !== undefined) (rasiMap[rasiIndex] ??= []).push({ name, rasiIndex });
  }

  return (
    <>
      <h2>D1 Placement Chart</h2>
      <p className="tools-hint placement-chart-hint">{hint}</p>
      <div className="placement-points" role="group" aria-label="Choose a placement to edit">
        {editablePoints.map((point) => (
          <button key={point} type="button"
            aria-pressed={activePoint === point} aria-label={pointName(point)} title={pointName(point)}
            data-placed={placements[point] !== undefined || undefined}
            onClick={() => setActivePoint(point)}>
            <span className="placement-point-long">{pointName(point)}</span>
            <span className="placement-point-short">{shortName(point)}</span>
          </button>
        ))}
      </div>
      <div className="student-learning-chart placement-edit-chart">
        <SouthIndianKundali
          title="D1 placement chart"
          divisionLabel="D1"
          centerTitle={centerTitle}
          rasiMap={rasiMap}
          ascendantRasiIndex={lagna ?? -1}
          showDegrees={false}
          getPlanetShortName={(name) => shortName(name as Point)}
          getPlanetClassName={(name) => name === activePoint ? "student-learning-planet-karaka" : undefined}
          signSelection={{
            selectedRasiIndex: activeRashi ?? -1,
            onSelect: (rashi) => onChange(activePoint, rashi),
            getLabel: (rashi) => lagna === undefined ? rashiName(rashi) : `${rashiName(rashi)}, house ${house(rashi)}`,
            renderLabel: (rashi) => (
              <span className="placement-rashi-label">
                {rashiName(rashi)}{lagna !== undefined && <small>{house(rashi)}</small>}
              </span>
            ),
          }}
        />
      </div>
      <div className="placement-selection">
        <div aria-live="polite">
          <strong>{pointName(activePoint)}</strong>
          <span>
            {activeRashi === undefined ? unplacedLabel : rashiName(activeRashi)}
            {activeHouse !== undefined && <> &middot; House {activeHouse}</>}
          </span>
        </div>
        <button type="button" className="student-learning-detail-link" disabled={activeRashi === undefined}
          onClick={() => onChange(activePoint)}>
          Clear placement
        </button>
      </div>
    </>
  );
}
