import { loadServerConfig } from "./config";

export interface LiveClass {
  id: string;
  title: string;
  start: number;
  end: number;
  meetUrl: string;
}

export function parseLiveClasses(data: unknown): LiveClass[] {
  if (!Array.isArray(data)) throw new Error("Invalid class schedule.");

  return data.map((entry) => {
    if (!entry || typeof entry !== "object" || typeof entry.id !== "string" || !entry.id
      || typeof entry.title !== "string" || !entry.title.trim()
      || typeof entry.start !== "number" || !Number.isSafeInteger(entry.start) || entry.start < 0
      || typeof entry.end !== "number" || !Number.isSafeInteger(entry.end)
      || entry.end <= entry.start || entry.end > 8.64e15
      || typeof entry.meetUrl !== "string"
      || !/^https:\/\/meet\.google\.com\/(?:[a-z]{3}-[a-z]{4}-[a-z]{3}|lookup\/[a-z0-9_-]+)(?:\?[^\s#]*)?$/i.test(entry.meetUrl)) {
      throw new Error("Invalid entry in the class schedule.");
    }
    return { id: entry.id, title: entry.title.trim(), start: entry.start, end: entry.end, meetUrl: entry.meetUrl };
  }).sort((a, b) => a.start - b.start);
}

export async function loadLiveClasses(signal: AbortSignal): Promise<LiveClass[]> {
  const config = await loadServerConfig();
  const url = import.meta.env.DEV ? "./live-classes.json" : config.liveClassesFeedUrl;
  const response = await fetch(url || "./live-classes.json", { cache: "no-store", signal });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error("Could not load the class schedule.");
  return parseLiveClasses(await response.json());
}
