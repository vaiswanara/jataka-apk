import type { City } from "../engine/cities";
import { calculateNityaKarmaDay, shiftIsoDate, type SandhyaId } from "./nityaKarma";
import { NITYA_KARMA_COPY, type NityaKarmaLang } from "./nityaKarmaCopy";

export type ExportDurationDays = 30 | 90 | 365;
export type ValarmMinutesBefore = 0 | 5 | 10 | 15;

export const CANONICAL_SANDHYA_ORDER: readonly SandhyaId[] = [
  "pratah",
  "madhyahnika",
  "sayam",
];

export interface SandhyaExportOptions {
  startDateStr: string;
  durationDays: ExportDurationDays;
  selectedSandhyas: readonly SandhyaId[];
  city: Pick<City, "key" | "name" | "latitude" | "longitude" | "altitude" | "timeZone">;
  lang: NityaKarmaLang;
  alarmMinutesBefore: ValarmMinutesBefore;
  dtstampMs?: number;
}

export interface SandhyaExportEvent {
  dateStr: string;
  sandhyaId: SandhyaId;
  title: string;
  startMs: number;
  endMs: number;
  cityKey: string;
  cityName: string;
  timeZone: string;
}

const utf8Encoder = new TextEncoder();

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function sanitizeUidSegment(value: string): string {
  const cleaned = value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  return cleaned || "location";
}

/**
 * Formats an epoch millisecond timestamp as ISO 8601 with explicit timezone offset
 * (e.g. `2026-12-17T05:42:10+05:30`) in the target IANA time zone.
 */
export function formatIso8601WithOffset(ms: number, timeZone: string): string {
  const roundedMs = Math.round(ms / 1000) * 1000;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(roundedMs));

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  const second = Number(map.second);

  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const offsetMinutes = Math.round((localAsUtc - roundedMs) / 60_000);
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absMinutes = Math.abs(offsetMinutes);
  const offH = pad2(Math.floor(absMinutes / 60));
  const offM = pad2(absMinutes % 60);

  return `${map.year}-${map.month}-${map.day}T${pad2(hour)}:${map.minute}:${map.second}${sign}${offH}:${offM}`;
}

/**
 * Formats an epoch millisecond timestamp as RFC 5545 UTC DATE-TIME (`YYYYMMDDTHHMMSSZ`).
 */
export function formatIcsUtcTimestamp(ms: number): string {
  const d = new Date(Math.round(ms / 1000) * 1000);
  return (
    `${d.getUTCFullYear()}` +
    `${pad2(d.getUTCMonth() + 1)}` +
    `${pad2(d.getUTCDate())}T` +
    `${pad2(d.getUTCHours())}` +
    `${pad2(d.getUTCMinutes())}` +
    `${pad2(d.getUTCSeconds())}Z`
  );
}

export function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * Folds an RFC 5545 content line to at most 75 UTF-8 octets per physical line,
 * never splitting multi-byte UTF-8 characters (such as Kannada or Telugu scripts).
 */
export function foldIcsLine(line: string): string {
  if (utf8Encoder.encode(line).length <= 75) return line;

  const segments: Iterable<string> =
    typeof Intl !== "undefined" && "Segmenter" in Intl
      ? Array.from(
          new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(line),
          (s) => s.segment,
        )
      : line;

  const folded: string[] = [];
  let current = "";
  let currentBytes = 0;

  for (const seg of segments) {
    const segBytes = utf8Encoder.encode(seg).length;
    if (currentBytes + segBytes > 75 && current.length > 0) {
      folded.push(current);
      current = " " + seg;
      currentBytes = 1 + segBytes;
    } else {
      current += seg;
      currentBytes += segBytes;
    }
  }

  if (current.length > 0) {
    folded.push(current);
  }

  return folded.join("\r\n");
}

export function formatValarmTrigger(minutesBefore: ValarmMinutesBefore): string {
  return minutesBefore === 0 ? "PT0S" : `-PT${minutesBefore}M`;
}

/**
 * Generates Sandhya events across `durationDays` starting at `startDateStr`
 * using the existing `calculateNityaKarmaDay` engine. Does not calculate Arghya Pradana times.
 */
export function generateSandhyaEvents(
  options: Pick<
    SandhyaExportOptions,
    "startDateStr" | "durationDays" | "selectedSandhyas" | "city" | "lang"
  >,
): SandhyaExportEvent[] {
  const selectedSet = new Set(options.selectedSandhyas);
  if (selectedSet.size === 0 || options.durationDays <= 0) return [];

  const copy = NITYA_KARMA_COPY[options.lang];
  const events: SandhyaExportEvent[] = [];

  for (let dayOffset = 0; dayOffset < options.durationDays; dayOffset++) {
    const dateStr = shiftIsoDate(options.startDateStr, dayOffset);
    const dayResult = calculateNityaKarmaDay(dateStr, options.city);

    for (const sandhyaId of CANONICAL_SANDHYA_ORDER) {
      if (!selectedSet.has(sandhyaId)) continue;
      const period = dayResult.sandhyas.find((item) => item.id === sandhyaId);
      if (!period || !period.isAvailable || period.start === null || period.end === null) {
        continue;
      }

      events.push({
        dateStr,
        sandhyaId,
        title: copy.sandhyas[sandhyaId].name,
        startMs: period.start,
        endMs: period.end,
        cityKey: options.city.key,
        cityName: options.city.name,
        timeZone: options.city.timeZone,
      });
    }
  }

  return events;
}

/**
 * Builds an Apple Shortcuts-compatible CSV (`Title,DateTime`) with ISO 8601 timestamps
 * including explicit timezone offsets.
 */
export function buildSandhyaCsv(
  options: Pick<
    SandhyaExportOptions,
    "startDateStr" | "durationDays" | "selectedSandhyas" | "city" | "lang"
  >,
): { content: string; eventCount: number } {
  const events = generateSandhyaEvents(options);
  const lines = ["Title,DateTime"];

  for (const ev of events) {
    const title = escapeCsvField(ev.title);
    const dateTime = formatIso8601WithOffset(ev.startMs, ev.timeZone);
    lines.push(`${title},${dateTime}`);
  }

  return {
    content: "\uFEFF" + lines.join("\r\n") + "\r\n",
    eventCount: events.length,
  };
}

/**
 * Builds an RFC 5545 compliant iCalendar (.ics) file with UTC timestamps,
 * deterministic UIDs, configurable VALARM alerts, UTF-8 text escaping,
 * CRLF line endings, and 75-octet line folding.
 */
export function buildSandhyaIcs(options: SandhyaExportOptions): {
  content: string;
  eventCount: number;
} {
  const events = generateSandhyaEvents(options);
  const dtstamp = formatIcsUtcTimestamp(options.dtstampMs ?? Date.now());
  const trigger = formatValarmTrigger(options.alarmMinutesBefore);
  const citySlug = sanitizeUidSegment(options.city.key);

  const rawLines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//e-Jataka//Sandhya Timings Export//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(`Sandhya Timings (${options.city.name})`)}`,
  ];

  for (const ev of events) {
    const uid = `ejataka-sandhya-${ev.dateStr}-${ev.sandhyaId}-${citySlug}@ejataka.local`;
    const escapedTitle = escapeIcsText(ev.title);
    const escapedCity = escapeIcsText(ev.cityName);
    const escapedDesc = escapeIcsText(`${ev.title} (${ev.cityName}) — Traditional Ghati Method`);

    rawLines.push(
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${formatIcsUtcTimestamp(ev.startMs)}`,
      `DTEND:${formatIcsUtcTimestamp(ev.endMs)}`,
      `SUMMARY:${escapedTitle}`,
      `DESCRIPTION:${escapedDesc}`,
      `LOCATION:${escapedCity}`,
      "STATUS:CONFIRMED",
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapedTitle}`,
      `TRIGGER:${trigger}`,
      "END:VALARM",
      "END:VEVENT",
    );
  }

  rawLines.push("END:VCALENDAR");

  const foldedLines = rawLines.map(foldIcsLine);
  return {
    content: foldedLines.join("\r\n") + "\r\n",
    eventCount: events.length,
  };
}

export function buildExportFilename(
  cityKey: string,
  startDateStr: string,
  durationDays: ExportDurationDays,
  ext: "csv" | "ics",
): string {
  const slug = sanitizeUidSegment(cityKey);
  return `sandhya-timings-${slug}-${startDateStr}-${durationDays}d.${ext}`;
}

export function triggerClientDownload(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
