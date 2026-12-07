/**
 * Extracts and parses JSON from raw text, markdown code blocks (```json ... ```),
 * or prose-wrapped AI responses (NotebookLM, Gemini, ChatGPT), as well as legacy base64 share codes.
 */
export function parseProfileImportText(rawText: string): unknown {
  const trimmed = rawText.trim().replace(/^\uFEFF/, "");
  if (!trimmed) throw new Error("Empty profile input.");

  const tryParse = (candidate: string): unknown | undefined => {
    try {
      return JSON.parse(candidate);
    } catch {
      // Strip common trailing commas before } or ] that AI outputs sometimes include
      const withoutTrailingCommas = candidate.replace(/,\s*([}\]])/g, "$1");
      if (withoutTrailingCommas !== candidate) {
        try {
          return JSON.parse(withoutTrailingCommas);
        } catch {}
      }
      return undefined;
    }
  };

  // 1. Direct JSON
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    const parsed = tryParse(trimmed);
    if (parsed !== undefined) return parsed;
  }

  // 2. Extract from the last ```json ... ``` or ``` ... ``` block (common with NotebookLM)
  const fenceMatches = [...trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  for (let i = fenceMatches.length - 1; i >= 0; i--) {
    const parsed = tryParse(fenceMatches[i][1].trim());
    if (parsed !== undefined) return parsed;
  }

  // 3. Extract from the outermost { ... } block if surrounding prose was pasted
  const lastBrace = trimmed.lastIndexOf("}");
  if (lastBrace !== -1) {
    let searchFrom = 0;
    while (searchFrom < lastBrace) {
      const openBrace = trimmed.indexOf("{", searchFrom);
      if (openBrace === -1 || openBrace > lastBrace) break;
      const parsed = tryParse(trimmed.slice(openBrace, lastBrace + 1));
      if (parsed !== undefined) return parsed;
      searchFrom = openBrace + 1;
    }
  }

  // 4. Legacy base64 share code fallback
  try {
    const decoded = decodeURIComponent(escape(atob(trimmed)));
    const parsed = tryParse(decoded);
    if (parsed !== undefined) return parsed;
  } catch {}

  throw new Error("Could not find valid JSON in the pasted text.");
}

export function downloadProfileJsonFile(data: unknown, fileBaseName: string): void {
  const safeName = (fileBaseName || "profile")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-|-$/g, "") || "profile";
  const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
