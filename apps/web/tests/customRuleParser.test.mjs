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

const { parseBulkCustomRules, parseCustomRuleFormula } = await server.ssrLoadModule("/src/lib/customRuleParser.ts");
const { isCustomRuleList } = await server.ssrLoadModule("/src/lib/sunriseCustomRules.ts");

test("parses planet short names, houses, rashis, lords, in, notin, AND, OR", () => {
  const cases = [
    ["Su in H6", "bhava:placement:Sun:require", 6],
    ["Ch notin H8", "bhava:placement:Moon:exclude", 8],
    ["Ku in R1", "bhava:rashi:Mars:require", 1],
    ["Bu notin R12", "bhava:rashi:Mercury:exclude", 12],
    ["Gu aspects H5", "bhava:aspect:Jupiter:require", 5],
    ["Sk in R12", "bhava:rashi:Venus:require", 12],
    ["Sa notin H1", "bhava:placement:Saturn:exclude", 1],
    ["Ra in H6", "bhava:placement:Rahu:require", 6],
    ["Ke in H12", "bhava:placement:Ketu:require", 12],
    ["L2 in H6", "bhava:lord_placement:2:require", 6],
    ["L6 notin R6", "bhava:lord_rashi:6:exclude", 6],
  ];

  for (const [formula, expectedField, expectedVal] of cases) {
    const res = parseCustomRuleFormula(formula);
    assert.ok("groups" in res, `Expected valid parse for ${formula}`);
    assert.equal(res.groups[0].clauses[0].field, expectedField);
    assert.equal(res.groups[0].clauses[0].value, expectedVal);
  }
});

test("parses AND, OR, chart prefixes, strength/dignity, and MD-AD", () => {
  const compound = parseCustomRuleFormula("D9: Sk in H7 AND Ku notin H8");
  assert.ok("groups" in compound);
  assert.equal(compound.groups[0].mode, "all");
  assert.equal(compound.groups[0].clauses.length, 2);
  assert.equal(compound.groups[0].clauses[0].chart, "D9");

  const orExpr = parseCustomRuleFormula("T1: Gu aspects H7 OR Sa aspects H7");
  assert.ok("groups" in orExpr);
  assert.equal(orExpr.groups[0].mode, "any");
  assert.equal(orExpr.groups[0].clauses[0].chart, "T1");
  assert.equal(orExpr.groups[0].clauses[1].chart, "T1");

  const strength = parseCustomRuleFormula("L2 is Weak AND L11 is Strong");
  assert.ok("groups" in strength);
  assert.equal(strength.groups[0].clauses[0].field, "classical:strength:lord-weak");
  assert.equal(strength.groups[0].clauses[1].field, "classical:strength:lord-strong");

  const dasha = parseCustomRuleFormula("MD-AD of L2 and L6");
  assert.ok("groups" in dasha);
  assert.equal(dasha.groups.length, 4);

  const noconj = parseCustomRuleFormula("L6 noconjunct L10 AND Ch noconjunct Ra");
  assert.ok("groups" in noconj);
  assert.equal(noconj.groups[0].clauses[0].field, "classical:lord-conj:6");
  assert.equal(noconj.groups[0].clauses[0].negate, true);
  assert.equal(noconj.groups[0].clauses[1].field, "classical:planet-assoc:Moon");
  assert.equal(noconj.groups[0].clauses[1].negate, true);

  const transitFromCh = parseCustomRuleFormula("T1: Gu from Ch in H5 OR Gu from Ch in H9");
  assert.ok("groups" in transitFromCh);
  assert.equal(transitFromCh.groups[0].mode, "any");
  assert.equal(transitFromCh.groups[0].clauses[0].field, "classical:chandra:Jupiter");
  assert.equal(transitFromCh.groups[0].clauses[0].chart, "T1");
  assert.equal(transitFromCh.groups[0].clauses[0].value, 5);
  assert.equal(transitFromCh.groups[0].clauses[1].chart, "T1");
  assert.equal(transitFromCh.groups[0].clauses[1].value, 9);

  const aspectTargets = parseCustomRuleFormula("Gu aspects Ch AND Sa notaspects L7 AND L7 aspects Sk");
  assert.ok("groups" in aspectTargets);
  assert.equal(aspectTargets.groups[0].clauses[0].field, "classical:planet-aspect:Jupiter");
  assert.equal(aspectTargets.groups[0].clauses[0].value, "Moon");
  assert.equal(aspectTargets.groups[0].clauses[0].negate, false);
  assert.equal(aspectTargets.groups[0].clauses[1].field, "classical:planet-aspect-lord:Saturn");
  assert.equal(aspectTargets.groups[0].clauses[1].value, 7);
  assert.equal(aspectTargets.groups[0].clauses[1].negate, true);
  assert.equal(aspectTargets.groups[0].clauses[2].field, "classical:lord-aspect-planet:7");
  assert.equal(aspectTargets.groups[0].clauses[2].value, "Venus");
  assert.equal(aspectTargets.groups[0].clauses[2].negate, false);
});

test("parseBulkCustomRules produces valid FinderCustomRule entries", () => {
  const input = [
    "DP01 | Wealth Debt | L2 in H6",
    "Sa in H6 AND Ku notin H8",
    "L7 is Strong OR L7 is Own",
    "Association between Ch and Ra",
    "Invalid line here",
  ].join("\n");

  const bulk = parseBulkCustomRules(input, "general");
  assert.equal(bulk.rules.length, 4);
  assert.equal(bulk.errors.length, 1);
  assert.equal(isCustomRuleList(bulk.rules), true);
});

test("parses and validates relative placement from any planet, lord, or house", () => {
  const parsed = parseCustomRuleFormula("Me from Su in H2 AND L9 from L4 in H4 AND Sa from H5 notin H8");
  assert.ok("groups" in parsed);
  assert.equal(parsed.groups[0].clauses[0].field, "xchart:D1:D1:from-Sun:Mercury");
  assert.equal(parsed.groups[0].clauses[0].value, 2);
  assert.equal(parsed.groups[0].clauses[0].negate, false);
  assert.equal(parsed.groups[0].clauses[1].field, "xchart:D1:D1:from-L4:L9");
  assert.equal(parsed.groups[0].clauses[1].value, 4);
  assert.equal(parsed.groups[0].clauses[1].negate, false);
  assert.equal(parsed.groups[0].clauses[2].field, "xchart:D1:D1:from-H5:Saturn");
  assert.equal(parsed.groups[0].clauses[2].value, 8);
  assert.equal(parsed.groups[0].clauses[2].negate, true);

  const bulk = parseBulkCustomRules("Vesi | Me from Su in H2\nCross | T1.Gu from D9.Su in H5", "general");
  assert.equal(bulk.errors.length, 0);
  assert.equal(isCustomRuleList(bulk.rules), true);
});
