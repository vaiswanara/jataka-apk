import assert from "node:assert/strict";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const vite = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
});
after(() => vite.close());
const { cityByKey } = await vite.ssrLoadModule("/src/engine/cities.ts");
const { calculateLocalEclipses } = await vite.ssrLoadModule("/src/lib/localEclipses.ts");
const { calculateEkadashi, siddhantaPositions } = await vite.ssrLoadModule("/src/lib/ekadashiTool.ts");
const { default: ToolsPage } = await vite.ssrLoadModule("/src/components/ToolsPage.tsx");
const { default: CalendarLearningTools } = await vite.ssrLoadModule("/src/components/CalendarLearningTools.tsx");

test("both calendar tools are listed on the Tools page and take a date and place", () => {
  const page = renderToStaticMarkup(createElement(ToolsPage));
  assert.match(page, /<summary><span>Eclipse Calculation<\/span>/);
  assert.match(page, /<summary><span>Ekadashi Calculation and Observance<\/span>/);
  for (const type of ["eclipse", "ekadashi"]) {
    const tool = renderToStaticMarkup(createElement(CalendarLearningTools, { type }));
    assert.match(tool, /input type="date"/);
    assert.match(tool, /<label>Place<select>/);
  }
});

test("Burgess appendix reproduces the two mean longitudes after 1,811,981 days", () => {
  const positions = siddhantaPositions(588465.5 - 75.7683 / 360 + 1_811_981);
  assert.ok(Math.abs(positions.sunMean - (270 + 23 + 17 / 60 + 1 / 3600)) < 0.001);
  assert.ok(Math.abs(positions.moonMean - (90 + 9 + 44 / 60 + 19 / 3600)) < 0.001);
  const washington = siddhantaPositions(588465.5 - 75.7683 / 360 + 1_811_981 + 0.42453);
  assert.ok(Math.abs(washington.sun - 295) < 0.02);
  assert.ok(Math.abs(washington.moon - (102 + 54 / 60)) < 0.02);
});

test("both Ekadashi models use the same sunrise and resolve independent tithi boundaries", () => {
  const result = calculateEkadashi("2026-11-19", cityByKey("bengaluru"));
  assert.equal(result.paksha, "Shukla");
  assert.ok(Math.abs(result.drik.start - Date.parse("2026-11-20T07:15:00+05:30")) < 3 * 60_000);
  assert.notEqual(result.drik.start, result.siddhanta.start);
  for (const model of [result.drik, result.siddhanta]) {
    assert.ok(model.start < model.end && model.end < model.hariVasaraEnd && model.hariVasaraEnd < model.dvadashiEnd);
    assert.ok(model.days.every(({ sunrise, arunodaya }) => sunrise - arunodaya === 96 * 60_000));
    assert.ok(model.smarta);
    assert.ok(model.bhagavata);
    assert.ok([model.smarta.sunriseTithi, model.bhagavata.sunriseTithi].every((index) => [11, 12].includes(index)));
  }
  const sunriseByDate = new Map(result.drik.days.map(({ date, sunrise }) => [date, sunrise]));
  const sharedDays = result.siddhanta.days.filter(({ date }) => sunriseByDate.has(date));
  assert.ok(sharedDays.length > 0);
  assert.ok(sharedDays.every(({ date, sunrise }) => sunriseByDate.get(date) === sunrise));
});

test("local solar calculation finds totality in Dallas and no April 8 eclipse in Bengaluru", () => {
  const dallas = { ...cityByKey("newyork"), name: "Dallas", latitude: 32.78, longitude: -96.8, altitude: 130, timeZone: "America/Chicago" };
  const [event] = calculateLocalEclipses("2024-04-08", dallas).solar;
  assert.equal(event?.kind, "Total");
  assert.ok(Math.abs(event.peak - Date.parse("2024-04-08T18:42:00Z")) < 3 * 60_000, new Date(event.peak).toISOString());
  assert.ok(event.contacts.every(({ visible }) => visible));
  const bengaluru = calculateLocalEclipses("2024-04-08", cityByKey("bengaluru"));
  assert.ok(bengaluru.solar.every(({ peak }) => new Date(peak).toISOString().slice(0, 10) !== "2024-04-08"));
});

test("lunar peak agrees with the NASA 2025 March result and visibility depends on the city", () => {
  const result = calculateLocalEclipses("2025-03-14", cityByKey("newyork"));
  const [event] = result.lunar;
  assert.equal(event?.kind, "Total");
  assert.ok(event.peakVisible);
  assert.ok(Math.abs(event.peak - Date.parse("2025-03-14T06:58:42Z")) < 3 * 60_000, new Date(event.peak).toISOString());
  const bengaluru = calculateLocalEclipses("2025-03-14", cityByKey("bengaluru"));
  assert.ok(bengaluru.lunar.every(({ peak }) => new Date(peak).toISOString().slice(0, 10) !== "2025-03-14"));
});
