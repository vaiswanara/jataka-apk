import type { City } from "../engine/cities";
import type { BhavaTimingMatch, BhavaTimingRequest, DoubleTransitMatch, DoubleTransitRequest } from "./bhavaTiming";
import type { calculateLocalEclipses } from "./localEclipses";
import type { CandidateResult, MuhurthaScanRequest } from "./muhurthaScan";
import type { PlanetPlacementResult, PlanetPlacementSearchRequest } from "./planetPlacementSearch";

export type CalculationRequest =
  | { type: "muhurtha"; request: MuhurthaScanRequest }
  | { type: "eclipse"; date: string; city: City }
  | { type: "planet-placement"; request: PlanetPlacementSearchRequest }
  | { type: "bhava-timing"; request: BhavaTimingRequest }
  | { type: "double-transit"; request: DoubleTransitRequest };

export type CalculationResult =
  | { type: "muhurtha"; results: CandidateResult[] }
  | { type: "eclipse"; result: ReturnType<typeof calculateLocalEclipses> }
  | ({ type: "planet-placement" } & PlanetPlacementResult)
  | { type: "bhava-timing"; matches: BhavaTimingMatch[] }
  | { type: "double-transit"; matches: DoubleTransitMatch[] };

export type CalculationMessage =
  | CalculationResult
  | { type: "progress"; completed: number; total: number }
  | { type: "error"; message: string };
