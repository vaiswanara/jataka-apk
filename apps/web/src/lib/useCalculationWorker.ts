import { useCallback, useEffect, useRef } from "react";
import type { CalculationMessage, CalculationRequest, CalculationResult } from "./calculationWorkerProtocol";

interface Handlers {
  onResult: (result: CalculationResult) => void;
  onError: (message: string) => void;
  onProgress?: (completed: number, total: number) => void;
}

export function useCalculationWorker() {
  const active = useRef<Worker | null>(null);
  const cancel = useCallback(() => {
    active.current?.terminate();
    active.current = null;
  }, []);
  useEffect(() => cancel, [cancel]);

  function start(request: CalculationRequest, handlers: Handlers) {
    cancel();
    try {
      const worker = new Worker(new URL("./calculation.worker.ts", import.meta.url), { type: "module" });
      active.current = worker;
      worker.onmessage = ({ data }: MessageEvent<CalculationMessage>) => {
        if (active.current !== worker) return;
        if (data.type === "progress") {
          handlers.onProgress?.(data.completed, data.total);
          return;
        }
        cancel();
        if (data.type === "error") handlers.onError(data.message);
        else handlers.onResult(data);
      };
      const fail = (message: string) => {
        if (active.current !== worker) return;
        cancel();
        handlers.onError(message);
      };
      worker.onerror = (event) => fail(event.message || "Could not load the calculation worker.");
      worker.onmessageerror = () => fail("Could not read the calculation result.");
      worker.postMessage(request);
    } catch (error) {
      cancel();
      handlers.onError(error instanceof Error ? error.message : "Could not start the calculation worker.");
    }
  }

  return { start, cancel };
}
