import type { CalculationMessage, CalculationRequest } from "./calculationWorkerProtocol";
import { calculateLocalEclipses } from "./localEclipses";
import { scanMuhurtha } from "./muhurthaScan";
import { analyzePlanetPlacements } from "./planetPlacementSearch";
import { findBhavaTimingMatches, findDoubleTransitMatches } from "./bhavaTiming";

const worker = globalThis as unknown as {
  onmessage: (event: MessageEvent<CalculationRequest>) => void;
  postMessage: (message: CalculationMessage) => void;
};

worker.onmessage = ({ data }) => {
  try {
    if (data.type === "muhurtha") {
      const results = scanMuhurtha(data.request, (completed, total) => {
        worker.postMessage({ type: "progress", completed, total });
      });
      worker.postMessage({ type: "muhurtha", results });
    } else if (data.type === "planet-placement") {
      const result = analyzePlanetPlacements(data.request, (completed, total) => {
        worker.postMessage({ type: "progress", completed, total });
      });
      worker.postMessage({ type: "planet-placement", ...result });
    } else if (data.type === "bhava-timing") {
      const matches = findBhavaTimingMatches(data.request, (completed, total) => {
        worker.postMessage({ type: "progress", completed, total });
      });
      worker.postMessage({ type: "bhava-timing", matches });
    } else if (data.type === "double-transit") {
      const matches = findDoubleTransitMatches(data.request, (completed, total) => {
        worker.postMessage({ type: "progress", completed, total });
      });
      worker.postMessage({ type: "double-transit", matches });
    } else {
      worker.postMessage({ type: "eclipse", result: calculateLocalEclipses(data.date, data.city) });
    }
  } catch (error) {
    worker.postMessage({ type: "error", message: error instanceof Error ? error.message : String(error) });
  }
};
