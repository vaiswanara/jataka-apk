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

const { calculateAshtakuta, getVashyaForRashi } =
  await vite.ssrLoadModule("/src/lib/ashtakuta.ts");
const { evaluateAllMatchConditions, DEFAULT_MARRIAGE_RULES } =
  await vite.ssrLoadModule("/src/lib/matchConditions.ts");

function makePerson({ name, gender, rashiIndex, degInRasi, nakshatraIndex = 0 }) {
  return {
    name,
    gender,
    nakshatraIndex,
    rashiIndex,
    pada: 1,
    ascendantRasiIndex: 0,
    moonNavamshaRasiIndex: 0,
    planets: [
      {
        name: "Moon",
        rasiIndex: rashiIndex,
        degInRasi,
        fullLongitude: rashiIndex * 30 + degInRasi,
        nakshatraIndex,
        nakshatraName: "Ashwini",
        pada: 1,
        navamshaRasiIndex: 0,
        navamshaRasiName: "Mesha",
      },
    ],
  };
}

function getVashyaFromEval(bride, groom) {
  const summary = evaluateAllMatchConditions(bride, groom, DEFAULT_MARRIAGE_RULES);
  const vashyaItem = summary.items.find((item) => item.id === "vashya-kuta");
  assert.ok(vashyaItem, "Expected vashya-kuta item in Match Finder evaluation");
  return vashyaItem;
}

test("Dhanu and Makara classify by sidereal Moon degree (with 0° valid and 15°00' in second half)", () => {
  const deg14_59 = 14 + 59 / 60;
  const deg15_00 = 15;

  // Dhanu (rashi 8): [0°, 15°) Manava, [15°, 30°) Chatushpada
  assert.equal(getVashyaForRashi(8, 0), "Manava");
  assert.equal(getVashyaForRashi(8, deg14_59), "Manava");
  assert.equal(getVashyaForRashi(8, deg15_00), "Chatushpada");

  // Makara (rashi 9): [0°, 15°) Chatushpada, [15°, 30°) Jalachara
  assert.equal(getVashyaForRashi(9, 0), "Chatushpada");
  assert.equal(getVashyaForRashi(9, deg14_59), "Chatushpada");
  assert.equal(getVashyaForRashi(9, deg15_00), "Jalachara");

  // Sign-only fallback when degree is omitted
  assert.equal(getVashyaForRashi(8), "Manava");
  assert.equal(getVashyaForRashi(9), "Jalachara");
});

test("Vashya Kuta lookup table scores match directional rules in calculateAshtakuta", () => {
  const vashya = (brideRashi, groomRashi, brideDeg, groomDeg) =>
    calculateAshtakuta(0, brideRashi, 0, groomRashi, 1, 1, 0, 0, undefined, brideDeg, groomDeg)
      .kutas.find((k) => k.name === "Vashya");

  // Manava (Gemini=2) <-> Keeta (Scorpio=7) -> 1 in both directions
  assert.equal(vashya(2, 7, 10, 10).score, 1);
  assert.equal(vashya(7, 2, 10, 10).score, 1);

  // Jalachara (Cancer=3) <-> Keeta (Scorpio=7) -> 1 in both directions
  assert.equal(vashya(3, 7, 10, 10).score, 1);
  assert.equal(vashya(7, 3, 10, 10).score, 1);

  // Chatushpada bride (Aries=0) + Vanachara groom (Leo=4) -> 1.5
  assert.equal(vashya(0, 4, 10, 10).score, 1.5);

  // Vanachara bride (Leo=4) + Chatushpada groom (Aries=0) -> 0
  assert.equal(vashya(4, 0, 10, 10).score, 0);

  // Same Vashya on both sides -> 2 (including Dhanu 15° + Makara 0° = Chatushpada + Chatushpada)
  assert.equal(vashya(8, 9, 15, 0).score, 2);
  assert.equal(vashya(4, 4, 12, 20).score, 2);
});

test("Match Finder flow (evaluateAllMatchConditions) uses Moon degree for Vashya", () => {
  const deg14_59 = 14 + 59 / 60;
  const deg15_00 = 15;

  // Dhanu 14°59' (Manava) bride + Makara 15°00' (Jalachara) groom -> 1.5
  const manavaJalachara = getVashyaFromEval(
    makePerson({ name: "Bride", gender: "Female", rashiIndex: 8, degInRasi: deg14_59 }),
    makePerson({ name: "Groom", gender: "Male", rashiIndex: 9, degInRasi: deg15_00 }),
  );
  assert.match(manavaJalachara.detail, /Score 1\.5\/2\. Bride: Manava, Groom: Jalachara\./);

  // Dhanu 15°00' (Chatushpada) bride + Makara 0°00' (Chatushpada) groom -> 2
  const chatushpadaSame = getVashyaFromEval(
    makePerson({ name: "Bride", gender: "Female", rashiIndex: 8, degInRasi: deg15_00 }),
    makePerson({ name: "Groom", gender: "Male", rashiIndex: 9, degInRasi: 0 }),
  );
  assert.match(chatushpadaSame.detail, /Score 2\/2\. Bride: Chatushpada, Groom: Chatushpada\./);

  // Chatushpada (Makara 14°59') bride + Vanachara (Leo) groom -> 1.5
  const chatVana = getVashyaFromEval(
    makePerson({ name: "Bride", gender: "Female", rashiIndex: 9, degInRasi: deg14_59 }),
    makePerson({ name: "Groom", gender: "Male", rashiIndex: 4, degInRasi: 10 }),
  );
  assert.match(chatVana.detail, /Score 1\.5\/2\. Bride: Chatushpada, Groom: Vanachara\./);

  // Vanachara (Leo) bride + Chatushpada (Makara 14°59') groom -> 0
  const vanaChat = getVashyaFromEval(
    makePerson({ name: "Bride", gender: "Female", rashiIndex: 4, degInRasi: 10 }),
    makePerson({ name: "Groom", gender: "Male", rashiIndex: 9, degInRasi: deg14_59 }),
  );
  assert.match(vanaChat.detail, /Score 0\/2\. Bride: Vanachara, Groom: Chatushpada\./);
  assert.equal(vanaChat.status, "fail");
});
