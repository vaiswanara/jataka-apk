import type { City } from "../engine/cities";
import type { calculateLocalEclipses } from "./localEclipses";
import type { CandidateResult, MuhurthaScanRequest } from "./muhurthaScan";

export type CalculationRequest =
  | { type: "muhurtha"; request: MuhurthaScanRequest }
  | { type: "eclipse"; date: string; city: City };

export type CalculationResult =
  | { type: "muhurtha"; results: CandidateResult[] }
  | { type: "eclipse"; result: ReturnType<typeof calculateLocalEclipses> };

export type CalculationMessage =
  | CalculationResult
  | { type: "progress"; completed: number; total: number }
  | { type: "error"; message: string };
