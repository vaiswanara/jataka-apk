import type { CalculationMessage, CalculationRequest } from "./calculationWorkerProtocol";
import { calculateLocalEclipses } from "./localEclipses";
import { scanMuhurtha } from "./muhurthaScan";
import { analyzePlanetPlacements } from "./planetPlacementSearch";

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
    } else {
      worker.postMessage({ type: "eclipse", result: calculateLocalEclipses(data.date, data.city) });
    }
  } catch (error) {
    worker.postMessage({ type: "error", message: error instanceof Error ? error.message : String(error) });
  }
};
