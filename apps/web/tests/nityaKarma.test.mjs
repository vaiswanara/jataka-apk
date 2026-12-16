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

const {
  calculateNityaKarmaDay,
  formatDuration,
  formatStandardTimestamp,
  formatVedicTimestamp,
  MS_PER_GHATI,
} = await server.ssrLoadModule("/src/lib/nityaKarma.ts");
const { cityByKey } = await server.ssrLoadModule("/src/engine/cities.ts");

test("fivefold daytime division is contiguous and covers complete Dinamana", () => {
  const bengaluru = cityByKey("bengaluru");
  const res = calculateNityaKarmaDay("2026-12-16", bengaluru);

  assert.ok(res.solar.sunrise !== null);
  assert.ok(res.solar.sunset !== null);
  assert.ok(res.solar.nextSunrise !== null);
  assert.ok(res.solar.prevSunset !== null);
  assert.equal(res.solar.isSolarNoonApproximate, true);
  assert.equal(
    res.solar.solarNoon,
    res.solar.sunrise + (res.solar.sunset - res.solar.sunrise) / 2,
  );
  assert.equal(res.solar.dinamanaMs, res.solar.sunset - res.solar.sunrise);
  assert.equal(res.solar.ratrimanaMs, res.solar.nextSunrise - res.solar.sunset);

  const dayKalas = res.kalas.filter((k) => k.category === "day");
  assert.equal(dayKalas.length, 5);
  assert.equal(dayKalas[0].id, "pratah");
  assert.equal(dayKalas[4].id, "sayahna");
  assert.equal(dayKalas[0].start, res.solar.sunrise);
  assert.equal(dayKalas[4].end, res.solar.sunset);

  for (let i = 0; i < dayKalas.length - 1; i++) {
    assert.equal(dayKalas[i].end, dayKalas[i + 1].start);
  }
});

test("Trikala Sandhyavandana applies Traditional Ghati Method and separates calculation from scriptural status", () => {
  const hyderabad = cityByKey("hyderabad");
  const res = calculateNityaKarmaDay("2026-06-21", hyderabad);

  const pratah = res.sandhyas.find((s) => s.id === "pratah");
  const madhyahnika = res.sandhyas.find((s) => s.id === "madhyahnika");
  const sayam = res.sandhyas.find((s) => s.id === "sayam");

  assert.ok(pratah && madhyahnika && sayam);
  assert.equal(pratah.solarReferenceTime, res.solar.sunrise);
  assert.equal(pratah.start, res.solar.sunrise - 2 * MS_PER_GHATI);
  assert.equal(pratah.end, res.solar.sunrise + 1 * MS_PER_GHATI);
  assert.equal(pratah.isAvailable, true);
  assert.equal(pratah.calculationMethod, "traditional-ghati");
  assert.equal(pratah.scripturalStatus, "traditional-convention");

  assert.equal(madhyahnika.solarReferenceTime, res.solar.solarNoon);
  assert.equal(madhyahnika.start, res.solar.solarNoon - 1.5 * MS_PER_GHATI);
  assert.equal(madhyahnika.end, res.solar.solarNoon + 1.5 * MS_PER_GHATI);
  assert.equal(madhyahnika.isAvailable, true);
  assert.equal(madhyahnika.scripturalStatus, "traditional-convention");

  assert.equal(sayam.solarReferenceTime, res.solar.sunset);
  assert.equal(sayam.start, res.solar.sunset - 1 * MS_PER_GHATI);
  assert.equal(sayam.end, res.solar.sunset + 2 * MS_PER_GHATI);
  assert.equal(sayam.isAvailable, true);
  assert.equal(sayam.scripturalStatus, "traditional-convention");
});

test("Pre-sunrise Vedic time explicitly identifies previous sunrise reference", () => {
  const bengaluru = cityByKey("bengaluru");
  const res = calculateNityaKarmaDay("2026-12-16", bengaluru);
  const brahma = res.kalas.find((k) => k.id === "brahmaMuhurta");
  assert.ok(brahma && brahma.start !== null);

  const vedicStart = formatVedicTimestamp(
    brahma.start,
    res.solar.sunrise,
    res.solar.prevSunrise,
  );
  assert.equal(vedicStart.reference, "prevSunrise");
  assert.ok(vedicStart.ghati !== undefined && vedicStart.ghati >= 50);

  const pratah = res.kalas.find((k) => k.id === "pratah");
  const vedicPratah = formatVedicTimestamp(
    pratah.start,
    res.solar.sunrise,
    res.solar.prevSunrise,
  );
  assert.equal(vedicPratah.reference, "sunrise");
  assert.equal(vedicPratah.text, "00:00");
});

test("Midnight crossing is flagged with dayOffset +1 in Standard mode", () => {
  const bengaluru = cityByKey("bengaluru");
  const res = calculateNityaKarmaDay("2026-12-16", bengaluru);
  const nishitha = res.kalas.find((k) => k.id === "nishitha");
  assert.ok(nishitha && nishitha.end !== null);

  const endFmt = formatStandardTimestamp(nishitha.end, "2026-12-16", bengaluru.timeZone);
  assert.equal(endFmt.dayOffset, 1);
  assert.match(endFmt.text, /AM$/);
});

test("Polar night handles unavailable sunrise/sunset without inventing times", () => {
  const svalbard = {
    latitude: 78.2232,
    longitude: 15.6267,
    altitude: 10,
    timeZone: "Arctic/Longyearbyen",
  };
  const res = calculateNityaKarmaDay("2026-12-21", svalbard);
  assert.equal(res.solar.sunrise, null);
  assert.equal(res.solar.sunset, null);
  assert.equal(res.solar.dinamanaMs, null);
  assert.equal(formatDuration(res.solar.dinamanaMs, "standard"), "—");
});

test("Non-IST timezones resolve local sunrise/sunset for the requested calendar date", () => {
  const newYork = cityByKey("newyork");
  const res = calculateNityaKarmaDay("2026-07-04", newYork);
  assert.ok(res.solar.sunrise !== null && res.solar.sunset !== null);
  const sr = formatStandardTimestamp(res.solar.sunrise, "2026-07-04", newYork.timeZone);
  const ss = formatStandardTimestamp(res.solar.sunset, "2026-07-04", newYork.timeZone);
  assert.equal(sr.dayOffset, 0);
  assert.equal(ss.dayOffset, 0);
});
