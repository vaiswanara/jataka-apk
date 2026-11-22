import assert from "node:assert/strict";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const vite = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
});
after(() => vite.close());

const { rashiToLongitude, longitudeToRashi, formatAngle, nakshatraAt, calculateToolTara, vimshottariBalanceAt } =
  await vite.ssrLoadModule("/src/lib/astrologyTools.ts");
const { computeVimshottariDashaTree } = await vite.ssrLoadModule("/src/lib/jataka.ts");
const { calculateTarabalam } = await vite.ssrLoadModule("/src/lib/dailyStrength.ts");
const angle = (degrees, minutes = 0, seconds = 0) => ({ degrees, minutes, seconds });

test("Rashi conversion is bidirectional and normalizes exactly 360 degrees", () => {
  const value = rashiToLongitude(1, angle(15, 24, 13));
  const result = longitudeToRashi(angle(45, 24, 13));
  assert.equal(value, result.longitude);
  assert.equal(result.rashi, 1);
  assert.equal(formatAngle(result.withinRashi), "15° 24′ 13″");
  assert.equal(longitudeToRashi(angle(360)).longitude, 0);
  assert.throws(() => longitudeToRashi(angle(360, 0, 1)), /0° to 360°/);
  assert.throws(() => rashiToLongitude(0, angle(30)), /below 30°/);
  assert.throws(() => rashiToLongitude(0, angle(0, 60)), /0 to 59/);
});

test("Nakshatra and Pada change on the exact zodiac boundary", () => {
  const at = (degrees, minutes, seconds) => nakshatraAt(rashiToLongitude(0, angle(degrees, minutes, seconds)));
  assert.equal(at(3, 19, 59).pada, 1);
  assert.equal(at(3, 20, 0).pada, 2);
  assert.equal(at(13, 19, 59).name, "Ashwini");
  assert.equal(at(13, 20, 0).name, "Bharani");
  const last = nakshatraAt(rashiToLongitude(11, angle(29, 59, 59)));
  assert.equal(last.name, "Revati");
  assert.equal(last.pada, 4);
  assert.equal(formatAngle(last.padaEnd), "360° 0′ 0″");
});

test("Tara Bala agrees with Daily Strength and counts across Revati", () => {
  for (let birth = 0; birth < 27; birth++) {
    for (let day = 0; day < 27; day++) {
      const { name, isGood } = calculateToolTara(birth, day);
      const expected = calculateTarabalam(birth, day);
      assert.equal(name, expected.name);
      assert.equal(isGood, expected.isGood);
    }
  }
  assert.deepEqual(
    [calculateToolTara(26, 0).name, calculateToolTara(26, 0).count, calculateToolTara(0, 26).position],
    ["Sampat", 2, 9],
  );
});

test("Vimshottari balance matches the birth-chart calculation and handles a new Nakshatra", () => {
  const longitude = rashiToLongitude(0, angle(6, 40));
  const balance = vimshottariBalanceAt(longitude);
  const birth = new Date("2000-01-01T06:00:00Z");
  const existing = computeVimshottariDashaTree(longitude / 3600, birth, birth).balance;
  assert.equal(balance.lord.name, existing.lord);
  assert.ok(Math.abs(balance.remainingYears - existing.remainingYears) < 1e-12);
  assert.deepEqual([balance.years, balance.months, balance.days], [3, 6, 0]);
  const boundary = vimshottariBalanceAt(rashiToLongitude(0, angle(13, 20)));
  assert.deepEqual([boundary.lord.name, boundary.remainingYears], ["Venus", 20]);
});
