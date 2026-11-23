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

const { buildPlanetPosition, calculateJataka } = await server.ssrLoadModule("/src/lib/jataka.ts");
const { getTopicStrength, STRENGTH_TOPICS } = await server.ssrLoadModule("/src/lib/topicStrength.ts");
const { buildManualLearningChart, calculateProfileLearningChart } =
  await server.ssrLoadModule("/src/lib/studentLearningChart.ts");
const { formatTerminalLearning } = await server.ssrLoadModule("/src/lib/terminalLearning.ts");
const { getChartPracticeAnalysis, getPracticeBhavaStrength, getPracticePlacement, practiceGrahaInfluence } =
  await server.ssrLoadModule("/src/lib/chartPractice.ts");
const input = {
  year: 2000, month: 4, day: 1, hour: 14, minute: 0, second: 0,
  latitude: 12.9716, longitude: 77.5946, tzOffsetHours: 5.5,
};
const chart = calculateJataka(input);
const getTopic = (id) => STRENGTH_TOPICS.find((topic) => topic.id === id);
const VRISHABHA_PRACTICE_CHART = "2 11 8 6 10 7 10 6 3 9";

test("manual entries use fixed Rashi numbers and drive the strength analysis", () => {
  const chart = buildManualLearningChart(VRISHABHA_PRACTICE_CHART);
  assert.deepEqual(buildManualLearningChart(" 2, 11, 8 6,10, 7, 10, 6, 3, 9 "), chart);
  assert.equal(chart.ascendant.rasiIndex, 1);
  assert.deepEqual(chart.d1RasiMap[10], [{ name: "Sun", rasiIndex: 10 }]);
  const analysis = getTopicStrength(chart, { primaryBhavas: [10], karakas: ["Sun"] });
  assert.equal(analysis.houses[0].lordName, "Saturn");
  assert.equal(analysis.planets.get("Sun").strength.bhava, 10);
  assert.equal(analysis.planets.get("Sun").strength.isCombust, undefined);
  assert.equal(analysis.planets.get("Saturn").strength.isRetrograde, undefined);

  for (const invalid of ["", "2 11 8", "2 11 8 6 10 7 10 6 3 13", "2,,11 8 6 10 7 10 6 3 9", "2 1e1 8 6 10 7 10 6 3 9"]) {
    assert.throws(() => buildManualLearningChart(invalid), /exactly 10 Rashi numbers/);
  }
});

test("partial Bhava Explorer entries keep planet slots and use only the entered placements", () => {
  const options = { allowOmittedPlanets: true };
  const chart = buildManualLearningChart("2, -, 0, 6, -, 7, 0, 6, -, 0", options);
  assert.deepEqual(chart, buildManualLearningChart("2 - - 6 - 7 - 6 - -", options));
  assert.deepEqual(chart.planets.map(({ name }) => name), ["Mars", "Jupiter", "Saturn"]);
  assert.deepEqual(chart.d1RasiMap[5].map(({ name }) => name), ["Mars", "Saturn"]);
  assert.deepEqual(Object.keys(chart.d1RasiMap), ["1", "5", "6"]);

  const analysis = getTopicStrength(chart, { primaryBhavas: [4, 5, 10], karakas: ["Sun"] });
  assert.equal(analysis.houses[0].lordName, "Sun");
  assert.equal(analysis.houses[0].lordRasiIndex, undefined);
  assert.deepEqual(analysis.houses[0].aspects, []);
  assert.deepEqual(analysis.houses[1].occupants.map(({ name }) => name), ["Mars", "Saturn"]);
  assert.deepEqual(analysis.houses[2].aspects, [{ planet: "Jupiter", number: 5 }]);
  assert.equal(analysis.planets.get("Sun").strength, undefined);
  assert.ok(analysis.lordConnections.every(({ relation }) => relation === "Placement unavailable"));

  const lagnaOnly = buildManualLearningChart("2 0 - - 0 - 0 - 0 -", options);
  assert.deepEqual(lagnaOnly.planets, []);
  assert.deepEqual(lagnaOnly.d1RasiMap, { 1: [lagnaOnly.ascendant] });
  for (const invalid of ["0 - - 6 - 7 - 6 - -", "- - - 6 - 7 - 6 - -", "2 - - 13 - 7 - 6 - -", "2 - - 6 - 7 - 6 -"]) {
    assert.throws(() => buildManualLearningChart(invalid, options), /Lagna/);
  }
  assert.throws(() => buildManualLearningChart("2 - 0 6 - 7 - 6 - -"), /exactly 10 Rashi numbers/);
});

test("terminal student commands use the same chart and accept Sanskrit graha aliases", () => {
  const chart = buildManualLearningChart(VRISHABHA_PRACTICE_CHART);
  assert.match(formatTerminalLearning(chart, "bhava", ["10"]), /Kumbha[\s\S]*Surya/);
  assert.match(formatTerminalLearning(chart, "graha", ["sk"]), /Sukra.*Makara.*Bhava 9/);
  const summary = formatTerminalLearning(chart, "strength", ["10", "Su"]);
  assert.match(summary, /Bhava Bala[\s\S]*Karaka Bala[\s\S]*Bhava Lord Bala.*Shani/);
  assert.match(summary, /Motion: Unavailable/);
  assert.throws(() => formatTerminalLearning(chart, "bhava", ["13"]), /1 to 12/);
  assert.throws(() => formatTerminalLearning(chart, "graha", ["unknown"]), /planet name/);
});

test("chart practice finds the selected house, lord, Karaka placements and Maitri on a manual chart", () => {
  const chart = buildManualLearningChart(VRISHABHA_PRACTICE_CHART);
  const { house, planets } = getChartPracticeAnalysis(chart, 4);
  assert.deepEqual([house.bhava, house.rasiIndex, house.lordName, house.lordBhava], [4, 4, "Sun", 10]);
  assert.deepEqual(house.aspects, [{ planet: "Sun", number: 7 }]);
  const venus = planets.find(({ name }) => name === "Venus");
  assert.equal(venus.bhava, 9);
  assert.deepEqual(venus.sameRashi.map(({ name }) => name), ["Mercury"]);
  assert.deepEqual(venus.maitri, { permanent: "Friend", temporary: "Enemy", combined: "Neutral", distance: 9 });
  assert.equal(planets.find(({ name }) => name === "Moon").dignity, "Debilitation sign");
  assert.equal(planets.find(({ name }) => name === "Rahu").maitri, undefined);
  assert.equal(getChartPracticeAnalysis(chart, 12).house.rasiIndex, 0);
});

test("chart practice uses the saved chart's degree-based dignities, Rashi and Lagna", () => {
  const { chart } = calculateProfileLearningChart({ date: "2000-07-01", time: "14:00:25", cityKey: "london" }, 3);
  const { house, planets } = getChartPracticeAnalysis(chart, 1);
  assert.equal(house.rasiIndex, chart.ascendant.rasiIndex);
  const sun = chart.planets.find(({ name }) => name === "Sun");
  const sunReview = planets.find(({ name }) => name === "Sun");
  assert.equal(sunReview.rasiIndex, sun.rasiIndex);
  assert.equal(sunReview.dignity, sun.dignity);
});

test("practice markers prioritize debilitation, combustion and malefic influences", () => {
  const chart = buildManualLearningChart(VRISHABHA_PRACTICE_CHART);
  const { house, planets } = getChartPracticeAnalysis(chart, 4);
  const moon = planets.find(({ name }) => name === "Moon");
  assert.equal(moon.strength.symbol, "-");
  assert.ok(moon.strength.positive.includes("Kendra placement"));
  assert.ok(moon.strength.negative.includes("Debilitation"));
  assert.equal(getPracticeBhavaStrength(house).symbol, "-");
  assert.ok(getPracticeBhavaStrength(house).negative.includes("Malefic aspect from Sun"));
  const mars = planets.find(({ name }) => name === "Mars");
  assert.equal(mars.strength.symbol, "-");
  assert.ok(mars.strength.positive.includes("Trikona placement"));
  assert.ok(mars.strength.negative.includes("Malefic conjunction from Saturn"));
  assert.ok(planets.find(({ name }) => name === "Mercury").strength.positive.includes("Benefic conjunction from Venus"));
  assert.ok(planets.find(({ name }) => name === "Venus").strength.positive.includes("Friendly sign"));
  assert.deepEqual([1, 6, 11].map((bhava) => getPracticePlacement(bhava).symbol), ["+", "-", "N"]);
  assert.deepEqual(["Jupiter", "Rahu", "Ketu", "Moon", "Mercury"].map(practiceGrahaInfluence), ["+", "-", "-", "N", "N"]);

  const mercury = chart.planets.find(({ name }) => name === "Mercury");
  mercury.isCombust = true;
  const combust = getChartPracticeAnalysis(chart, 4).planets.find(({ name }) => name === "Mercury").strength;
  assert.equal(combust.symbol, "-");
  assert.ok(combust.positive.includes("Trikona placement"));
  assert.ok(combust.negative.includes("Combustion"));

  const dusthana = getPracticeBhavaStrength({ ...house, bhava: 6, occupants: [{ name: "Jupiter" }], aspects: [] });
  assert.equal(dusthana.symbol, "+/-");
});

test("saved profiles use their birth time, city or manual coordinates, and the chosen ayanamsha", () => {
  const profile = { date: "2000-07-01", time: "14:00:25", cityKey: "london" };
  const london = calculateProfileLearningChart(profile, 3);
  assert.equal(london.placeName, "London");
  assert.equal(london.timeZone, "Europe/London");
  assert.equal(london.fixedOffset, undefined);
  assert.equal(london.chart.birthTimeUtc.toISOString(), "2000-07-01T13:00:25.000Z");
  assert.equal(london.chart.ayanamshaMode, 3);
  const manual = calculateProfileLearningChart({
    ...profile, manualCoords: true, placeName: "Practice location",
    latitude: input.latitude, longitude: input.longitude, timezoneOffset: 0,
  }, 3);
  assert.equal(manual.placeName, "Practice location");
  assert.equal(manual.fixedOffset, 0);
  assert.deepEqual([manual.latitude, manual.longitude], [input.latitude, input.longitude]);
  assert.equal(manual.chart.birthTimeUtc.toISOString(), "2000-07-01T14:00:25.000Z");
  const expected = calculateJataka({ ...input, month: 7, second: 25, tzOffsetHours: 0, ayanamsha: 3 });
  assert.equal(manual.chart.ascendant.fullLongitude, expected.ascendant.fullLongitude);
  assert.throws(() => calculateProfileLearningChart({ ...profile, time: "" }, 3), /valid birth date and time/);
});

test("the same topic has different lords with different ascendants", () => {
  const marriage = getTopic("marriage");
  const original = getTopicStrength(chart, marriage);
  const alternate = getTopicStrength(calculateJataka({ ...input, hour: 12 }), marriage);
  assert.deepEqual(original.houses.map(({ bhava, lordName }) => [bhava, lordName]), [[7, "Saturn"]]);
  assert.deepEqual(alternate.houses.map(({ bhava, lordName }) => [bhava, lordName]), [[7, "Jupiter"]]);
});

test("topics support multiple houses, multiple Karakas and the two lordship groups of one planet", () => {
  const education = getTopicStrength(chart, getTopic("higher-education"));
  assert.deepEqual(education.houses.map(({ bhava }) => bhava), [5, 9]);
  assert.deepEqual(education.karakas, ["Jupiter"]);

  const profession = getTopicStrength(chart, getTopic("profession"));
  assert.deepEqual(profession.karakas, ["Saturn", "Sun"]);
  assert.deepEqual(profession.planets.get("Saturn").strength.lordships, [
    { bhava: 7, group: "Kendra" }, { bhava: 8, group: "Dusthana" },
  ]);

  const contextual = getTopicStrength(chart, {
    ...getTopic("higher-education"), additionalBhavas: [9, 4],
    contextualKarakas: [{ name: "Mercury", note: "Study skills" }],
  });
  assert.deepEqual(contextual.houses.map(({ bhava }) => bhava), [5, 9, 4]);
  assert.ok(contextual.planets.get("Mercury").roles.includes("Contextual Karaka"));
});

test("one planet can be the Karaka, occupant and lord without multiple evidence entries", () => {
  const saturn = buildPlanetPosition("Saturn", 310);
  const alternate = {
    ascendant: buildPlanetPosition("Lagna", 32),
    planets: [saturn],
    d1RasiMap: { 10: [saturn] },
  };
  const result = getTopicStrength(alternate, getTopic("profession"));
  assert.deepEqual(result.planets.get("Saturn").roles, ["Karaka", "Lord of Bhava 10", "Occupies Bhava 10"]);
  assert.deepEqual(result.houseObservations[0].malefics, ["Saturn"]);
  assert.equal(result.lordConnections.find(({ lord, karaka }) => lord === karaka).relation, "Same planet in both roles");
  assert.equal(result.planets.get("Sun").strength, undefined);
  assert.equal(result.planets.get("Saturn").strength.dignity, undefined);
});

test("nodes are natural malefics and unsupported aspects remain unavailable", () => {
  const result = getTopicStrength(chart, {
    ...getTopic("marriage"), contextualKarakas: [{ name: "Rahu", note: "Practice example" }],
  });
  for (const node of ["Rahu", "Ketu"]) {
    assert.equal(result.planets.get(node).nature, "malefic");
    assert.equal(result.planets.get(node).strength.aspects, undefined);
    assert.ok(!result.houses[0].aspects.some(({ planet }) => planet === node));
  }
});

test("a mutual sign exchange is visible and a same-sign relationship remains distinct", () => {
  const mars = buildPlanetPosition("Mars", 33);
  const venus = buildPlanetPosition("Venus", 2);
  const mercury = buildPlanetPosition("Mercury", 10);
  const example = {
    ascendant: buildPlanetPosition("Lagna", 5),
    planets: [mars, venus, mercury],
    d1RasiMap: { 0: [venus, mercury], 1: [mars] },
  };
  const result = getTopicStrength(example, { id: "exchange", label: "Practice", primaryBhavas: [1], karakas: ["Venus"] });
  assert.equal(result.planets.get("Mars").strength.exchange, "Venus");
  assert.deepEqual(result.planets.get("Venus").strength.sameRashi.map(({ name }) => name), ["Mercury"]);
  assert.ok(result.lordConnections.some(({ relation }) => relation === "Exchange signs"));
});
