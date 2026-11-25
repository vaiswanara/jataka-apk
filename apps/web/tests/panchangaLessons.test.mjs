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

const { PANCHANGA_TOPICS, buildPanchangaLesson } = await vite.ssrLoadModule("/src/lib/panchangaLessons.ts");
const { computePanchang, computeVargaPosition } = await vite.ssrLoadModule("/src/engine/panchangam.ts");
const { cityByKey } = await vite.ssrLoadModule("/src/engine/cities.ts");
const { calculatePanchangaDay, formatEndDateTime } =
  await vite.ssrLoadModule("/src/lib/panchangaMath.ts");
const { default: ToolsPage } = await vite.ssrLoadModule("/src/components/ToolsPage.tsx");
const { default: ResearchPage } = await vite.ssrLoadModule("/src/components/ResearchPage.tsx");
const { default: HomePage } = await vite.ssrLoadModule("/src/components/HomePage.tsx");
const { default: Sidebar } = await vite.ssrLoadModule("/src/components/Sidebar.tsx");
const { PanchangaToolInputs } = await vite.ssrLoadModule("/src/components/PanchangaLearningTool.tsx");
const { default: ChartLearningTools } = await vite.ssrLoadModule("/src/components/ChartLearningTools.tsx");
const { default: VedhaTool } = await vite.ssrLoadModule("/src/components/VedhaTool.tsx");
const { default: MasaLearningTool } = await vite.ssrLoadModule("/src/components/MasaLearningTool.tsx");
const { calculateMasaIngresses, calculateMasaLesson } = await vite.ssrLoadModule("/src/lib/masaTool.ts");
const { buildVedhaLesson } = await vite.ssrLoadModule("/src/lib/vedhaLesson.ts");
const { calculateVedha } = await vite.ssrLoadModule("/src/lib/gochara.ts");
const { ashtakavargaLesson, grahaStateLesson, kujaLesson, shadbalaLesson, vargaLesson } = await vite.ssrLoadModule("/src/lib/chartToolLessons.ts");
const { buildPlanetPosition, calculateJataka, DIVISIONAL_CHARTS, SHORT_RASHI_NAMES } = await vite.ssrLoadModule("/src/lib/jataka.ts");

const city = cityByKey("bengaluru");
const date = "2026-11-22";
const ayanamsha = 1;
const { latitude, longitude, altitude } = city;
const panchang = computePanchang(2026, 11, 22, latitude, longitude, altitude, ayanamsha);

function contextAt(localTime) {
  return calculatePanchangaDay(date, localTime, city, ayanamsha);
}

test("Planet Placement Finder appears only in e-PATA Home and sidebar", () => {
  const noop = () => {};
  const tabItems = [
    ["jataka", ["Jataka", "Match", "Profiles", "Sankalpa", "Daily Panchanga", "Muhurtha Analyzer", "Prashna", "Clock", "Terminal"]],
    ["epata", ["Lessons", "Live Classes", "Bhava Explorer", "Chart Practice", "Jataka Analyzer", "Tools", "Dasha &amp; Gochara Finder", "Match Finder", "Muhurtha Finder", "Planet Placement Finder"]],
  ];
  for (const [navigationSection, expected] of tabItems) {
    const props = { navigationSection, onSelectSection: noop };
    const home = renderToStaticMarkup(createElement(HomePage, { ...props, onNavigatePage: noop }));
    const sidebar = renderToStaticMarkup(createElement(Sidebar, {
      ...props, isOpen: true, onClose: noop, activePage: "home",
      onSelectPage: noop, theme: "light", onToggleTheme: noop,
    }));
    const labels = [...home.matchAll(/class="home-icon-label">([^<]+)</g)].map(([, label]) => label);
    assert.deepEqual(labels, [...expected, "Messages", "Settings", "About Me", "Support", "Privacy", "Refresh"]);
    assert.doesNotMatch(home, /<h2/);
    assert.doesNotMatch(sidebar, /<h3/);
    assert.equal(sidebar.includes(">Chart Practice</span>"), navigationSection === "epata");
    assert.equal(sidebar.includes('href="./?page=dasha-gochara-lab"'), navigationSection === "epata");
    assert.equal(/href="\.\/\?page=research"[^>]*>.*?>Planet Placement Finder<\/span>/.test(sidebar), navigationSection === "epata");
    assert.equal(sidebar.includes(">Dasha &amp; Gochara Finder</span>"), navigationSection === "epata");
    assert.equal(sidebar.includes('href="./?page=jataka-analyzer"'), navigationSection === "epata");
  }
});

test("Tools gives each tool a category and exposes category jump links", () => {
  const page = renderToStaticMarkup(createElement(ToolsPage));
  const groups = [
    ["converters", ["Ghati-Phala Converter", "Rashi-Longitude Converter", "Nakshatra-Pada Finder"]],
    ["panchanga", ["How Panchanga Is Calculated", "Adhika Masa", "Kshaya Masa", "Ekadashi Calculation and Observance", "Eclipse Calculation"]],
    ["chart-analysis", ["Divisional Charts", "Graha Motion, Combustion and Avasthas", "Shadbala", "Ashtakavarga", "Kuja Dosham and Exceptions"]],
    ["dasha-bala", ["Vimshottari Dasha Balance", "Tara Bala", "Vedha &amp; Vama Vedha (Vipareeta Vedha)"]],
  ];
  for (const [id, titles] of groups) {
    assert.ok(page.includes(`href="#tools-${id}"`));
    const group = page.split(`id="tools-${id}"`)[1].split("</section>")[0];
    for (const title of titles) assert.ok(group.includes(`<summary><span>${title}</span>`));
    assert.equal((group.match(/<summary>/g) ?? []).length, titles.length);
  }
  assert.match(page, />Dasha &amp; Gochara<\/h2>/);
  assert.doesNotMatch(page, /Planet Placement Finder/);
  const research = renderToStaticMarkup(createElement(ResearchPage));
  assert.match(research, />Planet Placement Finder<\/h1>/);
  assert.match(research, /aria-label="Janma Nakshatra and Pada"/);
  assert.match(research, /<option value="0">Ashwini<\/option>/);
  assert.match(research, /<option value="26">Revati<\/option>/);
  assert.match(research, /<select disabled=""><option value="" selected="">Any Pada<\/option>/);
  assert.equal((research.match(/<select\b/g) ?? []).length, 3);
  assert.match(research, /<h2>D1 Placement Chart<\/h2>.*<h2 id="research-results-title">Matching Periods<\/h2>/);
});

test("Masa tools distinguish an Adhika month, a Kshaya month, and an ordinary month", () => {
  const adhika = calculateMasaIngresses("2026-05-25", city, ayanamsha);
  assert.equal(adhika.ingresses.length, 0);
  assert.equal(calculateMasaLesson("adhika", "2026-05-25", city, ayanamsha).value, "Adhika Jyeshtha");

  const kshaya = calculateMasaIngresses("1983-01-20", city, ayanamsha);
  assert.deepEqual(kshaya.ingresses.map(({ month }) => month), ["Pausha", "Magha"]);
  assert.ok(kshaya.start < kshaya.ingresses[0].time);
  assert.ok(kshaya.ingresses[0].time < kshaya.ingresses[1].time);
  assert.ok(kshaya.ingresses[1].time < kshaya.end);
  const result = calculateMasaLesson("kshaya", "1983-01-20", city, ayanamsha);
  assert.equal(result.value, "Kshaya Magha");
  assert.match(result.steps.at(-1).explanation, /names the lunation Pausha/);

  const ordinary = calculateMasaIngresses(date, city, ayanamsha);
  assert.equal(ordinary.ingresses.length, 1);
  assert.equal(calculateMasaLesson("kshaya", date, city, ayanamsha).value, "No Kshaya Masa · Kartika");
  const equinoxLunation = calculateMasaIngresses("2026-04-01", city, ayanamsha);
  assert.deepEqual(equinoxLunation.ingresses.map(({ sign }) => sign), [0]);
  assert.ok(equinoxLunation.start < equinoxLunation.ingresses[0].time && equinoxLunation.ingresses[0].time < equinoxLunation.end);
});

test("both Masa panels show date and place fields and a worked example button", () => {
  for (const [kind, example] of [["adhika", "Adhika Jyeshtha"], ["kshaya", "Kshaya Magha"]]) {
    const panel = renderToStaticMarkup(createElement(MasaLearningTool, { kind }));
    assert.match(panel, /<input[^>]*type="date"/);
    assert.match(panel, /Place\s*<select/);
    assert.ok(panel.includes(`Use ${example} example`));
  }
});

test("Vedha and Vama Vedha use the forward and reverse pairs from natal Moon", () => {
  const vedha = buildVedhaLesson("Jupiter", 0, { Jupiter: 4, Saturn: 3 });
  const vama = buildVedhaLesson("Jupiter", 0, { Jupiter: 3, Saturn: 4 });
  assert.equal(vedha.value, calculateVedha("Jupiter", 5, { Jupiter: 4, Saturn: 3 }, 0).text);
  assert.equal(vama.value, calculateVedha("Jupiter", 4, { Jupiter: 3, Saturn: 4 }, 0).text);
  assert.match(vedha.steps[2].calculation, /House 5 → Vedha house 4/);
  assert.match(vama.steps[2].calculation, /House 4 → Vama Vedha house 5/);
  const wraps = buildVedhaLesson("Jupiter", 11, { Jupiter: 3, Saturn: 2 });
  assert.equal(wraps.value, vedha.value);
});

test("Vedha lesson identifies excluded Grahas and preserves other occupants", () => {
  const ignored = buildVedhaLesson("Sun", 0, { Sun: 2, Saturn: 8 });
  assert.equal(ignored.value, "No Vedha or Vama Vedha");
  assert.match(ignored.steps[3].explanation, /Excluded.*Shani/);
  const mixed = buildVedhaLesson("Sun", 0, { Sun: 2, Saturn: 8, Jupiter: 8 });
  assert.equal(mixed.value, "Vedha by Guru");
  assert.match(buildVedhaLesson("Jupiter", 0, { Jupiter: 0 }).steps[2].calculation, /no Vedha pair/);
});

test("Tools lists the Panchanga lesson and its expanded panel has inputs and all topics", () => {
  const page = renderToStaticMarkup(createElement(ToolsPage));
  assert.match(page, /<summary><span>How Panchanga Is Calculated<\/span>/);
  const panel = renderToStaticMarkup(createElement(PanchangaToolInputs));
  assert.match(panel, /<input type="date"/);
  assert.match(panel, /<input type="time"/);
  assert.equal((panel.match(/<optgroup /g) ?? []).length, 4);
  assert.match(panel, /<option value="bengaluru"[^>]*>Bengaluru<\/option>/);
  for (const { id } of PANCHANGA_TOPICS) assert.ok(panel.includes(`<option value="${id}"`), id);
  assert.match(panel, /class="tools-steps"/);
});

test("all eighteen topics produce worked steps for a daily Panchanga snapshot", () => {
  const context = contextAt("09:30");
  assert.equal(PANCHANGA_TOPICS.length, 18);
  for (const { id } of PANCHANGA_TOPICS) {
    const result = buildPanchangaLesson(id, context);
    assert.ok(result.value);
    assert.ok(result.steps.length >= 2, id);
    assert.ok(result.steps.every(({ title, calculation }) => title && calculation), id);
  }
  for (const [topic, engineName] of [["rahu","Rahu Kalam"], ["yama","Yamaganda"], ["gulika","Gulika Kalam"], ["abhijit","Abhijit Muhurta"]]) {
    const interval = panchang.muhurats.find(({ name }) => name === engineName);
    const expected = [interval.start, interval.end].map((ms) => formatEndDateTime(ms, date, city.timeZone)).join(" – ");
    assert.equal(buildPanchangaLesson(topic, context).value, expected);
  }
});

test("Vaara and Hora use the previous Vaara before local sunrise", () => {
  const early = buildPanchangaLesson("hora", contextAt("05:30"));
  assert.match(early.value, /^Shanivara · /);
  assert.match(early.steps[1].title, /night/);
  const daylight = buildPanchangaLesson("hora", contextAt("09:30"));
  assert.match(daylight.value, /^Ravivara · /);
  assert.match(daylight.steps[1].title, /daylight/);
});

test("Panchakam shows its four operands and derives the displayed remainder", () => {
  const lesson = buildPanchangaLesson("panchaka", contextAt("09:30"));
  const operands = [...lesson.steps[0].calculation.matchAll(/\d+/g)].map(([value]) => Number(value));
  assert.equal(operands.length, 4);
  const remainder = operands.reduce((sum, value) => sum + value, 0) % 9;
  assert.equal(lesson.steps[2].calculation, `${remainder} → ${lesson.value}`);
});

test("Brahma Muhurtham explains the fixed 48-minute window alongside the engine window", () => {
  const context = contextAt("09:30");
  const format = (ms) => formatEndDateTime(ms, date, city.timeZone);
  const lesson = buildPanchangaLesson("brahma", context);
  const { sunrise } = context.panchang;
  assert.equal(lesson.value, `${format(sunrise - 96 * 60_000)} - ${format(sunrise - 48 * 60_000)}`);
  assert.equal(lesson.steps.at(-1).calculation, `${format(sunrise - 96 * 60_000)} - ${format(sunrise)}`);
  assert.match(buildPanchangaLesson("lagnaTyajyam", context).detail, / - /);
});

test("each new chart tools panel renders a fictional example, a saved profile choice, and worked steps", (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const profile = { id: "test-chart", name: "Saved example", date: "2000-01-01", time: "10:30", cityKey: "bengaluru" };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key) => key === "ejataka-birth-profiles" ? JSON.stringify([profile]) : null,
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
  const page = renderToStaticMarkup(createElement(ToolsPage));
  for (const [topic, title] of [
    ["varga", "Divisional Charts"], ["shadbala", "Shadbala"],
    ["ashtakavarga", "Ashtakavarga"], ["kuja", "Kuja Dosham and Exceptions"],
    ["grahaState", "Graha Motion, Combustion and Avasthas"],
  ]) {
    assert.ok(page.includes(`<summary><span>${title}</span>`));
    const panel = renderToStaticMarkup(createElement(ChartLearningTools, { topic }));
    assert.match(panel, /Fictional practice chart/);
    assert.match(panel, /Enter birth details/);
    assert.match(panel, /Saved example/);
    assert.match(panel, /class="tools-steps"/);
  }
  const vedha = renderToStaticMarkup(createElement(VedhaTool));
  assert.match(vedha, /Janma Rashi/);
  assert.match(vedha, /Saved example/);
  assert.match(vedha, /Transit date/);
  assert.match(vedha, /Vama Vedha example/);
  assert.match(vedha, /class="tools-steps"/);
});

test("varga lessons agree with engine placements, including D30 unequal segments", () => {
  assert.equal(computeVargaPosition(1, 2).rasiIndex, 3);
  assert.equal(computeVargaPosition(1, 30).rasiIndex, 1);
  for (const { varga } of DIVISIONAL_CHARTS) {
    for (const longitude of [0, 5, 12, 20, 25, 35, 40, 48, 55, 359.99]) {
      const lesson = vargaLesson(varga, { name: "Lagna", longitude });
      assert.equal(lesson.value, SHORT_RASHI_NAMES[computeVargaPosition(longitude, varga).rasiIndex]);
      assert.equal(lesson.steps.some(({ title }) => title.includes("unequal")), varga === 30);
    }
  }
});

test("Shadbala and Ashtakavarga steps agree with the chart's engine values", () => {
  const chart = calculateJataka({
    year: 2000, month: 1, day: 1, hour: 10, minute: 30, second: 0, tzOffsetHours: 5.5, latitude, longitude, ayanamsha,
  });
  const points = [chart.ascendant, ...chart.planets].map(({ name, fullLongitude }) => ({ name, longitude: fullLongitude }));
  for (const row of chart.shadbala) {
    const planet = points.find(({ name }) => name === row.name);
    const lesson = shadbalaLesson(row, planet.longitude, chart.ascendant.fullLongitude);
    assert.ok(lesson.value.includes(`${row.totalRupas} Rupas`));
    assert.equal(row.kalaBala, 45);
    assert.match(lesson.steps.find(({ title }) => title === "Kala Bala").explanation, /placeholder/);
  }
  for (const planet of chart.ashtakavarga.bav) {
    for (let sign = 0; sign < 12; sign++) {
      const lesson = ashtakavargaLesson(chart.ashtakavarga, points, planet.planetId, sign);
      const contributors = lesson.steps.slice(0, 8).map(({ calculation }) => Number(calculation.match(/([01]) Bindu$/)[1]));
      assert.equal(contributors.reduce((a, b) => a + b, 0), planet.bindus[sign]);
      assert.equal(chart.ashtakavarga.bav.reduce((sum, { bindus }) => sum + bindus[sign], 0), chart.ashtakavarga.sarvashtakavarga.bindus[sign]);
    }
  }
});

test("Kuja Dosham checks the three references and distinguishes the two kinds of exceptions", () => {
  const planets = (jupiter) => [
    { name: "Mars", longitude: 60 }, { name: "Moon", longitude: 330 },
    { name: "Venus", longitude: 90 }, { name: "Jupiter", longitude: jupiter },
  ];
  const ordinary = kujaLesson(30, planets(120));
  assert.match(ordinary.value, /^3 of 3 .*2 after exceptions$/);
  assert.match(ordinary.steps.find(({ title }) => title === "Count from Lagna").calculation, /house–Rashi exception applies/);
  assert.match(kujaLesson(30, planets(60)).value, /0 after exceptions$/);
});

test("graha lesson uses the shorter solar arc and the speed-dependent combustion limit", () => {
  const sun = buildPlanetPosition("Sun", 359);
  const mercury = buildPlanetPosition("Mercury", 11.5, true, false, "Neutral", -0.2);
  const lesson = grahaStateLesson(mercury, sun);
  assert.match(lesson.value, /Retrograde.*-0.20000/);
  assert.match(lesson.steps[2].calculation, /12.5°.*12°.*Outside combustion limit/);
  assert.match(lesson.steps.at(-1).calculation, /Swapna/);
});

test("Baladi counts odd and even Rashi portions in opposite order", () => {
  const sun = buildPlanetPosition("Sun", 99);
  const state = (longitude) => {
    const mars = buildPlanetPosition("Mars", longitude, false, false, "OwnSign", 0.5);
    return grahaStateLesson(mars, sun).steps.find(({ title }) => title.includes("Baladi")).calculation;
  };
  assert.match(state(0), /→ Bala\./);
  assert.match(state(6), /→ Kumara\./);
  assert.match(state(30), /→ Mrita\./);
  assert.match(state(36), /→ Vriddha\./);
});
