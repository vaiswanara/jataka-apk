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

const { calculateJataka, computeTransitChart } = await server.ssrLoadModule("/src/lib/jataka.ts");
const { normalizeBhavaSelections } = await server.ssrLoadModule("/src/lib/sunriseBhavaRules.ts");
const {
  evaluateJatakaConditions,
  previewJatakaCustomRule,
  resolveAnalyzerConditions,
} = await server.ssrLoadModule("/src/lib/jatakaAnalyzer.ts");

// 1982-02-16 12:15 (Vrishabha Lagna, Guru in Tula = House 6, 9th aspect on House 2 Mithuna)
const srikChart = calculateJataka({
  year: 1982,
  month: 2,
  day: 16,
  hour: 12,
  minute: 15,
  second: 0,
  latitude: 13.2172,
  longitude: 79.1003,
  tzOffsetHours: 5.5,
  ayanamsha: 1,
});

const transitDate = new Date("2026-11-25T12:00:00");
const transitChart = computeTransitChart({
  date: transitDate,
  latitude: 13.2172,
  longitude: 79.1003,
  ayanamsha: 1,
});

test("0-based Lagna index evaluates Guru 9th aspect on 2nd house as PASS", () => {
  const conditions = resolveAnalyzerConditions(
    {
      bhavaRules: normalizeBhavaSelections({
        "aspect:Jupiter:require": { enabled: true, houses: [2] },
      }),
    },
    [],
    "general",
  );
  const res = evaluateJatakaConditions(
    srikChart,
    conditions,
    [],
    "general",
    { planetNaming: "sanskrit", rashiNaming: "sanskrit" },
  );
  assert.equal(res.totalCount, 1);
  assert.equal(res.passedCount, 1);
  assert.equal(res.items[0].status, "pass");
  assert.match(res.items[0].title, /2/);
  assert.match(res.items[0].detail, /Guru \(House 6\) aspects Houses/);
});

test("Sanskrit naming is applied to planet and rashi names in analysis details", () => {
  const conditions = resolveAnalyzerConditions(
    {
      bhavaRules: normalizeBhavaSelections({
        "placement:Jupiter:require": { enabled: true, houses: [6] },
      }),
    },
    [],
    "general",
  );
  const res = evaluateJatakaConditions(
    srikChart,
    conditions,
    [],
    "general",
    { planetNaming: "sanskrit", rashiNaming: "sanskrit" },
  );
  assert.equal(res.items[0].status, "pass");
  assert.match(res.items[0].detail, /Guru is in House 6 \(Tula\)/);
});

test("Extended conditions (Shadbala, Ashtakavarga, Transit, Dasha, Yogas) evaluate cleanly", () => {
  const conditions = resolveAnalyzerConditions({ bhavaRules: {} }, [], "general");
  const res = evaluateJatakaConditions(
    srikChart,
    conditions,
    [],
    "general",
    { planetNaming: "sanskrit", rashiNaming: "sanskrit" },
    {
      balarishta: true,
      vargottamaLagna: true,
      shadbalaLagnaLord: true,
      savLagna28: true,
      noSadeSati: true,
      mdLordKendraTrikona: true,
    },
    transitChart,
    transitDate,
  );
  assert.equal(res.totalCount, 6);
  assert.equal(res.passedCount + res.failedCount, 6);
});

test("Custom rules support D1, D9, T1 charts and Dasha lordship/rashi/house", () => {
  const rule = {
    id: "test-d9-t1-dasha",
    name: "D1 + D9 + T1 + Dasha",
    events: ["general"],
    groups: [
      {
        mode: "all",
        clauses: [
          { field: "bhava:placement:Jupiter:require", value: 6, negate: false, chart: "D1" },
          { field: "dasha:md", value: "Sun", negate: true },
          { field: "dasha:md:lord", value: 1, negate: true, chart: "D1" },
          { field: "dasha:md:rashi", value: 1, negate: true, chart: "T1" },
        ],
      },
    ],
  };

  const preview = previewJatakaCustomRule(rule, srikChart, transitChart, transitDate);
  assert.equal(typeof preview.status, "boolean");
  assert.equal(preview.groups[0].results.length, 4);
  assert.equal(preview.groups[0].results[0].status, true);
});

test("Classical Rishi-sutra rules (Dignity, Lord-to-Lord, Parivartana, Chandra, Neecha Bhanga, Shloka Note)", () => {
  const rule = {
    id: "test-classical-sutras",
    name: "Classical Sutras",
    note: "BPHS Ch. 41",
    events: ["general"],
    groups: [
      {
        mode: "all",
        clauses: [
          { field: "classical:dignity:planet", value: "Jupiter", negate: true, chart: "D1" },
          { field: "classical:lord-conj:1", value: 1, negate: true, chart: "D1" },
          { field: "classical:lord-aspect:5", value: 1, negate: true, chart: "D1" },
          { field: "classical:parivartana:1", value: 2, negate: true, chart: "D1" },
          { field: "classical:chandra:Jupiter", value: 12, negate: false, chart: "D1" },
          { field: "classical:chandra:Jupiter", value: ((transitChart.planets.find((p) => p.name === "Jupiter").rasiIndex - srikChart.moonPosition.rasiIndex + 12) % 12) + 1, negate: false, chart: "T1" },
        ],
      },
    ],
  };

  const conditions = resolveAnalyzerConditions({ bhavaRules: {} }, [], "general");
  const res = evaluateJatakaConditions(
    srikChart,
    conditions,
    [rule],
    "general",
    { planetNaming: "sanskrit", rashiNaming: "sanskrit" },
    { neechaBhanga: true },
    transitChart,
    transitDate,
  );
  assert.equal(res.totalCount, 2);
  const customItem = res.items.find((i) => i.id === "custom-test-classical-sutras");
  assert.ok(customItem);
  assert.equal(customItem.status, "pass");
  assert.match(customItem.detail, /BPHS Ch\. 41/);
});

test("Graha Yuddha, Pushkara Navamsha, and BAV >= 4 Bindus evaluate cleanly", () => {
  const rule = {
    id: "test-pushkara-bav",
    name: "Pushkara & BAV",
    events: ["general"],
    groups: [
      {
        mode: "all",
        clauses: [
          { field: "classical:pushkara:planet", value: "Lagna", negate: true },
          { field: "classical:bav:4plus", value: "Jupiter", negate: false },
        ],
      },
    ],
  };

  const conditions = resolveAnalyzerConditions({ bhavaRules: {} }, [], "general");
  const res = evaluateJatakaConditions(
    srikChart,
    conditions,
    [rule],
    "general",
    { planetNaming: "sanskrit", rashiNaming: "sanskrit" },
    {
      noGrahaYuddha: true,
      pushkaraNavamshaLagna: true,
      pushkaraNavamshaBenefics: true,
      bavLagnaLord4: true,
      bavGuru4: true,
      bavMoon4: true,
    },
    transitChart,
    transitDate,
  );
  assert.equal(res.totalCount, 7);
  const warItem = res.items.find((i) => i.id === "special-no-graha-yuddha");
  assert.ok(warItem);
  assert.equal(warItem.status, "pass");
});

test("Ashtakavarga category supports all 12 SAV houses, 7 BAV planets, and debilitated planet BAV", () => {
  const conditions = resolveAnalyzerConditions({ bhavaRules: {} }, [], "general");
  const res = evaluateJatakaConditions(
    srikChart,
    conditions,
    [],
    "general",
    { planetNaming: "sanskrit", rashiNaming: "sanskrit" },
    {
      savHouses: [1, 2, 5, 10, 11],
      savMinBindus: 25,
      bavPlanets: ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"],
      bavMinBindus: 4,
      bavLagnaLord4: true,
      bavDebilitated4: true,
    },
    transitChart,
    transitDate,
  );
  assert.equal(res.totalCount, 14);
  const debItem = res.items.find((i) => i.id === "strength-bav-debilitated");
  assert.ok(debItem);
});

test("SAV house comparison custom rule and Kendra/Trikona/Dusthana group sums evaluate accurately", () => {
  const savRule = {
    id: "test-sav-compare",
    name: "Lagna SAV > 6th SAV",
    events: ["general"],
    groups: [
      {
        mode: "all",
        clauses: [{ field: "classical:sav-gt:1", value: 6, negate: false }],
      },
    ],
  };
  const conditions = resolveAnalyzerConditions({ bhavaRules: {} }, [], "general");
  const res = evaluateJatakaConditions(
    srikChart,
    conditions,
    [savRule],
    "general",
    { planetNaming: "sanskrit", rashiNaming: "sanskrit" },
    {
      savKendraGtDusthana: true,
      savTrikonaGtDusthana: true,
      sav1Gt6: true,
      sav11Gt12: true,
    },
    transitChart,
    transitDate,
  );
  assert.equal(res.totalCount, 5);
  const h1GtH6 = res.items.find((i) => i.id === "strength-sav-1-gt-6");
  const customH1GtH6 = res.items.find((i) => i.id === "custom-test-sav-compare");
  assert.ok(h1GtH6 && customH1GtH6);
  assert.equal(h1GtH6.status, customH1GtH6.status);
});

test("Relative placement from any planet, lord, or house evaluates accurately", () => {
  const chart = srikChart;
  const sun = chart.planets.find((p) => p.name === "Sun");
  const mercury = chart.planets.find((p) => p.name === "Mercury");
  assert.ok(sun && mercury);
  const sunRasi = Math.floor(sun.fullLongitude / 30);
  const mercuryRasi = Math.floor(mercury.fullLongitude / 30);
  const expectedHouseFromSun = ((mercuryRasi - sunRasi + 12) % 12) + 1;

  const h5Rasi = (chart.ascendant.rasiIndex + 4) % 12;
  const saturn = chart.planets.find((p) => p.name === "Saturn");
  assert.ok(saturn);
  const satRasi = Math.floor(saturn.fullLongitude / 30);
  const expectedSatFromH5 = ((satRasi - h5Rasi + 12) % 12) + 1;

  const rules = [
    {
      id: "rel-sun",
      name: "Mercury from Sun",
      events: ["general"],
      groups: [{ mode: "all", clauses: [{ field: "xchart:D1:D1:from-Sun:Mercury", value: expectedHouseFromSun, negate: false }] }],
    },
    {
      id: "rel-h5",
      name: "Saturn from H5",
      events: ["general"],
      groups: [{ mode: "all", clauses: [{ field: "xchart:D1:D1:from-H5:Saturn", value: expectedSatFromH5, negate: false }] }],
    },
  ];

  const conditions = resolveAnalyzerConditions({ bhavaRules: {}, customRuleIds: ["rel-sun", "rel-h5"] }, rules, "general");
  const res = evaluateJatakaConditions(
    chart,
    conditions,
    rules,
    "general",
    { planetNaming: "sanskrit", rashiNaming: "sanskrit" },
  );
  const relSunItem = res.items.find((i) => i.id === "custom-rel-sun");
  const relH5Item = res.items.find((i) => i.id === "custom-rel-h5");
  assert.equal(relSunItem?.status, "pass", JSON.stringify(relSunItem));
  assert.equal(relH5Item?.status, "pass", JSON.stringify(relH5Item));
});
