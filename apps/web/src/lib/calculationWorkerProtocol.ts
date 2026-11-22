import type { City } from "../engine/cities";
import type { calculateLocalEclipses } from "./localEclipses";
import type { CandidateResult, MuhurthaScanRequest } from "./muhurthaScan";
import type { PlanetPlacementResult, PlanetPlacementSearchRequest } from "./planetPlacementSearch";

export type CalculationRequest =
  | { type: "muhurtha"; request: MuhurthaScanRequest }
  | { type: "eclipse"; date: string; city: City }
  | { type: "planet-placement"; request: PlanetPlacementSearchRequest };

export type CalculationResult =
  | { type: "muhurtha"; results: CandidateResult[] }
  | { type: "eclipse"; result: ReturnType<typeof calculateLocalEclipses> }
  | ({ type: "planet-placement" } & PlanetPlacementResult);

export type CalculationMessage =
  | CalculationResult
  | { type: "progress"; completed: number; total: number }
  | { type: "error"; message: string };
