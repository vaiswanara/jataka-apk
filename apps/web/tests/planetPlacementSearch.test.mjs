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

const { PLACEMENT_ORDER, PLACEMENT_POINTS, searchPlanetPlacements, analyzePlanetPlacements } = await server.ssrLoadModule("/src/lib/planetPlacementSearch.ts");
const { createPlacementLink, readPlacementLink } = await server.ssrLoadModule("/src/lib/planetPlacementLink.ts");
const { cityByKey } = await server.ssrLoadModule("/src/engine/cities.ts");
const { computeTransitChart } = await server.ssrLoadModule("/src/lib/jataka.ts");
const { findBhavaTimingMatches, findDoubleTransitMatches, getSupportedDashaWindows, mergeBhavaTimingRanges } = await server.ssrLoadModule("/src/lib/bhavaTiming.ts");
const { getGuruBala, getShaniBala } = await server.ssrLoadModule("/src/lib/gocharaBala.ts");
const ayanamsha = 1;
const time = (value) => Date.parse(value);
const coordinates = { latitude: 12.9716, longitude: 77.5946 };

test("Guru and Shani Bala classify all twelve houses from Janma Rashi", () => {
  const houses = Array.from({ length: 12 }, (_, index) => index + 1);
  assert.deepEqual(houses.filter((house) => getGuruBala(house) === "Stable"), [2, 5, 7, 9, 11]);
  assert.deepEqual(houses.filter((house) => getGuruBala(house) === "Partial"), [1, 10]);
  assert.deepEqual(houses.filter((house) => getShaniBala(house) === "Sade Sati"), [1, 2, 12]);
  assert.deepEqual(houses.filter((house) => getShaniBala(house) === "Ashtama Shani"), [8]);
  assert.deepEqual(houses.filter((house) => getShaniBala(house) === "Ardhashtama Shani"), [4]);
  assert.deepEqual(houses.filter((house) => getShaniBala(house) === "Favourable"), [3, 6, 11]);
  assert.deepEqual(houses.filter((house) => getShaniBala(house) === "Neutral"), [5, 7, 9, 10]);
});

test("Bhava timing summary merges touching and overlapping periods while keeping gaps", () => {
  const matches = [{ start: 30, end: 40 }, { start: 10, end: 20 }, { start: 18, end: 22 }, { start: 40, end: 50 }];
  assert.deepEqual(mergeBhavaTimingRanges(matches), [{ start: 10, end: 22 }, { start: 30, end: 50 }]);
  assert.deepEqual(matches[0], { start: 30, end: 40 });
  assert.deepEqual(mergeBhavaTimingRanges([]), []);
});

test("Bhava timing clips supported Dasha periods and requires both transit planets", () => {
  const start = time("2026-11-23T00:00:00Z");
  const end = time("2026-11-24T00:00:00Z");
  const boundary = time("2026-11-23T06:00:00Z");
  const antardasha = { lord: "Sun", startDate: new Date(start - 1000), endDate: new Date(end + 1000), pratyantardashas: [
    { lord: "Mercury", startDate: new Date(start - 1000), endDate: new Date(boundary) },
    { lord: "Rahu", startDate: new Date(boundary), endDate: new Date(end + 1000) },
  ] };
  const intervals = [{ ...antardasha, lord: "Moon", antardashas: [antardasha] }];
  const range = { start, end };
  const periods = getSupportedDashaWindows(intervals, new Set(["Rahu"]), range);
  assert.deepEqual(periods, [{ start: boundary, end, path: ["Moon", "Sun", "Rahu"] }]);
  assert.equal(getSupportedDashaWindows(intervals, new Set(["Sun"]), range).length, 2);
  assert.equal(getSupportedDashaWindows(intervals, new Set(["Moon"]), range).length, 2);
  const request = { start, end, ayanamsha, periods };
  const [match] = findBhavaTimingMatches({ ...request, targetRashi: 8 });
  assert.equal(match.start, boundary);
  assert.equal(match.end, end);
  assert.deepEqual(match.transits, [
    { planet: "Jupiter", rashi: 4, relation: 5 },
    { planet: "Saturn", rashi: 11, relation: 10 },
  ]);
  assert.deepEqual(findBhavaTimingMatches({ ...request, targetRashi: 0 }), []);
  assert.deepEqual(findDoubleTransitMatches({ ...request, targetRashis: [0, 8, 8] }), [{ ...match, targetRashi: 8 }]);
  assert.deepEqual(findDoubleTransitMatches({ ...request, targetRashis: [8], periods: [] }), []);
});

function matchesAt(ms, placements, place = coordinates) {
  const chart = computeTransitChart({ date: new Date(ms), ...place, ayanamsha });
  return Object.entries(placements).every(([name, rashi]) =>
    name === "Lagna" ? chart.ascendant.rasiIndex === rashi
      : chart.planets.some((planet) => planet.name === name && planet.rasiIndex === rashi),
  );
}

test("a search intersects three planets and its boundaries match the forward chart", () => {
  const placements = { Jupiter: 1, Saturn: 10, Moon: 3 };
  const windows = searchPlanetPlacements({
    start: time("2025-01-01T00:00:00+05:30"), end: time("2025-03-01T00:00:00+05:30"), ayanamsha, placements,
  });
  assert.equal(windows.length, 2);
  assert.deepEqual(windows.map(({ start }) => new Date(start).toISOString().slice(0, 10)), ["2025-01-13", "2025-02-10"]);
  for (const { start, end } of windows) {
    assert.ok(matchesAt((start + end) / 2, placements));
    assert.ok(matchesAt(start + 2000, placements));
    assert.ok(matchesAt(end - 2000, placements));
    assert.equal(matchesAt(start - 2000, placements), false);
    assert.equal(matchesAt(end + 2000, placements), false);
  }
});

test("retrograde reentry creates a separate interval and the selected bounds clip it", () => {
  const placements = { Jupiter: 2 };
  const start = time("2025-06-01");
  const end = time("2026-01-01");
  const windows = searchPlanetPlacements({ start, end, ayanamsha, placements });
  assert.equal(windows.length, 2);
  assert.equal(windows[0].start, start);
  assert.equal(windows[1].end, end);
  assert.ok(windows[0].end < time("2025-11-15") && time("2025-11-15") < windows[1].start);
  assert.ok(matchesAt(windows[1].start + 2000, placements));
  assert.equal(matchesAt(windows[1].start - 2000, placements), false);
});

test("the zodiac wrap finds Mesha and the finder validates supported placements", () => {
  const request = { start: time("2025-04-01"), end: time("2025-05-01"), ayanamsha };
  const [window] = searchPlanetPlacements({ ...request, placements: { Sun: 0 } });
  assert.equal(window.end, request.end);
  assert.ok(matchesAt(window.start + 2000, { Sun: 0 }));
  assert.equal(matchesAt(window.start - 2000, { Sun: 0 }), false);
  assert.deepEqual(PLACEMENT_ORDER.map((point) => PLACEMENT_POINTS[point]), ["Sa", "Ra", "Gu", "Ku", "Su", "Sk", "Bu", "Ch", "Lg"]);
  assert.throws(() => searchPlanetPlacements({ ...request, placements: { Ketu: 11 } }), /valid Rashi/);
  assert.throws(() => searchPlanetPlacements({ ...request, placements: {} }), /at least one planet/);
  assert.throws(() => searchPlanetPlacements({ ...request, end: request.start, placements: { Sun: 0 } }), /chronological order/);
});

test("Lagna crosses sign boundaries at the selected place and combines with a planet filter", () => {
  const start = time("2025-01-13");
  const end = time("2025-01-14");
  const placements = { Lagna: 0 };
  const request = { start, end, ayanamsha, placements, coordinates };
  const windows = searchPlanetPlacements(request);
  assert.equal(windows.length, 1);
  const [window] = windows;
  assert.equal(matchesAt(window.start - 2000, placements), false);
  assert.ok(matchesAt(window.start + 2000, placements));
  assert.ok(matchesAt(window.end - 2000, placements));
  assert.equal(matchesAt(window.end + 2000, placements), false);
  assert.deepEqual(searchPlanetPlacements({ ...request, placements: { ...placements, Jupiter: 1 } }), windows);
  assert.deepEqual(searchPlanetPlacements({ ...request, placements: { ...placements, Jupiter: 2 } }), []);
  const london = { latitude: 51.5074, longitude: -0.1278 };
  const [localWindow] = searchPlanetPlacements({ ...request, coordinates: london });
  assert.ok(Math.abs(localWindow.start - window.start) > 1000);
  assert.ok(matchesAt((localWindow.start + localWindow.end) / 2, placements, london));
  assert.throws(() => searchPlanetPlacements({ ...request, coordinates: undefined }), /Choose a place/);
});

test("Janma Nakshatra and a short Pada can be found on their own and narrowed by Moon's Rashi", () => {
  const request = { start: time("2025-01-01"), end: time("2025-02-01"), ayanamsha, placements: {} };
  const krittika = { index: 2 };
  const [whole] = searchPlanetPlacements({ ...request, janmaNakshatra: krittika });
  const firstPada = { ...request, janmaNakshatra: { ...krittika, pada: 1 } };
  const [pada] = searchPlanetPlacements(firstPada);
  const moonAt = (ms) => computeTransitChart({ date: new Date(ms), ...coordinates, ayanamsha })
    .planets.find(({ name }) => name === "Moon");
  assert.ok(pada.end - pada.start < 8 * 3_600_000);
  assert.ok(Math.abs(pada.start - whole.start) < 1000);
  assert.ok(pada.end < whole.end);
  assert.equal(moonAt(pada.start - 2000).nakshatraName, "Bharani");
  assert.equal(moonAt(pada.start + 2000).nakshatraName, "Krittika");
  assert.equal(moonAt(pada.end - 2000).pada, 1);
  assert.equal(moonAt(pada.end + 2000).pada, 2);
  assert.deepEqual(searchPlanetPlacements({ ...firstPada, placements: { Moon: 0 } }), [pada]);
  assert.deepEqual(searchPlanetPlacements({ ...firstPada, placements: { Moon: 1 } }), []);
  const [vrishabha] = searchPlanetPlacements({ ...request, placements: { Moon: 1 }, janmaNakshatra: krittika });
  assert.ok(Math.abs(vrishabha.start - pada.end) < 1000);
  assert.ok(Math.abs(vrishabha.end - whole.end) < 1000);
  assert.throws(() => searchPlanetPlacements({ ...request, janmaNakshatra: { index: 0, pada: 5 } }), /valid Janma Nakshatra/);
});

test("research tracks cumulative time even when adding Lagna splits a period into more matches", () => {
  const request = {
    start: time("2025-01-13"), end: time("2025-01-15"), ayanamsha, coordinates,
    placements: { Lagna: 0, Jupiter: 1 },
  };
  const { range, windows, stages } = analyzePlanetPlacements(request);
  assert.deepEqual(range, { start: request.start, end: request.end });
  assert.deepEqual(stages.map(({ criterion, count }) => [criterion.point, count]), [["Jupiter", 1], ["Lagna", 2]]);
  assert.ok(stages[1].duration < stages[0].duration);
  assert.equal(stages[1].duration, windows.reduce((sum, { start, end }) => sum + (end - start), 0));
  assert.ok(windows.every(({ start, end }) => matchesAt((start + end) / 2, request.placements)));
});

test("an incompatible Moon sign keeps earlier Nakshatra and Pada stages for comparison", () => {
  const result = analyzePlanetPlacements({
    start: time("2025-01-01"), end: time("2025-02-01"), ayanamsha,
    placements: { Moon: 1 }, janmaNakshatra: { index: 2, pada: 1 },
  });
  assert.deepEqual(result.stages.map(({ criterion, count }) => [criterion.kind, count]), [["nakshatra", 1], ["pada", 1], ["rashi", 0]]);
  assert.ok(result.stages[0].duration > result.stages[1].duration);
  assert.deepEqual(result.windows, []);
});

test("search links round-trip placements, ayanamsha and a custom place across devices", () => {
  const city = { ...cityByKey("bengaluru"), key: "class-site", name: "Class site", isCustom: true };
  const settings = {
    city, dates: { from: "2025-01-01", to: "2025-02-01" }, ayanamsha: 3,
    placements: { Moon: 0, Lagna: 11 }, janmaNakshatra: { index: 0, pada: 4 },
  };
  const link = new URL(createPlacementLink("https://example.test/ejataka/?name=private#old", settings));
  assert.equal(link.pathname, "/ejataka/");
  assert.equal(link.hash, "");
  assert.equal(link.searchParams.has("name"), false);
  const loaded = readPlacementLink(link.searchParams, []);
  assert.deepEqual(loaded.dates, settings.dates);
  assert.deepEqual(loaded.placements, settings.placements);
  assert.deepEqual(loaded.janmaNakshatra, settings.janmaNakshatra);
  assert.equal(loaded.ayanamsha, settings.ayanamsha);
  const { name, latitude, longitude, timeZone } = city;
  assert.deepEqual(loaded.city, {
    name, latitude, longitude, timeZone, key: "research-link-place", telugu: name, altitude: 0, isCustom: true,
  });
  assert.equal(readPlacementLink(link.searchParams, [city]).city, city);
  for (const tampered of [
    { dates: { from: "2025-02-30", to: "2025-03-01" } },
    { ayanamsha: 99 },
    { placements: { Ketu: 1 } },
    { city: { ...city, timeZone: "Unknown/Zone" } },
  ]) {
    const broken = new URL(createPlacementLink(link.href, { ...settings, ...tampered }));
    assert.throws(() => readPlacementLink(broken.searchParams, []), /could not be loaded/);
  }
  assert.equal(readPlacementLink(new URLSearchParams("page=jataka&search=anything"), []), undefined);
});
