import { useEffect, useRef } from "react";
import { NAKSHATRAS } from "../lib/bala";
import { formatDate } from "../lib/format";
import type { PlanetPlacementResult, PlacementPoint, PlacementWindow } from "../lib/planetPlacementSearch";

export function formatPlacementDuration(ms: number) {
  const seconds = Math.round(ms / 1000);
  if (!seconds) return ms > 0 ? "<1 s" : "0 s";
  const units = [
    [Math.floor(seconds / 86400), "d"],
    [Math.floor(seconds / 3600) % 24, "h"],
    [Math.floor(seconds / 60) % 60, "m"],
    [seconds % 60, "s"],
  ] as const;
  return units.filter(([amount]) => amount > 0).map(([amount, unit]) => `${amount} ${unit}`).join(" ");
}

export function PlacementFilterStages({ result, rashiName, pointName }: {
  result: PlanetPlacementResult;
  rashiName: (index: number) => string;
  pointName: (point: PlacementPoint) => string;
}) {
  return (
    <details className="research-disclosure" open>
      <summary>Filter comparison</summary>
      <p className="tools-hint">Each row adds one condition to the preceding row.</p>
      <table className="tools-comparison research-periods" aria-label="Cumulative placement filters">
        <thead><tr><th scope="col">Condition added</th><th scope="col">Periods</th><th scope="col">Total time</th></tr></thead>
        <tbody>
          <tr><th scope="row">Full date range</th><td>1</td><td>{formatPlacementDuration(result.range.end - result.range.start)}</td></tr>
          {result.stages.map(({ criterion, count, duration }, idx) => {
            const label =
              criterion.kind === "nakshatra"
                ? NAKSHATRAS[criterion.index]
                : criterion.kind === "pada"
                  ? `Pada ${criterion.pada}`
                  : criterion.kind === "motion"
                    ? `${pointName(criterion.planet)} · ${
                        criterion.condition === "retrograde"
                          ? "Retrograde"
                          : criterion.condition === "direct"
                            ? "Direct"
                            : criterion.condition === "combust"
                              ? "Combust"
                              : "Non-Combust"
                      }`
                    : criterion.kind === "aspect"
                      ? `${pointName(criterion.planetA)} ${
                          criterion.relation === "conjunction"
                            ? "conjunct"
                            : criterion.relation === "opposition"
                              ? "7th opposite"
                              : "aspects"
                        } ${pointName(criterion.planetB)}`
                      : `${pointName(criterion.point)} in ${rashiName(criterion.rashi)}`;
            return <tr key={`${criterion.kind}-${idx}`}>
              <th scope="row">{label}</th><td>{count}</td><td>{formatPlacementDuration(duration)}</td>
            </tr>;
          })}
        </tbody>
      </table>
    </details>
  );
}

export function PlacementTimeline({ result, timeZone, highlighted }: {
  result: PlanetPlacementResult;
  timeZone: string;
  highlighted?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { range, windows } = result;
  const selected = windows.find(({ start }) => start === highlighted);
  const index = selected ? windows.indexOf(selected) : -1;

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const { width, height } = canvas;
    const position = (ms: number) => (ms - range.start) / (range.end - range.start) * width;
    const draw = (window: PlacementWindow) => {
      const x = Math.min(width - 1, position(window.start));
      context.fillRect(x, 0, Math.max(1, position(window.end) - x), height);
    };
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#268879";
    windows.forEach(draw);
    if (selected) {
      context.fillStyle = "#bc671c";
      draw(selected);
    }
  }, [range, windows, selected]);

  return (
    <figure className="research-timeline">
      <figcaption>
        <strong>Timeline</strong>
        <span>Colored bands show matching periods.</span>
      </figcaption>
      <canvas ref={canvasRef} width={1200} height={20} role="img"
        aria-label={`Timeline of ${windows.length} matching periods. Exact times are listed in the table below.`} />
      <div className="research-timeline-dates">
        <span>{formatDate(range.start, timeZone)}</span>
        <span>{formatDate(range.end - 1, timeZone)}</span>
      </div>
      {selected && index > 0 && <p className="tools-hint">Gap from previous match: {formatPlacementDuration(selected.start - windows[index - 1].end)}</p>}
    </figure>
  );
}
