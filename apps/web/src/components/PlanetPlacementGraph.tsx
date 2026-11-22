import { useState } from "react";
import type { RashiChartPosition } from "../lib/jataka";
import { PLACEMENT_ORDER, PLACEMENT_POINTS, type PlacementPoint, type PlanetPlacementSearchRequest } from "../lib/planetPlacementSearch";
import SouthIndianKundali from "./SouthIndianKundali";

interface Props {
  placements: PlanetPlacementSearchRequest["placements"];
  onChange: (point: PlacementPoint, rashi?: number) => void;
  rashiName: (rashi: number) => string;
  pointName: (point: PlacementPoint) => string;
}

export default function PlanetPlacementGraph({ placements, onChange, rashiName, pointName }: Props) {
  const [activePoint, setActivePoint] = useState<PlacementPoint>("Saturn");
  const activeRashi = placements[activePoint];
  const lagna = placements.Lagna;
  const house = (rashi: number) => lagna === undefined ? undefined : (rashi - lagna + 12) % 12 + 1;
  const activeHouse = activeRashi === undefined ? undefined : house(activeRashi);
  const rasiMap: Record<number, RashiChartPosition[]> = {};
  for (const name of PLACEMENT_ORDER) {
    const rasiIndex = placements[name];
    if (rasiIndex !== undefined) (rasiMap[rasiIndex] ??= []).push({ name, rasiIndex });
  }

  return (
    <>
      <h2>D1 Placement Chart</h2>
      <p className="tools-hint research-chart-hint">Choose a planet or Lagna, then select a Rashi. Set Lagna to number the houses.</p>
      <div className="research-points" role="group" aria-label="Choose a placement to edit">
        {PLACEMENT_ORDER.map((point) => (
          <button key={point} type="button"
            aria-pressed={activePoint === point} aria-label={pointName(point)} title={pointName(point)}
            data-placed={placements[point] !== undefined || undefined}
            onClick={() => setActivePoint(point)}>
            <span className="research-point-long">{pointName(point)}</span>
            <span className="research-point-short">{PLACEMENT_POINTS[point]}</span>
          </button>
        ))}
      </div>
      <div className="student-learning-chart research-edit-chart">
        <SouthIndianKundali
          title="D1 placement chart"
          divisionLabel="D1"
          centerTitle="Search placements"
          rasiMap={rasiMap}
          ascendantRasiIndex={lagna ?? -1}
          showDegrees={false}
          getPlanetShortName={(name) => PLACEMENT_POINTS[name as PlacementPoint]}
          getPlanetClassName={(name) => name === activePoint ? "student-learning-planet-karaka" : undefined}
          signSelection={{
            selectedRasiIndex: activeRashi ?? -1,
            onSelect: (rashi) => onChange(activePoint, rashi),
            getLabel: (rashi) => lagna === undefined ? rashiName(rashi) : `${rashiName(rashi)}, house ${house(rashi)}`,
            renderLabel: (rashi) => (
              <span className="research-rashi-label">
                {rashiName(rashi)}{lagna !== undefined && <small>{house(rashi)}</small>}
              </span>
            ),
          }}
        />
      </div>
      <div className="research-selection">
        <div aria-live="polite">
          <strong>{pointName(activePoint)}</strong>
          <span>
            {activeRashi === undefined ? "Any Rashi" : rashiName(activeRashi)}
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
