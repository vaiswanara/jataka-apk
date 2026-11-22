import assert from "node:assert/strict";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const server = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
});
after(() => server.close());

const { calculateGhatiSunrise, ghatiPhalaToClock, clockToGhatiPhala, formatElapsedTime, formatGhatiClock, resolveGhatiSunrise } =
  await server.ssrLoadModule("/src/lib/ghatiPhala.ts");
const { cityByKey } = await server.ssrLoadModule("/src/engine/cities.ts");
const { computePanchang } = await server.ssrLoadModule("/src/engine/panchangam.ts");

test("converter matches the worked example in both directions", () => {
  const sunrise = "2000-01-01T06:00";
  const result = ghatiPhalaToClock(sunrise, { ghati: 10, phala: 15, viphala: 0 });
  assert.equal(new Date(result.clock).toISOString(), "2000-01-01T10:06:00.000Z");
  assert.deepEqual(clockToGhatiPhala(sunrise, "2000-01-01T10:06"), {
    ghati: 10, phala: 15, viphala: 0, elapsedSeconds: 14_760,
  });
});

test("converter carries the date across midnight without losing Viphala", () => {
  const sunrise = "2000-02-28T06:00";
  const result = ghatiPhalaToClock(sunrise, { ghati: 45, phala: 15, viphala: 17.5 });
  assert.equal(new Date(result.clock).toISOString(), "2000-02-29T00:06:07.000Z");
  assert.deepEqual(clockToGhatiPhala(sunrise, "2000-02-29T00:06:07"), {
    ghati: 45, phala: 15, viphala: 17.5, elapsedSeconds: 65_167,
  });
});

test("converter shows elapsed hours and minutes first and keeps seconds in brackets", () => {
  const start = "2000-01-01T06:00";
  const elapsed = clockToGhatiPhala(start, "2000-01-02T12:15:19");
  assert.deepEqual(elapsed, { ghati: 75, phala: 38, viphala: 17.5, elapsedSeconds: 108_919 });
  assert.deepEqual(formatElapsedTime(elapsed.elapsedSeconds), { time: "30 h 15 min", seconds: "(19 s)" });
  assert.deepEqual(formatElapsedTime(14_760), { time: "4 h 6 min", seconds: "" });
  const extra = ghatiPhalaToClock(start, { ghati: 0, phala: 0, viphala: 1 });
  assert.deepEqual(formatGhatiClock(extra.clock), { time: formatGhatiClock(Date.UTC(2000, 0, 1, 6)).time, seconds: "(0.4 s)" });
});

test("converter rejects impossible dates, reversed times and out-of-range units", () => {
  const sunrise = "2000-01-01T06:00";
  assert.throws(() => clockToGhatiPhala("2001-02-29T06:00", "2001-03-01T10:06"), /valid date/);
  assert.throws(() => clockToGhatiPhala(sunrise, "2000-01-01T05:59"), /before sunrise/);
  assert.throws(() => ghatiPhalaToClock(sunrise, { ghati: 1, phala: 60, viphala: 0 }), /0 to 59/);
  assert.throws(() => ghatiPhalaToClock(sunrise, { ghati: 1, phala: 0, viphala: 60 }), /0 to 59.5/);
});

test("calculated sunrise uses the Daily Panchanga engine and the selected city's local date", () => {
  const bengaluru = cityByKey("bengaluru");
  const expected = computePanchang(2026, 11, 22, bengaluru.latitude, bengaluru.longitude, bengaluru.altitude, 1).sunrise;
  assert.equal(calculateGhatiSunrise("2026-11-22", bengaluru), Math.round(expected / 1000) * 1000);
  assert.notEqual(calculateGhatiSunrise("2026-11-22", cityByKey("chennai")), Math.round(expected / 1000) * 1000);

  const auckland = {
    key: "auckland", name: "Auckland", telugu: "Auckland",
    latitude: -36.85, longitude: 174.76, altitude: 0, timeZone: "Pacific/Auckland",
  };
  const sunrise = calculateGhatiSunrise("2026-11-22", auckland);
  assert.equal(new Date(sunrise).toISOString().slice(0, 10), "2026-11-21");
  assert.match(formatGhatiClock(sunrise, auckland.timeZone).time, /22 Nov 2026/);
});

test("calculated-mode targets account for clock changes in the city's time zone", () => {
  const sunrise = Date.UTC(2026, 2, 29, 0, 30);
  const result = clockToGhatiPhala(sunrise, "2026-03-29T02:30", "Europe/London");
  assert.equal(result.elapsedSeconds, 3600);
  assert.throws(() => clockToGhatiPhala(sunrise, "2026-03-29T01:30", "Europe/London"), /skipped or repeated/);
});

test("a pre-sunrise clock time uses the previous local sunrise without a second date input", () => {
  const bengaluru = cityByKey("bengaluru");
  const date = "1982-02-20";
  const early = resolveGhatiSunrise(date, bengaluru, "04:20");
  assert.equal(early.previousDay, true);
  assert.equal(early.selectedDateSunrise, calculateGhatiSunrise(date, bengaluru));
  assert.equal(early.epoch, calculateGhatiSunrise("1982-02-19", bengaluru));
  assert.ok(clockToGhatiPhala(early.epoch, `${date}T04:20`, bengaluru.timeZone).ghati < 60);

  const later = resolveGhatiSunrise(date, bengaluru, "10:00");
  assert.equal(later.previousDay, false);
  assert.equal(later.epoch, early.selectedDateSunrise);
});

test("manual sunrise needs only the time and handles month rollover", () => {
  const early = resolveGhatiSunrise("2000-03-01", "06:00", "04:20");
  assert.equal(early.previousDay, true);
  assert.equal(new Date(early.epoch).toISOString(), "2000-02-29T06:00:00.000Z");
  const exact = resolveGhatiSunrise("2000-03-01", "06:00", "06:00");
  assert.equal(exact.previousDay, false);
  assert.equal(clockToGhatiPhala(exact.epoch, "2000-03-01T06:00").elapsedSeconds, 0);
});

test("a polar fallback is not presented as a calculated local sunrise", () => {
  const polarCity = {
    key: "pole", name: "North Pole", telugu: "North Pole",
    latitude: 89, longitude: 0, altitude: 0, timeZone: "UTC",
  };
  assert.throws(() => calculateGhatiSunrise("2026-12-22", polarCity), /Sunrise is unavailable/);
});
