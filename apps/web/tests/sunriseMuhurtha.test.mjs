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
const { computeHouses, computePanchang, computePlanets } = await server.ssrLoadModule("/src/engine/panchangam.ts");
const { calculatePersonBala, emptyBalaPerson, NAKSHATRAS } = await server.ssrLoadModule("/src/lib/bala.ts");
const { formatClock } = await server.ssrLoadModule("/src/lib/format.ts");
const { searchSunriseDates, previewFinderCustomRule, applyBalaToSunriseResults } = await server.ssrLoadModule("/src/lib/sunriseMuhurtha.ts");
const { isCustomRuleList, readCustomRules, writeCustomRules } = await server.ssrLoadModule("/src/lib/sunriseCustomRules.ts");
const { calculateLunarMasa } = await server.ssrLoadModule("/src/lib/muhurthaFinder.ts");
const { getTimeConditions, scanDaytimeLagnas } = await server.ssrLoadModule("/src/lib/sunriseLagna.ts");
const {
  bhavaRuleConflict,
  bhavaRuleLabels,
  compileBhavaRules,
  formatLordName,
  getHouseLord,
  isPlanetCombust,
  isPlanetDebilitated,
  RASHI_NAMES,
} = await server.ssrLoadModule("/src/lib/sunriseBhavaRules.ts");
const { finderEventIncludesSecondPerson, getFinderEventLabel, groupMatchingTimes, readFinderEvents, SUNRISE_EVENTS, writeFinderEvents } =
  await server.ssrLoadModule("/src/lib/sunriseEventRules.ts");
const { getDaytimeExclusions } = await server.ssrLoadModule("/src/lib/sunriseTimeExclusions.ts");
const {
  DEFAULT_PROFILE,
  FINDER_OPTIONS,
  getFinderConditionGroups,
  normalizeFinderOverrides,
  readActiveProfileId,
  readEventProfiles,
  readFinderOverrides,
  removeFinderProfileOverrides,
  resolveFinderConditions,
  saveFinderOverrides,
  writeActiveProfileId,
  writeEventProfiles,
} = await server.ssrLoadModule("/src/lib/sunriseFinderConditions.ts");
const {
  addCustomFinderEvent,
  createFinderBackup,
  createFinderDataBackup,
  createFinderSettingsBackup,
  createSingleProfileBackup,
  exportFinderDates,
  getFinderDefaultDates,
  groupFinderDatesByMasa,
  readSavedFinderSearches,
  restoreFinderBackup,
  restoreFinderDataBackup,
  restoreFinderSettingsBackup,
  restoreSingleProfileBackup,
  withFinderDateMasa,
  writeSavedFinderSearches,
} = await server.ssrLoadModule("/src/lib/sunriseSavedSearches.ts");
const { beneficCombustionDetail } = await server.ssrLoadModule("/src/lib/doshas.ts");
const { DEFAULT_SETTINGS, MUHURTHA_CONDITIONS } = await server.ssrLoadModule("/src/lib/settings.ts");
const { rashiIndex, RASHIS } = await server.ssrLoadModule("/src/lib/format.ts");
const offDoshas = Object.fromEntries(MUHURTHA_CONDITIONS.map(({ key }) => [key, false]));
const finderConditions = (event, overrides) =>
  resolveFinderConditions(offDoshas, { gulikaKalam: false, ...overrides }, undefined, event);
const selected = (houses, enabled = true) => ({ houses, enabled });

test("the date finder uses the sunrise Panchanga and sunrise Moon, including when Moon changes sign later", async () => {
  const city = cityByKey("bengaluru");
  const person = { nakshatra: "Ashwini", pada: 1 };
  const dates = await searchSunriseDates("2026-11-25", "2026-12-24", city, person, () => { });
  assert.equal(dates.length, 30);
  assert.equal(dates[0].dateKey, "2026-11-25");
  assert.equal(dates.at(-1).dateKey, "2026-12-24");
  let foundMoonIngress = false;
  for (const result of dates) {
    const [year, month, day] = result.dateKey.split("-").map(Number);
    const panchanga = computePanchang(year, month, day, city.latitude, city.longitude, city.altitude, 1);
    const sunriseSign = rashiIndex(panchanga.planets.find(({ name }) => name === "Moon").longitude);
    const sunsetJd = panchanga.sunset / 86_400_000 + 2440587.5;
    const sunsetSign = rashiIndex(computePlanets(sunsetJd, 1).find(({ name }) => name === "Moon").longitude);
    foundMoonIngress ||= sunriseSign !== sunsetSign;
    const bala = calculatePersonBala(person, panchanga.nakshatra.index, sunriseSign);
    assert.equal(result.sunrise, panchanga.sunrise);
    assert.equal(result.checks[2].value, NAKSHATRAS[panchanga.nakshatra.index - 1]);
    assert.equal(result.checks[6].value, `${RASHIS[sunriseSign].english} · Position ${bala.chandraNumber} from birth Chandra`);
    assert.equal(result.checks[6].passed, bala.chandraGood);
  }
  assert.ok(foundMoonIngress);
});

test("house presets count whole signs from Lagna and keep the Sun neutral for Kendra Shuddhi", () => {
  const pisces = 11;
  const venus = { name: "Venus", longitude: 65 };
  const jupiter = { name: "Jupiter", longitude: 305 };
  const moon = { name: "Moon", longitude: 198 };
  const mars = { name: "Mars", longitude: 245 };
  const mercury = { name: "Mercury", longitude: 155 };
  const issues = (event, planets, overrides) => {
    const rules = finderConditions(event, overrides);
    return compileBhavaRules(rules.bhavaRules)(planets, pisces);
  };
  assert.match(issues("grihaPravesha", [venus])[0], /4th house/);
  assert.match(issues("grihaArambha", [jupiter])[0], /12th house/);
  assert.match(issues("marriage", [mercury])[0], /7th house/);
  assert.equal(issues("upanayana", [moon, mars, venus]).length, 2);
  assert.deepEqual(issues("grihaPravesha", [jupiter]), []);
  assert.match(issues("upanayana", [moon, mars], { bhavaRules: { empty: selected([8], false) } })[0], /^Malefics must not occupy/);
  assert.deepEqual(issues("upanayana", [{ name: "Sun", longitude: 331 }]), []);
});

test("marriage honors Rahu Kalam settings and defaults to an empty 7th house", () => {
  const city = cityByKey("bengaluru");
  const date = "2026-11-25";
  const panchanga = computePanchang(2026, 11, 25, city.latitude, city.longitude, city.altitude, 1);
  const disabled = finderConditions("marriage");
  assert.deepEqual(getTimeConditions({ ...disabled, rahuKalam: true }), {
    houseRules: ["Houses must be empty: 7"], doshaChecks: ["Rahu Kalam"],
  });
  assert.deepEqual(getTimeConditions(disabled).doshaChecks, []);
  assert.deepEqual(getTimeConditions(finderConditions("marriage", { bhavaRules: { empty: selected([7], false) } })).houseRules, []);
  const withRahu = scanDaytimeLagnas(city, date, panchanga, { ...disabled, rahuKalam: true }, []);
  const withoutRahu = scanDaytimeLagnas(city, date, panchanga, disabled, []);
  assert.ok(withRahu.some(({ issues }) => issues.some((issue) => issue.startsWith("Rahu Kalam:"))));
  assert.ok(withoutRahu.some(({ issues }) => issues.some((issue) => issue.includes("7th house"))));
  assert.deepEqual(withRahu.map(({ issues }) => issues.filter((issue) => !issue.startsWith("Rahu Kalam:"))),
    withoutRahu.map(({ issues }) => issues));
  assert.ok(withoutRahu.every(({ time }) => time >= panchanga.sunrise && time < panchanga.sunset));
});

test("placement uses allowed houses for an individual and requires every selected group or aspect house", () => {
  const planets = [
    { name: "Jupiter", longitude: 0 }, { name: "Sun", longitude: 30 },
    { name: "Mars", longitude: 60 }, { name: "Rahu", longitude: 90 },
  ];
  const selections = {
    "placement:Jupiter:require": selected([1, 5, 9]),
    "placement:Malefics:exclude": selected([2]),
    "placement:Benefics:require": selected([1]),
    "aspect:Jupiter:require": selected([5, 7, 9]),
    "aspect:Sun:require": selected([8]),
    "aspect:Malefics:exclude": selected([8]),
    empty: selected([2], false),
  };
  assert.deepEqual(compileBhavaRules(selections)(planets, 0), []);
  assert.equal(compileBhavaRules({ ...selections, "aspect:Jupiter:require": selected([5, 6]) })(planets, 0).length, 1);
  assert.equal(compileBhavaRules({ ...selections, "placement:Benefics:require": selected([1, 5]) })(planets, 0).length, 1);
  assert.equal(compileBhavaRules({ ...selections, empty: selected([2]) })(planets, 0).length, 1);
  assert.match(bhavaRuleConflict({ ...selections, empty: selected([1]) }), /Benefics must occupy/);
  assert.match(bhavaRuleConflict({ ...selections, "aspect:Jupiter:exclude": selected([9]) }), /Guru must aspect/);
  assert.equal(bhavaRuleConflict({ ...selections, "placement:Jupiter:exclude": selected([5]) }), "");
});

test("rashi rules evaluate planet signs, support require/exclude, and format short Sanskrit labels", () => {
  // Longitudes: Jupiter at 345° (Meena / 12), Sun at 10° (Mesha / 1), Saturn at 280° (Makara / 10), Venus at 25° (Mesha / 1)
  const planets = [
    { name: "Jupiter", longitude: 345 },
    { name: "Sun", longitude: 10 },
    { name: "Saturn", longitude: 280 },
    { name: "Venus", longitude: 25 },
  ];
  // 1 = Mesha, 10 = Makara, 12 = Meena
  const validSelections = {
    "rashi:Jupiter:require": selected([9, 12]), // Dhanus or Meena
    "rashi:Sun:exclude": selected([7]), // not in Tula
    "rashi:Malefics:exclude": selected([1]), // Saturn/malefics not in Mesha
    "rashi:Benefics:require": selected([1, 12]), // Benefics (Jupiter, Venus) occupy both 1 and 12
  };
  assert.deepEqual(compileBhavaRules(validSelections)(planets, 0), []);

  // When a required sign is not occupied
  const invalidRequire = { ...validSelections, "rashi:Jupiter:require": selected([1, 4]) };
  const requireIssues = compileBhavaRules(invalidRequire)(planets, 0);
  assert.equal(requireIssues.length, 1);
  assert.match(requireIssues[0], /Guru must occupy Rashi: One of signs Mesha, Karkataka/);

  // When an excluded sign is occupied
  const invalidExclude = { ...validSelections, "rashi:Saturn:exclude": selected([10]) };
  const excludeIssues = compileBhavaRules(invalidExclude)(planets, 0);
  assert.equal(excludeIssues.length, 1);
  assert.match(excludeIssues[0], /Shani must not occupy Rashi: Makara sign selection failed/);

  // When a benefic group requirement fails because one selected sign is missing
  const missingGroupSign = { ...validSelections, "rashi:Benefics:require": selected([1, 12, 4]) };
  const groupIssues = compileBhavaRules(missingGroupSign)(planets, 0);
  assert.equal(groupIssues.length, 1);
  assert.match(groupIssues[0], /Benefics must occupy Rashi: Karkataka sign selection failed/);

  // Labels use Sanskrit full name format: "Mesha", etc.
  const labels = bhavaRuleLabels({
    "rashi:Jupiter:require": selected([12]),
    "rashi:Sun:exclude": selected([7, 8]),
  });
  assert.deepEqual(labels, [
    "Surya must not occupy Rashi: Tula, Vrischika",
    "Guru must occupy Rashi: Meena",
  ]);

  // Conflict detection for contradictory Rashi rules
  assert.match(
    bhavaRuleConflict({
      "rashi:Jupiter:require": selected([12]),
      "rashi:Jupiter:exclude": selected([12]),
    }),
    /Guru must occupy Rashi conflicts with a restriction on the selected signs./
  );
});

test("Bhava Lord placement and dignity/motion avastha rules evaluate correctly", () => {
  // lagna = 0 (Mesha).
  // 1st house is Mesha (lord: Mars).
  // 2nd house is Vrishabha (lord: Venus).
  // 4th house is Karkataka (lord: Moon).
  // 7th house is Tula (lord: Venus).
  // 8th house is Vrischika (lord: Mars).
  // 9th house is Dhanus (lord: Jupiter).
  // 10th house is Makara (lord: Saturn).
  assert.equal(getHouseLord(1, 0), "Mars");
  assert.equal(getHouseLord(7, 0), "Venus");
  assert.equal(getHouseLord(9, 0), "Jupiter");
  assert.equal(formatLordName(1), "Lagna Lord (1st Lord)");
  assert.equal(formatLordName(7), "7th Lord");

  // Planets:
  // Sun at 10° (Mesha, direct, not combust)
  // Mars at 100° (Karkataka -> 4th house from Mesha Lagna, Debilitated in Karkataka!)
  // Jupiter at 345° (Meena -> 12th house from Mesha Lagna)
  // Venus at 15° (Mesha -> 1st house from Mesha Lagna, Combust by Sun at 10°)
  // Saturn at 280° (Makara -> 10th house, retrograde)
  const planets = [
    { name: "Sun", longitude: 10, isRetrograde: false, isCombust: false },
    { name: "Mars", longitude: 100, isRetrograde: false, isCombust: false },
    { name: "Jupiter", longitude: 345, isRetrograde: false, isCombust: false },
    { name: "Venus", longitude: 15, isRetrograde: false, isCombust: true },
    { name: "Saturn", longitude: 280, isRetrograde: true, isCombust: false },
  ];

  // Verify helper functions
  assert.equal(isPlanetDebilitated(planets[1]), true); // Mars in Cancer
  assert.equal(isPlanetDebilitated(planets[0]), false); // Sun in Aries (exalted)
  assert.equal(isPlanetCombust(planets[3]), true); // Venus isCombust: true
  assert.equal(isPlanetCombust(planets[2], planets[0]), false); // Jupiter far from Sun

  // 1. Lord placement rule:
  // Lagna Lord (Mars) is in 4th house. Require Kendras [1, 4, 7, 10] -> passes!
  const lagnaLordKendra = { "lord_placement:1:require": selected([1, 4, 7, 10]) };
  assert.deepEqual(compileBhavaRules(lagnaLordKendra)(planets, 0), []);

  // Require Lagna Lord in Dusthanas [6, 8, 12] -> fails!
  const lagnaLordDusthana = { "lord_placement:1:require": selected([6, 8, 12]) };
  const lagnaIssues = compileBhavaRules(lagnaLordDusthana)(planets, 0);
  assert.equal(lagnaIssues.length, 1);
  assert.match(lagnaIssues[0], /Lagna Lord \(1st Lord\) must occupy: One of houses 6, 8, 12/);

  // Exclude Lagna Lord from 4th house -> fails because Mars occupies 4th house!
  const lagnaLordExclude4 = { "lord_placement:1:exclude": selected([4]) };
  assert.match(compileBhavaRules(lagnaLordExclude4)(planets, 0)[0], /Lagna Lord \(1st Lord\) must not occupy: Occupies house 4/);

  // 2. Lord Rashi placement rule:
  // Lagna Lord (Mars) in Karkataka (4). Require Karkataka -> passes!
  const lagnaLordRashi = { "lord_rashi:1:require": selected([4]) };
  assert.deepEqual(compileBhavaRules(lagnaLordRashi)(planets, 0), []);

  // Exclude Karkataka -> fails!
  const lagnaLordRashiExclude = { "lord_rashi:1:exclude": selected([4]) };
  assert.match(compileBhavaRules(lagnaLordRashiExclude)(planets, 0)[0], /Lagna Lord \(1st Lord\) must not occupy Rashi: Occupies sign Karkataka/);

  // 3. Avastha Lord rules:
  // Lagna Lord (Mars) is debilitated in Cancer!
  // "Lords must not be Debilitated" selecting 1 (Lagna Lord) -> must fail!
  const lordNeechaRule = { "avastha:lord:neecha": selected([1]) };
  const neechaIssues = compileBhavaRules(lordNeechaRule)(planets, 0);
  assert.equal(neechaIssues.length, 1);
  assert.match(neechaIssues[0], /Lords must not be Debilitated \(Neecha\): Lagna Lord \(1st Lord\) failed/);

  // 7th Lord (Venus) is combust! Selecting 7 (7th Lord) in combust -> must fail!
  const lordCombustRule = { "avastha:lord:combust": selected([7]) };
  const combustIssues = compileBhavaRules(lordCombustRule)(planets, 0);
  assert.equal(combustIssues.length, 1);
  assert.match(combustIssues[0], /Lords must not be Combust \(Astangata\): 7th Lord failed/);

  // 10th Lord (Saturn) is retrograde! Selecting 10 (10th Lord) in retrograde -> must fail!
  const lordVakraRule = { "avastha:lord:retrograde": selected([10]) };
  const vakraIssues = compileBhavaRules(lordVakraRule)(planets, 0);
  assert.equal(vakraIssues.length, 1);
  assert.match(vakraIssues[0], /Lords must not be Retrograde \(Vakri\): 10th Lord failed/);

  // 4. Avastha Planet rules:
  // Mars (3) is debilitated.
  const planetNeechaRule = { "avastha:planet:neecha": selected([3]) };
  assert.match(compileBhavaRules(planetNeechaRule)(planets, 0)[0], /Planets must not be Debilitated \(Neecha\): Kuja failed/);

  // Venus (6) is combust.
  const planetCombustRule = { "avastha:planet:combust": selected([6]) };
  assert.match(compileBhavaRules(planetCombustRule)(planets, 0)[0], /Planets must not be Combust \(Astangata\): Sukra failed/);

  // Saturn (7) is retrograde.
  const planetVakraRule = { "avastha:planet:retrograde": selected([7]) };
  assert.match(compileBhavaRules(planetVakraRule)(planets, 0)[0], /Planets must not be Retrograde \(Vakri\): Shani failed/);

  // 5. Labels formatting:
  const labels = bhavaRuleLabels({
    "lord_placement:1:require": selected([1, 4, 7, 10]),
    "lord_rashi:1:exclude": selected([4]),
    "avastha:lord:neecha": selected([1, 7]),
    "avastha:planet:retrograde": selected([5, 7]), // Guru, Shani
  });
  assert.ok(labels.includes("Lagna Lord (1st Lord) must occupy: 1, 4, 7, 10"));
  assert.ok(labels.includes("Lagna Lord (1st Lord) must not occupy Rashi: Karkataka"));
  assert.ok(labels.includes("Lords must not be Debilitated (Neecha): Lagna Lord (1st Lord), 7th Lord"));
  assert.ok(labels.includes("Planets must not be Retrograde (Vakri): Guru, Shani"));

  // 6. Conflict detection:
  assert.match(
    bhavaRuleConflict({
      "lord_placement:1:require": selected([1]),
      "lord_placement:1:exclude": selected([1]),
    }),
    /Lagna Lord \(1st Lord\) must occupy conflicts with a restriction on the selected houses./
  );
});

test("additional doshas and custom bhava rules apply to general searches when enabled", async () => {
  const city = cityByKey("bengaluru");
  const date = "2026-11-25";
  const baseline = { ...offDoshas, gulikaKalam: false, tithi: false, vara: false, nakshatra: false, yoga: false, karana: false, masa: false };
  const search = async (overrides) => (await searchSunriseDates(date, date, city, { nakshatra: "", pada: "" },
    () => { }, "general", undefined, { ...baseline, ...overrides }))[0];
  assert.equal((await search({})).scanTimes, false);
  const dosha = await search({ chandraIn6812: true });
  assert.ok(dosha.candidates.some(({ issues }) => issues.some((issue) => issue.startsWith("Chandra in 6, 8, 12:"))));
  const blocked = await search({ bhavaRules: { empty: selected([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) } });
  assert.ok(blocked.candidates.length > 0);
  assert.equal(blocked.passed, false);
  assert.equal((await search({ bhavaRules: { empty: selected([1], false) } })).passed, true);
});

test("old event overrides keep their former house toggles and modern custom rules round-trip", () => {
  assert.deepEqual(normalizeFinderOverrides("upanayana", { houseShuddhi: false, kendraShuddhi: false, bhriguShatka: true }),
    { bhavaRules: { empty: selected([8], false), "placement:Malefics:exclude": selected([1, 4, 7, 10], false) } });
  const kal = normalizeFinderOverrides("upanayana", {
    kendraShuddhi: true, bhavaRules: {
      "placement:Malefics:exclude": selected([6, 8]),
    }
  });
  assert.deepEqual(kal.bhavaRules["placement:Malefics:exclude"], selected([1, 4, 6, 7, 8, 10]));
  const custom = { bhriguShatka: true, bhavaRules: { "aspect:Sun:require": selected([3, 9]) } };
  assert.deepEqual(normalizeFinderOverrides("general", custom), custom);
  assert.equal(finderConditions("general", custom).bhriguShatka, true);
});

test("the Tara Bala filter uses its Naidhana option and skips all Taras when off", async () => {
  const city = cityByKey("bengaluru");
  const date = "2026-11-25";
  const panchanga = computePanchang(2026, 11, 25, city.latitude, city.longitude, city.altitude, 1);
  const off = {
    tithi: false, vara: false, nakshatra: false, yoga: false, karana: false, masa: false,
    taraBala: false, chandraBala: false, asthangatha: false
  };
  const forTara = (number) => ({ nakshatra: NAKSHATRAS[(panchanga.nakshatra.index - number + 27) % 27], pada: 1 });
  const search = (person, overrides) => searchSunriseDates(date, date, city, person, () => { }, "general", undefined, overrides);
  const [vipat] = await search(forTara(3), off);
  assert.equal(vipat.passed, true);
  assert.equal(vipat.checks.find(({ label }) => label === "Tara Bala").enabled, false);
  const [naidhana] = await search(forTara(7), { ...off, taraBala: true });
  assert.equal(naidhana.passed, false);
  assert.equal((await search(forTara(7), { ...off, taraBala: true, options: { taraBala: [7] } }))[0].passed, true);
  assert.equal((await search(forTara(7), off))[0].passed, true);
  const [noBirth] = await search({ nakshatra: "Ashwini", pada: "" },
    { ...off, taraBala: true, chandraBala: true });
  assert.equal(noBirth.passed, true);
  assert.ok(noBirth.checks.every(({ enabled }) => !enabled));
  assert.ok(noBirth.checks.every(({ label }) => !/Bala|Naidhana/.test(label)));
  assert.deepEqual(getFinderConditionGroups().map(({ title }) => title), [
    "Sunrise Panchanga", "Birth Bala", "Common Time Exclusions", "Lagna Doshas",
  ]);
});

test("event date searches run Lagna checks only after the same sunrise criteria pass", async () => {
  const city = cityByKey("bengaluru");
  const args = ["2026-11-25", "2026-12-24", city, { nakshatra: "Ashwini", pada: 1 }, () => { }];
  const general = await searchSunriseDates(...args);
  const housewarming = await searchSunriseDates(...args, "grihaPravesha");
  assert.ok(housewarming.some(({ passed }) => passed));
  assert.ok(general.some(({ passed }) => !passed));
  for (const [index, result] of housewarming.entries()) {
    assert.deepEqual(result.checks, general[index].checks);
    assert.equal(result.candidates.length > 0, general[index].passed);
    assert.equal(result.passed, result.candidates.some(({ issues }) => issues.length === 0));
  }
  const [marriage] = await searchSunriseDates(args[0], args[0], city, args[3], args[4], "marriage");
  assert.ok(marriage.checks.some(({ label }) => label === "Person 1 Tara Bala"));
  assert.ok(marriage.checks.every(({ label }) => !label.startsWith("Person 2")));
});

test("Guru Bala counts Guru from each person's Janma Rashi at sunrise", async () => {
  const city = cityByKey("bengaluru");
  const date = "2026-11-25";
  const panchanga = computePanchang(2026, 11, 25, city.latitude, city.longitude, city.altitude, 1);
  const sign = rashiIndex(panchanga.planets.find(({ name }) => name === "Jupiter").longitude);
  const birthForPosition = (position) => {
    const padaIndex = ((sign - position + 13) % 12) * 9;
    return { nakshatra: NAKSHATRAS[Math.floor(padaIndex / 4)], pada: padaIndex % 4 + 1 };
  };
  const off = {
    ...offDoshas, gulikaKalam: false, tithi: false, vara: false, nakshatra: false, yoga: false,
    karana: false, masa: false, taraBala: false, chandraBala: false
  };
  const search = async (person, secondPerson, includeSecondPerson, guruBala = true) =>
    (await searchSunriseDates(date, date, city, person, () => { }, "custom-namakarana", secondPerson,
      { ...off, guruBala }, includeSecondPerson))[0];
  for (let position = 1; position <= 12; position += 1) {
    const result = await search(birthForPosition(position), undefined, false);
    assert.equal(result.passed, [2, 5, 7, 9, 11].includes(position), `Guru at position ${position}`);
    assert.match(result.checks.find(({ label }) => label === "Guru Bala").value, new RegExp(`Position ${position} from Janma Rashi`));
  }
  const twoPeople = await search(birthForPosition(2), birthForPosition(3), true);
  assert.equal(twoPeople.passed, false);
  assert.equal(twoPeople.checks.find(({ label }) => label === "Person 1 Guru Bala").passed, true);
  assert.equal(twoPeople.checks.find(({ label }) => label === "Person 2 Guru Bala").passed, false);
  assert.equal((await search(birthForPosition(2), birthForPosition(3), false)).passed, true);
  assert.equal((await search(birthForPosition(2), birthForPosition(3), true, false)).passed, true);
  assert.equal((await search(birthForPosition(2), { nakshatra: "", pada: "" }, true)).passed, true);
  assert.equal(finderConditions("upanayana").guruBala, true);
  assert.equal(finderConditions("general").guruBala, false);
  assert.equal(finderEventIncludesSecondPerson("marriage"), true);
  assert.equal(finderEventIncludesSecondPerson("marriage", false), false);
});

test("default dates span 180 inclusive days across a year boundary", () => {
  const { from, to } = getFinderDefaultDates(new Date(2026, 11, 23));
  assert.equal(from, "2026-12-23");
  assert.equal((Date.parse(to) - Date.parse(from)) / 86_400_000 + 1, 180);
});

test("CSV exports only the supplied dates with Panchanga and available birth Bala", async () => {
  const place = cityByKey("bengaluru");
  const person = { nakshatra: "Ashwini", pada: 1 };
  const [first, second] = await searchSunriseDates("2026-11-25", "2026-11-26", place, person, () => { }, "marriage", person);
  const csv = await exportFinderDates([first], place);
  const [header, row] = csv.split("\r\n");
  const columns = "Date,Masam,Paksham,Tithi,Weekday,Nakshatra,Yoga,Karana,Tarabala,Chandrabala";
  assert.equal(header, columns + ",Second Person Tarabala,Second Person Chandrabala");
  assert.equal(row.split('","').length, 12);
  assert.match(row, /^"2026-11-25","[^"]+","(Shukla|Krishna)","[^"]+","Wednesday",/);
  assert.doesNotMatch(csv, /2026-11-26|Search Snapshot|Lagna/);
  const older = { ...second, checks: second.checks.filter(({ label }) => !label.startsWith("Person 2") && !label.includes("Masa")) };
  assert.equal((await exportFinderDates([older], place)).split("\r\n")[0], columns);
  assert.match(await exportFinderDates([older], place), /"2026-11-26","[^"]+"/);
});

test("Finder groups results chronologically across the Kartika and Margashira boundary", async () => {
  const place = cityByKey("bengaluru");
  const dates = await searchSunriseDates("2026-12-03", "2026-12-12", place, { nakshatra: "", pada: "" },
    () => { }, "general", undefined, { masa: false });
  const groups = groupFinderDatesByMasa(dates);
  assert.deepEqual([...groups.keys()], ["Kartika", "Margashira"]);
  assert.deepEqual([...groups.values()].flat(), dates);
  assert.equal(groups.get("Kartika")[0].dateKey, "2026-12-03");
  assert.equal(groups.get("Margashira").at(-1).dateKey, "2026-12-12");

  const [first] = dates;
  const older = { ...first, checks: first.checks.filter(({ label }) => label !== "Lunar Month (Masa)") };
  const [restored] = await withFinderDateMasa([older], place);
  assert.deepEqual([...groupFinderDatesByMasa([restored]).keys()], ["Kartika"]);
  assert.equal(restored.passed, older.passed);
});

function mockFinderStorage(context) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const storage = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true, value: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  });
  context.after(() => {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete globalThis.localStorage;
  });
  return storage;
}

test("custom conditions share the same sunrise and time checks in previews and searches", async () => {
  const city = cityByKey("bengaluru");
  const date = "2026-12-10";
  const instant = Date.parse(`${date}T06:30:00Z`);
  const jd = instant / 86_400_000 + 2440587.5;
  const lagna = rashiIndex(computeHouses(jd, city.latitude, city.longitude, "P", 1).ascendant);
  const guru = computePlanets(jd, 1).find(({ name }) => name === "Jupiter");
  const house = (rashiIndex(guru.longitude) - lagna + 12) % 12 + 1;
  const tithi = computePanchang(2026, 12, 10, city.latitude, city.longitude, city.altitude, 1).tithi.index;
  const clause = (field, value, negate = false) => ({ field, value, negate });
  const rule = {
    id: "mixed", name: "Mixed rule", events: ["general"], groups: [
      { mode: "all", clauses: [clause("tithi", tithi)] },
      { mode: "any", clauses: [clause("bhava:placement:Jupiter:require", house), clause("guruBala:2", 9)] },
    ]
  };
  const noBirth = { nakshatra: "", pada: "" };
  assert.ok(isCustomRuleList([rule]));
  const preview = previewFinderCustomRule(rule, date, "12:00", city, noBirth);
  assert.equal(preview.status, true);
  assert.deepEqual(preview.groups[1].results.map(({ status }) => status), [true, null]);
  assert.throws(() => previewFinderCustomRule(rule, date, "02:00", city, noBirth), /sunrise up to sunset/);

  const overrides = {
    ...offDoshas, ...Object.fromEntries(getFinderConditionGroups().flatMap(({ conditions }) =>
      conditions.map(({ key }) => [key, false]))), customRules: [rule]
  };
  const search = (rules) => searchSunriseDates(date, date, city, noBirth, () => { }, "general", undefined,
    { ...overrides, customRules: rules });
  const [found] = await search([rule]);
  assert.equal(found.passed, true);
  assert.deepEqual(found.candidates.find(({ time }) => time === instant).issues, []);
  const missing = { ...rule, groups: [{ mode: "all", clauses: [clause("guruBala:1", 9, true)] }] };
  assert.equal(previewFinderCustomRule(missing, date, "", city, noBirth).status, null);
  const [rejected] = await search([missing]);
  assert.equal(rejected.passed, false);
  assert.ok(rejected.checks.some(({ label, passed }) => label.startsWith("Custom") && !passed));
});

test("the example custom rule is visible before any rules are saved and starts disabled", (context) => {
  const storage = mockFinderStorage(context);
  const [example] = readCustomRules();
  assert.ok(isCustomRuleList([example]));
  assert.deepEqual(example.events, []);
  assert.deepEqual(example.groups.map(({ mode, clauses }) => [mode, clauses.map(({ value }) => value)]),
    [["any", [5, 5]], ["all", [5]]]);
  storage.set("ejataka-muhurtha-finder-custom-rules", "[]");
  assert.deepEqual(readCustomRules(), [example]);
  writeCustomRules([]);
  assert.deepEqual(readCustomRules(), []);
});

test("custom definitions and event assignments survive a Finder backup", (context) => {
  const storage = mockFinderStorage(context);
  const rule = {
    id: "weekday", name: "Avoid Sunday", events: ["general"], groups: [
      { mode: "all", clauses: [{ field: "vara", value: "Ravivara", negate: true }] },
    ]
  };
  writeCustomRules([rule]);
  const backup = createFinderBackup();
  storage.clear();
  restoreFinderBackup(JSON.stringify(backup));
  assert.deepEqual(readCustomRules(), [rule]);
  assert.throws(() => restoreFinderBackup({ ...backup, customRules: [{ ...rule, groups: [] }] }), /valid Muhurtha Finder/);
});

test("Finder JSON restores saved results and filters from either backup entry point", async (context) => {
  const place = cityByKey("bengaluru");
  const from = "2026-11-25";
  const to = "2026-12-24";
  const person = { nakshatra: "", pada: "" };
  const conditions = resolveFinderConditions(DEFAULT_SETTINGS.muhurtha);
  const dates = await searchSunriseDates(from, to, place, person, () => { }, "general", undefined, conditions);
  const record = {
    id: "original", name: '=Test, "quoted"', report: {
      place, eventType: "general", from, to, person, secondPerson: person, conditions, dates,
    }
  };
  mockFinderStorage(context);
  const maleficSelection = { bhavaRules: { "placement:Malefics:exclude": selected([8], false) } };
  assert.equal(saveFinderOverrides("upanayana", maleficSelection), true);
  assert.equal(restoreFinderBackup(createFinderBackup()), 0);
  assert.deepEqual(readFinderOverrides("upanayana"), maleficSelection);
  const backup = {
    type: "muhurtha-finder", version: 1, searches: [record], conditions: { marriage: { options: { taraBala: [7] } } },
  };
  assert.equal(restoreFinderBackup(backup), 1);
  assert.equal(restoreFinderBackup("\uFEFF" + JSON.stringify(backup)), 1);
  assert.deepEqual(createFinderBackup().searches, [record]);
  assert.deepEqual(createFinderBackup().conditions.marriage, { bhavaRules: {}, options: { taraBala: [7] } });
  const { bhavaRules, guruBala, ...legacyConditions } = conditions;
  const legacy = {
    ...record, id: "legacy", report: {
      ...record.report, eventType: "upanayana",
      conditions: { ...legacyConditions, houseShuddhi: false, kendraShuddhi: false, bhriguShatka: true }
    }
  };
  assert.equal(restoreFinderBackup({ ...backup, searches: [legacy] }), 1);
  const restored = createFinderBackup().searches.find(({ id }) => id === "legacy");
  assert.deepEqual(restored.report.conditions.bhavaRules.empty, selected([8], false));
  assert.equal(restored.report.conditions.bhriguShatka, false);
  assert.deepEqual(restored.report.conditions.bhavaRules["placement:Malefics:exclude"], selected([1, 4, 7, 10], false));
  assert.deepEqual(restored.report.dates, dates);
});

test("custom events copy General rules, keep their ID after rename and reorder, and survive Finder backup", async (context) => {
  const storage = mockFinderStorage(context);
  const general = { rahuKalam: false, bhavaRules: { "aspect:Jupiter:require": selected([5]) } };
  saveFinderOverrides("general", general);
  const { event, events, conditions } = addCustomFinderEvent(readFinderEvents(), "Namakarana", true);
  assert.deepEqual(readFinderEvents().at(-1), event);
  assert.equal(readFinderOverrides(event.id).rahuKalam, false);
  assert.deepEqual(readFinderOverrides(event.id).bhavaRules, general.bhavaRules);
  saveFinderOverrides("general", { rahuKalam: true });
  assert.equal(readFinderOverrides(event.id).rahuKalam, false);

  const renamed = { ...event, label: "Naming Ceremony" };
  writeFinderEvents([renamed, ...events.filter(({ id }) => id !== event.id)]);
  const place = cityByKey("bengaluru");
  const from = "2026-11-25";
  const person = { nakshatra: "", pada: "" };
  const dates = await searchSunriseDates(from, from, place, person, () => { }, event.id, undefined, conditions, true);
  const report = {
    eventType: event.id, eventLabel: renamed.label, includeSecondPerson: true, conditions, place, from, to: from,
    person, secondPerson: person, dates
  };
  writeSavedFinderSearches([{ id: "named-search", name: "Saved naming search", report }]);
  const backup = createFinderBackup();
  storage.clear();
  assert.equal(restoreFinderBackup(JSON.stringify(backup)), 1);
  assert.deepEqual(readFinderEvents()[0], renamed);
  assert.equal(finderEventIncludesSecondPerson(renamed.id, renamed.includeSecondPerson), true);
  assert.equal(readFinderOverrides(event.id).rahuKalam, false);
  writeFinderEvents(readFinderEvents().filter(({ id }) => id !== event.id));
  const [saved] = readSavedFinderSearches();
  assert.equal(getFinderEventLabel(readFinderEvents(), saved.report.eventType, saved.report.eventLabel), renamed.label);
  assert.equal(saved.report.includeSecondPerson, true);
  assert.deepEqual(saved.report.dates, dates);
});

test("event settings restore individual Panchanga and Tara choices from isolated storage keys", () => {
  const cache = new Map();
  const storage = { getItem: (key) => cache.get(key) ?? null, setItem: (key, value) => cache.set(key, value) };
  const marriage = { rahuKalam: false, naidhanaTara: true, options: { tithi: [1, 16], taraBala: [1, 2, 3] } };
  const upanayana = {
    bhavaRules: { "placement:Malefics:exclude": selected([1, 4, 7, 10], false) },
    gulikaKalam: false, options: { tithi: [], chandraBala: [12] }
  };
  assert.equal(saveFinderOverrides("marriage", marriage, storage), true);
  assert.equal(saveFinderOverrides("upanayana", upanayana, storage), true);
  assert.deepEqual(readFinderOverrides("marriage", storage), { bhavaRules: {}, rahuKalam: false, options: marriage.options });
  assert.deepEqual(readFinderOverrides("upanayana", storage), { bhavaRules: {}, ...upanayana });
  assert.deepEqual(readFinderOverrides("general", storage), {});
  assert.equal(FINDER_OPTIONS.taraBala.length, 9);
  assert.equal(FINDER_OPTIONS.tithi.length, 30);
});

test("search applies the individually selected Tithi, lunar month, Tara and Moon positions", async () => {
  const city = cityByKey("bengaluru");
  const date = "2026-11-25";
  const panchanga = computePanchang(2026, 11, 25, city.latitude, city.longitude, city.altitude, 1);
  const person = { nakshatra: NAKSHATRAS[(panchanga.nakshatra.index - 3 + 27) % 27], pada: 1 };
  const moon = panchanga.planets.find(({ name }) => name === "Moon");
  const { chandraNumber } = calculatePersonBala(person, panchanga.nakshatra.index, rashiIndex(moon.longitude));
  const masa = calculateLunarMasa(panchanga);
  const allow = { tithi: [panchanga.tithi.index], masa: [masa.isAdhika ? "Adhika" : masa.month], taraBala: [3], chandraBala: [chandraNumber] };
  const search = async (options) => {
    const [result] = await searchSunriseDates(date, date, city, person, () => { }, "general", undefined, {
      vara: false, nakshatra: false, yoga: false, karana: false, masa: true, options,
    });
    return result.passed;
  };
  assert.equal(await search(allow), true);
  for (const key of Object.keys(allow)) assert.equal(await search({ ...allow, [key]: [] }), false, key);
  assert.deepEqual(resolveFinderConditions(DEFAULT_SETTINGS.muhurtha, undefined, ["Kartika"]).options.masa, ["Kartika"]);
  assert.deepEqual(resolveFinderConditions(DEFAULT_SETTINGS.muhurtha, { options: { masa: [] } }, ["Kartika"]).options.masa, []);
});

test("Guru and Shukra Asta rejects either benefic alone and both together, with an event toggle", () => {
  const planet = (name) => ({ name, isCombust: true });
  assert.equal(beneficCombustionDetail([planet("Jupiter")]), "Jupiter combust");
  assert.equal(beneficCombustionDetail([planet("Venus")]), "Venus combust");
  assert.equal(beneficCombustionDetail([planet("Jupiter"), planet("Venus")]), "Jupiter, Venus combust");
  assert.equal(beneficCombustionDetail([planet("Mercury")]), "");

  const city = cityByKey("bengaluru");
  const date = "2026-10-24";
  const panchanga = computePanchang(2026, 10, 24, city.latitude, city.longitude, city.altitude, 1);
  for (const event of Object.keys(SUNRISE_EVENTS)) {
    const disabled = finderConditions(event);
    const enabled = scanDaytimeLagnas(city, date, panchanga, { ...disabled, asthangatha: true }, []);
    assert.ok(enabled.length && enabled.every(({ issues }) => issues.some((issue) => issue.includes("Venus combust"))), event);
    const ignored = scanDaytimeLagnas(city, date, panchanga, disabled, []);
    assert.ok(ignored.every(({ issues }) => issues.every((issue) => !issue.includes("combust"))), event);
  }
});

test("matching ranges split at a Lagna change or a rejected or missing sample", () => {
  const time = (minutes) => minutes * 60_000;
  const samples = [
    { time: time(0), lagna: "Mesha", issues: [] },
    { time: time(15), lagna: "Mesha", issues: [] },
    { time: time(30), lagna: "Mesha", issues: ["Occupied house"] },
    { time: time(45), lagna: "Mesha", issues: [] },
    { time: time(75), lagna: "Mesha", issues: [] },
    { time: time(90), lagna: "Vrishabha", issues: [] },
    { time: time(105), lagna: "Vrishabha", issues: [] },
  ];
  assert.deepEqual(groupMatchingTimes(samples), [
    { from: time(0), to: time(15), lagna: "Mesha" },
    { from: time(45), to: time(45), lagna: "Mesha" },
    { from: time(75), to: time(75), lagna: "Mesha" },
    { from: time(90), to: time(105), lagna: "Vrishabha" },
  ]);
  assert.deepEqual(groupMatchingTimes(samples.slice(0, 2), [{ start: time(4), end: time(8) }]), [
    { from: time(0), to: time(0), lagna: "Mesha" },
    { from: time(15), to: time(15), lagna: "Mesha" },
  ]);
});

test("all events expose and apply common daylight exclusions without requiring marriage checks", () => {
  const city = cityByKey("bengaluru");
  const date = "2026-11-25";
  const panchanga = computePanchang(2026, 11, 25, city.latitude, city.longitude, city.altitude, 1);
  const keys = { rahuKalam: true, yamagandam: true, gulikaKalam: true, durmuhurtham: true };
  const windows = getDaytimeExclusions(date, panchanga, keys);
  assert.deepEqual(windows.map(({ name }) => name), ["Rahu Kalam", "Yamagandam", "Gulika Kalam", "Durmuhurtham"]);

  for (const event of Object.keys(SUNRISE_EVENTS)) {
    const group = getFinderConditionGroups().find(({ title }) => title === "Common Time Exclusions");
    assert.ok(group.conditions.some(({ key }) => key === "gulikaKalam"));
    const preferences = finderConditions(event, keys);
    const candidates = scanDaytimeLagnas(city, date, panchanga, preferences, []);
    for (const { name, start, end } of windows) {
      const within = candidates.filter(({ time }) => start <= time && time < end);
      assert.ok(within.length && within.every(({ issues }) => issues.some((issue) => issue.startsWith(`${name}:`))));
    }
  }
  assert.deepEqual(getDaytimeExclusions(date, panchanga, { ...keys, gulikaKalam: false }).map(({ name }) => name),
    ["Rahu Kalam", "Yamagandam", "Durmuhurtham"]);
});

test("Muhurtha finder restricts candidate Lagnas within user-specified time range", async () => {
  const city = cityByKey("bengaluru");
  const person = { nakshatra: "Ashwini", pada: 1 };
  const range = await searchSunriseDates("2026-11-25", "2026-12-24", city, person, () => { }, "grihaPravesha");
  const matchingDate = range.find(({ candidates }) => candidates.length > 0)?.dateKey ?? "2026-12-03";

  // Full day search (no time filter)
  const [fullDay] = await searchSunriseDates(matchingDate, matchingDate, city, person, () => { }, "grihaPravesha");
  assert.ok(fullDay.candidates.length > 0);

  // Time-restricted search: 09:00 to 11:30
  const [restricted] = await searchSunriseDates(matchingDate, matchingDate, city, person, () => { }, "grihaPravesha", undefined, undefined, false, "09:00", "11:30");
  assert.ok(restricted.candidates.length > 0);
  assert.ok(restricted.candidates.length < fullDay.candidates.length);

  // Every candidate must be between 09:00 and 11:30 (local time)
  for (const { time } of restricted.candidates) {
    const clock = formatClock(time, city.timeZone);
    const [hStr, mStr] = clock.split(":");
    const isPm = clock.toLowerCase().includes("pm");
    let h = parseInt(hStr, 10);
    if (isPm && h !== 12) h += 12;
    if (!isPm && h === 12) h = 0;
    const m = parseInt(mStr, 10);
    const totalMinutes = h * 60 + m;
    assert.ok(totalMinutes >= 9 * 60 && totalMinutes <= 11 * 60 + 30, `Candidate time ${clock} outside 09:00 - 11:30`);
  }

  // Invalid time range should throw error
  await assert.rejects(
    async () => searchSunriseDates(matchingDate, matchingDate, city, person, () => { }, "general", undefined, undefined, false, "12:00", "09:00"),
    /The end time must follow the start time/
  );
});

test("applyBalaToSunriseResults applies Tarabala, Chandrabala, and Gurubala without re-scanning", async () => {
  const city = cityByKey("bengaluru");
  // Generate dates without Nakshatra / Pada
  const emptyPerson = { nakshatra: "", pada: "" };
  const dates = await searchSunriseDates("2026-11-20", "2026-11-30", city, emptyPerson, () => { }, "general");
  assert.ok(dates.length > 0);
  const baseMatched = dates.filter(({ passed }) => passed).length;
  assert.ok(baseMatched > 0);

  // Apply Tarabala only for Ashwini Pada 1
  const person = { nakshatra: "Ashwini", pada: 1 };
  const taraOnly = applyBalaToSunriseResults(dates, city, person, { taraBala: true, chandraBala: false, guruBala: false });
  assert.equal(taraOnly.length, dates.length);
  // Each date now has a Tara Bala check
  for (const item of taraOnly) {
    const taraCheck = item.checks.find(({ label }) => label === "Tara Bala");
    assert.ok(taraCheck, "Tara Bala check should exist");
    assert.equal(taraCheck.enabled, true);
    const chandraCheck = item.checks.find(({ label }) => label === "Chandra Bala");
    assert.equal(chandraCheck.enabled, false);
  }

  // Apply All (Tarabala, Chandrabala, Gurubala)
  const allBala = applyBalaToSunriseResults(dates, city, person, { taraBala: true, chandraBala: true, guruBala: true });
  for (const item of allBala) {
    assert.ok(item.checks.find(({ label }) => label === "Tara Bala")?.enabled);
    assert.ok(item.checks.find(({ label }) => label === "Chandra Bala")?.enabled);
    assert.ok(item.checks.find(({ label }) => label === "Guru Bala")?.enabled);
  }
  const allMatched = allBala.filter(({ passed }) => passed).length;
  // Applying all balasshould filter or equal base matched
  assert.ok(allMatched <= baseMatched);
});

test("Event Rule Profiles allow managing multiple classical presets per event", (context) => {
  mockFinderStorage(context);
  const event = "marriage";
  // Default profile exists automatically
  const initialProfiles = readEventProfiles(event);
  assert.ok(initialProfiles.length >= 1);
  assert.equal(initialProfiles[0].id, "default");
  assert.equal(readActiveProfileId(event), "default");

  // Add custom classical profile for Marriage
  const chintamaniProfile = { id: "profile-chintamani", label: "Muhurtha Chintamani" };
  const updatedProfiles = [...initialProfiles, chintamaniProfile];
  writeEventProfiles(event, updatedProfiles);
  assert.deepEqual(readEventProfiles(event), updatedProfiles);

  // Set and read active profile
  writeActiveProfileId(event, "profile-chintamani");
  assert.equal(readActiveProfileId(event), "profile-chintamani");

  // Save distinct conditions for default vs chintamani
  const defaultConditions = { rahuKalam: true, bhavaRules: { empty: selected([7]) } };
  const chintamaniConditions = { rahuKalam: false, bhavaRules: { empty: selected([7, 8]) } };

  saveFinderOverrides(event, defaultConditions, "default");
  saveFinderOverrides(event, chintamaniConditions, "profile-chintamani");

  const readDefault = readFinderOverrides(event, "default");
  const readChintamani = readFinderOverrides(event, "profile-chintamani");

  assert.equal(readDefault.rahuKalam, true);
  assert.deepEqual(readDefault.bhavaRules.empty, selected([7]));

  assert.equal(readChintamani.rahuKalam, false);
  assert.deepEqual(readChintamani.bhavaRules.empty, selected([7, 8]));

  // Backup includes eventProfiles and restores them
  const backup = createFinderBackup();
  assert.ok(backup.eventProfiles);
  assert.ok(backup.eventProfiles.marriage);
  assert.ok(backup.eventProfiles.marriage.some((p) => p.id === "profile-chintamani"));

  // Delete profile removes its conditions
  removeFinderProfileOverrides(event, "profile-chintamani");
  assert.deepEqual(readFinderOverrides(event, "profile-chintamani"), readFinderOverrides(event, "default"));
});

test("Separated Finder Backups support independent Data, Settings, and Single Profile export/restore", async (context) => {
  const storage = mockFinderStorage(context);
  const event = "marriage";

  // 1. Single Profile Export & Restore
  const customProfile = { id: "profile-kalamrita", label: "Kalamrita Tradition" };
  const customConditions = { rahuKalam: false, bhavaRules: { empty: selected([7, 8]) } };
  saveFinderOverrides(event, customConditions, customProfile.id);
  writeEventProfiles(event, [DEFAULT_PROFILE, customProfile]);

  const profileBackup = createSingleProfileBackup(event, customProfile, "Marriage");
  assert.equal(profileBackup.type, "muhurtha-single-profile");
  assert.equal(profileBackup.profile.label, "Kalamrita Tradition");

  // Restore into upanayana event
  const imported = restoreSingleProfileBackup(profileBackup, "upanayana");
  assert.equal(imported.event, "upanayana");
  assert.ok(imported.profile.label.startsWith("Kalamrita Tradition"));
  assert.deepEqual(readFinderOverrides("upanayana", imported.profile.id).bhavaRules.empty, selected([7, 8]));

  // 2. Settings Backup
  const settingsBackup = createFinderSettingsBackup();
  assert.equal(settingsBackup.type, "muhurtha-finder-settings");
  assert.ok(settingsBackup.profileConditions);
  assert.ok(settingsBackup.eventProfiles.marriage);

  // Clear storage and restore settings
  storage.clear();
  assert.equal(readEventProfiles("marriage").length, 1); // only default
  restoreFinderSettingsBackup(settingsBackup);
  assert.ok(readEventProfiles("marriage").some((p) => p.id === "profile-kalamrita"));
  assert.deepEqual(readFinderOverrides("marriage", "profile-kalamrita").bhavaRules.empty, selected([7, 8]));

  // 3. Data Backup
  const place = cityByKey("bengaluru");
  const validConditions = resolveFinderConditions(DEFAULT_SETTINGS.muhurtha);
  const dates = await searchSunriseDates("2026-11-25", "2026-11-25", place, { nakshatra: "", pada: "" }, () => { }, "general", undefined, validConditions);
  const record = {
    id: "s-1",
    name: "Client Search 1",
    report: {
      place,
      eventType: "general",
      from: "2026-11-25",
      to: "2026-11-25",
      person: { nakshatra: "", pada: "" },
      secondPerson: { nakshatra: "", pada: "" },
      conditions: validConditions,
      dates,
    },
  };
  writeSavedFinderSearches([record]);
  const dataBackup = createFinderDataBackup();
  assert.equal(dataBackup.type, "muhurtha-finder-data");
  assert.equal(dataBackup.searches.length, 1);

  // Clear searches and restore data
  writeSavedFinderSearches([]);
  assert.equal(readSavedFinderSearches().length, 0);
  assert.equal(restoreFinderDataBackup(dataBackup), 1);
  assert.equal(readSavedFinderSearches()[0].name, "Client Search 1");

  // 4. Smart universal restoreFinderBackup handles data, settings, profile, and full
  assert.equal(restoreFinderBackup(dataBackup), 1);
  assert.equal(restoreFinderBackup(settingsBackup), 0);
  assert.equal(restoreFinderBackup(profileBackup), 0);
});

