import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateAshtakuta } from "../src/lib/ashtakuta.ts";
import { calculateJataka } from "../src/lib/jataka.ts";
import { getNaamaAkshara } from "../src/lib/naamaAkshara.ts";
import { buildAiContextMarkdown, buildClientBriefText } from "../src/lib/analyzerExportHelpers.ts";

describe("e-Jataka Core Jyotish Engine", () => {
  it("calculates D1 chart, 9 grahas, and 9 Vimshottari Mahadashas", () => {
    const chart = calculateJataka({
      year: 1995,
      month: 5,
      day: 14,
      hour: 10,
      minute: 30,
      second: 0,
      tzOffsetHours: 5.5,
      latitude: 17.385,
      longitude: 78.4867,
      ayanamsha: "lahiri",
    });

    assert.equal(chart.planets.length, 9);
    assert.ok(chart.ascendant.rasiIndex >= 0 && chart.ascendant.rasiIndex < 12);
    assert.ok(chart.moonPosition.nakshatraIndex >= 0 && chart.moonPosition.nakshatraIndex < 27);
    assert.equal(chart.mahadashas.length, 9);
    assert.ok(chart.currentDasha.mahadasha.length > 0);
  });

  it("calculates Ashtakuta matching score within 0..36", () => {
    const match = calculateAshtakuta(3, 1, 10, 4, 2, 1, 4, 4);
    assert.ok(match.totalScore >= 0 && match.totalScore <= 36);
    assert.equal(match.maxScore, 36);
    assert.equal(match.kutas.length, 8);
  });

  it("formats Client Brief and AI Context Markdown exports", () => {
    const chart = calculateJataka({
      year: 1990,
      month: 8,
      day: 15,
      hour: 9,
      minute: 0,
      second: 0,
      tzOffsetHours: 5.5,
      latitude: 12.9716,
      longitude: 77.5946,
      ayanamsha: "lahiri",
    });

    const input = {
      personName: "Test Native",
      birthDateDisplay: "15 Aug 1990",
      birthTime: "09:00:00",
      placeLabel: "Bengaluru",
      topicLabel: "General",
      profileLabel: "Default",
      targetDate: "2026-12-10",
      targetDateObj: new Date("2026-12-10T12:00:00"),
      chart,
      customRules: [],
      planetNaming: "sanskrit" as const,
      entries: [
        {
          kind: "item" as const,
          item: { id: "r1", title: "Lagna Lord Strong", status: "pass" as const },
        },
      ],
      passedCount: 1,
      failedCount: 0,
      totalCount: 1,
    };

    const brief = buildClientBriefText(input);
    assert.match(brief, /Test Native/);
    assert.match(brief, /Lagna:/);

    const ai = buildAiContextMarkdown(input);
    assert.match(ai, /# Vedic Horoscope Analysis Context/);
    assert.match(ai, /Lagna Lord Strong/);
  });

  it("maps 1-based Nakshatra & Pada to Naama Akshara syllables", () => {
    assert.equal(getNaamaAkshara(1, 3)?.label, "Cho | चो");
    assert.equal(getNaamaAkshara(17, 2)?.label, "Ni | नी");
    assert.equal(getNaamaAkshara(19, 3)?.label, "Bha | भा");
    assert.equal(getNaamaAkshara(27, 4)?.label, "Chi | ची");
  });
});
