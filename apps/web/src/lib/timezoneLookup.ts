import tzLookup from "@photostructure/tz-lookup";

/**
 * Resolve an IANA time zone identifier (e.g. "America/Chicago") from
 * geographic coordinates using offline timezone boundary lookup.
 */
export function detectTimeZone(latitude: number, longitude: number): string | undefined {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    return undefined;
  }

  try {
    const tz = tzLookup(latitude, longitude);
    if (!tz) return undefined;
    // Validate that the browser's Intl API supports this IANA zone.
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return undefined;
  }
}
