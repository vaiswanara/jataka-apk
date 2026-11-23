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

const { checkDeathTime, evaluateBirthRules, isDhanishtaPanchaka, isTripadaNakshatra, isDwipadaNakshatra,
  isChatushpadaNakshatra, isTithiDosha, isVaraDosha, isDwiPushkaraYoga, isTriPushkaraYoga, searchBirthTimes } =
  await server.ssrLoadModule("/src/lib/birthTimeSearch.ts");
const { cityByKey } = await server.ssrLoadModule("/src/engine/cities.ts");
const { computeBirthPanchanga, computeHouses, computePanchang, computePlanets } =
  await server.ssrLoadModule("/src/engine/panchangam.ts");
const { calculateGhatiSunrise } = await server.ssrLoadModule("/src/lib/ghatiPhala.ts");
const { rashiIndex } = await server.ssrLoadModule("/src/lib/format.ts");
const { BIRTH_CONDITIONS_EVENT, DEATH_CONDITIONS_EVENT, previewBirthRule, readBirthDoshaChecks, saveBirthDoshaChecks, supportsBirthRule } =
  await server.ssrLoadModule("/src/lib/birthSearchConditions.ts");
const { readFinderOverrides, saveFinderOverrides } = await server.ssrLoadModule("/src/lib/sunriseFinderConditions.ts");
const { calculateDurmuhurthaWindows } = await server.ssrLoadModule("/src/lib/doshas.ts");

const forbidden = { Sun: 5, Moon: 8, Mars: 7, Mercury: 4, Jupiter: 3, Venus: 6, Saturn: 1, Rahu: 9, Ketu: 2 };
const city = cityByKey("bengaluru");

test("all nine forbidden houses count from Lagna and wrap across Pisces", () => {
  const lagna = 11;
  const rows = Object.entries(forbidden).map(([name, house]) => ({
    name, longitude: ((lagna + house - 1) % 12) * 30 + 1,
  }));
  assert.deepEqual(evaluateBirthRules(rows, lagna).balarishta, Object.keys(forbidden));
  assert.deepEqual(evaluateBirthRules(rows, 0).balarishta, []);
});

test("the exact lunar Pada controls inclusion, including the Revati to Ashwini wrap", () => {
  const rows = Object.keys(forbidden).map((name) => ({ name, longitude: 1 }));
  const at = (index, pada) => {
    rows.find(({ name }) => name === "Moon").longitude = ((index * 4 + pada - 1) + 0.5) * 10 / 3;
    return evaluateBirthRules(rows, 0).padaDosha;
  };
  assert.deepEqual([1, 2, 3, 4].map((pada) => at(3, pada)), Array(4).fill("Father & Maternal Uncle"));
  assert.deepEqual([1, 2, 3, 4].map((pada) => at(17, pada)), ["Mother", "Siblings & Maternal Uncle", "Child", "Father"]);
  assert.deepEqual([1, 2, 3, 4].map((pada) => at(18, pada)), ["Father", "Mother", "Financial Loss", "None"]);
  assert.deepEqual([at(26, 3), at(26, 4), at(0, 1), at(0, 2)], ["None", "Father", "Father", "None"]);
});

test("search covers both local dates, keeps windows inside local hours, and agrees with direct ephemeris samples", async () => {
  const from = "2026-11-26";
  const to = "2026-11-27";
  const progress = [];
  const matches = await searchBirthTimes({ from, to, city, earliest: "06:00", latest: "22:00" },
    (...step) => progress.push(step));
  assert.deepEqual(progress, [[1, 2], [2, 2]]);
  assert.deepEqual([...new Set(matches.map(({ date }) => date))], [from, to]);

  function check(ms) {
    const jd = ms / 86_400_000 + 2440587.5;
    const lagna = rashiIndex(computeHouses(jd, city.latitude, city.longitude, "W", 1).ascendant);
    return { lagna, ...evaluateBirthRules(computePlanets(jd, 1), lagna) };
  }

  for (const date of [from, to]) {
    const start = Date.parse(`${date}T06:00:00+05:30`);
    const end = Date.parse(`${date}T22:00:00+05:30`);
    for (const window of matches.filter((window) => window.date === date)) {
      assert.ok(window.start >= start && window.end <= end && window.end > window.start);
      for (const ms of [window.start, window.end - 1]) {
        const snapshot = check(ms);
        assert.equal(snapshot.lagna, window.lagna);
        assert.equal(snapshot.nakshatra, window.nakshatra);
        assert.equal(snapshot.pada, window.pada);
        assert.equal(snapshot.padaDosha, "None");
        assert.deepEqual(snapshot.balarishta, []);
      }
    }
    for (let ms = start + 5000; ms < end; ms += 10 * 60_000) {
      const { padaDosha, balarishta } = check(ms);
      assert.equal(matches.some(({ start, end }) => ms >= start && ms < end), padaDosha === "None" && !balarishta.length);
    }
  }
});

test("search rejects reversed dates and reversed local hours", async () => {
  await assert.rejects(searchBirthTimes({ from: "2026-11-26", to: "2026-11-25", city }), /date range/);
  await assert.rejects(searchBirthTimes({
    from: "2026-11-25", to: "2026-11-25", city, earliest: "16:00", latest: "10:00",
  }), /end time/);
});

test("each Birth Dosha can be disabled independently while optional conditions still apply", async () => {
  const request = { from: "2026-11-25", to: "2026-11-26", city, earliest: "08:00", latest: "22:00" };
  const both = await searchBirthTimes(request);
  const onlyPada = await searchBirthTimes({ ...request, conditions: { balarishta: false } });
  const onlyBalarishta = await searchBirthTimes({ ...request, conditions: { nakshatraPadaDosha: false } });
  const disabled = { balarishta: false, nakshatraPadaDosha: false };
  const neither = await searchBirthTimes({ ...request, conditions: disabled });
  const matchesAt = (windows, ms) => windows.some(({ start, end }) => ms >= start && ms < end);
  const combinations = new Set();
  for (const date of [request.from, request.to]) {
    const start = Date.parse(`${date}T08:00:00+05:30`);
    const end = Date.parse(`${date}T22:00:00+05:30`);
    const windows = neither.filter((window) => window.date === date);
    assert.equal(windows[0].start, start);
    assert.equal(windows.at(-1).end, end);
    for (let i = 1; i < windows.length; i++) assert.ok(windows[i].start - windows[i - 1].end <= 2000);
    for (let ms = start + 5000; ms < end; ms += 10 * 60_000) {
      // The search rounds conservatively within changing chart windows.
      if (!matchesAt(windows, ms)) continue;
      const jd = ms / 86_400_000 + 2440587.5;
      const lagna = rashiIndex(computeHouses(jd, city.latitude, city.longitude, "W", 1).ascendant);
      const { padaDosha, balarishta } = evaluateBirthRules(computePlanets(jd, 1), lagna);
      const padaClear = padaDosha === "None";
      const balarishtaClear = balarishta.length === 0;
      combinations.add(`${padaClear}/${balarishtaClear}`);
      assert.equal(matchesAt(both, ms), padaClear && balarishtaClear);
      assert.equal(matchesAt(onlyPada, ms), padaClear);
      assert.equal(matchesAt(onlyBalarishta, ms), balarishtaClear);
    }
  }
  assert.ok(combinations.has("false/true"));
  assert.ok(combinations.has("true/false"));
  assert.deepEqual(await searchBirthTimes({
    ...request, conditions: { ...disabled, vara: true, options: { vara: ["Shukravara"] } },
  }), []);
});

test("saved Birth Dosha choices restore independently and default to enabled", () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
  assert.deepEqual(readBirthDoshaChecks(BIRTH_CONDITIONS_EVENT, storage), { balarishta: true, nakshatraPadaDosha: true });
  const checks = { balarishta: false, nakshatraPadaDosha: true };
  assert.ok(saveBirthDoshaChecks(BIRTH_CONDITIONS_EVENT, checks, storage));
  assert.deepEqual(readBirthDoshaChecks(BIRTH_CONDITIONS_EVENT, storage), checks);
  const bothOff = { balarishta: false, nakshatraPadaDosha: false };
  assert.deepEqual(readBirthDoshaChecks(DEATH_CONDITIONS_EVENT, storage), bothOff);
  assert.ok(saveBirthDoshaChecks(DEATH_CONDITIONS_EVENT, { balarishta: true, nakshatraPadaDosha: false }, storage));
  assert.deepEqual(readBirthDoshaChecks(DEATH_CONDITIONS_EVENT, storage), { balarishta: true, nakshatraPadaDosha: false });
  assert.deepEqual(readBirthDoshaChecks(BIRTH_CONDITIONS_EVENT, storage), checks);
  assert.deepEqual(readFinderOverrides("general", storage), {});
});

test("optional sunrise weekday filters keep only dates with an allowed value", async () => {
  const request = { from: "2026-11-26", to: "2026-11-27", city, earliest: "08:00", latest: "22:00" };
  const options = { vara: ["Shukravara"] };
  const baseline = await searchBirthTimes(request);
  assert.ok(baseline.some(({ date }) => date === request.from));
  assert.ok(baseline.some(({ date }) => date === request.to));
  assert.deepEqual(await searchBirthTimes({ ...request, conditions: { options } }), baseline);
  assert.deepEqual(await searchBirthTimes({ ...request, conditions: { vara: true, options } }),
    baseline.filter(({ date }) => date === request.to));
});

test("an enabled daytime exclusion clips matching windows at its actual boundaries", async () => {
  const date = "2026-11-26";
  const request = { from: date, to: date, city, earliest: "08:00", latest: "22:00" };
  const { sunrise, sunset } = computePanchang(2026, 11, 26, city.latitude, city.longitude, city.altitude, 1);
  const slots = calculateDurmuhurthaWindows(sunrise, sunset, 4);
  const baseline = await searchBirthTimes(request);
  const filtered = await searchBirthTimes({ ...request, conditions: { durmuhurtham: true } });
  assert.ok(baseline.some(({ start, end }) => slots.some((slot) => start < slot.end && end > slot.start)));
  assert.ok(filtered.length > 0);
  assert.ok(filtered.every(({ start, end }) => slots.every((slot) => end <= slot.start || start >= slot.end)));
  assert.ok(filtered.some(({ start, end }) => slots.some((slot) =>
    Math.min(Math.abs(start - slot.end), Math.abs(end - slot.start)) < 1500)));
});

test("mixed custom rules combine sunrise and timed clauses, including preview after sunset", async () => {
  const rule = { id: "mixed-birth", name: "Friday and Moon placement", events: [BIRTH_CONDITIONS_EVENT],
    groups: [
      { mode: "all", clauses: [{ field: "vara", value: "Shukravara", negate: false }] },
      { mode: "any", clauses: [1, 3].map((value) => ({ field: "bhava:placement:Moon:require", value, negate: false })) },
    ],
  };
  assert.ok(supportsBirthRule(rule));
  assert.equal(supportsBirthRule({ ...rule, groups: [{ mode: "all", clauses: [{ field: "taraBala:1", value: 2 }] }] }), false);
  assert.equal(typeof previewBirthRule(rule, "2026-11-27", "22:00", city).status, "boolean");
  const request = { from: "2026-11-26", to: "2026-11-27", city, earliest: "08:00", latest: "22:00" };
  const matches = await searchBirthTimes({ ...request, conditions: { customRules: [rule] } });
  assert.ok(matches.length > 0);
  for (const { date, start, end, lagna } of matches) {
    const moon = computePlanets((start + end) / 2 / 86_400_000 + 2440587.5, 1).find(({ name }) => name === "Moon");
    assert.equal(date, request.to);
    assert.ok([1, 3].includes((rashiIndex(moon.longitude) - lagna + 12) % 12 + 1));
  }
  assert.deepEqual(await searchBirthTimes({ ...request, conditions: { customRules: [{ ...rule, events: [] }] } }),
    await searchBirthTimes(request));
});

test("Birth, Death, and Muhurtha Finder keep separate settings and custom rules", () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
  const rule = { id: "birth-thursday", name: "Thursday", events: [BIRTH_CONDITIONS_EVENT],
    groups: [{ mode: "all", clauses: [{ field: "vara", value: "Guruvara", negate: false }] }],
  };
  assert.ok(saveFinderOverrides("general", { vara: false }, storage));
  assert.ok(saveFinderOverrides(BIRTH_CONDITIONS_EVENT, { vara: true, customRules: [rule] }, storage));
  const deathRule = { ...rule, id: "death-thursday", events: [DEATH_CONDITIONS_EVENT] };
  assert.ok(saveFinderOverrides(DEATH_CONDITIONS_EVENT, { vara: false, customRules: [deathRule] }, storage));
  assert.equal(readFinderOverrides("general", storage).vara, false);
  assert.equal(readFinderOverrides("general", storage).customRules, undefined);
  assert.equal(readFinderOverrides(BIRTH_CONDITIONS_EVENT, storage).vara, true);
  assert.deepEqual(readFinderOverrides(BIRTH_CONDITIONS_EVENT, storage).customRules, [rule]);
  assert.equal(readFinderOverrides(DEATH_CONDITIONS_EVENT, storage).vara, false);
  assert.deepEqual(readFinderOverrides(DEATH_CONDITIONS_EVENT, storage).customRules, [deathRule]);
});

test("the death checker applies only its own rules at the recorded timestamp", async () => {
  const date = "2026-11-26";
  const request = { from: date, to: date, city, earliest: "08:00", latest: "22:00" };
  const rule = (id, event, value) => ({
    id, name: id, events: [event],
    groups: [{ mode: "all", clauses: [{ field: "vara", value, negate: false }] }],
  });
  const conditions = { customRules: [
    rule("birth-wednesday", BIRTH_CONDITIONS_EVENT, "Budhavara"),
    rule("death-thursday", DEATH_CONDITIONS_EVENT, "Guruvara"),
  ] };
  assert.deepEqual(await searchBirthTimes({ ...request, conditions }), []);
  assert.ok((await searchBirthTimes({ ...request, conditions: { customRules: [conditions.customRules[1]] } })).length);
  assert.equal(checkDeathTime(date, "10:04:10", city).passed, null);
  assert.equal(checkDeathTime(date, "10:04:10", city, { customRules: [conditions.customRules[0]] }).passed, null);
  assert.equal(checkDeathTime(date, "10:04:10", city, conditions).passed, true);
  assert.equal(checkDeathTime("2026-11-27", "10:04:10", city, conditions).passed, false);
});

test("death times on opposite sides of a Lagna change use their exact recorded seconds", () => {
  const date = "2026-11-26";
  const before = checkDeathTime(date, "10:04:10", city);
  const after = checkDeathTime(date, "10:04:15", city);
  assert.equal(before.instant, Date.parse(`${date}T10:04:10+05:30`));
  assert.equal(after.instant, Date.parse(`${date}T10:04:15+05:30`));
  assert.notEqual(before.lagna, after.lagna);
  const jd = before.instant / 86_400_000 + 2440587.5;
  const moon = computePlanets(jd, 1).find(({ name }) => name === "Moon");
  const house = (rashiIndex(moon.longitude) - before.lagna + 12) % 12 + 1;
  const rule = { id: "death-moon", name: "Moon placement", events: [DEATH_CONDITIONS_EVENT],
    groups: [{ mode: "all", clauses: [{ field: "bhava:placement:Moon:require", value: house, negate: false }] }],
  };
  const conditions = { customRules: [rule] };
  assert.equal(checkDeathTime(date, "10:04:10", city, conditions).passed, true);
  assert.equal(checkDeathTime(date, "10:04:15", city, conditions).passed, false);
  assert.throws(() => checkDeathTime(date, "", city), /valid birth date and time/);
});

test("Dhanishta Panchaka starts at Dhanishta quarter 3 and ends at Revati quarter 4", () => {
  for (let index = 1; index <= 27; index++) {
    for (let pada = 1; pada <= 4; pada++) {
      assert.equal(isDhanishtaPanchaka(index, pada), (index - 1) * 4 + pada >= 91);
    }
  }
  assert.equal(isDhanishtaPanchaka(23, 5), false);
});

test("the death report uses exact-time Panchanga and changes the weekday at local sunrise", () => {
  const date = "2026-11-26";
  const sunrise = calculateGhatiSunrise(date, city);
  const asLocalClock = (ms) => new Date(ms + 5.5 * 3_600_000).toISOString().slice(11, 19);
  assert.equal(checkDeathTime(date, asLocalClock(sunrise - 1000), city).vara, "Wednesday");
  assert.equal(checkDeathTime(date, asLocalClock(sunrise), city).vara, "Thursday");
  const time = "22:30:00";
  const result = checkDeathTime(date, time, city);
  const jd = Date.parse(`${date}T${time}+05:30`) / 86_400_000 + 2440587.5;
  const expected = computeBirthPanchanga(jd, 1);
  assert.deepEqual(result.tithi, expected.tithi);
  assert.equal(result.nakshatra, expected.nakshatra.name);
  assert.equal(result.pada, expected.nakshatra.pada);
  assert.equal(result.yoga, expected.yoga.name);
  assert.equal(result.karana, expected.karana.name);
  assert.equal(result.dhanishtaPanchaka, isDhanishtaPanchaka(expected.nakshatra.index, expected.nakshatra.pada));
  assert.equal(typeof result.tripadaNakshatra, "boolean");
  assert.equal(typeof result.dwipadaNakshatra, "boolean");
  assert.equal(typeof result.chatushpadaNakshatra, "boolean");
  assert.equal(typeof result.tithiDosha, "boolean");
  assert.equal(typeof result.varaDosha, "boolean");
  assert.equal(typeof result.nakshatraDosha, "boolean");
  assert.equal(typeof result.dwiPushkara, "boolean");
  assert.equal(typeof result.triPushkara, "boolean");
  assert.ok(result.combinedDosha && typeof result.combinedDosha.totalCount === "number");
  assert.equal(result.passed, null);
});

test("Tripada, Dwipada, and Chatushpada Nakshatra classifications cover all 27 nakshatras disjointly", () => {
  const tripada = [3, 7, 12, 16, 21, 25];
  const dwipada = [5, 14, 23];
  for (let i = 1; i <= 27; i++) {
    assert.equal(isTripadaNakshatra(i), tripada.includes(i));
    assert.equal(isDwipadaNakshatra(i), dwipada.includes(i));
    assert.equal(isChatushpadaNakshatra(i), !tripada.includes(i) && !dwipada.includes(i));
  }
});

test("Tithi and Vara Doshas and Pushkara Yogas trigger on the correct Vedic combinations", () => {
  // Rikta: 4, 9, 14, 19, 24, 29; Ashtami: 8, 23; Amavasya: 30
  for (const t of [4, 8, 9, 14, 19, 23, 24, 29, 30]) assert.equal(isTithiDosha(t), true);
  for (const t of [1, 2, 3, 5, 6, 7, 10, 11, 12, 13, 15]) assert.equal(isTithiDosha(t), false);

  // Krura Varas: Sunday, Tuesday, Saturday
  for (const v of ["Sunday", "Tuesday", "Saturday"]) assert.equal(isVaraDosha(v), true);
  for (const v of ["Monday", "Wednesday", "Thursday", "Friday", null]) assert.equal(isVaraDosha(v), false);

  // Dwi Pushkara: Krura Vara + Bhadra Tithi (2, 7, 12) + Dwipada Nakshatra (5, 14, 23)
  assert.equal(isDwiPushkaraYoga("Sunday", 2, 5), true);
  assert.equal(isDwiPushkaraYoga("Tuesday", 7, 14), true);
  assert.equal(isDwiPushkaraYoga("Saturday", 12, 23), true);
  assert.equal(isDwiPushkaraYoga("Monday", 2, 5), false); // non-krura vara
  assert.equal(isDwiPushkaraYoga("Sunday", 3, 5), false); // non-bhadra tithi
  assert.equal(isDwiPushkaraYoga("Sunday", 2, 3), false); // tripada, not dwipada

  // Tri Pushkara: Krura Vara + Bhadra Tithi + Tripada Nakshatra (3, 7, 12, 16, 21, 25)
  assert.equal(isTriPushkaraYoga("Sunday", 2, 3), true);
  assert.equal(isTriPushkaraYoga("Tuesday", 17, 7), true); // 17 is Dwitiya Krishna
  assert.equal(isTriPushkaraYoga("Saturday", 12, 25), true);
  assert.equal(isTriPushkaraYoga("Wednesday", 2, 3), false);
  assert.equal(isTriPushkaraYoga("Sunday", 2, 5), false); // dwipada, not tripada
});
