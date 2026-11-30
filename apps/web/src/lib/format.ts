// Formatting helpers (times are Unix milliseconds from the engine).

/** Format an instant as a wall-clock time in the given IANA time zone. */
export function formatClock(ms: number | undefined, timeZone: string): string {
  if (ms === undefined || !Number.isFinite(ms)) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleTimeString();
  }
}

/** Format an instant as a date in the given IANA time zone. */
export function formatDate(ms: number | undefined, timeZone: string): string {
  if (ms === undefined || !Number.isFinite(ms)) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone,
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

/** Format a sidereal longitude as degrees/minutes/seconds within a sign. */
export function formatDms(degrees: number): string {
  const norm = ((degrees % 360) + 360) % 360;
  const d = Math.floor(norm);
  const minutesFloat = (norm - d) * 60;
  const m = Math.floor(minutesFloat);
  const s = Math.round((minutesFloat - m) * 60);
  return `${d}° ${String(m).padStart(2, "0")}' ${String(s).padStart(2, "0")}"`;
}

/** The 12 zodiac signs (sidereal), starting from Aries. */
export const RASHIS: ReadonlyArray<{ telugu: string; english: string }> = [
  { telugu: "Mesha", english: "Mesha" },
  { telugu: "Vrishabha", english: "Vrishabha" },
  { telugu: "Mithuna", english: "Mithuna" },
  { telugu: "Karka", english: "Karka" },
  { telugu: "Simha", english: "Simha" },
  { telugu: "Kanya", english: "Kanya" },
  { telugu: "Tula", english: "Tula" },
  { telugu: "Vrischika", english: "Vrischika" },
  { telugu: "Dhanus", english: "Dhanus" },
  { telugu: "Makara", english: "Makara" },
  { telugu: "Kumbha", english: "Kumbha" },
  { telugu: "Meena", english: "Meena" },
];

export function rashiIndex(longitude: number): number {
  return Math.floor((((longitude % 360) + 360) % 360) / 30);
}

export function oppositeRashiIndex(index: number | undefined): number | undefined {
  return index === undefined ? undefined : (index + 6) % 12;
}

export function rashiLabel(longitude: number): string {
  const r = RASHIS[rashiIndex(longitude)];
  return `${r.telugu} (${r.english})`;
}

/** Compute the UTC offset (in hours) of a time zone at a given instant. */
export function utcOffsetHours(timeZone: string, at: Date): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = dtf.formatToParts(at);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = Number(part.value);
  }
  const asUtc = new Date(0);
  asUtc.setUTCFullYear(map.year, map.month - 1, map.day);
  asUtc.setUTCHours(map.hour % 24, map.minute, map.second, at.getUTCMilliseconds());
  return (asUtc.getTime() - at.getTime()) / 3_600_000;
}

/** Today's date as { year, month, day } in a given time zone. */
export function todayIn(timeZone: string): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = Number(part.value);
  }
  return { year: map.year, month: map.month, day: map.day };
}

/** Today's date (YYYY-MM-DD) and current time (HH:MM) in a time zone. */
export function nowLocal(timeZone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  const hour = String(Number(map.hour) % 24).padStart(2, "0");
  return {
    date: `${map.year}-${map.month}-${map.day}`,
    time: `${hour}:${map.minute}`,
  };
}

/** YYYY-MM-DD for today in a time zone. */
export function todayIso(timeZone: string): string {
  const t = todayIn(timeZone);
  return `${t.year}-${String(t.month).padStart(2, "0")}-${String(t.day).padStart(2, "0")}`;
}

/**
 * Accepts YYYY-MM-DD or DD-MM-YYYY (including 1-2 digit day/month) and
 * returns a validated canonical YYYY-MM-DD string, or undefined if invalid.
 */
export function normalizeIsoDate(value: string): string | undefined {
  const trimmed = value.trim();
  let year: number;
  let month: number;
  let day: number;

  const ymd = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (ymd) {
    year = Number(ymd[1]);
    month = Number(ymd[2]);
    day = Number(ymd[3]);
  } else {
    const dmy = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(trimmed);
    if (!dmy) return undefined;
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return undefined;
  const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const check = new Date(`${iso}T00:00:00Z`);
  if (!Number.isFinite(check.getTime()) || check.toISOString().slice(0, 10) !== iso) {
    return undefined;
  }
  return iso;
}

/**
 * Convert a local wall-clock date/time in a time zone into the UT components
 * the engine's `p_julday` expects, plus the corresponding epoch milliseconds.
 */
export function localToUtc(
  dateStr: string,
  timeStr: string,
  timeZone: string,
): { year: number; month: number; day: number; hourUt: number; epochMs: number } {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  // Approximate instant is enough to select the correct offset (handles DST).
  const approx = new Date(Date.UTC(year, month - 1, day, hh, mm));
  const offset = utcOffsetHours(timeZone, approx);
  const hourUt = hh + mm / 60 - offset;
  const epochMs = approx.getTime() - offset * 3_600_000;
  return { year, month, day, hourUt, epochMs };
}

/** Resolve a birth time using the city's historical offset or an explicit offset. */
export function birthUtcOffsetHours(
  date: string,
  time: string,
  timeZone: string,
  manualOffset?: number,
): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(?::\d{2})?$/.test(time)) {
    throw new Error("Enter a valid birth date and time.");
  }
  const iso = date + "T" + (time.length === 5 ? time + ":00" : time);
  const wallClock = new Date(iso + "Z");
  if (!Number.isFinite(wallClock.getTime()) || wallClock.toISOString().slice(0, 19) !== iso) {
    throw new Error("Enter a valid birth date and time.");
  }
  if (manualOffset !== undefined) {
    if (!Number.isFinite(manualOffset) || Math.abs(manualOffset) > 24) {
      throw new Error("Enter a valid UTC offset.");
    }
    return manualOffset;
  }

  // Check the offsets on both sides of a possible clock change.
  const dayMs = 86_400_000;
  const wallMs = wallClock.getTime();
  const offsets = new Set([-dayMs, 0, dayMs].map((delta) =>
    utcOffsetHours(timeZone, new Date(wallMs + delta))
  ));
  const valid = [...offsets].filter((offset) => {
    const instant = new Date(wallMs - Math.round(offset * 3_600_000));
    return utcOffsetHours(timeZone, instant) === offset;
  });
  if (valid.length !== 1) {
    throw new Error(valid.length
      ? "This birth time occurs twice. Enter the known UTC offset manually."
      : "This local birth time does not exist because of a clock change. Check the time or enter the known UTC offset manually.");
  }
  return valid[0];
}
