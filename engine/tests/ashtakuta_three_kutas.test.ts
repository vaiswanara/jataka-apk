function assert(cond: boolean, msg?: string) {
  if (!cond) throw new Error(msg || "Assertion failed");
}

function assertEquals(a: any, b: any, msg?: string) {
  if (a !== b) throw new Error(`${msg ? msg + ": " : ""}Expected ${b}, got ${a}`);
}
import {
  YONI_COMPATIBILITY_MATRIX,
  VASHYA_MAP,
  GANA_COMPATIBILITY_MATRIX,
  SWORN_ENEMY_PAIRS,
  YONI_NAMES,
  GANA_NAMES,
  AK_RASIS,
  NAK_YONI,
  NAK_GANA
} from "../js/constants.js";
import {
  calculateVashyaScore,
  calculateAshtakuta,
  checkKujaDosha,
  checkKujaDoshaSynastry,
  formatKujaDoshaTag
} from "../js/match.js";
import { renderVargaChart } from "../js/charts.js";
import { calculateAge } from "../js/calculations.js";

// =========================================================================
// 1. YONI KUTA TESTS (14 x 14 Matrix & Classical Rules)
// =========================================================================

Deno.test("Yoni Kuta - Dimensions and Boundary Values", () => {
  assertEquals(YONI_COMPATIBILITY_MATRIX.length, 14, "Matrix must have 14 rows");
  for (let i = 0; i < 14; i++) {
    assertEquals(YONI_COMPATIBILITY_MATRIX[i].length, 14, `Row ${i} must have 14 columns`);
    for (let j = 0; j < 14; j++) {
      const score = YONI_COMPATIBILITY_MATRIX[i][j];
      assert(Number.isInteger(score), `Score at [${i}][${j}] must be integer`);
      assert(score >= 0 && score <= 4, `Score at [${i}][${j}] must be between 0 and 4`);
    }
  }
});

Deno.test("Yoni Kuta - All 14 Diagonal Elements Must Equal 4 (Same Yoni)", () => {
  for (let i = 0; i < 14; i++) {
    assertEquals(
      YONI_COMPATIBILITY_MATRIX[i][i],
      4,
      `Diagonal [${i}][${i}] (${YONI_NAMES[i]}) must be 4 points`
    );
  }
});

Deno.test("Yoni Kuta - All 7 Sworn Enemy Pairs Must Equal 0 (Maha Vaira)", () => {
  for (const [y1, y2] of SWORN_ENEMY_PAIRS) {
    assertEquals(
      YONI_COMPATIBILITY_MATRIX[y1][y2],
      0,
      `Sworn enemy [${y1}][${y2}] (${YONI_NAMES[y1]} vs ${YONI_NAMES[y2]}) must be 0 points`
    );
    assertEquals(
      YONI_COMPATIBILITY_MATRIX[y2][y1],
      0,
      `Sworn enemy [${y2}][${y1}] (${YONI_NAMES[y2]} vs ${YONI_NAMES[y1]}) must be 0 points`
    );
  }
});

Deno.test("Yoni Kuta - Matrix Symmetry (Bidirectional Consistency)", () => {
  for (let i = 0; i < 14; i++) {
    for (let j = 0; j < 14; j++) {
      assertEquals(
        YONI_COMPATIBILITY_MATRIX[i][j],
        YONI_COMPATIBILITY_MATRIX[j][i],
        `Matrix must be symmetric at [${i}][${j}] vs [${j}][${i}]`
      );
    }
  }
});

Deno.test("Yoni Kuta - Specific Classical Test Pairs from Dr. B. V. Raman Table 2", () => {
  // Horse (0) with Serpent (3) = 3 (Friendly)
  assertEquals(YONI_COMPATIBILITY_MATRIX[0][3], 3);
  // Horse (0) with Cow (7) = 1 (Enemy)
  assertEquals(YONI_COMPATIBILITY_MATRIX[0][7], 1);
  // Elephant (1) with Sheep (2) = 3 (Friendly)
  assertEquals(YONI_COMPATIBILITY_MATRIX[1][2], 3);
  // Cat (5) with Dog (4) = 2 (Neutral)
  assertEquals(YONI_COMPATIBILITY_MATRIX[5][4], 2);
  // Dog (4) with Deer (10) = 0 (Sworn enemy)
  assertEquals(YONI_COMPATIBILITY_MATRIX[4][10], 0);
  // Cow (7) with Tiger (9) = 0 (Sworn enemy)
  assertEquals(YONI_COMPATIBILITY_MATRIX[7][9], 0);
  // Elephant (1) with Lion (13) = 0 (Sworn enemy)
  assertEquals(YONI_COMPATIBILITY_MATRIX[1][13], 0);
});

// =========================================================================
// 2. VASHYA KUTA TESTS (Variant A: Sign-Specific Amenability)
// =========================================================================

Deno.test("Vashya Kuta - Same Rasi always awards 2 points", () => {
  for (let rasi = 0; rasi < 12; rasi++) {
    const res = calculateVashyaScore(rasi, rasi);
    assertEquals(res.pts, 2, `Same Rasi (${rasi}) must yield 2 points`);
  }
});

Deno.test("Vashya Kuta - Mutual Amenability awards 2 points", () => {
  // Mithuna (2) controls Kanya (5), and Kanya (5) controls Mithuna (2)
  const res1 = calculateVashyaScore(2, 5);
  const res2 = calculateVashyaScore(5, 2);
  assertEquals(res1.pts, 2, "Mithuna -> Kanya mutual Vashya must be 2");
  assertEquals(res2.pts, 2, "Kanya -> Mithuna mutual Vashya must be 2");
});

Deno.test("Vashya Kuta - Single-sided Amenability (Bride Vashya to Groom = 2, Groom Vashya to Bride = 1)", () => {
  // Mesha (0) controls Simha (4) and Vrishchika (7)
  // When Groom is Mesha (0) and Bride is Simha (4) -> Bride is Vashya to Groom -> 2 points
  const gMesha_bSimha = calculateVashyaScore(0, 4);
  assertEquals(gMesha_bSimha.pts, 2, "Groom Mesha, Bride Simha must yield 2 points");

  // When Groom is Simha (4) and Bride is Mesha (0) -> Groom is Vashya to Bride -> 1 point
  const gSimha_bMesha = calculateVashyaScore(4, 0);
  assertEquals(gSimha_bMesha.pts, 1, "Groom Simha, Bride Mesha must yield 1 point");

  // Vrishabha (1) controls Karkataka (3)
  const gVrishabha_bKarka = calculateVashyaScore(1, 3);
  assertEquals(gVrishabha_bKarka.pts, 2, "Groom Vrishabha, Bride Karkataka must yield 2 points");

  // When Groom is Cancer (3) and Bride is Taurus (1):
  // Taurus (1) controls Cancer (3), so Groom is Vashya to Bride -> 1 point
  const gKarka_bVrishabha = calculateVashyaScore(3, 1);
  assertEquals(gKarka_bVrishabha.pts, 1, "Groom Cancer is Vashya to Bride Taurus -> 1 point");

  // When Groom is Cancer (3) and Bride is Aries (0):
  // Neither controls the other -> 0 points
  const gKarka_bMesha = calculateVashyaScore(3, 0);
  assertEquals(gKarka_bMesha.pts, 0, "Cancer and Aries have no relationship -> 0 points");
});

Deno.test("Vashya Kuta - No Relationship combinations award 0 points (no artificial 0.5)", () => {
  // Mesha (0) and Vrishabha (1) have no Vashya relation
  const res = calculateVashyaScore(0, 1);
  assertEquals(res.pts, 0, "Mesha and Vrishabha must yield 0 points");

  // Simha (4) and Meena (11) have no relation
  const res2 = calculateVashyaScore(4, 11);
  assertEquals(res2.pts, 0, "Simha and Meena must yield 0 points");
});

Deno.test("Vashya Kuta - All 144 sign combinations stay within [0, 2]", () => {
  for (let g = 0; g < 12; g++) {
    for (let b = 0; b < 12; b++) {
      const res = calculateVashyaScore(g, b);
      assert(res.pts >= 0 && res.pts <= 2, `Score for [${g}][${b}] must be between 0 and 2`);
      assert([0, 1, 2].includes(res.pts), `Score for [${g}][${b}] must be exactly 0, 1, or 2`);
    }
  }
});

// =========================================================================
// 3. GANA KUTA TESTS (3 x 3 Matrix & Classical Parihara)
// =========================================================================

Deno.test("Gana Kuta - 3x3 Base Compatibility Matrix Values", () => {
  // Deva (0), Manushya (1), Rakshasa (2)
  assertEquals(GANA_COMPATIBILITY_MATRIX[0][0], 6, "Deva + Deva = 6");
  assertEquals(GANA_COMPATIBILITY_MATRIX[1][1], 6, "Manushya + Manushya = 6");
  assertEquals(GANA_COMPATIBILITY_MATRIX[2][2], 6, "Rakshasa + Rakshasa = 6");

  // Mixed Deva & Manushya
  assertEquals(GANA_COMPATIBILITY_MATRIX[0][1], 6, "Groom Deva + Bride Manushya = 6");
  assertEquals(GANA_COMPATIBILITY_MATRIX[1][0], 5, "Groom Manushya + Bride Deva = 5");

  // Combinations with Rakshasa
  assertEquals(GANA_COMPATIBILITY_MATRIX[0][2], 0, "Groom Deva + Bride Rakshasa = 0");
  assertEquals(GANA_COMPATIBILITY_MATRIX[2][0], 0, "Groom Rakshasa + Bride Deva = 0");
  assertEquals(GANA_COMPATIBILITY_MATRIX[1][2], 0, "Groom Manushya + Bride Rakshasa = 0");
  assertEquals(GANA_COMPATIBILITY_MATRIX[2][1], 0, "Groom Rakshasa + Bride Manushya = 0");
});

Deno.test("Gana Kuta - Integration through calculateAshtakuta", () => {
  // Ashwini (0, Deva) & Bharani (1, Manushya)
  // Groom Deva (0), Bride Manushya (1) -> 6 points
  const groomDeva = { nakIndex: 0, pada: 1, rasiIndex: 0, rasiLord: "Mars" };
  const brideManushya = { nakIndex: 1, pada: 1, rasiIndex: 0, rasiLord: "Mars" };

  const match1 = calculateAshtakuta(groomDeva, brideManushya);
  const ganaKuta1 = match1.kutas.find(k => k.id === "gana");
  assertEquals(ganaKuta1?.obtained, 6, "Groom Deva + Bride Manushya must obtain 6 points");

  // Reverse: Groom Bharani (1, Manushya), Bride Ashwini (0, Deva) -> 5 points
  const match2 = calculateAshtakuta(brideManushya, groomDeva);
  const ganaKuta2 = match2.kutas.find(k => k.id === "gana");
  assertEquals(ganaKuta2?.obtained, 5, "Groom Manushya + Bride Deva must obtain 5 points");
});

Deno.test("Gana Kuta - Parihara Mitigation Detection", () => {
  // Groom Krittika (2, Rakshasa, Mesha/Mars)
  // Bride Rohini (3, Manushya, Vrishabha/Venus)
  // Nakshatra distance = ((2 - 3 + 27) % 27) + 1 = 27 (which is > 14 -> Distance Parihara!)
  const groomRakshasa = { nakIndex: 2, pada: 1, rasiIndex: 0, rasiLord: "Mars" };
  const brideManushya = { nakIndex: 3, pada: 1, rasiIndex: 1, rasiLord: "Venus" };

  const match = calculateAshtakuta(groomRakshasa, brideManushya);
  const ganaKuta = match.kutas.find(k => k.id === "gana");
  assertEquals(ganaKuta?.obtained, 0, "Base score remains 0 points");
  assertEquals(match.doshaFlags?.ganaDosha, true, "Gana Dosha flagged");
  assertEquals(match.doshaFlags?.ganaParihara, true, "Gana Parihara flagged due to distance > 14");
});

// =========================================================================
// 4. OVERALL TOTAL & SYSTEM INTEGRITY TESTS
// =========================================================================

Deno.test("Ashtakoota - Total score is exact sum of the 8 Kutas and <= 36", () => {
  // Test a variety of profile combinations
  const testCases = [
    { gNak: 0, gPada: 1, gRasi: 0, gLord: "Mars", bNak: 0, bPada: 1, bRasi: 0, bLord: "Mars" },
    { gNak: 15, gPada: 4, gRasi: 7, gLord: "Mars", bNak: 11, bPada: 2, bRasi: 5, bLord: "Mercury" },
    { gNak: 7, gPada: 2, gRasi: 3, gLord: "Moon", bNak: 21, bPada: 3, bRasi: 9, bLord: "Saturn" },
    { gNak: 26, gPada: 4, gRasi: 11, gLord: "Jupiter", bNak: 0, bPada: 1, bRasi: 0, bLord: "Mars" }
  ];

  for (const tc of testCases) {
    const groom = { nakIndex: tc.gNak, pada: tc.gPada, rasiIndex: tc.gRasi, rasiLord: tc.gLord };
    const bride = { nakIndex: tc.bNak, pada: tc.bPada, rasiIndex: tc.bRasi, rasiLord: tc.bLord };

    const match = calculateAshtakuta(groom, bride);
    const sum = match.kutas.reduce((acc, k) => acc + k.obtained, 0);

    assertEquals(match.totalObtained, sum, "totalObtained must match sum of kutas");
    assert(match.totalObtained >= 0 && match.totalObtained <= 36, "Total score must be between 0 and 36");

    // Check individual Kuta bounds
    const maxMap: Record<string, number> = {
      nadi: 8, rashi: 7, gana: 6, maitri: 5, yoni: 4, tara: 3, vashya: 2, varna: 1
    };
    for (const k of match.kutas) {
      assert(k.obtained >= 0, `Kuta ${k.id} must be >= 0`);
      assert(k.obtained <= maxMap[k.id], `Kuta ${k.id} must be <= ${maxMap[k.id]}`);
    }
  }
});

Deno.test("Ashtakoota - Exhaustive 27x27 Nakshatra Grid Sanity", () => {
  // Test every nakshatra (0..26) against every nakshatra (0..26)
  for (let gNak = 0; gNak < 27; gNak++) {
    for (let bNak = 0; bNak < 27; bNak++) {
      const gRasi = Math.floor((gNak * 4) / 9) % 12;
      const bRasi = Math.floor((bNak * 4) / 9) % 12;
      const groom = { nakIndex: gNak, pada: 1, rasiIndex: gRasi, rasiLord: AK_RASIS[gRasi].lord };
      const bride = { nakIndex: bNak, pada: 1, rasiIndex: bRasi, rasiLord: AK_RASIS[bRasi].lord };

      const match = calculateAshtakuta(groom, bride);
      const sum = match.kutas.reduce((acc, k) => acc + k.obtained, 0);

      assertEquals(match.totalObtained, sum, `Sum mismatch for gNak=${gNak}, bNak=${bNak}`);
      assert(match.totalObtained >= 0 && match.totalObtained <= 36, `Total score out of bounds for gNak=${gNak}, bNak=${bNak}`);

      const yoni = match.kutas.find(k => k.id === "yoni")!;
      assert(yoni.obtained >= 0 && yoni.obtained <= 4, `Yoni out of bounds: ${yoni.obtained}`);

      const vashya = match.kutas.find(k => k.id === "vashya")!;
      assert(vashya.obtained >= 0 && vashya.obtained <= 2, `Vashya out of bounds: ${vashya.obtained}`);

      const gana = match.kutas.find(k => k.id === "gana")!;
      assert(gana.obtained >= 0 && gana.obtained <= 6, `Gana out of bounds: ${gana.obtained}`);
    }
  }
});

Deno.test("Nadi Kuta & Amsha - Same Nakshatra and Pada (Rohini Pada 1)", () => {
  // Rohini (index 3), Pada 1 (Taurus, Venus)
  const groom = { nakIndex: 3, pada: 1, rasiIndex: 1, rasiLord: "Venus" };
  const bride = { nakIndex: 3, pada: 1, rasiIndex: 1, rasiLord: "Venus" };

  const match = calculateAshtakuta(groom, bride);

  // 1. Nadi score must be 0 (Same Nadi)
  const nadiKuta = match.kutas.find(k => k.id === "nadi")!;
  assertEquals(nadiKuta.obtained, 0, "Nadi score for same nakshatra & pada must be 0/8");
  // Nadi score is 0 -> Amsha Nadi is displayed in brackets
  assertEquals(nadiKuta.brideAttr, "Antya (Aadhi)", "Bride Nadi attribute must include Amsha Nadi when Nadi score is 0");
  assertEquals(nadiKuta.groomAttr, "Antya (Aadhi)", "Groom Nadi attribute must include Amsha Nadi when Nadi score is 0");
  assertEquals(match.doshaFlags.nadiDosha, true, "Nadi Dosha flagged");
  assertEquals(match.doshaFlags.nadiParihara, true, "Nadi Parihara flagged");
  assert(Boolean(nadiKuta.remark && nadiKuta.remark.includes("Rashi Lords are Same. Nadi dosha will be cancelled")), "Remark notes Rashi Lords are Same cancellation");

  // 2. Maitri attribute: score is 5/5 (not weak), so Amsha Moon Lord (D9) must NOT be shown in brackets
  const maitriKuta = match.kutas.find(k => k.id === "maitri")!;
  assertEquals(maitriKuta.obtained, 5, "Maitri score is 5/5");
  assertEquals(maitriKuta.brideAttr, "Venus", "Bride Maitri attribute must not include D9 Lord when Maitri is strong");
  assertEquals(maitriKuta.groomAttr, "Venus", "Groom Maitri attribute must not include D9 Lord when Maitri is strong");

  // 3. Amsha Nadi & Amsha Maitri objects
  assertEquals(match.amshaNadi.brideNadi, "Aadhi");
  assertEquals(match.amshaNadi.groomNadi, "Aadhi");
  assertEquals(match.amshaNadi.isSame, true);
  assertEquals(match.amshaNadi.nadiPts, 0);

  assertEquals(match.amshaMaitri.brideD9Lord, "Mars");
  assertEquals(match.amshaMaitri.groomD9Lord, "Mars");
  assertEquals(match.amshaMaitri.brideD9Abbr, "Ma");
  assertEquals(match.amshaMaitri.groomD9Abbr, "Ma");
});

Deno.test("Nadi Kuta - When Nadi is 8/8, Amsha Nadi is NOT displayed in brackets", () => {
  // Ashwini (index 0, Aadi Nadi, Mesha/Mars) & Bharani (index 1, Madhya Nadi, Mesha/Mars)
  const groom = { nakIndex: 0, pada: 1, rasiIndex: 0, rasiLord: "Mars" };
  const bride = { nakIndex: 1, pada: 1, rasiIndex: 0, rasiLord: "Mars" };

  const match = calculateAshtakuta(groom, bride);
  const nadiKuta = match.kutas.find(k => k.id === "nadi")!;

  assertEquals(nadiKuta.obtained, 8, "Different Nadis award 8 points");
  assertEquals(nadiKuta.brideAttr, "Madhya", "Amsha Nadi not displayed when Nadi is 8");
  assertEquals(nadiKuta.groomAttr, "Aadi", "Amsha Nadi not displayed when Nadi is 8");
});

Deno.test("Graha Maitri - When Maitri is weak (<3), Amsha Maitri is displayed in brackets", () => {
  // Simha (Sun) & Makara (Saturn) -> Sun & Saturn are mutual enemies -> 0 pts
  // Magha (index 9, Pada 1) -> Simha, D9 Aries (Mars, Ma)
  // Uttarashadha (index 20, Pada 2) -> Makara, D9 Capricorn (Saturn, Sa)
  const groom = { nakIndex: 9, pada: 1, rasiIndex: 4, rasiLord: "Sun" };
  const bride = { nakIndex: 20, pada: 2, rasiIndex: 9, rasiLord: "Saturn" };

  const match = calculateAshtakuta(groom, bride);
  const maitriKuta = match.kutas.find(k => k.id === "maitri")!;

  assert(maitriKuta.obtained < 3, `Graha Maitri is weak (${maitriKuta.obtained}/5)`);
  assert(maitriKuta.brideAttr.includes("("), "Bride Maitri includes D9 lord abbr when weak");
  assert(maitriKuta.groomAttr.includes("("), "Groom Maitri includes D9 lord abbr when weak");
});

Deno.test("Bhakoot Kuta - Dosha Cancellation awards 0 points with Parihara note", () => {
  // Mesha (0, Mars) & Vrishchika (7, Mars) -> 1/8 Shadastaka
  // Both signs ruled by Mars -> Same Lord Bhakoot Parihara
  const groom = { nakIndex: 0, pada: 1, rasiIndex: 0, rasiLord: "Mars" };
  const bride = { nakIndex: 17, pada: 1, rasiIndex: 7, rasiLord: "Mars" };

  const match = calculateAshtakuta(groom, bride);
  const bhakoot = match.kutas.find(k => k.id === "rashi")!;

  assertEquals(bhakoot.obtained, 0, "Bhakoot score must remain 0/7 on Dosha cancellation");
  assertEquals(match.doshaFlags.bhakootDosha, true, "Bhakoot Dosha flagged");
  assertEquals(match.doshaFlags.bhakootParihara, true, "Bhakoot Parihara flagged");
  assert(Boolean(bhakoot.remark && bhakoot.remark.includes("mitigated by classical rule")), "Remark notes mitigation");
});

Deno.test("Kuja Dosha - Houses 1 (Lagna & Janma Rasi) are excluded from Dosha", () => {
  // Case 1: Mars in 1st house from Lagna (Lagna = 0/Aries, Mars = 0/Aries, Moon = 5/Virgo)
  // Mars in house 1 from Lagna, house 8 from Moon (but house 8 in Leo? wait: 0 - 5 + 12 = 7 -> house 8)
  // Let's place Moon in 2 (Gemini), so Mars in 0 is house 11 from Moon (safe)
  const chart1 = {
    lagnaRasi: 0, // Aries
    moonLong: 65, // Gemini (rasiIndex 2)
    planetsList: [
      { name: "Mars", rasiIndex: 0 }, // 1st house from Lagna (0-0+1 = 1), 11th from Moon (0-2+12+1 = 11)
      { name: "Moon", rasiIndex: 2 }
    ]
  };
  const res1 = checkKujaDosha(chart1);
  assertEquals(res1.hasDosha, false, "Mars in 1st house from Lagna must NOT be considered Kuja Dosha");
  assertEquals(res1.houseFromLagna, 1, "House from Lagna is 1");
  assertEquals(res1.houseFromMoon, 11, "House from Moon is 11");

  // Case 2: Mars in Janma Rasi (1st house from Moon, Lagna is safe e.g. house 3)
  // Moon in 4 (Leo), Mars in 4 (Leo), Lagna in 2 (Gemini -> house 4-2+1 = 3)
  const chart2 = {
    lagnaRasi: 2, // Gemini
    moonLong: 125, // Leo (rasiIndex 4)
    planetsList: [
      { name: "Mars", rasiIndex: 4 }, // 3rd from Lagna, 1st from Moon (Janma Rasi)
      { name: "Moon", rasiIndex: 4 }
    ]
  };
  const res2 = checkKujaDosha(chart2);
  assertEquals(res2.hasDosha, false, "Mars in Janma Rasi (1st house from Moon) must NOT be considered Kuja Dosha");
  assertEquals(res2.houseFromLagna, 3, "House from Lagna is 3");
  assertEquals(res2.houseFromMoon, 1, "House from Moon is 1");

  // Case 3: Mars in 2nd house from Lagna -> IS Kuja Dosha
  const chart3 = {
    lagnaRasi: 0, // Aries
    moonLong: 125, // Leo (rasiIndex 4)
    planetsList: [
      { name: "Mars", rasiIndex: 1 }, // 2nd from Lagna (Taurus, but wait: Mars in Taurus has exception for 4th/7th only, not 2nd)
      { name: "Moon", rasiIndex: 4 }  // 1-4+12+1 = 10th from Moon
    ]
  };
  const res3 = checkKujaDosha(chart3);
  assertEquals(res3.hasDosha, true, "Mars in 2nd house from Lagna must be considered Kuja Dosha");
  assertEquals(res3.houseFromLagna, 2, "House from Lagna is 2");
  assertEquals(res3.inLagna, true, "inLagna is true");
  assertEquals(res3.inMoon, false, "inMoon is false");
  assertEquals(formatKujaDoshaTag(res3), "Dosha(LH2)", "Must format as Dosha(LH2)");

  // Case 4: Mars in 7th house from Moon and 8th from Lagna (Virgo: no sign exemption in 7th or 8th)
  const chart4 = {
    lagnaRasi: 10, // Aquarius
    moonLong: 335, // Pisces (rasiIndex 11)
    planetsList: [
      { name: "Mars", rasiIndex: 5 }, // Virgo: 8th from Lagna (5-10+12+1 = 8), 7th from Moon (5-11+12+1 = 7)
      { name: "Moon", rasiIndex: 11 }
    ]
  };
  const res4 = checkKujaDosha(chart4);
  assertEquals(res4.hasDosha, true, "Mars in 7th house from Moon must be considered Kuja Dosha");
  assertEquals(res4.inLagna, true, "inLagna is true (8th house)");
  assertEquals(res4.inMoon, true, "inMoon is true (7th house)");
  assertEquals(formatKujaDoshaTag(res4), "Dosha(LH8, RH7)", "Must format as Dosha(LH8, RH7)");

  // Case 5: Mars in 5th from Lagna (Clean from Lagna) and 12th from Moon (Pisces: no 12th exception)
  const chart5 = {
    lagnaRasi: 7, // Scorpio
    moonLong: 15, // Aries (rasiIndex 0)
    planetsList: [
      { name: "Mars", rasiIndex: 11 }, // Pisces: 5th from Lagna (11-7+1 = 5), 12th from Moon (11-0+12+1 = 12)
      { name: "Moon", rasiIndex: 0 }
    ]
  };
  const res5 = checkKujaDosha(chart5);
  assertEquals(res5.hasDosha, true, "Mars in 12th from Moon has Kuja Dosha");
  assertEquals(res5.inLagna, false, "5th house from Lagna is NOT a Kuja Dosha house");
  assertEquals(res5.inMoon, true, "12th house from Moon IS a Kuja Dosha house");
  assertEquals(res5.houseFromLagna, 5, "Mars is in 5th house from Lagna");
  assertEquals(res5.houseFromMoon, 12, "Mars is in 12th house from Moon");
  assertEquals(formatKujaDoshaTag(res5), "Dosha(RH12)", "Must display Dosha(RH12) and NOT Dosha(H5)");

  // Case 6: Mars in 4th from Lagna, but in clean house from Moon (e.g. 3rd from Moon)
  const chart6 = {
    lagnaRasi: 5, // Virgo
    moonLong: 200, // Libra (rasiIndex 6)
    planetsList: [
      { name: "Mars", rasiIndex: 8 }, // Sagittarius: 4th from Lagna (8-5+1 = 4), 3rd from Moon (8-6+1 = 3)
      { name: "Moon", rasiIndex: 6 }
    ]
  };
  const res6 = checkKujaDosha(chart6);
  assertEquals(res6.hasDosha, true, "Mars in 4th from Lagna has Kuja Dosha");
  assertEquals(res6.inLagna, true, "4th house from Lagna IS a Kuja Dosha house");
  assertEquals(res6.inMoon, false, "3rd house from Moon is clean");
  assertEquals(formatKujaDoshaTag(res6), "Dosha(LH4)", "Must display Dosha(LH4)");
});

// =========================================================================
// Classical Kuja Dosha Exceptions (Dosha Bhanga) & Synastry Tests
// =========================================================================

Deno.test("Kuja Dosha - Classical Exceptions (Dosha Bhanga) & Synastry", () => {
  // 1. Yogakaraka Lagna (Cancer / Leo) Exemption (Bhavartha Ratnakara)
  const chartYogakarakaCancer = {
    lagnaRasi: 3, // Cancer Lagna -> Mars is Yogakaraka
    moonLong: 0,
    planetsList: [
      { name: "Mars", rasiIndex: 9 }, // Capricorn: 7th from Lagna (9-3+1 = 7)
      { name: "Moon", rasiIndex: 0 }
    ]
  };
  const resYogak = checkKujaDosha(chartYogakarakaCancer);
  assertEquals(resYogak.rawDosha, true, "Raw dosha is detected in 7th house");
  assertEquals(resYogak.hasDosha, false, "Dosha must be cancelled for Cancer Lagna");
  assertEquals(resYogak.isExempted, true, "isExempted must be true");
  assert(resYogak.cancelReasons.includes("Mars is Yogakaraka for Cancer/Leo Lagna"), "Must list Yogakaraka exemption");

  // 2. Dignity of Mars:
  // 2a. Own Sign (Aries & Scorpio)
  const chartOwnScorpio = {
    lagnaRasi: 0, // Aries Lagna
    moonLong: 30,
    planetsList: [
      { name: "Mars", rasiIndex: 7 }, // Scorpio: 8th from Lagna (own sign)
      { name: "Moon", rasiIndex: 1 }
    ]
  };
  const resOwnScorpio = checkKujaDosha(chartOwnScorpio);
  assertEquals(resOwnScorpio.hasDosha, false, "Mars in own sign Scorpio cancels Kuja Dosha");
  assertEquals(resOwnScorpio.isExempted, true);
  assert(resOwnScorpio.cancelReasons.some(r => r.includes("Own Sign")), "Must cite Own Sign");

  // 2b. Exalted Mars in Capricorn (Uccha)
  const chartExalted = {
    lagnaRasi: 2, // Gemini Lagna
    moonLong: 60,
    planetsList: [
      { name: "Mars", rasiIndex: 9 }, // Capricorn: 8th from Lagna
      { name: "Moon", rasiIndex: 2 }
    ]
  };
  const resExalted = checkKujaDosha(chartExalted);
  assertEquals(resExalted.hasDosha, false, "Exalted Mars in Capricorn cancels Kuja Dosha");
  assertEquals(resExalted.isExempted, true);
  assert(resExalted.cancelReasons.includes("Exalted Mars in Capricorn (Uccha)"));

  // 2c. Debilitated Mars in Cancer (Neecha)
  const chartDebilitated = {
    lagnaRasi: 9, // Capricorn Lagna
    moonLong: 270,
    planetsList: [
      { name: "Mars", rasiIndex: 3 }, // Cancer: 7th from Lagna (Neecha)
      { name: "Moon", rasiIndex: 9 }
    ]
  };
  const resDebilitated = checkKujaDosha(chartDebilitated);
  assertEquals(resDebilitated.hasDosha, false, "Debilitated Mars cancels Kuja Dosha");
  assertEquals(resDebilitated.isExempted, true);
  assert(resDebilitated.cancelReasons.includes("Debilitated Mars in Cancer (Neecha)"));

  // 2d. Mars in Leo / Aquarius
  const chartLeo = {
    lagnaRasi: 0, // Aries Lagna
    moonLong: 0,
    planetsList: [
      { name: "Mars", rasiIndex: 4 }, // Leo: 5th from Lagna? Wait: 4-0+1 = 5th. Let's make it 4th from Lagna: Lagna Taurus (1) -> Leo is 4th
      { name: "Moon", rasiIndex: 0 }
    ]
  };
  const chartLeoIn4th = {
    lagnaRasi: 1, // Taurus Lagna -> Leo is 4th house
    moonLong: 0,
    planetsList: [
      { name: "Mars", rasiIndex: 4 }, // Leo: 4th from Taurus
      { name: "Moon", rasiIndex: 0 }
    ]
  };
  const resLeo = checkKujaDosha(chartLeoIn4th);
  assertEquals(resLeo.hasDosha, false, "Mars in Leo cancels Kuja Dosha");
  assertEquals(resLeo.isExempted, true);
  assert(resLeo.cancelReasons.includes("Mars in Leo (No Dosha)"));

  // 3. House-Specific Rasi Exceptions:
  // 3a. 2nd House in Gemini/Virgo
  const chart2ndMercury = {
    lagnaRasi: 1, // Taurus Lagna -> Gemini (2) is 2nd house
    moonLong: 0,
    planetsList: [
      { name: "Mars", rasiIndex: 2 }, // Gemini in 2nd
      { name: "Moon", rasiIndex: 0 }
    ]
  };
  const res2ndMerc = checkKujaDosha(chart2ndMercury);
  assertEquals(res2ndMerc.hasDosha, false);
  assert(res2ndMerc.cancelReasons.includes("Mars in 2nd house in Mercury's sign (Gemini/Virgo)"));

  // 3b. 8th House in Sagittarius/Pisces
  const chart8thJupiter = {
    lagnaRasi: 1, // Taurus Lagna -> Sagittarius (8) is 8th house
    moonLong: 0,
    planetsList: [
      { name: "Mars", rasiIndex: 8 }, // Sagittarius in 8th
      { name: "Moon", rasiIndex: 0 }
    ]
  };
  const res8thJup = checkKujaDosha(chart8thJupiter);
  assertEquals(res8thJup.hasDosha, false);
  assert(res8thJup.cancelReasons.includes("Mars in 8th house in Sagittarius"));

  // 4. Conjunctions & Aspects (Graha Yuti & Drishti):
  // 4a. Guru-Mangala Yoga (Jupiter conjunction or aspect)
  const chartJupiterAspect = {
    lagnaRasi: 0, // Aries Lagna
    moonLong: 120, // Leo
    planetsList: [
      { name: "Mars", rasiIndex: 1 }, // Taurus: 2nd house (afflicted)
      { name: "Moon", rasiIndex: 4 },
      { name: "Jupiter", rasiIndex: 9 } // Capricorn: aspects 5th house away (9+5-1 = 1/Taurus)
    ]
  };
  const resJupAspect = checkKujaDosha(chartJupiterAspect);
  assertEquals(resJupAspect.hasDosha, false, "Jupiter aspecting Mars must cancel Kuja Dosha");
  assert(resJupAspect.cancelReasons.includes("Guru-Mangala Yoga (Mars conjunct/aspected by Jupiter)"));

  // 4b. Chandra-Mangala Yoga (Mars conjunct Moon)
  const chartMoonConj = {
    lagnaRasi: 6, // Libra Lagna -> Taurus (1) is 8th house
    moonLong: 45, // Moon in Taurus (rasiIndex 1)
    planetsList: [
      { name: "Mars", rasiIndex: 1 }, // Taurus in 8th house, conjunct Moon
      { name: "Moon", rasiIndex: 1 }
    ]
  };
  const resMoonConj = checkKujaDosha(chartMoonConj);
  assertEquals(resMoonConj.hasDosha, false, "Chandra-Mangala Yoga cancels Kuja Dosha");
  assert(resMoonConj.cancelReasons.includes("Chandra-Mangala Yoga (Mars conjunct Moon)"));

  // 4c. Saturn Counterbalance (Saturn 3rd aspect on Mars)
  const chartSaturnAsp = {
    lagnaRasi: 0,
    moonLong: 120,
    planetsList: [
      { name: "Mars", rasiIndex: 1 }, // Taurus: 2nd house
      { name: "Moon", rasiIndex: 4 },
      { name: "Saturn", rasiIndex: 11 } // Pisces: 3rd aspect from Pisces is Taurus (11+3-1 = 1)
    ]
  };
  const resSatAsp = checkKujaDosha(chartSaturnAsp);
  assertEquals(resSatAsp.hasDosha, false, "Saturn 3rd aspect must counterbalance Mars");
  assert(resSatAsp.cancelReasons.includes("Mars countered by Saturn/Rahu/Ketu"));

  // 4d. Motion: Retrograde Mars
  const chartRetro = {
    lagnaRasi: 0,
    moonLong: 120,
    planetsList: [
      { name: "Mars", rasiIndex: 1, isRetrograde: true },
      { name: "Moon", rasiIndex: 4 }
    ]
  };
  const resRetro = checkKujaDosha(chartRetro);
  assertEquals(resRetro.hasDosha, false, "Retrograde Mars must cancel Kuja Dosha");
  assert(resRetro.cancelReasons.includes("Mars is Retrograde/Combust"));

  // 5. Synastry Evaluation (checkKujaDoshaSynastry):
  // 5a. Mutual Kuja Dosha (Kuja Dosha Samyam)
  const groomDosha = {
    rawDosha: true,
    hasDosha: true,
    isExempted: false,
    rawInLagna: true,
    rawInMoon: false,
    houseFromLagna: 7,
    houseFromMoon: 3
  };
  const brideDosha = {
    rawDosha: true,
    hasDosha: true,
    isExempted: false,
    rawInLagna: true,
    rawInMoon: false,
    houseFromLagna: 7,
    houseFromMoon: 5
  };
  const synSamyam = checkKujaDoshaSynastry(groomDosha, brideDosha, {}, {}, "Groom", "Bride");
  assertEquals(synSamyam.verdict, "Samyam (Neutralized)");
  assertEquals(synSamyam.isSamyam, true);
  assertEquals(synSamyam.hasAffliction, false);

  // 5b. Synastry Partner Malefic Neutralization (Muhurtha Chintamani)
  const groomWithDosha = {
    rawDosha: true,
    hasDosha: true,
    isExempted: false,
    rawInLagna: true,
    rawInMoon: false,
    houseFromLagna: 7
  };
  const cleanBrideKuja = {
    rawDosha: false,
    hasDosha: false,
    isExempted: false
  };
  // Bride has Saturn in 7th house from her Lagna
  const brideChartWithSaturn = {
    lagnaRasi: 0,
    planetsList: [
      { name: "Saturn", rasiIndex: 6 } // 7th house from Aries Lagna (6-0+1 = 7)
    ]
  };
  const synPartnerCounter = checkKujaDoshaSynastry(
    groomWithDosha, cleanBrideKuja, {}, brideChartWithSaturn, "Groom", "Bride"
  );
  assertEquals(synPartnerCounter.verdict, "Neutralized by Partner");
  assertEquals(synPartnerCounter.isPartnerNeutralized, true);
  assertEquals(synPartnerCounter.hasAffliction, false);

  // 5c. Unbalanced Kuja Dosha (Bride clean without neutralizing malefic)
  const brideCleanChart = {
    lagnaRasi: 0,
    planetsList: [
      { name: "Saturn", rasiIndex: 1 } // In 2nd house, not 7th or 8th
    ]
  };
  const synUnbalanced = checkKujaDoshaSynastry(
    groomWithDosha, cleanBrideKuja, {}, brideCleanChart, "Groom", "Bride"
  );
  assertEquals(synUnbalanced.verdict, "Unbalanced Dosha");
  assertEquals(synUnbalanced.hasAffliction, true);
});

// =========================================================================
// Divisional Chart (Varga) Rendering Tests
// =========================================================================

Deno.test("Divisional Chart (Varga) - Calculation and Lagna Determination", () => {
  const dummyPerson = {
    name: "Test Native",
    calcResult: {
      lagnaLong: 45.5, // Taurus 15.5 deg
      lagnaDeg: 15.5,
      lagnaRasi: 1, // Taurus
      planetsList: [
        { name: "Sun", abbr: "Su", longitude: 120.0, degInRasi: 0.0, rasiIndex: 4, stateTag: "" },
        { name: "Moon", abbr: "Mo", longitude: 65.0, degInRasi: 5.0, rasiIndex: 2, stateTag: "" }
      ]
    }
  };

  // D1 returns the original lagna rasi (Taurus = 1)
  const d1Lagna = renderVargaChart("dummyGrid", dummyPerson, 1, "Rashi");
  assertEquals(d1Lagna, 1, "D1 Lagna must equal 1 (Taurus)");

  // D9 (Navamsha) for Taurus 15.5°:
  // Taurus is an earth sign, Navamsha starts from Capricorn (9). 15.5° is 5th navamsha (13°20' to 16°40').
  // 9 + 5 - 1 = 13 % 12 = 1 (Taurus).
  const d9Lagna = renderVargaChart("dummyGrid", dummyPerson, 9, "Navamsha");
  assertEquals(d9Lagna, 1, "D9 Lagna for 45.5° is Taurus (1)");

  // D7 (Saptamsha) for Taurus 15.5° (even sign -> starts from 7th from sign = Scorpio 7)
  const d7Lagna = renderVargaChart("dummyGrid", dummyPerson, 7, "Saptamsha");
  assert(d7Lagna >= 0 && d7Lagna < 12, "D7 Lagna must be valid rasi index");
});

// =========================================================================
// Age Calculation Tests
// =========================================================================

Deno.test("Age Calculation - Completed Solar Years", () => {
  const today = new Date();
  const currentYear = today.getFullYear();
  const pastYear = currentYear - 25;
  
  // Format past date that has definitely passed this year (e.g. Jan 1st)
  const janDate = `${pastYear}-01-01`;
  assertEquals(calculateAge(janDate), 25, "Age from Jan 1st of (year - 25) must be 25");

  // Invalid date string
  assertEquals(calculateAge(""), null);
  assertEquals(calculateAge("invalid-date"), null);
});
