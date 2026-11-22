export type ToolStep = { title: string; calculation: string; explanation?: string };
export type ToolResult = { title: string; value: string; detail?: string; steps: ToolStep[] };

export default function ToolCalculationResult({ result }: { result?: ToolResult }) {
  return (
    <div aria-live="polite" aria-atomic="true">
      {result && (
        <div className="tools-result">
          <h3>{result.title}</h3>
          <p className="tools-result-value">{result.value}{result.detail && <> <small>{result.detail}</small></>}</p>
          <ol className="tools-steps" aria-label="Calculation steps">
            {result.steps.map(({ title, calculation, explanation }) => (
              <li key={title}>
                <h4>{title}</h4>
                <p className="tools-step-calculation">{calculation}</p>
                {explanation && <p>{explanation}</p>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
