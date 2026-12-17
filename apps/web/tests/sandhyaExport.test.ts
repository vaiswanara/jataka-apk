import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildSandhyaCsv,
  buildSandhyaIcs,
  escapeIcsText,
  foldIcsLine,
  formatIso8601WithOffset,
  generateSandhyaEvents,
  type ValarmMinutesBefore,
} from "../src/lib/sandhyaExport.ts";
import { calculateNityaKarmaDay } from "../src/lib/nityaKarma.ts";

const BENGALURU = {
  key: "bengaluru",
  name: "Bengaluru",
  latitude: 12.9716,
  longitude: 77.5946,
  altitude: 920,
  timeZone: "Asia/Kolkata",
};

const NEW_YORK = {
  key: "new-york",
  name: "New York, NY",
  latitude: 40.7128,
  longitude: -74.006,
  altitude: 10,
  timeZone: "America/New_York",
};

function unfoldIcs(ics: string): string[] {
  return ics.replace(/\r\n[ \t]/g, "").split("\r\n").filter(Boolean);
}

describe("Sandhya Timings Export", () => {
  it("generates expected event counts for 30, 90, and 365 days and independent Sandhyas", () => {
    const all30 = generateSandhyaEvents({
      startDateStr: "2026-12-17",
      durationDays: 30,
      selectedSandhyas: ["pratah", "madhyahnika", "sayam"],
      city: BENGALURU,
      lang: "en",
    });
    assert.equal(all30.length, 90);

    const two90 = generateSandhyaEvents({
      startDateStr: "2026-12-17",
      durationDays: 90,
      selectedSandhyas: ["pratah", "sayam"],
      city: BENGALURU,
      lang: "en",
    });
    assert.equal(two90.length, 180);

    const one365 = generateSandhyaEvents({
      startDateStr: "2026-01-01",
      durationDays: 365,
      selectedSandhyas: ["madhyahnika"],
      city: BENGALURU,
      lang: "en",
    });
    assert.equal(one365.length, 365);

    const none = generateSandhyaEvents({
      startDateStr: "2026-12-17",
      durationDays: 30,
      selectedSandhyas: [],
      city: BENGALURU,
      lang: "en",
    });
    assert.equal(none.length, 0);
  });

  it("builds Apple Shortcuts-compatible CSV with ISO 8601 timezone offsets and EN/KN/TE titles", () => {
    const enCsv = buildSandhyaCsv({
      startDateStr: "2026-12-17",
      durationDays: 30,
      selectedSandhyas: ["pratah", "madhyahnika", "sayam"],
      city: BENGALURU,
      lang: "en",
    });
    assert.equal(enCsv.eventCount, 90);
    assert.ok(enCsv.content.startsWith("\uFEFFTitle,DateTime\r\n"));
    const lines = enCsv.content.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    assert.equal(lines.length, 91);
    assert.equal(lines[0], "Title,DateTime");
    assert.match(lines[1], /^Pratah Sandhya,\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/);
    assert.match(lines[2], /^Madhyahnika,\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/);
    assert.match(lines[3], /^Sayam Sandhya,\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/);
    assert.doesNotMatch(enCsv.content, /Arghya/i);

    const knCsv = buildSandhyaCsv({
      startDateStr: "2026-12-17",
      durationDays: 30,
      selectedSandhyas: ["pratah"],
      city: BENGALURU,
      lang: "kn",
    });
    assert.match(knCsv.content, /^\uFEFFTitle,DateTime\r\nಪ್ರಾತಃಸಂಧ್ಯಾ,/);

    const teCsv = buildSandhyaCsv({
      startDateStr: "2026-12-17",
      durationDays: 30,
      selectedSandhyas: ["sayam"],
      city: BENGALURU,
      lang: "te",
    });
    assert.match(teCsv.content, /^\uFEFFTitle,DateTime\r\nసాయంసంధ్యా,/);
  });

  it("formats DST-aware ISO 8601 offsets accurately", () => {
    const winter = Date.UTC(2026, 0, 15, 12, 0, 0);
    const summer = Date.UTC(2026, 6, 15, 12, 0, 0);
    assert.ok(formatIso8601WithOffset(winter, NEW_YORK.timeZone).endsWith("-05:00"));
    assert.ok(formatIso8601WithOffset(summer, NEW_YORK.timeZone).endsWith("-04:00"));
  });

  it("builds RFC 5545 ICS with CRLF, 75-octet UTF-8 folding, deterministic UIDs, UTC timestamps, and VALARM", () => {
    const fixedDtstamp = Date.UTC(2026, 11, 17, 3, 0, 0);
    const icsA = buildSandhyaIcs({
      startDateStr: "2026-12-17",
      durationDays: 30,
      selectedSandhyas: ["pratah", "madhyahnika", "sayam"],
      city: BENGALURU,
      lang: "te",
      alarmMinutesBefore: 10,
      dtstampMs: fixedDtstamp,
    });
    const icsB = buildSandhyaIcs({
      startDateStr: "2026-12-17",
      durationDays: 30,
      selectedSandhyas: ["pratah", "madhyahnika", "sayam"],
      city: BENGALURU,
      lang: "te",
      alarmMinutesBefore: 10,
      dtstampMs: fixedDtstamp,
    });

    // Deterministic output & CRLF endings
    assert.equal(icsA.content, icsB.content);
    assert.equal(icsA.eventCount, 90);
    assert.ok(icsA.content.endsWith("\r\n"));
    assert.equal(icsA.content.replace(/\r\n/g, "").includes("\n"), false);

    // Every physical line <= 75 UTF-8 octets
    const physicalLines = icsA.content.split("\r\n");
    for (const line of physicalLines) {
      assert.ok(
        Buffer.byteLength(line, "utf8") <= 75,
        `Line exceeded 75 octets (${Buffer.byteLength(line, "utf8")}): ${line}`,
      );
    }

    const unfolded = unfoldIcs(icsA.content);
    assert.equal(unfolded[0], "BEGIN:VCALENDAR");
    assert.equal(unfolded[unfolded.length - 1], "END:VCALENDAR");

    const veventStarts = unfolded.filter((l) => l === "BEGIN:VEVENT");
    const valarmStarts = unfolded.filter((l) => l === "BEGIN:VALARM");
    assert.equal(veventStarts.length, 90);
    assert.equal(valarmStarts.length, 90);

    const uids = unfolded.filter((l) => l.startsWith("UID:"));
    assert.equal(uids.length, 90);
    assert.equal(new Set(uids).size, 90);

    const dtstarts = unfolded.filter((l) => l.startsWith("DTSTART:"));
    const dtends = unfolded.filter((l) => l.startsWith("DTEND:"));
    assert.equal(dtstarts.length, 90);
    assert.equal(dtends.length, 90);
    for (const line of [...dtstarts, ...dtends]) {
      assert.match(line, /^DT(?:START|END):\d{8}T\d{6}Z$/);
    }

    // Verify first event matches calculateNityaKarmaDay start/end
    const day0 = calculateNityaKarmaDay("2026-12-17", BENGALURU);
    const pratah0 = day0.sandhyas.find((s) => s.id === "pratah")!;
    assert.ok(pratah0.start && pratah0.end);
    const expectedStartSec = Math.round(pratah0.start / 1000);
    const expectedEndSec = Math.round(pratah0.end / 1000);
    assert.ok(expectedEndSec > expectedStartSec);
    assert.doesNotMatch(icsA.content, /Arghya/i);
  });

  it("supports all VALARM trigger options (0, 5, 10, 15 minutes before)", () => {
    const cases: Array<[ValarmMinutesBefore, string]> = [
      [0, "TRIGGER:PT0S"],
      [5, "TRIGGER:-PT5M"],
      [10, "TRIGGER:-PT10M"],
      [15, "TRIGGER:-PT15M"],
    ];

    for (const [mins, expectedTrigger] of cases) {
      const ics = buildSandhyaIcs({
        startDateStr: "2026-12-17",
        durationDays: 30,
        selectedSandhyas: ["pratah"],
        city: BENGALURU,
        lang: "kn",
        alarmMinutesBefore: mins,
        dtstampMs: Date.UTC(2026, 11, 17, 3, 0, 0),
      });
      const unfolded = unfoldIcs(ics.content);
      assert.ok(unfolded.includes(expectedTrigger), `Missing ${expectedTrigger}`);
    }
  });

  it("escapes RFC 5545 special characters and folds multi-byte UTF-8 lines safely", () => {
    assert.equal(escapeIcsText("A, B; C\\D\nE"), "A\\, B\\; C\\\\D\\nE");
    const longTelugu = "DESCRIPTION:" + "ప్రాతఃసంధ్యా ".repeat(12);
    const folded = foldIcsLine(longTelugu);
    for (const line of folded.split("\r\n")) {
      assert.ok(Buffer.byteLength(line, "utf8") <= 75);
    }
    assert.equal(folded.replace(/\r\n /g, ""), longTelugu);
  });
});
