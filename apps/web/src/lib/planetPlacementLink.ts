import { AYANAMSHAS, type AyanamshaMode } from "../engine/ayanamsha";
import type { City } from "../engine/cities";
import { NAKSHATRAS } from "./bala";
import { PLACEMENT_ORDER, type JanmaNakshatraFilter, type PlanetPlacementSearchRequest } from "./planetPlacementSearch";

export interface PlacementLinkSettings {
  dates: { from: string; to: string };
  city: City;
  ayanamsha: AyanamshaMode;
  placements: PlanetPlacementSearchRequest["placements"];
  janmaNakshatra?: JanmaNakshatraFilter;
}

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function createPlacementLink(base: string, { dates, city, ayanamsha, placements, janmaNakshatra }: PlacementLinkSettings) {
  const url = new URL(base);
  url.search = "";
  url.hash = "";
  url.searchParams.set("page", "research");
  const { key, name, latitude, longitude, timeZone } = city;
  url.searchParams.set("search", JSON.stringify({
    version: 1, dates, city: { key, name, latitude, longitude, timeZone }, ayanamsha, placements, janmaNakshatra,
  }));
  return url.href;
}

export function readPlacementLink(params: URLSearchParams, cities: City[]): PlacementLinkSettings | undefined {
  const raw = params.get("search");
  if (params.get("page") !== "research" || raw === null) return;
  try {
    if (raw.length > 4096) throw new Error();
    const { version, dates, city, ayanamsha, placements, janmaNakshatra } = JSON.parse(raw);
    if (version !== 1 || !validDate(dates?.from) || !validDate(dates?.to) || dates.from > dates.to
      || !AYANAMSHAS.some(({ value }) => value === ayanamsha)
      || !placements || typeof placements !== "object" || Array.isArray(placements)
      || !Object.entries(placements).every(([point, rashi]) => PLACEMENT_ORDER.some((name) => name === point)
        && typeof rashi === "number" && Number.isInteger(rashi) && rashi >= 0 && rashi < 12)
      || (!Object.keys(placements).length && !janmaNakshatra)) throw new Error();
    if (janmaNakshatra !== undefined && (!Number.isInteger(janmaNakshatra?.index)
      || janmaNakshatra.index < 0 || janmaNakshatra.index >= NAKSHATRAS.length
      || (janmaNakshatra.pada !== undefined && (!Number.isInteger(janmaNakshatra.pada)
        || janmaNakshatra.pada < 1 || janmaNakshatra.pada > 4)))) throw new Error();
    if (typeof city?.key !== "string" || typeof city.name !== "string" || !city.name.trim() || city.name.length > 160
      || !Number.isFinite(city.latitude) || Math.abs(city.latitude) > 90
      || !Number.isFinite(city.longitude) || Math.abs(city.longitude) > 180
      || typeof city.timeZone !== "string" || !city.timeZone) throw new Error();
    new Intl.DateTimeFormat("en", { timeZone: city.timeZone });
    const existing = cities.find(({ key, name, latitude, longitude, timeZone }) =>
      key === city.key && name === city.name && latitude === city.latitude && longitude === city.longitude && timeZone === city.timeZone,
    );
    const place: City = existing ?? {
      key: "research-link-place", name: city.name, telugu: city.name, latitude: city.latitude,
      longitude: city.longitude, timeZone: city.timeZone, altitude: 0, isCustom: true,
    };
    return { dates, city: place, ayanamsha, placements, janmaNakshatra };
  } catch {
    throw new Error("This research link could not be loaded. Check that the full link was copied.");
  }
}
