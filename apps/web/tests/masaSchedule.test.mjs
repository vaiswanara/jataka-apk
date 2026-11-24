import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const vite = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
});

test.after(() => vite.close());

const { calculateOneYearMasaSchedule } = await vite.ssrLoadModule("/src/lib/masaTool.ts");
const { cityByKey } = await vite.ssrLoadModule("/src/engine/cities.ts");
const { default: FinderMasaDialog } = await vite.ssrLoadModule("/src/components/FinderMasaDialog.tsx");

test("calculateOneYearMasaSchedule returns a full year of lunar months starting from From Date", () => {
  const city = cityByKey("bengaluru");
  const schedule = calculateOneYearMasaSchedule("2026-11-19", city, 1);

  // In 1 year, there should be 12 to 14 lunar months
  assert.ok(schedule.length >= 12 && schedule.length <= 14);

  // First month should contain or start near 2026-11-19 (Kartika)
  assert.equal(schedule[0].name, "Kartika");
  assert.ok(schedule[0].start < Date.parse("2026-11-19T00:00:00Z"));
  assert.ok(schedule[0].end > Date.parse("2026-11-19T00:00:00Z"));

  // Check that the months are contiguous (end of one is start of the next)
  for (let i = 0; i < schedule.length - 1; i++) {
    assert.ok(Math.abs(schedule[i].end - schedule[i + 1].start) < 1000);
    assert.equal(schedule[i].index, i + 1);
  }

  // The last month's end should be at least 1 year after fromDate
  const oneYearLater = Date.parse("2026-11-19T00:00:00Z") + 365 * 86_400_000;
  assert.ok(schedule[schedule.length - 1].end >= oneYearLater);
});

test("calculateOneYearMasaSchedule correctly identifies Adhika and Nija months in 2026", () => {
  const city = cityByKey("bengaluru");
  const schedule = calculateOneYearMasaSchedule("2026-03-01", city, 1);

  const adhika = schedule.find((item) => item.name === "Adhika Jyeshtha");
  const nija = schedule.find((item) => item.name === "Nija Jyeshtha");

  assert.ok(adhika, "Adhika Jyeshtha should be present in 2026 schedule");
  assert.ok(nija, "Nija Jyeshtha should be present in 2026 schedule");
  assert.equal(adhika.isAdhika, true);
  assert.equal(nija.isNija, true);
  assert.ok(Math.abs(adhika.end - nija.start) < 1000);
});

test("FinderMasaDialog renders lunar months table in English without Telugu text", () => {
  const city = cityByKey("bengaluru");
  const dialogRef = { current: null };
  const html = renderToStaticMarkup(
    createElement(FinderMasaDialog, {
      dialog: dialogRef,
      fromDate: "2026-11-19",
      place: city,
      ayanamsha: 1,
    })
  );

  // Must contain English table headers
  assert.match(html, /Lunar Months \(Maasa\)/);
  assert.match(html, /<th[^>]*>Lunar Month<\/th>/);
  assert.match(html, /<th[^>]*>Start Date<\/th>/);
  assert.match(html, /<th[^>]*>End Date<\/th>/);
  assert.match(html, /Kartika/);
  assert.match(html, /09-11-2026/);
  assert.match(html, /09-12-2026/);
  assert.match(html, /finder-masa-close-btn/);

  // Serial number '#' and time should NOT be present
  assert.doesNotMatch(html, /<th[^>]*>#<\/th>/, "Serial number column should be removed");
  assert.doesNotMatch(html, /\d{1,2}:\d{2}\s*(am|pm)/i, "Time should be removed");

  // Must NOT contain any Telugu script characters
  assert.doesNotMatch(html, /[\u0C00-\u0C7F]/, "Should not contain any Telugu Unicode characters");
});
