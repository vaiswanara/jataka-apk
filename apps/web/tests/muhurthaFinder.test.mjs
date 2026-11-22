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

const { cityByKey } = await server.ssrLoadModule("/src/engine/cities.ts");
const { scanPanchangaDates } = await server.ssrLoadModule("/src/lib/muhurthaFinder.ts");
const { scanMuhurtha } = await server.ssrLoadModule("/src/lib/muhurthaScan.ts");
const { computePanchang } = await server.ssrLoadModule("/src/engine/panchangam.ts");
const { createClockCalculator, computeClockData } = await server.ssrLoadModule("/src/lib/astroClockMath.ts");
const { DEFAULT_SETTINGS, PANCHANGA_OPTIONS } = await server.ssrLoadModule("/src/lib/settings.ts");
const city = cityByKey("bengaluru");
const allAngas = Object.fromEntries(Object.entries(PANCHANGA_OPTIONS).map(([key, options]) =>
  [key, options.map(({ key }) => key)],
));
const permissiveSettings = { ...DEFAULT_SETTINGS, panchanga: allAngas };

test("date search includes both endpoints and scans beyond the former thirty-day window", () => {
  const result = scanPanchangaDates("2026-11-25", "2026-12-31", city, "general", permissiveSettings);
  assert.equal(result.days, 37);
  assert.equal(result.passingDates[0].date, "2026-11-25");
  assert.equal(result.passingDates.at(-1).date, "2026-12-31");
});

test("each Panchanga preference can exclude a formerly passing date", () => {
  const date = "2026-11-25";
  assert.equal(scanPanchangaDates(date, date, city, "general", permissiveSettings).passingDates.length, 1);
  for (const key of Object.keys(allAngas)) {
    const settings = { ...permissiveSettings, panchanga: { ...allAngas, [key]: [] } };
    assert.equal(scanPanchangaDates(date, date, city, "general", settings).passingDates.length, 0, key);
  }
});

test("invalid and reversed ranges report errors", () => {
  const scan = (from, to) => scanPanchangaDates(from, to, city, "general", permissiveSettings);
  assert.throws(() => scan("2026-02-30", "2026-03-01"), /starting date/);
  assert.throws(() => scan("2026-02-01", "2026-02-30"), /ending date/);
  assert.throws(() => scan("2026-02-02", "2026-02-01"), /end on or after/);
  assert.throws(() => scan("2026-01-01", "2026-12-31"), /180 days/);
});

test("the full Muhurtha scan reports progress and retains dated Lagna results", () => {
  const request = {
    fromDate: "2026-11-25", toDate: "2026-11-26", city, eventType: "general", timeWindow: "morning",
    settings: permissiveSettings, balaPeople: [{ nakshatra: "" }, { nakshatra: "" }],
    enableSecondPerson: false, eclipseEvents: [],
  };
  const progress = [];
  const results = scanMuhurtha(structuredClone(request), (...update) => progress.push(update));
  assert.deepEqual(progress, [[1, 2], [2, 2]]);
  assert.deepEqual(results.map(({ date }) => date), [request.fromDate, request.toDate]);
  for (const { panchang, lagnasInWindow, shuddhaLagnas } of results) {
    assert.equal(lagnasInWindow[0].startMs, panchang.sunrise);
    assert.ok(lagnasInWindow.every(({ timeStr24 }) => /^\d{2}:\d{2}$/.test(timeStr24)));
    assert.deepEqual(shuddhaLagnas, lagnasInWindow.filter(({ isShuddha }) => isShuddha));
  }
  assert.throws(() => scanMuhurtha({ ...request, toDate: "2026-02-30" }), /date range/);
});

test("the clock reuses daily Panchanga without caching the moving clock values", () => {
  let loads = 0;
  const calculate = createClockCalculator((...args) => {
    loads++;
    return computePanchang(...args);
  });
  const first = Date.parse("2026-11-22T05:00:00Z");
  const second = first + 1000;
  const initial = calculate(first, city, 1);
  const dailyLoads = loads;
  assert.ok(dailyLoads > 0);
  const next = calculate(second, city, 1);
  assert.equal(loads, dailyLoads);
  assert.notEqual(next.lagna, initial.lagna);
  assert.deepEqual(next, computeClockData(second, city, 1));
  assert.deepEqual(calculate(second, city, 3), computeClockData(second, city, 3));
  assert.ok(loads > dailyLoads);
  assert.deepEqual(calculate(first + 86_400_000, city, 1), computeClockData(first + 86_400_000, city, 1));
});
